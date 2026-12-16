---
title: Predicting the noise
summary: Build the training task of a diffusion model: from a noisy point and its step, predict the noise, and score the answer.
minutes: 10
level: Advanced
concepts: noise prediction, training example, mean squared error, least squares
---

Adding noise destroys data. To create data, a diffusion model has to go the other way, and for that it needs one skill: look at a noisy point and say which noise is in it. Whoever knows the noise can take it out.

That skill is trained, and this lesson builds the **training task**: examples made of a noisy point, its step and the noise that was added, and a loss that scores a predictor, the mean squared error.

In an image generator the predictor is a large neural network, trained on this loss by gradient descent for weeks. A network does not fit into a lesson that runs in your browser. But the data here is simple, a bell curve with mean `data_mean` and spread `data_std`, and for such data the best possible predictor is a formula of one line. You write it, and then you find it a second time by fitting it to examples. The examples and the loss are those of the real method.

The schedule and `jump` are the ones from the last lesson.

```python setup
import numpy as np

rng = np.random.default_rng(0)
data_mean, data_std = 2.0, 0.5
data = data_mean + data_std * rng.standard_normal(1000)

T = 100
betas = np.linspace(0.0001, 0.1, T)
alphas = 1 - betas
alpha_bar = np.cumprod(alphas)


def jump(x0, t, noise):
    """From the clean points x0 straight to step t."""
    return np.sqrt(alpha_bar[t]) * x0 + np.sqrt(1 - alpha_bar[t]) * noise
```

## step: one-example

A training example takes three moves: take a data point `x0`, choose a step `t`, and draw noise `eps` (for $\varepsilon$, epsilon). Then jump: `x_t` is the noisy point.

The model is shown `x_t` and `t`. The answer it should give is `eps`.

`rng.standard_normal()` without an argument draws a single number. Draw `eps` and compute `x_t` with `jump`.

```python starter
x0 = data[0]
t = 40
eps = ...
x_t = ...
print("the model sees:   x_t =", round(float(x_t), 3), " t =", t)
print("it should answer: eps =", round(float(eps), 3))
```

```python solution
x0 = data[0]
t = 40
eps = rng.standard_normal()
x_t = jump(x0, t, eps)
print("the model sees:   x_t =", round(float(x_t), 3), " t =", t)
print("it should answer: eps =", round(float(eps), 3))
```

```python check
_need("x0", "t", "eps", "x_t")
assert isinstance(eps, (float, np.floating)), "`eps` should be one random number: `rng.standard_normal()`."
assert isinstance(x_t, (float, np.floating)), "`x_t` should be one number, the noisy point: `jump(x0, t, eps)`."
assert isinstance(t, (int, np.integer)) and 0 <= t < T, "`t` should be a whole number from 0 to `T - 1`. The starter has `t = 40`."
assert abs(float(x_t) - (np.sqrt(alpha_bar[t]) * float(x0) + np.sqrt(1 - alpha_bar[t]) * float(eps))) < 1e-9, "`x_t` should be the jump from `x0` to step `t` with your `eps`: `jump(x0, t, eps)`."
```

- hint: `eps` is one draw: `rng.standard_normal()`. Then `jump` takes the clean point, the step and the noise.
- hint: `eps = rng.standard_normal()` and `x_t = jump(x0, t, eps)`

> success: One training example. The model never sees `x0` or `eps`. It has to work out the noise from where the point lies and from how noisy step 40 is.

## step: batch

Training uses many examples at once. Make one for every data point, each with its own random step and its own noise.

`rng.integers(0, T, size=5)` draws five whole numbers from 0 to `T - 1`. And `jump` already works for many points: when `t` is an array, `alpha_bar[t]` picks one value for each point.

Draw `ts`, a random step for each of the `n` points, and `noise`, a Gaussian number for each.

```python starter
n = len(data)
ts = ...
noise = ...
noisy = jump(data, ts, noise)
print("steps:", ts[:5])
print("noisy:", noisy[:5].round(2))
print("noise:", noise[:5].round(2))
```

```python solution
n = len(data)
ts = rng.integers(0, T, size=n)
noise = rng.standard_normal(n)
noisy = jump(data, ts, noise)
print("steps:", ts[:5])
print("noisy:", noisy[:5].round(2))
print("noise:", noise[:5].round(2))
```

```python check
_need("ts", "noise", "noisy")
assert isinstance(ts, np.ndarray) and ts.shape == data.shape, "`ts` should be an array with one step for each data point: `rng.integers(0, T, size=n)`."
assert np.issubdtype(ts.dtype, np.integer), "The steps in `ts` should be whole numbers: `rng.integers(0, T, size=n)`."
assert ts.min() >= 0 and ts.max() < T, "The steps in `ts` should run from 0 to `T - 1`: `rng.integers(0, T, size=n)`."
assert len(set(ts.tolist())) > 20, "Every point should get its own random step: `rng.integers(0, T, size=n)`."
assert isinstance(noise, np.ndarray) and noise.shape == data.shape, "`noise` should be an array with one number for each data point: `rng.standard_normal(n)`."
assert abs(float(noise.mean())) < 0.15 and abs(float(noise.std()) - 1) < 0.15, "`noise` should be Gaussian noise with mean 0 and spread 1: `rng.standard_normal(n)`."
assert isinstance(noisy, np.ndarray) and np.allclose(noisy, np.sqrt(alpha_bar[ts]) * data + np.sqrt(1 - alpha_bar[ts]) * noise), "`noisy` should be `jump(data, ts, noise)`, as in the starter."
```

- hint: `ts` comes from `rng.integers` with `size=n`, and `noise` from `rng.standard_normal(n)`.
- hint: `ts = rng.integers(0, T, size=n)` and `noise = rng.standard_normal(n)`

> success: A thousand examples in three lines. This is what the jump is for: an example at step 90 costs no more than one at step 2.

## step: loss

A predictor answers with a guess for each example. The **mean squared error** scores the guesses: take the differences between the predictions and the targets, square them, and take the mean. 0 is perfect.

Write `mse(pred, target)`. The starter then tries the laziest predictor there is: it answers 0 for every example.

```python starter
def mse(pred, target):
    return ...

loss_zero = mse(np.zeros(n), noise)
print("always answering 0:", round(float(loss_zero), 3))
```

```python solution
def mse(pred, target):
    return np.mean((pred - target) ** 2)

loss_zero = mse(np.zeros(n), noise)
print("always answering 0:", round(float(loss_zero), 3))
```

```python check
_need("mse", "loss_zero")
assert callable(mse), "`mse` should be a function: `def mse(pred, target):`."
_m = mse(np.array([1.0, 2.0, 3.0]), np.array([1.0, 2.0, 6.0]))
assert isinstance(_m, (float, np.floating)), "`mse` should return one number: `np.mean((pred - target) ** 2)`."
assert abs(_m - 3.0) < 1e-9, "For predictions 1, 2, 3 and targets 1, 2, 6 the squared differences are 0, 0 and 9, so the mean is 3. Use `np.mean((pred - target) ** 2)`."
assert abs(mse(np.array([1.0, -1.0]), np.array([2.0, 0.0])) - 1.0) < 1e-9, "Square the differences before you take the mean: `np.mean((pred - target) ** 2)`."
assert isinstance(loss_zero, (float, np.floating)) and abs(float(loss_zero) - float(np.mean(noise ** 2))) < 1e-9, "`loss_zero` should be `mse(np.zeros(n), noise)`, as in the starter."
```

- hint: The differences are `pred - target`. `** 2` squares them and `np.mean` takes the mean.
- hint: `return np.mean((pred - target) ** 2)`

> success: About 1. The noise has variance 1, so a predictor that always says 0 has a loss of 1. That is the score to beat.

## step: ideal

Where does a noisy point lie? The cloud of all points at step $t$ has its centre at $\sqrt{\bar\alpha_t}\,\mu$, where $\mu$ is the mean of the data. Its variance is $\bar\alpha_t s^2 + 1 - \bar\alpha_t$, where $s$ is the spread of the data: the first part comes from the data, the second from the noise.

Take a point to the right of the centre. Either its data point was above average, or its noise was positive, or both. Nobody can know for a single point. The best guess splits the distance by the two parts of the variance:

$$\hat\varepsilon = \frac{\sqrt{1 - \bar\alpha_t}\;\big(x_t - \sqrt{\bar\alpha_t}\,\mu\big)}{\bar\alpha_t s^2 + 1 - \bar\alpha_t}$$

$\hat\varepsilon$ ("eps hat") is the predicted noise. For this data, no predictor of any size does better on average.

Complete `ideal_noise(x_t, t)`. In the code, $\mu$ is `data_mean` and $s$ is `data_std`. The starter then measures its loss on your examples, and once more with all the points put at one step.

```python starter
def ideal_noise(x_t, t):
    ab = alpha_bar[t]
    centre = np.sqrt(ab) * data_mean
    var = ...
    return ...

loss_ideal = mse(ideal_noise(noisy, ts), noise)
print(f"always answering 0:  {loss_zero:.3f}")
print(f"the ideal predictor: {loss_ideal:.3f}")
for step in (0, 30, 60, 99):
    x = jump(data, step, noise)
    print(f"   all points at step {step:2}: {mse(ideal_noise(x, step), noise):.3f}")
```

```python solution
def ideal_noise(x_t, t):
    ab = alpha_bar[t]
    centre = np.sqrt(ab) * data_mean
    var = ab * data_std**2 + 1 - ab
    return np.sqrt(1 - ab) * (x_t - centre) / var

loss_ideal = mse(ideal_noise(noisy, ts), noise)
print(f"always answering 0:  {loss_zero:.3f}")
print(f"the ideal predictor: {loss_ideal:.3f}")
for step in (0, 30, 60, 99):
    x = jump(data, step, noise)
    print(f"   all points at step {step:2}: {mse(ideal_noise(x, step), noise):.3f}")
```

```python check
_need("ideal_noise", "loss_ideal")
assert callable(ideal_noise), "`ideal_noise` should be a function: `def ideal_noise(x_t, t):`."

def _ideal(x, t):
    ab = alpha_bar[t]
    return np.sqrt(1 - ab) * (x - np.sqrt(ab) * data_mean) / (ab * data_std**2 + 1 - ab)

_x = np.array([-1.0, 0.5, 2.0, 3.0])
_out = ideal_noise(_x, 40)
assert _out is not None, "`ideal_noise` returns nothing yet: `return np.sqrt(1 - ab) * (x_t - centre) / var`."
assert isinstance(_out, np.ndarray) and _out.shape == _x.shape, "`ideal_noise(x_t, t)` should return one prediction for each point of `x_t`."
assert abs(float(ideal_noise(np.array([np.sqrt(alpha_bar[40]) * data_mean]), 40)[0])) < 1e-9, "A point at the centre of the cloud should get the prediction 0. Subtract the centre: `x_t - centre`."
assert not np.allclose(_out, np.sqrt(1 - alpha_bar[40]) * (_x - np.sqrt(alpha_bar[40]) * data_mean) / (alpha_bar[40] * data_std + 1 - alpha_bar[40])), "The variance has the spread of the data squared: `var = ab * data_std**2 + 1 - ab`."
assert np.allclose(_out, _ideal(_x, 40)), "`var` should be `ab * data_std**2 + 1 - ab`, and the result `np.sqrt(1 - ab) * (x_t - centre) / var`."
assert np.allclose(ideal_noise(_x, np.array([0, 30, 60, 99])), _ideal(_x, np.array([0, 30, 60, 99]))), "`ideal_noise` should work for every step, and for an array of steps: use `ab`, which is `alpha_bar[t]`."
assert isinstance(loss_ideal, (float, np.floating)) and abs(float(loss_ideal) - float(np.mean((_ideal(noisy, ts) - noise) ** 2))) < 1e-9, "`loss_ideal` should be `mse(ideal_noise(noisy, ts), noise)`, as in the starter."
```

- hint: `var` is the bottom of the fraction: `ab * data_std**2 + 1 - ab`.
- hint: The return line is the fraction: `return np.sqrt(1 - ab) * (x_t - centre) / var`

> success: About 0.25 in place of 1. It is not 0, and it cannot be: part of the noise looks exactly like the data's own spread. That is worst at step 0, where the little noise hides under the spread of the data and the loss is about 1, no better than answering 0. At step 99 a point is nearly all noise, so the noise can be read off it. A trained network shows the same pattern.

## step: fit

A formula was possible because the data is a plain bell curve. For pictures nobody can write one down. There the predictor is found from examples: choose a family of functions and search it for the member with the smallest loss. That search is training.

You can do it here with the smallest family there is, a straight line. For one step, the ideal predictor is a straight line in `x_t`, so a line can find it.

`np.polyfit(x, y, 1)` returns the slope and the intercept of the line through the points that has the smallest mean squared error. `np.polyfit([0, 1, 2], [1, 3, 5], 1)` gives 2 and 1.

Fit a line that predicts `noise` from `x30`, the data at step 30.

```python starter
x30 = jump(data, 30, noise)
slope, intercept = ...
loss_fit = mse(slope * x30 + intercept, noise)
print("fitted line:    ", round(float(loss_fit), 3))
print("ideal predictor:", round(float(mse(ideal_noise(x30, 30), noise)), 3))
```

```python solution
x30 = jump(data, 30, noise)
slope, intercept = np.polyfit(x30, noise, 1)
loss_fit = mse(slope * x30 + intercept, noise)
print("fitted line:    ", round(float(loss_fit), 3))
print("ideal predictor:", round(float(mse(ideal_noise(x30, 30), noise)), 3))
```

```python check
_need("slope", "intercept", "loss_fit")
assert isinstance(slope, (float, np.floating)) and isinstance(intercept, (float, np.floating)), "`slope` and `intercept` should be two numbers: `np.polyfit(x30, noise, 1)`."
_x30 = np.sqrt(alpha_bar[30]) * data + np.sqrt(1 - alpha_bar[30]) * noise
_s, _i = np.polyfit(_x30, noise, 1)
assert not (abs(slope - np.polyfit(noise, _x30, 1)[0]) < 1e-6 and abs(slope - _s) > 1e-6), "The line should predict the noise from the noisy points, so `x30` comes first: `np.polyfit(x30, noise, 1)`."
assert abs(slope - _s) < 1e-6 and abs(intercept - _i) < 1e-6, "`slope` and `intercept` should come from `np.polyfit(x30, noise, 1)`."
assert isinstance(loss_fit, (float, np.floating)) and abs(float(loss_fit) - float(np.mean((_s * _x30 + _i - noise) ** 2))) < 1e-6, "`loss_fit` should be `mse(slope * x30 + intercept, noise)`, as in the starter."
```

- hint: The inputs are the noisy points `x30`, the targets are `noise`, and the 1 asks for a straight line.
- hint: `slope, intercept = np.polyfit(x30, noise, 1)`

> success: The two losses agree to about two decimals. The fit never saw the formula. It found the same line from a thousand examples. A diffusion model is trained the same way, with a network in place of the line, gradient descent in place of `np.polyfit`, and one network for all steps, which gets `t` as an input.

## recap

The training task of a diffusion model:

```python
ts = rng.integers(0, T, size=n)     # a random step for each data point
noise = rng.standard_normal(n)      # the noise: this is the target
noisy = jump(data, ts, noise)       # what the model is shown, together with ts
loss = mse(predictor(noisy, ts), noise)
```

- An example is a noisy point, its step, and the noise that was added. The model sees the first two and predicts the third.
- The loss is the mean squared error. Always answering 0 scores 1.
- Even the best predictor does not reach 0. Early steps are hard, because the little noise hides under the spread of the data. Late steps are easy.

What differs in a real system is the predictor. Here it is a formula, which exists only because the data is a single bell curve. An image generator trains a network with many millions of weights on these same examples and this same loss.

Next: use the predicted noise to take one step back, from step `t` to step `t - 1`.
