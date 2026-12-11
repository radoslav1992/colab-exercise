---
title: No looking ahead
summary: A model that predicts the next word must not see it. Add learned queries, keys and values, then mask the future.
minutes: 10
level: Advanced
concepts: queries keys values, causal mask, np.triu, next-word prediction
---

A GPT-style model is trained on one task: given the words so far, predict the next one. To train it, a whole sentence goes in at once, and *every* position predicts its next word at the same time. From "the" predict "dog", from "the dog" predict "saw", and so on: one sentence of five words gives four exercises in one pass.

That only works if a position cannot see the words after it. In plain self-attention it can: every word looks at every word, so the answer to each exercise is in plain sight. The **causal mask** hides it.

You met the mask at the end of the track on attention. Here you build it into attention the way a transformer has it, with three learned matrices for queries, keys and values. Then you test that it holds: you change a later word and check that nothing before it moves.

The setup has the embedding table and the position table of the last lesson. All weights are random and untrained, so the attention patterns you will see mean nothing yet. The wiring is the real one.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

vocab = ["the", "dog", "cat", "bird", "saw", "chased", "sat", "on", "mat", "."]
word_to_id = {word: i for i, word in enumerate(vocab)}
d = 8
rng = np.random.default_rng(0)
E = rng.normal(size=(len(vocab), d)).round(1)  # embedding table: random, not trained

def position_table(max_len, d):
    rates = 1 / 10000 ** (np.arange(0, d, 2) / d)
    angles = np.outer(np.arange(max_len), rates)
    P = np.zeros((max_len, d))
    P[:, 0::2] = np.sin(angles)
    P[:, 1::2] = np.cos(angles)
    return P

P = position_table(8, d)

def embed(ids):
    return E[ids] + P[:len(ids)]

def softmax_rows(S):
    S = S - S.max(axis=1, keepdims=True)
    exps = np.exp(S)
    return exps / exps.sum(axis=1, keepdims=True)

# Three weight matrices for attention: random, not trained.
Wq = rng.normal(scale=0.5, size=(d, d))
Wk = rng.normal(scale=0.5, size=(d, d))
Wv = rng.normal(scale=0.5, size=(d, d))

words = ["the", "dog", "saw", "the", "cat"]
ids = [word_to_id[w] for w in words]
X = embed(ids)
n = len(ids)
```

## step: queries-keys-values

Until now the vector of a word played three parts at once. In `X @ X.T` the same `X` is the **query** (what a word is looking for) and the **key** (what the other words are matched against). In `weights @ X` it is also the **value** (what gets mixed).

A transformer gives each part its own learned matrix:

$$Q = X W_q \qquad K = X W_k \qquad V = X W_v$$

$X$ has one row per token, and each $W$ is a table of 8 by 8 weights, so $Q$, $K$ and $V$ have the shape of $X$. With them a word can look for something other than words like itself: a verb can look for its subject.

`Q` is written for you. Compute `K` and `V`.

```python starter
Q = X @ Wq
K = ...
V = ...
print(Q.shape, K.shape, V.shape)
```

```python solution
Q = X @ Wq
K = X @ Wk
V = X @ Wv
print(Q.shape, K.shape, V.shape)
```

```python check
_need("Q", "K", "V")
assert isinstance(K, np.ndarray) and K.shape == (n, d), "`K` should have the shape of `X`, five rows of 8 numbers: `X @ Wk`."
assert isinstance(V, np.ndarray) and V.shape == (n, d), "`V` should have the shape of `X`, five rows of 8 numbers: `X @ Wv`."
assert isinstance(Q, np.ndarray) and np.allclose(Q, X @ Wq), "`Q` should stay as it was: `X @ Wq`."
assert np.allclose(K, X @ Wk), "`K` should be the vectors times the key matrix: `X @ Wk`."
assert np.allclose(V, X @ Wv), "`V` should be the vectors times the value matrix: `X @ Wv`."
```

- hint: The same line as for `Q`, with the matrix for keys and the matrix for values.
- hint: `K = X @ Wk` and `V = X @ Wv`

> success: Three tables of five rows and 8 columns: the same sentence, prepared for three different jobs.

## step: scores

The scores compare every query with every key. Before, that was `X @ X.T`. Now it is `Q @ K.T`, divided by $\sqrt{d}$ as before.

Compute `scores`.

```python starter
scores = ...
print(scores.round(2))
```

```python solution
scores = Q @ K.T / np.sqrt(d)
print(scores.round(2))
```

```python check
_need("scores")
assert isinstance(scores, np.ndarray) and scores.shape == (n, n), "`scores` should be a table of five by five: `Q @ K.T / np.sqrt(d)`."
assert np.allclose(scores, (X @ Wq) @ (X @ Wk).T / np.sqrt(d)), "`scores` should be every query against every key, divided by `np.sqrt(d)`: `Q @ K.T / np.sqrt(d)`."
```

- hint: Queries on the left, the transposed keys on the right, then the division.
- hint: `scores = Q @ K.T / np.sqrt(d)`

> success: Row `i` is the word at position `i` as the query, column `j` is the word it looks at. The table is no longer symmetric: "dog" scores "saw" at 1.73, and "saw" scores "dog" at -1.96. Looking for a word and being looked for are now two different things.

## step: mask

Looking ahead means that the column comes after the row: the part of the table above its diagonal.

`np.triu(A, k=1)` keeps the part of a table above the diagonal and sets the rest to zero ("triu" is short for upper triangle). On a table of `True` values it leaves `True` in exactly the forbidden places:

```python
np.triu(np.ones((3, 3), dtype=bool), k=1)
# [[False,  True,  True],
#  [False, False,  True],
#  [False, False, False]]
```

Build `mask` for the `n` positions of the sentence.

```python starter
mask = ...
print(mask.astype(int))
```

```python solution
mask = np.triu(np.ones((n, n), dtype=bool), k=1)
print(mask.astype(int))
```

```python check
_need("mask")
assert isinstance(mask, np.ndarray) and mask.shape == (n, n), "`mask` should be a table of five by five: `np.triu(np.ones((n, n), dtype=bool), k=1)`."
_m = np.triu(np.ones((n, n), dtype=bool), k=1)
_mask = mask.astype(bool)
assert not _mask.diagonal().any(), "A word may look at itself, so the diagonal should be `False`. `k=1` starts the triangle one place above the diagonal."
assert not _mask[~_m].any(), "Below the diagonal a word looks back, which is allowed: those entries should be `False`. Use `np.triu`, the upper triangle."
assert _mask[_m].all(), "Every entry above the diagonal should be `True`: `np.triu(np.ones((n, n), dtype=bool), k=1)`."
```

- hint: Start from a table of `True`: `np.ones((n, n), dtype=bool)`.
- hint: `mask = np.triu(np.ones((n, n), dtype=bool), k=1)`

> success: A triangle of ones. Row 0, the first "the", may not look at any of the four words after it. The last row has no ones: the last word may look at everything.

## step: masked-weights

The mask acts on the scores, before the softmax. Every forbidden score is replaced by a very large negative number: `np.where(mask, -1e9, scores)` takes minus a billion where `mask` is `True` and the score elsewhere.

$e$ to the power of minus a billion is 0, so the softmax gives those words no weight and shares all of it among the words that are left.

The track on attention used minus infinity here. Real code uses either. The large number is a little safer: a row in which everything is masked still gives numbers, where minus infinity would give `nan`.

Compute `masked` and from it `weights`.

```python starter
masked = ...
weights = ...
print(weights.round(2))
```

```python solution
masked = np.where(mask, -1e9, scores)
weights = softmax_rows(masked)
print(weights.round(2))
```

```python check
_need("masked", "weights")
_m = np.triu(np.ones((n, n), dtype=bool), k=1)
_scores = (X @ Wq) @ (X @ Wk).T / np.sqrt(d)
assert isinstance(masked, np.ndarray) and masked.shape == (n, n), "`masked` should be a table of five by five, like `scores`: `np.where(mask, -1e9, scores)`."
assert np.all(masked[_m] < -1e6), "Above the diagonal `masked` should hold a very large negative number: `np.where(mask, -1e9, scores)`."
assert np.allclose(masked[~_m], _scores[~_m]), "On and below the diagonal `masked` should keep the scores: `np.where(mask, -1e9, scores)`."
assert isinstance(weights, np.ndarray) and weights.shape == (n, n), "`weights` should be a table of five by five: `softmax_rows(masked)`."
assert np.allclose(weights.sum(axis=1), 1), "Every row of `weights` should add up to 1. Use `softmax_rows(masked)`."
assert np.allclose(weights[_m], 0), "No word should give weight to a later word. Take the softmax of `masked`, not of `scores`: `softmax_rows(masked)`."
assert np.allclose(weights, softmax_rows(np.where(_m, -1e9, _scores))), "`weights` should be the softmax of the masked scores, row by row: `softmax_rows(masked)`."
```

- hint: `np.where(condition, a, b)` takes `a` where the condition is true and `b` elsewhere.
- hint: `masked = np.where(mask, -1e9, scores)` and `weights = softmax_rows(masked)`

> success: A triangle again. Row 0 is a 1 followed by zeros: the first word can only look at itself. Every row still adds up to 1.

## step: function

Put the steps into one function. `attention(X, Wq, Wk, Wv, causal=True)` returns the new vectors: the weights times the *values*. With `causal=False` it leaves the mask out, so that you can compare.

```python starter
def attention(X, Wq, Wk, Wv, causal=True):
    n, d = X.shape
    Q, K, V = X @ Wq, X @ Wk, X @ Wv
    scores = Q @ K.T / np.sqrt(d)
    if causal:
        mask = ...
        scores = ...
    weights = softmax_rows(scores)
    return ...

out = attention(X, Wq, Wk, Wv)
print(out.shape)
```

```python solution
def attention(X, Wq, Wk, Wv, causal=True):
    n, d = X.shape
    Q, K, V = X @ Wq, X @ Wk, X @ Wv
    scores = Q @ K.T / np.sqrt(d)
    if causal:
        mask = np.triu(np.ones((n, n), dtype=bool), k=1)
        scores = np.where(mask, -1e9, scores)
    weights = softmax_rows(scores)
    return weights @ V

out = attention(X, Wq, Wk, Wv)
print(out.shape)
```

```python check
_need("attention", "out")
assert callable(attention), "`attention` should be a function."

def _reference(X, Wq, Wk, Wv, causal):
    n, d = X.shape
    s = (X @ Wq) @ (X @ Wk).T / np.sqrt(d)
    if causal:
        s = np.where(np.triu(np.ones((n, n), dtype=bool), k=1), -1e9, s)
    e = np.exp(s - s.max(axis=1, keepdims=True))
    return (e / e.sum(axis=1, keepdims=True)) @ (X @ Wv)

_X = embed(ids)
_out = attention(_X, Wq, Wk, Wv)
assert _out is not None, "`attention` returns nothing yet: `return weights @ V`."
assert isinstance(_out, np.ndarray) and _out.shape == _X.shape, "`attention` should return one new vector per token, the shape of `X`: `return weights @ V`."
assert np.allclose(_out[0], (_X @ Wv)[0]), "With the mask, the first word can only attend to itself, so its new vector should be its own value, `V[0]`. Build the mask with `np.triu(np.ones((n, n), dtype=bool), k=1)`, put it on the scores with `np.where(mask, -1e9, scores)`, and mix the values: `weights @ V`."
assert np.allclose(_out, _reference(_X, Wq, Wk, Wv, True)), "With the mask, the result should be the masked weights times the values: `weights @ V`."
assert np.allclose(attention(_X, Wq, Wk, Wv, causal=False), _reference(_X, Wq, Wk, Wv, False)), "With `causal=False` the scores should stay as they are. Change them only inside `if causal:`."
_Y = np.array([[1.0, 0.0, 2.0], [0.0, 2.0, 1.0], [1.0, 1.0, 0.0]])
_A, _B, _C = np.eye(3), np.array([[0.0, 1.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, 2.0]]), np.eye(3) * 2
assert np.allclose(attention(_Y, _A, _B, _C), _reference(_Y, _A, _B, _C, True)), "`attention` should work for any sentence and any three matrices: build the mask from the function's own `n`, and use its arguments `Wq`, `Wk` and `Wv`."
assert isinstance(out, np.ndarray) and np.allclose(out, _reference(_X, Wq, Wk, Wv, True)), "`out` should be `attention(X, Wq, Wk, Wv)`."
```

- hint: The two lines inside `if causal:` are the mask and the `np.where` from the last two steps.
- hint: `mask = np.triu(np.ones((n, n), dtype=bool), k=1)`, then `scores = np.where(mask, -1e9, scores)`, and at the end `return weights @ V`

> success: Five vectors in, five vectors out. This is the attention of a GPT-style model, for one head.

## step: no-peeking

Now test the mask. `ids2` is the sentence with its last word replaced: "the dog saw the bird".

If the mask holds, the first four vectors of the result must not move at all, because none of those positions can see the last word.

Compute `out2`, the attention of the new sentence. Then compute `unchanged`: are the first four rows of `out` and `out2` the same? `np.allclose(a, b)` answers `True` when two arrays are equal up to rounding.

```python starter
ids2 = ids[:-1] + [word_to_id["bird"]]
out2 = ...
unchanged = ...
print("with the mask, first four rows unchanged:", unchanged)
print("with the mask, last row unchanged:       ", np.allclose(out[-1], out2[-1]))
free = attention(X, Wq, Wk, Wv, causal=False)
free2 = attention(embed(ids2), Wq, Wk, Wv, causal=False)
print("no mask, first four rows unchanged:      ", np.allclose(free[:4], free2[:4]))
```

```python solution
ids2 = ids[:-1] + [word_to_id["bird"]]
out2 = attention(embed(ids2), Wq, Wk, Wv)
unchanged = np.allclose(out[:4], out2[:4])
print("with the mask, first four rows unchanged:", unchanged)
print("with the mask, last row unchanged:       ", np.allclose(out[-1], out2[-1]))
free = attention(X, Wq, Wk, Wv, causal=False)
free2 = attention(embed(ids2), Wq, Wk, Wv, causal=False)
print("no mask, first four rows unchanged:      ", np.allclose(free[:4], free2[:4]))
```

```python check
_need("out2", "unchanged")
_X2 = embed(ids[:-1] + [word_to_id["bird"]])
_s = np.where(np.triu(np.ones((n, n), dtype=bool), k=1), -1e9, (_X2 @ Wq) @ (_X2 @ Wk).T / np.sqrt(d))
_ref = softmax_rows(_s) @ (_X2 @ Wv)
assert isinstance(out2, np.ndarray) and out2.shape == (n, d), "`out2` should be five vectors of 8 numbers: `attention(embed(ids2), Wq, Wk, Wv)`."
assert np.allclose(out2, _ref), "`out2` should be the masked attention of the new sentence: `attention(embed(ids2), Wq, Wk, Wv)`."
assert isinstance(unchanged, (bool, np.bool_)), "`unchanged` should be `True` or `False`: `np.allclose(out[:4], out2[:4])`."
assert bool(unchanged), "`unchanged` should be `True`. Compare the first four rows only, `out[:4]` with `out2[:4]`: the last row is allowed to change."
```

- hint: `embed(ids2)` is the matrix of the new sentence. `out[:4]` is the first four rows of `out`.
- hint: `out2 = attention(embed(ids2), Wq, Wk, Wv)` and `unchanged = np.allclose(out[:4], out2[:4])`

> success: True, False, False. With the mask, a later word cannot change anything before it. Without the mask, changing the last word changes every row: every position was looking ahead.

## recap

Attention as a GPT-style model has it, for one head:

```python
def attention(X, Wq, Wk, Wv, causal=True):
    n, d = X.shape
    Q, K, V = X @ Wq, X @ Wk, X @ Wv
    scores = Q @ K.T / np.sqrt(d)
    if causal:
        mask = np.triu(np.ones((n, n), dtype=bool), k=1)
        scores = np.where(mask, -1e9, scores)
    weights = softmax_rows(scores)
    return weights @ V
```

- **Queries, keys and values** are the same vectors seen through three learned matrices: what a word looks for, what it offers to be found by, and what it hands over.
- The **causal mask** sets the scores of later positions to a huge negative number, so that the softmax gives them weight 0.
- Because of the mask, every position of a sentence is an honest exercise in predicting the next word, and a model can be trained on all of them in one pass.
- It also means that what was computed for earlier words stays valid when a word is added at the end. That is how a model can write a text one word at a time.

A model made to read a text and not to continue it, such as one used for search, leaves the mask out and lets every word see the whole sentence.

Next: one attention pattern per layer is not much. Several heads, side by side.
