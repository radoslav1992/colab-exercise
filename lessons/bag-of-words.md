---
title: Texts as word counts
summary: Turn every chunk into a row of word counts, so that a program can compare texts with arithmetic.
minutes: 9
level: Intermediate
concepts: bag of words, vocabulary, count vectors, NumPy
---

You have 18 chunks of Ringbell's help pages and a question: "How much does a day pass cost?" Which chunk answers it? To a program, a chunk and a question are strings of characters. To compare them it needs numbers.

The oldest way to get numbers is to count words. Make a list of every word that occurs in the chunks, the **vocabulary**, and describe each text by how often it uses each of those words. The order of the words is thrown away, as if they had been tipped into a bag, so this is called a **bag of words**.

In this lesson you build the counts for all chunks as one NumPy matrix, compare the question with every chunk, and see where plain counting goes wrong.

The setup holds the help pages and the chunks from the last lesson: two sentences each, overlapping by one, each with its `"source"`.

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

# Chunks of two sentences that overlap by one, each with its source.
chunks = []
for name, page in docs.items():
    sentences = split_sentences(page)
    for i in range(len(sentences) - 1):
        chunks.append({"source": name, "text": " ".join(sentences[i:i + 2])})

question = "How much does a day pass cost?"
```

## step: tokenize

Before counting, decide what a word is. "Helmet", "helmet" and "helmet." should be the same word, so make the text lower-case and leave the punctuation out.

`re.findall(pattern, text)` returns every part of a text that fits a pattern. The pattern `r"[a-z0-9]+"` means "a run of letters or digits":

```python
re.findall(r"[a-z0-9]+", "wet roads, 2 brakes.")   # ['wet', 'roads', '2', 'brakes']
```

The pattern knows small letters only, so the text has to be lower-cased first, with `text.lower()`. Finish `tokenize(text)`.

```python starter
def tokenize(text):
    return re.findall(r"[a-z0-9]+", ...)

print(tokenize(chunks[0]["text"]))
```

```python solution
def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

print(tokenize(chunks[0]["text"]))
```

```python check
_need("tokenize")
assert callable(tokenize), "`tokenize` should be a function: `def tokenize(text):`."
_out = tokenize("Wear a Helmet. Always!")
assert isinstance(_out, list), "`tokenize` should return a list of words. Keep `re.findall` and give it `text.lower()`."
assert _out == ["wear", "a", "helmet", "always"], "`tokenize(\"Wear a Helmet. Always!\")` should be the four words in small letters. Search in `text.lower()`, not in `text`."
assert tokenize("12 euros") == ["12", "euros"], "Numbers are words too: `tokenize(\"12 euros\")` should be `[\"12\", \"euros\"]`."
```

- hint: The second argument of `re.findall` is the text to search. It should be the lower-case version of `text`.
- hint: `return re.findall(r"[a-z0-9]+", text.lower())`

> success: Fourteen words, all in small letters, and the full stops are gone.

## step: vocabulary

The **vocabulary** is every different word that occurs in any chunk, in alphabetical order.

Collect the words in a set, which keeps one of each. `words.update(some_list)` adds every item of a list to the set `words`. Add the tokens of every chunk.

```python starter
words = set()
for chunk in chunks:
    ...
vocab = sorted(words)

print(len(vocab), "words")
print(vocab[:12])
```

```python solution
words = set()
for chunk in chunks:
    words.update(tokenize(chunk["text"]))
vocab = sorted(words)

print(len(vocab), "words")
print(vocab[:12])
```

```python check
_need("vocab")
assert isinstance(vocab, list) and len(vocab) > 0, "`vocab` is still empty. Inside the loop: `words.update(tokenize(chunk[\"text\"]))`."
_expected = sorted({w for c in chunks for w in re.findall(r"[a-z0-9]+", c["text"].lower())})
assert set(vocab) == set(_expected), "`vocab` should hold every word of every chunk, as `tokenize` returns them: 136 words. Add `tokenize(chunk[\"text\"])` to `words`."
assert vocab == _expected, "`vocab` should have each word once, in alphabetical order: `vocab = sorted(words)`."
```

- hint: The text of a chunk is `chunk["text"]`. Its words are `tokenize(chunk["text"])`.
- hint: `words.update(tokenize(chunk["text"]))`

> success: 136 different words. Numbers sort before letters, which is why the list starts with "1" and "12".

## step: columns

Each word of the vocabulary gets a column in a table of counts. To find the column of a word quickly, make a dictionary `column_of` that maps every word to its position in `vocab`.

`enumerate(vocab)` gives pairs of a position and a word.

```python starter
column_of = ...

print(column_of["helmet"], column_of["pass"])
```

```python solution
column_of = {word: i for i, word in enumerate(vocab)}

print(column_of["helmet"], column_of["pass"])
```

```python check
_need("column_of")
assert isinstance(column_of, dict), "`column_of` should be a dictionary: `{word: i for i, word in enumerate(vocab)}`."
assert set(column_of) == set(vocab), "`column_of` should have one entry for every word in `vocab`."
assert all(column_of[w] == i for i, w in enumerate(vocab)), "Each word should map to its position in `vocab`, so that `vocab[column_of[\"helmet\"]]` is \"helmet\"."
```

- hint: A dictionary can be built in one line: `{key: value for ... in ...}`.
- hint: `column_of = {word: i for i, word in enumerate(vocab)}`

> success: Column 56 will count "helmet" and column 88 will count "pass".

## step: count-vector

Now a text can become numbers. Its **count vector** has one entry per word of the vocabulary: how many times the text uses that word. Most entries are 0.

`np.zeros(len(vocab))` is an array of zeros of the right length. Go through the words of the text and add 1 in the column of each. A word that is not in the vocabulary has no column, and the `if` skips it.

```python starter
def count_vector(text):
    vec = np.zeros(len(vocab))
    for word in tokenize(text):
        if word in column_of:
            ...
    return vec

v = count_vector("A helmet is a helmet.")
print(v.sum(), v[column_of["helmet"]])
```

```python solution
def count_vector(text):
    vec = np.zeros(len(vocab))
    for word in tokenize(text):
        if word in column_of:
            vec[column_of[word]] += 1
    return vec

v = count_vector("A helmet is a helmet.")
print(v.sum(), v[column_of["helmet"]])
```

```python check
_need("count_vector")
assert callable(count_vector), "`count_vector` should be a function: `def count_vector(text):`."
_v = count_vector("A helmet is a helmet.")
assert isinstance(_v, np.ndarray) and _v.shape == (len(vocab),), "`count_vector` should return an array with one entry per word of `vocab`. Keep `vec = np.zeros(len(vocab))` and `return vec`."
assert _v.sum() > 0, "The vector is still all zeros. Inside the `if`: `vec[column_of[word]] += 1`."
assert _v[column_of["helmet"]] == 2 and _v[column_of["a"]] == 2 and _v[column_of["is"]] == 1, "\"A helmet is a helmet.\" has \"helmet\" twice, \"a\" twice and \"is\" once. Add 1 for each word: `vec[column_of[word]] += 1`."
assert _v.sum() == 5, "Only the columns of the words in the text should be counted: five words, so the entries add up to 5."
assert count_vector("A zeppelin!").sum() == 1, "A word that is not in the vocabulary should be skipped: \"A zeppelin!\" counts only the \"a\"."
```

- hint: The column of a word is `column_of[word]`. Add 1 to that entry of `vec`.
- hint: `vec[column_of[word]] += 1`

> success: Five words counted, two of them "helmet". The other 133 entries of the vector are 0.

## step: matrix

Do that for every chunk and stack the vectors: a matrix with one row per chunk and one column per word. `np.array(list_of_vectors)` builds it.

```python starter
counts = ...

print(counts.shape)
print(counts[9, column_of["helmet"]])
```

```python solution
counts = np.array([count_vector(chunk["text"]) for chunk in chunks])

print(counts.shape)
print(counts[9, column_of["helmet"]])
```

```python check
_need("counts")
assert isinstance(counts, np.ndarray), "`counts` should be a NumPy array: `np.array([count_vector(chunk[\"text\"]) for chunk in chunks])`."
assert counts.shape == (len(chunks), len(vocab)), "`counts` should have one row per chunk and one column per word: 18 rows and 136 columns."
assert all(counts[i].sum() == len(re.findall(r"[a-z0-9]+", c["text"].lower())) for i, c in enumerate(chunks)), "Row `i` should be the count vector of `chunks[i][\"text\"]`, so each row adds up to the number of words in its chunk."
assert np.array_equal(counts, np.array([count_vector(c["text"]) for c in chunks])), "Row `i` of `counts` should be `count_vector(chunks[i][\"text\"])`."
```

- hint: Make a list with the count vector of every chunk's text, and give the list to `np.array`.
- hint: `counts = np.array([count_vector(chunk["text"]) for chunk in chunks])`

> success: 18 rows and 136 columns. Chunk 9 is the first one from the helmets page, and it says "helmet" twice.

## step: compare

With numbers, comparing is arithmetic. Take the count vector of the question, `q`. For one chunk, multiply its row with `q` entry by entry and add up the products: every word the two texts share adds to the total, and every other word adds 0. That sum is the **dot product**.

`counts @ q` computes it for all rows at once and returns one score per chunk. `np.argmax` then gives the position of the highest score.

```python starter
q = count_vector(question)
scores = ...
best = int(np.argmax(scores))

print(scores)
print(chunks[best]["source"], "|", chunks[best]["text"])
```

```python solution
q = count_vector(question)
scores = counts @ q
best = int(np.argmax(scores))

print(scores)
print(chunks[best]["source"], "|", chunks[best]["text"])
```

```python check
_need("q", "scores", "best")
assert isinstance(scores, np.ndarray), "`scores` should be a NumPy array: `counts @ q`."
assert scores.shape == (len(chunks),), "`scores` should have one number per chunk, 18 in all. Use `counts @ q`."
assert np.allclose(scores, counts @ count_vector(question)), "`scores` should be the dot product of every row of `counts` with the question's vector: `counts @ q`."
assert best == int(np.argmax(counts @ count_vector(question))), "`best` should be the position of the highest score: `int(np.argmax(scores))`."
```

- hint: The operator `@` multiplies a matrix by a vector: one dot product per row.
- hint: `scores = counts @ q`

> success: The winner is a parking chunk with a score of 6. It says "a" six times, and the question has an "a". The pricing chunk that holds the answer shares "a", "day" and "pass" with the question and gets 5. Counting takes "a" as seriously as "pass".

## recap

You turned text into numbers with a **bag of words**: a tokenizer, a **vocabulary** of 136 words, and a **count vector** per text. All chunks together are a matrix, and one `@` compares a question with every chunk.

Two things are lost on the way. The order of the words is gone: "the car hit the bike" and "the bike hit the car" get the same vector. And every word counts the same, so a text full of "a" and "the" looks similar to every question that has them. The first loss is one that search can live with. The second one made the wrong chunk win.

Next: weight each word by how rare it is, so that "pass" counts for more than "a".
