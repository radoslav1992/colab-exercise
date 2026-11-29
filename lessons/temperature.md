---
title: Temperature
summary: One number makes the same model cautious or adventurous. See what it does to the probabilities.
minutes: 6
level: Beginner
concepts: temperature, softmax
---

Apps that use a language model often have a setting called **temperature**. Low values give safe, repetitive text, and high values give surprising text, and eventually nonsense.

The setting does one small thing: before the softmax, every logit is divided by the temperature $T$.

$$p_i = \frac{e^{z_i / T}}{\sum_j e^{z_j / T}}$$

In this lesson you see why that is enough. The words, the logits and the `softmax` function are the ones from the last lesson.

```python setup
import numpy as np

words = ["mat", "sofa", "moon", "fish"]
logits = np.array([3.0, 2.0, 0.5, -1.0])


def softmax(z):
    z = z - z.max()
    exps = np.exp(z)
    return exps / exps.sum()
```

## step: cool

Start with a low temperature, $T = 0.5$. Dividing by 0.5 doubles every logit, so the gaps between them double too.

Compute `cool`: the softmax of the logits divided by `0.5`.

```python starter
print("T = 1  :", softmax(logits).round(3))
cool = ...
print("T = 0.5:", cool.round(3))
```

```python solution
print("T = 1  :", softmax(logits).round(3))
cool = softmax(logits / 0.5)
print("T = 0.5:", cool.round(3))
```

```python check
_need("cool")
assert isinstance(cool, np.ndarray) and cool.shape == logits.shape, "`cool` should be an array of four probabilities: `softmax(logits / 0.5)`."
assert abs(float(cool.sum()) - 1) < 1e-9, "`cool` should add up to 1. Divide the logits by 0.5 *inside* the softmax: `softmax(logits / 0.5)`."
assert np.allclose(cool, softmax(logits / 0.5)), "`cool` should be `softmax(logits / 0.5)`."
```

- hint: Divide the logits first, then take the softmax of the result.
- hint: `cool = softmax(logits / 0.5)`

> success: "mat" went from 0.68 to almost 0.88. A low temperature makes the likely word more likely still.

## step: warm

Now a high temperature, $T = 2$. Dividing by 2 halves every logit, so the scores move closer together.

Compute `warm`.

```python starter
warm = ...
print("T = 2  :", warm.round(3))
```

```python solution
warm = softmax(logits / 2.0)
print("T = 2  :", warm.round(3))
```

```python check
_need("warm")
assert isinstance(warm, np.ndarray) and warm.shape == logits.shape, "`warm` should be an array of four probabilities: `softmax(logits / 2.0)`."
assert np.allclose(warm, softmax(logits / 2.0)), "`warm` should be `softmax(logits / 2.0)`."
```

- hint: The same as the last step, with 2 where 0.5 was.
- hint: `warm = softmax(logits / 2.0)`

> success: "mat" drops to 0.49, and "fish" goes from just over 1% to almost 7%. The unlikely words get a real chance.

## step: function

Put it in a function: `softmax_t(z, T)` returns the probabilities for the logits `z` at temperature `T`.

```python starter
def softmax_t(z, T):
    ...

print(softmax_t(logits, 1.0).round(3))
```

```python solution
def softmax_t(z, T):
    return softmax(z / T)

print(softmax_t(logits, 1.0).round(3))
```

```python check
_need("softmax_t")
assert callable(softmax_t), "`softmax_t` should be a function: `def softmax_t(z, T):`."
_out = softmax_t(logits, 1.0)
assert _out is not None, "`softmax_t` returns nothing yet: `return softmax(z / T)`."
assert np.allclose(_out, softmax(logits)), "At temperature 1 the result should be the plain softmax of the logits."
assert np.allclose(softmax_t(logits, 0.5), softmax(logits / 0.5)), "`softmax_t(logits, 0.5)` should be `softmax(logits / 0.5)`. Divide `z` by `T`."
assert np.allclose(softmax_t(np.array([2.0, 0.0]), 4.0), softmax(np.array([0.5, 0.0]))), "`softmax_t` should use its own arguments `z` and `T`: `return softmax(z / T)`."
```

- hint: Divide `z` by `T`, and return the softmax of that.
- hint: `return softmax(z / T)`

## step: confidence

One way to see what the temperature does is to watch the probability of the model's first choice.

Fill in `top_prob`: for each temperature, the largest probability that `softmax_t` gives. `.max()` is the largest entry of an array, and `float(...)` turns it into an ordinary number.

```python starter
top_prob = {}
for T in [0.1, 0.5, 1.0, 2.0, 10.0]:
    top_prob[T] = ...
print(top_prob)
```

```python solution
top_prob = {}
for T in [0.1, 0.5, 1.0, 2.0, 10.0]:
    top_prob[T] = float(softmax_t(logits, T).max())
print(top_prob)
```

```python check
_need("top_prob")
assert isinstance(top_prob, dict) and set(top_prob) == {0.1, 0.5, 1.0, 2.0, 10.0}, "`top_prob` should have one entry for each of the five temperatures."
assert all(isinstance(v, (float, np.floating)) for v in top_prob.values()), "Each entry should be one number: `float(softmax_t(logits, T).max())`."
assert all(abs(float(top_prob[T]) - float(softmax(logits / T).max())) < 1e-9 for T in top_prob), "Each entry should be the largest probability at that temperature: `float(softmax_t(logits, T).max())`."
```

- hint: `softmax_t(logits, T)` is the array of probabilities, and `.max()` is its largest entry.
- hint: `top_prob[T] = float(softmax_t(logits, T).max())`

> success: At 0.1 the model is all but certain of "mat". At 10 the four words are nearly equal, and choosing between them is close to rolling a die.

## recap

**Temperature** divides the logits before the softmax.

- $T < 1$ stretches the gaps: the likely tokens become even more likely. As $T$ goes towards 0, all the probability ends up on the single best token.
- $T = 1$ is the distribution the model was trained to produce.
- $T > 1$ shrinks the gaps: unlikely tokens get more of a chance. A very high temperature makes every token about equally likely.

The temperature changes nothing in the model. The same scores come out, and only the last step treats them differently.

So far you have only looked at probabilities. Next you draw words from them.
