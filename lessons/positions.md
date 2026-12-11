---
title: Where each word stands
summary: Attention ignores word order: "dog saw cat" and "cat saw dog" look alike. Build the position encodings that fix it.
minutes: 9
level: Intermediate
concepts: word order, position encoding, sine and cosine, embeddings
---

The track on attention ended with `self_attention`: every word of a sentence looks at the others and takes a new vector from the mix. This track builds the rest of a GPT-style model around that function, in NumPy, and small enough that every array can be printed: ten words, vectors of 8 numbers.

One thing to know from the start. The weights of this model are random numbers from a seeded generator. Nobody has trained them. So the track shows how the computation is wired, and what the model writes at the end is nonsense.

What you need from earlier: a sentence is a matrix `X` with one row per token, looked up in an embedding table with `E[ids]`, and self-attention replaces every row by a weighted average of all the rows.

That has a flaw. A weighted average does not care about order, so attention cannot tell "the dog saw the cat" from "the cat saw the dog". In this lesson you show the flaw, and then you repair it by adding a **position encoding** to every token.

```python setup
import numpy as np

np.set_printoptions(suppress=True)  # print 0.001 as 0.001, not as 1e-03

vocab = ["the", "dog", "cat", "bird", "saw", "chased", "sat", "on", "mat", "."]
word_to_id = {word: i for i, word in enumerate(vocab)}
d = 8  # the width of the model: how many numbers each token gets
rng = np.random.default_rng(0)
E = rng.normal(size=(len(vocab), d)).round(1)  # the embedding table: random, not trained

words = ["the", "dog", "saw", "the", "cat"]
ids = [word_to_id[w] for w in words]
X = E[ids]
n = len(ids)

def softmax_rows(S):
    S = S - S.max(axis=1, keepdims=True)
    exps = np.exp(S)
    return exps / exps.sum(axis=1, keepdims=True)

def self_attention(X):
    n, d = X.shape
    weights = softmax_rows(X @ X.T / np.sqrt(d))
    return weights @ X
```

## step: shuffle

`order` lists the five positions with "dog" and "cat" swapped, so `X[order]` holds the vectors of "the cat saw the dog". That is a different sentence: now the cat does the seeing.

Run self-attention on the swapped sentence and call the result `out_swapped`. The starter compares it with the rows of `out`, taken in the same swapped order.

```python starter
order = [0, 4, 2, 3, 1]
print([words[k] for k in order])
out = self_attention(X)
out_swapped = ...
print("same vectors, swapped:", np.allclose(out_swapped, out[order]))
```

```python solution
order = [0, 4, 2, 3, 1]
print([words[k] for k in order])
out = self_attention(X)
out_swapped = self_attention(X[order])
print("same vectors, swapped:", np.allclose(out_swapped, out[order]))
```

```python check
_need("out_swapped")
assert isinstance(out_swapped, np.ndarray) and out_swapped.shape == (n, d), "`out_swapped` should be five new vectors of 8 numbers: `self_attention(X[order])`."
assert np.allclose(out_swapped, self_attention(X[[0, 4, 2, 3, 1]])), "`out_swapped` should be self-attention on the swapped rows: `self_attention(X[order])`."
```

- hint: `X[order]` is the matrix of the swapped sentence. Give it to `self_attention`.
- hint: `out_swapped = self_attention(X[order])`

> success: True. Swapping two words of the input swaps two rows of the output, and nothing else changes. To attention the sentence is a bag of words: it cannot know who saw whom.

## step: rates

The repair is to add a second vector to every token, one that depends only on its *position*: position 0 gets one pattern of 8 numbers, position 1 another, and so on. The original transformer made these patterns from sine and cosine waves:

$$P_{pos,\,2i} = \sin(pos \cdot r_i) \qquad P_{pos,\,2i+1} = \cos(pos \cdot r_i) \qquad r_i = \frac{1}{10000^{2i/d}}$$

$pos$ is the position in the sentence: 0, 1, 2 and so on. $d$ is the width, 8. The columns come in pairs, and $i$ numbers the pairs from 0 to 3: columns $2i$ and $2i + 1$ hold a sine and a cosine that turn at the same rate $r_i$.

Start with the four rates. `i` holds the numbers of the pairs. In Python `**` means "to the power of".

```python starter
i = np.arange(d // 2)
rates = ...
print(rates)
```

```python solution
i = np.arange(d // 2)
rates = 1 / 10000 ** (2 * i / d)
print(rates)
```

```python check
_need("rates")
assert isinstance(rates, np.ndarray) and rates.shape == (d // 2,), "`rates` should be four numbers, one per pair of columns: `1 / 10000 ** (2 * i / d)`."
assert np.allclose(rates, [1.0, 0.1, 0.01, 0.001]), "`rates` should be 1 divided by 10000 to the power of `2 * i / d`: `1 / 10000 ** (2 * i / d)`."
```

- hint: The power is `2 * i / d`. Put it in brackets after `**`.
- hint: `rates = 1 / 10000 ** (2 * i / d)`

> success: 1, 0.1, 0.01 and 0.001. With a width of 8, each pair of columns turns ten times more slowly than the pair before it.

## step: angles

Every position needs an angle for every rate: the position times the rate.

`np.outer(a, b)` builds that kind of table, every entry of `a` times every entry of `b`. For example `np.outer([1, 2], [10, 20, 30])` is `[[10, 20, 30], [20, 40, 60]]`.

`max_len` is the longest text this model will read: 8 tokens. Compute `angles`, with one row per position and one column per rate.

```python starter
max_len = 8
pos = np.arange(max_len)
angles = ...
print(angles.shape)
print(angles)
```

```python solution
max_len = 8
pos = np.arange(max_len)
angles = np.outer(pos, rates)
print(angles.shape)
print(angles)
```

```python check
_need("angles")
assert isinstance(angles, np.ndarray) and angles.shape == (8, d // 2), "`angles` should have 8 rows (positions) and 4 columns (rates): `np.outer(pos, rates)`."
assert np.allclose(angles, np.outer(np.arange(8), [1.0, 0.1, 0.01, 0.001])), "Each entry of `angles` should be a position times a rate: `np.outer(pos, rates)`."
```

- hint: The positions go first, so that they become the rows.
- hint: `angles = np.outer(pos, rates)`

> success: Read down the first column: the angle grows by 1 at every position. In the last column it grows by 0.001.

## step: table

Now the waves. The even columns of the table get the sines of the angles, the odd columns the cosines.

A slice with a step picks every second column: `P[:, 0::2]` is columns 0, 2, 4 and 6, and `P[:, 1::2]` is columns 1, 3, 5 and 7. Fill both.

```python starter
P = np.zeros((max_len, d))
P[:, 0::2] = ...
P[:, 1::2] = ...
print(P.round(2))
```

```python solution
P = np.zeros((max_len, d))
P[:, 0::2] = np.sin(angles)
P[:, 1::2] = np.cos(angles)
print(P.round(2))
```

```python check
_need("P")
assert isinstance(P, np.ndarray) and P.shape == (8, d), "`P` should keep its shape: 8 positions, 8 numbers each. Assign to the slices `P[:, 0::2]` and `P[:, 1::2]`."
_angles = np.outer(np.arange(8), [1.0, 0.1, 0.01, 0.001])
assert np.allclose(P[:, 0::2], np.sin(_angles)), "The even columns should hold the sines: `P[:, 0::2] = np.sin(angles)`."
assert np.allclose(P[:, 1::2], np.cos(_angles)), "The odd columns should hold the cosines: `P[:, 1::2] = np.cos(angles)`."
```

- hint: `np.sin(angles)` and `np.cos(angles)` both have four columns, the number each slice needs.
- hint: `P[:, 0::2] = np.sin(angles)` and `P[:, 1::2] = np.cos(angles)`

> success: Row 0 is 0, 1, 0, 1 and so on: the sine of 0 is 0 and its cosine is 1. Every row below is a different pattern, the mark of one position. The left columns change a lot from row to row. The right ones hardly move here: they turn so slowly that they only tell positions apart in texts thousands of tokens long.

## step: embed

What is left is an addition. The input of the model is the vector of the token plus the vector of its position.

Write `embed(ids)`: the rows of `E` for the tokens, plus the first `len(ids)` rows of `P`.

```python starter
def embed(ids):
    return ...

X_pos = embed(ids)
print(X_pos.shape)
print("first 'the': ", X_pos[0].round(2))
print("second 'the':", X_pos[3].round(2))
```

```python solution
def embed(ids):
    return E[ids] + P[:len(ids)]

X_pos = embed(ids)
print(X_pos.shape)
print("first 'the': ", X_pos[0].round(2))
print("second 'the':", X_pos[3].round(2))
```

```python check
_need("embed", "X_pos")
assert callable(embed), "`embed` should be a function: `def embed(ids):`."
_out = embed(ids)
assert isinstance(_out, np.ndarray) and _out.shape == (n, d), "`embed(ids)` should return one row of 8 numbers per token: `E[ids] + P[:len(ids)]`."
assert not np.allclose(_out, E[ids]), "`embed` returns the token vectors alone. Add the positions: `E[ids] + P[:len(ids)]`."
assert np.allclose(_out, E[ids] + P[:n]), "`embed(ids)` should be the token vectors plus the first rows of `P`: `E[ids] + P[:len(ids)]`."
assert np.allclose(embed([2, 5]), E[[2, 5]] + P[:2]), "`embed` should work for a text of any length. Take as many rows of `P` as there are tokens: `P[:len(ids)]`."
assert isinstance(X_pos, np.ndarray) and np.allclose(X_pos, E[ids] + P[:n]), "`X_pos` should be `embed(ids)`."
```

- hint: `P[:3]` is the first three rows of `P`. You need the first `len(ids)` rows.
- hint: `return E[ids] + P[:len(ids)]`

> success: The same word at two positions now has two different vectors. The model can tell them apart, and training can teach it what the difference means.

## step: order-matters

Repeat the test of the first step, this time with positions. `swapped_ids` holds the ids of "the cat saw the dog".

Compute `out_pos`, self-attention on the embedded sentence, and `out_pos_swapped`, self-attention on the embedded swapped sentence.

```python starter
swapped_ids = [ids[k] for k in order]
out_pos = ...
out_pos_swapped = ...
print("same vectors, swapped:", np.allclose(out_pos_swapped, out_pos[order]))
```

```python solution
swapped_ids = [ids[k] for k in order]
out_pos = self_attention(embed(ids))
out_pos_swapped = self_attention(embed(swapped_ids))
print("same vectors, swapped:", np.allclose(out_pos_swapped, out_pos[order]))
```

```python check
_need("out_pos", "out_pos_swapped")
assert isinstance(out_pos, np.ndarray) and out_pos.shape == (n, d), "`out_pos` should be five vectors of 8 numbers: `self_attention(embed(ids))`."
assert np.allclose(out_pos, self_attention(E[ids] + P[:n])), "`out_pos` should be self-attention on the tokens with their positions: `self_attention(embed(ids))`."
_swapped = [ids[k] for k in [0, 4, 2, 3, 1]]
assert isinstance(out_pos_swapped, np.ndarray) and out_pos_swapped.shape == (n, d), "`out_pos_swapped` should be five vectors of 8 numbers: `self_attention(embed(swapped_ids))`."
assert np.allclose(out_pos_swapped, self_attention(E[_swapped] + P[:n])), "`out_pos_swapped` should be self-attention on the swapped sentence with positions: `self_attention(embed(swapped_ids))`. Embed the swapped ids, so that each word gets the position it now stands at."
```

- hint: `embed` turns a list of ids into the matrix that `self_attention` takes.
- hint: `out_pos = self_attention(embed(ids))` and `out_pos_swapped = self_attention(embed(swapped_ids))`

> success: False. With positions added, "the cat saw the dog" no longer gives the vectors of "the dog saw the cat" in another order. Word order has entered the model.

## recap

Attention on its own treats a sentence as a bag of words. A **position encoding** repairs that: a table `P` with one row per position, added to the token vectors before anything else happens.

```python
rates = 1 / 10000 ** (2 * np.arange(d // 2) / d)
angles = np.outer(np.arange(max_len), rates)
P = np.zeros((max_len, d))
P[:, 0::2] = np.sin(angles)
P[:, 1::2] = np.cos(angles)

def embed(ids):
    return E[ids] + P[:len(ids)]
```

Why sines and cosines? Every number stays between -1 and 1 however long the text is, and no two positions get the same row.

The original transformer used this table as it is. GPT-style models usually *learn* their position table instead, as one more table of weights next to `E`, and many recent models build the position into the attention scores. All of them solve the problem you saw in the first step.

Next: a model that predicts the next word must not be able to see it. The causal mask.
