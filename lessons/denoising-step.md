---
title: One step back
summary: Use the predicted noise to take one noise step back: remove a little noise, undo the shrinking, add a little fresh noise.
minutes: 10
level: Advanced
concepts: reverse process, DDPM update, denoising, fresh noise
---

You can add noise, and you have a predictor that says which noise is in a point. Now the direction turns round. This lesson takes a cloud at step `t` and produces a cloud at step `t - 1`: one noise step undone.

Why one step, when the predictor names all the noise at once? You try that shortcut first, and see what is wrong with its result. Then you write the step that diffusion models use, the update rule of DDPM, as a function. The next lesson calls it a hundred times in a row.

The schedule and `jump` are as before. The data is the same bell curve around 2, but with 50000 points this time, so that small differences in the spread show up in the second decimal. `ideal_noise` is the predictor from the last lesson: the best one there can be for this data, written as a formula. A real system has a trained neural network in its place. The step you write here does not care which of the two made the prediction.

```python setup
import numpy as np

rng = np.random.default_rng(0)
data_mean, data_std = 2.0, 0.5
data = data_mean + data_std * rng.standard_normal(50000)

T = 100
betas = np.linspace(0.0001, 0.1, T)
alphas = 1 - betas
alpha_bar = np.cumprod(alphas)


def jump(x0, t, noise):
    """From the clean points x0 straight to step t."""
    return np.sqrt(alpha_bar[t]) * x0 + np.sqrt(1 - alpha_bar[t]) * noise


def ideal_noise(x_t, t):
    """The best possible prediction of the noise in x_t, for this data."""
    ab = alpha_bar[t]
    return np.sqrt(1 - ab) * (x_t - np.sqrt(ab) * data_mean) / (ab * data_std**2 + 1 - ab)
```

## step: predicted-noise

Start with something to denoise. Put the data at step `t = 60` with `jump` and fresh Gaussian noise, and let the predictor look at the result.

Compute `x_t`, the noisy points, and `eps_hat`, the noise that `ideal_noise` predicts for them.

```python starter
t = 60
x_t = ...
eps_hat = ...
print(f"data: mean {data.mean():.2f}  spread {data.std():.2f}")
print(f"x_t:  mean {x_t.mean():.2f}  spread {x_t.std():.2f}")
```

```python solution
t = 60
x_t = jump(data, t, rng.standard_normal(data.shape))
eps_hat = ideal_noise(x_t, t)
print(f"data: mean {data.mean():.2f}  spread {data.std():.2f}")
print(f"x_t:  mean {x_t.mean():.2f}  spread {x_t.std():.2f}")
```

```python check
_need("x_t", "eps_hat")
assert isinstance(x_t, np.ndarray) and x_t.shape == data.shape, "`x_t` should be an array as long as `data`: `jump(data, t, rng.standard_normal(data.shape))`."
_ab = alpha_bar[60]
assert abs(float(x_t.mean()) - np.sqrt(_ab) * float(data.mean())) < 0.15 and abs(float(x_t.std()) - np.sqrt(_ab * float(data.var()) + 1 - _ab)) < 0.1, "`x_t` should be the data at step 60, with Gaussian noise: `jump(data, t, rng.standard_normal(data.shape))`."
assert isinstance(eps_hat, np.ndarray) and eps_hat.shape == data.shape, "`eps_hat` should be one prediction for each point: `ideal_noise(x_t, t)`."
assert np.allclose(eps_hat, np.sqrt(1 - _ab) * (x_t - np.sqrt(_ab) * data_mean) / (_ab * data_std**2 + 1 - _ab)), "`eps_hat` should be the prediction for `x_t` at step 60: `ideal_noise(x_t, t)`."
```

- hint: `jump` takes the clean points, the step and the noise. The noise is `rng.standard_normal(data.shape)`.
- hint: `x_t = jump(data, t, rng.standard_normal(data.shape))` and `eps_hat = ideal_noise(x_t, t)`

> success: At step 60 the cloud is centred near 0.77 and has a spread of about 0.94. Not much of the data is left in it.

## step: one-shot

The tempting shortcut: the jump formula can be solved for the clean point,

$$x_0 = \frac{x_t - \sqrt{1 - \bar\alpha_t}\;\varepsilon}{\sqrt{\bar\alpha_t}}$$

With the true noise $\varepsilon$ this gives back the data exactly. You do not have the true noise, only the prediction. Put `eps_hat` into the formula and compute `x0_guess`.

```python starter
x0_guess = ...
print(f"data:  mean {data.mean():.2f}  spread {data.std():.2f}")
print(f"guess: mean {x0_guess.mean():.2f}  spread {x0_guess.std():.2f}")
```

```python solution
x0_guess = (x_t - np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alpha_bar[t])
print(f"data:  mean {data.mean():.2f}  spread {data.std():.2f}")
print(f"guess: mean {x0_guess.mean():.2f}  spread {x0_guess.std():.2f}")
```

```python check
_need("x0_guess")
assert isinstance(x0_guess, np.ndarray) and x0_guess.shape == data.shape, "`x0_guess` should be one number for each point: `(x_t - np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alpha_bar[t])`."
_ab = alpha_bar[60]
assert not np.allclose(x0_guess, x_t - np.sqrt(1 - _ab) * eps_hat), "Divide by `np.sqrt(alpha_bar[t])` as well. Put the subtraction in brackets first."
assert np.allclose(x0_guess, (x_t - np.sqrt(1 - _ab) * eps_hat) / np.sqrt(_ab)), "`x0_guess` should be `(x_t - np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alpha_bar[t])`."
```

- hint: Top of the fraction: `x_t - np.sqrt(1 - alpha_bar[t]) * eps_hat`. Bottom: `np.sqrt(alpha_bar[t])`.
- hint: `x0_guess = (x_t - np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alpha_bar[t])`

> success: The mean is right. The spread is about 0.10 where the data has 0.50. From this much noise the predictor cannot know where a point came from, so every guess lands near the average of the data. For pictures, the average of many possible pictures is a blur. So a diffusion model does not jump back. It takes a small step, and asks the predictor again.

## step: step-mean

The small step is the update rule of DDPM:

$$x_{t-1} = \frac{1}{\sqrt{\alpha_t}} \left( x_t - \frac{\beta_t}{\sqrt{1 - \bar\alpha_t}}\; \hat\varepsilon \right) + \sqrt{\beta_t}\; z$$

Take the first part now and leave $z$ for the next step. The forward step multiplied the point by $\sqrt{\alpha_t}$ and added noise with variance $\beta_t$. Going back, the bracket takes out the share of the predicted noise that this one step added, and the division by $\sqrt{\alpha_t}$ undoes the shrinking.

In code, $\beta_t$ is `betas[t]`, $\alpha_t$ is `alphas[t]` and $\bar\alpha_t$ is `alpha_bar[t]`. Compute `mean`, the first part of the formula.

```python starter
mean = ...
real = jump(data, t - 1, rng.standard_normal(data.shape))
print(f"real cloud at step 59:  mean {real.mean():.2f}  spread {real.std():.2f}")
print(f"first part of the step: mean {mean.mean():.2f}  spread {mean.std():.2f}")
```

```python solution
mean = (x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])
real = jump(data, t - 1, rng.standard_normal(data.shape))
print(f"real cloud at step 59:  mean {real.mean():.2f}  spread {real.std():.2f}")
print(f"first part of the step: mean {mean.mean():.2f}  spread {mean.std():.2f}")
```

```python check
_need("mean")
assert isinstance(mean, np.ndarray) and mean.shape == data.shape, "`mean` should be one number for each point: `(x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])`."
_b, _a, _ab = betas[60], alphas[60], alpha_bar[60]
assert not np.allclose(mean, (x_t - _b / np.sqrt(1 - _ab) * eps_hat) / np.sqrt(_ab)), "Divide by the square root of this step's alpha, `np.sqrt(alphas[t])`, not of `alpha_bar[t]`."
assert not np.allclose(mean, x_t - _b / np.sqrt(1 - _ab) * eps_hat), "Divide the whole bracket by `np.sqrt(alphas[t])`."
assert np.allclose(mean, (x_t - _b / np.sqrt(1 - _ab) * eps_hat) / np.sqrt(_a)), "`mean` should be `(x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])`."
```

- hint: The bracket is `x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat`. Divide all of it by `np.sqrt(alphas[t])`.
- hint: `mean = (x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])`

> success: The centre is where a real cloud at step 59 has it. The spread is too small: about 0.90, where the real cloud has 0.94. The same thing happened in the one-shot guess, only less of it. A prediction is an average, and averages are too tidy.

## step: fresh-noise

The second part of the formula repairs the spread: $\sqrt{\beta_t}\,z$, where $z$ is fresh Gaussian noise, one number for each point.

It looks odd to add noise while removing noise. But the forward step from 59 to 60 added noise with variance $\beta_t$, and a real cloud at step 59 has all the variety that the prediction averaged away. The fresh noise puts that variety back.

Compute `x_prev`: `mean` plus the fresh noise.

```python starter
x_prev = ...
print(f"real cloud at step 59: mean {real.mean():.2f}  spread {real.std():.2f}")
print(f"one step back from 60: mean {x_prev.mean():.2f}  spread {x_prev.std():.2f}")
```

```python solution
x_prev = mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)
print(f"real cloud at step 59: mean {real.mean():.2f}  spread {real.std():.2f}")
print(f"one step back from 60: mean {x_prev.mean():.2f}  spread {x_prev.std():.2f}")
```

```python check
_need("x_prev")
assert isinstance(x_prev, np.ndarray) and x_prev.shape == data.shape, "`x_prev` should be one number for each point: `mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)`."
_z = (x_prev - mean) / np.sqrt(betas[60])
assert float(np.abs(_z).max()) > 0, "`x_prev` is the same as `mean`. Add the fresh noise: `np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)`."
assert float(_z.std()) > 0.01, "Every point should get its own fresh noise: `rng.standard_normal(x_t.shape)`."
assert abs(float(_z.std()) - 1) < 0.15 and abs(float(_z.mean())) < 0.15, "The fresh noise should be Gaussian noise times `np.sqrt(betas[t])`: `x_prev = mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)`."
```

- hint: The fresh noise is `rng.standard_normal(x_t.shape)`, multiplied by `np.sqrt(betas[t])`.
- hint: `x_prev = mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)`

> success: Now the mean and the spread both match a real cloud at step 59. You made that cloud from step 60 without touching the data.

## step: function

Put the step into a function, `denoise_step(x_t, t, eps_hat, rng)`. It returns the points at step `t - 1`.

One case is special. At `t == 0` the result is the finished sample and there is no further step to tidy it up, so no fresh noise is added: the function returns the mean.

```python starter
def denoise_step(x_t, t, eps_hat, rng):
    mean = ...
    if t == 0:
        return ...
    return ...

x = denoise_step(x_t, t, eps_hat, rng)
print(f"one step back from 60: mean {x.mean():.2f}  spread {x.std():.2f}")
```

```python solution
def denoise_step(x_t, t, eps_hat, rng):
    mean = (x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])
    if t == 0:
        return mean
    return mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)

x = denoise_step(x_t, t, eps_hat, rng)
print(f"one step back from 60: mean {x.mean():.2f}  spread {x.std():.2f}")
```

```python check
_need("denoise_step")
assert callable(denoise_step), "`denoise_step` should be a function: `def denoise_step(x_t, t, eps_hat, rng):`."
_x = np.linspace(-2.0, 3.0, 2000)
_e = np.cos(_x)

def _mean(t):
    return (_x - betas[t] / np.sqrt(1 - alpha_bar[t]) * _e) / np.sqrt(alphas[t])

_first = denoise_step(_x, 0, _e, np.random.default_rng(1))
assert _first is not None, "`denoise_step` returns nothing yet. At `t == 0` it returns `mean`, otherwise `mean` plus the fresh noise."
assert isinstance(_first, np.ndarray) and _first.shape == _x.shape, "`denoise_step` should return an array of the shape of `x_t`."
assert np.allclose(_first, _mean(0)), "At `t == 0` the function should return `mean` without any noise, where `mean = (x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])`."
_out = denoise_step(_x, 50, _e, np.random.default_rng(1))
assert _out is not None and isinstance(_out, np.ndarray) and _out.shape == _x.shape, "For `t` above 0, `denoise_step` should return `mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)`."
_z = (_out - _mean(50)) / np.sqrt(betas[50])
assert float(np.abs(_z).max()) > 0, "For `t` above 0 the fresh noise is missing: `return mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)`."
assert abs(float(_z.std()) - 1) < 0.1 and abs(float(_z.mean())) < 0.1, "For `t` above 0 the result should be `mean` plus Gaussian noise times `np.sqrt(betas[t])`. Use the arguments `x_t`, `t` and `eps_hat` in `mean`."
assert np.allclose(_out, denoise_step(_x, 50, _e, np.random.default_rng(1))), "Draw the fresh noise from the `rng` that is passed in, and draw it once: `rng.standard_normal(x_t.shape)`."
```

- hint: `mean` is the line from two steps ago. After the `if`, return it alone. In the last line, return it plus the fresh noise.
- hint: `return mean` at step 0, and `return mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)` otherwise

> success: This function is the whole reverse step of DDPM. It needs the schedule and a prediction of the noise. Where the prediction comes from is not its business.

## recap

One step back, from step `t` to step `t - 1`:

```python
def denoise_step(x_t, t, eps_hat, rng):
    mean = (x_t - betas[t] / np.sqrt(1 - alpha_bar[t]) * eps_hat) / np.sqrt(alphas[t])
    if t == 0:
        return mean
    return mean + np.sqrt(betas[t]) * rng.standard_normal(x_t.shape)
```

- Jumping straight back to the data gives the average of everything a point could have been: the right centre, but no variety.
- The small step removes the share of the predicted noise that one forward step added, and undoes that step's shrinking.
- Fresh noise restores the spread that the prediction averaged away. The last step adds none.

This is the update rule of DDPM as image generators use it. In a real system `eps_hat` comes from a trained network and `x_t` is a whole picture. Later samplers change the rule to get by with fewer steps, but they are built on this one.

Next: start from pure noise and take all hundred steps.
