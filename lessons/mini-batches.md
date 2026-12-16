---
title: Small batches, noisy steps
summary: Take each step on a small random batch of the data: stochastic gradient descent, with epochs, shuffling and a noisy loss curve.
minutes: 10
level: Intermediate
concepts: mini-batch, stochastic gradient descent, epoch, shuffling
---

The gradient of the last lesson was a mean over every delivery. With six deliveries that costs nothing. A language model is trained on billions of examples, and one mean over all of them, for one small step, would take far too long.

The way out: the mean over a small random sample is a rough estimate of the mean over everything. A gradient computed on such a sample, a **mini-batch**, points nearly the right way and costs almost nothing. So every step uses a different small batch. This is **stochastic gradient descent**, or SGD ("stochastic" means random), and it is how neural networks are trained.

The courier now has 200 deliveries on record. That is still small, but it is enough to see how it works. The setup makes them up with a seeded random generator, `rng`, so that you get the same data every time. `loss(w, b)` is the mean squared error over all 200. `grad(w, b, xb, yb)` is the gradient of the last lesson, where you checked it by nudging. It takes its data as arguments, so it works on a batch or on everything. `w_best`, `b_best` is the best line, to compare with.

```python setup
import numpy as np

rng = np.random.default_rng(0)

# 200 deliveries: distance in km, time in minutes
x = np.round(rng.uniform(0.5, 4.0, size=200), 1)
y = np.round(4.0 * x + 6.0 + rng.normal(0.0, 1.5, size=200), 1)

def loss(w, b):
    return float(np.mean((w * x + b - y) ** 2))

def grad(w, b, xb, yb):
    # The two slopes of the last lesson, on the data that is passed in
    err = w * xb + b - yb
    return np.array([np.mean(2 * err * xb), np.mean(2 * err)])

# The best line, computed directly. Used only to compare with.
w_best, b_best = np.polyfit(x, y, 1)
```

## step: batch

First, pick a batch. `rng.choice(n, size=k, replace=False)` draws `k` different numbers from 0 to `n - 1`. Used as positions, they select the deliveries: indexing an array with an array of positions gives the entries at those positions, so `np.array([10, 20, 30])[np.array([2, 0])]` is `[30, 10]`.

The eight positions are drawn for you. Take the distances and the times at those positions. The last two lines then print the gradient at (0, 0) twice: on your batch, and on all the data.

```python starter
idx = rng.choice(len(x), size=8, replace=False)
xb = ...
yb = ...
print(xb)
print(yb)
print("batch of 8:", grad(0.0, 0.0, xb, yb))
print("all 200:   ", grad(0.0, 0.0, x, y))
```

```python solution
idx = rng.choice(len(x), size=8, replace=False)
xb = x[idx]
yb = y[idx]
print(xb)
print(yb)
print("batch of 8:", grad(0.0, 0.0, xb, yb))
print("all 200:   ", grad(0.0, 0.0, x, y))
```

```python check
_need("idx", "xb", "yb")
assert isinstance(xb, np.ndarray) and isinstance(yb, np.ndarray), "`xb` and `yb` should be NumPy arrays: `x[idx]` and `y[idx]`."
assert xb.shape == np.shape(idx) and yb.shape == np.shape(idx), "`xb` and `yb` should have one entry for each position in `idx`: `x[idx]` and `y[idx]`."
assert np.array_equal(xb, x[idx]), "`xb` should be the distances at the positions in `idx`: `x[idx]`."
assert np.array_equal(yb, y[idx]), "`yb` should be the times at the same positions, so that each distance keeps its own time: `y[idx]`."
```

- hint: Put the array of positions in the square brackets, where a single position would go.
- hint: `xb = x[idx]` and `yb = y[idx]`

> success: Eight deliveries out of 200, and the same positions in both arrays, so every distance keeps its own time. The two gradients are not the same numbers, but they point the same way: both slopes are negative, and the one along `w` is the larger. A batch gives a rough estimate of what all the data says, for a twenty-fifth of the work.

## step: shuffle

Drawing a fresh random batch for every step would use some deliveries often and others never. The usual way is fairer: put all the positions in a random order, cut that order into batches, and use every batch once. One such pass through all the data is called an **epoch**.

`rng.permutation(n)` gives the numbers from 0 to `n - 1` in a random order. Make `order` with exactly that one call, for the 200 positions. Then cut it into `batches` of 20: a slice `order[start:start + batch_size]` is one batch.

```python starter
batch_size = 20
order = ...
batches = [... for start in range(0, len(x), batch_size)]
print(len(batches), "batches")
print(batches[0])
```

```python solution
batch_size = 20
order = rng.permutation(len(x))
batches = [order[start:start + batch_size] for start in range(0, len(x), batch_size)]
print(len(batches), "batches")
print(batches[0])
```

```python check
_need("order", "batches")
assert isinstance(order, np.ndarray) and order.shape == (len(x),), "`order` should be an array of 200 positions: `rng.permutation(len(x))`."
assert sorted(order.tolist()) == list(range(len(x))), "`order` should have every position from 0 to 199 exactly once: `rng.permutation(len(x))`."
assert order.tolist() != list(range(len(x))), "`order` should be shuffled. Use `rng.permutation(len(x))`, not `np.arange`."
assert isinstance(batches, list) and len(batches) == 10, "`batches` should be a list of 10 batches. Keep `batch_size = 20` and the `for` part of the line."
assert all(isinstance(bt, (np.ndarray, list)) and len(bt) == 20 for bt in batches), "Every batch should hold 20 positions: `order[start:start + batch_size]`."
assert np.array_equal(np.concatenate(batches), order), "The batches, one after the other, should be `order`: use the slice `order[start:start + batch_size]`."
```

- hint: `order = rng.permutation(len(x))`
- hint: The entry of the list is the slice `order[start:start + batch_size]`.

> success: Ten batches of 20. Every delivery is in exactly one of them, so an epoch uses all the data once.

## step: epoch

Now one epoch of training. For every batch: compute the gradient on the deliveries of that batch only, then step both parameters against it.

Complete `run_epoch`. The shuffling and the slicing are there. It returns the parameters after the last batch.

```python starter
def run_epoch(w, b, lr, batch_size=20):
    order = rng.permutation(len(x))
    for start in range(0, len(x), batch_size):
        idx = order[start:start + batch_size]
        dw, db = ...
        w = ...
        b = ...
    return w, b

w1, b1 = run_epoch(0.0, 0.0, 0.05)
print(w1, b1)
print(loss(0.0, 0.0), "->", loss(w1, b1))
```

```python solution
def run_epoch(w, b, lr, batch_size=20):
    order = rng.permutation(len(x))
    for start in range(0, len(x), batch_size):
        idx = order[start:start + batch_size]
        dw, db = grad(w, b, x[idx], y[idx])
        w = w - lr * dw
        b = b - lr * db
    return w, b

w1, b1 = run_epoch(0.0, 0.0, 0.05)
print(w1, b1)
print(loss(0.0, 0.0), "->", loss(w1, b1))
```

```python check
_need("run_epoch")
assert callable(run_epoch), "`run_epoch` should be a function: `def run_epoch(w, b, lr, batch_size=20):`."
_out = run_epoch(0.0, 0.0, 1e-6)
assert isinstance(_out, (tuple, list, np.ndarray)) and len(_out) == 2, "`run_epoch` should return the two parameters: keep `return w, b`."
assert all(isinstance(v, (int, float, np.number)) for v in _out), "`w` and `b` should stay numbers: `w = w - lr * dw` and `b = b - lr * db`."
_want = 1e-6 * 10 * np.array([np.mean(2 * y * x), np.mean(2 * y)])
assert _out[0] > 0 and _out[1] > 0, "From (0, 0) both parameters should grow. Step against the gradient: `w = w - lr * dw` and `b = b - lr * db`."
assert np.allclose(_out, _want, rtol=1e-3), "One epoch should take one step for each of the 10 batches, on that batch only: `dw, db = grad(w, b, x[idx], y[idx])`, then `w = w - lr * dw` and `b = b - lr * db`."
_out = run_epoch(0.0, 0.0, 1e-6, batch_size=50)
assert np.allclose(_out, _want * 0.4, rtol=1e-3), "`run_epoch` should use its `batch_size`: with 50 there are 4 batches and 4 steps. Keep the loop as it was given."
_a, _b = run_epoch(0.0, 0.0, 0.05), run_epoch(0.0, 0.0, 0.05)
assert abs(_a[0] - _b[0]) > 1e-12, "Two epochs with different shuffles should not end in exactly the same place. Use only the batch for each step: `grad(w, b, x[idx], y[idx])`."
assert loss(_a[0], _a[1]) < 0.2 * loss(0.0, 0.0), "One epoch from (0, 0) with `lr = 0.05` should bring the loss down a long way. Update both `w` and `b` inside the loop."
```

- hint: The batch is `x[idx]` and `y[idx]`. Pass those to `grad`, together with the current `w` and `b`.
- hint: `dw, db = grad(w, b, x[idx], y[idx])`, then `w = w - lr * dw` and `b = b - lr * db`

> success: Ten small steps, and the loss fell from 257 to about 5. The data was read only once. Run it again: the result changes a little with every shuffle.

## step: train

Train for 30 epochs from (0, 0), with a learning rate of 0.05. After every epoch, add the loss on all the data to `history`.

The first line starts a new generator with the seed 1. With it, this step gives the same numbers every time you run it.

```python starter
rng = np.random.default_rng(1)
w, b = 0.0, 0.0
history = [loss(w, b)]
for epoch in range(30):
    w, b = ...
    history.append(...)

print([round(v, 2) for v in history])
print("fitted:", w, b)
print("best:  ", w_best, b_best)
```

```python solution
rng = np.random.default_rng(1)
w, b = 0.0, 0.0
history = [loss(w, b)]
for epoch in range(30):
    w, b = run_epoch(w, b, 0.05)
    history.append(loss(w, b))

print([round(v, 2) for v in history])
print("fitted:", w, b)
print("best:  ", w_best, b_best)
```

```python check
_need("history", "w", "b")
assert isinstance(w, (int, float, np.number)) and isinstance(b, (int, float, np.number)), "`w` and `b` should be numbers. Inside the loop: `w, b = run_epoch(w, b, 0.05)`."
assert isinstance(history, list) and len(history) == 31, "`history` should have 31 entries: the loss at the start, and one after each of the 30 epochs. Inside the loop: `history.append(loss(w, b))`."
assert all(isinstance(v, (int, float, np.number)) for v in history), "Every entry of `history` should be a number: `history.append(loss(w, b))`."
assert abs(history[-1] - loss(w, b)) < 1e-9, "The last entry of `history` should be the loss of the final `w` and `b`. Append `loss(w, b)` after each epoch."
assert history[-1] < loss(w_best, b_best) + 1.0, "After 30 epochs the loss should be close to that of the best line. Continue from the current values in every epoch: `w, b = run_epoch(w, b, 0.05)`."
assert abs(w - w_best) < 0.6 and abs(b - b_best) < 0.6, "After 30 epochs `w` and `b` should be close to the best line. Inside the loop: `w, b = run_epoch(w, b, 0.05)`."
```

- hint: `run_epoch` takes the current `w` and `b` and returns the new ones.
- hint: `w, b = run_epoch(w, b, 0.05)` and `history.append(loss(w, b))`

> success: The loss drops fast and then wobbles: several epochs end a little higher than the one before. That is the noise of the batches. The line ends close to the best one, but not on it, and with a fixed learning rate it keeps jittering around the bottom.

## step: full-batch

Was the noise worth it? Compare with gradient descent as in the last lesson, where every step uses all 200 deliveries. That is `run_epoch` with one batch as large as the data, so that an epoch is a single step.

Train again from (0, 0) for the same 30 epochs with the same learning rate, 0.05, and with `batch_size=len(x)`.

```python starter
w_full, b_full = 0.0, 0.0
for epoch in range(30):
    w_full, b_full = ...

print("mini-batches:", loss(w, b))
print("full batch:  ", loss(w_full, b_full))
print("best line:   ", loss(w_best, b_best))
```

```python solution
w_full, b_full = 0.0, 0.0
for epoch in range(30):
    w_full, b_full = run_epoch(w_full, b_full, 0.05, batch_size=len(x))

print("mini-batches:", loss(w, b))
print("full batch:  ", loss(w_full, b_full))
print("best line:   ", loss(w_best, b_best))
```

```python check
_need("w_full", "b_full")
assert isinstance(w_full, (int, float, np.number)) and isinstance(b_full, (int, float, np.number)), "`w_full` and `b_full` should be numbers. Inside the loop: `run_epoch(w_full, b_full, 0.05, batch_size=len(x))`."
_w, _b = 0.0, 0.0
for _ in range(30):
    _e = _w * x + _b - y
    _w, _b = _w - 0.05 * np.mean(2 * _e * x), _b - 0.05 * np.mean(2 * _e)
assert abs(w_full - _w) < 1e-6 and abs(b_full - _b) < 1e-6, "`w_full` and `b_full` should be the result of 30 steps on all the data: `w_full, b_full = run_epoch(w_full, b_full, 0.05, batch_size=len(x))`."
```

- hint: Call `run_epoch` with the current `w_full` and `b_full`, the learning rate 0.05, and `batch_size=len(x)`.
- hint: `w_full, b_full = run_epoch(w_full, b_full, 0.05, batch_size=len(x))`

> success: Both runs read the data 30 times, so they cost about the same. But the mini-batch run took 300 steps and the full-batch run only 30, and it shows: a loss of 2.47 against 3.54, where the best line has 2.34. Many rough steps beat a few exact ones.

## recap

**Stochastic gradient descent** is gradient descent with a cheaper gradient:

- a **mini-batch** is a small random part of the data, and the gradient on it is a noisy estimate of the full gradient;
- an **epoch** is one pass through all the data: shuffle the positions, cut them into batches, take one step for each batch;
- the loss curve is noisy, but it goes down, and for the same amount of computing you get many more steps.

Real training differs in size, not in kind. Batches hold from a few dozen to many thousands of examples, and a graphics card works on a whole batch at once. A large language model has so much text that it sees most of it only once. And the learning rate is usually lowered towards the end, which calms the jitter you saw.

Next: a way to get through long, flat valleys faster.
