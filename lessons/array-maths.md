---
title: Sums, averages and the best of each row
summary: Add up, average and find the highest mark in a table: for the whole table, for each subject and for each student.
minutes: 8
level: Beginner
concepts: sum and mean, argmax, axis, np.sqrt
---

A table of numbers raises questions. What is the average mark? Who is best at maths? What is the average of each student, and of each subject?

NumPy answers each of these with one call. `sum`, `mean`, `max`, `min` and `argmax` turn many numbers into one. The word `axis` decides whether that happens for the whole table, for each column or for each row.

The data is the class of the last lesson: four students, three subjects, marks out of 100. Each row of `marks` is a student and each column is a subject. `maths` is the first column, taken out with a slice.

```python setup
import numpy as np

students = ["Ana", "Ben", "Chloe", "Dev"]
subjects = ["maths", "physics", "art"]
marks = np.array([
    [72, 65, 88],
    [50, 49, 91],
    [90, 84, 70],
    [38, 62, 45],
])
maths = marks[:, 0]
```

## step: sum-and-mean

`a.sum()` adds up all the numbers of an array. `a.mean()` is their average: the sum divided by how many numbers there are.

```python
a = np.array([1, 2, 3, 6])
print(a.sum())     # 12
print(a.mean())    # 3.0
```

Compute `total`, the sum of the four maths marks, and `average`, their mean.

```python starter
total = ...
average = ...
print(total, average)
```

```python solution
total = maths.sum()
average = maths.mean()
print(total, average)
```

```python check
_need("total", "average")
assert isinstance(total, (int, float, np.number)), "`total` should be one number: `maths.sum()`. Do not forget the brackets after `sum`."
assert total == marks[:, 0].sum(), "`total` should be 250, the four maths marks added up: `maths.sum()`."
assert isinstance(average, (int, float, np.number)), "`average` should be one number: `maths.mean()`. Do not forget the brackets after `mean`."
assert abs(float(average) - 62.5) < 1e-9, "`average` should be 62.5, the sum of the maths marks divided by 4: `maths.mean()`."
```

- hint: Both are methods of the array: the array's name, a dot, the method's name, and brackets.
- hint: `total = maths.sum()` and `average = maths.mean()`

> success: 250 points between the four of them, which is 62.5 each. A mean has a decimal point even when all the marks are whole numbers.

## step: max-and-argmax

`a.max()` is the largest number of an array, and `a.min()` the smallest. But knowing that the best mark is 90 does not tell you whose mark it is. For that, `a.argmax()` gives the **position** of the largest number, and `a.argmin()` the position of the smallest.

```python
a = np.array([4, 9, 2])
print(a.max(), a.min())          # 9 2
print(a.argmax(), a.argmin())    # 1 2
```

A position is what you need to look something up in another list.

Find `best` and `worst`, the highest and the lowest mark in maths, and `position`, the position of the highest. The starter then uses the position to take the name from `students`.

```python starter
best = ...
worst = ...
position = ...
winner = students[position]
print(best, worst)
print(position, winner)
```

```python solution
best = maths.max()
worst = maths.min()
position = maths.argmax()
winner = students[position]
print(best, worst)
print(position, winner)
```

```python check
_need("best", "worst", "position", "winner")
assert isinstance(best, (int, float, np.number)), "`best` should be one number: `maths.max()`, with the brackets."
assert best == marks[:, 0].max(), "`best` should be 90, the highest mark in maths: `maths.max()`."
assert isinstance(worst, (int, float, np.number)), "`worst` should be one number: `maths.min()`, with the brackets."
assert worst == marks[:, 0].min(), "`worst` should be 38, the lowest mark in maths: `maths.min()`."
assert isinstance(position, (int, np.integer)), "`position` should be a whole number: `maths.argmax()`, with the brackets."
assert position == marks[:, 0].argmax(), "`position` should be 2, the place of the highest mark in maths: `maths.argmax()`."
assert winner == students[2], "`winner` should be the name at that position. Keep the line `winner = students[position]`."
```

- hint: `max` and `min` give marks. The method that gives the position of the highest mark has `arg` in front of its name.
- hint: `best = maths.max()` and `worst = maths.min()`
- hint: `position = maths.argmax()`

> success: Maths marks run from 38 to 90, and position 2 is Chloe. With `argmin` you would get position 3, which is Dev.

## step: axis-0

On a table, `sum`, `mean`, `max` and the others use all the numbers, unless you say otherwise with `axis`:

```python
t = np.array([[1, 2, 3],
              [10, 20, 30]])
print(t.sum())          # 66
print(t.sum(axis=0))    # [11 22 33]
print(t.sum(axis=1))    # [ 6 60]
```

`axis=0` works down the rows. The rows are folded into one, and one number is left for each **column**. `axis=1` works along the columns, and one number is left for each **row**.

A way to remember it: the shape of `t` is `(2, 3)`, and the axis you name is the one that goes away. Take away axis 0, and three numbers are left. Take away axis 1, and two are left.

Compute `subject_means`: the average mark in each of the three subjects.

```python starter
subject_means = ...
print(subjects)
print(subject_means)
```

```python solution
subject_means = marks.mean(axis=0)
print(subjects)
print(subject_means)
```

```python check
_need("subject_means")
assert isinstance(subject_means, np.ndarray), "`subject_means` should be an array with one number for each subject. Give `mean` an axis: `marks.mean(axis=0)`."
assert subject_means.shape != (4,), "That is one number for each student. For one number for each subject, the rows have to go: `marks.mean(axis=0)`."
assert subject_means.shape == (3,), "`subject_means` should have three numbers, one for each subject: `marks.mean(axis=0)`."
assert np.allclose(subject_means, marks.mean(axis=0)), "`subject_means` should be the mean of each column of `marks`: `marks.mean(axis=0)`."
```

- hint: The subjects are the columns. To keep one number for each column, the rows have to go: that is axis 0.
- hint: `subject_means = marks.mean(axis=0)`

> success: 62.5 for maths, 65 for physics and 73.5 for art. The first number is the `average` that you computed for the maths column on its own.

## step: axis-1

Now the other direction. Compute `student_means`: the average mark of each of the four students.

`argmax` takes an `axis` too. Compute `best_subject`: for each student, the position of the subject with the highest mark. The last line of the starter turns those positions into names.

```python starter
student_means = ...
best_subject = ...
print(student_means)
print(best_subject)
print([subjects[i] for i in best_subject])
```

```python solution
student_means = marks.mean(axis=1)
best_subject = marks.argmax(axis=1)
print(student_means)
print(best_subject)
print([subjects[i] for i in best_subject])
```

```python check
_need("student_means", "best_subject")
assert isinstance(student_means, np.ndarray), "`student_means` should be an array with one number for each student. Give `mean` an axis: `marks.mean(axis=1)`."
assert student_means.shape == (4,), "`student_means` should have four numbers, one for each student. The students are the rows, so the columns have to go: `marks.mean(axis=1)`."
assert np.allclose(student_means, marks.mean(axis=1)), "`student_means` should be the mean of each row of `marks`: `marks.mean(axis=1)`."
assert isinstance(best_subject, np.ndarray), "`best_subject` should be an array with one position for each student: `marks.argmax(axis=1)`."
assert best_subject.shape == (4,), "`best_subject` should have four positions, one for each student: `marks.argmax(axis=1)`."
assert np.array_equal(best_subject, marks.argmax(axis=1)), "`best_subject` should be the position of the highest mark in each row. Use `argmax`, not `max`: `marks.argmax(axis=1)`."
```

- hint: The students are the rows. To keep one number for each row, use `axis=1`.
- hint: `student_means = marks.mean(axis=1)`
- hint: `best_subject = marks.argmax(axis=1)`

> success: Chloe has the best average, about 81.3. Ana and Ben are strongest in art, Chloe in maths and Dev in physics.

## step: every-number

The methods so far turn many numbers into one. Other functions keep the shape and change every number. They are written `np.name(array)`:

```python
print(np.sqrt(np.array([4.0, 9.0, 16.0])))       # [2. 3. 4.]
print(np.exp(np.array([0, 1, 2])))               # [1.         2.71828183 7.3890561 ]
print(np.round(np.array([2.468, 0.5129]), 2))    # [2.47 0.51]
```

`np.sqrt` is the square root. `np.exp(x)` is the number e, about 2.718, to the power of x. You will meet it again when a model turns scores into probabilities. `np.round(a, 2)` rounds to two decimal places.

Some teachers adjust the marks of a hard test with the square root: the new mark is 10 times the square root of the old one. A mark of 100 stays 100, and a 49 becomes 70.

Compute `curved` in that way for the whole table. Then compute `rounded`: the curved marks with one decimal place.

```python starter
curved = ...
rounded = ...
print(rounded)
```

```python solution
curved = np.sqrt(marks) * 10
rounded = np.round(curved, 1)
print(rounded)
```

```python check
_need("curved", "rounded")
_curved = np.sqrt(marks) * 10
assert isinstance(curved, np.ndarray) and curved.shape == (4, 3), "`curved` should be a table with the shape of `marks`: `np.sqrt(marks) * 10`."
assert np.allclose(curved, _curved), "`curved` should be 10 times the square root of each mark: `np.sqrt(marks) * 10`."
assert isinstance(rounded, np.ndarray) and rounded.shape == (4, 3), "`rounded` should be a table with the shape of `marks`: `np.round(curved, 1)`."
assert np.allclose(rounded, np.round(_curved, 1), rtol=0, atol=1e-9), "`rounded` should be the curved marks with one decimal place: `np.round(curved, 1)`."
```

- hint: `np.sqrt(marks)` is the square root of every mark. Multiply the result by 10.
- hint: `curved = np.sqrt(marks) * 10`
- hint: `rounded = np.round(curved, 1)`

> success: Dev's 38 in maths becomes 61.6, and Ben's 91 in art only moves to 95.4.

## recap

You turned arrays into single numbers with `sum`, `mean`, `max` and `min`, and found positions with `argmax`. With `axis` you did the same for each column of a table (`axis=0`) or for each row (`axis=1`). `np.sqrt`, `np.exp` and `np.round` go the other way: they keep the shape and work on every number.

NumPy has many more functions of both kinds, and they follow the same pattern: `np.median` for the middle value, `a.std()` for how spread out the numbers are, `np.log`, `np.abs`. Once you know what `axis` does for `sum`, you know it for all of them.

Next: what happens when the two sides of a calculation have different shapes, such as a table and a row of averages.
