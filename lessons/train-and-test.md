---
title: Training data and test data
summary: A model that memorizes its examples looks perfect and can still fail on new ones. Hold data back to see it.
minutes: 10
level: Intermediate
concepts: training set, test set, accuracy, overfitting
---

So far you measured each model on the same examples it was built from. That measures the wrong thing. A model is made for cases it has not seen, and a model can be very good on its own examples and poor on new ones.

The nearest-neighbour classifier shows this clearly. With `k = 1` it is always right about a fruit that it holds: the stored fruit nearest to that fruit is the fruit itself. That says nothing about the next fruit that arrives.

The remedy is to hold some data back. You split the examples into a **training set**, which the model gets, and a **test set**, which the model never sees and which you use to measure it. In this lesson you do that with 36 fruits, and compare `k = 1` with larger values of `k`.

The data is invented: 18 apples and 18 pears, less tidy than in the last lesson, and listed in a random order. `classify` is the function from the last lesson, with the labelled data as two more arguments.

```python setup
import numpy as np

# 36 fruits in a random order. Each row: width and height in centimetres.
points = np.array([
    [6.6, 6.9], [6.7, 7.0], [7.5, 8.6], [7.6, 5.9], [7.5, 7.9], [6.9, 8.0],
    [8.2, 7.1], [6.7, 7.5], [6.7, 8.2], [6.8, 6.7], [7.0, 8.0], [7.1, 7.5],
    [7.4, 6.2], [7.0, 7.4], [6.2, 8.2], [6.9, 6.9], [7.4, 8.7], [7.7, 6.2],
    [5.3, 8.4], [7.5, 6.8], [6.4, 8.0], [7.1, 6.7], [7.2, 7.4], [7.8, 7.5],
    [7.5, 6.6], [7.1, 6.5], [5.9, 8.2], [6.4, 6.8], [6.5, 8.4], [6.4, 7.7],
    [7.1, 8.7], [8.0, 8.1], [7.3, 7.3], [7.0, 6.1], [5.9, 7.3], [8.2, 8.6],
])
# The label of each fruit: 0 is an apple, 1 is a pear.
labels = np.array([1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0,
                   1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 1])
names = ["apple", "pear"]

def classify(new, k, points, labels):
    """The label that most of the k points nearest to `new` have."""
    dists = np.sqrt(((points - new) ** 2).sum(axis=1))
    neighbours = np.argsort(dists)[:k]
    return int(np.bincount(labels[neighbours]).argmax())
```

## step: seen

First, the measurement that misleads. The starter gives the classifier all 36 fruits, with `k = 1`, and asks it about each of those same 36 fruits.

Compute the **accuracy** of the answers: the share of predictions that are right. `predictions == labels` is `True` where a prediction is right, and `.mean()` of `True` and `False` values is the share of `True` ones.

```python starter
predictions = np.array([classify(p, 1, points, labels) for p in points])
acc_seen = ...
print("accuracy on fruits the model holds:", acc_seen)
```

```python solution
predictions = np.array([classify(p, 1, points, labels) for p in points])
acc_seen = (predictions == labels).mean()
print("accuracy on fruits the model holds:", acc_seen)
```

```python check
_need("predictions", "acc_seen")
assert isinstance(acc_seen, (int, float, np.integer, np.floating)) and not isinstance(acc_seen, bool), "`acc_seen` should be one number between 0 and 1: `(predictions == labels).mean()`."
assert abs(acc_seen - 36) > 1e-9, "36 is the number of right predictions. The accuracy is their share: use `.mean()`, not `.sum()`."
assert abs(acc_seen - 1.0) < 1e-9, "`acc_seen` should be the share of entries where `predictions` and `labels` agree: `(predictions == labels).mean()`."
```

- hint: Compare the two arrays with `==`, then take the mean of the result.
- hint: `acc_seen = (predictions == labels).mean()`

> success: 1.0: every answer is right. That is no achievement. For each fruit, the nearest stored fruit is the fruit itself, at distance 0, so the model reads the answer off its own data.

## step: split

Hold back the last 10 fruits as the test set, and keep the first 26 as the training set.

The rows are in a random order already, and that matters: if all the apples came first, the test set would hold nothing but pears.

A slice takes the rows: `points[:26]` is the first 26 and `points[26:]` is the rest. Split the labels in the same way, so that every fruit keeps its own label.

```python starter
train_points = points[:26]
train_labels = ...
test_points = ...
test_labels = ...
print(len(train_points), "fruits to learn from,", len(test_points), "to test on")
```

```python solution
train_points = points[:26]
train_labels = labels[:26]
test_points = points[26:]
test_labels = labels[26:]
print(len(train_points), "fruits to learn from,", len(test_points), "to test on")
```

```python check
_need("train_points", "train_labels", "test_points", "test_labels")
assert isinstance(train_points, np.ndarray) and np.array_equal(train_points, points[:26]), "`train_points` should be the first 26 rows: `points[:26]`."
assert isinstance(train_labels, np.ndarray) and train_labels.shape == (26,), "`train_labels` should be the labels of the first 26 fruits: `labels[:26]`."
assert np.array_equal(train_labels, labels[:26]), "`train_labels` should be the first 26 labels, in the same order as the fruits: `labels[:26]`."
assert isinstance(test_points, np.ndarray) and test_points.shape == (10, 2), "`test_points` should be the last 10 rows of `points`: `points[26:]`."
assert np.array_equal(test_points, points[26:]), "`test_points` should be the rows from position 26 on: `points[26:]`."
assert isinstance(test_labels, np.ndarray) and test_labels.shape == (10,), "`test_labels` should be the labels of the last 10 fruits: `labels[26:]`."
assert np.array_equal(test_labels, labels[26:]), "`test_labels` should be the labels from position 26 on: `labels[26:]`."
```

- hint: `labels[:26]` goes with `points[:26]`.
- hint: `test_points = points[26:]` and `test_labels = labels[26:]`

> success: 26 and 10. From here on the model gets the training set only. The test set plays the part of the fruits that arrive later.

## step: accuracy

Write `accuracy(k, ask_points, ask_labels)`. It asks the classifier about every point in `ask_points` and returns the share of answers that match `ask_labels`.

The part to fill in is the call of `classify` for one point `p`. The classifier must hold the training set and nothing else, so its last two arguments are `train_points` and `train_labels`.

```python starter
def accuracy(k, ask_points, ask_labels):
    predictions = np.array([... for p in ask_points])
    return (predictions == ask_labels).mean()

print(accuracy(3, test_points, test_labels))
```

```python solution
def accuracy(k, ask_points, ask_labels):
    predictions = np.array([classify(p, k, train_points, train_labels) for p in ask_points])
    return (predictions == ask_labels).mean()

print(accuracy(3, test_points, test_labels))
```

```python check
_need("accuracy")
assert callable(accuracy), "`accuracy` should be a function: `def accuracy(k, ask_points, ask_labels):`."
_out = accuracy(1, test_points, test_labels)
assert isinstance(_out, (int, float, np.integer, np.floating)) and not isinstance(_out, bool), "`accuracy` should return one number between 0 and 1. Inside the brackets: `classify(p, k, train_points, train_labels)`."
_ref = lambda k, pts, labs: float(np.mean([classify(p, k, points[:26], labels[:26]) == l for p, l in zip(pts, labs)]))
assert not (abs(_out - 1.0) < 1e-9), "`accuracy(1, test_points, test_labels)` is 1.0, which means that the classifier holds the test fruits too. Give it the training set only: `classify(p, k, train_points, train_labels)`."
assert abs(_out - _ref(1, points[26:], labels[26:])) < 1e-9, "`accuracy(1, test_points, test_labels)` should be 0.7. Inside the brackets: `classify(p, k, train_points, train_labels)`."
assert abs(accuracy(5, points[:26], labels[:26]) - _ref(5, points[:26], labels[:26])) < 1e-9, "`accuracy` should use its arguments `k` and `ask_points`: `classify(p, k, train_points, train_labels)`."
assert abs(accuracy(3, points[30:], labels[30:]) - _ref(3, points[30:], labels[30:])) < 1e-9, "`accuracy` should work for any points it is asked about, not only for the test set. Loop over `ask_points` and pass each `p` to `classify`."
```

- hint: `classify` takes the point, then `k`, then the labelled points and their labels.
- hint: `classify(p, k, train_points, train_labels)`

> success: 0.8 with three neighbours: the classifier is right about 8 of the 10 fruits it has never seen.

## step: k-one

Now measure `k = 1` twice: on the training set, which the model holds, and on the test set, which it has never seen.

```python starter
train_acc_1 = accuracy(1, train_points, train_labels)
test_acc_1 = ...
print("k = 1, training set:", train_acc_1)
print("k = 1, test set:    ", test_acc_1)
```

```python solution
train_acc_1 = accuracy(1, train_points, train_labels)
test_acc_1 = accuracy(1, test_points, test_labels)
print("k = 1, training set:", train_acc_1)
print("k = 1, test set:    ", test_acc_1)
```

```python check
_need("train_acc_1", "test_acc_1")
assert isinstance(test_acc_1, (int, float, np.integer, np.floating)) and not isinstance(test_acc_1, bool), "`test_acc_1` should be one number: `accuracy(1, test_points, test_labels)`."
_ref = lambda k, pts, labs: float(np.mean([classify(p, k, points[:26], labels[:26]) == l for p, l in zip(pts, labs)]))
assert abs(test_acc_1 - _ref(1, points[26:], labels[26:])) < 1e-9, "`test_acc_1` should be the accuracy with `k = 1` on the test set, which is 0.7: `accuracy(1, test_points, test_labels)`."
assert abs(train_acc_1 - 1.0) < 1e-9, "`train_acc_1` should be the accuracy with `k = 1` on the training set: `accuracy(1, train_points, train_labels)`."
```

- hint: The same call as for the training set, with the two test arrays.
- hint: `test_acc_1 = accuracy(1, test_points, test_labels)`

> success: 1.0 on the training set and 0.7 on the test set. The model is perfect on what it holds and wrong about 3 new fruits in 10. This gap has a name: **overfitting**. The model follows its own examples, the unusual ones included, more closely than the pattern behind them.

## step: larger-k

With `k = 5`, five neighbours vote, and one unusual fruit cannot decide alone. Measure both accuracies again.

```python starter
train_acc_5 = ...
test_acc_5 = ...
print("k = 5, training set:", round(train_acc_5, 2))
print("k = 5, test set:    ", round(test_acc_5, 2))
```

```python solution
train_acc_5 = accuracy(5, train_points, train_labels)
test_acc_5 = accuracy(5, test_points, test_labels)
print("k = 5, training set:", round(train_acc_5, 2))
print("k = 5, test set:    ", round(test_acc_5, 2))
```

```python check
_need("train_acc_5", "test_acc_5")
_number = (int, float, np.integer, np.floating)
assert isinstance(train_acc_5, _number) and isinstance(test_acc_5, _number), "`train_acc_5` and `test_acc_5` should each be one number: `accuracy(5, train_points, train_labels)` and `accuracy(5, test_points, test_labels)`."
_ref = lambda k, pts, labs: float(np.mean([classify(p, k, points[:26], labels[:26]) == l for p, l in zip(pts, labs)]))
assert abs(train_acc_5 - _ref(5, points[:26], labels[:26])) < 1e-9, "`train_acc_5` should be the accuracy with `k = 5` on the training set: `accuracy(5, train_points, train_labels)`."
assert abs(test_acc_5 - _ref(5, points[26:], labels[26:])) < 1e-9, "`test_acc_5` should be the accuracy with `k = 5` on the test set: `accuracy(5, test_points, test_labels)`."
```

- hint: Call `accuracy` as in the last step, with 5 as its first argument.
- hint: `train_acc_5 = accuracy(5, train_points, train_labels)` and `test_acc_5 = accuracy(5, test_points, test_labels)`

> success: About 0.85 on the training set and 0.9 on the test set. The model got worse on the fruits it holds and better on new ones. New fruits are what the model is for, so `k = 5` is the better model.

## step: many-k

Is a larger `k` always better? Try several values. Fill `test_accs` with the test accuracy for each `k` in `ks`, in the same order.

```python starter
ks = [1, 3, 5, 9, 15, 25]
test_accs = []
for k in ks:
    ...

for k, acc in zip(ks, test_accs):
    print("k =", k, " training:", round(accuracy(k, train_points, train_labels), 2), " test:", round(acc, 2))
```

```python solution
ks = [1, 3, 5, 9, 15, 25]
test_accs = []
for k in ks:
    test_accs.append(accuracy(k, test_points, test_labels))

for k, acc in zip(ks, test_accs):
    print("k =", k, " training:", round(accuracy(k, train_points, train_labels), 2), " test:", round(acc, 2))
```

```python check
_need("ks", "test_accs")
assert isinstance(test_accs, (list, np.ndarray)), "`test_accs` should be a list. Start with `test_accs = []` and append to it in the loop."
assert len(test_accs) == 6, "`test_accs` should have one entry for each of the six values of `k`. Inside the loop: `test_accs.append(accuracy(k, test_points, test_labels))`."
assert all(isinstance(a, (int, float, np.integer, np.floating)) for a in test_accs), "Every entry of `test_accs` should be an accuracy: `test_accs.append(accuracy(k, test_points, test_labels))`."
_ref = lambda k, pts, labs: float(np.mean([classify(p, k, points[:26], labels[:26]) == l for p, l in zip(pts, labs)]))
assert np.allclose(test_accs, [_ref(k, points[26:], labels[26:]) for k in [1, 3, 5, 9, 15, 25]]), "Each entry of `test_accs` should be the accuracy on the test set for the `k` in the same position: `test_accs.append(accuracy(k, test_points, test_labels))`."
```

- hint: Inside the loop, `k` is one value. Compute the test accuracy for it and add it to the list.
- hint: `test_accs.append(accuracy(k, test_points, test_labels))`

> success: The test accuracy rises from 0.7 to 0.9, stays there up to `k = 15`, and falls to 0.4 at `k = 25`. With 25 of the 26 training fruits voting, the 14 apples always win, whatever the shape of the new fruit. A `k` that is too small follows single examples, and one that is too large ignores the data.

## recap

You measured a model the honest way:

- The **training set** is what the model learns from. The **test set** is held back and used only to measure.
- Accuracy on the training set says how well the model fits what it has seen. Accuracy on the test set says how well it does on new cases, and that is the number to report.
- **Overfitting** is the gap between the two: a model that has memorized its examples, with `k = 1` as the extreme case. A model can also be too simple, as with `k = 25`. That is called underfitting.

The real thing differs in size and in care. Your test set has 10 fruits, so one fruit moves the accuracy by 0.1, and another random split would give somewhat different numbers. Real test sets hold thousands of examples. You also chose `k` by looking at the test accuracy, which lets some knowledge of the test set into the model. In practice a third part of the data, the **validation set**, is used for such choices, and the test set is used once, at the end.

That completes this track. A model is a function with parameters, or with stored examples. Training is a search for the parameters with the lowest loss. Data the model has not seen tells you whether the result is any good. The largest models are built and judged in the same way.

Two tracks continue from here: "How a language model picks the next word" shows what such a model computes, and "Training: learning by small steps" replaces the search over every candidate with gradient descent.
