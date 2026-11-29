---
title: Scores to probabilities
summary: Turn a model's raw scores into probabilities with the softmax, the last step of every language model.
minutes: 7
level: Beginner
concepts: logits, softmax, NumPy
---

The counting model stored a table of probabilities. A neural language model has no such table. For the text so far, it computes one number per token of its vocabulary: a **score** for how well that token would continue the text. These scores are called **logits**. They can be any size, positive or negative, and they do not add up to anything.

To choose a word, the scores have to become probabilities: all positive, adding up to 1. The function that does this is the **softmax**, and you write it in this lesson.

The example: a model has read "The cat sat on the" and scored four candidate words.

```python setup
import numpy as np

words = ["mat", "sofa", "moon", "fish"]
logits = np.array([3.0, 2.0, 0.5, -1.0])
```

## step: exponentials

Probabilities cannot be negative, but a logit can. The first step of the softmax makes every score positive by taking $e$ to the power of it: $e^{z}$ is positive for every $z$, and a bigger score still gives a bigger result.

`np.exp(x)` does that for every number of an array at once. Compute `exps` from `logits`.

```python starter
exps = ...
print(exps)
```

```python solution
exps = np.exp(logits)
print(exps)
```

```python check
_need("exps")
assert isinstance(exps, np.ndarray), "`exps` should be a NumPy array. `np.exp(logits)` gives one."
assert exps.shape == logits.shape, "`exps` should have one number for each logit. Use `np.exp(logits)`."
assert np.allclose(exps, np.exp(logits)), "`exps` should be e to the power of each logit: `np.exp(logits)`."
```

- hint: NumPy has a function for e to the power of x.
- hint: `exps = np.exp(logits)`

> success: All positive now, and the gaps grew: a logit that is 1 higher gives a number about 2.7 times as large.

## step: normalize

The numbers are positive, but they add up to about 29, not 1. Divide each one by their sum.

`exps.sum()` is the sum of an array, and dividing an array by a number divides every entry.

```python starter
probs = ...
print(probs)
print("sum:", probs.sum())
```

```python solution
probs = exps / exps.sum()
print(probs)
print("sum:", probs.sum())
```

```python check
_need("probs")
assert isinstance(probs, np.ndarray), "`probs` should be a NumPy array: `exps / exps.sum()`."
assert probs.shape == logits.shape, "`probs` should have one probability for each word."
assert abs(float(probs.sum()) - 1) < 1e-9, "The probabilities should add up to 1. Divide `exps` by `exps.sum()`."
assert np.allclose(probs, np.exp(logits) / np.exp(logits).sum()), "`probs` should be `exps` divided by its sum: `exps / exps.sum()`."
```

- hint: Divide the whole array by one number: its sum.
- hint: `probs = exps / exps.sum()`

> success: "mat" gets about 0.68. The model is fairly sure, but "sofa" keeps a real chance at 0.25.

## step: function

Those two steps together are the softmax:

$$p_i = \frac{e^{z_i}}{\sum_j e^{z_j}}$$

Write it as a function `softmax(z)` that takes an array of logits and returns the probabilities.

```python starter
def softmax(z):
    ...

print(softmax(logits))
```

```python solution
def softmax(z):
    exps = np.exp(z)
    return exps / exps.sum()

print(softmax(logits))
```

```python check
_need("softmax")
assert callable(softmax), "`softmax` should be a function: `def softmax(z):`."
_out = softmax(logits)
assert _out is not None, "`softmax` returns nothing yet. End it with `return exps / exps.sum()`."
assert isinstance(_out, np.ndarray) and _out.shape == logits.shape, "`softmax(z)` should return an array with one probability for each logit."
assert np.allclose(_out, np.exp(logits) / np.exp(logits).sum()), "`softmax(logits)` should be `np.exp(z)` divided by its sum."
assert np.allclose(softmax(np.array([0.0, 0.0])), [0.5, 0.5]), "`softmax` should use its argument `z`, not `logits`: two equal scores should give 0.5 and 0.5."
```

- hint: The same two lines as before, with `z` in place of `logits`, and a `return`.
- hint: `exps = np.exp(z)` and then `return exps / exps.sum()`

## step: stable

Real logits can be large. Run the starter as it is: for scores around 1000, `np.exp` overflows, and the result is `nan`, not a number.

The fix costs one line. Subtracting the same number from every logit does not change the result of the softmax, because it multiplies the top and the bottom of the fraction by the same factor. So subtract the largest logit first: the largest score becomes 0, and nothing overflows.

Add that line to the function.

```python starter
def softmax(z):
    exps = np.exp(z)
    return exps / exps.sum()

big = np.array([1000.0, 1001.0, 1002.0])
print(softmax(big))
```

```python solution
def softmax(z):
    z = z - z.max()
    exps = np.exp(z)
    return exps / exps.sum()

big = np.array([1000.0, 1001.0, 1002.0])
print(softmax(big))
```

```python check
_need("softmax")
with np.errstate(all="ignore"):
    _big = softmax(np.array([1000.0, 1001.0, 1002.0]))
assert _big is not None and np.all(np.isfinite(_big)), "`softmax` still gives `nan` for large logits. Subtract the largest one first: `z = z - z.max()`."
assert np.allclose(_big, np.exp([-2.0, -1.0, 0.0]) / np.exp([-2.0, -1.0, 0.0]).sum()), "For 1000, 1001 and 1002 the result should be the same as for 0, 1 and 2. Subtract `z.max()` from `z` before `np.exp`."
assert np.allclose(softmax(logits), np.exp(logits) / np.exp(logits).sum()), "`softmax(logits)` should give the same probabilities as before."
_z = np.array([1.0, 2.0])
softmax(_z)
assert np.allclose(_z, [1.0, 2.0]), "`softmax` should not change the array it is given. Write `z = z - z.max()`, not `z -= z.max()`."
```

- hint: The largest logit is `z.max()`. Subtract it from `z` as the first line of the function.
- hint: `z = z - z.max()`

> success: The same probabilities as for 0, 1 and 2. Every real implementation of the softmax does this.

## step: most-likely

Now use the probabilities. Which word is the model's first choice?

`np.argmax(probs)` gives the *position* of the largest entry. Use it to take the word from `words`.

```python starter
probs = softmax(logits)
best = ...
print(best)
```

```python solution
probs = softmax(logits)
best = words[int(np.argmax(probs))]
print(best)
```

```python check
_need("best")
assert isinstance(best, str), "`best` should be a word, not a number. `np.argmax(probs)` is a position: use it as an index into `words`."
assert best == words[int(np.argmax(logits))], "`best` should be the word with the highest probability: `words[int(np.argmax(probs))]`."
```

- hint: `np.argmax(probs)` is 0 here, and `words[0]` is the word you want.
- hint: `best = words[int(np.argmax(probs))]`

> success: "The cat sat on the mat." But a model that always takes the most likely word writes in circles, as the counting model did.

## recap

The **softmax** turns scores into probabilities in two moves: `np.exp` makes them positive, and dividing by the sum makes them add up to 1. Subtracting the largest score first keeps the numbers from overflowing.

```python
def softmax(z):
    z = z - z.max()
    exps = np.exp(z)
    return exps / exps.sum()
```

Every language model ends with this function. The scores come out of billions of multiplications, and these three lines turn them into the chance of each next token.

Next: one number that makes the same model cautious or adventurous.
