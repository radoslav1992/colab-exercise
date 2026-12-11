---
title: The sampling loop
summary: Start from pure noise, take every step back, last to first, and watch new points appear where the data was.
minutes: 9
level: Advanced
concepts: sampling, reverse process, generation, DDPM
---

Everything is in place: a schedule, a predictor of the noise, and a step that goes from `t` to `t - 1`. This lesson joins them into the loop that generates.

The loop starts from pure noise, random numbers that have nothing to do with the data. It takes the step back a hundred times, from the last step to the first. What comes out are new points that lie where the data lies. An image generator makes a picture this way.

The setup holds the finished pieces of the earlier lessons: the data (1000 points around 2), the schedule, `ideal_noise` and `denoise_step`. `ideal_noise` is a formula that stands in for the trained network of a real system. `show` prints a cloud as one row, from -4 on the left to 4 on the right. The end of the setup, from `centres` on, is for the last step of this lesson.

```python setup
import numpy as np

rng = np.random.default_rng(0)
data_mean, data_std = 2.0, 0.5
data = data_mean + data_std * rng.standard_normal(1000)

T = 100
betas = np.linspace(0.0001, 0.1, T)
alphas = 1 - betas
alpha_bar = np.cumprod(alphas)


def ideal_noise(x_t, t):
    """The best possible prediction of the noise in x_t, for the data above."""
    ab = alpha_bar[t]
    return np.sqrt(1 - ab) * (x_t - np.sqrt(ab) * data_mean) / (ab * data_std**2 + 1 - ab)


def denoise_step(x_t, t, eps_hat, rng):
    """One step back, from step t to step t - 1."""
    mean = (x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])
    if t == 0:
        return mean
    return mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)


def show(x, label=""):
    """Print points on the line from -4 to 4 as one row. A denser character means more points."""
    counts, _ = np.histogram(x, bins=40, range=(-4, 4))
    row = "".join(" .:-=+*#@"[int(np.ceil(8 * c / max(counts.max(), 1)))] for c in counts)
    print(f"{label:>10} |{row}|")


# For the last step: other data, two clumps at -2 and 2, with 30% of the points in the left one.
centres, shares, clump_std = np.array([-2.0, 2.0]), np.array([0.3, 0.7]), 0.3


def two_clump_noise(x_t, t):
    """The best possible prediction of the noise in x_t, for the two clumps."""
    ab = alpha_bar[t]
    var = ab * clump_std**2 + 1 - ab
    d = x_t[:, None] - np.sqrt(ab) * centres  # the distance to each clump's centre at step t
    w = shares * np.exp(-d**2 / (2 * var))  # how likely it is that the point belongs to each clump
    return np.sqrt(1 - ab) * (w * d).sum(axis=1) / w.sum(axis=1) / var
```

## step: pure-noise

Generation does not start from data. It starts where the forward process ends: at the last step the points were Gaussian noise with mean 0 and spread 1, whatever the data was. So that is what you draw.

Draw `x_start`: `n` numbers of pure Gaussian noise.

```python starter
n = 1000
x_start = ...
show(data, "data")
show(x_start, "start")
```

```python solution
n = 1000
x_start = rng.standard_normal(n)
show(data, "data")
show(x_start, "start")
```

```python check
_need("x_start")
assert isinstance(x_start, np.ndarray) and x_start.ndim == 1 and len(x_start) >= 500, "`x_start` should be an array of `n` random numbers: `rng.standard_normal(n)`."
assert abs(float(x_start.mean())) < 0.2 and abs(float(x_start.std()) - 1) < 0.15, "`x_start` should be pure Gaussian noise with mean 0 and spread 1: `rng.standard_normal(n)`. It should not be made from `data`."
```

- hint: The same call as for the noise in the earlier lessons, with `n` as the argument.
- hint: `x_start = rng.standard_normal(n)`

> success: Two rows that have nothing in common. The start is centred at 0 and wide. The data sits around 2 and is narrow.

## step: loop

Now go back through the steps. `range(T - 1, -1, -1)` counts down: 99, 98 and so on to 0.

Each pass does two things: ask the predictor which noise is in the points at step `t`, and take one step back with `denoise_step(x, t, eps_hat, rng)`. Fill in the two lines.

```python starter
x = x_start
show(x, "start")
for t in range(T - 1, -1, -1):
    eps_hat = ...
    x = ...
    if t % 20 == 0:
        show(x, f"t = {t}")
samples = x
show(data, "data")
```

```python solution
x = x_start
show(x, "start")
for t in range(T - 1, -1, -1):
    eps_hat = ideal_noise(x, t)
    x = denoise_step(x, t, eps_hat, rng)
    if t % 20 == 0:
        show(x, f"t = {t}")
samples = x
show(data, "data")
```

```python check
_need("samples")
assert isinstance(samples, np.ndarray) and samples.shape == x_start.shape, "`samples` should be the points after the loop, one for each point of `x_start`. Inside the loop: `eps_hat = ideal_noise(x, t)` and `x = denoise_step(x, t, eps_hat, rng)`."
assert abs(float(samples.mean()) - data_mean) < 0.5, "The samples should end up around 2, where the data is. Predict the noise of the current points, `ideal_noise(x, t)`, and step back from them: `x = denoise_step(x, t, eps_hat, rng)`."
assert abs(float(samples.mean()) - data_mean) < 0.15 and abs(float(samples.std()) - data_std) < 0.12, "The samples should have the mean and the spread of the data. Inside the loop: `eps_hat = ideal_noise(x, t)`, then `x = denoise_step(x, t, eps_hat, rng)`. Both use `x`, not `x_start`."
```

- hint: The predictor takes the current points and the step: `ideal_noise(x, t)`.
- hint: `eps_hat = ideal_noise(x, t)` and `x = denoise_step(x, t, eps_hat, rng)`

> success: Read the rows from top to bottom: the cloud moves to the right and tightens, a little with every step, and the last row looks like the data.

## step: compare

How close is the result? Measure the mean and the spread of `samples`, as `gen_mean` and `gen_std`.

```python starter
gen_mean = ...
gen_std = ...
print(f"data:      mean {data.mean():.2f}  spread {data.std():.2f}")
print(f"generated: mean {gen_mean:.2f}  spread {gen_std:.2f}")
print("generated points that are copies of a data point:", int(np.isin(samples, data).sum()))
```

```python solution
gen_mean = samples.mean()
gen_std = samples.std()
print(f"data:      mean {data.mean():.2f}  spread {data.std():.2f}")
print(f"generated: mean {gen_mean:.2f}  spread {gen_std:.2f}")
print("generated points that are copies of a data point:", int(np.isin(samples, data).sum()))
```

```python check
_need("gen_mean", "gen_std")
assert isinstance(gen_mean, (float, np.floating)) and isinstance(gen_std, (float, np.floating)), "`gen_mean` and `gen_std` should be two numbers: `samples.mean()` and `samples.std()`."
assert abs(float(gen_mean) - float(samples.mean())) < 1e-9, "`gen_mean` should be the mean of the generated points: `samples.mean()`."
assert abs(float(gen_std) - float(np.sqrt(samples.var()))) < 0.01, "`gen_std` should be the spread of the generated points: `samples.std()`."
```

- hint: An array has the methods `.mean()` and `.std()`.
- hint: `gen_mean = samples.mean()` and `gen_std = samples.std()`

> success: The mean and the spread are close to those of the data, within a few hundredths. And not one generated point is a copy of a data point. The loop did not look anything up: it made new points of the same kind.

## step: function

Make the loop a function, so that it can run with any predictor. `sample(n, predict, rng)` starts from `n` points of pure noise and returns the finished points. `predict` is a function that is called like `ideal_noise`: `predict(x, t)`.

```python starter
def sample(n, predict, rng):
    x = rng.standard_normal(n)
    for t in ...:
        x = ...
    return x

again = sample(1000, ideal_noise, rng)
print(f"generated: mean {again.mean():.2f}  spread {again.std():.2f}")
```

```python solution
def sample(n, predict, rng):
    x = rng.standard_normal(n)
    for t in range(T - 1, -1, -1):
        x = denoise_step(x, t, predict(x, t), rng)
    return x

again = sample(1000, ideal_noise, rng)
print(f"generated: mean {again.mean():.2f}  spread {again.std():.2f}")
```

```python check
_need("sample")
assert callable(sample), "`sample` should be a function: `def sample(n, predict, rng):`."
_seen = []

def _other(x, t):
    _seen.append(int(t))
    ab = alpha_bar[t]
    return np.sqrt(1 - ab) * (x + np.sqrt(ab)) / (ab * 0.16 + 1 - ab)

_out = sample(600, _other, np.random.default_rng(3))
assert _out is not None, "`sample` returns nothing yet. It ends with `return x`."
assert isinstance(_out, np.ndarray) and _out.shape == (600,), "`sample(n, predict, rng)` should return `n` points."
assert _seen, "`sample` should ask the predictor it is given: `predict(x, t)`, not `ideal_noise(x, t)`."
assert _seen == list(range(T - 1, -1, -1)), "`sample` should call `predict` once for each step, from the last to the first: `for t in range(T - 1, -1, -1):`."
assert abs(float(_out.mean()) + 1) < 0.15 and abs(float(_out.std()) - 0.4) < 0.1, "With a predictor for data around -1, the samples should end up around -1. Inside the loop: `x = denoise_step(x, t, predict(x, t), rng)`."
_seen.clear()
assert np.allclose(_out, sample(600, _other, np.random.default_rng(3))), "Draw all random numbers from the `rng` that is passed in: `rng.standard_normal(n)` at the start, and `rng` as the last argument of `denoise_step`."
```

- hint: The loop counts down with `range(T - 1, -1, -1)`. The predicted noise is `predict(x, t)`.
- hint: `for t in range(T - 1, -1, -1):` and `x = denoise_step(x, t, predict(x, t), rng)`

> success: Every call draws new noise and returns new points. This function, with a network as `predict` and a picture as `x`, is how DDPM generates.

## step: two-clumps

So far the loop has turned one bell curve into another, narrower one. Now give it something harder. Imagine other data: two clumps, one around -2 with 30% of the points and one around 2 with 70%. `two_clump_noise` in the setup is the best possible predictor for that data, again as a formula.

Nothing in `sample` changes. Generate 2000 points with the other predictor as `clumps`, and compute `left_share`: the share of them that is below 0. `np.mean(a < 0)` gives the share of the entries of `a` that are negative.

```python starter
clumps = ...
left_share = ...
show(clumps, "generated")
print(f"share in the left clump: {left_share:.2f}")
```

```python solution
clumps = sample(2000, two_clump_noise, rng)
left_share = np.mean(clumps < 0)
show(clumps, "generated")
print(f"share in the left clump: {left_share:.2f}")
```

```python check
_need("clumps", "left_share")
assert isinstance(clumps, np.ndarray) and clumps.ndim == 1 and len(clumps) >= 1000, "`clumps` should be 2000 generated points: `sample(2000, two_clump_noise, rng)`."
assert float(np.mean(np.abs(np.abs(clumps) - 2) < 1.2)) > 0.97 and float(np.mean(clumps < 0)) > 0.05, "The points should lie in two clumps, around -2 and around 2. Use the other predictor: `sample(2000, two_clump_noise, rng)`."
assert isinstance(left_share, (float, np.floating)), "`left_share` should be one number: `np.mean(clumps < 0)`."
assert abs(float(left_share) - float(np.mean(clumps < 0))) < 1e-9, "`left_share` should be the share of `clumps` below 0: `np.mean(clumps < 0)`."
assert 0.2 < float(left_share) < 0.4, "About 30% of the points should be in the left clump. Generate them with `sample(2000, two_clump_noise, rng)`."
```

- hint: `sample` takes the number of points, the predictor and `rng`. The predictor is `two_clump_noise`.
- hint: `clumps = sample(2000, two_clump_noise, rng)` and `left_share = np.mean(clumps < 0)`

> success: The same noise at the start, the same loop, and now two clumps, with about 30% of the points on the left. Everything the generator knows about the data is in the predictor. That is the part a real system has to learn.

## recap

A diffusion model, complete:

```python
def sample(n, predict, rng):
    x = rng.standard_normal(n)                         # pure noise
    for t in range(T - 1, -1, -1):                     # from the last step to the first
        x = denoise_step(x, t, predict(x, t), rng)     # predict the noise, take one step back
    return x
```

Over five lessons you wrote every part of it: the forward process that turns data into noise, the schedule and the jump, the training task of predicting the noise, the step back, and this loop. That is the DDPM method.

An image generator differs in scale, and in one part:

- Each point is a whole picture, hundreds of thousands of numbers in place of one. Many systems work on a compressed version of the picture.
- The predictor is a large neural network, trained on the task of the third lesson. Your two predictors were formulas, which exist only for data as simple as a bell curve or two clumps.
- The network often gets a text prompt, turned into numbers, as a further input next to `x` and `t`. That is how the words steer the picture.

The schedule, the jump, the loss, the step and the loop are what you wrote.

To see the missing part, open the Playground notebook "05 · Diffusion on toy data". It trains a small neural network to predict the noise for points in the plane, and then samples with the loop above.
