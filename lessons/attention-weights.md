---
title: Attention, one word at a time
summary: Let one word look at the others, weigh them by how well they match, and take its new meaning from the mix.
minutes: 8
level: Intermediate
concepts: attention, query, weights, weighted average
---

The vector of a word is the same wherever the word appears. But "bank" means one thing next to "river" and another next to "money". To get the meaning *in this sentence*, a word has to look at the words around it.

**Attention** is how a transformer does that. For one word, the **query**, it

1. scores every word of the sentence by how well it matches the query,
2. turns the scores into weights that add up to 1,
3. replaces the query's vector by the weighted average of all the vectors.

You do those three steps for the word "bank" in "the bank of the river". The vectors are made up, with three numbers each: roughly "money", "water" and "grammar". Look at "bank": it is as much money as water, because on its own it could be either.

```python setup
import numpy as np

words = ["the", "bank", "of", "the", "river"]
X = np.array([
    [0.0, 0.0, 2.0],  # the
    [1.5, 1.5, 0.0],  # bank
    [0.0, 0.2, 2.0],  # of
    [0.0, 0.0, 2.0],  # the
    [0.0, 3.0, 0.2],  # river
])
q = X[1]  # the query: "bank"


def softmax(z):
    z = z - z.max()
    exps = np.exp(z)
    return exps / exps.sum()
```

## step: scores

How well does each word match the query? The measure is the one from the lessons on vectors: the dot product. `X @ q` takes the dot product of every row of `X` with `q`.

Compute `scores`.

```python starter
scores = ...
for word, s in zip(words, scores):
    print(f"{word:6} {s:.2f}")
```

```python solution
scores = X @ q
for word, s in zip(words, scores):
    print(f"{word:6} {s:.2f}")
```

```python check
_need("scores")
assert isinstance(scores, np.ndarray) and scores.shape == (len(words),), "`scores` should be five numbers, one per word: `X @ q`."
assert np.allclose(scores, X @ X[1]), "`scores` should be the dot product of each row of `X` with the query: `X @ q`."
```

- hint: A matrix times a vector gives one dot product per row.
- hint: `scores = X @ q`

> success: "bank" matches itself, and "river" matches just as well, through the water they share. "the" and "of" have nothing in common with it.

## step: weights

Scores can be any size. To mix vectors with them, they have to be shares that add up to 1. You have the function for that already: the softmax.

Compute `weights`.

```python starter
weights = ...
for word, w in zip(words, weights):
    print(f"{word:6} {w:.3f}")
```

```python solution
weights = softmax(scores)
for word, w in zip(words, weights):
    print(f"{word:6} {w:.3f}")
```

```python check
_need("weights")
assert isinstance(weights, np.ndarray) and weights.shape == (len(words),), "`weights` should be five numbers, one per word: `softmax(scores)`."
assert abs(float(weights.sum()) - 1) < 1e-9, "The weights should add up to 1. Use `softmax(scores)`."
assert np.allclose(weights, softmax(X @ X[1])), "`weights` should be the softmax of the scores: `softmax(scores)`."
```

- hint: The softmax turns any scores into positive numbers that add up to 1.
- hint: `weights = softmax(scores)`

> success: These are the **attention weights**: "bank" gives 49% of its attention to itself, 49% to "river", and almost none to the rest.

## step: mix

Now the step that changes the meaning. The new vector of "bank" is the **weighted average** of all five vectors: each row of `X` times its weight, added up.

That is a vector times a matrix: `weights @ X`. Compute `new_bank`.

```python starter
new_bank = ...
print("before:", q)
print("after: ", new_bank.round(2))
```

```python solution
new_bank = weights @ X
print("before:", q)
print("after: ", new_bank.round(2))
```

```python check
_need("new_bank")
assert isinstance(new_bank, np.ndarray) and new_bank.shape == (X.shape[1],), "`new_bank` should be one vector of three numbers: `weights @ X`."
assert np.allclose(new_bank, softmax(X @ X[1]) @ X), "`new_bank` should be the rows of `X` mixed with the weights: `weights @ X`."
```

- hint: The vector of weights goes on the left of `@`, the matrix on the right.
- hint: `new_bank = weights @ X`

> success: Before, "bank" was as much money as water: 1.5 and 1.5. After, it is three times as much water as money. The word took its meaning from "river".

## step: scale

One detail from the real transformer. A dot product adds up one term per entry of the vectors, so longer vectors give larger scores. Real embeddings have hundreds of entries. Scores that large make the softmax put nearly everything on one word, and a network like that is hard to train.

The fix is to divide the scores by $\sqrt{d}$, where $d$ is the number of entries per vector. Compute `weights` again with that division.

```python starter
d = X.shape[1]
weights = ...
print(weights.round(3))
```

```python solution
d = X.shape[1]
weights = softmax(X @ q / np.sqrt(d))
print(weights.round(3))
```

```python check
_need("weights")
assert isinstance(weights, np.ndarray) and weights.shape == (len(words),), "`weights` should be five numbers, one per word."
assert abs(float(weights.sum()) - 1) < 1e-9, "The weights should add up to 1. Divide the scores *inside* the softmax: `softmax(X @ q / np.sqrt(d))`."
assert np.allclose(weights, softmax(X @ X[1] / np.sqrt(X.shape[1]))), "`weights` should be the softmax of the scores divided by `np.sqrt(d)`: `softmax(X @ q / np.sqrt(d))`."
```

- hint: Divide the scores by `np.sqrt(d)` before they go into the softmax.
- hint: `weights = softmax(X @ q / np.sqrt(d))`

> success: A little softer: 45% each for "bank" and "river", and the other words get slightly more. With three entries the division does not do much. With 768 it is the difference between a network that learns and one that does not.

## step: function

Put the three steps into one function. `attend(q, X)` returns the new vector for the query `q`, given the vectors `X` of the sentence: scores divided by $\sqrt{d}$, softmax, weighted average.

```python starter
def attend(q, X):
    d = X.shape[1]
    weights = ...
    return ...

print(attend(X[1], X).round(2))
```

```python solution
def attend(q, X):
    d = X.shape[1]
    weights = softmax(X @ q / np.sqrt(d))
    return weights @ X

print(attend(X[1], X).round(2))
```

```python check
_need("attend")
assert callable(attend), "`attend` should be a function: `def attend(q, X):`."
_out = attend(X[1], X)
assert _out is not None, "`attend` returns nothing yet: `return weights @ X`."
assert isinstance(_out, np.ndarray) and _out.shape == (X.shape[1],), "`attend(q, X)` should return one vector with as many entries as the vectors in `X`."
assert np.allclose(_out, softmax(X @ X[1] / np.sqrt(X.shape[1])) @ X), "`attend(X[1], X)` should be `softmax(X @ q / np.sqrt(d)) @ X`."
_Y = np.array([[1.0, 0.0], [0.0, 1.0], [2.0, 2.0]])
assert np.allclose(attend(_Y[0], _Y), softmax(_Y @ _Y[0] / np.sqrt(2)) @ _Y), "`attend` should use its own arguments `q` and `X`, so that it works for any sentence."
```

- hint: The weights are the line from the last step: `softmax(X @ q / np.sqrt(d))`.
- hint: Then return the mix: `return weights @ X`

> success: The same function works for every word. For "river", `attend(X[4], X)`, the vector hardly moves: it attends almost only to itself, because nothing else in the sentence is as watery.

## recap

Attention, for one word:

1. **Scores**: the dot product of the query with every word, divided by $\sqrt{d}$.
2. **Weights**: the softmax of the scores.
3. **Mix**: the weighted average of the vectors.

```python
def attend(q, X):
    d = X.shape[1]
    weights = softmax(X @ q / np.sqrt(d))
    return weights @ X
```

Nothing in it is specific to "bank". Every word can ask the same question, each with its own vector as the query. Doing that for all the words at once is **self-attention**, and it is the next lesson.

A real transformer adds one thing to this picture: three learned matrices that change the vectors before they are used as query, as the thing to match (the key) and as the thing to mix (the value). The arithmetic stays the same.
