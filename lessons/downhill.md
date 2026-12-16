---
title: Walking downhill
summary: Step against the slope again and again until the loss stops falling, and see what the learning rate decides.
minutes: 9
level: Intermediate
concepts: gradient descent, learning rate, loss curve, divergence
---

The slope says which way is downhill. **Gradient descent** turns that into a rule for changing the parameter: `w = w - lr * slope(w)`.

Subtracting does the right thing for both signs. A negative slope makes `w` grow, a positive slope makes it shrink. The step is also long where the valley is steep and short near the bottom, where the slope fades to zero.

`lr` is the **learning rate**: a small positive number that you choose, and that scales every step. Much of the craft of training is in choosing it. In this lesson you write the loop and then see all three outcomes: too small, too large, and one that works.

The data and the model `y = w * x` are those of the last lesson. `slope(w)` is the exact slope, and `w_best` is the bottom of the valley, to compare with.

```python setup
import numpy as np

# Four deliveries: distance in km, time in minutes
x = np.array([1.0, 2.0, 3.0, 4.0])
y = np.array([5.2, 9.6, 15.3, 19.8])

def loss(w):
    return float(np.mean((w * x - y) ** 2))

def slope(w):
    return float(np.mean(2 * (w * x - y) * x))

w_best = float(np.mean(x * y) / np.mean(x * x))
```

## step: one-step

Start far from the answer, at `w = 0.0`, with a learning rate of 0.01. Take one step of gradient descent and store the result in `w_new`.

```python starter
w = 0.0
lr = 0.01
w_new = ...
print(w, loss(w))
print(w_new, loss(w_new))
```

```python solution
w = 0.0
lr = 0.01
w_new = w - lr * slope(w)
print(w, loss(w))
print(w_new, loss(w_new))
```

```python check
_need("w_new")
assert isinstance(w_new, (int, float, np.number)), "`w_new` should be one number: `w - lr * slope(w)`."
assert abs(w_new + 0.7475) > 1e-9, "That step went uphill. Subtract the slope, times the learning rate: `w - lr * slope(w)`."
assert abs(w_new - 0.7475) < 1e-9, "With `w = 0.0` and `lr = 0.01`, `w_new` should be 0.7475: `w - lr * slope(w)`."
```

- hint: The rule is: the old value, minus the learning rate times the slope at the old value.
- hint: `w_new = w - lr * slope(w)`

> success: The slope at 0 is about -75, so `w` moved up by 0.75, and the loss fell from 186 to 135. One step is not enough, but it went the right way.

## step: repeat

Gradient descent is that one line in a loop. Write `descend(w, lr, steps)`: it takes `steps` steps from the starting value `w` and returns the **path**, the list of every value of `w` on the way, the start included.

```python starter
def descend(w, lr, steps):
    path = [w]
    for _ in range(steps):
        w = ...
        path.append(w)
    return path

path = descend(0.0, 0.05, 10)
print([round(v, 3) for v in path])
print("best:", round(w_best, 3))
```

```python solution
def descend(w, lr, steps):
    path = [w]
    for _ in range(steps):
        w = w - lr * slope(w)
        path.append(w)
    return path

path = descend(0.0, 0.05, 10)
print([round(v, 3) for v in path])
print("best:", round(w_best, 3))
```

```python check
_need("descend", "path")
assert callable(descend), "`descend` should be a function: `def descend(w, lr, steps):`."
_p = descend(0.0, 0.05, 10)
assert isinstance(_p, list) and len(_p) == 11, "`descend(0.0, 0.05, 10)` should return a list of 11 values: the start and one for each step."
assert all(isinstance(v, (int, float, np.number)) for v in _p), "Every entry of the path should be a number. Inside the loop: `w = w - lr * slope(w)`."
assert abs(_p[1] - 3.7375) < 1e-9, "The first step from 0.0 with a learning rate of 0.05 should land on 3.7375. Inside the loop: `w = w - lr * slope(w)`."
assert abs(_p[-1] - w_best) < 1e-4, "After 10 steps the path should end close to `w_best`. Each step starts from the new `w`: `w = w - lr * slope(w)`."
_q = descend(8.0, 0.01, 2)
assert len(_q) == 3 and abs(_q[1] - 7.5475) < 1e-9 and abs(_q[2] - 7.162875) < 1e-9, "`descend` should use its arguments `w`, `lr` and `steps`: `descend(8.0, 0.01, 2)` should be 8.0, 7.5475, 7.162875."
assert isinstance(path, list) and len(path) == 11, "Keep the line `path = descend(0.0, 0.05, 10)`."
```

- hint: The same line as in the last step, but the result goes back into `w`, so that the next step starts from there.
- hint: `w = w - lr * slope(w)`

> success: 0, 3.74, 4.67, 4.91, 4.96, and then it settles on 4.983, the best value. Every step covers three quarters of the distance that is left, so the steps shorten as the slope flattens.

## step: loss-curve

In real training nobody watches the parameters: there are too many of them. What people watch is the loss after every step, the **loss curve**.

Compute `losses`: the loss at every point of `path`. A list comprehension does it in one line: `[len(s) for s in ["ab", "cde"]]` is `[2, 3]`.

```python starter
losses = ...
print([round(v, 3) for v in losses])
```

```python solution
losses = [loss(w) for w in path]
print([round(v, 3) for v in losses])
```

```python check
_need("losses")
assert isinstance(losses, (list, np.ndarray)), "`losses` should be a list: `[loss(w) for w in path]`."
assert len(losses) == len(path), "`losses` should have one loss for every point of `path`: `[loss(w) for w in path]`."
assert all(isinstance(v, (int, float, np.number)) for v in losses), "Every entry of `losses` should be a number: `loss(w)` for a `w` of the path."
assert np.allclose(losses, [float(np.mean((v * x - y) ** 2)) for v in path]), "`losses` should be the loss at each point of the path, in order: `[loss(w) for w in path]`."
```

- hint: For each `w` in `path`, the entry is `loss(w)`.
- hint: `losses = [loss(w) for w in path]`

> success: A steep fall and then a flat line: 186, 12, 0.8, 0.13, and from there 0.08, the loss at `w_best`. A curve that has gone flat is the usual sign that training has finished.

## step: too-small

That learning rate, 0.05, was a good one. Now make it fifty times smaller: 0.001. Take the same ten steps from 0.0 and store the path in `slow`.

```python starter
slow = ...
print([round(v, 3) for v in slow])
print("loss:", loss(slow[-1]))
```

```python solution
slow = descend(0.0, 0.001, 10)
print([round(v, 3) for v in slow])
print("loss:", loss(slow[-1]))
```

```python check
_need("slow")
assert isinstance(slow, list) and len(slow) == 11, "`slow` should be a path of 11 values: `descend(0.0, 0.001, 10)`."
assert all(isinstance(v, (int, float, np.number)) for v in slow), "Every entry of `slow` should be a number. Call `descend(0.0, 0.001, 10)`."
assert abs(slow[0]) < 1e-12 and abs(slow[1] - 0.07475) < 1e-9, "`slow` should start at 0.0 and use a learning rate of 0.001: `descend(0.0, 0.001, 10)`."
_ref = [0.0]
for _ in range(10):
    _ref.append(_ref[-1] - 0.001 * float(np.mean(2 * (_ref[-1] * x - y) * x)))
assert np.allclose(slow, _ref), "After 10 steps `slow` should end near 0.699. Call `descend(0.0, 0.001, 10)`."
```

- hint: `descend` takes the start, the learning rate and the number of steps.
- hint: `slow = descend(0.0, 0.001, 10)`

> success: Every step goes the right way, but after ten of them `w` is at 0.7 and the loss is still 138. Nothing is broken. It would get there, after about 900 steps in place of ten.

## step: too-large

If small is slow, a large learning rate is tempting. Try 0.2: ten steps from 0.0 again, stored in `wild`.

```python starter
wild = ...
print([round(v, 2) for v in wild])
print("loss:", loss(wild[-1]))
```

```python solution
wild = descend(0.0, 0.2, 10)
print([round(v, 2) for v in wild])
print("loss:", loss(wild[-1]))
```

```python check
_need("wild")
assert isinstance(wild, list) and len(wild) == 11, "`wild` should be a path of 11 values: `descend(0.0, 0.2, 10)`."
assert all(isinstance(v, (int, float, np.number)) for v in wild), "Every entry of `wild` should be a number. Call `descend(0.0, 0.2, 10)`."
assert abs(wild[0]) < 1e-12 and abs(wild[1] - 14.95) < 1e-9, "`wild` should start at 0.0 and use a learning rate of 0.2: `descend(0.0, 0.2, 10)`."
_ref = [0.0]
for _ in range(10):
    _ref.append(_ref[-1] - 0.2 * float(np.mean(2 * (_ref[-1] * x - y) * x)))
assert np.allclose(wild, _ref), "After 10 steps `wild` should end near -5098. Call `descend(0.0, 0.2, 10)`."
```

- hint: The same call as before with another learning rate.
- hint: `wild = descend(0.0, 0.2, 10)`

> success: The first step jumps right over the valley and lands at 14.95, twice as far from the bottom as it started, on the other side. There the slope is twice as steep, so the next jump is twice as long. The distance doubles with every step: the run **diverges**, and the loss ends in the hundreds of millions.

## step: compare

Where is the line between slow, good and hopeless? Try a range of learning rates. For each one, take 20 steps from 0.0 and store the loss at the end of the path in the dictionary `results`, under the learning rate.

```python starter
rates = [0.001, 0.01, 0.05, 0.1, 0.13, 0.14, 0.2]
results = {}
for lr in rates:
    results[lr] = ...
    print(lr, results[lr])
```

```python solution
rates = [0.001, 0.01, 0.05, 0.1, 0.13, 0.14, 0.2]
results = {}
for lr in rates:
    results[lr] = loss(descend(0.0, lr, 20)[-1])
    print(lr, results[lr])
```

```python check
_need("results")
assert isinstance(results, dict), "`results` should be a dictionary with one entry for each learning rate."
assert set(results) == {0.001, 0.01, 0.05, 0.1, 0.13, 0.14, 0.2}, "`results` should have the seven learning rates of `rates` as its keys. Inside the loop: `results[lr] = loss(descend(0.0, lr, 20)[-1])`."
assert all(isinstance(v, (int, float, np.number)) for v in results.values()), "Every value of `results` should be a number: the loss at the end of the path, `loss(descend(0.0, lr, 20)[-1])`."
_want = {}
for _lr in results:
    _w = 0.0
    for _ in range(20):
        _w = _w - _lr * float(np.mean(2 * (_w * x - y) * x))
    _want[_lr] = float(np.mean((_w * x - y) ** 2))
assert all(np.isclose(results[k], _want[k], rtol=1e-6) for k in _want), "Each value should be the loss after 20 steps from 0.0 with that learning rate: `loss(descend(0.0, lr, 20)[-1])`."
```

- hint: `descend(0.0, lr, 20)` is the path, and `[-1]` takes its last value. Store the loss at that value.
- hint: `results[lr] = loss(descend(0.0, lr, 20)[-1])`

> success: 0.05 and 0.1 both reach the best loss, 0.08. At 0.01 the run is nearly there, and at 0.001 it is still far away. At 0.13 the path still jumps from side to side, but the jumps shrink. At 0.14 they grow. The limit lies between those two, and it depends on how sharply the valley bends.

## recap

**Gradient descent** in one dimension is one line, repeated:

```python
w = w - lr * slope(w)
```

The **learning rate** `lr` decides how it goes:

- too small, and every step is right but the run takes forever;
- too large, and every step jumps over the valley and lands further away than it started;
- in between, the loss curve falls steeply and then goes flat.

For a real network nobody can work out the limit in advance. People try a few learning rates, a factor of 3 or 10 apart, and keep the largest one that does not blow up. Typical values are small, such as 0.001, and many training runs lower the learning rate as they go.

Next: a line has two parameters, and the slope becomes a gradient.
