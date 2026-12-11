---
title: Adding noise
summary: The first half of a diffusion model: mix data with Gaussian noise, step by step, until none of it is left.
minutes: 9
level: Intermediate
concepts: Gaussian noise, forward process, variance
---

Image generators such as Stable Diffusion are **diffusion models**. A diffusion model has two halves. The first half destroys: it takes a picture and adds noise, a little at a time, until only noise is left. The second half is learned: it goes the other way and makes a picture out of noise.

Destroying is the easy half, and you write it in this lesson. It is called the **forward process**.

A picture is a list of numbers, one brightness for each pixel. To keep the data small enough to print, the "pictures" of this course have one number each: a picture is a point on a line. `data` holds 1000 such points, gathered around 2. A real system does to every pixel what you do here to one number.

You need NumPy arrays and its seeded random numbers. `show(x, label)` prints a cloud of points as one row of characters. The row runs from -4 on the left to 4 on the right, and a denser character means more points at that place.

```python setup
import numpy as np

rng = np.random.default_rng(0)
data = 2.0 + 0.5 * rng.standard_normal(1000)
beta = 0.1


def show(x, label=""):
    """Print points on the line from -4 to 4 as one row. A denser character means more points."""
    counts, _ = np.histogram(x, bins=40, range=(-4, 4))
    row = "".join(" .:-=+*#@"[int(np.ceil(8 * c / max(counts.max(), 1)))] for c in counts)
    print(f"{label:>10} |{row}|")
```

## step: noise

The noise of a diffusion model is **Gaussian**: random numbers from the bell curve, with mean 0 and standard deviation 1. Most of them lie between -1 and 1, and almost all between -3 and 3.

`rng.standard_normal(n)` draws `n` such numbers. Instead of a count you can give a shape: `rng.standard_normal(data.shape)` draws one number for each point of `data`.

Draw `noise`, one number for each data point.

```python starter
noise = ...
show(data, "data")
show(noise, "noise")
print("noise: mean", noise.mean().round(2), " spread", noise.std().round(2))
```

```python solution
noise = rng.standard_normal(data.shape)
show(data, "data")
show(noise, "noise")
print("noise: mean", noise.mean().round(2), " spread", noise.std().round(2))
```

```python check
_need("noise")
assert isinstance(noise, np.ndarray), "`noise` should be a NumPy array: `rng.standard_normal(data.shape)`."
assert noise.shape == data.shape, "`noise` should have one number for each data point. Give the shape: `rng.standard_normal(data.shape)`."
assert abs(float(noise.mean())) < 0.15 and abs(float(noise.std()) - 1) < 0.15, "`noise` should have mean 0 and spread 1. Draw it with `rng.standard_normal(data.shape)`, not with `rng.random`."
```

- hint: The function is `rng.standard_normal`, and its argument is the shape of `data`.
- hint: `noise = rng.standard_normal(data.shape)`

> success: Two clouds. The data is narrow and sits around 2. The noise is wide and sits around 0. "Spread" here is the standard deviation, `.std()`: about 0.5 for the data and about 1 for the noise.

## step: one-step

One noise step mixes the two:

$$x_1 = \sqrt{1 - \beta}\; x + \sqrt{\beta}\; \varepsilon$$

Here $x$ is the data, $\varepsilon$ (epsilon) is the noise, and $\beta$ (beta) is a small number between 0 and 1 that says how much noise the step adds. In this lesson `beta` is 0.1. The data is multiplied by $\sqrt{0.9}$, about 0.95, so every point moves a little towards 0. The noise is multiplied by $\sqrt{0.1}$, about 0.32. Why square roots? The last step of this lesson answers that.

`np.sqrt(a)` is the square root. Compute `x1` from `data`, `noise` and `beta`.

```python starter
x1 = ...
show(data, "data")
show(x1, "one step")
print("mean", x1.mean().round(2), " spread", x1.std().round(2))
```

```python solution
x1 = np.sqrt(1 - beta) * data + np.sqrt(beta) * noise
show(data, "data")
show(x1, "one step")
print("mean", x1.mean().round(2), " spread", x1.std().round(2))
```

```python check
_need("x1")
assert isinstance(x1, np.ndarray) and x1.shape == data.shape, "`x1` should be an array with one number for each data point: `np.sqrt(1 - beta) * data + np.sqrt(beta) * noise`."
assert not np.allclose(x1, (1 - beta) * data + beta * noise), "Take the square root of both weights: `np.sqrt(1 - beta)` for the data and `np.sqrt(beta)` for the noise."
assert not np.allclose(x1, np.sqrt(beta) * data + np.sqrt(1 - beta) * noise), "The weights are the wrong way round: the data gets `np.sqrt(1 - beta)` and the noise gets `np.sqrt(beta)`."
assert np.allclose(x1, np.sqrt(1 - beta) * data + np.sqrt(beta) * noise), "`x1` should be `np.sqrt(1 - beta) * data + np.sqrt(beta) * noise`."
```

- hint: Two products, added: the data times `np.sqrt(1 - beta)`, and the noise times `np.sqrt(beta)`.
- hint: `x1 = np.sqrt(1 - beta) * data + np.sqrt(beta) * noise`

> success: The cloud has moved a little to the left and is a little wider: the mean fell from about 1.98 to about 1.87. One step does not do much.

## step: function

The step is going to be repeated, so make it a function. `add_noise(x, beta, rng)` draws fresh noise for the points in `x` from the generator `rng` and returns the mix.

```python starter
def add_noise(x, beta, rng):
    noise = ...
    return ...

x1 = add_noise(data, beta, rng)
print("mean", x1.mean().round(2), " spread", x1.std().round(2))
```

```python solution
def add_noise(x, beta, rng):
    noise = rng.standard_normal(x.shape)
    return np.sqrt(1 - beta) * x + np.sqrt(beta) * noise

x1 = add_noise(data, beta, rng)
print("mean", x1.mean().round(2), " spread", x1.std().round(2))
```

```python check
_need("add_noise")
assert callable(add_noise), "`add_noise` should be a function: `def add_noise(x, beta, rng):`."
_x = np.full(data.shape, 10.0)
_out = add_noise(_x, 0.5, np.random.default_rng(1))
assert _out is not None, "`add_noise` returns nothing yet. End it with `return np.sqrt(1 - beta) * x + np.sqrt(beta) * noise`."
assert isinstance(_out, np.ndarray) and _out.shape == _x.shape, "`add_noise(x, beta, rng)` should return an array of the shape of `x`. Draw the noise with `rng.standard_normal(x.shape)`."
assert float(_out.std()) > 0.01, "Every point should get its own noise: `noise = rng.standard_normal(x.shape)`."
assert np.allclose(add_noise(_x, 0.0, np.random.default_rng(1)), _x), "With `beta = 0` nothing should change. Use the arguments `x` and `beta`, not `data` and 0.1."
assert abs(float(_out.mean()) - np.sqrt(0.5) * 10) < 0.1 and abs(float(_out.std()) - np.sqrt(0.5)) < 0.08, "For points at 10 and `beta = 0.5`, the result should have mean 7.07 and spread 0.71: `np.sqrt(1 - beta) * x + np.sqrt(beta) * noise`."
assert np.allclose(_out, add_noise(_x, 0.5, np.random.default_rng(1))), "Draw the noise from the `rng` that is passed in, and draw it once: `noise = rng.standard_normal(x.shape)`."
assert np.all(_x == 10.0), "`add_noise` should not change the array it is given. Return a new one."
```

- hint: The noise has the shape of `x`: `rng.standard_normal(x.shape)`. The return line is the formula of the last step, with `x` in place of `data`.
- hint: `noise = rng.standard_normal(x.shape)` and then `return np.sqrt(1 - beta) * x + np.sqrt(beta) * noise`

## step: many-steps

Now repeat the step 60 times. Each step starts from the result of the step before, and draws new noise.

Fill in the line inside the loop.

```python starter
steps = 60
x = data
show(x, "data")
for step in range(1, steps + 1):
    x = ...
    if step in (5, 20, 60):
        show(x, f"{step} steps")
noisy = x
print("mean", noisy.mean().round(2), " spread", noisy.std().round(2))
```

```python solution
steps = 60
x = data
show(x, "data")
for step in range(1, steps + 1):
    x = add_noise(x, beta, rng)
    if step in (5, 20, 60):
        show(x, f"{step} steps")
noisy = x
print("mean", noisy.mean().round(2), " spread", noisy.std().round(2))
```

```python check
_need("noisy")
assert isinstance(noisy, np.ndarray) and noisy.shape == data.shape, "`noisy` should be the points after the last step: an array as long as `data`. Inside the loop: `x = add_noise(x, beta, rng)`."
assert abs(float(noisy.mean())) < 0.3, "After 60 steps the mean should be close to 0. Each step should start from the result of the step before: `x = add_noise(x, beta, rng)`, not `add_noise(data, beta, rng)`."
assert abs(float(noisy.std()) - 1) < 0.15, "After 60 steps the spread should be close to 1. Inside the loop: `x = add_noise(x, beta, rng)`."
```

- hint: Call `add_noise` on `x` and store the result in `x` again.
- hint: `x = add_noise(x, beta, rng)`

> success: The cloud drifts to the middle and widens. After 60 steps it looks like the noise of the first step: mean close to 0, spread close to 1. Nothing in the last row tells you that the data was around 2.

## step: whats-left

How much of the data is still in `noisy`? Each step multiplies what is there by $\sqrt{1 - \beta}$. After 60 steps, the original points have been multiplied by that number 60 times.

`a ** n` is `a` to the power of `n`. Compute `left`: the factor that the data has been multiplied by after all `steps` steps.

```python starter
left = ...
print("factor on the data:    ", round(float(left), 4))
print("data mean times factor:", round(float(left * data.mean()), 3))
print("mean of noisy:         ", round(float(noisy.mean()), 3))
```

```python solution
left = np.sqrt(1 - beta) ** steps
print("factor on the data:    ", round(float(left), 4))
print("data mean times factor:", round(float(left * data.mean()), 3))
print("mean of noisy:         ", round(float(noisy.mean()), 3))
```

```python check
_need("left")
assert isinstance(left, (float, np.floating)), "`left` should be one number: `np.sqrt(1 - beta) ** steps`."
assert abs(float(left) - 0.9 ** 60) > 1e-9, "Each step multiplies the data by `np.sqrt(1 - beta)`, not by `1 - beta`. Use `np.sqrt(1 - beta) ** steps`."
assert abs(float(left) - 0.9 ** 30) < 1e-9, "`left` should be `np.sqrt(1 - beta)` to the power of `steps`: `np.sqrt(1 - beta) ** steps`."
```

- hint: One step multiplies by `np.sqrt(1 - beta)`. Sixty steps multiply by that number to the power of 60.
- hint: `left = np.sqrt(1 - beta) ** steps`

> success: About 0.04. Each point of `noisy` is four percent data and the rest noise, and the mean of `noisy` is what that factor leaves of the data's mean, give or take a little noise. After another 60 steps the factor would be 0.002.

## step: spread

Why the square roots? Because of how spreads combine. The **variance** of a cloud is its spread squared: `x.var()`. When you mix two independent things as `a * x + b * noise`, the variance of the mix is `a**2` times the variance of `x`, plus `b**2` times the variance of the noise.

Here `a**2` is $1 - \beta$, `b**2` is $\beta$, and the variance of the noise is 1. So for one step:

$$\text{variance after} = (1 - \beta) \cdot \text{variance before} + \beta$$

Write that as a function `variance_after(var, beta)`.

```python starter
def variance_after(var, beta):
    return ...

for var in (0.25, 1.0, 4.0):
    print(var, "->", round(variance_after(var, beta), 3))
print("one step on the data, predicted:", round(float(variance_after(data.var(), beta)), 3))
print("one step on the data, measured: ", round(float(add_noise(data, beta, rng).var()), 3))
```

```python solution
def variance_after(var, beta):
    return (1 - beta) * var + beta

for var in (0.25, 1.0, 4.0):
    print(var, "->", round(variance_after(var, beta), 3))
print("one step on the data, predicted:", round(float(variance_after(data.var(), beta)), 3))
print("one step on the data, measured: ", round(float(add_noise(data, beta, rng).var()), 3))
```

```python check
_need("variance_after")
assert callable(variance_after), "`variance_after` should be a function: `def variance_after(var, beta):`."
_v = variance_after(1.0, 0.1)
assert isinstance(_v, (int, float, np.floating)), "`variance_after` should return a number: `return (1 - beta) * var + beta`."
assert abs(_v - 1) < 1e-9, "A variance of 1 should stay 1: `(1 - beta) * var + beta`."
assert abs(variance_after(0.25, 0.1) - 0.325) < 1e-9, "`variance_after(0.25, 0.1)` should be 0.9 times 0.25 plus 0.1, which is 0.325: `return (1 - beta) * var + beta`."
assert abs(variance_after(4.0, 0.5) - 2.5) < 1e-9, "`variance_after` should use its arguments: for a variance of 4 and `beta = 0.5` the answer is 2.5."
```

- hint: Translate the formula: `(1 - beta)` times `var`, plus `beta`.
- hint: `return (1 - beta) * var + beta`

> success: A variance of 1 stays 1, because the two weights, squared, add up to 1. Any other variance moves towards 1 with every step. So the cloud never blows up and never shrinks to a point, however many steps you take: it settles at spread 1.

## recap

The forward process of a diffusion model:

```python
def add_noise(x, beta, rng):
    noise = rng.standard_normal(x.shape)
    return np.sqrt(1 - beta) * x + np.sqrt(beta) * noise
```

- One step shrinks every point a little towards 0 and adds a little Gaussian noise.
- Repeated, it wipes the data out: after 60 steps with `beta = 0.1`, a point is four percent data and the rest noise.
- The square roots keep the spread in check: the squared weights add up to 1, so the variance settles at 1. Adding noise without shrinking the data would let the spread grow without end.

This is the forward process of DDPM, the method that modern image generators grew out of. A real system applies it to every pixel of a picture, and it does not use the same `beta` at every step.

Next: a list of betas, one per step, and a formula that jumps to any step in one go.
