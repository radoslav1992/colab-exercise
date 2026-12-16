---
title: Layers of neurons
summary: Many neurons at once are one matrix product. Stack two layers, follow the shapes, and compute XOR with weights set by hand.
minutes: 8
level: Intermediate
concepts: layer, weight matrix, ReLU, forward pass, shapes
---

One neuron could not compute XOR: "on when exactly one of two switches is on". Several neurons can, when they are arranged in **layers**. The neurons of a layer all read the same inputs, each with its own weights. The next layer reads what they output.

A layer is not written as a loop over neurons. The weights of all its neurons go into one matrix, and the whole layer is one matrix product. In this lesson you compute a layer of two neurons, put one more neuron on top, and check that the result is XOR. Then you wrap it all in one function, the **forward pass**, and use it on a larger network.

The weights below are set by hand so that XOR comes out. `W1` and `b1` belong to the first layer, `W2` and `b2` to the second.

```python setup
import numpy as np

# The two switches: all four positions.
X = np.array([[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])

# First layer: two neurons. Column 0 holds the weights of the first, column 1 those of the second.
W1 = np.array([
    [1.0, 1.0],
    [1.0, 1.0],
])
b1 = np.array([0.0, -1.0])   # one bias for each neuron

# Second layer: one neuron that reads the two outputs of the first layer.
W2 = np.array([
    [1.0],
    [-2.0],
])
b2 = np.array([0.0])
```

## step: hidden-sums

For one neuron with weights `w`, the sums for all inputs were `X @ w`. Put the weights of several neurons side by side, as the columns of a matrix, and `X @ W1` computes every sum of every neuron: a table with one row for each input and one column for each neuron.

Adding `b1` adds each neuron's bias to its own column.

Compute `z1`, the sums of the first layer.

```python starter
z1 = ...
print(z1.shape)
print(z1)
```

```python solution
z1 = X @ W1 + b1
print(z1.shape)
print(z1)
```

```python check
_need("z1")
assert isinstance(z1, np.ndarray), "`z1` should be a NumPy array: `X @ W1 + b1`."
assert z1.shape == (4, 2), "`z1` should have 4 rows (the inputs) and 2 columns (the neurons): `X @ W1 + b1`."
assert not (np.allclose(z1, X @ W1) and not np.allclose(b1, 0)), "The biases are missing. Add them: `X @ W1 + b1`."
assert np.allclose(z1, X @ W1 + b1), "`z1` should be `X @ W1 + b1`."
```

- hint: The same expression as for one neuron, with the matrix `W1` in place of the vector `w`.
- hint: `z1 = X @ W1 + b1`

> success: Four rows, two columns. The first neuron has weights 1 and 1 and no bias: its column counts how many switches are on. The second has a bias of -1: it is above 0 only when both are on.

## step: relu

Each neuron still needs its activation. Inside a network, the usual choice today is simpler than the sigmoid. It is called **ReLU**: a negative sum becomes 0, and a positive sum passes through unchanged.

$$\text{relu}(z) = \max(z, 0)$$

`np.maximum(z, 0)` does that for every entry of an array. Write `relu`, and compute `h`, the outputs of the first layer. A layer whose outputs are only used by the next layer is called a **hidden** layer, which is where the name `h` comes from.

```python starter
def relu(z):
    return ...

h = relu(z1)
print(h)
```

```python solution
def relu(z):
    return np.maximum(z, 0)

h = relu(z1)
print(h)
```

```python check
_need("relu", "h")
assert callable(relu), "`relu` should be a function: `def relu(z):`."
_in = np.array([-2.0, 0.0, 3.0])
_res = relu(_in)
assert isinstance(_res, np.ndarray) and _res.shape == (3,), "`relu` should return an array of the same shape as the one it is given: `return np.maximum(z, 0)`."
assert np.allclose(_res, [0.0, 0.0, 3.0]), "`relu` should turn -2, 0 and 3 into 0, 0 and 3: `return np.maximum(z, 0)`."
assert np.allclose(_in, [-2.0, 0.0, 3.0]), "`relu` should not change the array it is given. Return a new one: `np.maximum(z, 0)`."
assert isinstance(h, np.ndarray) and h.shape == (4, 2), "`h` should be `relu(z1)`: 4 rows and 2 columns."
assert np.allclose(h, np.maximum(X @ W1 + b1, 0)), "`h` should be `relu(z1)`."
```

- hint: `np.maximum(z, 0)` compares every entry with 0 and keeps the larger of the two.
- hint: `return np.maximum(z, 0)`

> success: One entry changed: the -1 in the first row became 0. Without an activation between them, two layers would be worth no more than one, because a weighted sum of weighted sums is again a weighted sum.

## step: output-layer

The second layer does to `h` what the first did to `X`: a matrix product and a bias. It has one neuron, so `W2` has one column, and it reads two values, so `W2` has two rows.

Compute `out`. This last neuron gets no activation: its output is the sum itself.

```python starter
out = ...
print(out.shape)
print(out)
```

```python solution
out = h @ W2 + b2
print(out.shape)
print(out)
```

```python check
_need("out")
assert isinstance(out, np.ndarray), "`out` should be a NumPy array: `h @ W2 + b2`."
assert out.shape == (4, 1), "`out` should have 4 rows and 1 column, one output for each input: `h @ W2 + b2`."
assert np.allclose(out, np.maximum(X @ W1 + b1, 0) @ W2 + b2), "`out` should be the second layer applied to `h`: `h @ W2 + b2`."
```

- hint: The input of this layer is `h`, its weights are `W2`, its bias is `b2`.
- hint: `out = h @ W2 + b2`

> success: 0, 1, 1, 0: that is XOR. The output neuron takes the count of switches that are on and subtracts the "both are on" neuron twice. Two layers did what one neuron could not.

## step: forward

Computing the output of a network from its input is called the **forward pass**. Write it as a function, so that it works for any input and any weights.

```python starter
def forward(X, W1, b1, W2, b2):
    z1 = ...
    h = ...
    return ...

print(forward(X, W1, b1, W2, b2))
```

```python solution
def forward(X, W1, b1, W2, b2):
    z1 = X @ W1 + b1
    h = relu(z1)
    return h @ W2 + b2

print(forward(X, W1, b1, W2, b2))
```

```python check
_need("forward")
assert callable(forward), "`forward` should be a function: `def forward(X, W1, b1, W2, b2):`."
_res = forward(X, W1, b1, W2, b2)
assert _res is not None, "`forward` returns nothing yet. End it with `return h @ W2 + b2`."
assert isinstance(_res, np.ndarray) and _res.shape == (4, 1), "`forward` should return the output of the second layer: 4 rows and 1 column here."
assert np.allclose(_res, np.maximum(X @ W1 + b1, 0) @ W2 + b2), "`forward` should compute `z1 = X @ W1 + b1`, then `h = relu(z1)`, and return `h @ W2 + b2`."
_r = np.random.default_rng(5)
_X, _A, _a, _B, _c = _r.normal(size=(3, 2)), _r.normal(size=(2, 4)), _r.normal(size=4), _r.normal(size=(4, 2)), _r.normal(size=2)
_other = forward(_X, _A, _a, _B, _c)
assert isinstance(_other, np.ndarray) and _other.shape == (3, 2), "`forward` should work for any input and weights. For 3 inputs and a second layer of 2 neurons, it should return 3 rows and 2 columns."
assert np.allclose(_other, np.maximum(_X @ _A + _a, 0) @ _B + _c), "`forward` should use only its arguments, and apply `relu` to the first layer but not to the second."
```

- hint: The three lines are the three steps you have done: the sums, the activation, the second layer.
- hint: `z1 = X @ W1 + b1`, then `h = relu(z1)`, then `return h @ W2 + b2`

## step: shapes

The same function runs a network of any size. Only the shapes of the weights change, and they follow one rule: a layer that reads `a` values and has `k` neurons has a weight matrix of shape `(a, k)` and `k` biases.

Replace the hand-set weights with random ones, for a network with 2 inputs, 5 hidden neurons and 1 output. `rng.normal(size=(3, 2))` would give a table of 3 rows and 2 columns of random numbers around 0, and `np.zeros(3)` gives three zeros. Fill in the four sizes.

```python starter
rng = np.random.default_rng(0)
W1 = rng.normal(size=...)   # 2 inputs, 5 hidden neurons
b1 = np.zeros(...)
W2 = rng.normal(size=...)   # 5 hidden neurons, 1 output
b2 = np.zeros(...)

z1 = X @ W1 + b1
h = relu(z1)
out_random = h @ W2 + b2
for name, array in [("X", X), ("W1", W1), ("h", h), ("W2", W2), ("out", out_random)]:
    print(name, array.shape)
print(out_random.round(2))
```

```python solution
rng = np.random.default_rng(0)
W1 = rng.normal(size=(2, 5))   # 2 inputs, 5 hidden neurons
b1 = np.zeros(5)
W2 = rng.normal(size=(5, 1))   # 5 hidden neurons, 1 output
b2 = np.zeros(1)

z1 = X @ W1 + b1
h = relu(z1)
out_random = h @ W2 + b2
for name, array in [("X", X), ("W1", W1), ("h", h), ("W2", W2), ("out", out_random)]:
    print(name, array.shape)
print(out_random.round(2))
```

```python check
_need("out_random")
assert isinstance(W1, np.ndarray) and W1.shape == (2, 5), "`W1` should have shape `(2, 5)`: 2 rows for the 2 inputs, 5 columns for the 5 hidden neurons. Write `size=(2, 5)`."
assert isinstance(b1, np.ndarray) and b1.shape == (5,), "`b1` should hold one bias for each of the 5 hidden neurons: `np.zeros(5)`."
assert isinstance(W2, np.ndarray) and W2.shape == (5, 1), "`W2` should have shape `(5, 1)`: it reads 5 hidden values and has 1 neuron. Write `size=(5, 1)`."
assert isinstance(b2, np.ndarray) and b2.shape == (1,), "`b2` should hold the one bias of the output neuron: `np.zeros(1)`."
assert isinstance(out_random, np.ndarray) and out_random.shape == (4, 1), "`out_random` should have 4 rows and 1 column. Keep the three lines of the forward pass as they are."
assert np.allclose(out_random, np.maximum(X @ W1 + b1, 0) @ W2 + b2), "`out_random` should be the forward pass with the new weights. Keep the three lines of the forward pass as they are."
```

- hint: The rule is `(values read, neurons)`. The first layer reads 2 values and has 5 neurons.
- hint: `size=(2, 5)`, `np.zeros(5)`, `size=(5, 1)` and `np.zeros(1)`

> success: The shapes chain: (4, 2) times (2, 5) gives (4, 5), and (4, 5) times (5, 1) gives (4, 1). The outputs, 0, -2.37, -1.59 and -3.95, are nothing like XOR: random weights compute a random function.

## recap

The forward pass of a two-layer network:

```python
def forward(X, W1, b1, W2, b2):
    z1 = X @ W1 + b1      # every sum of every hidden neuron
    h = relu(z1)          # the activation
    return h @ W2 + b2    # the second layer reads the first
```

- A **layer** is a matrix of weights, one column for each neuron, and one bias for each neuron.
- **ReLU** sets negative sums to 0. The activation between the layers is what makes two layers more than one.
- Shapes: `n` inputs of 2 values each, through a layer of shape `(2, 5)`, give `n` rows of 5 values. Through a layer of shape `(5, 1)`, they give `n` rows of 1.

The networks behind language models are built the same way, with more layers, and thousands of neurons in each. Their weights are not set by hand as the XOR weights were here. They start random and are improved step by step.

Next: improving needs a measure. One number that says how wrong the network is.
