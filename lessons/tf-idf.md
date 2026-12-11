---
title: Rare words matter more
summary: Weight every word by how rare it is across the chunks, so that a telling word outweighs one that is everywhere.
minutes: 8
level: Intermediate
concepts: document frequency, idf, tf-idf, argsort
---

Plain counting failed on "How much does a day pass cost?": a parking chunk won because it says "a" six times. The word "a" is in almost every chunk, so finding it tells you nothing about which chunk you want. The word "pass" is in two chunks. Finding it tells you a lot.

**TF-IDF** puts that into numbers. The count of a word in a chunk (the term frequency, TF) is multiplied by a weight that is large for rare words and small for common ones (the inverse document frequency, IDF). A "document" here is one unit of search, which for us is a chunk.

The setup holds the chunks, the vocabulary and the matrix `counts` from the last lesson: one row per chunk, one column per word, and `column_of[word]` is the column of a word.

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

# The bag of words: one row of counts per chunk, one column per word.
vocab = sorted({word for chunk in chunks for word in tokenize(chunk["text"])})
column_of = {word: i for i, word in enumerate(vocab)}

def count_vector(text):
    vec = np.zeros(len(vocab))
    for word in tokenize(text):
        if word in column_of:
            vec[column_of[word]] += 1
    return vec

counts = np.array([count_vector(chunk["text"]) for chunk in chunks])
```

## step: document-frequency

For every word, count the chunks that contain it at least once. This number is the word's **document frequency**.

`counts > 0` is a matrix of `True` and `False`: does this chunk have this word? `.sum(axis=0)` adds up each column, and `True` counts as 1. On a small matrix:

```python
m = np.array([[2, 0], [1, 0], [0, 3]])
(m > 0).sum(axis=0)   # array([2, 1])
```

Compute `df` from `counts`.

```python starter
df = ...

for word in ["a", "the", "bike", "helmet", "pass", "receipt"]:
    print(word, df[column_of[word]])
```

```python solution
df = (counts > 0).sum(axis=0)

for word in ["a", "the", "bike", "helmet", "pass", "receipt"]:
    print(word, df[column_of[word]])
```

```python check
_need("df")
assert isinstance(df, np.ndarray), "`df` should be a NumPy array: `(counts > 0).sum(axis=0)`."
assert df.shape == (len(vocab),), "`df` should have one number per word, 136 in all. Add up the columns with `axis=0`, not the rows."
assert not np.array_equal(df, counts.sum(axis=0)), "`df` counts chunks, not occurrences: a chunk that says \"a\" six times counts once. Use `(counts > 0).sum(axis=0)`."
assert np.array_equal(df, (counts > 0).sum(axis=0)), "`df` should be the number of chunks that contain each word: `(counts > 0).sum(axis=0)`."
```

- hint: First make the table of `True` and `False` with `counts > 0`, then add up its columns.
- hint: `df = (counts > 0).sum(axis=0)`

> success: "a" is in 16 of the 18 chunks and "the" in 12. "pass" and "receipt" are in 2 each.

## step: idf

The weight of a word is its **inverse document frequency**:

$$\text{idf}(w) = \log \frac{N}{\text{df}(w)}$$

$N$ is the number of chunks. A word that is in every chunk gets $\log 1 = 0$: it says nothing. The fewer chunks a word is in, the larger the fraction, and the larger the weight. The logarithm keeps the weights in a modest range, so that a word that is ten times rarer is not ten times as important.

`np.log` takes the logarithm of every entry of an array. Compute `idf`.

```python starter
idf = ...

for word in ["a", "the", "bike", "helmet", "pass", "receipt"]:
    print(word, round(float(idf[column_of[word]]), 2))
```

```python solution
idf = np.log(len(chunks) / df)

for word in ["a", "the", "bike", "helmet", "pass", "receipt"]:
    print(word, round(float(idf[column_of[word]]), 2))
```

```python check
_need("idf")
assert isinstance(idf, np.ndarray) and idf.shape == (len(vocab),), "`idf` should be an array with one weight per word: `np.log(len(chunks) / df)`."
assert np.all(idf >= 0), "No weight should be negative. The fraction is the number of chunks over `df`, not the other way round: `len(chunks) / df`."
assert np.allclose(idf, np.log(len(chunks) / (counts > 0).sum(axis=0))), "`idf` should be the logarithm of `len(chunks) / df`, with `np.log`."
```

- hint: The number of chunks is `len(chunks)`. Divide it by `df`, then take `np.log` of the result.
- hint: `idf = np.log(len(chunks) / df)`

> success: "a" weighs 0.12 and "pass" weighs 2.2, more than eighteen times as much. A word that is in one chunk only gets the highest weight there is here: log 18, about 2.89.

## step: weights

Now multiply every count by the weight of its word. `counts` has one column per word and `idf` has one number per word, so `counts * idf` does it: NumPy multiplies each row of the matrix by `idf`, entry by entry.

```python
np.array([[1, 2], [3, 0]]) * np.array([10, 0.5])   # [[10, 1], [30, 0]]
```

The result is the TF-IDF matrix. Call it `tfidf`. Row 8 is the parking chunk that won by counting.

```python starter
tfidf = ...

print(tfidf.shape)
for word in ["a", "pavement"]:
    col = column_of[word]
    print(word, counts[8, col], "->", round(float(tfidf[8, col]), 2))
```

```python solution
tfidf = counts * idf

print(tfidf.shape)
for word in ["a", "pavement"]:
    col = column_of[word]
    print(word, counts[8, col], "->", round(float(tfidf[8, col]), 2))
```

```python check
_need("tfidf")
assert isinstance(tfidf, np.ndarray), "`tfidf` should be a NumPy array: `counts * idf`."
assert tfidf.shape == counts.shape, "`tfidf` should have the shape of `counts`: 18 rows and 136 columns. Use `*`, which multiplies entry by entry, not `@`."
assert np.allclose(tfidf, counts * np.log(len(chunks) / (counts > 0).sum(axis=0))), "Every count should be multiplied by the weight of its word: `counts * idf`."
```

- hint: The ordinary `*` multiplies each row of `counts` by `idf`.
- hint: `tfidf = counts * idf`

> success: Six times "a" is now worth 0.71 in this chunk. One "pavement" is worth 2.89.

## step: top-words

Which words carry a chunk now? `np.argsort(v)` returns the positions of `v` in order, from its smallest entry to its largest. Reversed with `[::-1]`, the largest comes first, and `[:n]` keeps the first `n`.

```python
v = np.array([0.2, 0.9, 0.5])
np.argsort(v)[::-1][:2]   # array([1, 2])
```

Write `top_words(vec, n)`: the `n` words with the largest entries in `vec`, heaviest first.

```python starter
def top_words(vec, n):
    order = ...
    return [vocab[i] for i in order]

print("by count: ", top_words(counts[8], 2))
print("by weight:", top_words(tfidf[8], 2))
```

```python solution
def top_words(vec, n):
    order = np.argsort(vec)[::-1][:n]
    return [vocab[i] for i in order]

print("by count: ", top_words(counts[8], 2))
print("by weight:", top_words(tfidf[8], 2))
```

```python check
_need("top_words")
assert callable(top_words), "`top_words` should be a function: `def top_words(vec, n):`."
_v = np.zeros(len(vocab))
_v[3], _v[7], _v[10] = 2.0, 1.0, 5.0
_out = top_words(_v, 2)
assert isinstance(_out, list) and len(_out) == 2, "`top_words(vec, 2)` should return a list of two words. Keep the first `n` positions: `[:n]`."
assert set(_out) == {vocab[10], vocab[3]}, "`top_words` should return the words with the largest entries. `np.argsort(vec)` starts with the smallest, so reverse it: `np.argsort(vec)[::-1][:n]`."
assert _out == [vocab[10], vocab[3]], "The heaviest word should come first. Reverse before you cut: `np.argsort(vec)[::-1][:n]`."
assert top_words(_v, 3) == [vocab[10], vocab[3], vocab[7]], "`top_words(vec, 3)` should return three words. Use `n`, not a fixed number."
```

- hint: Sort the positions with `np.argsort(vec)`, reverse them with `[::-1]`, and keep `n` of them.
- hint: `order = np.argsort(vec)[::-1][:n]`

> success: By count, the chunk is about "a" and "bike". By weight, its top words are ones that no other chunk has, such as "pavement" and "doorway". Seven of its words tie at 2.89, and NumPy shows you two of them.

## step: keywords

Do the same for every chunk. `keywords` is a list with the three heaviest words of each row of `tfidf`. A loop over a matrix gives its rows one by one.

```python starter
keywords = ...

for chunk, words in zip(chunks, keywords):
    print(chunk["source"], words)
```

```python solution
keywords = [top_words(row, 3) for row in tfidf]

for chunk, words in zip(chunks, keywords):
    print(chunk["source"], words)
```

```python check
_need("keywords")
assert isinstance(keywords, list) and len(keywords) == len(chunks), "`keywords` should be a list with one entry per chunk: `[top_words(row, 3) for row in tfidf]`."
assert all(isinstance(k, list) and len(k) == 3 and all(isinstance(w, str) for w in k) for k in keywords), "Every entry of `keywords` should be a list of three words: `top_words(row, 3)`."
assert keywords[2][:2] == ["pass", "day"], "The third chunk should lead with \"pass\" and \"day\". Take the words from the rows of `tfidf`, not of `counts`."
assert keywords == [top_words(row, 3) for row in tfidf], "`keywords` should be `top_words(row, 3)` for every row of `tfidf`."
```

- hint: `for row in tfidf` goes through the chunks' vectors. Call `top_words` on each.
- hint: `keywords = [top_words(row, 3) for row in tfidf]`

> success: Read the list as a summary of each chunk. The third chunk, which says "day pass" twice, leads with "pass" and "day", and all three helmet chunks lead with "helmet". Some small words are still on top in the account chunks, such as "by" and "to": among only 18 chunks, a word like "by" is rare by chance.

## recap

**TF-IDF** weights a word in a chunk by two things: how often the chunk uses it, and how few chunks use it at all.

```python
df = (counts > 0).sum(axis=0)
idf = np.log(len(chunks) / df)
tfidf = counts * idf
```

Words that are everywhere fade, and the words that set a chunk apart carry it. Nobody had to write a list of unimportant words: the weights come from the collection itself, and with thousands of chunks they are much steadier than with 18.

Real implementations differ in details. Most add a little to the fraction so that no weight is exactly 0, and many dampen high counts. Search engines often use a refined form of the same idea called BM25.

Next: use these vectors to find the chunks that are closest to a question.
