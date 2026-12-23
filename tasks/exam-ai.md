## shape-params
title: Weights in a layer
level: Beginner
lesson: counting-parameters
def: parameters(inputs, outputs)
gives: 8

A layer connects every input to every output with one weight, and every output has one bias. Return how many numbers the layer learns.

```python solution
def parameters(inputs, outputs):
    return inputs * outputs + outputs
```

```python cases
3, 2
784, 128
1, 1
```

## column-means
title: The average of each column
level: Beginner
lesson: array-maths
def: column_means(table)
gives: [2.0, 5.0]

`table` is a list of rows, one per example. Return the average of each column. You can use NumPy or plain Python.

```python solution
import numpy as np


def column_means(table):
    return np.array(table).mean(axis=0)
```

```python cases
[[1, 4], [3, 6]]
[[2, 2, 2]]
[[0], [1], [5]]
```

## baseline
title: The simplest model
level: Beginner
lesson: accuracy-and-baselines
def: baseline(labels)
gives: 0.75

A model that always answers with the most common label is a baseline. Return its accuracy on these labels. The list is never empty.

```python solution
def baseline(labels):
    return max(labels.count(label) for label in labels) / len(labels)
```

```python cases
["spam", "ok", "ok", "ok"]
[1]
[0, 1, 0, 1]
```

## split-data
title: Train and test
level: Beginner
lesson: train-and-test
def: split(rows, share)
gives: ([1, 2, 3, 4], [5])

Return the pair `(train, test)`. The first `share` of the rows (a number from 0 to 1) is for training and the rest for testing. Round the number of training rows down.

```python solution
def split(rows, share):
    n = int(len(rows) * share)
    return rows[:n], rows[n:]
```

```python cases
[1, 2, 3, 4, 5], 0.8
[1, 2, 3], 0.5
[1, 2], 0
```

## vocabulary
title: Number the words
level: Beginner
lesson: tokens
def: vocabulary(text)
gives: {'the': 0, 'cat': 1, 'and': 2, 'dog': 3}

Give each different word of `text` a number, starting at 0, in the order in which the words first appear. Return the dictionary from word to number.

```python solution
def vocabulary(text):
    ids = {}
    for word in text.split():
        ids.setdefault(word, len(ids))
    return ids
```

```python cases
"the cat and the dog"
"a a a"
""
```

## relu
title: Switch off the negatives
level: Beginner
lesson: one-neuron
def: relu(values)
gives: [0, 0, 3]

ReLU replaces every negative number by 0 and leaves the others as they are. Return the result for a list.

```python solution
def relu(values):
    return [max(0, v) for v in values]
```

```python cases
[-2, 0, 3]
[1.5, -0.5]
[]
```

## argmax-label
title: From scores to a label
level: Beginner
lesson: classifying-points
def: label(scores, names)
gives: 'dog'

`scores` has one score per class, and `names` the names of the classes in the same order. Return the name with the highest score.

```python solution
def label(scores, names):
    return names[scores.index(max(scores))]
```

```python cases
[0.1, 0.7, 0.2], ["cat", "dog", "bird"]
[-3, -1], ["a", "b"]
[2], ["only"]
```

## neuron
title: One neuron
level: Intermediate
lesson: one-neuron
def: neuron(x, w, b)
gives: 0.5

A neuron multiplies each input by its weight, adds everything up, adds the bias `b`, and puts the result `z` through the sigmoid, `1 / (1 + e**-z)`. Return its output.

```python solution
import math


def neuron(x, w, b):
    z = sum(xi * wi for xi, wi in zip(x, w)) + b
    return 1 / (1 + math.exp(-z))
```

```python cases
[1, 2], [2, -1], 0
[1], [1], 1
[0.5, 0.5], [-2, -4], 0.5
```

## temperature
title: Sharper or flatter
level: Intermediate
lesson: temperature
def: probabilities(scores, temperature)
gives: [0.5, 0.5]

Divide the scores by the temperature, then apply softmax: `e` to the power of each, divided by the sum of those. Return the probabilities.

```python solution
import math


def probabilities(scores, temperature):
    powers = [math.exp(s / temperature) for s in scores]
    return [p / sum(powers) for p in powers]
```

```python cases
[1, 1], 0.7
[1, 2, 3], 0.5
[1, 2, 3], 2
```

## precision-recall
title: Precision and recall
level: Intermediate
lesson: precision-and-recall
def: scores(predicted, actual)
gives: (0.5, 1.0)

Both lists hold `True` and `False`. Return the pair `(precision, recall)`. If a division would be by 0, use 0 for that number.

```python solution
def scores(predicted, actual):
    hits = sum(p and a for p, a in zip(predicted, actual))
    said, real = sum(predicted), sum(actual)
    return (hits / said if said else 0, hits / real if real else 0)
```

```python cases
[True, True, False], [True, False, False]
[True, False, True, False], [True, True, True, True]
[False, False], [True, False]
```

## next-word
title: The most likely next word
level: Intermediate
lesson: counting-next-words
def: next_word(text, word)
gives: 'cat'

Return the word that most often comes right after `word` in `text`. If there is a tie, return the one that followed it first. If nothing ever follows it, return `None`.

```python solution
def next_word(text, word):
    words = text.split()
    counts = {}
    for a, b in zip(words, words[1:]):
        if a == word:
            counts[b] = counts.get(b, 0) + 1
    return max(counts, key=counts.get) if counts else None
```

```python cases
"the cat saw the dog and the cat ran", "the"
"a b a c", "a"
"one two", "two"
```

## nearest
title: Copy the nearest neighbour
level: Intermediate
lesson: nearest-neighbours
def: classify(point, examples)
gives: 'red'

`examples` is a list of `(point, label)` pairs, and every point has two coordinates. Return the label of the example closest to `point`. No two are equally close.

```python solution
def classify(point, examples):
    def far(example):
        (x, y), _ = example
        return (x - point[0]) ** 2 + (y - point[1]) ** 2

    return min(examples, key=far)[1]
```

```python cases
(0, 0), [((1, 1), "red"), ((5, 5), "blue")]
(4, 4), [((1, 1), "red"), ((5, 5), "blue")]
(0, 9), [((0, 0), "a"), ((9, 9), "b"), ((0, 7), "c")]
```

## batches
title: Cut into batches
level: Intermediate
lesson: mini-batches
def: batch_means(values, size)
gives: [1.5, 3.5, 5.0]

Cut the values into batches of `size`; the last one may be smaller. Return the average of each batch.

```python solution
def batch_means(values, size):
    batches = [values[i : i + size] for i in range(0, len(values), size)]
    return [sum(b) / len(b) for b in batches]
```

```python cases
[1, 2, 3, 4, 5], 2
[4, 6], 2
[], 3
```

## noise
title: Mix in the noise
level: Intermediate
lesson: adding-noise
def: noisy(image, noise, keep)
gives: [0.6, 0.8]

Diffusion mixes a picture with noise: `sqrt(keep) * image + sqrt(1 - keep) * noise`, value by value. Return the mixture. You can use NumPy or plain Python.

```python solution
def noisy(image, noise, keep):
    return [keep**0.5 * x + (1 - keep) ** 0.5 * n for x, n in zip(image, noise)]
```

```python cases
[1, 0], [0, 1], 0.36
[2, 4], [1, 1], 1
[1, 1], [0.5, -0.5], 0.5
```

## fit
title: Fit a line by small steps
level: Advanced
lesson: two-parameters
def: fit(xs, ys, rate, steps)
gives: (1.3, 0.8)

A model predicts `w * x + b`. Start with `w = 0` and `b = 0`. In every step, work out the error `prediction - y` of each example, then move both numbers against the slope of the mean squared error: `w` by `rate` times the average of `2 * error * x`, and `b` by `rate` times the average of `2 * error`. Return `(w, b)`.

```python solution
def fit(xs, ys, rate, steps):
    w = b = 0
    n = len(xs)
    for _ in range(steps):
        errors = [w * x + b - y for x, y in zip(xs, ys)]
        dw = sum(2 * e * x for e, x in zip(errors, xs)) / n
        db = sum(2 * e for e in errors) / n
        w, b = w - rate * dw, b - rate * db
    return w, b
```

```python cases
[1, 2], [3, 5], 0.1, 1
[1, 2], [4, 6], 0.1, 0
[0, 1, 2], [1, 3, 5], 0.1, 25
```

## attention
title: Attention weights
level: Advanced
lesson: attention-weights
def: attend(query, keys, values)
gives: 3.0

Score each key with its dot product with the query. Turn the scores into weights with softmax. Return the weighted sum of `values`, which are plain numbers.

```python solution
import math


def attend(query, keys, values):
    scores = [sum(q * k for q, k in zip(query, key)) for key in keys]
    powers = [math.exp(s) for s in scores]
    return sum(p * v for p, v in zip(powers, values)) / sum(powers)
```

```python cases
[1, 0], [[0, 1], [0, 2]], [2, 4]
[1, 1], [[1, 0], [2, 1]], [10, 20]
[2], [[1], [0], [-1]], [1, 2, 3]
```

## causal
title: No looking ahead
level: Advanced
lesson: causal-mask
def: mask(scores)
gives: [[1.0, 0.0], [0.5, 0.5]]

`scores` is a square list of rows of attention scores. Word `i` may only look at words `0` to `i`. Return the weights: softmax over the allowed scores of each row, and 0 for the others.

```python solution
import math


def mask(scores):
    out = []
    for i, row in enumerate(scores):
        powers = [math.exp(s) if j <= i else 0 for j, s in enumerate(row)]
        out.append([p / sum(powers) for p in powers])
    return out
```

```python cases
[[3, 9], [1, 1]]
[[0]]
[[1, 2, 3], [1, 2, 3], [1, 2, 3]]
```

## perplexity
title: How surprised is the model?
level: Advanced
lesson: perplexity
def: perplexity(probabilities)
gives: 4.0

The list holds the probability the model gave to each word that really came next. Perplexity is `e` to the power of the average of `-log(p)`, with the natural logarithm. Return it.

```python solution
import math


def perplexity(probabilities):
    return math.exp(sum(-math.log(p) for p in probabilities) / len(probabilities))
```

```python cases
[0.25, 0.25]
[1, 1, 1]
[0.5, 0.1, 0.9]
```
