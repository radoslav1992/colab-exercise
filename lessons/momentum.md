---
title: Momentum
summary: Plain gradient descent crawls along a narrow valley. Give it a velocity that remembers past gradients, and count the steps it saves.
minutes: 10
level: Intermediate
concepts: momentum, velocity, curvature, optimizers
---

Fitting the line took 300 steps for two parameters. The reason is the shape of the loss: a long, narrow valley, steep across and nearly flat along. The steep direction limits the learning rate, and with that small learning rate the flat direction crawls.

This lesson uses the simplest loss with that shape, so that you can see the problem exactly: a bowl with two parameters, `w[0]` and `w[1]`, that bends 100 times more sharply along the second than along the first. Its lowest point is at (0, 0), where the loss is 0. It is a stand-in. A real loss has valleys like this in millions of directions.

You count the steps plain gradient descent needs to reach the bottom, then add **momentum**, a velocity that builds up along the valley, and count again.

```python setup
import numpy as np

curv = np.array([1.0, 100.0])   # how sharply the bowl bends along each parameter
start = np.array([10.0, 1.0])

def loss(w):
    return float(0.5 * np.sum(curv * w ** 2))

def num_grad(w, h=1e-4):
    # The gradient, measured by nudging one parameter at a time.
    g = np.zeros(2)
    for i in range(2):
        nudge = np.zeros(2)
        nudge[i] = h
        g[i] = (loss(w + nudge) - loss(w - nudge)) / (2 * h)
    return g
```

## step: gradient

Written out, the loss is $\frac{1}{2}\,(1 \cdot w_0^2 + 100 \cdot w_1^2)$. The numbers 1 and 100 are in `curv`.

The slope of $\frac{1}{2}\,c\,w^2$ is $c\,w$. So the gradient is each parameter times its own number from `curv`. Write `grad(w)`, for `w` an array of two parameters, and compare it with `num_grad(w)` from the setup, which measures the same two slopes by nudging.

```python starter
def grad(w):
    return ...

print("exact:   ", grad(start))
print("measured:", num_grad(start))
```

```python solution
def grad(w):
    return curv * w

print("exact:   ", grad(start))
print("measured:", num_grad(start))
```

```python check
_need("grad")
assert callable(grad), "`grad` should be a function: `def grad(w):`."
_g = grad(np.array([10.0, 1.0]))
assert isinstance(_g, np.ndarray) and _g.shape == (2,), "`grad(w)` should return an array of two slopes: `curv * w`."
assert np.allclose(_g, [10.0, 100.0]), "At (10, 1) the gradient should be (10, 100): each parameter times its number in `curv`, `curv * w`."
assert np.allclose(grad(np.array([-2.0, 0.5])), [-2.0, 50.0]), "`grad` should work for any `w`: at (-2, 0.5) the gradient is (-2, 50). Return `curv * w`."
```

- hint: Multiplying two arrays multiplies them entry by entry.
- hint: `return curv * w`

> success: Both say (10, 100). The start is ten times further from the bottom along `w[0]`, and still the slope along `w[1]` is ten times larger. The gradient points mostly across the valley, not along it.

## step: plain

Plain gradient descent first. The update is the one you know, `w = w - lr * grad(w)`, and it moves both parameters at once because `w` is an array.

`plain(lr)` counts the steps until the loss is below 0.0001. Complete the update.

The steep direction sets the limit for the learning rate: above 0.02, the steps along `w[1]` jump over the valley and grow, as in the second lesson. So the run uses 0.015.

```python starter
def plain(lr, limit=2000):
    w = start.copy()
    for step in range(limit):
        if loss(w) < 1e-4:
            return step
        w = ...
    return limit

print(plain(0.015), "steps")
```

```python solution
def plain(lr, limit=2000):
    w = start.copy()
    for step in range(limit):
        if loss(w) < 1e-4:
            return step
        w = w - lr * grad(w)
    return limit

print(plain(0.015), "steps")
```

```python check
_need("plain")
assert callable(plain), "`plain` should be a function: `def plain(lr, limit=2000):`."
_n = plain(0.015)
assert isinstance(_n, (int, np.integer)) and not isinstance(_n, bool), "`plain(lr)` should return a number of steps. Keep the two `return` lines and set `w = w - lr * grad(w)`."
assert _n < 2000, "`plain(0.015)` never reached the bottom. Step against the gradient: `w = w - lr * grad(w)`."
assert abs(_n - 435) <= 1, "`plain(0.015)` should be 435 steps. Inside the loop: `w = w - lr * grad(w)`."
assert abs(plain(0.01) - 653) <= 1, "`plain` should use its argument `lr`: with 0.01 it takes 653 steps."
assert np.allclose(start, [10.0, 1.0]), "`plain` should not change `start`. Write `w = w - lr * grad(w)`, not `w -= lr * grad(w)`."
```

- hint: The same rule as for one parameter, with `grad(w)` in place of the slope.
- hint: `w = w - lr * grad(w)`

> success: 435 steps. `w[1]` is at the bottom after a handful of them. All the rest is `w[0]` creeping along the valley floor, 1.5% of the remaining distance at a time.

## step: velocity

**Momentum** keeps a second array next to the parameters: the **velocity** `v`, one number for each parameter, zero at the start. A step has two parts:

$$v \leftarrow \beta\,v + \text{gradient} \qquad w \leftarrow w - \text{lr} \cdot v$$

The arrow means "becomes". First the old velocity is multiplied by $\beta$ (`beta`), a number between 0 and 1, and the new gradient is added. Then the parameters move against the velocity, not against the gradient alone.

So the velocity is a running total of gradients in which the old ones fade. Along the valley floor every gradient points the same way, and they add up. Across the valley they point one way and then the other, and partly cancel.

Write `momentum_step(w, v, lr, beta)`: it returns the new `w` and the new `v`.

```python starter
def momentum_step(w, v, lr, beta):
    v = ...
    w = ...
    return w, v

w, v = start.copy(), np.zeros(2)
for _ in range(5):
    w, v = momentum_step(w, v, 0.015, 0.9)
    print("w:", w, " v:", v)
```

```python solution
def momentum_step(w, v, lr, beta):
    v = beta * v + grad(w)
    w = w - lr * v
    return w, v

w, v = start.copy(), np.zeros(2)
for _ in range(5):
    w, v = momentum_step(w, v, 0.015, 0.9)
    print("w:", w, " v:", v)
```

```python check
_need("momentum_step")
assert callable(momentum_step), "`momentum_step` should be a function: `def momentum_step(w, v, lr, beta):`."
_out = momentum_step(np.array([10.0, 1.0]), np.zeros(2), 0.015, 0.9)
assert isinstance(_out, (tuple, list)) and len(_out) == 2, "`momentum_step` should return the new `w` and the new `v`: keep `return w, v`."
assert all(isinstance(a, np.ndarray) and a.shape == (2,) for a in _out), "The new `w` and the new `v` should both be arrays of two numbers: `v = beta * v + grad(w)`, then `w = w - lr * v`."
assert np.allclose(_out[1], [10.0, 100.0]), "With a velocity of zero, the new velocity is the gradient, here (10, 100): `v = beta * v + grad(w)`."
assert np.allclose(_out[0], [9.85, -0.5]), "The parameters move against the new velocity: from (10, 1) with `lr = 0.015` to (9.85, -0.5). Set `w = w - lr * v`."
_out = momentum_step(np.array([1.0, 1.0]), np.array([2.0, -3.0]), 0.1, 0.5)
assert np.allclose(_out[1], [2.0, 98.5]), "The old velocity is multiplied by `beta` before the gradient is added: `v = beta * v + grad(w)`."
assert np.allclose(_out[0], [0.8, -8.85]), "Update `v` first, then move `w` against the new `v`: `w = w - lr * v`."
```

- hint: The first line is the formula for the velocity: `v = beta * v + grad(w)`.
- hint: `w = w - lr * v`

> success: Look at the first number of `v`: 10, then 19, then 27. The gradients along the valley pile up, and each step along `w[0]` is longer than the one before. The second number of `v` swings between positive and negative: across the valley the path now sways for a while before it settles. That is the price of momentum.

## step: with-momentum

Count the steps again, now with momentum. `with_momentum(lr, beta)` is `plain` with a velocity. Complete the update with your `momentum_step`.

```python starter
def with_momentum(lr, beta, limit=2000):
    w, v = start.copy(), np.zeros(2)
    for step in range(limit):
        if loss(w) < 1e-4:
            return step
        w, v = ...
    return limit

print("plain:   ", plain(0.015), "steps")
print("momentum:", with_momentum(0.015, 0.9), "steps")
```

```python solution
def with_momentum(lr, beta, limit=2000):
    w, v = start.copy(), np.zeros(2)
    for step in range(limit):
        if loss(w) < 1e-4:
            return step
        w, v = momentum_step(w, v, lr, beta)
    return limit

print("plain:   ", plain(0.015), "steps")
print("momentum:", with_momentum(0.015, 0.9), "steps")
```

```python check
_need("with_momentum")
assert callable(with_momentum), "`with_momentum` should be a function: `def with_momentum(lr, beta, limit=2000):`."
_n = with_momentum(0.015, 0.9)
assert isinstance(_n, (int, np.integer)) and not isinstance(_n, bool), "`with_momentum` should return a number of steps. Keep the two `return` lines and set `w, v = momentum_step(w, v, lr, beta)`."
assert abs(_n - 100) <= 1, "`with_momentum(0.015, 0.9)` should be 100 steps. Inside the loop: `w, v = momentum_step(w, v, lr, beta)`."
assert abs(with_momentum(0.015, 0.0) - 435) <= 1, "With `beta = 0` nothing is remembered, and the count should be that of `plain`: 435. Pass `lr` and `beta` on to `momentum_step`."
assert abs(with_momentum(0.01, 0.5) - 319) <= 1, "`with_momentum` should use its arguments `lr` and `beta`: with 0.01 and 0.5 it takes 319 steps."
```

- hint: `momentum_step` takes the current `w` and `v` and returns the new pair.
- hint: `w, v = momentum_step(w, v, lr, beta)`

> success: 100 steps in place of 435, with the same learning rate and the same `grad`. The only thing that changed is what is done with the gradients.

## step: beta

How much should the velocity remember? Try several values of `beta` with the learning rate 0.015, and store the number of steps for each in the dictionary `counts`.

```python starter
betas = [0.0, 0.5, 0.8, 0.9, 0.95, 0.99]
counts = {}
for beta in betas:
    counts[beta] = ...
    print(beta, counts[beta])
```

```python solution
betas = [0.0, 0.5, 0.8, 0.9, 0.95, 0.99]
counts = {}
for beta in betas:
    counts[beta] = with_momentum(0.015, beta)
    print(beta, counts[beta])
```

```python check
_need("counts")
assert isinstance(counts, dict), "`counts` should be a dictionary with one entry for each value of `beta`."
assert set(counts) == {0.0, 0.5, 0.8, 0.9, 0.95, 0.99}, "`counts` should have the six values of `betas` as its keys. Inside the loop: `counts[beta] = with_momentum(0.015, beta)`."
assert all(isinstance(n, (int, np.integer)) and not isinstance(n, bool) for n in counts.values()), "Every value of `counts` should be a number of steps: `with_momentum(0.015, beta)`."
_want = {0.0: 435, 0.5: 210, 0.8: 66, 0.9: 100, 0.95: 219, 0.99: 1063}
assert all(abs(counts[k] - _want[k]) <= 1 for k in _want), "Each value should be the number of steps with the learning rate 0.015 and that `beta`: `counts[beta] = with_momentum(0.015, beta)`."
```

- hint: `with_momentum` takes the learning rate first and `beta` second.
- hint: `counts[beta] = with_momentum(0.015, beta)`

> success: With `beta = 0` nothing is remembered: that is plain gradient descent, 435 steps. More memory helps, down to 66 steps at 0.8. Past that the velocity is so persistent that the path runs past the bottom and swings back and forth, and at 0.99 it takes 1063 steps, more than without momentum. 0.9 is the usual first choice.

## recap

In a long, narrow valley the steep direction limits the learning rate, and the flat direction is left to crawl. **Momentum** keeps a velocity for every parameter:

```python
v = beta * v + grad(w)
w = w - lr * v
```

Gradients that keep pointing the same way add up, and gradients that keep flipping partly cancel. On the bowl of this lesson that cut 435 steps to 100, and to 66 with a better `beta`.

Real training combines everything in this track: gradients on mini-batches, a learning rate, and a smarter update than the plain one. **Adam**, the optimizer used for most language models, keeps the velocity and adds a step size of its own for every parameter: it also tracks how large each parameter's gradients have been lately, and divides that parameter's step by it. Steep directions get shorter steps and flat ones longer steps, which is the narrow valley attacked from the other side.

You can now train any model whose gradient you can compute. For a line the gradient was two short formulas. The next track, "A neural network from scratch", builds a model with layers and computes its gradient layer by layer.
