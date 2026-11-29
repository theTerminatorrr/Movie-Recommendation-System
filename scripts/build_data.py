"""
Builds data/movies.json for the static website.

It runs the SAME pipeline as movie_recommender.py (tags -> TF-IDF -> cosine
similarity), but instead of keeping a 9,937 x 9,937 matrix, it saves only the
top-N most similar movies for every movie. That makes the site fully static.

Usage (from the site folder):
    python scripts/build_data.py --csv-dir ../movie-recommendation-system
"""
import argparse
import ast
import json
import os

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer

TOP_N = 10          # neighbours stored per movie
OVERVIEW_CHARS = 280


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv-dir", default=".", help="folder with the 4 CSV files")
    ap.add_argument("--out", default=os.path.join("data", "movies.json"))
    args = ap.parse_args()
    p = lambda f: os.path.join(args.csv_dir, f)

    # 1. Load + merge (identical to movie_recommender.py)
    movies = pd.read_csv(p("movies_dataset.csv"))
    cast = pd.read_csv(p("cast_dataset.csv"))
    crew = pd.read_csv(p("crew_dataset.csv"))
    kw = pd.read_csv(p("keywords_dataframe.csv"))
    movies = movies.merge(cast, on="id").merge(crew, on="id").merge(kw, on="id")

    # keep display fields too
    movies = movies[["id", "title", "overview", "genres", "keywords", "cast",
                     "crew", "release_date", "vote_average"]]
    movies = movies.dropna(subset=["id", "title", "overview", "genres",
                                   "keywords", "cast", "crew"])
    movies = movies.drop_duplicates(subset="id").reset_index(drop=True)

    # 2. Clean
    names = lambda t: [i["name"] for i in ast.literal_eval(t)]
    top_cast = lambda t: [i["name"] for i in ast.literal_eval(t)[:3]]

    def director(t):
        for i in ast.literal_eval(t):
            if i["department"] == "Directing":
                return [i["name"]]
        return []

    genres_list = movies["genres"].apply(lambda x: x.split(", "))
    kws = movies["keywords"].apply(names)
    cst = movies["cast"].apply(top_cast)
    drc = movies["crew"].apply(director)
    ov = movies["overview"].apply(lambda x: x.split())

    nospace = lambda L: [n.replace(" ", "") for n in L]
    g, k, c, d = (s.apply(nospace) for s in (genres_list, kws, cst, drc))

    tags = ov + g * 2 + k + c + d * 2
    tags = tags.apply(lambda x: " ".join(x).lower())

    # 3. TF-IDF (rows are L2-normalised, so dot product == cosine similarity)
    tfidf = TfidfVectorizer(max_features=5000, stop_words="english")
    X = tfidf.fit_transform(tags).tocsr()

    # 4. Top-N neighbours, computed in chunks to keep RAM low
    n = X.shape[0]
    nbrs = np.zeros((n, TOP_N), dtype=np.int32)
    scores = np.zeros((n, TOP_N), dtype=np.float32)
    XT = X.T.tocsc()
    for start in range(0, n, 500):
        end = min(start + 500, n)
        sim = (X[start:end] @ XT).toarray()
        for r in range(end - start):
            sim[r, start + r] = -1  # exclude the movie itself
        idx = np.argpartition(-sim, TOP_N, axis=1)[:, :TOP_N]
        for r in range(end - start):
            order = idx[r][np.argsort(-sim[r, idx[r]], kind="stable")]
            nbrs[start + r] = order
            scores[start + r] = sim[r, order]

    # 5. Export compact JSON
    def year(s):
        return int(str(s)[:4]) if isinstance(s, str) and str(s)[:4].isdigit() else 0

    def short(text):
        text = " ".join(str(text).split())
        if len(text) <= OVERVIEW_CHARS:
            return text
        return text[:OVERVIEW_CHARS].rsplit(" ", 1)[0] + "…"

    out = {
        "m": [
            [
                row.title,
                year(row.release_date),
                round(float(row.vote_average), 1),
                genres_list[i][:3],
                short(row.overview),
                cst[i],                      # top 3 cast
                drc[i][0] if drc[i] else "", # director
            ]
            for i, row in enumerate(movies.itertuples())
        ],
        # for each movie: [[neighbourIndex, score 0-100], ...]
        "n": [
            [[int(nbrs[i][j]), int(round(float(scores[i][j]) * 100))] for j in range(TOP_N)]
            for i in range(n)
        ],
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {n} movies to {args.out} ({os.path.getsize(args.out)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
