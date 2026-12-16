---
title: The training loop
summary: Forward, loss, backward, update, repeated a few hundred times. A network that starts with random weights learns XOR.
minutes: 10
level: Intermediate
concepts: training loop, learning rate, gradient descent, initialization
---

You have every part. A forward pass computes the outputs. A loss says how wrong they are. A backward pass gives the slope of the loss for every weight. Training puts them in a loop: forward, loss, backward, and then every weight moves a small step against its slope, `w = w - lr * gradient`, the rule you know from gradient descent. Then the same again.

In this lesson you train the two-layer network on XOR, starting from random weights. After a few hundred steps it gets all four inputs right. You also see that this is not guaranteed: from some starting points, the same loop gets stuck.

The setup holds what the earlier lessons built. `forward` returns `z1` and `h` along with `out`, because the backward pass needs them. `backward` is the backward pass of the last lesson as one function. `init_weights(seed)` gives random weights for 5 hidden neurons, and the same seed always gives the same weights.

```python setup
import numpy as np

X = np.array([[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])
Y = np.array([[0.0], [1.0], [1.0], [0.0]])   # XOR
n = len(X)

def relu(z):
    return np.maximum(z, 0)

def init_weights(seed):
    """Random weights for 2 inputs, 5 hidden neurons and 1 output. Biases start at 0."""
    rng = np.random.default_rng(seed)
    W1 = rng.normal(size=(2, 5))
    b1 = np.zeros(5)
    W2 = rng.normal(size=(5, 1))
    b2 = np.zeros(1)
    return W1, b1, W2, b2

def forward(X, W1, b1, W2, b2):
    z1 = X @ W1 + b1
    h = relu(z1)
    out = h @ W2 + b2
    return z1, h, out

def backward(X, z1, h, d_out, W2):
    """From d_out, the slope of the loss at the output, to the slope for every weight."""
    dW2 = h.T @ d_out
    db2 = d_out.sum(axis=0)
    d_z1 = (d_out @ W2.T) * (z1 > 0)
    dW1 = X.T @ d_z1
    db1 = d_z1.sum(axis=0)
    return dW1, db1, dW2, db2
```

## step: first-loss

Start with random weights and see how wrong the network is before any training.

The first two lines make the weights and run the forward pass. Compute `loss_start`, the mean squared error between `out` and the targets `Y`: the average of the squared differences.

```python starter
W1, b1, W2, b2 = init_weights(1)
z1, h, out = forward(X, W1, b1, W2, b2)
loss_start = ...
print(out.ravel().round(3))
print("loss:", loss_start)
```

```python solution
W1, b1, W2, b2 = init_weights(1)
z1, h, out = forward(X, W1, b1, W2, b2)
loss_start = np.mean((out - Y) ** 2)
print(out.ravel().round(3))
print("loss:", loss_start)
```

```python check
_need("loss_start")
_p = init_weights(1)
_ref = np.mean((np.maximum(X @ _p[0] + _p[1], 0) @ _p[2] + _p[3] - Y) ** 2)
assert isinstance(loss_start, (float, np.floating)), "`loss_start` should be one number: `np.mean((out - Y) ** 2)`."
assert abs(loss_start - 4 * _ref) > 1e-9, "That is the sum of the squared differences. Take their average: `np.mean((out - Y) ** 2)`."
assert abs(loss_start - _ref) < 1e-9, "`loss_start` should be the mean squared error of the untrained network: `np.mean((out - Y) ** 2)`."
```

- hint: The differences are `out - Y`. Square them with `** 2` and average with `np.mean`.
- hint: `loss_start = np.mean((out - Y) ** 2)`

> success: The outputs should be 0, 1, 1, 0. They are 0, -0.616, -0.221 and -1.071, and the loss is 1.31.

## step: train-step

One training step has four parts, and the function below has a comment for each. The first three are written with what you know: the forward pass, the loss, and the backward pass, which starts from `d_out`.

The fourth is the update. Every weight moves against its slope, by the slope times a small number, the **learning rate** `lr`. The line for `W1` is there. Add the three others.

The lines after the function take one step from the start and measure the loss again.

```python starter
def train_step(W1, b1, W2, b2, lr):
    z1, h, out = forward(X, W1, b1, W2, b2)              # forward
    loss = np.mean((out - Y) ** 2)                       # loss
    d_out = 2 * (out - Y) / n                            # backward
    dW1, db1, dW2, db2 = backward(X, z1, h, d_out, W2)
    W1 = W1 - lr * dW1                                   # update
    b1 = ...
    W2 = ...
    b2 = ...
    return W1, b1, W2, b2, loss

W1, b1, W2, b2 = init_weights(1)
W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.1)
loss_after = np.mean((forward(X, W1, b1, W2, b2)[2] - Y) ** 2)
print("before:", loss)
print("after: ", loss_after)
```

```python solution
def train_step(W1, b1, W2, b2, lr):
    z1, h, out = forward(X, W1, b1, W2, b2)              # forward
    loss = np.mean((out - Y) ** 2)                       # loss
    d_out = 2 * (out - Y) / n                            # backward
    dW1, db1, dW2, db2 = backward(X, z1, h, d_out, W2)
    W1 = W1 - lr * dW1                                   # update
    b1 = b1 - lr * db1
    W2 = W2 - lr * dW2
    b2 = b2 - lr * db2
    return W1, b1, W2, b2, loss

W1, b1, W2, b2 = init_weights(1)
W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.1)
loss_after = np.mean((forward(X, W1, b1, W2, b2)[2] - Y) ** 2)
print("before:", loss)
print("after: ", loss_after)
```

```python check
_need("train_step", "loss_after")
assert callable(train_step), "`train_step` should be a function."
_old = init_weights(2)
_copy = [_w.copy() for _w in _old]
_got = train_step(*_old, lr=0.05)
assert isinstance(_got, tuple) and len(_got) == 5, "`train_step` should return five things: `return W1, b1, W2, b2, loss`."
assert all(np.array_equal(_w, _c) for _w, _c in zip(_old, _copy)), "`train_step` should not change the arrays it is given. Make new ones: `b1 = b1 - lr * db1`, not `b1 -= lr * db1`."
_z1 = X @ _old[0] + _old[1]
_h = np.maximum(_z1, 0)
_d = 2 * (_h @ _old[2] + _old[3] - Y) / n
_dz = (_d @ _old[2].T) * (_z1 > 0)
_grads = [X.T @ _dz, _dz.sum(axis=0), _h.T @ _d, _d.sum(axis=0)]
for _name, _new, _w, _g in zip(["W1", "b1", "W2", "b2"], _got, _old, _grads):
    assert isinstance(_new, np.ndarray) and _new.shape == _w.shape, f"The new `{_name}` should be an array of the same shape as the old one: `{_name} = {_name} - lr * d{_name}`."
    assert not np.allclose(_new, _w + 0.05 * _g), f"`{_name}` moves the wrong way. Subtract: `{_name} = {_name} - lr * d{_name}`."
    assert np.allclose(_new, _w - 0.05 * _g), f"The new `{_name}` should be the old one minus `lr` times its gradient: `{_name} = {_name} - lr * d{_name}`."
assert isinstance(loss_after, (float, np.floating)) and abs(loss_after - 0.3542009540621244) < 1e-6, "Keep the lines after the function as they are: one step from `init_weights(1)` with `lr=0.1`, then the loss again."
```

- hint: Each of the four gets the same line with its own gradient: `b1` with `db1`, `W2` with `dW2`, `b2` with `db2`.
- hint: `b1 = b1 - lr * db1`, `W2 = W2 - lr * dW2` and `b2 = b2 - lr * db2`

> success: One step, and the loss falls from 1.31 to 0.35. The slopes describe the loss only close to the current weights, which is why the step is kept small.

## step: loop

One step helped. Training is the same step, many times.

The loop below runs 500 steps. It keeps every loss in the list `losses`, and prints the loss every 50 steps: `step % 50` is the remainder when `step` is divided by 50, and it is 0 for the steps 0, 50, 100 and so on.

One line is missing: the call of `train_step`, with a learning rate of 0.1. It has to hand the new weights back to the names `W1`, `b1`, `W2` and `b2`, so that the next step starts from them.

```python starter
W1, b1, W2, b2 = init_weights(1)
losses = []

for step in range(500):
    W1, b1, W2, b2, loss = ...
    losses.append(loss)
    if step % 50 == 0:
        print(step, round(loss, 4))

print("last loss:", losses[-1])
```

```python solution
W1, b1, W2, b2 = init_weights(1)
losses = []

for step in range(500):
    W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.1)
    losses.append(loss)
    if step % 50 == 0:
        print(step, round(loss, 4))

print("last loss:", losses[-1])
```

```python check
_need("losses")
assert isinstance(losses, list) and len(losses) == 500, "`losses` should hold 500 numbers, one for each step. Keep `range(500)` and `losses.append(loss)`."
assert all(isinstance(_l, (float, np.floating)) for _l in losses), "Each entry of `losses` should be a number, the loss that `train_step` returns."
_p = init_weights(1)
_first = np.mean((np.maximum(X @ _p[0] + _p[1], 0) @ _p[2] + _p[3] - Y) ** 2)
assert abs(losses[0] - _first) < 1e-9, "The first loss should be the loss of the untrained network, about 1.31. Start from `init_weights(1)`."
assert losses[-1] < 1e-4, "After 500 steps the loss should be close to 0. Call `train_step(W1, b1, W2, b2, lr=0.1)` in every pass of the loop."
_now = np.maximum(X @ W1 + b1, 0) @ W2 + b2
assert np.allclose(_now, Y, atol=0.02), "With the trained weights the outputs should be close to 0, 1, 1, 0. Assign what `train_step` returns to `W1, b1, W2, b2, loss`."
```

- hint: `train_step` takes the four weights and `lr`, and returns the four new weights and the loss.
- hint: `W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.1)`

> success: 1.3129, then 0.0552 after 50 steps, 0.0104 after 100, and it keeps falling. Nobody told the network what XOR is: it followed the slopes.

## step: predictions

Look at what the trained network computes. Its outputs are numbers, and the targets are 0 or 1, so count an output above 0.5 as a 1.

`out > 0.5` is a table of `True` and `False`, and `.astype(int)` turns it into 1 and 0. Compute `pred`, and `correct`: the number of inputs for which `pred` is equal to `Y`.

```python starter
z1, h, out = forward(X, W1, b1, W2, b2)
print(out.ravel().round(3))
pred = ...
correct = ...
print(pred.ravel(), "right:", correct, "of", n)
```

```python solution
z1, h, out = forward(X, W1, b1, W2, b2)
print(out.ravel().round(3))
pred = (out > 0.5).astype(int)
correct = int((pred == Y).sum())
print(pred.ravel(), "right:", correct, "of", n)
```

```python check
_need("pred", "correct")
_now = np.maximum(X @ W1 + b1, 0) @ W2 + b2
assert isinstance(pred, np.ndarray) and pred.shape == (4, 1), "`pred` should have the shape of `out`, one prediction for each input: `(out > 0.5).astype(int)`."
assert np.array_equal(pred.astype(int), (_now > 0.5).astype(int)), "`pred` should be 1 where `out` is above 0.5 and 0 elsewhere: `(out > 0.5).astype(int)`."
assert isinstance(correct, (int, np.integer)) and not isinstance(correct, bool), "`correct` should be a whole number: `int((pred == Y).sum())`."
assert correct == int(((_now > 0.5) == (Y > 0.5)).sum()), "`correct` should count the inputs where `pred` is equal to `Y`: `int((pred == Y).sum())`."
```

- hint: `pred == Y` is `True` where the prediction is right, and `.sum()` counts the `True` entries.
- hint: `pred = (out > 0.5).astype(int)` and `correct = int((pred == Y).sum())`

> success: 4 of 4. In the second lesson you set weights by hand to get XOR. This time they started random and gradient descent found them.

## step: other-starts

Seed 1 was chosen because it works. Try others.

`train(seed)` is your loop as a function: it starts from `init_weights(seed)`, runs 500 steps, and returns the last loss. Call it for the seeds 0 to 9 and collect the ten results in the list `final`.

```python starter
def train(seed):
    W1, b1, W2, b2 = init_weights(seed)
    for step in range(500):
        W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.1)
    return float(loss)

final = [... for seed in range(10)]
for seed in range(10):
    print(seed, round(final[seed], 4))
```

```python solution
def train(seed):
    W1, b1, W2, b2 = init_weights(seed)
    for step in range(500):
        W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.1)
    return float(loss)

final = [train(seed) for seed in range(10)]
for seed in range(10):
    print(seed, round(final[seed], 4))
```

```python check
_need("train", "final")
assert callable(train), "`train` should be the function from the starter."
assert isinstance(final, list) and len(final) == 10, "`final` should be a list of ten losses, one for each seed: `[train(seed) for seed in range(10)]`."
assert all(isinstance(_v, (float, np.floating)) for _v in final), "Each entry of `final` should be a loss: `[train(seed) for seed in range(10)]`."
assert all(abs(final[_s] - train(_s)) < 1e-9 for _s in (0, 1, 8)), "`final[seed]` should be `train(seed)`, for each seed from 0 to 9: `[train(seed) for seed in range(10)]`."
```

- hint: The gap is one call of `train`, with the loop variable `seed` as its argument.
- hint: `final = [train(seed) for seed in range(10)]`

> success: Eight starts end near 0. Seeds 0 and 8 stop at 0.1667 and stay there: all but one of their hidden neurons give 0 for every input. Relu passes no gradient back for a neuron that gives 0, so such a neuron never changes again.

## recap

One training step, and the loop around it:

```python
def train_step(W1, b1, W2, b2, lr):
    z1, h, out = forward(X, W1, b1, W2, b2)              # forward
    loss = np.mean((out - Y) ** 2)                       # loss
    d_out = 2 * (out - Y) / n                            # backward
    dW1, db1, dW2, db2 = backward(X, z1, h, d_out, W2)
    return W1 - lr * dW1, b1 - lr * db1, W2 - lr * dW2, b2 - lr * db2, loss   # update

for step in range(500):
    W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.1)
```

- Each pass makes the loss a little smaller. The **learning rate** sets the size of the step.
- The network was never told a rule. It was given four examples and a way to measure its error.
- The **starting point** matters. A network this small can get stuck, and a different seed or more hidden neurons gets it out.

Real training runs this same loop. It differs in scale and in refinements: each step uses a small random sample of the data and not all of it, the update rule is a little smarter than plain gradient descent, and the starting weights are scaled with care. Large networks are much less likely to get stuck the way this one did.

Next: the same network with a softmax on top, sorting points into classes.
