---
title: The noise schedule
summary: Give every step its own amount of noise, then jump from the data to any step with one formula.
minutes: 10
level: Advanced
concepts: noise schedule, alpha bar, cumulative product, forward process
---

In the last lesson every noise step used the same `beta`. A diffusion model uses a **noise schedule**: a list with one beta for each step, small at the start and larger at the end. The first steps hardly touch the data, and the last ones finish it off.

With a schedule comes a shortcut. To get the points at step 60 you do not have to walk through 60 steps. One formula jumps there from the clean data. Training depends on that jump: it needs noisy points at random steps, millions of times, and a loop for each of them would be far too slow.

You build the schedule, walk to one step the slow way, write the jump, and check that the two agree. The data is the cloud of 1000 points around 2 again, and `add_noise` is the single step from the last lesson.

```python setup
import numpy as np

rng = np.random.default_rng(0)
data = 2.0 + 0.5 * rng.standard_normal(1000)
T = 100  # the number of noise steps


def add_noise(x, beta, rng):
    """One noise step, from the last lesson."""
    return np.sqrt(1 - beta) * x + np.sqrt(beta) * rng.standard_normal(x.shape)


def show(x, label=""):
    """Print points on the line from -4 to 4 as one row. A denser character means more points."""
    counts, _ = np.histogram(x, bins=40, range=(-4, 4))
    row = "".join(" .:-=+*#@"[int(np.ceil(8 * c / max(counts.max(), 1)))] for c in counts)
    print(f"{label:>10} |{row}|")
```

## step: betas

The schedule of this course rises in a straight line from 0.0001 to 0.1 over `T` steps.

`np.linspace(start, stop, n)` gives `n` evenly spaced numbers from `start` to `stop`, both included: `np.linspace(0, 1, 5)` is 0, 0.25, 0.5, 0.75 and 1.

Make `betas`.

```python starter
betas = ...
print(len(betas), "steps")
print("first three:", betas[:3].round(4))
print("last three: ", betas[-3:].round(4))
```

```python solution
betas = np.linspace(0.0001, 0.1, T)
print(len(betas), "steps")
print("first three:", betas[:3].round(4))
print("last three: ", betas[-3:].round(4))
```

```python check
_need("betas")
assert isinstance(betas, np.ndarray), "`betas` should be a NumPy array: `np.linspace(0.0001, 0.1, T)`."
assert betas.shape == (T,), "`betas` should have `T` entries, one for each step. The third argument of `np.linspace` is `T`."
assert abs(float(betas[0]) - 0.0001) < 1e-12 and abs(float(betas[-1]) - 0.1) < 1e-12, "`betas` should start at 0.0001 and end at 0.1: `np.linspace(0.0001, 0.1, T)`."
assert np.allclose(betas, np.linspace(0.0001, 0.1, T), atol=1e-12), "`betas` should rise evenly: `np.linspace(0.0001, 0.1, T)`."
```

- hint: Three arguments: where to start, where to stop, how many numbers.
- hint: `betas = np.linspace(0.0001, 0.1, T)`

> success: Python counts from 0, so `betas[0]` belongs to the first noise step and `betas[99]` to the last. The first step adds almost nothing. The last one adds as much as every step of the last lesson did.

## step: alpha-bar

Two more lists come out of the betas.

`alphas` is `1 - betas`. A step multiplies each point by $\sqrt{\alpha}$, so alpha says how much the step keeps.

After several steps, a point has been multiplied by $\sqrt{\alpha}$ of every step so far. That is the square root of the product of those alphas. The running product has its own name, **alpha bar**, written $\bar\alpha_t$:

$$\bar\alpha_t = \alpha_0 \cdot \alpha_1 \cdots \alpha_t$$

`np.cumprod(a)` gives all the running products at once: `np.cumprod([2, 3, 4])` is 2, 6 and 24. Compute `alphas` and `alpha_bar`.

```python starter
alphas = ...
alpha_bar = ...
for t in (0, 9, 29, 59, 99):
    print(f"t = {t:2}   alpha_bar = {alpha_bar[t]:.4f}")
```

```python solution
alphas = 1 - betas
alpha_bar = np.cumprod(alphas)
for t in (0, 9, 29, 59, 99):
    print(f"t = {t:2}   alpha_bar = {alpha_bar[t]:.4f}")
```

```python check
_need("alphas", "alpha_bar")
_b = np.linspace(0.0001, 0.1, T)
assert isinstance(alphas, np.ndarray) and alphas.shape == (T,), "`alphas` should be an array with one number for each step: `1 - betas`."
assert np.allclose(alphas, 1 - _b, atol=1e-12), "`alphas` should be `1 - betas`."
assert isinstance(alpha_bar, np.ndarray) and alpha_bar.shape == (T,), "`alpha_bar` should be an array with one number for each step: `np.cumprod(alphas)`."
assert not np.allclose(alpha_bar, np.cumsum(1 - _b)), "`alpha_bar` is a running product, not a running sum: use `np.cumprod`, not `np.cumsum`."
assert np.allclose(alpha_bar, np.cumprod(1 - _b), atol=1e-12), "`alpha_bar` should be the running product of the alphas: `np.cumprod(alphas)`."
```

- hint: `alphas` is one subtraction. `alpha_bar` is `np.cumprod` of it.
- hint: `alphas = 1 - betas` and `alpha_bar = np.cumprod(alphas)`

> success: `alpha_bar` falls from 0.9999 to 0.0056. It tells you how much of the data is left at each step: `alpha_bar[t]` covers the steps 0 to `t`, and its square root is the factor on the data, which you worked out for 60 equal steps in the last lesson.

## step: step-by-step

First the slow way, to have something to compare with. Walk the data to step `t = 29`: that is 30 noise steps, with `betas[0]`, `betas[1]` and so on up to `betas[29]`.

Fill in the line inside the loop. `add_noise(x, beta, rng)` does one step.

```python starter
t = 29
x = data
for s in range(t + 1):
    x = ...
x_slow = x
print("mean", x_slow.mean().round(3), " spread", x_slow.std().round(3))
```

```python solution
t = 29
x = data
for s in range(t + 1):
    x = add_noise(x, betas[s], rng)
x_slow = x
print("mean", x_slow.mean().round(3), " spread", x_slow.std().round(3))
```

```python check
_need("x_slow")
assert isinstance(x_slow, np.ndarray) and x_slow.shape == data.shape, "`x_slow` should be the points after the loop: an array as long as `data`. Inside the loop: `x = add_noise(x, betas[s], rng)`."
_ab = np.cumprod(1 - np.linspace(0.0001, 0.1, T))[29]
assert abs(float(x_slow.mean()) - np.sqrt(_ab) * float(data.mean())) < 0.1, "The mean after these 30 steps should be about 1.58. Each step uses its own beta and starts from the result of the step before: `x = add_noise(x, betas[s], rng)`."
assert abs(float(x_slow.std()) - np.sqrt(_ab * float(data.var()) + 1 - _ab)) < 0.08, "The spread after these 30 steps should be about 0.72. Inside the loop: `x = add_noise(x, betas[s], rng)`."
```

- hint: The beta of step `s` is `betas[s]`.
- hint: `x = add_noise(x, betas[s], rng)`

> success: Thirty steps, thirty draws of noise. The cloud has moved from 2 towards 0 and has widened.

## step: jump

Now the shortcut. Every step shrinks the point and adds Gaussian noise. Shrunk Gaussian noise plus more Gaussian noise is Gaussian noise again, only with a larger variance. So the result of many steps is the data, shrunk once, plus one helping of noise:

$$x_t = \sqrt{\bar\alpha_t}\; x_0 + \sqrt{1 - \bar\alpha_t}\; \varepsilon$$

$x_0$ is the clean data, $x_t$ the points at step $t$, and $\varepsilon$ one draw of Gaussian noise with spread 1. The squared weights add up to 1 again, as they did for a single step.

Write `jump(x0, t, noise)`. It returns the points at step `t`. The noise comes in as an argument: the next lesson needs to know which noise was used.

```python starter
def jump(x0, t, noise):
    return ...

print(jump(np.array([2.0]), 29, np.array([0.0])).round(3))
print(jump(np.array([2.0]), 29, np.array([1.0])).round(3))
```

```python solution
def jump(x0, t, noise):
    return np.sqrt(alpha_bar[t]) * x0 + np.sqrt(1 - alpha_bar[t]) * noise

print(jump(np.array([2.0]), 29, np.array([0.0])).round(3))
print(jump(np.array([2.0]), 29, np.array([1.0])).round(3))
```

```python check
_need("jump")
assert callable(jump), "`jump` should be a function: `def jump(x0, t, noise):`."
_ab = np.cumprod(1 - np.linspace(0.0001, 0.1, T))
_x = np.array([2.0, -1.0, 0.5])
_e = np.array([1.0, 0.0, -2.0])
_out = jump(_x, 29, _e)
assert _out is not None, "`jump` returns nothing yet: `return np.sqrt(alpha_bar[t]) * x0 + np.sqrt(1 - alpha_bar[t]) * noise`."
assert isinstance(_out, np.ndarray) and _out.shape == _x.shape, "`jump(x0, t, noise)` should return an array of the shape of `x0`."
assert np.allclose(jump(_x, 29, np.zeros(3)), np.sqrt(_ab[29]) * _x), "Without noise, `jump` should return `x0` times `np.sqrt(alpha_bar[t])`."
assert np.allclose(_out, np.sqrt(_ab[29]) * _x + np.sqrt(1 - _ab[29]) * _e), "The noise is multiplied by `np.sqrt(1 - alpha_bar[t])`: `np.sqrt(alpha_bar[t]) * x0 + np.sqrt(1 - alpha_bar[t]) * noise`."
assert all(np.allclose(jump(_x, _t, _e), np.sqrt(_ab[_t]) * _x + np.sqrt(1 - _ab[_t]) * _e) for _t in (0, 60, 99)), "`jump` should work for every step: use `alpha_bar[t]` with the argument `t`."
```

- hint: The formula has two weights: `np.sqrt(alpha_bar[t])` for `x0` and `np.sqrt(1 - alpha_bar[t])` for the noise.
- hint: `return np.sqrt(alpha_bar[t]) * x0 + np.sqrt(1 - alpha_bar[t]) * noise`

> success: At step 29 a point at 2 has shrunk to 1.6. Noise of 1 moves it by 0.6, to 2.2.

## step: agree

Does the jump give the same cloud as the 30 small steps? Draw one array of noise, jump with it from `data` to step `t`, and compare.

```python starter
noise = ...
x_fast = ...
print("step by step: mean", x_slow.mean().round(3), " spread", x_slow.std().round(3))
print("one jump:     mean", x_fast.mean().round(3), " spread", x_fast.std().round(3))
```

```python solution
noise = rng.standard_normal(data.shape)
x_fast = jump(data, t, noise)
print("step by step: mean", x_slow.mean().round(3), " spread", x_slow.std().round(3))
print("one jump:     mean", x_fast.mean().round(3), " spread", x_fast.std().round(3))
```

```python check
_need("noise", "x_fast")
assert isinstance(noise, np.ndarray) and noise.shape == data.shape, "`noise` should have one number for each data point: `rng.standard_normal(data.shape)`."
assert abs(float(noise.mean())) < 0.15 and abs(float(noise.std()) - 1) < 0.15, "`noise` should be Gaussian noise with mean 0 and spread 1: `rng.standard_normal(data.shape)`."
_ab = np.cumprod(1 - np.linspace(0.0001, 0.1, T))[29]
assert isinstance(x_fast, np.ndarray) and x_fast.shape == data.shape, "`x_fast` should be an array as long as `data`: `jump(data, t, noise)`."
assert np.allclose(x_fast, np.sqrt(_ab) * data + np.sqrt(1 - _ab) * noise), "`x_fast` should be the jump from `data` to step 29 with your `noise`: `jump(data, t, noise)`."
```

- hint: The noise is drawn as in the last lesson: `rng.standard_normal(data.shape)`.
- hint: `noise = rng.standard_normal(data.shape)` and `x_fast = jump(data, t, noise)`

> success: The single points differ, because the noise differs. The clouds agree: a mean of about 1.58 and a spread of about 0.72 both times, up to the chance of the draw. One multiplication and one addition did the work of 30 steps.

## step: last-step

The schedule has to be long enough to leave nothing of the data. Jump to the last step, `T - 1`, and look.

The starter prints the cloud at a few steps on the way. Compute `x_last`.

```python starter
show(data, "data")
for s in (9, 29, 59):
    show(jump(data, s, noise), f"t = {s}")
x_last = ...
show(x_last, f"t = {T - 1}")
print("factor on the data:", np.sqrt(alpha_bar[T - 1]).round(3))
print("mean", x_last.mean().round(2), " spread", x_last.std().round(2))
```

```python solution
show(data, "data")
for s in (9, 29, 59):
    show(jump(data, s, noise), f"t = {s}")
x_last = jump(data, T - 1, noise)
show(x_last, f"t = {T - 1}")
print("factor on the data:", np.sqrt(alpha_bar[T - 1]).round(3))
print("mean", x_last.mean().round(2), " spread", x_last.std().round(2))
```

```python check
_need("x_last")
assert isinstance(x_last, np.ndarray) and x_last.shape == data.shape, "`x_last` should be an array as long as `data`: `jump(data, T - 1, noise)`."
assert abs(float(x_last.mean())) < 0.35, "At the last step the mean should be close to 0. Jump to step `T - 1`: `jump(data, T - 1, noise)`."
assert abs(float(x_last.std()) - 1) < 0.12, "At the last step the spread should be close to 1: `jump(data, T - 1, noise)`."
```

- hint: The last step is `T - 1`, because the steps are numbered from 0.
- hint: `x_last = jump(data, T - 1, noise)`

> success: The factor on the data is 0.075: less than a tenth of each point is still data. The last cloud is almost pure noise, with mean near 0 and spread near 1, whatever the data was. Sampling will rely on that: it starts from pure noise.

## recap

A noise schedule and the three lists that belong to it:

```python
betas = np.linspace(0.0001, 0.1, T)   # how much noise each step adds
alphas = 1 - betas                    # how much each step keeps
alpha_bar = np.cumprod(alphas)        # how much is left after the steps 0 to t

def jump(x0, t, noise):
    return np.sqrt(alpha_bar[t]) * x0 + np.sqrt(1 - alpha_bar[t]) * noise
```

- `alpha_bar` falls from nearly 1 to nearly 0: the data fades and the noise takes over.
- The jump gives the same cloud as the small steps, in one line and for any step.
- At the last step almost nothing but noise is left.

The DDPM paper used 1000 steps with betas from 0.0001 to 0.02. Later systems use other curves and fewer steps. The three lists and the jump are the same in all of them.

Next: the task a diffusion model is trained on. Given a noisy point and its step, say which noise is in it.
