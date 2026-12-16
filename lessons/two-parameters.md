---
title: Two parameters, one gradient
summary: A line has a slope and an intercept. Write the gradient of the loss for both, check it, and fit the line.
minutes: 10
level: Intermediate
concepts: gradient, partial derivative, mean squared error, line fitting
---

So far the courier's model was `y = w * x`: zero kilometres, zero minutes. A real delivery has a fixed part as well, for collecting the parcel and finding the door. The full line is `y = w * x + b`, with two parameters: `w`, the minutes per kilometre, and `b`, the fixed minutes.

With two parameters the loss is no longer a curve. It is a surface, a valley over the plane of all pairs `(w, b)`. At every point it has a slope along `w` and a slope along `b`. The two slopes together are the **gradient**. Gradient descent stays what it was: step against the gradient, in both parameters at once.

In this lesson you write the gradient of the mean squared error, check it by nudging, and fit the line. `w_best` and `b_best` are the best line for the data, computed by NumPy's `np.polyfit`. It solves "gradient = 0" directly, which is possible for a line and not for a neural network. They are there so that you can see how close your own run gets.

```python setup
import numpy as np

# Six deliveries: distance in km, time in minutes
x = np.array([0.5, 1.0, 2.0, 2.5, 3.0, 4.0])
y = np.array([8.1, 10.4, 13.6, 16.5, 17.8, 22.3])

# The best line, computed directly. Used only to compare with.
w_best, b_best = np.polyfit(x, y, 1)
```

## step: loss

The loss is the mean squared error again, now a function of two numbers. Only the prediction changes: complete it for the line with an intercept.

```python starter
def loss(w, b):
    pred = ...
    return float(np.mean((pred - y) ** 2))

print(loss(0.0, 0.0))
print(loss(4.0, 6.0))
```

```python solution
def loss(w, b):
    pred = w * x + b
    return float(np.mean((pred - y) ** 2))

print(loss(0.0, 0.0))
print(loss(4.0, 6.0))
```

```python check
_need("loss")
assert callable(loss), "`loss` should be a function: `def loss(w, b):`."
_out = loss(0.0, 0.0)
assert isinstance(_out, (int, float, np.number)), "`loss(w, b)` should return one number. Keep the `return` line and set `pred = w * x + b`."
assert abs(_out - np.mean(y ** 2)) < 1e-9, "With `w = 0` and `b = 0` every prediction is 0, and the loss is the mean of `y ** 2`. Set `pred = w * x + b`."
assert abs(loss(1.5, -2.0) - np.mean((1.5 * x - 2.0 - y) ** 2)) < 1e-9, "`loss` should use both `w` and `b`: the prediction is `w * x + b`."
```

- hint: The prediction of a line is the distance times `w`, plus `b`.
- hint: `pred = w * x + b`

> success: About 241 for the line that predicts 0 minutes for everything, and 0.12 for "4 minutes per kilometre plus 6". The valley has a floor, and it is somewhere near there.

## step: numerical-gradient

Measure the gradient first, by nudging, as in the first lesson. There are two slopes now:

- along `w`: nudge `w` by `h` to both sides and hold `b` still;
- along `b`: nudge `b` by `h` to both sides and hold `w` still.

The first is written for you. Add the second. `num_grad` returns both slopes as one array.

```python starter
def num_grad(w, b, h=1e-4):
    dw = (loss(w + h, b) - loss(w - h, b)) / (2 * h)
    db = ...
    return np.array([dw, db])

print(num_grad(0.0, 0.0))
```

```python solution
def num_grad(w, b, h=1e-4):
    dw = (loss(w + h, b) - loss(w - h, b)) / (2 * h)
    db = (loss(w, b + h) - loss(w, b - h)) / (2 * h)
    return np.array([dw, db])

print(num_grad(0.0, 0.0))
```

```python check
_need("num_grad")
assert callable(num_grad), "`num_grad` should be a function: `def num_grad(w, b, h=1e-4):`."
_g = num_grad(0.0, 0.0)
assert isinstance(_g, (np.ndarray, list, tuple)) and len(_g) == 2, "`num_grad` should return two slopes: keep `return np.array([dw, db])`."
assert all(isinstance(v, (int, float, np.number)) for v in _g), "Both slopes should be numbers. Set `db = (loss(w, b + h) - loss(w, b - h)) / (2 * h)`."
assert abs(_g[0] - np.mean(2 * (0 - y) * x)) < 1e-5, "The first slope should stay as it was given: `dw = (loss(w + h, b) - loss(w - h, b)) / (2 * h)`."
assert abs(_g[1] - np.mean(2 * (0 - y))) < 1e-5, "The slope along `b` at (0, 0) should be about -29.57. Nudge only `b`: `(loss(w, b + h) - loss(w, b - h)) / (2 * h)`."
_g = num_grad(2.0, 1.0)
assert abs(_g[1] - np.mean(2 * (2.0 * x + 1.0 - y))) < 1e-5, "`num_grad` should work at any point. For the slope along `b`, keep `w` as it is and nudge `b` by `h`."
```

- hint: Copy the line for `dw` and move the `+ h` and the `- h` from `w` to `b`.
- hint: `db = (loss(w, b + h) - loss(w, b - h)) / (2 * h)`

> success: About -75 along `w` and -30 along `b`. Both are negative: from (0, 0), the loss falls when either parameter grows.

## step: gradient

Now the exact gradient. Call the error of one delivery $e_i = w x_i + b - y_i$: the predicted time minus the real one. The loss is the mean of the squares $e_i^2$. As before, the slope of a square is twice the thing that is squared, times how fast that thing changes:

- when `w` grows by 1, $e_i$ grows by $x_i$;
- when `b` grows by 1, $e_i$ grows by 1.

$$\frac{\partial\,\text{loss}}{\partial w} = \text{mean of } 2\,e_i\,x_i \qquad \frac{\partial\,\text{loss}}{\partial b} = \text{mean of } 2\,e_i$$

The curly $\partial$ says that one parameter moves while the other is held still, which is what `num_grad` does. Write `grad(w, b)` with these two formulas, and compare.

```python starter
def grad(w, b):
    err = w * x + b - y
    dw = ...
    db = ...
    return np.array([dw, db])

print("exact:   ", grad(0.0, 0.0))
print("measured:", num_grad(0.0, 0.0))
```

```python solution
def grad(w, b):
    err = w * x + b - y
    dw = np.mean(2 * err * x)
    db = np.mean(2 * err)
    return np.array([dw, db])

print("exact:   ", grad(0.0, 0.0))
print("measured:", num_grad(0.0, 0.0))
```

```python check
_need("grad")
assert callable(grad), "`grad` should be a function: `def grad(w, b):`."
_g = grad(0.0, 0.0)
assert isinstance(_g, (np.ndarray, list, tuple)) and len(_g) == 2, "`grad` should return two slopes: keep `return np.array([dw, db])`."
assert all(isinstance(v, (int, float, np.number)) for v in _g), "Both slopes should be numbers: `dw = np.mean(2 * err * x)` and `db = np.mean(2 * err)`."
assert abs(_g[0] - np.mean(2 * (0 - y) * x)) < 1e-9, "The slope along `w` at (0, 0) should be about -75.17: the mean of 2 times the error times `x`, `np.mean(2 * err * x)`."
assert abs(_g[1] - np.mean(2 * (0 - y))) < 1e-9, "The slope along `b` at (0, 0) should be about -29.57: the mean of 2 times the error, `np.mean(2 * err)`."
_g = grad(2.0, 1.0)
assert abs(_g[0] - np.mean(2 * (2.0 * x + 1.0 - y) * x)) < 1e-9 and abs(_g[1] - np.mean(2 * (2.0 * x + 1.0 - y))) < 1e-9, "`grad` should work at any point. Compute both slopes from `err`: `np.mean(2 * err * x)` and `np.mean(2 * err)`."
```

- hint: `err` holds $e_i$ for all the deliveries. The slope along `w` is `np.mean(2 * err * x)`.
- hint: `db = np.mean(2 * err)`: the same without the `x`.

> success: The same two numbers, to many decimal places. The formulas are right, and they need one pass over the data where the measured version needs four.

## step: step

One step of gradient descent changes both parameters, each against its own slope, with the same learning rate.

Write `step(w, b, lr)`: it returns the new `w` and the new `b`. The gradient is computed once, at the old values, before either parameter moves.

```python starter
def step(w, b, lr):
    dw, db = grad(w, b)
    return ..., ...

w1, b1 = step(0.0, 0.0, 0.01)
print(w1, b1)
print(loss(0.0, 0.0), "->", loss(w1, b1))
```

```python solution
def step(w, b, lr):
    dw, db = grad(w, b)
    return w - lr * dw, b - lr * db

w1, b1 = step(0.0, 0.0, 0.01)
print(w1, b1)
print(loss(0.0, 0.0), "->", loss(w1, b1))
```

```python check
_need("step")
assert callable(step), "`step` should be a function: `def step(w, b, lr):`."
_out = step(0.0, 0.0, 0.01)
assert isinstance(_out, (tuple, list, np.ndarray)) and len(_out) == 2, "`step` should return two numbers, the new `w` and the new `b`: `return w - lr * dw, b - lr * db`."
assert all(isinstance(v, (int, float, np.number)) for v in _out), "Both results should be numbers: `w - lr * dw` and `b - lr * db`."
assert abs(_out[0] - 0.01 * np.mean(2 * y * x)) < 1e-9, "From (0, 0) with `lr = 0.01` the new `w` should be about 0.752: `w - lr * dw`."
assert abs(_out[1] - 0.01 * np.mean(2 * y)) < 1e-9, "From (0, 0) with `lr = 0.01` the new `b` should be about 0.296: `b - lr * db`."
_out = step(2.0, 1.0, 0.1)
assert abs(_out[0] - (2.0 - 0.1 * np.mean(2 * (2.0 * x + 1.0 - y) * x))) < 1e-9 and abs(_out[1] - (1.0 - 0.1 * np.mean(2 * (2.0 * x + 1.0 - y)))) < 1e-9, "`step` should work from any point and with any learning rate: `return w - lr * dw, b - lr * db`."
```

- hint: The rule of the last lesson, once for each parameter: old value minus `lr` times its slope.
- hint: `return w - lr * dw, b - lr * db`

> success: Both parameters moved up, `w` further than `b` because its slope is steeper, and the loss fell from 241 to 180.

## step: fit

Now fit the line. Start at (0, 0) and take 300 steps with a learning rate of 0.1. The list `losses` starts with the loss before the first step, and gets the loss after each step.

```python starter
w, b = 0.0, 0.0
lr = 0.1
losses = [loss(w, b)]
for _ in range(300):
    w, b = ...
    losses.append(loss(w, b))

print("fitted:", w, b)
print("best:  ", w_best, b_best)
print("loss:  ", losses[0], "->", losses[-1])
```

```python solution
w, b = 0.0, 0.0
lr = 0.1
losses = [loss(w, b)]
for _ in range(300):
    w, b = step(w, b, lr)
    losses.append(loss(w, b))

print("fitted:", w, b)
print("best:  ", w_best, b_best)
print("loss:  ", losses[0], "->", losses[-1])
```

```python check
_need("w", "b", "losses")
assert isinstance(w, (int, float, np.number)) and isinstance(b, (int, float, np.number)), "`w` and `b` should be numbers. Inside the loop: `w, b = step(w, b, lr)`."
assert isinstance(losses, list) and len(losses) > 1, "`losses` should be a list with the loss after each step. Keep the line `losses.append(loss(w, b))`."
assert losses[-1] < losses[0], "The loss should go down. Inside the loop, step from the current values: `w, b = step(w, b, lr)`."
assert abs(w - w_best) < 0.01 and abs(b - b_best) < 0.01, "After 300 steps with `lr = 0.1`, `w` and `b` should be within 0.01 of the best line. Inside the loop: `w, b = step(w, b, lr)`."
```

- hint: `step` returns the new pair. Put it back into `w` and `b`.
- hint: `w, b = step(w, b, lr)`

> success: Your line and the best line agree to about four decimal places: 4 minutes per kilometre, plus 6.1 minutes for every delivery. The loss went from 241 at the start to 0.105. No equation was solved on the way, only 300 steps downhill.

## recap

With more than one parameter, the slope becomes a **gradient**: one slope for each parameter, each measured while the others are held still. For the mean squared error of a line:

```python
def grad(w, b):
    err = w * x + b - y
    return np.array([np.mean(2 * err * x), np.mean(2 * err)])
```

Gradient descent steps every parameter against its own slope, all with the same learning rate. Checking the formulas against nudged values is called a **gradient check**, and it is how people test this kind of code.

A neural network has millions of parameters in place of two. Its gradient is still one slope for each of them, and the update is still this one line for each. What changes is how the gradient is computed: layer by layer, with the rule you used here for the square, the slope of the outside times the slope of what is inside.

Look at the run once more: 300 steps for two parameters is a lot. The valley of this loss is steep in one direction and nearly flat in another, and the last lesson of this track deals with that.

Next: what to do when the data is too large to use all of it for every step.
