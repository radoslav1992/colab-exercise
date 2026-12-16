---
title: Backpropagation
summary: The chain rule, one layer at a time, gives the slope of the loss for every weight. Each piece is checked against a numerical gradient.
minutes: 11
level: Advanced
concepts: gradient, chain rule, backward pass, gradient check
---

A network learns by gradient descent: every weight moves a little in the direction that makes the loss smaller. For that you need the **gradient**: the slope of the loss with respect to every single weight.

You know one way to get a slope. Nudge the weight, run the network again, and see how much the loss changed. `numerical_gradient(loss, W2)` in the setup does that for every entry of `W2`. It is sure, and slow: two forward passes for each weight, in networks that have millions of weights.

**Backpropagation** gets all the slopes from one pass through the network, backwards. It is the chain rule, used one layer at a time: start with how the loss depends on the output, then work back towards the input, and reuse each result for the next. You do it by hand in this lesson, and check each piece against the slow method.

The network has 2 inputs, 5 hidden neurons and 1 output, with random weights. The data is XOR, and the loss is the mean squared error. The forward pass has been run: `z1`, `h` and `out` hold its values.

```python setup
import numpy as np

X = np.array([[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])
Y = np.array([[0.0], [1.0], [1.0], [0.0]])   # XOR, as a column: one output for each input
n = len(X)

rng = np.random.default_rng(1)
W1 = rng.normal(size=(2, 5))   # 2 inputs, 5 hidden neurons
b1 = rng.normal(size=5)
W2 = rng.normal(size=(5, 1))   # 5 hidden neurons, 1 output
b2 = rng.normal(size=1)

def relu(z):
    return np.maximum(z, 0)

# The forward pass, with every value on the way kept.
z1 = X @ W1 + b1    # shape (4, 5)
h = relu(z1)        # shape (4, 5)
out = h @ W2 + b2   # shape (4, 1)

def loss():
    """Run the forward pass with the weights as they are now. Return the mean squared error."""
    return np.mean((relu(X @ W1 + b1) @ W2 + b2 - Y) ** 2)

def numerical_gradient(f, A, eps=1e-6):
    """Nudge each entry of A up and down by eps, and measure how much f() changes."""
    grad = np.zeros_like(A)
    for i in np.ndindex(A.shape):
        old = A[i]
        A[i] = old + eps
        up = f()
        A[i] = old - eps
        down = f()
        A[i] = old
        grad[i] = (up - down) / (2 * eps)
    return grad
```

## step: output-gradient

Start at the end. The loss is the mean squared error:

$$L = \frac{1}{n} \sum_{i} (out_i - y_i)^2$$

$out_i$ is the output for input $i$, $y_i$ is its target, and $n = 4$ is the number of inputs. The slope of a square $u^2$ is $2u$, so the slope of the loss with respect to one output is:

$$\frac{\partial L}{\partial out_i} = \frac{2}{n} (out_i - y_i)$$

In code, a name such as `d_out` will mean "the slope of the loss with respect to `out`". It has the shape of `out`, and each entry says how much the loss rises when that entry of `out` rises a little.

Compute `d_out`.

```python starter
print("loss:", loss())
d_out = ...
print(d_out)
```

```python solution
print("loss:", loss())
d_out = 2 * (out - Y) / n
print(d_out)
```

```python check
_need("d_out")
_out = np.maximum(X @ W1 + b1, 0) @ W2 + b2
assert isinstance(d_out, np.ndarray) and d_out.shape == (4, 1), "`d_out` should have the shape of `out`, 4 rows and 1 column: `2 * (out - Y) / n`."
assert not np.allclose(d_out, 2 * (_out - Y)), "Divide by `n`, because the loss is the mean over the four inputs: `2 * (out - Y) / n`."
assert not np.allclose(d_out, (_out - Y) / n), "The factor 2 that comes from the square is missing: `2 * (out - Y) / n`."
assert not np.allclose(d_out, 2 * (Y - _out) / n), "The sign is the wrong way round. Use `out - Y`, not `Y - out`."
assert np.allclose(d_out, 2 * (_out - Y) / n), "`d_out` should be `2 * (out - Y) / n`."
```

- hint: Translate the second formula: 2 times the difference between `out` and `Y`, divided by `n`.
- hint: `d_out = 2 * (out - Y) / n`

> success: One slope for each input. The second, -0.432, is negative: for the input (0, 1) the output is 0.135 and should be 1, so raising that output lowers the loss.

## step: second-layer

One step back. The output was computed as `out = h @ W2 + b2`. How does the loss depend on `b2` and on `W2`?

The bias is added to every output. Nudge it, and all four outputs move by the same amount. So its slope is the sum of the four entries of `d_out`: `d_out.sum(axis=0)`, the sum down the column.

The weight `W2[j]` is multiplied by `h[i, j]`, the value of hidden neuron `j` for input `i`. Nudge that weight, and output `i` moves `h[i, j]` times as far. So its slope is the sum over the inputs of `h[i, j] * d_out[i]`. For all five weights at once, that is one matrix product: `h.T @ d_out`.

A gradient always has the shape of the thing it belongs to, which is a check that costs nothing: `h.T` is (5, 4) and `d_out` is (4, 1), so the product is (5, 1), like `W2`.

Compute `dW2` and `db2`. The starter prints them next to the numerical gradients.

```python starter
dW2 = ...
db2 = ...
print("dW2, chain rule:", dW2.ravel().round(6))
print("dW2, nudging:   ", numerical_gradient(loss, W2).ravel().round(6))
print("db2, chain rule:", db2.round(6))
print("db2, nudging:   ", numerical_gradient(loss, b2).round(6))
```

```python solution
dW2 = h.T @ d_out
db2 = d_out.sum(axis=0)
print("dW2, chain rule:", dW2.ravel().round(6))
print("dW2, nudging:   ", numerical_gradient(loss, W2).ravel().round(6))
print("db2, chain rule:", db2.round(6))
print("db2, nudging:   ", numerical_gradient(loss, b2).round(6))
```

```python check
_need("dW2", "db2")
_h = np.maximum(X @ W1 + b1, 0)
_d_out = 2 * (_h @ W2 + b2 - Y) / n
assert isinstance(dW2, np.ndarray) and dW2.shape == (5, 1), "`dW2` should have the shape of `W2`, 5 rows and 1 column: `h.T @ d_out`."
assert np.allclose(dW2, _h.T @ _d_out), "`dW2` should be `h.T @ d_out`."
assert isinstance(db2, (np.ndarray, np.floating)) and np.shape(db2) in [(1,), ()], "`db2` should be one number, like `b2`: `d_out.sum(axis=0)`."
assert np.allclose(db2, _d_out.sum()), "`db2` should be the sum of the entries of `d_out`: `d_out.sum(axis=0)`."
```

- hint: The weights: the transpose of `h`, times `d_out`. The bias: the sum of `d_out` down its column.
- hint: `dW2 = h.T @ d_out` and `db2 = d_out.sum(axis=0)`

> success: The two methods agree to the last digit shown. `db2` is -0.67: raising the bias would lower the loss, because the outputs that are too low are much further off than those that are too high.

## step: hidden-gradient

Keep going back, from `out` to the hidden values `h`. They are not weights, and nothing will update them. But the first layer can only be reached through them.

`h[i, j]` reaches the output `out[i]` through one weight, `W2[j]`. So the slope of the loss with respect to `h[i, j]` is `d_out[i]` times `W2[j]`. For the whole table that is `d_out @ W2.T`. The shapes: (4, 1) times (1, 5) gives (4, 5), like `h`.

Compute `d_h`.

```python starter
d_h = ...
print(d_h.shape)
print(d_h.round(3))
```

```python solution
d_h = d_out @ W2.T
print(d_h.shape)
print(d_h.round(3))
```

```python check
_need("d_h")
_h = np.maximum(X @ W1 + b1, 0)
_d_out = 2 * (_h @ W2 + b2 - Y) / n
assert isinstance(d_h, np.ndarray) and d_h.shape == (4, 5), "`d_h` should have the shape of `h`, 4 rows and 5 columns: `d_out @ W2.T`."
assert np.allclose(d_h, _d_out @ W2.T), "`d_h` should be `d_out @ W2.T`: each entry of `d_out` times each weight of `W2`."
```

- hint: `W2.T` is `W2` turned into a row of shape (1, 5). Multiply `d_out` by it with `@`.
- hint: `d_h = d_out @ W2.T`

> success: This is the step that gives backpropagation its name: the gradient at the output has been sent back through the weights, to the layer before.

## step: through-relu

Between `z1` and `h` stands the activation: `h = relu(z1)`.

Where a sum in `z1` was positive, relu passed it on unchanged. A nudge to the sum is the same nudge to `h`: the slope is 1. Where the sum was negative, relu gave 0, and a small nudge changes nothing: the slope is 0. So the gradient passes where `z1 > 0`, and is blocked everywhere else.

`z1 > 0` is a table of `True` and `False`. Multiplying by it with `*` keeps the entries where it is `True` and sets the others to 0.

Compute `d_z1`.

```python starter
print((z1 > 0).astype(int))
d_z1 = ...
print(d_z1.round(3))
```

```python solution
print((z1 > 0).astype(int))
d_z1 = d_h * (z1 > 0)
print(d_z1.round(3))
```

```python check
_need("d_z1")
_z1 = X @ W1 + b1
_d_h = (2 * (np.maximum(_z1, 0) @ W2 + b2 - Y) / n) @ W2.T
assert isinstance(d_z1, np.ndarray) and d_z1.shape == (4, 5), "`d_z1` should have the shape of `z1`, 4 rows and 5 columns: `d_h * (z1 > 0)`."
assert np.allclose(d_z1[_z1 <= 0], 0), "Where `z1` is negative, relu blocks the gradient: `d_z1` should be 0 there. Multiply by `(z1 > 0)`."
assert np.allclose(d_z1, _d_h * (_z1 > 0)), "Where `z1` is positive, `d_z1` should be equal to `d_h`: `d_h * (z1 > 0)`."
```

- hint: Multiply `d_h` by the table `(z1 > 0)`, entry by entry, with `*`.
- hint: `d_z1 = d_h * (z1 > 0)`

> success: The first table shows where relu let the sums through: 12 of the 20. `d_z1` is `d_h` in those places and 0 in the others (NumPy prints some of the zeros as `-0.`). At a sum of exactly 0 the slope of relu is not defined, and code uses 0 there. The random biases keep every sum away from 0 here.

## step: first-layer

The last step is one you have done already. `z1 = X @ W1 + b1` has the same form as the second layer: an input, times a matrix of weights, plus biases. So the same two rules apply, with `X` in the place of `h` and `d_z1` in the place of `d_out`.

Compute `dW1` and `db1`. The starter compares them with the numerical gradients.

```python starter
dW1 = ...
db1 = ...
print(dW1.round(4))
print(numerical_gradient(loss, W1).round(4))
print("largest difference in dW1:", np.abs(dW1 - numerical_gradient(loss, W1)).max())
print("largest difference in db1:", np.abs(db1 - numerical_gradient(loss, b1)).max())
```

```python solution
dW1 = X.T @ d_z1
db1 = d_z1.sum(axis=0)
print(dW1.round(4))
print(numerical_gradient(loss, W1).round(4))
print("largest difference in dW1:", np.abs(dW1 - numerical_gradient(loss, W1)).max())
print("largest difference in db1:", np.abs(db1 - numerical_gradient(loss, b1)).max())
```

```python check
_need("dW1", "db1")
_z1 = X @ W1 + b1
_d_z1 = ((2 * (np.maximum(_z1, 0) @ W2 + b2 - Y) / n) @ W2.T) * (_z1 > 0)
assert isinstance(dW1, np.ndarray) and dW1.shape == (2, 5), "`dW1` should have the shape of `W1`, 2 rows and 5 columns: `X.T @ d_z1`."
assert np.allclose(dW1, X.T @ _d_z1), "`dW1` should be `X.T @ d_z1`, as `dW2` was `h.T @ d_out`."
assert isinstance(db1, np.ndarray) and db1.shape == (5,), "`db1` should have one number for each hidden neuron, like `b1`. Sum down the columns: `d_z1.sum(axis=0)`."
assert np.allclose(db1, _d_z1.sum(axis=0)), "`db1` should be the sum of `d_z1` down each column: `d_z1.sum(axis=0)`."
```

- hint: The weights: the transpose of the layer's input, times the gradient of the layer's sums.
- hint: `dW1 = X.T @ d_z1` and `db1 = d_z1.sum(axis=0)`

> success: The differences are below 0.000000001, which is the rounding error of the nudging. You now have the slope of the loss for all 21 weights and biases, from seven short lines of code.

## recap

The backward pass of the two-layer network:

```python
d_out = 2 * (out - Y) / n   # back through the loss
dW2 = h.T @ d_out           # back through the second layer
db2 = d_out.sum(axis=0)
d_h = d_out @ W2.T
d_z1 = d_h * (z1 > 0)       # back through the activation
dW1 = X.T @ d_z1            # back through the first layer
db1 = d_z1.sum(axis=0)
```

- Each line of the forward pass has a short rule for sending a gradient back through it. **Backpropagation** applies these rules in the reverse order.
- A layer `input @ W + b` gives `input.T @ d` for its weights and `d.sum(axis=0)` for its biases, where `d` is the gradient of what the layer computed.
- The **numerical gradient** is too slow for training, and is the standard test for a backward pass written by hand.

Nudging needs two forward passes for each weight. Backpropagation costs about as much as one forward pass, however many weights there are. That is what makes it possible to train networks with billions of them.

Next: use these gradients. Forward, backward, update, a few hundred times, until the network computes XOR.
