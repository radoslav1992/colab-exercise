---
title: How big is large?
summary: Count the parameters of GPT-2 from its configuration: 124 million numbers. See what they weigh and where they sit.
minutes: 10
level: Intermediate
concepts: parameters, model size, weight tying, float32, width and depth
---

A "large" model is large in a way you can count. Every number that training sets is a **parameter**: each entry of the embedding table, each weight of each matrix, each bias. The size of a model is the number of its parameters.

The block you built in the track on the tiny transformer had 840 of them. In this lesson you count the parameters of a real model, the smallest GPT-2, from the four numbers of its configuration. You need no file of weights for that. The shapes of the arrays are enough, and the configuration fixes every shape.

GPT-2 is built like your tiny transformer: a table of token embeddings and a table of positions, a stack of blocks, a final layer norm, and an output layer that scores every token of the vocabulary. The positions are a learned table here, one row for each position, and not the fixed pattern of sines and cosines you used.

The setup has the configuration. The lesson needs only whole numbers, so it does not use NumPy.

```python setup
vocab_size = 50257   # tokens in the vocabulary
context = 1024       # positions the model can read at once
d = 768              # the width: numbers per token
n_layers = 12        # transformer blocks

# The four sizes of GPT-2: (width, number of blocks). Vocabulary and context are the same for all.
sizes = {"small": (768, 12), "medium": (1024, 24), "large": (1280, 36), "XL": (1600, 48)}
```

## step: embeddings

Start with the two tables at the bottom of the model. The token table has one row for each token of the vocabulary, the position table has one row for each position of the context, and every row is `d` numbers wide.

Compute `tok` and `pos`, the number of entries of each table. In the `print` lines, the `:,` inside the braces writes a number with commas between the thousands.

```python starter
tok = ...
pos = ...
print(f"token embeddings:    {tok:,}")
print(f"position embeddings: {pos:,}")
```

```python solution
tok = vocab_size * d
pos = context * d
print(f"token embeddings:    {tok:,}")
print(f"position embeddings: {pos:,}")
```

```python check
_need("tok", "pos")
assert isinstance(tok, (int, float)) and not isinstance(tok, bool), "`tok` should be a number: `vocab_size * d`."
assert isinstance(pos, (int, float)) and not isinstance(pos, bool), "`pos` should be a number: `context * d`."
assert tok != 50257 + 768, "A table with 50257 rows of 768 numbers has rows times columns entries. Multiply: `vocab_size * d`."
assert tok == 50257 * 768, "`tok` should be the number of rows times the width of the token table: `vocab_size * d`."
assert pos == 1024 * 768, "`pos` should be the number of positions times the width: `context * d`."
```

- hint: A table with `r` rows and `c` columns has `r * c` entries.
- hint: `tok = vocab_size * d` and `pos = context * d`

> success: 38,597,376 and 786,432. The token table alone is 38.6 million numbers, before the model has done any computing.

## step: attention

Nearly everything else in the model is made of one part: a layer that turns `a` numbers into `b` numbers. It has a weight matrix of `a` by `b` numbers and a bias with one number for each output. That is `a * b + b` parameters.

Write that as the function `linear(a, b)`.

Then count the attention of one block. GPT-2 computes queries, keys and values with a single layer from `d` to `3 * d` numbers: the three matrices you know, side by side, with biases. The output projection is a second layer, from `d` to `d`. Add the two as `attn`.

```python starter
def linear(a, b):
    return ...

attn = ...
print(f"attention: {attn:,}")
```

```python solution
def linear(a, b):
    return a * b + b

attn = linear(d, 3 * d) + linear(d, d)
print(f"attention: {attn:,}")
```

```python check
_need("linear", "attn")
assert callable(linear), "`linear` should be a function: `def linear(a, b):`."
assert linear(2, 3) is not None, "`linear` returns nothing yet: `return a * b + b`."
assert linear(2, 3) != 6, "That is the weight matrix alone. Add the bias, one number for each output: `return a * b + b`."
assert linear(2, 3) != 8, "The bias has one number for each output, so `b` of them and not `a`: `return a * b + b`."
assert linear(2, 3) == 9 and linear(5, 1) == 6, "`linear(a, b)` should be the entries of the matrix plus the bias: `return a * b + b`."
assert isinstance(attn, (int, float)) and not isinstance(attn, bool), "`attn` should be a number: `linear(d, 3 * d) + linear(d, d)`."
assert attn != 768 * 3 * 768 + 3 * 768, "That is the layer for queries, keys and values. Add the output projection: `linear(d, 3 * d) + linear(d, d)`."
assert attn != 4 * 768 * 768, "The biases are missing. Use your function for both layers: `linear(d, 3 * d) + linear(d, d)`."
assert attn == 768 * 3 * 768 + 3 * 768 + 768 * 768 + 768, "`attn` should be a layer from `d` to `3 * d` plus a layer from `d` to `d`: `linear(d, 3 * d) + linear(d, d)`."
```

- hint: The function is one line: the matrix has `a * b` entries and the bias has `b`.
- hint: `return a * b + b`, and then `attn = linear(d, 3 * d) + linear(d, d)`

> success: 2,362,368 parameters for the attention of one block. The number of heads is not in the formula. GPT-2 has 12 heads in each block, and they share these matrices: each head uses its own slice of 64 numbers.

## step: block

The rest of a block:

- the MLP: a layer from `d` to `4 * d` numbers and a layer back from `4 * d` to `d`;
- two layer norms, one before the attention and one before the MLP. A layer norm has a scale and a shift for each of the `d` numbers, so `2 * d` parameters.

Compute `mlp`, then `norm` for one layer norm, then `block` for a whole block.

```python starter
mlp = ...
norm = ...
block = ...
print(f"MLP:        {mlp:,}")
print(f"layer norm: {norm:,}")
print(f"one block:  {block:,}")
```

```python solution
mlp = linear(d, 4 * d) + linear(4 * d, d)
norm = 2 * d
block = attn + mlp + 2 * norm
print(f"MLP:        {mlp:,}")
print(f"layer norm: {norm:,}")
print(f"one block:  {block:,}")
```

```python check
_need("mlp", "norm", "block")
_attn = 768 * 3 * 768 + 3 * 768 + 768 * 768 + 768
_mlp = 768 * 3072 + 3072 + 3072 * 768 + 768
assert mlp != 2 * (768 * 3072 + 3072), "The two layers of the MLP are not the same size: the way back has a bias of `d` numbers, not `4 * d`. Use `linear(d, 4 * d) + linear(4 * d, d)`."
assert mlp != 2 * 768 * 3072, "The biases are missing. Use your function: `linear(d, 4 * d) + linear(4 * d, d)`."
assert mlp == _mlp, "`mlp` should be a layer from `d` to `4 * d` plus a layer from `4 * d` back to `d`: `linear(d, 4 * d) + linear(4 * d, d)`."
assert norm == 2 * 768, "`norm` should be a scale and a shift for each of the `d` numbers: `2 * d`."
assert block != _attn + _mlp + 2 * 768, "A block has two layer norms, one before the attention and one before the MLP: `attn + mlp + 2 * norm`."
assert block != _attn + _mlp, "The layer norms are missing: `attn + mlp + 2 * norm`."
assert block == _attn + _mlp + 4 * 768, "`block` should be the attention, the MLP and two layer norms: `attn + mlp + 2 * norm`."
```

- hint: The MLP is two calls of `linear`: one from `d` to `4 * d`, one from `4 * d` to `d`.
- hint: `mlp = linear(d, 4 * d) + linear(4 * d, d)`, `norm = 2 * d` and `block = attn + mlp + 2 * norm`

> success: 7,087,872 in one block, the "about 7 million" from the lesson on the block. Two thirds of it, 4,722,432, is the MLP. The two layer norms together have 3,072 parameters.

## step: total

Now the whole model: the two tables, `n_layers` blocks, and one last layer norm after the final block.

One part is left: the output layer, which turns the final vector into a score for each of the 50257 tokens. That is a matrix as large as the token table. GPT-2 does not store a second one. It uses the token table again: the score of a token is the dot product of the final vector with the row of that token. Sharing one array between two layers is called **weight tying**, and here it saves 38.6 million parameters. The output layer adds nothing to the count.

Compute `total`.

A parameter is normally stored as a **float32**: a number in 32 bits, which is 4 bytes. Compute `megabytes`, the memory the parameters take at 4 bytes each, and `megabytes_half`, at 2 bytes each. A megabyte is a million bytes, `1e6`.

```python starter
total = ...
megabytes = ...
megabytes_half = ...
print(f"parameters: {total:,}")
print(f"at 4 bytes: {megabytes:.1f} MB")
print(f"at 2 bytes: {megabytes_half:.1f} MB")
```

```python solution
total = tok + pos + n_layers * block + norm
megabytes = total * 4 / 1e6
megabytes_half = total * 2 / 1e6
print(f"parameters: {total:,}")
print(f"at 4 bytes: {megabytes:.1f} MB")
print(f"at 2 bytes: {megabytes_half:.1f} MB")
```

```python check
_need("total", "megabytes", "megabytes_half")
_block = 7087872
_total = 50257 * 768 + 1024 * 768 + 12 * _block + 2 * 768
assert isinstance(total, (int, float)) and not isinstance(total, bool), "`total` should be a number: `tok + pos + n_layers * block + norm`."
assert total != _total - 2 * 768, "The last layer norm, after the final block, is missing: `tok + pos + n_layers * block + norm`."
assert total != _total + 50257 * 768, "The output layer uses the token table a second time, so it adds no parameters. Count `tok` once: `tok + pos + n_layers * block + norm`."
assert total != _total - 11 * _block, "The model has 12 blocks. Multiply: `tok + pos + n_layers * block + norm`."
assert total == _total, "`total` should be the two tables, 12 blocks and one last layer norm: `tok + pos + n_layers * block + norm`."
assert isinstance(megabytes, (int, float)) and abs(megabytes - _total / 1e6) > 1e-6, "Each parameter takes 4 bytes: `total * 4 / 1e6`."
assert abs(megabytes - _total * 4 / 1e6) < 1e-6, "`megabytes` should be 4 bytes for each parameter, divided by a million: `total * 4 / 1e6`."
assert isinstance(megabytes_half, (int, float)) and abs(megabytes_half - _total * 2 / 1e6) < 1e-6, "`megabytes_half` should be 2 bytes for each parameter, divided by a million: `total * 2 / 1e6`."
```

- hint: Add four things: `tok`, `pos`, `n_layers` times `block`, and one more `norm`.
- hint: `total = tok + pos + n_layers * block + norm`, `megabytes = total * 4 / 1e6` and `megabytes_half = total * 2 / 1e6`

> success: 124,439,808 parameters. This is the model that is called "GPT-2 small" or "GPT-2 with 124 million parameters". Its weights take 497.8 MB at 4 bytes each. With 2 bytes for each number it is 248.9 MB, which is why large models are often stored and run with shorter numbers.

## step: sizes

GPT-2 was published in four sizes. They have the same vocabulary and the same context and differ in two numbers: the width and the number of blocks. `sizes` in the setup holds them.

Put the count into a function `count(vocab, context, d, layers)`, so that it works for any configuration. Inside the function, `d` is the argument, not the 768 of the setup. The lines for the attention and the MLP are there. Fill in the three others.

```python starter
def count(vocab, context, d, layers):
    tables = ...
    attn = linear(d, 3 * d) + linear(d, d)
    mlp = linear(d, 4 * d) + linear(4 * d, d)
    block = ...
    return ...

for name, (width, layers) in sizes.items():
    params = count(vocab_size, context, width, layers)
    print(f"{name:8}{params:>15,}{params * 4 / 1e9:>8.2f} GB")
```

```python solution
def count(vocab, context, d, layers):
    tables = vocab * d + context * d
    attn = linear(d, 3 * d) + linear(d, d)
    mlp = linear(d, 4 * d) + linear(4 * d, d)
    block = attn + mlp + 2 * (2 * d)
    return tables + layers * block + 2 * d

for name, (width, layers) in sizes.items():
    params = count(vocab_size, context, width, layers)
    print(f"{name:8}{params:>15,}{params * 4 / 1e9:>8.2f} GB")
```

```python check
_need("count")
assert callable(count), "`count` should be a function: `def count(vocab, context, d, layers):`."

def _count(vocab, context, d, layers, final_norm=True):
    block = 12 * d * d + 13 * d
    return vocab * d + context * d + layers * block + (2 * d if final_norm else 0)

_got = count(50257, 1024, 768, 12)
assert _got is not None and _got is not Ellipsis, "`count` returns nothing yet: `return tables + layers * block + 2 * d`."
assert isinstance(_got, (int, float)) and not isinstance(_got, bool), "`count` should return one number: `return tables + layers * block + 2 * d`."
assert _got != _count(50257, 1024, 768, 12, final_norm=False), "The last layer norm is missing from the sum: `return tables + layers * block + 2 * d`."
assert _got == 124439808, "For the configuration of the setup, `count` should give 124,439,808, as in the last step: `tables = vocab * d + context * d`, `block = attn + mlp + 2 * (2 * d)` and `return tables + layers * block + 2 * d`."
assert count(50257, 1024, 1600, 48) == _count(50257, 1024, 1600, 48), "`count` should work for any width and depth. Use its arguments `d` and `layers` everywhere, and no numbers from the earlier steps."
assert count(100, 16, 8, 2) == _count(100, 16, 8, 2), "`count` should work for any vocabulary and context: `tables = vocab * d + context * d`."
```

- hint: The lines are the ones of the earlier steps, with the arguments of the function: `vocab` for `vocab_size`, `layers` for `n_layers`. A layer norm is `2 * d`.
- hint: `tables = vocab * d + context * d`, `block = attn + mlp + 2 * (2 * d)` and `return tables + layers * block + 2 * d`

> success: 124,439,808, then 354,823,168, then 774,030,080, then 1,557,611,200. The largest GPT-2 has about 1.56 billion parameters and takes 6.23 GB at 4 bytes each. From small to XL the width roughly doubles and the depth is four times as large, and the count is 12.5 times as large.

## step: where

Where do the parameters sit? Everything that is not a block is quickly listed: the two tables and the last layer norm.

Complete `block_share(width, layers)`, which returns the share of the parameters that sits in the blocks, a number between 0 and 1. Compute `outside`, the parameters that are not in a block.

```python starter
def block_share(width, layers):
    total = count(vocab_size, context, width, layers)
    outside = ...
    return (total - outside) / total

for name, (width, layers) in sizes.items():
    print(f"{name:8}{block_share(width, layers):.1%}")
```

```python solution
def block_share(width, layers):
    total = count(vocab_size, context, width, layers)
    outside = vocab_size * width + context * width + 2 * width
    return (total - outside) / total

for name, (width, layers) in sizes.items():
    print(f"{name:8}{block_share(width, layers):.1%}")
```

```python check
_need("block_share")
assert callable(block_share), "`block_share` should be a function: `def block_share(width, layers):`."

def _share(width, layers, final_norm=True):
    blocks = layers * (12 * width * width + 13 * width)
    total = 50257 * width + 1024 * width + blocks + 2 * width
    return blocks / total if final_norm else (blocks + 2 * width) / total

_got = block_share(768, 12)
assert isinstance(_got, float), "`block_share` should return a number between 0 and 1. Keep `return (total - outside) / total`."
assert abs(_got - _share(768, 12, final_norm=False)) > 1e-12, "The last layer norm is outside the blocks as well. Add it: `outside = vocab_size * width + context * width + 2 * width`."
assert abs(_got - _share(768, 12)) < 1e-12, "For GPT-2 small the share should be about 0.683. Outside the blocks are the two tables and the last layer norm: `outside = vocab_size * width + context * width + 2 * width`."
assert abs(block_share(1600, 48) - _share(1600, 48)) < 1e-12 and abs(block_share(64, 2) - _share(64, 2)) < 1e-12, "`block_share` should work for any width: use the argument `width`, as in `vocab_size * width + context * width + 2 * width`."
```

- hint: Three things are outside the blocks: the token table, the position table and one layer norm. Each has a size in terms of `width`.
- hint: `outside = vocab_size * width + context * width + 2 * width`

> success: 68.3%, 85.2%, 91.5% and 94.7%. In the small model almost a third of the parameters is the token table. The tables grow with the width only. A block grows with the square of the width, and there are more blocks, so in the larger models nearly everything is in the blocks.

## recap

The parameters of a GPT, from its configuration:

```python
def linear(a, b):
    return a * b + b                        # a matrix and a bias

def count(vocab, context, d, layers):
    tables = vocab * d + context * d        # token and position embeddings
    attn = linear(d, 3 * d) + linear(d, d)  # queries, keys, values; output projection
    mlp = linear(d, 4 * d) + linear(4 * d, d)
    block = attn + mlp + 2 * (2 * d)        # and two layer norms
    return tables + layers * block + 2 * d  # and a final layer norm
```

- GPT-2 small has 124,439,808 **parameters**: 38.6 million in the token table, 7.1 million in each of its 12 blocks.
- A block has about `12 * d * d` parameters: 4 in the attention and 8 in the MLP, in units of `d * d`. Doubling the width makes a block four times as large. Doubling the depth doubles the number of blocks.
- With **weight tying** the output layer is the token table, used a second time.
- Memory is the count times the bytes for each number: 4 for a **float32**. GPT-2 small is about half a gigabyte, GPT-2 XL more than 6.

The same function gives the scale of what came after. GPT-3, from 2020, has 96 blocks, a width of 12288 and a context of 2048 tokens. `count(50257, 2048, 12288, 96)` is 174,604,259,328: the published figure is 175 billion. At 4 bytes each that is about 700 GB, far more than a single graphics card holds. Other models differ in details that change the count a little: some leave out biases, some do not tie the output layer, some have no position table. The rule of thumb of `12 * d * d` for each block holds for most of them.

Such a model is trained once, at great cost. Everybody else starts from the finished weights.

Next: the cheapest way to use a pre-trained model. Leave it as it is and train a small layer on top.
