---
title: Nearest words
summary: Compare one word with a whole vocabulary in a single multiplication, and do arithmetic with meanings.
minutes: 8
level: Intermediate
concepts: embedding matrix, matrix product, argsort, analogies
---

Comparing words one pair at a time is fine for four words. A vocabulary has tens of thousands. So the embeddings are kept in one table, a **matrix** with one row per word, and a word is compared with all the others in a single multiplication.

`E` below is such a table for six words, with four made-up numbers each: roughly "royal", "male", "female" and "fruit". Row `i` of `E` is the vector of `words[i]`.

```python setup
import numpy as np

words = ["king", "queen", "man", "woman", "apple", "pear"]
E = np.array([
    [0.9, 0.8, 0.1, 0.0],  # king
    [0.9, 0.1, 0.8, 0.0],  # queen
    [0.1, 0.9, 0.1, 0.0],  # man
    [0.1, 0.1, 0.9, 0.0],  # woman
    [0.0, 0.1, 0.1, 0.9],  # apple
    [0.0, 0.0, 0.1, 0.8],  # pear
])
```

## step: unit

The cosine divides by the lengths of both vectors. Do that division once, ahead of time: scale every row of `E` to length 1. For vectors of length 1, the dot product *is* the cosine.

`np.linalg.norm(E, axis=1, keepdims=True)` gives the length of each row, as a column of six numbers. Divide `E` by it.

```python starter
lengths = np.linalg.norm(E, axis=1, keepdims=True)
unit = ...
print(np.linalg.norm(unit, axis=1))
```

```python solution
lengths = np.linalg.norm(E, axis=1, keepdims=True)
unit = E / lengths
print(np.linalg.norm(unit, axis=1))
```

```python check
_need("unit")
assert isinstance(unit, np.ndarray) and unit.shape == E.shape, "`unit` should have the same shape as `E`: six rows of four numbers. Use `E / lengths`."
assert np.allclose(np.linalg.norm(unit, axis=1), 1), "Every row of `unit` should have length 1. Divide `E` by `lengths`."
assert np.allclose(unit, E / np.linalg.norm(E, axis=1, keepdims=True)), "`unit` should be each row of `E` divided by its own length: `E / lengths`."
```

- hint: `lengths` has one number per row. NumPy divides each row by its own number.
- hint: `unit = E / lengths`

> success: Six rows, each of length 1. `keepdims=True` kept the lengths as a column, which is what lets NumPy divide row by row.

## step: all-at-once

Multiplying a matrix by a vector, `M @ v`, takes the dot product of *every row* of `M` with `v`, and returns them all.

So one multiplication compares "king" with all six words. Compute `sims`: the matrix `unit` times the unit vector of "king".

```python starter
king = unit[words.index("king")]
sims = ...
for word, s in zip(words, sims):
    print(f"{word:6} {s:.2f}")
```

```python solution
king = unit[words.index("king")]
sims = unit @ king
for word, s in zip(words, sims):
    print(f"{word:6} {s:.2f}")
```

```python check
_need("sims")
assert isinstance(sims, np.ndarray) and sims.shape == (len(words),), "`sims` should be six numbers, one per word: `unit @ king`."
_unit = E / np.linalg.norm(E, axis=1, keepdims=True)
assert np.allclose(sims, _unit @ _unit[0]), "`sims` should be the matrix `unit` times the vector `king`: `unit @ king`."
```

- hint: The matrix goes on the left, the vector on the right.
- hint: `sims = unit @ king`

> success: "king" matches itself with 1.00. Then come "man" and "queen", which each share one of its two properties, and the fruit at the bottom.

## step: nearest

Now the function that a search engine or a recommender is built on. Write `nearest(vector, k)`: it returns the `k` words whose embeddings are most similar to `vector`, the best first.

`np.argsort(-sims)` gives the positions in order from the largest similarity to the smallest.

```python starter
def nearest(vector, k):
    v = vector / np.linalg.norm(vector)
    sims = ...
    order = np.argsort(-sims)[:k]
    return [words[i] for i in order]

print(nearest(E[words.index("apple")], 2))
```

```python solution
def nearest(vector, k):
    v = vector / np.linalg.norm(vector)
    sims = unit @ v
    order = np.argsort(-sims)[:k]
    return [words[i] for i in order]

print(nearest(E[words.index("apple")], 2))
```

```python check
_need("nearest")
assert callable(nearest), "`nearest` should be a function."
_r = nearest(E[4], 2)
assert isinstance(_r, list) and all(isinstance(w, str) for w in _r), "`nearest` should return a list of words."
assert _r == ["apple", "pear"], "The two words nearest to \"apple\" should be \"apple\" and \"pear\". Compare `v` with every row: `sims = unit @ v`."
assert nearest(E[0], 3) == ["king", "man", "queen"], "The three words nearest to \"king\" should be \"king\", \"man\" and \"queen\", in that order."
assert nearest(5 * E[2], 1) == ["man"], "A longer vector in the same direction should give the same answer. Compare with `v`, the vector scaled to length 1."
```

- hint: This is the multiplication from the last step, with `v` in place of `king`.
- hint: `sims = unit @ v`

> success: The whole search is one matrix product and one sort.

## step: analogy

Vectors can be added and subtracted, and with embeddings that does something remarkable. Take "king", subtract "man", add "woman": remove what makes a king male and put in what makes a woman female.

Compute that vector as `target`, and ask `nearest` which word is closest to it.

```python starter
def e(word):
    return E[words.index(word)]

target = ...
answer = nearest(target, 1)[0]
print(answer)
```

```python solution
def e(word):
    return E[words.index(word)]

target = e("king") - e("man") + e("woman")
answer = nearest(target, 1)[0]
print(answer)
```

```python check
_need("target", "answer")
assert isinstance(target, np.ndarray) and target.shape == (E.shape[1],), "`target` should be one vector of four numbers: `e(\"king\") - e(\"man\") + e(\"woman\")`."
assert np.allclose(target, E[0] - E[2] + E[3]), "`target` should be king minus man plus woman: `e(\"king\") - e(\"man\") + e(\"woman\")`."
assert answer == "queen", "`answer` should be the word nearest to `target`: `nearest(target, 1)[0]`."
```

- hint: `e("king")` is the vector of "king". Subtract one vector and add another.
- hint: `target = e("king") - e("man") + e("woman")`

> success: "queen". Nobody put that rule in. With real embeddings, learned from text, the same arithmetic works, because the difference between "man" and "woman" points in much the same direction as the difference between "king" and "queen".

## recap

- The embeddings of a vocabulary are one **matrix**: a row per word.
- `M @ v` compares a vector with every row at once. With rows of length 1, the results are cosines.
- `np.argsort` turns the similarities into a ranking: the **nearest** words.
- Directions carry meaning: king − man + woman lands next to queen.

This is how "search by meaning" works: every document becomes a vector, and a question is answered with the documents nearest to the question's vector.

Next: how a model gets from token ids to these vectors.
