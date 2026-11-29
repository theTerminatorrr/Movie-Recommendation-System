import pandas as pd
import ast
import difflib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# 1. Load the four files and merge them on the movie id
movies = pd.read_csv('movies_dataset.csv')
cast = pd.read_csv('cast_dataset.csv')
crew = pd.read_csv('crew_dataset.csv')
keywords = pd.read_csv('keywords_dataframe.csv')

movies = movies.merge(cast, on='id').merge(crew, on='id').merge(keywords, on='id')

# 2. Keep useful columns, remove missing values and duplicates
movies = movies[['id', 'title', 'overview', 'genres', 'keywords', 'cast', 'crew']]
movies = movies.dropna().drop_duplicates(subset='id')

# 3. Clean the columns
def get_names(text):
    return [item['name'] for item in ast.literal_eval(text)]

def get_top_cast(text):
    return [item['name'] for item in ast.literal_eval(text)[:3]]

def get_director(text):
    for item in ast.literal_eval(text):
        if item['department'] == 'Directing':
            return [item['name']]
    return []

movies['genres'] = movies['genres'].apply(lambda x: x.split(', '))
movies['keywords'] = movies['keywords'].apply(get_names)
movies['cast'] = movies['cast'].apply(get_top_cast)
movies['crew'] = movies['crew'].apply(get_director)
movies['overview'] = movies['overview'].apply(lambda x: x.split())

# 4. Build tags
def remove_spaces(names):
    return [name.replace(' ', '') for name in names]

for col in ['genres', 'keywords', 'cast', 'crew']:
    movies[col] = movies[col].apply(remove_spaces)

# genres and director are added twice, so they count more
movies['tags'] = movies['overview'] + movies['genres'] * 2 + movies['keywords'] + movies['cast'] + movies['crew'] * 2
new = movies[['id', 'title', 'tags']].reset_index(drop=True)
new['tags'] = new['tags'].apply(lambda x: ' '.join(x).lower())

# 5. Text to numbers (TF-IDF: rare words count more)
tfidf = TfidfVectorizer(max_features=5000, stop_words='english')
vectors = tfidf.fit_transform(new['tags']).toarray()

# 6. Similarity
similarity = cosine_similarity(vectors)

# 7. Recommend
def recommend(movie):
    # find the closest real title, so small typos still work
    match = difflib.get_close_matches(movie, new['title'].tolist(), n=1, cutoff=0.5)
    if not match:
        print('Movie not found. Check the spelling.')
        return
    print('Showing movies similar to:', match[0])
    index = new[new['title'] == match[0]].index[0]
    distances = sorted(enumerate(similarity[index]), key=lambda x: x[1], reverse=True)
    for i in distances[1:6]:
        print(new.iloc[i[0]].title)

recommend('Inception')
