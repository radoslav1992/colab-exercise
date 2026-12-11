---
title: From ids to vectors
summary: The first layer of every language model is a lookup in a table. See why, and turn a sentence into a matrix.
minutes: 7
level: Intermediate
concepts: one-hot, embedding layer, indexing, mean pooling
---

Two lessons ago a tokenizer turned text into ids. Since then you have worked with vectors. This lesson connects the two: how does a model get from the id of a token to its vector?

The answer is the **embedding layer**, the first layer of every language model. It is a table with one row per token, and all it does is look rows up. You will see why that is the same as a matrix multiplication, which is how the layer can be trained like the rest of the network.

```python setup
import numpy as np

words = ["king", "queen", "man", "woman", "apple", "pear"]
word_to_id = {word: i for i, word in enumerate(words)}
E = np.array([
    [0.9, 0.8, 0.1, 0.0],  # king
    [0.9, 0.1, 0.8, 0.0],  # queen
    [0.1, 0.9, 0.1, 0.0],  # man
    [0.1, 0.1, 0.9, 0.0],  # woman
    [0.0, 0.1, 0.1, 0.9],  # apple
    [0.0, 0.0, 0.1, 0.8],  # pear
])
```

## step: one-hot

A network works with vectors, so the plainest way to hand it a token is a **one-hot vector**: as long as the vocabulary, all zeros, with a single 1 at the position of the token.

Make the one-hot vector for "queen". `np.zeros(n)` gives `n` zeros.

```python starter
one_hot = np.zeros(len(words))
...
print(one_hot)
```

```python solution
one_hot = np.zeros(len(words))
one_hot[word_to_id["queen"]] = 1
print(one_hot)
```

```python check
_need("one_hot")
assert isinstance(one_hot, np.ndarray) and one_hot.shape == (len(words),), "`one_hot` should be six numbers, one per word in the vocabulary."
assert float(one_hot.sum()) == 1 and set(np.unique(one_hot)) <= {0.0, 1.0}, "`one_hot` should be all zeros with a single 1."
assert one_hot[word_to_id["queen"]] == 1, "The 1 should be at the position of \"queen\": `one_hot[word_to_id[\"queen\"]] = 1`."
```

- hint: `word_to_id["queen"]` is the position that gets the 1.
- hint: `one_hot[word_to_id["queen"]] = 1`

> success: With a real vocabulary this vector would have 50,000 entries, and all but one of them would be zero.

## step: multiply

Multiply the one-hot vector by the table: `one_hot @ E`. Each row of `E` is multiplied by its entry of `one_hot` and the results are added up. Every row but one is multiplied by 0.

Compute `row`, and compare it with the row of "queen" in `E`.

```python starter
row = ...
print(row)
print(E[word_to_id["queen"]])
```

```python solution
row = one_hot @ E
print(row)
print(E[word_to_id["queen"]])
```

```python check
_need("row")
assert isinstance(row, np.ndarray) and row.shape == (E.shape[1],), "`row` should be one vector of four numbers: `one_hot @ E`."
assert np.allclose(row, E[word_to_id["queen"]]), "`row` should be the one-hot vector times the table: `one_hot @ E`."
```

- hint: The vector goes on the left of `@` this time, the matrix on the right.
- hint: `row = one_hot @ E`

> success: The same four numbers. Multiplying by a one-hot vector *is* looking up a row, so nobody does the multiplication: the row is taken directly. That is all an embedding layer is.

## step: sentence

Take the shortcut for a whole sentence. Indexing a NumPy array with a list of positions returns those rows, in that order.

`ids` holds the ids of the tokens of a sentence. Look up all their vectors at once as `X`.

```python starter
sentence = ["woman", "king", "apple"]
ids = [word_to_id[w] for w in sentence]
X = ...
print(X.shape)
print(X)
```

```python solution
sentence = ["woman", "king", "apple"]
ids = [word_to_id[w] for w in sentence]
X = E[ids]
print(X.shape)
print(X)
```

```python check
_need("X")
assert isinstance(X, np.ndarray), "`X` should be a NumPy array: `E[ids]`."
assert X.shape == (3, E.shape[1]), "`X` should have one row per token of the sentence and four columns: shape (3, 4). Use `E[ids]`."
assert np.allclose(X, E[[word_to_id["woman"], word_to_id["king"], word_to_id["apple"]]]), "`X` should be the rows of `E` for the ids of the sentence, in order: `E[ids]`."
```

- hint: Put the list of ids in the square brackets, where a single position would go.
- hint: `X = E[ids]`

> success: Three tokens, four numbers each: a matrix of shape (3, 4). This matrix, one row per token, is what every later layer of a language model works on.

## step: average

The simplest way to get *one* vector for a whole sentence is to average its rows. `X.mean(axis=0)` averages down the columns, which leaves one number per column.

Compute `sentence_vec`.

```python starter
sentence_vec = ...
print(sentence_vec)
```

```python solution
sentence_vec = X.mean(axis=0)
print(sentence_vec)
```

```python check
_need("sentence_vec")
assert isinstance(sentence_vec, np.ndarray), "`sentence_vec` should be a NumPy array: `X.mean(axis=0)`."
assert sentence_vec.shape == (E.shape[1],), "`sentence_vec` should be one vector of four numbers. `axis=0` averages down the columns: `X.mean(axis=0)`."
assert np.allclose(sentence_vec, E[[3, 0, 4]].mean(axis=0)), "`sentence_vec` should be the average of the rows of `X`: `X.mean(axis=0)`."
```

- hint: The mean of an array along an axis: `.mean(axis=...)`. Averaging the rows together means going down the columns.
- hint: `sentence_vec = X.mean(axis=0)`

> success: One vector for the sentence. It works surprisingly well for search, but look at what it loses: "woman king apple" and "apple king woman" give exactly the same average.

## recap

- A **one-hot vector** marks one token of the vocabulary with a single 1.
- Multiplying it by the embedding table picks out one row. So the **embedding layer** is a lookup: `E[id]`.
- `E[ids]` looks up a whole sentence: a matrix with one row per token.
- **Averaging** the rows gives one vector for the sentence, but forgets the order of the words and treats every word alike.

That last point is the problem the track "Attention" solves, once the two tracks before it have shown how a network learns. In "the bank of the river", the word "bank" should take its meaning from "river", and not from "the" or "of". Letting each word decide which other words matter to it is called **attention**.
