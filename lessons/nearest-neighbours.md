---
title: Nearest neighbours
summary: A model with no parameters: label a new fruit by finding the labelled fruits most similar to it and letting them vote.
minutes: 9
level: Intermediate
concepts: distance, k-nearest neighbours, classification, voting
---

The models so far had parameters, and training was a search for good values. There is a kind of model with no parameters at all. It keeps every example it was given, and to judge a new case it looks for the examples that are most similar to it. The method is called **nearest neighbours**.

The example: a fruit seller has measured the width and the height of some apples and pears, in centimetres. Apples tend to be wider than they are tall, and pears taller than they are wide. A new fruit arrives with its two measurements and no label. Which is it?

In this lesson you measure how far apart two fruits are, find the labelled fruits closest to the new one, and let them vote. The data is invented: eight apples and eight pears.

```python setup
import numpy as np

# Sixteen fruits. Each row: width and height in centimetres.
points = np.array([
    [7.4, 6.8], [7.9, 7.1], [7.0, 6.5], [8.1, 7.4],
    [7.6, 7.0], [6.8, 6.6], [7.2, 7.3], [6.6, 8.0],
    [6.0, 8.6], [6.5, 9.1], [5.8, 8.2], [6.9, 9.4],
    [6.3, 8.9], [7.0, 8.8], [6.1, 9.3], [6.7, 8.4],
])
# The label of each fruit: 0 is an apple, 1 is a pear.
labels = np.array([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1])
names = ["apple", "pear"]

# A new fruit, without a label.
new = np.array([6.7, 8.1])
```

## step: distance

Two fruits are similar when their measurements are close. Think of each fruit as a point on paper: its width says how far across, its height how far up. The **distance** between two points `a` and `b` is the length of the straight line between them:

$$d = \sqrt{(a_1 - b_1)^2 + (a_2 - b_2)^2}$$

$a_1$ and $a_2$ are the width and the height of the first fruit, and $b_1$ and $b_2$ those of the second. In NumPy: subtract the two arrays, square the result with `** 2`, add up the entries with `.sum()`, and take the square root with `np.sqrt(...)`.

Write `distance(a, b)`.

```python starter
def distance(a, b):
    return ...

print("two apples:    ", distance(points[0], points[1]))
print("apple and pear:", distance(points[0], points[8]))
```

```python solution
def distance(a, b):
    return np.sqrt(((a - b) ** 2).sum())

print("two apples:    ", distance(points[0], points[1]))
print("apple and pear:", distance(points[0], points[8]))
```

```python check
_need("distance")
assert callable(distance), "`distance` should be a function: `def distance(a, b):`."
_d = distance(np.array([0.0, 0.0]), np.array([3.0, 4.0]))
assert isinstance(_d, (int, float, np.integer, np.floating)) and not isinstance(_d, bool), "`distance` should return one number: `return np.sqrt(((a - b) ** 2).sum())`."
assert abs(_d - 25) > 1e-9, "The distance between (0, 0) and (3, 4) should be 5, not 25. Take the square root of the sum: `np.sqrt(...)`."
assert abs(_d - 5) < 1e-9, "The distance between the points (0, 0) and (3, 4) should be 5. Square the differences, add them up, then take the square root: `np.sqrt(((a - b) ** 2).sum())`."
assert abs(distance(points[0], points[8]) - float(np.sqrt(((points[0] - points[8]) ** 2).sum()))) < 1e-9, "`distance` should use its arguments `a` and `b`, so that it works for any two points."
assert abs(distance(points[3], points[3])) < 1e-9, "The distance from a point to itself should be 0."
```

- hint: Build it from the inside out: `a - b`, then `** 2`, then `.sum()`, then `np.sqrt(...)`.
- hint: `return np.sqrt(((a - b) ** 2).sum())`

> success: The two apples are about 0.58 apart, the apple and the pear about 2.28. A small distance means similar fruits.

## step: all-distances

Now the distance from the new fruit to each of the sixteen labelled ones. NumPy does that without a loop.

`points - new` subtracts the new fruit from every row of `points`. After squaring, `.sum(axis=1)` adds up along each row, which leaves one number for each fruit:

```python
table = np.array([[1, 2], [3, 4]])
table.sum(axis=1)   # array([3, 7])
```

Compute `dists`: an array of sixteen distances.

```python starter
dists = ...
print(np.round(dists, 2))
```

```python solution
dists = np.sqrt(((points - new) ** 2).sum(axis=1))
print(np.round(dists, 2))
```

```python check
_need("dists")
assert isinstance(dists, (np.ndarray, np.generic, list)), "`dists` should be a NumPy array: `np.sqrt(((points - new) ** 2).sum(axis=1))`."
assert np.shape(dists) == (len(points),) and np.asarray(dists).dtype.kind == "f", "`dists` should hold one distance for each of the 16 fruits. `.sum(axis=1)` adds up along each row; `.sum()` alone adds everything into one number."
assert np.allclose(np.asarray(dists), np.sqrt(((points - new) ** 2).sum(axis=1))), "Each entry of `dists` should be the distance from `new` to one fruit: `np.sqrt(((points - new) ** 2).sum(axis=1))`."
```

- hint: It is the formula of `distance`, with `points - new` inside and `.sum(axis=1)` in place of `.sum()`.
- hint: `dists = np.sqrt(((points - new) ** 2).sum(axis=1))`

> success: Sixteen distances. The smallest, 0.14, is in position 7, and the next, 0.3, is the last one.

## step: nearest

The first rule to try: find the labelled fruit closest to the new one, and give the new fruit the same label.

`np.argmin(dists)` is the position of the smallest distance. Store it in `nearest`.

```python starter
nearest = ...
print("nearest fruit:", points[nearest], "label:", names[labels[nearest]])
```

```python solution
nearest = int(np.argmin(dists))
print("nearest fruit:", points[nearest], "label:", names[labels[nearest]])
```

```python check
_need("nearest")
assert isinstance(nearest, (int, np.integer)) and not isinstance(nearest, bool), "`nearest` should be a position, a whole number: `int(np.argmin(dists))`."
assert int(nearest) == int(np.argmin(np.sqrt(((points - new) ** 2).sum(axis=1)))), "`nearest` should be the position of the smallest distance, which is 7: `int(np.argmin(dists))`."
```

- hint: You want the position of the smallest entry of `dists`, not the entry itself.
- hint: `nearest = int(np.argmin(dists))`

> success: The nearest fruit is an apple, so by this rule the new fruit is an apple. But look at that apple: 6.6 wide and 8.0 high, an apple with the shape of a pear. One unusual example decides the answer.

## step: k-nearest

A safer rule asks more than one neighbour. `np.argsort(dists)` gives the positions of all the fruits, in order from the smallest distance to the largest:

```python
np.argsort(np.array([0.9, 0.2, 0.5]))   # array([1, 2, 0])
```

The first three entries of that result are the three nearest fruits. Take them with the slice `[:3]` and store them in `neighbours`.

```python starter
neighbours = ...
print("positions:", neighbours)
print("labels:   ", labels[neighbours])
```

```python solution
neighbours = np.argsort(dists)[:3]
print("positions:", neighbours)
print("labels:   ", labels[neighbours])
```

```python check
_need("neighbours")
assert isinstance(neighbours, (list, np.ndarray)), "`neighbours` should be an array of positions: `np.argsort(dists)[:3]`."
assert len(neighbours) == 3, "`neighbours` should hold three positions. Take the first three of the sorted positions: `np.argsort(dists)[:3]`."
assert all(isinstance(i, (int, np.integer)) for i in neighbours), "`neighbours` should hold positions, not distances. `np.argsort` gives positions; `np.sort` gives the sorted values."
assert sorted(int(i) for i in neighbours) == sorted(int(i) for i in np.argsort(np.sqrt(((points - new) ** 2).sum(axis=1)))[:3]), "`neighbours` should be the positions of the three smallest distances: 7, 15 and 13. Take the first three, `[:3]`, not the last three."
```

- hint: `np.argsort(dists)` puts the position of the nearest fruit first.
- hint: `neighbours = np.argsort(dists)[:3]`

> success: Positions 7, 15 and 13. The unusual apple comes first, and then two pears.

## step: vote

Each neighbour votes with its label, and the label with the most votes wins.

`np.bincount(votes)` counts how often each of the numbers 0, 1, 2 and so on appears in an array:

```python
np.bincount(np.array([0, 2, 2, 2]))   # array([1, 0, 3])
```

Here, position 0 of the result is the number of votes for apple and position 1 the number for pear. The winner is the position of the largest count, and you know the function for that.

```python starter
votes = labels[neighbours]
counts = ...
winner = ...
print("votes:", votes, "counts:", counts)
print("the vote says:", names[winner])
```

```python solution
votes = labels[neighbours]
counts = np.bincount(votes)
winner = int(np.argmax(counts))
print("votes:", votes, "counts:", counts)
print("the vote says:", names[winner])
```

```python check
_need("votes", "counts", "winner")
assert isinstance(counts, (list, tuple, np.ndarray)), "`counts` should be an array with the number of votes for each label: `np.bincount(votes)`."
assert [int(c) for c in np.asarray(counts).ravel()] == [1, 2], "`counts` should be 1 vote for apple and 2 for pear: `np.bincount(votes)`."
assert isinstance(winner, (int, np.integer)) and not isinstance(winner, bool), "`winner` should be a label, 0 or 1: the position of the largest count, `int(np.argmax(counts))`."
assert int(winner) == 1, "`winner` should be 1, the label with the most votes: `int(np.argmax(counts))`."
```

- hint: `np.bincount(votes)` gives the counts, and `np.argmax` gives the position of the largest entry.
- hint: `counts = np.bincount(votes)` and then `winner = int(np.argmax(counts))`

> success: Two votes to one for pear. With three neighbours, the unusual apple is outvoted.

## step: classify

Put the steps into one function. `classify(new, k)` returns the label, 0 or 1, that most of the `k` nearest fruits have.

The number of neighbours that vote is usually called **k**, and that gives the method its full name: k-nearest neighbours.

```python starter
def classify(new, k):
    dists = np.sqrt(((points - new) ** 2).sum(axis=1))
    neighbours = ...
    return ...

for k in [1, 3, 5]:
    print("k =", k, "->", names[classify(new, k)])
```

```python solution
def classify(new, k):
    dists = np.sqrt(((points - new) ** 2).sum(axis=1))
    neighbours = np.argsort(dists)[:k]
    return int(np.bincount(labels[neighbours]).argmax())

for k in [1, 3, 5]:
    print("k =", k, "->", names[classify(new, k)])
```

```python check
_need("classify")
assert callable(classify), "`classify` should be a function: `def classify(new, k):`."
_out = classify(new, 3)
assert isinstance(_out, (int, np.integer)) and not isinstance(_out, bool), "`classify` should return a label, 0 or 1, not a name: `return int(np.bincount(labels[neighbours]).argmax())`."
assert int(_out) == 1, "`classify(new, 3)` should be 1, a pear: two of the three nearest fruits are pears. Count the votes of `labels[neighbours]` and return the position of the largest count."
assert int(classify(new, 1)) == 0, "`classify(new, 1)` should be 0: with `k = 1` only the nearest fruit decides, and that is the unusual apple. Take the first `k` positions: `np.argsort(dists)[:k]`."
assert int(classify(new, 5)) == 1, "`classify(new, 5)` should be 1: four of the five nearest fruits are pears. Take the first `k` positions: `np.argsort(dists)[:k]`."
assert int(classify(np.array([7.5, 6.9]), 3)) == 0, "`classify` should use its argument `new`, so that it works for any fruit: a fruit 7.5 wide and 6.9 high is among the apples, so `classify(np.array([7.5, 6.9]), 3)` should be 0."
assert int(classify(np.array([6.2, 9.0]), 5)) == 1, "A fruit 6.2 wide and 9.0 high has five pears as its nearest neighbours, so `classify(np.array([6.2, 9.0]), 5)` should be 1. Count the votes with `np.bincount(labels[neighbours])` and return the position of the largest count."
```

- hint: The neighbours are the first `k` sorted positions: `neighbours = np.argsort(dists)[:k]`.
- hint: `return int(np.bincount(labels[neighbours]).argmax())`

> success: `k = 1` says apple, `k = 3` and `k = 5` say pear. The same data gives different answers for different values of `k`. With two classes, an odd `k` means that a vote cannot end in a tie.

## recap

You built a **k-nearest-neighbours** classifier: measure the distance from the new point to every labelled point, take the `k` closest, and let their labels vote.

This model has no parameters to search for, so there is no training: the data is the model. What it does have is `k`, a setting that you choose before the model is used. Such a setting is called a **hyperparameter**.

Real uses differ in three ways. A point has more than two measurements, often hundreds, and the same distance works for any number of them. The measurements have to be on comparable scales: with a height in centimetres and a weight in grams, the weight would decide almost every distance, so each measurement is rescaled first. And every answer needs a distance to every stored example, which is slow for millions of them, so real systems use data structures that find near points without checking them all.

Next: is `k = 1` or `k = 3` the better model? Counting mistakes on the fruits the model already holds cannot tell you, and the next lesson shows what can.
