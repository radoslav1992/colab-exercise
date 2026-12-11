---
title: What a model is
summary: A model is a function with a number inside that you can change. Build one that predicts who passes an exam.
minutes: 7
level: Beginner
concepts: model, parameter, prediction, threshold
---

"Training a model" sounds like a large thing. The model itself is small. A **model** is a function: it takes what you know about a case and returns a guess about what you do not know. Inside the function there is a number that can be changed, and changing it changes the guesses. That number is a **parameter**.

In this lesson the model guesses whether a student passes an exam, from the hours the student studied. It has one parameter. The models behind a chat assistant have billions, and each of them is still a number inside a function.

The data is invented: twelve students, the hours each one studied, and whether they passed (`1`) or failed (`0`). Both are NumPy arrays, so a comparison such as `hours >= 3` is made for every student at once.

```python setup
import numpy as np

# Twelve students: hours of study, and whether they passed (1) or failed (0).
hours  = np.array([1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 7.0])
passed = np.array([0,   0,   0,   0,   1,   0,   0,   1,   1,   1,   1,   1])
```

## step: rule

Start with a guess of your own: a student who studied at least 3 hours passes.

`hours >= 3` gives an array of `True` and `False`, one for each student. Adding `.astype(int)` turns `True` into `1` and `False` into `0`, the same form as `passed`:

```python
(np.array([2, 8, 5]) >= 5).astype(int)   # array([0, 1, 1])
```

Compute `predictions` for the twelve students.

```python starter
predictions = ...
print("predicted:", predictions)
print("really:   ", passed)
```

```python solution
predictions = (hours >= 3).astype(int)
print("predicted:", predictions)
print("really:   ", passed)
```

```python check
_need("predictions")
assert isinstance(predictions, (np.ndarray, list)), "`predictions` should be a NumPy array: `(hours >= 3).astype(int)`."
_p = np.asarray(predictions)
assert _p.shape == hours.shape, "`predictions` should have one entry for each of the twelve students. Compare the whole array: `hours >= 3`."
assert _p.dtype.kind in "biu", "`predictions` should hold 0 and 1 (or `True` and `False`): `(hours >= 3).astype(int)`."
assert np.array_equal(_p.astype(int), (hours >= 3).astype(int)), "`predictions` should be 1 for every student with at least 3 hours and 0 for the others: `(hours >= 3).astype(int)`."
```

- hint: Compare `hours` with 3, then turn the result into 0 and 1.
- hint: `predictions = (hours >= 3).astype(int)`

> success: The two rows agree for most students, but not for all of them. Look at the students with 3.5 and 4 hours.

## step: count

How good is the rule? Count the students it gets right.

`predictions == passed` compares the two arrays entry by entry and gives `True` where they agree. `.sum()` of such an array counts the `True` entries. Store the count in `n_right`.

```python starter
n_right = ...
print(n_right, "right out of", len(hours))
```

```python solution
n_right = (predictions == passed).sum()
print(n_right, "right out of", len(hours))
```

```python check
_need("n_right")
assert isinstance(n_right, (int, np.integer)) and not isinstance(n_right, bool), "`n_right` should be a whole number: `(predictions == passed).sum()`."
assert int(n_right) != 2, "2 is the number of mistakes. Count where the arrays agree: `(predictions == passed).sum()`."
assert int(n_right) == int(((hours >= 3).astype(int) == passed).sum()), "`n_right` should be the number of students for whom `predictions` and `passed` agree: `(predictions == passed).sum()`."
```

- hint: `predictions == passed` is `True` where the rule is right.
- hint: `n_right = (predictions == passed).sum()`

> success: 10 out of 12. The rule is wrong about the students with 3.5 and 4 hours: they studied more than 3 hours and still failed.

## step: parameter

The 3 in the rule was a guess. Make it something you can change. Write the rule as a function `predict(hours, threshold)`: it returns 1 for every student with at least `threshold` hours and 0 for the others.

This function is the model, and `threshold` is its **parameter**: the number inside the model that decides what it predicts.

```python starter
def predict(hours, threshold):
    return ...

print("threshold 3:", predict(hours, 3))
print("threshold 5:", predict(hours, 5))
```

```python solution
def predict(hours, threshold):
    return (hours >= threshold).astype(int)

print("threshold 3:", predict(hours, 3))
print("threshold 5:", predict(hours, 5))
```

```python check
_need("predict")
assert callable(predict), "`predict` should be a function: `def predict(hours, threshold):`."
_out = predict(hours, 3)
assert isinstance(_out, (np.ndarray, list)), "`predict` should return a NumPy array of 0 and 1: `return (hours >= threshold).astype(int)`."
_out = np.asarray(_out)
assert _out.shape == hours.shape and _out.dtype.kind in "biu", "`predict(hours, 3)` should give one 0 or 1 for each student: `return (hours >= threshold).astype(int)`."
assert np.array_equal(_out.astype(int), (hours >= 3).astype(int)), "`predict(hours, 3)` should give the same predictions as the rule with 3 hours: `(hours >= threshold).astype(int)`."
_five = np.asarray(predict(hours, 5))
assert _five.dtype.kind in "biu" and np.array_equal(_five.astype(int), (hours >= 5).astype(int)), "`predict` should use its parameter `threshold`: with 5, only the students with at least 5 hours get a 1."
_few = np.asarray(predict(np.array([1.0, 9.0, 4.0]), 4))
assert _few.dtype.kind in "biu" and np.array_equal(_few.astype(int), [0, 1, 1]), "`predict` should use its argument `hours`, so that it works for any students: for 1, 9 and 4 hours with a threshold of 4 it should give 0, 1 and 1."
```

- hint: It is the line from the first step, with `threshold` in place of the 3.
- hint: `return (hours >= threshold).astype(int)`

> success: With a threshold of 5, only four students get a pass. The function is the same, the parameter is different, and so are the predictions.

## step: score

To compare thresholds you need one number that says how good each of them is. Write `count_right(threshold)`: it makes the predictions for the twelve students with that threshold and returns how many of them are right.

```python starter
def count_right(threshold):
    predictions = predict(hours, threshold)
    return ...

for t in [2, 3, 6]:
    print("threshold", t, "->", count_right(t), "right")
```

```python solution
def count_right(threshold):
    predictions = predict(hours, threshold)
    return (predictions == passed).sum()

for t in [2, 3, 6]:
    print("threshold", t, "->", count_right(t), "right")
```

```python check
_need("count_right")
assert callable(count_right), "`count_right` should be a function: `def count_right(threshold):`."
_out = count_right(3)
assert isinstance(_out, (int, np.integer)) and not isinstance(_out, bool), "`count_right` should return a whole number, the count of right predictions: `return (predictions == passed).sum()`."
assert int(_out) == 10, "`count_right(3)` should be 10, as you counted before: `return (predictions == passed).sum()`."
assert int(count_right(2)) == 8 and int(count_right(4.5)) == 11, "`count_right` should use its parameter `threshold`: `count_right(2)` is 8 and `count_right(4.5)` is 11."
assert int(count_right(100)) == 6, "With a threshold that nobody reaches, the model predicts a fail for everyone and is right about the six students who failed: `count_right(100)` should be 6."
```

- hint: Inside the function, `predictions == passed` is `True` where the model is right.
- hint: `return (predictions == passed).sum()`

> success: 8, 10 and 8. A threshold that is too low gives a pass to students who failed. One that is too high fails students who passed.

## step: better

Thresholds 2 and 6 are worse than 3. Is there one that is better?

Look at the data and choose a threshold that gets more than 10 students right. Put it in `my_threshold`, run, and change it until it does.

```python starter
print("hours: ", hours)
print("passed:", passed)

my_threshold = ...
print("threshold", my_threshold, "->", count_right(my_threshold), "right")
```

```python solution
print("hours: ", hours)
print("passed:", passed)

my_threshold = 4.5
print("threshold", my_threshold, "->", count_right(my_threshold), "right")
```

```python check
_need("my_threshold")
assert isinstance(my_threshold, (int, float, np.integer, np.floating)) and not isinstance(my_threshold, bool), "`my_threshold` should be a number of hours, such as `3.5`."
_right = int(((hours >= my_threshold).astype(int) == passed).sum())
assert _right > 10, f"A threshold of {my_threshold} gets {_right} right, and the aim is more than 10. The two students who failed after 3.5 and 4 hours are the problem: try a threshold a little above 4."
```

- hint: With a threshold of 3, the mistakes are the students with 3.5 and 4 hours. Which threshold would predict a fail for them?
- hint: `my_threshold = 4.5`

> success: 11 out of 12. Any threshold above 4 and up to 4.5 does this. No threshold gets all twelve: one student passed after 3 hours, two who studied longer failed, and a single threshold cannot be right about all three.

## step: new-students

A model is made for the cases you have no answer for. Three new students studied 2, 4.2 and 6.5 hours. Nobody knows yet whether they will pass.

Ask the model. Call `predict` with `new_hours` and your threshold.

```python starter
new_hours = np.array([2.0, 4.2, 6.5])
new_predictions = ...
print(new_predictions)
```

```python solution
new_hours = np.array([2.0, 4.2, 6.5])
new_predictions = predict(new_hours, my_threshold)
print(new_predictions)
```

```python check
_need("new_hours", "new_predictions")
assert isinstance(new_predictions, (np.ndarray, list)), "`new_predictions` should be what the model returns: `predict(new_hours, my_threshold)`."
_new = np.asarray(new_predictions)
assert _new.shape == (3,) and _new.dtype.kind in "biu", "`new_predictions` should have one 0 or 1 for each of the three new students: `predict(new_hours, my_threshold)`."
assert np.array_equal(_new.astype(int), (np.array([2.0, 4.2, 6.5]) >= my_threshold).astype(int)), "`new_predictions` should be the model's answer for 2, 4.2 and 6.5 hours with your threshold: `predict(new_hours, my_threshold)`."
```

- hint: `predict` takes the hours first and the threshold second.
- hint: `new_predictions = predict(new_hours, my_threshold)`

> success: The student with 2 hours fails and the one with 6.5 passes. For 4.2 hours the answer depends on the threshold you chose: 4.1 says pass and 4.5 says fail, and both were equally good on the twelve examples. The data cannot tell them apart.

## recap

You built a model: `predict(hours, threshold)`, a function with one **parameter**. You measured it by counting the examples it gets right, and you saw that the same function is a poor model with one threshold and a good one with another.

```python
def predict(hours, threshold):
    return (hours >= threshold).astype(int)
```

A model that recognizes pictures or writes text is the same kind of thing: a function with numbers inside. It has millions or billions of them, and its input is a long list of numbers where yours was one. Nobody can choose that many parameters by looking at the data, as you did here.

Next: let the computer search for the threshold. That search is what "learning" means.
