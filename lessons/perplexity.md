---
title: Perplexity
summary: Grade a language model by the probability it gave to the words that really came next.
minutes: 9
level: Intermediate
concepts: log probability, cross-entropy, perplexity
---

A classifier gives one answer per case, and you count the right ones. A language model does something else: for the text so far, it gives a probability to every word that could come next. Checking only whether its top word was right would throw most of that away. A model that gave the real next word a probability of 0.3 did much better than one that gave it 0.01, even when neither had it in first place.

So a language model is graded on a text it has not seen, word by word: how much probability did it give to the word that really came next? **Perplexity** turns those probabilities into one number. It is the standard measure for language models, and the quantity under it, the cross-entropy, is what they are trained to make small.

In this lesson you compute it for two models on the same six words. The two models are not real: each is a table of made-up probabilities, small enough to check by hand.

```python setup
import math

# The text the models are graded on, one word at a time.
words = ["the", "tea", "is", "too", "hot", "now"]

# For each position: the probabilities model A gave to some candidates for the next word,
# before it saw that word. The rest of each probability went to words that are not listed.
model_a = [
    {"the": 0.20, "i": 0.12, "a": 0.10},
    {"cat": 0.06, "tea": 0.05, "end": 0.04},
    {"is": 0.50, "was": 0.30, "cup": 0.05},
    {"hot": 0.30, "ready": 0.25, "too": 0.10},
    {"hot": 0.40, "cold": 0.30, "sweet": 0.20},
    {"to": 0.45, "now": 0.25, "for": 0.20},
]

# The same for model B.
model_b = [
    {"the": 0.10, "i": 0.10, "a": 0.10},
    {"cat": 0.02, "tea": 0.01, "end": 0.02},
    {"is": 0.30, "was": 0.30, "cup": 0.10},
    {"hot": 0.20, "ready": 0.10, "too": 0.05},
    {"hot": 0.40, "cold": 0.40, "sweet": 0.10},
    {"to": 0.30, "now": 0.02, "for": 0.30},
]
```

## step: true-probs

`words` is the text. `model_a` has one dictionary for each position: what model A predicted there, before it saw the word. The third dictionary, for example, is what it expected after "the tea".

Only one number in each dictionary counts for the grade: the probability of the word that really came. Finish `true_probs(model, words)`, which collects that number for every position.

```python starter
def true_probs(model, words):
    probs = []
    for dist, word in zip(model, words):
        probs.append(...)
    return probs

probs_a = true_probs(model_a, words)
print(probs_a)
```

```python solution
def true_probs(model, words):
    probs = []
    for dist, word in zip(model, words):
        probs.append(dist[word])
    return probs

probs_a = true_probs(model_a, words)
print(probs_a)
```

```python check
_need("true_probs", "probs_a")
assert callable(true_probs), "`true_probs` should be a function: `def true_probs(model, words):`."
_p = true_probs(model_a, words)
assert isinstance(_p, list) and len(_p) == len(words), "`true_probs` should return a list with one probability for each word."
assert all(isinstance(p, float) for p in _p), "Each entry should be a probability, a number. Look the word up in the dictionary for its position: `probs.append(dist[word])`."
assert _p == [0.20, 0.05, 0.50, 0.10, 0.40, 0.25], "`true_probs(model_a, words)` should be the probability model A gave to each real word: 0.2 for \"the\", 0.05 for \"tea\", and so on. Append `dist[word]`."
assert true_probs([{"the": 0.3, "a": 0.6}], ["a"]) == [0.6], "`true_probs` should work for any model and text, not only for model A. Use its arguments `model` and `words`, and append `dist[word]`."
assert probs_a == _p, "`probs_a` should be `true_probs(model_a, words)`."
```

- hint: `dist` is the dictionary for this position and `word` is the word that really came.
- hint: `probs.append(dist[word])`

> success: Model A gave "is" a probability of 0.5, a good guess after "the tea". It gave "tea" only 0.05: after "the", almost anything can follow.

## step: surprise

Turn each probability into a penalty: its logarithm with a minus sign in front. `math.log(x)` is the natural logarithm: `math.log(1)` is 0, and `math.log(0.5)` is about -0.69.

A probability of 1 gets the penalty 0: the model was sure and right. The smaller the probability, the larger the penalty: 0.69 for 0.5, and 4.6 for 0.01. The penalty measures how surprised the model was by the word.

Compute `losses_a`: the penalty for each probability in `probs_a`.

```python starter
losses_a = ...
print([round(x, 2) for x in losses_a])
```

```python solution
losses_a = [-math.log(p) for p in probs_a]
print([round(x, 2) for x in losses_a])
```

```python check
_need("losses_a")
assert isinstance(losses_a, list) and len(losses_a) == len(probs_a), "`losses_a` should be a list with one penalty for each probability: `[-math.log(p) for p in probs_a]`."
assert all(isinstance(x, float) for x in losses_a), "Each penalty should be a number: `-math.log(p)`."
assert all(x >= 0 for x in losses_a), "The penalties should be positive. The logarithm of a probability is negative, so put a minus sign in front: `-math.log(p)`."
assert all(abs(x - -math.log(p)) < 1e-9 for x, p in zip(losses_a, probs_a)), "Each penalty should be `-math.log(p)` for the probability `p` at the same position."
```

- hint: A list comprehension over `probs_a`, with `-math.log(p)` for each `p`.
- hint: `losses_a = [-math.log(p) for p in probs_a]`

> success: "tea" costs 3.0 and "is" costs 0.69. Why logarithms? The probability of the whole text is all six numbers multiplied, which becomes tiny fast. Logarithms turn that product into a sum, and a sum is easy to average.

## step: cross-entropy

The average penalty per word is called the **cross-entropy**. For $N$ words, where $p_i$ is the probability the model gave to the word that came at position $i$:

$$H = -\frac{1}{N} \sum_{i=1}^{N} \log p_i$$

Write `cross_entropy(probs)`: it takes a list of probabilities and returns the average of their penalties.

```python starter
def cross_entropy(probs):
    losses = [-math.log(p) for p in probs]
    return ...

print(cross_entropy(probs_a))
```

```python solution
def cross_entropy(probs):
    losses = [-math.log(p) for p in probs]
    return sum(losses) / len(losses)

print(cross_entropy(probs_a))
```

```python check
_need("cross_entropy")
assert callable(cross_entropy), "`cross_entropy` should be a function: `def cross_entropy(probs):`."
_h = cross_entropy(probs_a)
assert isinstance(_h, float), "`cross_entropy` should return one number, the average penalty: `return sum(losses) / len(losses)`."
assert abs(_h - sum(-math.log(p) for p in probs_a) / len(probs_a)) < 1e-9, "`cross_entropy(probs_a)` should be about 1.65: the sum of the penalties divided by how many there are."
assert abs(cross_entropy([1.0, 1.0])) < 1e-9, "For a model that gave every word the probability 1, the cross-entropy should be 0."
assert abs(cross_entropy([0.5, 0.25]) - (math.log(2) + math.log(4)) / 2) < 1e-9, "`cross_entropy` should work for any list of probabilities. Divide by `len(losses)`, not by 6."
```

- hint: An average is the sum divided by the number of items.
- hint: `return sum(losses) / len(losses)`

> success: About 1.65. Lower is better, and 0 would be a model that knew every word in advance. When people say a language model's "loss" went down in training, this is the number they mean.

## step: perplexity

A cross-entropy of 1.65 is hard to picture. **Perplexity** is the same information in a form you can read: $e$ to the power of the cross-entropy. `math.exp(x)` computes $e^x$, and it undoes `math.log`: `math.exp(math.log(4))` is 4.

Write `perplexity(probs)`.

```python starter
def perplexity(probs):
    return ...

ppl_a = perplexity(probs_a)
print(ppl_a)
```

```python solution
def perplexity(probs):
    return math.exp(cross_entropy(probs))

ppl_a = perplexity(probs_a)
print(ppl_a)
```

```python check
_need("perplexity", "ppl_a")
assert callable(perplexity), "`perplexity` should be a function: `def perplexity(probs):`."
_ppl = perplexity(probs_a)
assert isinstance(_ppl, float), "`perplexity` should return one number: `return math.exp(cross_entropy(probs))`."
assert abs(_ppl - math.exp(sum(-math.log(p) for p in probs_a) / len(probs_a))) < 1e-9, "`perplexity(probs_a)` should be about 5.21: `math.exp` of the cross-entropy."
assert abs(perplexity([0.5, 0.5]) - 2) < 1e-9, "`perplexity` should work for any list: a model that gave every word 0.5 has a perplexity of 2. Use `math.exp(cross_entropy(probs))`."
assert isinstance(ppl_a, float) and abs(ppl_a - _ppl) < 1e-9, "`ppl_a` should be `perplexity(probs_a)`."
```

- hint: You have `cross_entropy(probs)`. Give its result to `math.exp`.
- hint: `return math.exp(cross_entropy(probs))`

> success: About 5.2. Read it like this: over this text, model A was as unsure as if it had to choose among about 5 equally likely words each time.

## step: uniform

Test that reading on a model that knows nothing. Its vocabulary has 50 words, and it gives each of them the same probability, 1/50, whatever the text so far.

Build `uniform_probs`, the probability this model gave to each of the six real words, and compute its perplexity.

```python starter
uniform_probs = ...
ppl_uniform = ...
print(round(ppl_uniform, 2))
```

```python solution
uniform_probs = [1 / 50] * len(words)
ppl_uniform = perplexity(uniform_probs)
print(round(ppl_uniform, 2))
```

```python check
_need("uniform_probs", "ppl_uniform")
assert isinstance(uniform_probs, list) and len(uniform_probs) == len(words), "`uniform_probs` should be a list with one probability for each of the six words: `[1 / 50] * len(words)`."
assert all(isinstance(p, float) and abs(p - 1 / 50) < 1e-12 for p in uniform_probs), "Every probability in `uniform_probs` should be 1/50, which is 0.02: `[1 / 50] * len(words)`."
assert isinstance(ppl_uniform, float), "`ppl_uniform` should be a number: `perplexity(uniform_probs)`."
assert abs(ppl_uniform - 50) < 1e-6, "`ppl_uniform` should be 50: `perplexity(uniform_probs)`."
```

- hint: Six times the same number: `[1 / 50] * len(words)`.
- hint: `ppl_uniform = perplexity(uniform_probs)`

> success: 50: choosing among 50 equally likely words has a perplexity of exactly 50. This is the baseline for a language model. A perplexity near the size of the vocabulary means nothing was learned, and the best possible value is 1.

## step: compare

Model B read the same six words. Compute its perplexity, then set `better` to `"A"` or `"B"`: the model with the **lower** perplexity.

`x if test else y` gives `x` when the test is true and `y` when it is not.

```python starter
ppl_b = ...
better = ...
print("A:", round(ppl_a, 2), " B:", round(ppl_b, 2), " better:", better)
```

```python solution
ppl_b = perplexity(true_probs(model_b, words))
better = "A" if ppl_a < ppl_b else "B"
print("A:", round(ppl_a, 2), " B:", round(ppl_b, 2), " better:", better)
```

```python check
_need("ppl_b", "better")
assert isinstance(ppl_b, float), "`ppl_b` should be a number: `perplexity(true_probs(model_b, words))`."
_b = [d[w] for d, w in zip(model_b, words)]
assert abs(ppl_b - math.exp(sum(-math.log(p) for p in _b) / len(_b))) < 1e-9, "`ppl_b` should be about 14.24: first `true_probs(model_b, words)`, then `perplexity` of that list."
assert isinstance(better, str), "`better` should be the string \"A\" or \"B\": `\"A\" if ppl_a < ppl_b else \"B\"`."
assert better.strip().upper() == "A", "The better model is the one with the lower perplexity. `ppl_a` is smaller, so `better` should be \"A\"."
```

- hint: Model B's probabilities for the real words are `true_probs(model_b, words)`.
- hint: `ppl_b = perplexity(true_probs(model_b, words))` and `better = "A" if ppl_a < ppl_b else "B"`

> success: A: 5.21, B: 14.24. Model B was caught out twice: it gave "tea" 0.01 and "now" 0.02. A few very small probabilities for words that did come are what perplexity punishes most.

## recap

You graded a language model in four moves: take the probability it gave to each word that really came, turn each into a penalty with `-math.log`, average the penalties (the **cross-entropy**), and take `math.exp` of the average (the **perplexity**).

A perplexity of N reads as "as unsure as choosing among N equally likely words". Lower is better, 1 is perfect, and the size of the vocabulary is what a model that learned nothing gets.

Real evaluations differ in size and in three details. The text has many thousands of words, and the model must not have seen it in training. The pieces are tokens, not whole words, so two models can only be compared when they are graded on the same text cut into the same tokens. And a model must never give a real word the probability 0: `math.log(0)` fails, and the perplexity would be infinite.

Perplexity says how well a model predicts text. It does not say whether a chat assistant's answer is correct or useful.

Next: grading an answer that is a piece of text, by comparing it with a reference answer.
