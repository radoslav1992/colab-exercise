---
title: Several heads at once
summary: Cut the vectors in two, let each half run its own attention pattern, and join the results again.
minutes: 10
level: Advanced
concepts: multi-head attention, reshape, transpose, concatenate
---

One table of attention weights gives every word one way of looking at the sentence. A word often needs several. In "the dog saw the cat", the word "cat" belongs to the "the" before it, and it is also what "saw" is about. One row of weights that add up to 1 has to split itself between the two.

A transformer therefore runs several attentions side by side, called **heads**. It does not make the model wider for that. It cuts the queries, keys and values into slices: with a width of 8 and two heads, each head works with 4 numbers per token. Each head computes its own weights, and at the end the results are joined again.

In this lesson you do that step by step and follow the shape of the arrays at every stage. The setup has the sentence and the matrices of the last lesson, one more matrix `Wo` for the end, and `attention_weights(Q, K)`: the attention of the last lesson up to the weights, causal mask included. All weights are random and untrained.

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

def attention_weights(Q, K):
    """Causal attention weights: row i says how much position i looks at positions 0 to i."""
    n, width = Q.shape
    scores = Q @ K.T / np.sqrt(width)
    mask = np.triu(np.ones((n, n), dtype=bool), k=1)
    return softmax_rows(np.where(mask, -1e9, scores))

# Weight matrices: random, not trained.
Wq = rng.normal(scale=0.5, size=(d, d))
Wk = rng.normal(scale=0.5, size=(d, d))
Wv = rng.normal(scale=0.5, size=(d, d))
Wo = rng.normal(scale=0.5, size=(d, d))

words = ["the", "dog", "saw", "the", "cat"]
ids = [word_to_id[w] for w in words]
X = embed(ids)
n = len(ids)
n_heads = 2
d_head = d // n_heads  # 4 numbers per token for each head
```

## step: reshape

`Q = X @ Wq` has the shape `(5, 8)`: five tokens, 8 numbers each. The first 4 numbers of every row are for head 0, the last 4 for head 1.

`reshape` regroups the numbers of an array without changing them or their order. For example `np.arange(6).reshape(3, 2)` is `[[0, 1], [2, 3], [4, 5]]`.

Reshape `Q` to `(n, n_heads, d_head)`, which is `(5, 2, 4)`: for every token, two rows of four numbers.

```python starter
Q = X @ Wq
Q_split = ...
print(Q.shape, "->", Q_split.shape)
print(Q[1].round(2))
print(Q_split[1].round(2))
```

```python solution
Q = X @ Wq
Q_split = Q.reshape(n, n_heads, d_head)
print(Q.shape, "->", Q_split.shape)
print(Q[1].round(2))
print(Q_split[1].round(2))
```

```python check
_need("Q", "Q_split")
assert isinstance(Q_split, np.ndarray), "`Q_split` should be a NumPy array: `Q.reshape(n, n_heads, d_head)`."
assert Q_split.shape == (n, n_heads, d_head), "`Q_split` should have the shape (5, 2, 4): tokens, heads, numbers per head. Use `Q.reshape(n, n_heads, d_head)`."
assert np.allclose(Q_split, (X @ Wq).reshape(n, n_heads, d_head)), "`Q_split` should hold the numbers of `Q`, regrouped: `Q.reshape(n, n_heads, d_head)`."
```

- hint: `reshape` takes the new shape: the number of tokens, the number of heads, the numbers per head.
- hint: `Q_split = Q.reshape(n, n_heads, d_head)`

> success: The same 40 numbers in a new grouping. The query of "dog" is cut in two: its first four numbers are for head 0, its last four for head 1.

## step: split-heads

It is easier to work with one table per head. That is the shape `(n_heads, n, d_head)`, here `(2, 5, 4)`: the head comes first.

`transpose` reorders the axes of an array. `A.transpose(1, 0, 2)` puts the old axis 1 (the heads) first, then the old axis 0 (the tokens), and leaves axis 2 where it is.

Write `split_heads(M)`: reshape as in the last step, then transpose. The starter uses it on the queries, the keys and the values.

```python starter
def split_heads(M):
    n, d = M.shape
    return ...

Qh, Kh, Vh = split_heads(X @ Wq), split_heads(X @ Wk), split_heads(X @ Wv)
print(Qh.shape, Kh.shape, Vh.shape)
print(Qh[0].round(2))
```

```python solution
def split_heads(M):
    n, d = M.shape
    return M.reshape(n, n_heads, d_head).transpose(1, 0, 2)

Qh, Kh, Vh = split_heads(X @ Wq), split_heads(X @ Wk), split_heads(X @ Wv)
print(Qh.shape, Kh.shape, Vh.shape)
print(Qh[0].round(2))
```

```python check
_need("split_heads", "Qh", "Kh", "Vh")
assert callable(split_heads), "`split_heads` should be a function."
_M = np.arange(40.0).reshape(5, 8)
_out = split_heads(_M)
assert _out is not None, "`split_heads` returns nothing yet: `return M.reshape(n, n_heads, d_head).transpose(1, 0, 2)`."
assert isinstance(_out, np.ndarray) and _out.shape == (2, 5, 4), "`split_heads` should turn the shape (5, 8) into (2, 5, 4): reshape to `(n, n_heads, d_head)`, then `.transpose(1, 0, 2)`."
assert np.allclose(_out[0], _M[:, :4]) and np.allclose(_out[1], _M[:, 4:]), "Head 0 should get the first four columns of `M` and head 1 the last four. Reshaping straight to `(n_heads, n, d_head)` mixes the tokens up: reshape to `(n, n_heads, d_head)` first, then `.transpose(1, 0, 2)`."
_small = split_heads(np.arange(24.0).reshape(3, 8))
assert isinstance(_small, np.ndarray) and _small.shape == (2, 3, 4), "`split_heads` should work for a sentence of any length: use the `n` it takes from `M.shape`."
for _name, _got, _W in [("Qh", Qh, Wq), ("Kh", Kh, Wk), ("Vh", Vh, Wv)]:
    assert isinstance(_got, np.ndarray) and _got.shape == (2, 5, 4) and np.allclose(_got, (X @ _W).reshape(5, 2, 4).transpose(1, 0, 2)), f"`{_name}` should be `split_heads` of the queries, keys or values, as in the starter."
```

- hint: Two calls in a row: `M.reshape(...)` gives an array, and `.transpose(1, 0, 2)` can follow it directly.
- hint: `return M.reshape(n, n_heads, d_head).transpose(1, 0, 2)`

> success: Three arrays of shape (2, 5, 4): two heads, five tokens, four numbers. `Qh[0]` is the table of queries of head 0, and it is the left half of `Q`.

## step: two-patterns

Each head now runs attention on its own slice: its queries against its keys. So each head gets its own table of weights.

Compute `w0`, the weights of head 0, and `w1`, the weights of head 1, with `attention_weights` from the setup.

```python starter
w0 = ...
w1 = ...
print("head 0")
print(w0.round(2))
print("head 1")
print(w1.round(2))
```

```python solution
w0 = attention_weights(Qh[0], Kh[0])
w1 = attention_weights(Qh[1], Kh[1])
print("head 0")
print(w0.round(2))
print("head 1")
print(w1.round(2))
```

```python check
_need("w0", "w1")
_Qh = (X @ Wq).reshape(5, 2, 4).transpose(1, 0, 2)
_Kh = (X @ Wk).reshape(5, 2, 4).transpose(1, 0, 2)
assert isinstance(w0, np.ndarray) and w0.shape == (n, n), "`w0` should be a table of five by five: `attention_weights(Qh[0], Kh[0])`."
assert isinstance(w1, np.ndarray) and w1.shape == (n, n), "`w1` should be a table of five by five: `attention_weights(Qh[1], Kh[1])`."
assert np.allclose(w0, attention_weights(_Qh[0], _Kh[0])), "`w0` should come from the queries and keys of head 0: `attention_weights(Qh[0], Kh[0])`."
assert np.allclose(w1, attention_weights(_Qh[1], _Kh[1])), "`w1` should come from the queries and keys of head 1: `attention_weights(Qh[1], Kh[1])`."
```

- hint: `Qh[0]` and `Kh[0]` are the queries and keys of head 0.
- hint: `w0 = attention_weights(Qh[0], Kh[0])` and `w1 = attention_weights(Qh[1], Kh[1])`

> success: Two different patterns over the same sentence. Look at the last row, "cat": head 0 spreads its attention over "saw" and the second "the", and head 1 puts 83% on the first word. In a trained model the heads specialize, for example one on the word before and another on the subject of a verb. These weights are random, so the patterns here mean nothing.

## step: join

Each head mixes its own values with its own weights, as before: `w0 @ Vh[0]`. That gives five vectors of 4 numbers per head.

Then the heads are put side by side again. `np.concatenate([a, b], axis=1)` joins two tables along their columns.

Compute `out1` for head 1, and `joined`.

```python starter
out0 = w0 @ Vh[0]
out1 = ...
joined = ...
print(out0.shape, out1.shape, "->", joined.shape)
```

```python solution
out0 = w0 @ Vh[0]
out1 = w1 @ Vh[1]
joined = np.concatenate([out0, out1], axis=1)
print(out0.shape, out1.shape, "->", joined.shape)
```

```python check
_need("out1", "joined")
_Qh = (X @ Wq).reshape(5, 2, 4).transpose(1, 0, 2)
_Kh = (X @ Wk).reshape(5, 2, 4).transpose(1, 0, 2)
_Vh = (X @ Wv).reshape(5, 2, 4).transpose(1, 0, 2)
_o0 = attention_weights(_Qh[0], _Kh[0]) @ _Vh[0]
_o1 = attention_weights(_Qh[1], _Kh[1]) @ _Vh[1]
assert isinstance(out1, np.ndarray) and out1.shape == (n, d_head), "`out1` should be five vectors of 4 numbers: `w1 @ Vh[1]`."
assert np.allclose(out1, _o1), "`out1` should be the weights of head 1 times the values of head 1: `w1 @ Vh[1]`."
assert isinstance(joined, np.ndarray), "`joined` should be a NumPy array: `np.concatenate([out0, out1], axis=1)`."
assert joined.shape == (n, d), "`joined` should have the shape (5, 8): the two heads side by side. `axis=1` joins along the columns: `np.concatenate([out0, out1], axis=1)`."
assert np.allclose(joined, np.concatenate([_o0, _o1], axis=1)), "`joined` should be head 0 on the left and head 1 on the right: `np.concatenate([out0, out1], axis=1)`."
```

- hint: `out1` is the line for `out0` with the weights and values of head 1.
- hint: `out1 = w1 @ Vh[1]` and `joined = np.concatenate([out0, out1], axis=1)`

> success: (5, 4) and (5, 4) become (5, 8). The width is 8 again: the left four columns come from head 0, the right four from head 1.

## step: project

One matrix is left: `Wo`, the output projection, 8 by 8 like the others. Multiply the joined result by it.

After that, every number of a token's vector is a blend of all 8 numbers from both heads. What the two heads found separately becomes one vector that the next layer can use.

Compute `out`.

```python starter
out = ...
print(out.shape)
print(out.round(2))
```

```python solution
out = joined @ Wo
print(out.shape)
print(out.round(2))
```

```python check
_need("out")
_Qh = (X @ Wq).reshape(5, 2, 4).transpose(1, 0, 2)
_Kh = (X @ Wk).reshape(5, 2, 4).transpose(1, 0, 2)
_Vh = (X @ Wv).reshape(5, 2, 4).transpose(1, 0, 2)
_joined = np.concatenate([attention_weights(_Qh[h], _Kh[h]) @ _Vh[h] for h in range(2)], axis=1)
assert isinstance(out, np.ndarray) and out.shape == (n, d), "`out` should have the shape of `X`, (5, 8): `joined @ Wo`."
assert np.allclose(out, _joined @ Wo), "`out` should be the joined heads times the output matrix: `joined @ Wo`."
```

- hint: A matrix product, like the ones for `Q`, `K` and `V`.
- hint: `out = joined @ Wo`

> success: Shape (5, 8): what went in. Multi-head attention takes five vectors and returns five vectors, like the single head of the last lesson.

## step: function

Put the stages into one function, with a loop over the heads.

```python starter
def multi_head_attention(X, Wq, Wk, Wv, Wo):
    Qh, Kh, Vh = split_heads(X @ Wq), split_heads(X @ Wk), split_heads(X @ Wv)
    heads = []
    for h in range(n_heads):
        weights = ...
        heads.append(...)
    joined = ...
    return ...

print(multi_head_attention(X, Wq, Wk, Wv, Wo).shape)
```

```python solution
def multi_head_attention(X, Wq, Wk, Wv, Wo):
    Qh, Kh, Vh = split_heads(X @ Wq), split_heads(X @ Wk), split_heads(X @ Wv)
    heads = []
    for h in range(n_heads):
        weights = attention_weights(Qh[h], Kh[h])
        heads.append(weights @ Vh[h])
    joined = np.concatenate(heads, axis=1)
    return joined @ Wo

print(multi_head_attention(X, Wq, Wk, Wv, Wo).shape)
```

```python check
_need("multi_head_attention")
assert callable(multi_head_attention), "`multi_head_attention` should be a function."

def _reference(X, Wq, Wk, Wv, Wo):
    n = X.shape[0]
    Qh, Kh, Vh = [(X @ W).reshape(n, 2, 4).transpose(1, 0, 2) for W in (Wq, Wk, Wv)]
    return np.concatenate([attention_weights(Qh[h], Kh[h]) @ Vh[h] for h in range(2)], axis=1) @ Wo

_X = embed(ids)
_out = multi_head_attention(_X, Wq, Wk, Wv, Wo)
assert _out is not None and _out is not Ellipsis, "`multi_head_attention` returns nothing yet: `return joined @ Wo`."
assert isinstance(_out, np.ndarray) and _out.shape == _X.shape, "`multi_head_attention` should return one vector of 8 numbers per token, the shape of `X`. Join the heads with `np.concatenate(heads, axis=1)` and return `joined @ Wo`."
assert not np.allclose(_out, _reference(_X, Wq, Wk, Wv, np.eye(d))), "The last step is missing: multiply the joined heads by the output matrix, `return joined @ Wo`."
assert np.allclose(_out, _reference(_X, Wq, Wk, Wv, Wo)), "For each head `h`: `weights = attention_weights(Qh[h], Kh[h])`, then `heads.append(weights @ Vh[h])`. After the loop: `np.concatenate(heads, axis=1) @ Wo`."
_X3 = embed([1, 5, 2])
assert np.allclose(multi_head_attention(_X3, Wk, Wv, Wo, Wq), _reference(_X3, Wk, Wv, Wo, Wq)), "`multi_head_attention` should work for any sentence and any matrices: use its arguments `X`, `Wq`, `Wk`, `Wv` and `Wo`."
```

- hint: Inside the loop, `Qh[h]`, `Kh[h]` and `Vh[h]` belong to head `h`: its weights are `attention_weights(Qh[h], Kh[h])`, its result is `weights @ Vh[h]`.
- hint: After the loop: `joined = np.concatenate(heads, axis=1)` and `return joined @ Wo`

> success: Multi-head attention in eight lines. `Wq`, `Wk` and `Wv` are no larger than they were for a single head: the heads share them, and each uses its own slice.

## recap

**Multi-head attention** runs several attention patterns at once, each on a slice of the width. The shapes, for five tokens, a width of 8 and two heads:

```text
X                        (5, 8)
Q, K, V                  (5, 8) each
split into heads         (2, 5, 4) each
weights of one head      (5, 5)
result of one head       (5, 4)
heads joined             (5, 8)
after the projection Wo  (5, 8)
```

```python
def multi_head_attention(X, Wq, Wk, Wv, Wo):
    Qh, Kh, Vh = split_heads(X @ Wq), split_heads(X @ Wk), split_heads(X @ Wv)
    heads = []
    for h in range(n_heads):
        weights = attention_weights(Qh[h], Kh[h])
        heads.append(weights @ Vh[h])
    joined = np.concatenate(heads, axis=1)
    return joined @ Wo
```

Inside one head the scores are divided by the square root of the head's width, 4 here, not of the model's width.

Real code has no loop over the heads: with the head as the first axis, one matrix product computes all of them at once. The smallest GPT-2 has 12 heads of 64 numbers in each layer, for a width of 768.

Next: two small additions that make it possible to stack many layers, the residual connection and layer normalization.
