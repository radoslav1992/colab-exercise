---
title: One transformer block
summary: Put attention, a small network, layer norm and residual connections into the block a GPT-style model repeats, and stack two.
minutes: 11
level: Advanced
concepts: transformer block, MLP, residual stream, stacking layers
---

You have every part of a transformer now. This lesson puts them together.

A GPT-style model is one **block**, repeated. A block has two sub-layers:

1. **Attention**: every position gathers information from the positions before it.
2. An **MLP**, a small two-layer network: every position works on what it has gathered, on its own.

Each sub-layer is wrapped the way you wrapped a layer in the last lesson: normalize, apply, add the result to the input.

The setup holds the finished parts of the earlier lessons: `embed`, `layer_norm` and `multi_head_attention`. The weights of a block are kept in a dictionary, so `multi_head_attention(x, p)` takes its four matrices from `p["Wq"]`, `p["Wk"]`, `p["Wv"]` and `p["Wo"]`. `blocks` holds the weights of two blocks. They are random and untrained: the wiring is real, the numbers mean nothing yet.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

vocab = ["the", "dog", "cat", "bird", "saw", "chased", "sat", "on", "mat", "."]
word_to_id = {word: i for i, word in enumerate(vocab)}
d, n_heads = 8, 2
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

def layer_norm(x, scale, shift):
    mean = x.mean(axis=1, keepdims=True)
    var = x.var(axis=1, keepdims=True)
    return scale * (x - mean) / np.sqrt(var + 1e-5) + shift

def split_heads(M):
    n, d = M.shape
    return M.reshape(n, n_heads, d // n_heads).transpose(1, 0, 2)

def multi_head_attention(x, p):
    """Causal attention with n_heads heads. p holds the matrices "Wq", "Wk", "Wv" and "Wo"."""
    n, d = x.shape
    Qh, Kh, Vh = split_heads(x @ p["Wq"]), split_heads(x @ p["Wk"]), split_heads(x @ p["Wv"])
    mask = np.triu(np.ones((n, n), dtype=bool), k=1)
    heads = []
    for h in range(n_heads):
        scores = Qh[h] @ Kh[h].T / np.sqrt(d // n_heads)
        heads.append(softmax_rows(np.where(mask, -1e9, scores)) @ Vh[h])
    return np.concatenate(heads, axis=1) @ p["Wo"]

def new_block():
    """The weights of one block: random, not trained."""
    def w(*shape):
        return rng.normal(scale=0.5, size=shape)
    return {
        "Wq": w(d, d), "Wk": w(d, d), "Wv": w(d, d), "Wo": w(d, d),
        "W1": w(d, 4 * d), "b1": np.zeros(4 * d), "W2": w(4 * d, d), "b2": np.zeros(d),
        "scale1": np.ones(d), "shift1": np.zeros(d), "scale2": np.ones(d), "shift2": np.zeros(d),
    }

blocks = [new_block(), new_block()]

words = ["the", "dog", "saw", "the", "cat"]
ids = [word_to_id[w] for w in words]
x = embed(ids)
```

## step: mlp

The second sub-layer is a network you know: two layers with a ReLU between them, `relu(x @ W1 + b1) @ W2 + b2`. In a transformer it is called the **MLP** (multi-layer perceptron), or the feed-forward layer.

Its hidden layer is four times as wide as the model. Here every vector goes from 8 numbers to 32 and back to 8.

Write `mlp(x, p)`. The weights are `p["W1"]`, `p["b1"]`, `p["W2"]` and `p["b2"]`, and `np.maximum(0, a)` is the ReLU.

```python starter
def mlp(x, p):
    hidden = ...
    return ...

p = blocks[0]
print(mlp(x, p).shape)
```

```python solution
def mlp(x, p):
    hidden = np.maximum(0, x @ p["W1"] + p["b1"])
    return hidden @ p["W2"] + p["b2"]

p = blocks[0]
print(mlp(x, p).shape)
```

```python check
_need("mlp", "p")
assert callable(mlp), "`mlp` should be a function."
_x = embed(ids)
_p = dict(blocks[0])
_p["b1"] = np.linspace(-1.0, 1.0, 4 * d)
_p["b2"] = np.linspace(0.5, 2.0, d)
_out = mlp(_x, _p)
assert _out is not None and _out is not Ellipsis, "`mlp` returns nothing yet: `return hidden @ p[\"W2\"] + p[\"b2\"]`."
assert isinstance(_out, np.ndarray) and _out.shape == _x.shape, "`mlp(x, p)` should return the shape of `x`, (5, 8): the hidden layer is `x @ p[\"W1\"] + p[\"b1\"]` with a ReLU, and the output is `hidden @ p[\"W2\"] + p[\"b2\"]`."
_hidden = np.maximum(0, _x @ _p["W1"] + _p["b1"])
assert not np.allclose(_out, (_x @ _p["W1"] + _p["b1"]) @ _p["W2"] + _p["b2"]), "The ReLU is missing. Wrap the hidden layer in `np.maximum(0, ...)`."
assert np.allclose(_out, _hidden @ _p["W2"] + _p["b2"]), "`mlp(x, p)` should be `np.maximum(0, x @ p[\"W1\"] + p[\"b1\"]) @ p[\"W2\"] + p[\"b2\"]`. Use the weights in `p`, the two biases included."
assert isinstance(p, dict) and p is blocks[0], "Keep the line `p = blocks[0]` from the starter."
```

- hint: The hidden layer: `np.maximum(0, x @ p["W1"] + p["b1"])`.
- hint: `hidden = np.maximum(0, x @ p["W1"] + p["b1"])` and `return hidden @ p["W2"] + p["b2"]`

> success: Shape (5, 8), like the input. Inside, every vector was 32 numbers wide for a moment. Each row goes through this network on its own: the MLP never mixes positions. Moving information between positions is the job of attention.

## step: attention-sublayer

Now the first half of a block. It is the pattern of the last lesson, $y = x + f(\mathrm{norm}(x))$, with attention as $f$:

- normalize `x` with `layer_norm`, using `p["scale1"]` and `p["shift1"]`,
- run `multi_head_attention` on the result, with the weights `p`,
- add that to `x`.

Compute `h`.

```python starter
h = ...
print(h.shape)
print("average change:", np.abs(h - x).mean().round(2))
```

```python solution
h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)
print(h.shape)
print("average change:", np.abs(h - x).mean().round(2))
```

```python check
_need("h")
_x, _p = embed(ids), blocks[0]
_att = multi_head_attention(layer_norm(_x, _p["scale1"], _p["shift1"]), _p)
assert isinstance(h, np.ndarray) and h.shape == _x.shape, "`h` should have the shape of `x`, (5, 8): `x + multi_head_attention(layer_norm(x, p[\"scale1\"], p[\"shift1\"]), p)`."
assert not np.allclose(h, _att), "`h` is the output of attention alone. Add the input back: `x + multi_head_attention(...)`."
assert not np.allclose(h, _x + multi_head_attention(_x, _p)), "Attention should work on the normalized input: `multi_head_attention(layer_norm(x, p[\"scale1\"], p[\"shift1\"]), p)`."
assert np.allclose(h, _x + _att), "`h` should be `x + multi_head_attention(layer_norm(x, p[\"scale1\"], p[\"shift1\"]), p)`: the input that is added back is `x` itself, not its normalized version."
```

- hint: From the inside out: `layer_norm(x, p["scale1"], p["shift1"])`, then `multi_head_attention(..., p)` on that, then add `x`.
- hint: `h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)`

> success: Every position has now taken something from the positions before it, and its own vector is still in there.

## step: mlp-sublayer

The second half has the same pattern, with the MLP as $f$. It starts from `h`, the result of the first half, and it has its own normalization: `p["scale2"]` and `p["shift2"]`.

Compute `out`.

```python starter
out = ...
print(out.shape)
print("average change:", np.abs(out - h).mean().round(2))
```

```python solution
out = h + mlp(layer_norm(h, p["scale2"], p["shift2"]), p)
print(out.shape)
print("average change:", np.abs(out - h).mean().round(2))
```

```python check
_need("out")
_x, _p = embed(ids), blocks[0]
_h = _x + multi_head_attention(layer_norm(_x, _p["scale1"], _p["shift1"]), _p)
_m = np.maximum(0, layer_norm(_h, _p["scale2"], _p["shift2"]) @ _p["W1"] + _p["b1"]) @ _p["W2"] + _p["b2"]
assert isinstance(out, np.ndarray) and out.shape == _x.shape, "`out` should have the shape of `x`, (5, 8): `h + mlp(layer_norm(h, p[\"scale2\"], p[\"shift2\"]), p)`."
assert not np.allclose(out, _m), "`out` is the output of the MLP alone. Add its input back: `h + mlp(...)`."
assert not np.allclose(out, _x + _m), "Add the MLP's result to `h`, the output of the attention half, not to `x`."
assert np.allclose(out, _h + _m), "`out` should be `h + mlp(layer_norm(h, p[\"scale2\"], p[\"shift2\"]), p)`: normalize `h`, apply the MLP, add the result to `h`."
```

- hint: The line of the last step with `h` in place of `x`, `mlp` in place of `multi_head_attention`, and the second scale and shift.
- hint: `out = h + mlp(layer_norm(h, p["scale2"], p["shift2"]), p)`

> success: That is the output of one whole block: five vectors of 8 numbers, each holding the token, its position, what attention gathered and what the MLP made of it.

## step: block

Make it a function. `block(x, p)` takes the vectors and the weights of one block, and returns the new vectors: the two halves, one after the other.

```python starter
def block(x, p):
    h = ...
    return ...

print(np.allclose(block(x, p), out))
```

```python solution
def block(x, p):
    h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)
    return h + mlp(layer_norm(h, p["scale2"], p["shift2"]), p)

print(np.allclose(block(x, p), out))
```

```python check
_need("block")
assert callable(block), "`block` should be a function."

def _block(x, p):
    h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)
    return h + np.maximum(0, layer_norm(h, p["scale2"], p["shift2"]) @ p["W1"] + p["b1"]) @ p["W2"] + p["b2"]

_x = embed(ids)
_out = block(_x, blocks[0])
assert _out is not None and _out is not Ellipsis, "`block` returns nothing yet: `return h + mlp(layer_norm(h, p[\"scale2\"], p[\"shift2\"]), p)`."
assert isinstance(_out, np.ndarray) and _out.shape == _x.shape, "`block(x, p)` should return the shape of `x`, (5, 8)."
assert np.allclose(_out, _block(_x, blocks[0])), "`block` should be the two halves you computed: `h = x + multi_head_attention(layer_norm(x, p[\"scale1\"], p[\"shift1\"]), p)`, then `return h + mlp(layer_norm(h, p[\"scale2\"], p[\"shift2\"]), p)`."
_p = dict(blocks[1])
_p["scale1"], _p["shift1"] = np.full(d, 2.0), np.full(d, 0.3)
_p["scale2"], _p["shift2"] = np.full(d, 0.5), np.full(d, -0.2)
_x3 = embed([3, 5, 0])
assert np.allclose(block(_x3, _p), _block(_x3, _p)), "`block` should work for any input and any weights. Use its arguments `x` and `p`. The attention half uses `p[\"scale1\"]` and `p[\"shift1\"]`, the MLP half `p[\"scale2\"]` and `p[\"shift2\"]`."
```

- hint: The two lines of the last two steps, with `return` in front of the second.
- hint: `h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)` and `return h + mlp(layer_norm(h, p["scale2"], p["shift2"]), p)`

> success: True: the function gives what you computed by hand. Two lines, and they are the whole design of the layer that GPT-style models repeat.

## step: stack

A block returns the shape it was given, (5, 8). So the output of one block can be the input of the next, and that is how a model gets deep.

Write `run_blocks(x, blocks)`: it sends `x` through every block of the list in turn, each with its own weights.

The starter then repeats the test of the lesson on the causal mask, now on the whole stack: it changes the last word and looks at the rows before it.

```python starter
def run_blocks(x, blocks):
    for p in blocks:
        x = ...
    return x

final = run_blocks(x, blocks)
print(final.shape)
x2 = embed(ids[:-1] + [word_to_id["bird"]])
print("earlier rows unchanged:", np.allclose(final[:-1], run_blocks(x2, blocks)[:-1]))
```

```python solution
def run_blocks(x, blocks):
    for p in blocks:
        x = block(x, p)
    return x

final = run_blocks(x, blocks)
print(final.shape)
x2 = embed(ids[:-1] + [word_to_id["bird"]])
print("earlier rows unchanged:", np.allclose(final[:-1], run_blocks(x2, blocks)[:-1]))
```

```python check
_need("run_blocks", "final")
assert callable(run_blocks), "`run_blocks` should be a function."

def _block(x, p):
    h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)
    return h + np.maximum(0, layer_norm(h, p["scale2"], p["shift2"]) @ p["W1"] + p["b1"]) @ p["W2"] + p["b2"]

_x = embed(ids)
_out = run_blocks(_x, blocks)
assert _out is not None and _out is not Ellipsis, "Inside the loop, replace `x` by the output of the block: `x = block(x, p)`."
assert isinstance(_out, np.ndarray) and _out.shape == _x.shape, "`run_blocks` should return the shape of `x`, (5, 8)."
assert not np.allclose(_out, _block(_x, blocks[0])), "`run_blocks` stops after the first block. Feed each block the output of the one before: `x = block(x, p)` inside the loop, and `return x` after it."
assert np.allclose(_out, _block(_block(_x, blocks[0]), blocks[1])), "`run_blocks(x, blocks)` should be the second block applied to the output of the first: `x = block(x, p)` inside the loop."
assert np.allclose(run_blocks(_x, blocks[1:]), _block(_x, blocks[1])), "`run_blocks` should use the list it is given, however many blocks it holds."
assert np.allclose(_x, embed(ids)), "`run_blocks` should not change the array it is given. Write `x = block(x, p)`, which makes a new array."
assert isinstance(final, np.ndarray) and np.allclose(final, _block(_block(_x, blocks[0]), blocks[1])), "`final` should be `run_blocks(x, blocks)`."
```

- hint: Each turn of the loop replaces `x` by the output of one block.
- hint: `x = block(x, p)`

> success: Still (5, 8) after two blocks, and the earlier rows do not move when the last word changes: the mask inside each attention keeps the whole stack from looking ahead. The second block attends to vectors that already carry context from the first, and that is what depth adds.

## step: count

How much is there to learn in a block? Count the numbers in the dictionary of one block.

`w.size` is the number of entries of an array, and `blocks[0].values()` are the arrays of the first block. Add the sizes up with `sum(...)` as `per_block`.

```python starter
per_block = ...
print(per_block, "numbers in one block")
print(per_block * len(blocks), "in both")
```

```python solution
per_block = sum(w.size for w in blocks[0].values())
print(per_block, "numbers in one block")
print(per_block * len(blocks), "in both")
```

```python check
_need("per_block")
assert isinstance(per_block, (int, np.integer)) and not isinstance(per_block, bool), "`per_block` should be a whole number: `sum(w.size for w in blocks[0].values())`."
assert per_block != len(blocks[0]), "That is the number of arrays in the block, 12. Add up the number of entries of each one: `sum(w.size for w in blocks[0].values())`."
assert per_block == sum(w.size for w in blocks[0].values()), "`per_block` should be the sizes of all the arrays of one block, added up: `sum(w.size for w in blocks[0].values())`."
```

- hint: `sum(w.size for w in some_dict.values())` adds up the size of every array in a dictionary.
- hint: `per_block = sum(w.size for w in blocks[0].values())`

> success: 840 numbers: 256 in the four attention matrices, 552 in the MLP, 32 in the two normalizations. Most of a block is its MLP. A block of the smallest GPT-2 has about 7 million numbers, and the model has 12 such blocks. The two lines of `block` are the same.

## recap

One **transformer block**:

```python
def mlp(x, p):
    hidden = np.maximum(0, x @ p["W1"] + p["b1"])
    return hidden @ p["W2"] + p["b2"]

def block(x, p):
    h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)
    return h + mlp(layer_norm(h, p["scale2"], p["shift2"]), p)

def run_blocks(x, blocks):
    for p in blocks:
        x = block(x, p)
    return x
```

- **Attention** moves information between positions. The **MLP** works on each position alone.
- Each of the two is wrapped in the same way: normalize, apply, add to the input.
- Read the additions from top to bottom: `x` is never replaced, only added to. The vectors are a running total that every sub-layer of every block writes into. It is often called the **residual stream**.
- A block keeps the shape of its input, so blocks can be stacked.

The block of a real GPT differs in small things. Its MLP uses a smooth relative of the ReLU called GELU, its attention matrices have biases, and during training some numbers are set to zero at random (dropout). The structure is the one above.

Next: the last step. Turn the final vectors into a prediction of the next word, and let the model write.
