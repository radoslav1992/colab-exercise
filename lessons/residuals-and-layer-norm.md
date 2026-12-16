---
title: Keeping the signal alive
summary: Normalize every position and add each layer's input back to its output: two habits that let transformers go deep.
minutes: 10
level: Advanced
concepts: layer normalization, residual connection, mean and variance, deep networks
---

A transformer is a stack of layers, and a GPT-style model has dozens of them. Stacking has a price. Each layer multiplies its input by its weights, and after many multiplications in a row the numbers have either faded to nothing or grown out of all proportion. A network in that state is very hard to train.

Two small habits prevent it, and every transformer has both:

- **Layer normalization** brings the vector of each position back to a standard size before a layer works on it.
- A **residual connection** adds the input of a layer back to its output: `x + f(x)`.

You build both on an array small enough to check by eye, and at the end you send it through 20 layers with and without them.

From this lesson on, the matrix that flows through the model is called `x`, as in most transformer code. It is still one row per position. Here it has three positions and a width of 4. Look at the second row: it is the first row times ten.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

x = np.array([
    [1.0, 2.0, 3.0, 6.0],
    [10.0, 20.0, 30.0, 60.0],
    [0.5, -0.5, 0.5, -0.5],
])
eps = 1e-5

rng = np.random.default_rng(0)
layers = [rng.normal(scale=0.3, size=(4, 4)) for _ in range(20)]  # 20 random weight matrices

def sublayer(h, W):
    """A stand-in for a layer of the model: one matrix of weights."""
    return h @ W
```

## step: mean-and-variance

Layer normalization treats every position on its own: one row of `x` at a time. It first measures the row with two numbers: its **mean**, and its **variance**, the average squared distance from the mean, which says how spread out the numbers are.

`x.mean(axis=1, keepdims=True)` gives the mean of each row, and `keepdims=True` keeps the result as a column so that it lines up with the rows. `x.var` works the same way.

Compute `mean` and `var`.

```python starter
mean = ...
var = ...
print(mean)
print(var)
```

```python solution
mean = x.mean(axis=1, keepdims=True)
var = x.var(axis=1, keepdims=True)
print(mean)
print(var)
```

```python check
_need("mean", "var")
assert isinstance(mean, np.ndarray), "`mean` should be a NumPy array: `x.mean(axis=1, keepdims=True)`."
assert mean.shape == (3, 1), "`mean` should be a column with one number per row, shape (3, 1). Use `axis=1` and `keepdims=True`."
assert np.allclose(mean, [[3.0], [30.0], [0.0]]), "`mean` should be the mean of each row: `x.mean(axis=1, keepdims=True)`."
assert isinstance(var, np.ndarray), "`var` should be a NumPy array: `x.var(axis=1, keepdims=True)`."
assert var.shape == (3, 1), "`var` should be a column with one number per row, shape (3, 1). Use `axis=1` and `keepdims=True`."
assert np.allclose(var, [[3.5], [350.0], [0.25]]), "`var` should be the variance of each row: `x.var(axis=1, keepdims=True)`."
```

- hint: Both lines have the same two arguments: `axis=1, keepdims=True`.
- hint: `mean = x.mean(axis=1, keepdims=True)` and `var = x.var(axis=1, keepdims=True)`

> success: The first row has mean 3 and variance 3.5. The second has mean 30 and variance 350. The two rows carry the same pattern at very different sizes.

## step: normalize

Now bring every row to mean 0 and variance 1. Subtract the mean, then divide by the square root of the variance:

$$\hat{x} = \frac{x - \mu}{\sqrt{\sigma^2 + \epsilon}}$$

$\mu$ is the mean of the row and $\sigma^2$ its variance. $\epsilon$ is a tiny number, `eps` in the setup, that keeps the division safe when all the numbers of a row are equal and the variance is 0.

Compute `normed`.

```python starter
normed = ...
print(normed.round(2))
print("means:    ", normed.mean(axis=1).round(2))
print("variances:", normed.var(axis=1).round(2))
```

```python solution
normed = (x - mean) / np.sqrt(var + eps)
print(normed.round(2))
print("means:    ", normed.mean(axis=1).round(2))
print("variances:", normed.var(axis=1).round(2))
```

```python check
_need("normed")
assert isinstance(normed, np.ndarray) and normed.shape == x.shape, "`normed` should have the shape of `x`: `(x - mean) / np.sqrt(var + eps)`."
assert np.allclose(normed.mean(axis=1), 0, atol=1e-6), "Every row of `normed` should have mean 0. Subtract the mean first: `(x - mean)`."
assert np.allclose(normed.var(axis=1), 1, atol=1e-3), "Every row of `normed` should have variance 1. Divide by the square root of the variance: `np.sqrt(var + eps)`."
_mu, _v = x.mean(axis=1, keepdims=True), x.var(axis=1, keepdims=True)
assert np.allclose(normed, (x - _mu) / np.sqrt(_v + eps), atol=1e-3), "`normed` should be `(x - mean) / np.sqrt(var + eps)`."
```

- hint: Put `x - mean` in brackets, so that the subtraction happens before the division.
- hint: `normed = (x - mean) / np.sqrt(var + eps)`

> success: Every row now has mean 0 and variance 1, and the first two rows have become the same row. The factor of ten is gone and the pattern is kept. Whatever size the numbers had, the next layer receives them in a range it can count on.

## step: layer-norm

Mean 0 and variance 1 for every row, always, would be too strict: the network may need another range. So layer normalization ends with two learned vectors, one number per column. `scale` multiplies the result and `shift` is added to it:

$$y = \gamma \, \hat{x} + \beta$$

$\gamma$ is the scale and $\beta$ the shift. They start as ones and zeros, which changes nothing, and training moves them.

Write `layer_norm(x, scale, shift)`.

```python starter
def layer_norm(x, scale, shift):
    mean = x.mean(axis=1, keepdims=True)
    var = x.var(axis=1, keepdims=True)
    normed = ...
    return ...

scale = np.ones(4)
shift = np.zeros(4)
print(layer_norm(x, scale, shift).round(2))
```

```python solution
def layer_norm(x, scale, shift):
    mean = x.mean(axis=1, keepdims=True)
    var = x.var(axis=1, keepdims=True)
    normed = (x - mean) / np.sqrt(var + eps)
    return scale * normed + shift

scale = np.ones(4)
shift = np.zeros(4)
print(layer_norm(x, scale, shift).round(2))
```

```python check
_need("layer_norm", "scale", "shift")
assert callable(layer_norm), "`layer_norm` should be a function."
_x = np.array([[1.0, 2.0, 3.0, 6.0], [10.0, 20.0, 30.0, 60.0], [0.5, -0.5, 0.5, -0.5]])
_n = (_x - _x.mean(axis=1, keepdims=True)) / np.sqrt(_x.var(axis=1, keepdims=True) + 1e-5)
_out = layer_norm(_x, np.ones(4), np.zeros(4))
assert _out is not None and _out is not Ellipsis, "`layer_norm` returns nothing yet: `return scale * normed + shift`."
assert isinstance(_out, np.ndarray) and _out.shape == _x.shape, "`layer_norm` should return an array of the shape of `x`."
assert np.allclose(_out, _n, atol=1e-3), "With a scale of ones and a shift of zeros, `layer_norm(x, scale, shift)` should be the normalized rows: `normed = (x - mean) / np.sqrt(var + eps)`."
_scale, _shift = np.array([2.0, 1.0, 0.5, 3.0]), np.array([1.0, 0.0, -1.0, 2.0])
assert np.allclose(layer_norm(_x, _scale, _shift), _scale * _n + _shift, atol=1e-3), "`layer_norm` should multiply the normalized rows by `scale` and add `shift`: `return scale * normed + shift`."
_y = np.array([[0.0, 3.0, 6.0], [5.0, 5.0, 8.0]])
_ny = (_y - _y.mean(axis=1, keepdims=True)) / np.sqrt(_y.var(axis=1, keepdims=True) + 1e-5)
assert np.allclose(layer_norm(_y, np.ones(3), np.zeros(3)), _ny, atol=1e-3), "`layer_norm` should work for any array: compute `mean` and `var` from its own argument `x`, as the starter does."
assert isinstance(scale, np.ndarray) and isinstance(shift, np.ndarray) and np.allclose(scale, 1) and np.allclose(shift, 0), "Keep `scale = np.ones(4)` and `shift = np.zeros(4)` from the starter."
```

- hint: `normed` is the line from the last step.
- hint: `normed = (x - mean) / np.sqrt(var + eps)` and `return scale * normed + shift`

> success: With ones and zeros the result is the normalized array from before. The two vectors are 8 more numbers for training to adjust.

## step: residual

The second habit. Whatever a layer computes, its input is added back to the result:

$$y = x + f(x)$$

$f$ is the layer: in a transformer, attention or a small network. Here it is `sublayer(x, W)` from the setup, a stand-in with one random matrix.

`fx` is what the layer computes. Compute `y`.

```python starter
W = layers[0]
fx = sublayer(x, W)
y = ...
print("f(x):")
print(fx.round(2))
print("x + f(x):")
print(y.round(2))
```

```python solution
W = layers[0]
fx = sublayer(x, W)
y = x + fx
print("f(x):")
print(fx.round(2))
print("x + f(x):")
print(y.round(2))
```

```python check
_need("y")
assert isinstance(y, np.ndarray) and y.shape == x.shape, "`y` should have the shape of `x`: `x + fx`."
assert not np.allclose(y, sublayer(x, layers[0])), "`y` is the output of the layer alone. Add the input back: `y = x + fx`."
assert np.allclose(y, x + sublayer(x, layers[0])), "`y` should be the input plus what the layer computed: `y = x + fx`."
```

- hint: An addition of two arrays of the same shape.
- hint: `y = x + fx`

> success: The layer no longer has to rebuild its input: it only has to compute a *change* to it. If it has nothing to add, it can output zeros and do no harm. Notice also that the change for the second row is ten times the change for the first. The layer still sees the raw sizes.

## step: norm-first

GPT-style models combine the two habits in a fixed order: normalize, apply the layer, and add the result to the input that was *not* normalized.

$$y = x + f(\mathrm{norm}(x))$$

Write `residual_step(h, W)` that does this for the layer with weights `W`, using `layer_norm` with `scale` and `shift`, and `sublayer`.

```python starter
def residual_step(h, W):
    return ...

print(residual_step(x, W).round(2))
print("added:")
print((residual_step(x, W) - x).round(2))
```

```python solution
def residual_step(h, W):
    return h + sublayer(layer_norm(h, scale, shift), W)

print(residual_step(x, W).round(2))
print("added:")
print((residual_step(x, W) - x).round(2))
```

```python check
_need("residual_step")
assert callable(residual_step), "`residual_step` should be a function."

def _ref(h, W):
    normed = (h - h.mean(axis=1, keepdims=True)) / np.sqrt(h.var(axis=1, keepdims=True) + 1e-5)
    return h + normed @ W

_out = residual_step(x, layers[0])
assert _out is not None and _out is not Ellipsis, "`residual_step` returns nothing yet: `return h + sublayer(layer_norm(h, scale, shift), W)`."
assert isinstance(_out, np.ndarray) and _out.shape == x.shape, "`residual_step` should return an array of the shape of `h`."
assert not np.allclose(_out, x + sublayer(x, layers[0])), "The layer should work on the normalized input: `sublayer(layer_norm(h, scale, shift), W)`."
assert not np.allclose(_out, _ref(x, layers[0]) - x, atol=1e-3), "Add the input back: `h + sublayer(layer_norm(h, scale, shift), W)`."
assert np.allclose(_out, _ref(x, layers[0]), atol=1e-3), "`residual_step(h, W)` should be `h + sublayer(layer_norm(h, scale, shift), W)`: the input itself is added, not its normalized version."
_h = np.array([[2.0, 0.0, 1.0, 5.0], [1.0, 1.0, 4.0, 0.0]])
assert np.allclose(residual_step(_h, layers[3]), _ref(_h, layers[3]), atol=1e-3), "`residual_step` should use its arguments `h` and `W`, so that it works for any input and any layer."
```

- hint: From the inside out: `layer_norm(h, scale, shift)`, then `sublayer(..., W)` on that, then add `h`.
- hint: `return h + sublayer(layer_norm(h, scale, shift), W)`

> success: Now the first two rows receive the same addition, although one is ten times the other: the layer saw them after normalization. And the path from input to output has nothing on it but an addition.

## step: deep-stack

Now the reason for all this. `layers` holds 20 weight matrices: a stack of 20 layers.

Send `x` through the stack twice. `plain` applies one layer after the other, with nothing else. `kept` should use `residual_step` for every layer. The starter prints the average size of the numbers after every fifth layer. At the start it is about 11.

```python starter
plain = x
kept = x
for k, W in enumerate(layers, start=1):
    plain = sublayer(plain, W)
    kept = ...
    if k % 5 == 0:
        print(f"after {k:2} layers   plain: {np.abs(plain).mean():.6f}   residual and norm: {np.abs(kept).mean():.2f}")
```

```python solution
plain = x
kept = x
for k, W in enumerate(layers, start=1):
    plain = sublayer(plain, W)
    kept = residual_step(kept, W)
    if k % 5 == 0:
        print(f"after {k:2} layers   plain: {np.abs(plain).mean():.6f}   residual and norm: {np.abs(kept).mean():.2f}")
```

```python check
_need("plain", "kept")
_plain, _kept = x, x
for _W in layers:
    _plain = _plain @ _W
    _normed = (_kept - _kept.mean(axis=1, keepdims=True)) / np.sqrt(_kept.var(axis=1, keepdims=True) + 1e-5)
    _kept = _kept + _normed @ _W
assert isinstance(kept, np.ndarray) and kept.shape == x.shape, "`kept` should stay an array of the shape of `x`: `kept = residual_step(kept, W)`."
assert np.allclose(kept, _kept, atol=1e-2), "`kept` should go through `residual_step` once for every layer: `kept = residual_step(kept, W)`."
assert isinstance(plain, np.ndarray) and np.allclose(plain, _plain), "Leave the line for `plain` as it is: `plain = sublayer(plain, W)`."
```

- hint: Like the line for `plain`, with `residual_step` in place of `sublayer`.
- hint: `kept = residual_step(kept, W)`

> success: After 20 layers the plain stack has faded from 11 to 0.0008: twenty multiplications by small weights leave almost nothing. With larger weights it would have exploded instead. With residual and norm the size is still about 11. Each layer added a change of standard size, and the input is still in there.

## recap

Two habits keep a deep stack alive:

```python
def layer_norm(x, scale, shift):
    mean = x.mean(axis=1, keepdims=True)
    var = x.var(axis=1, keepdims=True)
    normed = (x - mean) / np.sqrt(var + eps)
    return scale * normed + shift

def residual_step(h, W):
    return h + sublayer(layer_norm(h, scale, shift), W)
```

- **Layer normalization** gives the vector of every position mean 0 and variance 1, then applies a learned scale and shift. Each layer gets inputs of a known size, whatever the layers before it did.
- The **residual connection** gives the input a straight path to the output. A layer adds to what is there and cannot destroy it.

Why this makes a deep stack *trainable*: training sends an error signal backwards through the network, from the last layer to the first, and that signal is multiplied by the same weights on its way. In a plain stack it fades or explodes as the numbers did in the last step, and the first layers learn nothing. The residual path gives it a way back on which nothing multiplies it.

The original transformer normalized after the addition, `norm(x + f(x))`. GPT-style models normalize first, as you did here.

Next: attention, a small network, and these two habits, assembled into one transformer block.
