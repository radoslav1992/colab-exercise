---
title: Self-attention
summary: Every word attends to every other word in one matrix product, and a mask stops a language model from looking ahead.
minutes: 9
level: Advanced
concepts: self-attention, row-wise softmax, causal mask
---

In the last lesson one word, "bank", looked at its sentence. In a transformer every word does that, at the same time. That is **self-attention**: the sentence attends to itself.

Doing it word by word would be a loop. With matrices it is three lines and no loop, which is why it runs fast on a graphics card. You write those lines here, and then the one addition a language model needs: a mask that stops a word from looking at the words after it.

The sentence and its vectors are the ones from the last lesson.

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
n, d = X.shape
```

## step: all-scores

For one query, the scores were `X @ q`: five numbers. For all five queries at once, they are a table of five by five: `X @ X.T`. Row `i` holds the scores of word `i` as the query, and `X.T` is `X` with rows and columns swapped.

Compute `scores`, divided by $\sqrt{d}$ as before.

```python starter
scores = ...
print(scores.shape)
print(scores.round(2))
```

```python solution
scores = X @ X.T / np.sqrt(d)
print(scores.shape)
print(scores.round(2))
```

```python check
_need("scores")
assert isinstance(scores, np.ndarray) and scores.shape == (n, n), "`scores` should be a table of five rows and five columns: `X @ X.T / np.sqrt(d)`."
assert np.allclose(scores, X @ X.T / np.sqrt(d)), "`scores` should be `X @ X.T`, divided by `np.sqrt(d)`."
```

- hint: Multiply `X` by its transpose `X.T`, then divide by `np.sqrt(d)`.
- hint: `scores = X @ X.T / np.sqrt(d)`

> success: Row 1 is the row of "bank" from the last lesson. The table is symmetric: "bank" matches "river" exactly as well as "river" matches "bank".

## step: softmax-rows

Each *row* of the table has to become weights that add up to 1. The softmax you know works on one list of scores. This one has to work on every row separately.

Two arguments make NumPy work row by row: `axis=1` takes the maximum or the sum along each row, and `keepdims=True` keeps the result as a column, so that it lines up with the rows again.

Complete `softmax_rows`.

```python starter
def softmax_rows(S):
    S = S - S.max(axis=1, keepdims=True)
    exps = np.exp(S)
    return ...

weights = softmax_rows(scores)
print(weights.round(2))
print("row sums:", weights.sum(axis=1))
```

```python solution
def softmax_rows(S):
    S = S - S.max(axis=1, keepdims=True)
    exps = np.exp(S)
    return exps / exps.sum(axis=1, keepdims=True)

weights = softmax_rows(scores)
print(weights.round(2))
print("row sums:", weights.sum(axis=1))
```

```python check
_need("softmax_rows", "weights")
assert callable(softmax_rows), "`softmax_rows` should be a function."
_S = np.array([[1.0, 2.0, 3.0], [0.0, 0.0, 0.0]])
_out = softmax_rows(_S)
assert _out is not None, "`softmax_rows` returns nothing yet: `return exps / exps.sum(axis=1, keepdims=True)`."
assert isinstance(_out, np.ndarray) and _out.shape == _S.shape, "`softmax_rows` should return a table of the same shape as the one it is given."
assert np.allclose(_out.sum(axis=1), 1), "Every row should add up to 1. Divide by the sum of each row: `exps.sum(axis=1, keepdims=True)`."
assert np.allclose(_out[1], [1 / 3, 1 / 3, 1 / 3]), "A row of equal scores should give equal weights. Sum along the rows with `axis=1`, not over the whole table."
assert np.allclose(_out[0], np.exp([-2.0, -1.0, 0.0]) / np.exp([-2.0, -1.0, 0.0]).sum()), "Each row should be the softmax of that row: `exps / exps.sum(axis=1, keepdims=True)`."
assert np.allclose(weights, softmax_rows(X @ X.T / np.sqrt(d))), "`weights` should be `softmax_rows(scores)`."
```

- hint: Divide `exps` by the sum of each row. The sum of each row, kept as a column, is `exps.sum(axis=1, keepdims=True)`.
- hint: `return exps / exps.sum(axis=1, keepdims=True)`

> success: Five rows, each adding up to 1: the attention weights of every word.

## step: mix-all

For one word, the new vector was `weights @ X` with a vector of weights. With the whole table of weights it is the same expression: row `i` of the result is the weighted average for word `i`.

Compute `out`.

```python starter
out = ...
print(out.shape)
print(out.round(2))
```

```python solution
out = weights @ X
print(out.shape)
print(out.round(2))
```

```python check
_need("out")
assert isinstance(out, np.ndarray) and out.shape == X.shape, "`out` should have the shape of `X`: one new vector per word. Use `weights @ X`."
_ref = np.exp(X @ X.T / np.sqrt(d) - (X @ X.T / np.sqrt(d)).max(axis=1, keepdims=True))
_ref = _ref / _ref.sum(axis=1, keepdims=True)
assert np.allclose(out, _ref @ X), "`out` should be the table of weights times the vectors: `weights @ X`."
```

- hint: The same expression as for one word, now with the whole table of weights on the left.
- hint: `out = weights @ X`

> success: That is self-attention: five words in, five new vectors out, each mixed from the words that matter to it. Row 1, "bank", now leans towards water.

## step: mask

A language model predicts the next word from the words *before* it. While it is trained, it sees whole sentences, so it must be stopped from looking ahead: the word at position `i` may attend to positions `0` to `i` only.

The trick is to set the scores of the later words to minus infinity before the softmax. $e^{-\infty}$ is 0, so they get no weight at all.

`np.triu(..., k=1)` marks the part of a table above its diagonal: the positions where the column comes after the row. Use `np.where(mask, -np.inf, scores)` to put minus infinity there.

```python starter
mask = np.triu(np.ones((n, n), dtype=bool), k=1)
masked = ...
causal_weights = softmax_rows(masked)
print(causal_weights.round(2))
```

```python solution
mask = np.triu(np.ones((n, n), dtype=bool), k=1)
masked = np.where(mask, -np.inf, scores)
causal_weights = softmax_rows(masked)
print(causal_weights.round(2))
```

```python check
_need("masked", "causal_weights")
assert isinstance(masked, np.ndarray) and masked.shape == (n, n), "`masked` should be a table of five by five, like `scores`."
_m = np.triu(np.ones((n, n), dtype=bool), k=1)
assert np.all(np.isneginf(masked[_m])), "Above the diagonal, where a word would look ahead, `masked` should be minus infinity: `np.where(mask, -np.inf, scores)`."
assert np.allclose(masked[~_m], (X @ X.T / np.sqrt(d))[~_m]), "On and below the diagonal, `masked` should keep the scores: `np.where(mask, -np.inf, scores)`."
assert np.allclose(np.asarray(causal_weights)[_m], 0), "After the softmax, no word should give any weight to a later word. Is `causal_weights` the result of `softmax_rows(masked)`?"
assert np.allclose(np.asarray(causal_weights).sum(axis=1), 1), "Each row of `causal_weights` should still add up to 1."
```

- hint: `np.where(condition, a, b)` takes `a` where the condition is true and `b` elsewhere.
- hint: `masked = np.where(mask, -np.inf, scores)`

> success: A triangle. The first word can only look at itself, so its weight is 1. And "bank" no longer sees "river", which comes later: reading left to right, it cannot yet know which kind of bank this is.

## step: function

Put it together: `self_attention(X, causal=False)` returns the new vectors for a sentence. With `causal=True` it applies the mask.

```python starter
def self_attention(X, causal=False):
    n, d = X.shape
    scores = X @ X.T / np.sqrt(d)
    if causal:
        mask = np.triu(np.ones((n, n), dtype=bool), k=1)
        scores = ...
    weights = ...
    return ...

print(self_attention(X, causal=True).round(2))
```

```python solution
def self_attention(X, causal=False):
    n, d = X.shape
    scores = X @ X.T / np.sqrt(d)
    if causal:
        mask = np.triu(np.ones((n, n), dtype=bool), k=1)
        scores = np.where(mask, -np.inf, scores)
    weights = softmax_rows(scores)
    return weights @ X

print(self_attention(X, causal=True).round(2))
```

```python check
_need("self_attention")
assert callable(self_attention), "`self_attention` should be a function."

def _reference(X, causal):
    n, d = X.shape
    s = X @ X.T / np.sqrt(d)
    if causal:
        s = np.where(np.triu(np.ones((n, n), dtype=bool), k=1), -np.inf, s)
    e = np.exp(s - s.max(axis=1, keepdims=True))
    return (e / e.sum(axis=1, keepdims=True)) @ X

_out = self_attention(X)
assert _out is not None, "`self_attention` returns nothing yet: `return weights @ X`."
assert isinstance(_out, np.ndarray) and _out.shape == X.shape, "`self_attention(X)` should return one new vector per word: the shape of `X`."
assert np.allclose(_out, _reference(X, False)), "Without the mask, the result should be `softmax_rows(scores) @ X`."
_c = self_attention(X, causal=True)
assert np.allclose(_c[0], X[0]), "With `causal=True` the first word can only attend to itself, so its vector should not change. Apply the mask: `scores = np.where(mask, -np.inf, scores)`."
assert np.allclose(_c, _reference(X, True)), "With `causal=True` the scores above the diagonal should be minus infinity before the softmax."
_Y = np.array([[1.0, 0.0], [0.0, 2.0], [1.0, 1.0], [3.0, 0.5]])
assert np.allclose(self_attention(_Y), _reference(_Y, False)) and np.allclose(self_attention(_Y, causal=True), _reference(_Y, True)), "`self_attention` should work for any sentence: use its argument `X`, and the `n` and `d` taken from it."
```

- hint: The three gaps are the three lines you wrote in the earlier steps: the mask with `np.where`, the weights with `softmax_rows`, and the mix.
- hint: `scores = np.where(mask, -np.inf, scores)`, then `weights = softmax_rows(scores)`, then `return weights @ X`

> success: You have written the core of a transformer. The last row is the same with and without the mask: the last word may look at everything before it, and there is nothing after it.

## recap

Self-attention for a whole sentence, without a loop:

```python
def self_attention(X, causal=False):
    n, d = X.shape
    scores = X @ X.T / np.sqrt(d)
    if causal:
        mask = np.triu(np.ones((n, n), dtype=bool), k=1)
        scores = np.where(mask, -np.inf, scores)
    weights = softmax_rows(scores)
    return weights @ X
```

- `X @ X.T` scores every word against every other word.
- The softmax, row by row, turns the scores into attention weights.
- `weights @ X` gives each word a new vector, mixed from the words it attends to.
- The **causal mask** keeps a word from seeing what comes after it. That is what makes a model like GPT a model of the *next* word.

A real transformer layer has more parts around this: learned matrices for queries, keys and values, several attention "heads" side by side, and a small network after them. A model stacks dozens of such layers. The step in the middle of each one is the function above.

The next track, "A tiny transformer, end to end", adds those parts one by one and ends with a small model that writes text. The playground has the long version too: the notebook "Attention from scratch".
