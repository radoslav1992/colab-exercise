---
title: Choosing the next word
summary: Always taking the best word is dull. Draw words at random from the probabilities, and keep the nonsense out with top-k.
minutes: 8
level: Intermediate
concepts: greedy, sampling, top-k
---

The model has turned its scores into probabilities. Now one word has to be chosen, and there is more than one way to do it.

**Greedy** choice takes the most likely word every time. The counting model did that and wrote in circles. **Sampling** draws a word at random, so that a word with probability 0.25 is chosen one time in four. That gives varied text, but every so often it draws a word that makes no sense. **Top-k** sampling removes the unlikely words before drawing.

You write all three. `rng` is NumPy's random number generator.

```python setup
import numpy as np

words = ["mat", "sofa", "moon", "fish"]
probs = np.array([0.6, 0.25, 0.1, 0.05])
rng = np.random.default_rng(0)
```

## step: greedy

Start with the greedy choice. Write `greedy(probs)`: it returns the *position* of the largest probability, as an ordinary `int`.

```python starter
def greedy(probs):
    return ...

print(words[greedy(probs)])
```

```python solution
def greedy(probs):
    return int(np.argmax(probs))

print(words[greedy(probs)])
```

```python check
_need("greedy")
assert callable(greedy), "`greedy` should be a function."
assert isinstance(greedy(probs), int), "`greedy` should return an ordinary int: `int(np.argmax(probs))`."
assert greedy(probs) == 0, "`greedy(probs)` should be 0, the position of \"mat\". Use `np.argmax(probs)`."
assert greedy(np.array([0.1, 0.2, 0.7])) == 2, "`greedy` should use its argument: for 0.1, 0.2 and 0.7 the answer is 2."
```

- hint: `np.argmax` gives the position of the largest entry.
- hint: `return int(np.argmax(probs))`

> success: Run it as often as you like: the answer is always "mat".

## step: sample

Now draw at random. `rng.choice(n, p=probs)` picks a number from 0 to `n - 1`, and picks each one with the probability given in `probs`.

Write `sample(probs)`: it returns one position drawn that way, as an `int`. `len(probs)` is how many there are to pick from.

```python starter
def sample(probs):
    return ...

print([words[sample(probs)] for _ in range(10)])
```

```python solution
def sample(probs):
    return int(rng.choice(len(probs), p=probs))

print([words[sample(probs)] for _ in range(10)])
```

```python check
_need("sample")
assert callable(sample), "`sample` should be a function."
assert isinstance(sample(probs), int), "`sample` should return an ordinary int: `int(rng.choice(len(probs), p=probs))`."
assert all(sample(np.array([0.0, 1.0, 0.0])) == 1 for _ in range(20)), "With probabilities 0, 1 and 0, `sample` should always return 1. Pass the probabilities on: `rng.choice(len(probs), p=probs)`."
_draws = [sample(np.array([0.8, 0.2])) for _ in range(2000)]
assert set(_draws) <= {0, 1}, "`sample` should return a position from 0 to `len(probs) - 1`."
assert 0.7 < _draws.count(0) / 2000 < 0.9, "`sample` should pick each position with its probability: about 80% of draws from 0.8 and 0.2 should be 0. Use `p=probs`."
```

- hint: The first argument of `rng.choice` is how many positions there are, and `p=` is their probabilities.
- hint: `return int(rng.choice(len(probs), p=probs))`

> success: Mostly "mat", sometimes "sofa", now and then something else. Run it again and the list changes.

## step: frequencies

Is the randomness fair? Draw 2000 times and count.

`samples` is filled in for you. Compute `freq`: how often each position was drawn, as a share of all draws. `np.bincount(samples, minlength=4)` counts how many times each of the numbers 0 to 3 appears.

```python starter
samples = [sample(probs) for _ in range(2000)]
freq = ...
print("drawn:", freq)
print("probs:", probs)
```

```python solution
samples = [sample(probs) for _ in range(2000)]
freq = np.bincount(samples, minlength=4) / len(samples)
print("drawn:", freq)
print("probs:", probs)
```

```python check
_need("samples", "freq")
assert isinstance(freq, np.ndarray) and freq.shape == (4,), "`freq` should be an array of four numbers: `np.bincount(samples, minlength=4) / len(samples)`."
assert abs(float(freq.sum()) - 1) < 1e-9, "`freq` should be shares that add up to 1. Divide the counts by `len(samples)`."
assert np.allclose(freq, np.bincount(samples, minlength=4) / len(samples)), "`freq` should be the count of each position divided by the number of draws."
assert np.all(np.abs(freq - probs) < 0.06), "The shares should be close to `probs`. Is `sample` still drawing with `p=probs`?"
```

- hint: `np.bincount(samples, minlength=4)` gives the four counts. Divide them by the number of draws.
- hint: `freq = np.bincount(samples, minlength=4) / len(samples)`

> success: The shares are close to the probabilities. And "fish" was drawn about 100 times in 2000: "The cat sat on the fish." Sampling lets the unlikely words through.

## step: top-k

**Top-k** keeps the `k` most likely words and removes the rest, before any word is drawn. The probabilities that are left are divided by their sum, so that they add up to 1 again.

Write `top_k(probs, k)`. `np.argsort(probs)` gives the positions in order from the smallest probability to the largest, so its last `k` entries are the positions to keep.

```python starter
def top_k(probs, k):
    keep = np.argsort(probs)[-k:]
    out = np.zeros_like(probs)
    out[keep] = ...
    return ...

print(top_k(probs, 2))
```

```python solution
def top_k(probs, k):
    keep = np.argsort(probs)[-k:]
    out = np.zeros_like(probs)
    out[keep] = probs[keep]
    return out / out.sum()

print(top_k(probs, 2))
```

```python check
_need("top_k")
assert callable(top_k), "`top_k` should be a function."
_out = top_k(probs, 2)
assert isinstance(_out, np.ndarray) and _out.shape == probs.shape, "`top_k` should return an array as long as `probs`."
assert np.allclose(_out[2:], 0), "With k = 2, the two least likely words should get probability 0. Copy only the kept ones: `out[keep] = probs[keep]`."
assert abs(float(_out.sum()) - 1) < 1e-9, "What is left should add up to 1 again: `return out / out.sum()`."
assert np.allclose(_out, [0.6 / 0.85, 0.25 / 0.85, 0, 0]), "`top_k(probs, 2)` should keep 0.6 and 0.25 and divide both by their sum, 0.85."
assert np.allclose(top_k(np.array([0.1, 0.5, 0.4]), 1), [0, 1, 0]), "With k = 1 only the most likely word is left, with probability 1."
assert np.allclose(top_k(probs, 4), probs), "With k as large as the vocabulary, nothing changes."
assert np.allclose(probs, [0.6, 0.25, 0.1, 0.05]), "`top_k` should not change `probs` itself. Fill the new array `out`."
```

- hint: Copy the kept probabilities into `out`: `out[keep] = probs[keep]`.
- hint: Then make them add up to 1: `return out / out.sum()`

> success: "moon" and "fish" are gone, and "mat" and "sofa" share the whole probability: about 0.71 and 0.29.

## step: sample-top-k

Put the two together. Write `sample_top_k(probs, k)`: it removes all but the `k` most likely words, then draws from what is left.

```python starter
def sample_top_k(probs, k):
    return ...

print([words[sample_top_k(probs, 2)] for _ in range(10)])
```

```python solution
def sample_top_k(probs, k):
    return sample(top_k(probs, k))

print([words[sample_top_k(probs, 2)] for _ in range(10)])
```

```python check
_need("sample_top_k")
assert callable(sample_top_k), "`sample_top_k` should be a function."
_draws = [sample_top_k(probs, 2) for _ in range(500)]
assert all(isinstance(d, int) for d in _draws), "`sample_top_k` should return a position, like `sample` does: `sample(top_k(probs, k))`."
assert set(_draws) <= {0, 1}, "With k = 2, only the two most likely words may be drawn. Draw from `top_k(probs, k)`, not from `probs`."
assert set(_draws) == {0, 1}, "With k = 2, both of the two most likely words should be drawn sometimes. Use `sample`, not `greedy`."
assert all(sample_top_k(probs, 1) == 0 for _ in range(20)), "With k = 1 the result is always the most likely word."
```

- hint: You have both parts already: `top_k` makes the new probabilities and `sample` draws from them.
- hint: `return sample(top_k(probs, k))`

> success: Varied, and never "fish". Language models are usually run this way, or with a close relative called top-p, together with a temperature.

## recap

Three ways to choose the next word from the same probabilities:

- **Greedy**: always the most likely word. Predictable, and it tends to repeat itself.
- **Sampling**: draw at random, each word as often as its probability says. Varied, but unlikely words do come up.
- **Top-k sampling**: remove all but the `k` most likely words, then draw. Varied without the worst choices.

That completes a language model's last stage: scores, the softmax with a temperature, and a draw. The loop from the counting lesson does the rest: add the chosen word to the text, and ask again.

What is still missing is where the scores come from. The next track looks at how text is cut into tokens in the first place, and the one after it turns tokens into vectors.
