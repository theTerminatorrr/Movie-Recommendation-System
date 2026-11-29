# Reelmatch – movie recommender website

A static, glassmorphic front end for your TF-IDF movie recommender.
No backend, no API keys, no build step. Just HTML, CSS, JS and one JSON file.

## Before you deploy: set your GitHub link
Open `index.html`, find this line, and replace the URL with your repository:

    <a class="glass gh" id="github" href="https://github.com/YOUR-USERNAME/movie-recommendation-system" ...>

## How it works
Your Python model needs a 9,937 × 9,937 similarity matrix, which can't run on Vercel
or GitHub Pages. `scripts/build_data.py` runs your exact pipeline once and saves each
movie's 10 closest matches to `data/movies.json` (already generated for you, 3 MB).
The browser only does a lookup. Results are identical to `movie_recommender.py`.
The file also holds top-3 cast, director, year, rating and a short plot for each movie,
which power the feature panel and the Browse filters (genre, year, actor, director).

## Good to know
- The dataset has no poster images, so each film tile is generated art coloured by genre.
- The watchlist (bookmark icon) is saved in the visitor's browser with `localStorage`. No account or server.
- To rename the site, change `REELMATCH` in `index.html` (header and footer) and the `<title>`.

## Run locally
Browsers block `fetch` on `file://`, so use any local server:

    python -m http.server 8000
    # open http://localhost:8000

## Deploy to Vercel
1. Push this folder to a GitHub repo (the `index.html` must be at the repo root).
2. On vercel.com choose **Add New → Project**, import the repo.
3. Leave Framework Preset as **Other**, leave Build Command and Output Directory empty, click **Deploy**.

## Deploy to GitHub Pages
1. Push this folder to a GitHub repo.
2. Repo **Settings → Pages → Build and deployment**: Source **Deploy from a branch**, Branch **main**, folder **/ (root)**.
3. Your site appears at `https://YOUR-USERNAME.github.io/REPO-NAME/`.
All paths in the site are relative, so the sub-folder URL works without changes.

## Regenerate the data (only if you change the model or CSVs)
    pip install -r scripts/requirements.txt
    python scripts/build_data.py --csv-dir path/to/your/csv/folder

## Files
| File | Purpose |
|---|---|
| `index.html` | Page structure and GitHub link |
| `style.css` | Cinematic dark theme, glass panels, CSS black-hole hero |
| `app.js` | Search with typo tolerance, results, browse filters, watchlist |
| `data/movies.json` | Precomputed movies and nearest matches |
| `scripts/build_data.py` | Creates `movies.json` from your CSVs |
| `.nojekyll` | Tells GitHub Pages to serve files as-is |
