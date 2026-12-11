---
title: Which way is downhill
summary: Measure the slope of a loss at one point by nudging the parameter, and read from its sign which way to move.
minutes: 8
level: Intermediate
concepts: loss, slope, derivative, numerical check
---

A model has **parameters**, numbers it is free to change, and a **loss**, one number that says how wrong its predictions are. Training means finding parameters with a small loss. For a line you can try a few hundred values and keep the best. A neural network has millions of parameters, and trying every combination is out of the question.

The method that does scale is **gradient descent**: stand at some value of the parameters, find out which way the loss goes down from there, take a small step that way, and repeat. This lesson is about the middle part, finding out which way is down. What you measure is called the **slope**.

The example for this whole track: the deliveries of a bike courier, with the distance `x` in kilometres and the time `y` in minutes. For now the model is `y = w * x`, with a single parameter `w`: the minutes one kilometre takes. That makes the loss a function of one number, `loss(w)`. The second parameter of a line comes back in the third lesson.

```python setup
import numpy as np

# Four deliveries: distance in km, time in minutes
x = np.array([1.0, 2.0, 3.0, 4.0])
y = np.array([5.2, 9.6, 15.3, 19.8])
```

## step: loss

The loss here is the **mean squared error**: predict a time for every delivery, subtract the real time, square each difference, and take the mean.

Write `loss(w)`. The predictions are computed for you. `a ** 2` squares every entry of an array, and `np.mean(a)` is the mean of its entries.

```python starter
def loss(w):
    pred = w * x
    return ...

for w in [3.0, 5.0, 7.0]:
    print(w, loss(w))
```

```python solution
def loss(w):
    pred = w * x
    return float(np.mean((pred - y) ** 2))

for w in [3.0, 5.0, 7.0]:
    print(w, loss(w))
```

```python check
_need("loss")
assert callable(loss), "`loss` should be a function: `def loss(w):`."
_out = loss(3.0)
assert isinstance(_out, (int, float, np.number)), "`loss(w)` should return one number. End it with `return np.mean((pred - y) ** 2)`."
assert abs(_out - np.mean((3.0 * x - y) ** 2)) < 1e-9, "`loss(3.0)` should be about 29.58: the mean of the squared differences, `np.mean((pred - y) ** 2)`."
assert abs(loss(0.0) - np.mean(y ** 2)) < 1e-9, "`loss` should work for any `w`: with `w = 0` every prediction is 0, and the loss is the mean of `y ** 2`."
```

- hint: The differences are `pred - y`. Square them, then take the mean.
- hint: `return np.mean((pred - y) ** 2)`

> success: About 30 at 3 minutes per kilometre, about 30 again at 7, and under 0.1 at 5. The loss is a valley, and its bottom is somewhere near 5.

## step: slope

The **slope** of the loss at a point says how fast the loss changes when `w` changes. You can measure it with nothing but the loss itself: move `w` a tiny distance `h` to the right, then to the left, and compare.

$$\text{slope} \approx \frac{\text{loss}(w + h) - \text{loss}(w - h)}{2h}$$

The top is how much the loss changed between the two points. The bottom is how far apart the points are: from `w - h` to `w + h` is `2 * h`.

Write `slope(w, h)` with this formula.

```python starter
def slope(w, h=1e-4):
    return ...

print(slope(3.0))
```

```python solution
def slope(w, h=1e-4):
    return (loss(w + h) - loss(w - h)) / (2 * h)

print(slope(3.0))
```

```python check
_need("slope")
assert callable(slope), "`slope` should be a function: `def slope(w, h=1e-4):`."
_out = slope(3.0)
assert isinstance(_out, (int, float, np.number)), "`slope(w)` should return one number: `(loss(w + h) - loss(w - h)) / (2 * h)`."
assert abs(_out - np.mean(2 * (3.0 * x - y) * x)) < 1e-5, "`slope(3.0)` should be about -29.75. Use both sides and divide by the distance between them: `(loss(w + h) - loss(w - h)) / (2 * h)`."
assert abs(slope(7.0) - np.mean(2 * (7.0 * x - y) * x)) < 1e-5, "`slope` should work for any `w`: `slope(7.0)` should be about 30.25. Use `w` and `h` inside the function."
assert abs(slope(3.0, 0.01) - np.mean(2 * (3.0 * x - y) * x)) < 1e-5, "`slope(3.0, 0.01)` should also be about -29.75. Use the argument `h` for the nudge, on both sides."
```

- hint: Two calls of `loss`, one at `w + h` and one at `w - h`. Subtract, then divide by `2 * h`.
- hint: `return (loss(w + h) - loss(w - h)) / (2 * h)`

> success: About -29.75. Near `w = 3`, the loss falls about 30 times as fast as `w` grows.

## step: direction

For now the size of the slope matters less than its **sign**.

- A negative slope: the loss falls as `w` grows. Downhill is towards a larger `w`.
- A positive slope: the loss rises as `w` grows. Downhill is towards a smaller `w`.

Either way, downhill is *against* the sign of the slope.

`np.sign(v)` is `-1.0` for a negative number, `1.0` for a positive one and `0.0` for zero. Write `downhill(w)`: it returns `1.0` when `w` should grow and `-1.0` when it should shrink. The loop then moves `w` by 0.1 in that direction and prints the loss before and after.

```python starter
def downhill(w):
    return ...

for w in [3.0, 7.0]:
    d = downhill(w)
    print(w, d, loss(w), "->", loss(w + 0.1 * d))
```

```python solution
def downhill(w):
    return -np.sign(slope(w))

for w in [3.0, 7.0]:
    d = downhill(w)
    print(w, d, loss(w), "->", loss(w + 0.1 * d))
```

```python check
_need("downhill")
assert callable(downhill), "`downhill` should be a function: `def downhill(w):`."
_d = downhill(3.0)
assert isinstance(_d, (int, float, np.number)), "`downhill(w)` should return a number, 1.0 or -1.0: `-np.sign(slope(w))`."
assert abs(_d - 1) < 1e-9, "At `w = 3.0` the slope is negative, so `w` should grow: `downhill(3.0)` should be 1.0. Return `-np.sign(slope(w))`."
assert abs(downhill(7.0) + 1) < 1e-9, "At `w = 7.0` the slope is positive, so `w` should shrink: `downhill(7.0)` should be -1.0. Return `-np.sign(slope(w))`."
assert abs(downhill(4.5) - 1) < 1e-9 and abs(downhill(5.5) + 1) < 1e-9, "`downhill` should work for any `w`: 1.0 at 4.5 and -1.0 at 5.5. Take the sign of `slope(w)` and put a minus in front."
```

- hint: `np.sign(slope(w))` is the sign of the slope. Downhill is the opposite.
- hint: `return -np.sign(slope(w))`

> success: From 3.0 the downhill move is to 3.1, and from 7.0 it is to 6.9. Both lower the loss by about 3. One measurement at the place where you stand is enough to know which way to go.

## step: exact

Calculus gives the same slope without any nudging. The loss is the mean of the squares $(w x_i - y_i)^2$, where $x_i$ and $y_i$ are the distance and the time of delivery number $i$. Two facts are enough:

- the slope of a square $u^2$ is $2u$, times how fast $u$ itself changes;
- here $u = w x_i - y_i$, which grows by $x_i$ when $w$ grows by 1.

$$\frac{d\,\text{loss}}{dw} = \text{mean of } 2\,(w x_i - y_i)\,x_i$$

The left side is how the exact slope, the **derivative**, is written. You do not have to take the right side on trust: write it as `exact_slope(w)` and compare it with what you measured.

```python starter
def exact_slope(w):
    err = w * x - y
    return ...

for w in [3.0, 5.0, 7.0]:
    print(w, slope(w), exact_slope(w))
```

```python solution
def exact_slope(w):
    err = w * x - y
    return float(np.mean(2 * err * x))

for w in [3.0, 5.0, 7.0]:
    print(w, slope(w), exact_slope(w))
```

```python check
_need("exact_slope")
assert callable(exact_slope), "`exact_slope` should be a function: `def exact_slope(w):`."
_out = exact_slope(3.0)
assert isinstance(_out, (int, float, np.number)), "`exact_slope(w)` should return one number: `np.mean(2 * err * x)`."
assert abs(_out - np.mean(2 * (3.0 * x - y) * x)) < 1e-9, "`exact_slope(3.0)` should be -29.75: the mean of 2 times the error times `x`, `np.mean(2 * err * x)`."
assert abs(exact_slope(-2.0) - np.mean(2 * (-2.0 * x - y) * x)) < 1e-9, "`exact_slope` should work for any `w`. Use `err`, which is computed from `w`: `np.mean(2 * err * x)`."
```

- hint: `err` is $w x_i - y_i$ for all the deliveries at once. Multiply it by 2 and by `x`, then take the mean.
- hint: `return np.mean(2 * err * x)`

> success: The two columns agree to about ten decimal places. What is left is rounding in the measured version. Checking a formula against a measurement like this is how derivative code is tested in practice.

## step: bottom

At the bottom of a valley the ground is level: the slope is 0. For this loss you can solve for that place. Set the formula of the last step to zero and move things around:

$$w = \frac{\text{mean of } x_i\,y_i}{\text{mean of } x_i^2}$$

Compute `w_best` from it. `x * y` multiplies two arrays entry by entry.

```python starter
w_best = ...
print(w_best, loss(w_best))
print("slope there:", exact_slope(w_best))
```

```python solution
w_best = float(np.mean(x * y) / np.mean(x * x))
print(w_best, loss(w_best))
print("slope there:", exact_slope(w_best))
```

```python check
_need("w_best")
assert isinstance(w_best, (int, float, np.number)), "`w_best` should be one number: `np.mean(x * y) / np.mean(x * x)`."
assert abs(w_best - np.mean(x * y) / np.mean(x * x)) < 1e-6, "`w_best` should be about 4.983: the mean of `x * y` divided by the mean of `x * x`."
```

- hint: The top of the fraction is `np.mean(x * y)`, the bottom is `np.mean(x * x)`.
- hint: `w_best = np.mean(x * y) / np.mean(x * x)`

> success: About 4.98 minutes per kilometre, and the slope there is zero, up to rounding. The loss is not zero, because no line through the origin hits all four deliveries, but no other `w` does better.

## recap

You measured the **slope** of a loss in two ways:

- **numerically**, by nudging: `(loss(w + h) - loss(w - h)) / (2 * h)`. It works for any loss, and needs two evaluations of the loss.
- **exactly**, with the derivative: `np.mean(2 * err * x)` for the mean squared error of `y = w * x`.

The sign of the slope says which way is downhill: against it. At the lowest point the slope is zero.

Solving "slope = 0" by hand, as in the last step, works for a line. The loss of a neural network has no such formula. What still works is the slope at the place where you stand: a network computes the exact slope for every one of its parameters at once, and the numerical version is kept as a test for that code, because nudging millions of parameters one at a time would be far too slow.

Next: use the slope to walk downhill, one small step at a time.
