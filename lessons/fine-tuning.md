---
title: Fine-tuning
summary: Continue training a pre-trained model on ten new examples. A good start beats training from scratch, until you overdo it.
minutes: 12
level: Intermediate
concepts: fine-tuning, pre-trained weights, overfitting, learning rate, catastrophic forgetting, early stopping
---

A frozen model cannot adapt. The other way to use a pre-trained model is to let its weights move: take them as the starting point and continue the training on the data of the new task. That is **fine-tuning**.

It is the training loop you know, with two differences. The weights do not start at random values or at zero. They start where pre-training left them. And there is little data, so the training must be gentle, or it destroys what it started from.

In this lesson a linear model with 20 weights stands in for the network. That keeps every number exact and every run short. The setup has two tasks:

- The **old task** has plenty of data. `W0` are the weights after pre-training on 2000 examples. For a linear model the best weights can be computed directly, and `pretrain()` does that.
- The **new task** is related: its true weights are the old ones plus a small change. It has 10 examples, `X_new` and `y_new`, and their answers are noisy. The examples resemble each other, as the examples of a special field do: each is a common centre plus small differences.

Both tasks have a test set of 500 examples that are never used for training.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

d = 20   # the model has 20 weights: its prediction for the inputs X is X @ W
rng = np.random.default_rng(17)

# The old task: plenty of data from everywhere in the input space.
w_old = rng.normal(size=d)   # the true weights of the old task
X_big = rng.normal(size=(2000, d))
y_big = X_big @ w_old + 0.1 * rng.normal(size=2000)
X_old_test = rng.normal(size=(500, d))
y_old_test = X_old_test @ w_old + 0.1 * rng.normal(size=500)

def pretrain():
    """The best weights for the 2000 examples of the old task, computed directly."""
    return np.linalg.lstsq(X_big, y_big, rcond=None)[0]

W0 = pretrain()

# The new task: the true weights are close to the old ones, but not equal.
w_new = w_old + 0.3 * rng.normal(size=d)
centre = rng.normal(size=d)   # its inputs come from one corner of the input space
X_new = centre + 0.3 * rng.normal(size=(10, d))
y_new = X_new @ w_new + 0.5 * rng.normal(size=10)
X_new_test = centre + 0.3 * rng.normal(size=(500, d))
y_new_test = X_new_test @ w_new + 0.5 * rng.normal(size=500)
```

## step: no-training

Before any training: how good is the pre-trained model at its own task, and at the new one?

Complete `mse(W, X, y)`, the mean squared error of the weights `W` on the inputs `X` with the answers `y`. The prediction is `X @ W`. Then compute `new_before`, the error of `W0` on the test set of the new task.

```python starter
def mse(W, X, y):
    return ...

old_before = mse(W0, X_old_test, y_old_test)
new_before = ...
print("old task:", round(old_before, 3))
print("new task:", round(new_before, 3))
print("new task, all weights 0:", round(mse(np.zeros(d), X_new_test, y_new_test), 3))
```

```python solution
def mse(W, X, y):
    return float(np.mean((X @ W - y) ** 2))

old_before = mse(W0, X_old_test, y_old_test)
new_before = mse(W0, X_new_test, y_new_test)
print("old task:", round(old_before, 3))
print("new task:", round(new_before, 3))
print("new task, all weights 0:", round(mse(np.zeros(d), X_new_test, y_new_test), 3))
```

```python check
_need("mse", "old_before", "new_before")
assert callable(mse), "`mse` should be a function: `def mse(W, X, y):`."
_A = np.array([[1.0, 2.0], [3.0, 1.0], [0.0, 1.0]])
_v = np.array([1.0, -1.0])
_t = np.array([0.0, 0.0, 1.0])
_got = mse(_v, _A, _t)
assert _got is not None and _got is not Ellipsis, "`mse` returns nothing yet: `return float(np.mean((X @ W - y) ** 2))`."
assert isinstance(_got, (float, np.floating)), "`mse` should return one number: `return float(np.mean((X @ W - y) ** 2))`."
assert abs(_got - 9.0) > 1e-9, "That is the sum of the squared errors. Take their mean: `np.mean((X @ W - y) ** 2)`."
assert abs(_got + 1 / 3) > 1e-9 and abs(_got - 5 / 3) > 1e-9, "The errors should be squared before they are averaged: `np.mean((X @ W - y) ** 2)`."
assert abs(_got - 3.0) < 1e-9, "`mse` should be the mean of the squared differences between `X @ W` and `y`: `return float(np.mean((X @ W - y) ** 2))`."
_W0 = pretrain()
assert isinstance(new_before, (float, np.floating)), "`new_before` should be a number: `mse(W0, X_new_test, y_new_test)`."
assert abs(new_before - np.mean((X_old_test @ _W0 - y_old_test) ** 2)) > 1e-9, "That is the error on the old task. Use the test set of the new task: `mse(W0, X_new_test, y_new_test)`."
assert abs(new_before - np.mean((X_new_test @ _W0 - y_new_test) ** 2)) < 1e-9, "`new_before` should be the error of the pre-trained weights on the test set of the new task: `mse(W0, X_new_test, y_new_test)`."
assert abs(old_before - np.mean((X_old_test @ _W0 - y_old_test) ** 2)) < 1e-9, "`old_before` should stay as in the starter: `mse(W0, X_old_test, y_old_test)`."
```

- hint: The differences are `X @ W - y`. Square them with `** 2` and average with `np.mean`.
- hint: `return float(np.mean((X @ W - y) ** 2))` and `new_before = mse(W0, X_new_test, y_new_test)`

> success: 0.011 on its own task, 1.285 on the new one: more than a hundred times worse. But a model that knows nothing, with all weights 0, has an error of 13.718 there. Because the tasks are related, the pre-trained model is most of the way before it has seen a single new example.

## step: from-scratch

First, leave the pre-trained weights aside and train a new model on the ten examples alone.

Complete `train(W, X, y, lr, steps)`: plain gradient descent on the mean squared error. The gradient for the weights is `2 * X.T @ (X @ W - y) / len(y)`, and each step moves the weights against it. Write the update as `W = W - lr * grad`, which makes a new array. With `W -= ...` the function would change the array it was given, and later that array will be `W0`.

The starter then trains from zeros.

```python starter
def train(W, X, y, lr, steps):
    for step in range(steps):
        grad = ...
        W = ...
    return W

W_scratch = train(np.zeros(d), X_new, y_new, lr=0.02, steps=2000)
print("training error:", round(mse(W_scratch, X_new, y_new), 4))
print("test error:    ", round(mse(W_scratch, X_new_test, y_new_test), 3))
```

```python solution
def train(W, X, y, lr, steps):
    for step in range(steps):
        grad = 2 * X.T @ (X @ W - y) / len(y)
        W = W - lr * grad
    return W

W_scratch = train(np.zeros(d), X_new, y_new, lr=0.02, steps=2000)
print("training error:", round(mse(W_scratch, X_new, y_new), 4))
print("test error:    ", round(mse(W_scratch, X_new_test, y_new_test), 3))
```

```python check
_need("train", "W_scratch")
assert callable(train), "`train` should be a function: `def train(W, X, y, lr, steps):`."

def _train(W, X, y, lr, steps):
    for _ in range(steps):
        W = W - lr * 2 * X.T @ (X @ W - y) / len(y)
    return W

_A = np.array([[1.0, 2.0], [3.0, 1.0], [0.0, 1.0]])
_t = np.array([1.0, 0.0, 2.0])
_start = np.array([0.5, -0.5])
_keep = _start.copy()
_got = train(_start, _A, _t, 0.1, 1)
assert isinstance(_got, np.ndarray) and _got.shape == (2,), "`train` should return the weights, an array with the shape of `W`: `grad = 2 * X.T @ (X @ W - y) / len(y)`, then `W = W - lr * grad`."
assert np.array_equal(_start, _keep), "`train` should not change the array it is given. Make a new one: `W = W - lr * grad`, not `W -= lr * grad`."
_one = _train(_keep, _A, _t, 0.1, 1)
assert not np.allclose(_got, 2 * _keep - _one), "The weights move the wrong way. Step against the gradient: `W = W - lr * grad`."
assert not np.allclose(_got, _train(_keep, _A, _t, 0.1 * len(_t), 1)), "The gradient should be an average over the examples. Divide by their number: `grad = 2 * X.T @ (X @ W - y) / len(y)`."
assert np.allclose(_got, _one), "One step should be `grad = 2 * X.T @ (X @ W - y) / len(y)`, then `W = W - lr * grad`."
assert np.allclose(train(_keep, _A, _t, 0.05, 7), _train(_keep, _A, _t, 0.05, 7)), "`train` should take `steps` steps, each from the weights of the step before. Keep the loop and the `return W` as they were given."
assert isinstance(W_scratch, np.ndarray) and W_scratch.shape == (d,) and np.allclose(W_scratch, _train(np.zeros(d), X_new, y_new, 0.02, 2000)), "`W_scratch` should be trained from zeros on the ten new examples, as in the starter: `train(np.zeros(d), X_new, y_new, lr=0.02, steps=2000)`."
```

- hint: The gradient is given in the text. `X` and `y` are the arguments of the function.
- hint: `grad = 2 * X.T @ (X @ W - y) / len(y)` and `W = W - lr * grad`

> success: Training error 0.0, test error 1.918. The model has 20 weights and saw 10 examples, and there are endlessly many ways to fit ten points with twenty weights. Gradient descent found one of them, and it fits the ten examples, noise included. It is worse than the pre-trained model, which never saw the new task at all.

## step: fine-tune

Now the same ten examples and the same function, with a different start: `W0`.

The start is already close to good, so the training is gentle: a learning rate of 0.005, a quarter of the one above, and 20 steps where the run from scratch took 2000.

Compute `W_ft`, the fine-tuned weights, and `new_ft`, their error on the test set of the new task.

```python starter
W_ft = ...
new_ft = ...
print("pre-trained, no training:", round(new_before, 3))
print("trained from scratch:    ", round(mse(W_scratch, X_new_test, y_new_test), 3))
print("fine-tuned:              ", round(new_ft, 3))
```

```python solution
W_ft = train(W0, X_new, y_new, lr=0.005, steps=20)
new_ft = mse(W_ft, X_new_test, y_new_test)
print("pre-trained, no training:", round(new_before, 3))
print("trained from scratch:    ", round(mse(W_scratch, X_new_test, y_new_test), 3))
print("fine-tuned:              ", round(new_ft, 3))
```

```python check
_need("W_ft", "new_ft")

def _train(W, X, y, lr, steps):
    for _ in range(steps):
        W = W - lr * 2 * X.T @ (X @ W - y) / len(y)
    return W

_W0 = pretrain()
assert np.allclose(W0, _W0), "`W0` has changed. Reload the page to run the setup again, and keep `W = W - lr * grad` in `train`."
_ft = _train(_W0, X_new, y_new, 0.005, 20)
assert isinstance(W_ft, np.ndarray) and W_ft.shape == (d,), "`W_ft` should be an array of 20 weights: `train(W0, X_new, y_new, lr=0.005, steps=20)`."
assert not np.allclose(W_ft, _train(np.zeros(d), X_new, y_new, 0.005, 20)), "That run starts from zeros. Fine-tuning starts from the pre-trained weights: `train(W0, X_new, y_new, lr=0.005, steps=20)`."
assert not np.allclose(W_ft, _W0), "`W_ft` is equal to `W0`: nothing was trained. Use `train(W0, X_new, y_new, lr=0.005, steps=20)`."
assert np.allclose(W_ft, _ft), "`W_ft` should be 20 steps from `W0` on the ten new examples with a learning rate of 0.005: `train(W0, X_new, y_new, lr=0.005, steps=20)`."
assert isinstance(new_ft, (float, np.floating)) and abs(new_ft - np.mean((X_new_test @ _ft - y_new_test) ** 2)) < 1e-9, "`new_ft` should be the error of the fine-tuned weights on the test set of the new task: `mse(W_ft, X_new_test, y_new_test)`."
```

- hint: `train` takes the starting weights first. Here they are `W0`.
- hint: `W_ft = train(W0, X_new, y_new, lr=0.005, steps=20)` and `new_ft = mse(W_ft, X_new_test, y_new_test)`

> success: 1.285 without training, 1.918 from scratch, 0.356 fine-tuned. The examples and the training loop were the same in both runs. Ten examples are far too few to find 20 weights, but they are enough to correct 20 weights that are nearly right.

## step: forgetting

Fine-tuning moved the weights away from `W0`. Look at what that did to the old task.

Compute `old_ft`, the error of `W_ft` on the test set of the old task. Then fine-tune again, hard: from `W0`, with a learning rate of 0.02 and 5000 steps, as `W_hard`. Compute its error on the old task as `old_hard`.

The last column of the table is the distance the weights moved from `W0`: the length of the difference.

```python starter
old_ft = ...
W_hard = ...
old_hard = ...
new_hard = mse(W_hard, X_new_test, y_new_test)
print("          old task  new task  moved")
print(f"before    {old_before:8.3f}  {new_before:8.3f}  {0.0:5.2f}")
print(f"gentle    {old_ft:8.3f}  {new_ft:8.3f}  {np.linalg.norm(W_ft - W0):5.2f}")
print(f"hard      {old_hard:8.3f}  {new_hard:8.3f}  {np.linalg.norm(W_hard - W0):5.2f}")
print("training error after the hard run:", round(mse(W_hard, X_new, y_new), 4))
```

```python solution
old_ft = mse(W_ft, X_old_test, y_old_test)
W_hard = train(W0, X_new, y_new, lr=0.02, steps=5000)
old_hard = mse(W_hard, X_old_test, y_old_test)
new_hard = mse(W_hard, X_new_test, y_new_test)
print("          old task  new task  moved")
print(f"before    {old_before:8.3f}  {new_before:8.3f}  {0.0:5.2f}")
print(f"gentle    {old_ft:8.3f}  {new_ft:8.3f}  {np.linalg.norm(W_ft - W0):5.2f}")
print(f"hard      {old_hard:8.3f}  {new_hard:8.3f}  {np.linalg.norm(W_hard - W0):5.2f}")
print("training error after the hard run:", round(mse(W_hard, X_new, y_new), 4))
```

```python check
_need("old_ft", "W_hard", "old_hard")

def _train(W, X, y, lr, steps):
    for _ in range(steps):
        W = W - lr * 2 * X.T @ (X @ W - y) / len(y)
    return W

_W0 = pretrain()
_ft = _train(_W0, X_new, y_new, 0.005, 20)
_hard = _train(_W0, X_new, y_new, 0.02, 5000)
assert isinstance(old_ft, (float, np.floating)), "`old_ft` should be a number: `mse(W_ft, X_old_test, y_old_test)`."
assert abs(old_ft - np.mean((X_new_test @ _ft - y_new_test) ** 2)) > 1e-9, "That is the error on the new task. Use the test set of the old task: `mse(W_ft, X_old_test, y_old_test)`."
assert abs(old_ft - np.mean((X_old_test @ _ft - y_old_test) ** 2)) < 1e-9, "`old_ft` should be the error of the fine-tuned weights on the test set of the old task: `mse(W_ft, X_old_test, y_old_test)`."
assert isinstance(W_hard, np.ndarray) and W_hard.shape == (d,), "`W_hard` should be an array of 20 weights: `train(W0, X_new, y_new, lr=0.02, steps=5000)`."
assert np.allclose(W_hard, _hard), "`W_hard` should be 5000 steps from `W0` on the ten new examples with a learning rate of 0.02: `train(W0, X_new, y_new, lr=0.02, steps=5000)`."
assert isinstance(old_hard, (float, np.floating)) and abs(old_hard - np.mean((X_old_test @ _hard - y_old_test) ** 2)) < 1e-9, "`old_hard` should be the error of `W_hard` on the test set of the old task: `mse(W_hard, X_old_test, y_old_test)`."
```

- hint: The old task's test set is `X_old_test` and `y_old_test`. The hard run is the call of the last step with other numbers.
- hint: `old_ft = mse(W_ft, X_old_test, y_old_test)`, `W_hard = train(W0, X_new, y_new, lr=0.02, steps=5000)` and `old_hard = mse(W_hard, X_old_test, y_old_test)`

> success: On the old task the error goes from 0.011 to 0.058 after the gentle run and to 4.137 after the hard one: about 375 times what it was. The hard run fitted the ten examples exactly, and for that it moved the weights nearly ten times as far, 2.06 against 0.22. It bought nothing: on the new task it is worse than the gentle run, 0.540 against 0.356. The ten examples resemble each other and their answers are noisy, so they say little about most of the 20 weights, and fitting them exactly takes large changes that mean nothing. Losing an old ability while training on a new one is called **catastrophic forgetting**.

## step: when-to-stop

How many steps are too many? Watch the three errors as the training goes on.

For each number of steps in the list, fine-tune from `W0` with a learning rate of 0.02 and that many steps. Then add a row to `rows`: the number of steps, the error on the ten training examples, the error on the new task's test set and the error on the old task's test set. The first of the three errors is written for you.

```python starter
rows = []
for steps in [0, 5, 20, 100, 500, 5000]:
    W = ...
    rows.append((steps, mse(W, X_new, y_new), ..., ...))

print(" steps  training  new task  old task")
for steps, train_error, new_error, old_error in rows:
    print(f"{steps:6d}  {train_error:8.3f}  {new_error:8.3f}  {old_error:8.3f}")
```

```python solution
rows = []
for steps in [0, 5, 20, 100, 500, 5000]:
    W = train(W0, X_new, y_new, lr=0.02, steps=steps)
    rows.append((steps, mse(W, X_new, y_new), mse(W, X_new_test, y_new_test), mse(W, X_old_test, y_old_test)))

print(" steps  training  new task  old task")
for steps, train_error, new_error, old_error in rows:
    print(f"{steps:6d}  {train_error:8.3f}  {new_error:8.3f}  {old_error:8.3f}")
```

```python check
_need("rows")

def _train(W, X, y, lr, steps):
    for _ in range(steps):
        W = W - lr * 2 * X.T @ (X @ W - y) / len(y)
    return W

def _mse(W, X, y):
    return float(np.mean((X @ W - y) ** 2))

_W0 = pretrain()
_counts = [0, 5, 20, 100, 500, 5000]
assert isinstance(rows, list) and len(rows) == 6, "`rows` should have six rows, one for each number of steps. Keep the loop and `rows.append(...)` as they were given."
assert all(isinstance(_r, tuple) and len(_r) == 4 and all(isinstance(_x, (int, float, np.integer, np.floating)) for _x in _r) for _r in rows), "Every row should hold four numbers: the steps, the training error, `mse(W, X_new_test, y_new_test)` and `mse(W, X_old_test, y_old_test)`."
assert [_r[0] for _r in rows] == _counts, "The first entry of each row should be the number of steps. Keep the list of the starter."
for _r in rows:
    _W = _train(_W0, X_new, y_new, 0.02, _r[0])
    assert abs(_r[1] - _mse(_W, X_new, y_new)) < 1e-6, f"For {_r[0]} steps the training error is not right. Fine-tune from `W0` each time: `W = train(W0, X_new, y_new, lr=0.02, steps=steps)`."
    assert not (abs(_r[2] - _mse(_W, X_old_test, y_old_test)) < 1e-6 and abs(_r[3] - _mse(_W, X_new_test, y_new_test)) < 1e-6), "The last two entries are swapped: the new task comes first. `mse(W, X_new_test, y_new_test)`, then `mse(W, X_old_test, y_old_test)`."
    assert abs(_r[2] - _mse(_W, X_new_test, y_new_test)) < 1e-6, f"For {_r[0]} steps the third entry should be the error on the new task's test set: `mse(W, X_new_test, y_new_test)`."
    assert abs(_r[3] - _mse(_W, X_old_test, y_old_test)) < 1e-6, f"For {_r[0]} steps the fourth entry should be the error on the old task's test set: `mse(W, X_old_test, y_old_test)`."
```

- hint: The loop variable `steps` goes into the call: `train(W0, X_new, y_new, lr=0.02, steps=steps)`.
- hint: `W = train(W0, X_new, y_new, lr=0.02, steps=steps)`, and the two gaps of the row are `mse(W, X_new_test, y_new_test)` and `mse(W, X_old_test, y_old_test)`

> success: The training error falls all the way, from 1.386 to 0.000, so it cannot tell you when to stop. The error on the new task is nearly at its best after 5 steps, 0.355, reaches 0.344 at 20 steps and then rises again to 0.540. The error on the old task rises from the first step and never stops: 0.060, 0.116, 0.794, 2.661, 4.137. Everything after the first few steps was paid for with the old task and bought nothing on the new one.

## recap

**Fine-tuning** is training that starts from pre-trained weights:

```python
def train(W, X, y, lr, steps):
    for step in range(steps):
        grad = 2 * X.T @ (X @ W - y) / len(y)
        W = W - lr * grad
    return W

W_scratch = train(np.zeros(d), X_new, y_new, lr=0.02, steps=2000)   # test error 1.918
W_ft = train(W0, X_new, y_new, lr=0.005, steps=20)                  # test error 0.356
```

- With more weights than examples, training from scratch fits the examples and fails the test. The same examples are enough to adjust weights that are already close.
- The pre-trained weights are the knowledge. The further training moves them, the more of the old task is lost: 0.011 before, 0.058 after gentle fine-tuning, 4.137 after hard fine-tuning. That is **catastrophic forgetting**.
- So fine-tuning uses a small learning rate and few steps. The training error does not say when to stop, because it only ever falls. In practice a part of the labelled examples is held back, and training stops when the error on that part stops falling. This is called **early stopping**.

The model here had 20 weights and was linear, so every run was exact. A language model has millions or billions of weights and its new task may come with a few thousand examples, but the proportions and the recipe are the same. The paper that introduced BERT fine-tuned it for 2 to 4 passes over the data of a task, with learning rates between 0.00002 and 0.00005.

Fine-tuning has a practical cost as well. Every weight of the model gets a gradient, and every task ends with its own full copy of the model.

Next: change a large matrix by training two small ones, and leave the matrix itself frozen. That is LoRA.
