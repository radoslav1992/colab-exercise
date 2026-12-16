---
title: Search by similarity
summary: Turn a question into a vector, score every chunk with the cosine, and return the k best matches.
minutes: 9
level: Intermediate
concepts: cosine similarity, argsort, top-k, search
---

Every chunk is now a row of TF-IDF weights. To search, treat the question as one more text: give it a vector in the same way, and look for the chunks whose vectors point in the most similar direction.

The measure for that is the **cosine similarity**. With it you write `search(question, k)`, the function that the rest of this track stands on: it returns the `k` chunks that match a question best.

The setup holds what the last three lessons built: `chunks`, `vocab`, `count_vector`, the weights `idf`, and the matrix `tfidf` with one row per chunk.

```python setup
import re
import numpy as np

docs = {
    "pricing": "Unlocking a bike costs 1 euro. After that you pay 15 cents per minute. "
               "A day pass costs 12 euros and covers every ride shorter than 45 minutes. "
               "Students get 20 percent off the day pass.",
    "unlocking": "Open the app and scan the code on the handlebar. The lock opens within a few seconds. "
                 "If the lock stays shut, check that Bluetooth is switched on and scan again. "
                 "You can also type the number of the bike into the app.",
    "parking": "End every ride at a station or inside a marked parking zone. "
               "The app shows the zones as green areas on the map. "
               "Leaving a bike outside a zone costs a fee of 5 euros. "
               "Never leave a bike where it blocks a pavement or a doorway.",
    "helmets": "A helmet is not included with the bike. You can borrow a helmet for free at every staffed station. "
               "Riders younger than 16 must wear a helmet. "
               "Return the helmet to any staffed station within 24 hours.",
    "repairs": "Check the brakes and the tyres before you set off. Report a flat tyre or a broken brake in the app. "
               "A ride on a bike that you report within two minutes is free. "
               "Our mechanics collect a reported bike on the same day.",
    "account": "You must be 14 or older to open an account. "
               "Payment is by card, and a receipt for every ride arrives by email. "
               "You can pause your account for up to three months. "
               "To close your account, write to the support team.",
}

def split_sentences(text):
    return [p.strip() + "." for p in text.split(".") if p.strip()]

def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

# Chunks of two sentences that overlap by one, each with its source.
chunks = []
for name, page in docs.items():
    sentences = split_sentences(page)
    for i in range(len(sentences) - 1):
        chunks.append({"source": name, "text": " ".join(sentences[i:i + 2])})

# The bag of words, then the TF-IDF weights: one row per chunk.
vocab = sorted({word for chunk in chunks for word in tokenize(chunk["text"])})
column_of = {word: i for i, word in enumerate(vocab)}

def count_vector(text):
    vec = np.zeros(len(vocab))
    for word in tokenize(text):
        if word in column_of:
            vec[column_of[word]] += 1
    return vec

counts = np.array([count_vector(chunk["text"]) for chunk in chunks])
idf = np.log(len(chunks) / (counts > 0).sum(axis=0))
tfidf = counts * idf

question = "How much does a day pass cost?"
```

## step: vectorize

The question has to go through the same steps as the chunks: the same tokenizer, the same vocabulary, the same weights. Only then do its numbers mean what theirs mean.

Write `vectorize(text)`: the count vector of the text, multiplied by `idf`. Then `q` is the vector of the question. The loop prints the words of the question that have a weight.

```python starter
def vectorize(text):
    return ...

q = vectorize(question)
for i in np.nonzero(q)[0]:
    print(vocab[i], round(float(q[i]), 2))
```

```python solution
def vectorize(text):
    return count_vector(text) * idf

q = vectorize(question)
for i in np.nonzero(q)[0]:
    print(vocab[i], round(float(q[i]), 2))
```

```python check
_need("vectorize", "q")
assert callable(vectorize), "`vectorize` should be a function: `def vectorize(text):`."
_v = vectorize("Helmet, helmet and a zeppelin")
assert isinstance(_v, np.ndarray) and _v.shape == idf.shape, "`vectorize` should return an array with one entry per word of `vocab`: `count_vector(text) * idf`."
assert not np.allclose(_v, count_vector("Helmet, helmet and a zeppelin")), "`vectorize` returns plain counts. Multiply them by the weights: `count_vector(text) * idf`."
assert np.allclose(_v, count_vector("Helmet, helmet and a zeppelin") * idf), "`vectorize(text)` should be `count_vector(text) * idf`, for any text."
assert isinstance(q, np.ndarray) and np.allclose(q, count_vector(question) * idf), "`q` should be the vector of the question: `q = vectorize(question)`."
```

- hint: `count_vector(text)` counts the words. Multiplying by `idf` weights them, as it did for the chunks.
- hint: `return count_vector(text) * idf`

> success: Three words of the question have a weight: "a" with 0.12, "day" with 1.79 and "pass" with 2.2. The others are not in the vocabulary. That includes "cost": the pages say "costs", and to this code those are two unrelated words.

## step: cosine

A long chunk has more words than a short one, and so larger numbers. To compare fairly, ignore how long the vectors are and compare only their direction. The **cosine similarity** does that:

$$\cos(a, b) = \frac{a \cdot b}{\|a\| \, \|b\|}$$

The top is the dot product, `a @ b`: it is large when the two texts share words with heavy weights. The bottom is the two lengths multiplied, and `np.linalg.norm(a)` is the length of `a`. Our vectors have no negative entries, so the result runs from 0 (no word in common) to 1 (the same mix of words).

A text without any known word has a vector of zeros, of length 0, and dividing by 0 is not allowed. The `if` takes care of that case: nothing in common, similarity 0.

Finish `cosine(a, b)`.

```python starter
def cosine(a, b):
    lengths = np.linalg.norm(a) * np.linalg.norm(b)
    if lengths == 0:
        return 0.0
    return ...

print(round(cosine(tfidf[2], q), 3))
print(round(cosine(tfidf[8], q), 3))
```

```python solution
def cosine(a, b):
    lengths = np.linalg.norm(a) * np.linalg.norm(b)
    if lengths == 0:
        return 0.0
    return float(a @ b / lengths)

print(round(cosine(tfidf[2], q), 3))
print(round(cosine(tfidf[8], q), 3))
```

```python check
_need("cosine")
assert callable(cosine), "`cosine` should be a function: `def cosine(a, b):`."
_c = cosine(np.array([3.0, 4.0]), np.array([4.0, 3.0]))
assert isinstance(_c, (float, np.floating)), "`cosine` should return a number. Replace the dots with `float(a @ b / lengths)`."
assert abs(_c - 0.96) < 1e-9, "For (3, 4) and (4, 3) the cosine is 24 / 25 = 0.96: the dot product divided by both lengths. Use `a @ b / lengths`."
assert abs(cosine(np.array([1.0, 2.0]), np.array([10.0, 20.0])) - 1) < 1e-9, "Two vectors that point the same way should have a cosine of 1, whatever their lengths. Divide `a @ b` by `lengths`."
assert cosine(np.array([1.0, 0.0]), np.array([0.0, 5.0])) == 0, "Two texts with no word in common should have a cosine of 0."
assert cosine(np.zeros(2), np.array([1.0, 2.0])) == 0, "A vector of zeros should give 0. Keep the `if lengths == 0` lines."
```

- hint: The dot product of two vectors is `a @ b`. Divide it by `lengths`.
- hint: `return float(a @ b / lengths)`

> success: 0.565 for chunk 2, which holds the price of the day pass, and 0.003 for chunk 8, the parking chunk that won when words were only counted. The weights and the cosine together put them in the right order.

## step: scores

Compare the question with every chunk. `scores` is an array with one cosine per row of `tfidf`.

```python starter
scores = np.array([... for row in tfidf])

print(np.round(scores, 2))
```

```python solution
scores = np.array([cosine(row, q) for row in tfidf])

print(np.round(scores, 2))
```

```python check
_need("scores")
assert isinstance(scores, np.ndarray) and scores.shape == (len(chunks),), "`scores` should be an array with one number per chunk, 18 in all: `np.array([cosine(row, q) for row in tfidf])`."
assert scores.dtype.kind == "f", "`scores` should hold numbers. Put `cosine(row, q)` in place of the dots."
_qv = count_vector(question) * idf
assert np.allclose(scores, tfidf @ _qv / (np.linalg.norm(tfidf, axis=1) * np.linalg.norm(_qv))), "`scores[i]` should be the cosine of row `i` of `tfidf` and the question's vector: `cosine(row, q)`."
```

- hint: For each `row`, the score is its cosine with `q`.
- hint: `scores = np.array([cosine(row, q) for row in tfidf])`

> success: Most chunks score 0: they share no word with the question, or only "a", which weighs next to nothing. Three chunks stand out, with 0.56, 0.34 and 0.14.

## step: top-k

A search returns the best few, not all 18. `np.argsort(scores)` gives the positions of the chunks in order from the lowest score to the highest. Reverse it with `[::-1]` and keep the first `k`:

```python
s = np.array([0.1, 0.7, 0.4])
np.argsort(s)[::-1][:2]   # array([1, 2])
```

Compute `top`, the positions of the `k` best chunks, best first.

```python starter
k = 3
top = ...

for i in top:
    print(round(float(scores[i]), 2), chunks[i]["source"], "|", chunks[i]["text"])
```

```python solution
k = 3
top = np.argsort(scores)[::-1][:k]

for i in top:
    print(round(float(scores[i]), 2), chunks[i]["source"], "|", chunks[i]["text"])
```

```python check
_need("top")
assert isinstance(top, (list, np.ndarray)) and len(top) == 3, "`top` should hold three positions: `np.argsort(scores)[::-1][:k]`."
_qv = count_vector(question) * idf
_best = [int(i) for i in np.argsort(tfidf @ _qv / np.linalg.norm(tfidf, axis=1))[::-1][:3]]
assert sorted(int(i) for i in top) == sorted(_best), "`top` should be the positions of the three highest scores. `np.argsort` starts with the lowest, so reverse it: `np.argsort(scores)[::-1][:k]`."
assert [int(i) for i in top] == _best, "The best chunk should come first. Reverse before you cut: `np.argsort(scores)[::-1][:k]`."
```

- hint: Sort the positions, reverse them, and keep `k` of them.
- hint: `top = np.argsort(scores)[::-1][:k]`

> success: First the chunk with the answer. Second its neighbour, which holds the same sentence because the chunks overlap. Third, far behind, a repairs chunk that matched on one word, the "day" in "on the same day".

## step: search

Put the steps into one function. `search(question, k)` turns the question into a vector, scores every chunk, and returns the `k` best chunks as a list, best first.

The last line is written for you. It turns positions into chunks, and it leaves out every chunk with a score of 0. A chunk that shares no word with the question is not a result, even if that makes the list shorter than `k`.

```python starter
def search(question, k=3):
    q = vectorize(question)
    scores = ...
    top = ...
    return [chunks[i] for i in top if scores[i] > 0]

for chunk in search("Do I have to wear a helmet?", 2):
    print(chunk["source"], "|", chunk["text"])
```

```python solution
def search(question, k=3):
    q = vectorize(question)
    scores = np.array([cosine(row, q) for row in tfidf])
    top = np.argsort(scores)[::-1][:k]
    return [chunks[i] for i in top if scores[i] > 0]

for chunk in search("Do I have to wear a helmet?", 2):
    print(chunk["source"], "|", chunk["text"])
```

```python check
_need("search")
assert callable(search), "`search` should be a function: `def search(question, k=3):`."
_hits = search("How much does a day pass cost?", 3)
assert isinstance(_hits, list) and all(isinstance(c, dict) and "source" in c and "text" in c for c in _hits), "`search` should return a list of chunks. Keep the `return` line as it is."
assert len(_hits) == 3, "`search(question, 3)` should return three chunks here. Keep the first `k` positions: `np.argsort(scores)[::-1][:k]`."
assert _hits == [chunks[2], chunks[1], chunks[14]], "For the day pass, `search` should return chunks 2, 1 and 14, as in the last step. Compute `scores` with `cosine(row, q)` and `top` with `np.argsort(scores)[::-1][:k]`."
_helmet = search("Do I have to wear a helmet?", 1)
assert len(_helmet) == 1, "`search(question, 1)` should return one chunk. Use the argument `k`, not a fixed number."
assert _helmet[0]["source"] == "helmets", "A question about helmets should find a helmets chunk. Inside the function, score with the `q` made from its own `question`."
assert search("Zeppelins? Xylophones?", 3) == [], "A question without any known word should return an empty list. Keep the `if scores[i] > 0` in the last line."
```

- hint: The two lines are the ones from the last two steps, with `k` for the number of results.
- hint: `scores = np.array([cosine(row, q) for row in tfidf])` and `top = np.argsort(scores)[::-1][:k]`

> success: Two chunks from the helmets page, and both hold the rule about riders younger than 16. A different question, and the same few lines find the right place.

## recap

You built a search:

```python
def search(question, k=3):
    q = vectorize(question)
    scores = np.array([cosine(row, q) for row in tfidf])
    top = np.argsort(scores)[::-1][:k]
    return [chunks[i] for i in top if scores[i] > 0]
```

The question becomes a vector in the same way as the chunks, the **cosine similarity** scores every chunk, and `np.argsort` picks the top `k`.

Real retrieval has this shape too: a vector for the question, a vector for every chunk, and the nearest ones win. Two things differ. The vectors usually come from a neural network instead of word counts. And with millions of chunks nobody compares the question with every row: an index finds the nearest vectors without looking at most of them.

Next: hand the passages that `search` finds to a language model.
