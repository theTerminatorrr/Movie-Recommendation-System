# Movie Recommendation System in Python

Type a movie you like and get 5 similar movies, like Netflix's "Because you watched…" row.
Source code for the video by **The Python Dude**: https://www.youtube.com/@ThePythonDude

## How it works
1. Load 10,000 popular movies from TMDB (4 CSV files) and merge them on `id`.
2. Clean the data: keep 7 columns, remove missing values and duplicates.
3. Build one **tags** line per movie: story + genres + keywords + top 3 actors + director
   (genres and director are added twice so they count more).
4. Turn tags into numbers with **TF-IDF** (rare words count more).
5. Compare every movie with every other movie using **cosine similarity**.
6. `recommend()` finds the closest title (typos are OK, thanks to `difflib`) and prints the 5 most similar movies.

## Files
| File | What it is |
|---|---|
| `movie_recommender.ipynb` | The notebook from the video, cell by cell (with outputs) |
| `movie_recommender.py` | The same code as one Python script |
| `requirements.txt` | Libraries to install |
| `GET_THE_DATASET.txt` | Where to get the dataset |

## Setup
1. Install Python 3.9 or newer.
2. Install the libraries:
   ```
   pip install -r requirements.txt
   ```
3. Download the dataset (free Kaggle account):
   https://www.kaggle.com/datasets/manashjyotiborah/top-10000-movies-hosted-on-tmdb
   Put these 4 files in this folder, next to the code:
   `movies_dataset.csv`, `cast_dataset.csv`, `crew_dataset.csv`, `keywords_dataframe.csv`

## Run it
**Notebook (like the video):**
```
jupyter notebook movie_recommender.ipynb
```
Run the cells from top to bottom.

**Script:**
```
python movie_recommender.py
```
It prints movies similar to Inception. Change the last line to try your own:
```python
recommend('Inception')
recommend('dark knight rises')   # lowercase / missing "The" still works
recommend('The Avengers')
recommend('Frozen')
```

## Example output
```
Showing movies similar to: Inception
Tenet
Interstellar
Oppenheimer
Memento
Dunkirk
```

## Notes
- The similarity table is 9,937 × 9,937 numbers, so it needs about 1 GB of free RAM. Google Colab works fine too: upload the notebook and the 4 CSV files.
- The dataset goes up to mid-2023, so newer movies aren't in it.
- If a title isn't found, check the spelling — the closest match must be at least 50% similar.

Questions? Leave a comment on the video. If this helped, subscribe for more Python projects!
