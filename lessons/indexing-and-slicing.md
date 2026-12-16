---
title: Picking numbers out of an array
summary: Take single marks, rows, columns and everything that passes a test out of a table of marks, and change values in place.
minutes: 8
level: Beginner
concepts: indexing, slicing, 2-D arrays, boolean masks
---

An array is only useful if you can get at the numbers in it. NumPy uses square brackets, as lists do, and then goes further. A table has rows and columns, and one pair of brackets can take a single cell, a whole row or a whole column. A **mask** takes every number that passes a test, such as all marks of 50 or more.

The data is a small class: four students and their marks in three subjects, out of 100.

```text
         maths  physics  art
Ana         72       65   88
Ben         50       49   91
Chloe       90       84   70
Dev         38       62   45
```

`marks` holds this table as a **2-D array**: an array with rows and columns. It is made from a list of lists, one inner list for each row. `quiz` is an ordinary 1-D array, like the ones of the last lesson: Ana's marks in six weekly quizzes, out of 10.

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
quiz = np.array([6, 9, 7, 10, 4, 8])
```

## step: one-dimension

A 1-D array is indexed like a list. Positions start at 0, and negative positions count from the end. A slice `a[start:stop]` takes a part, and `stop` is not included.

```python
a = np.array([10, 20, 30, 40, 50])
print(a[0])      # 10
print(a[-1])     # 50
print(a[1:3])    # [20 30]
print(a[:2])     # [10 20]
```

From `quiz`, take `first`, the mark of the first week, and `last_three`, the marks of the last three weeks.

```python starter
first = ...
last_three = ...
print(first)
print(last_three)
```

```python solution
first = quiz[0]
last_three = quiz[-3:]
print(first)
print(last_three)
```

```python check
_need("first", "last_three")
assert isinstance(first, (int, np.integer)), "`first` should be one number, taken out of the array: `quiz[0]`."
assert first == 6, "`first` should be 6, the mark at position 0: `quiz[0]`."
assert isinstance(last_three, np.ndarray), "`last_three` should be an array, cut out of `quiz` with a slice: `quiz[-3:]`."
assert last_three.shape == (3,), "`last_three` should have three marks. `quiz[-3:]` starts three from the end and goes on to the end."
assert np.array_equal(last_three, [10, 4, 8]), "`last_three` should be the marks 10, 4 and 8: `quiz[-3:]`."
```

- hint: The first position is 0. A slice that starts at `-3` and has no stop runs to the end.
- hint: `first = quiz[0]` and `last_three = quiz[-3:]`

> success: A single position gives a number. A slice gives a smaller array.

## step: cell

Now the table. Its shape has two numbers: `marks.shape` is `(4, 3)`, four rows and three columns. The rows always come first.

To take one cell, give the row and the column in one pair of brackets, with a comma between them:

```python
t = np.array([[1, 2, 3],
              [4, 5, 6]])
print(t.shape)    # (2, 3)
print(t[0, 2])    # 3
print(t[1, 0])    # 4
```

Each row of `marks` is a student and each column is a subject, in the order of the lists `students` and `subjects`. Take Chloe's mark in physics.

```python starter
print(marks.shape)
chloe_physics = ...
print(chloe_physics)
```

```python solution
print(marks.shape)
chloe_physics = marks[2, 1]
print(chloe_physics)
```

```python check
_need("chloe_physics")
assert isinstance(chloe_physics, (int, np.integer)), "`chloe_physics` should be one number from the table: `marks[row, column]`."
assert chloe_physics != marks[1, 2], "That is row 1, column 2: Ben's mark in art. The row comes first. Chloe is row 2 and physics is column 1."
assert chloe_physics == marks[2, 1], "`chloe_physics` should be 84. Counting from 0, Chloe is row 2 and physics is column 1: `marks[2, 1]`."
```

- hint: Count from 0: which row is Chloe, and which column is physics?
- hint: `chloe_physics = marks[2, 1]`

> success: 84. `marks[2][1]` gives the same, as it would for a list of lists, but the form with the comma is the one that also works for columns.

## step: rows-and-columns

A colon on its own means "all of them". So `t[0, :]` is every column of row 0, which is a whole row. And `t[:, 1]` is every row of column 1, which is a whole column. For a row, you may leave the colon out and write `t[0]`.

```python
t = np.array([[1, 2, 3],
              [4, 5, 6]])
print(t[0, :])    # [1 2 3]
print(t[0])       # [1 2 3]
print(t[:, 1])    # [2 5]
```

Take `ben`, the row with Ben's three marks, and `maths`, the column with everybody's mark in maths.

```python starter
ben = ...
maths = ...
print(ben)
print(maths)
```

```python solution
ben = marks[1]
maths = marks[:, 0]
print(ben)
print(maths)
```

```python check
_need("ben", "maths")
assert isinstance(ben, np.ndarray), "`ben` should be an array: a whole row of the table, `marks[1]`."
assert ben.shape == (3,), "`ben` should have three marks, one for each subject. A row is `marks[1]` or `marks[1, :]`."
assert np.array_equal(ben, marks[1]), "`ben` should be 50, 49 and 91. Ben is row 1, counting from 0: `marks[1]`."
assert isinstance(maths, np.ndarray), "`maths` should be an array: a whole column of the table, `marks[:, 0]`."
assert maths.shape == (4,), "`maths` should have four marks, one for each student. A column is written with a colon for the rows: `marks[:, 0]`."
assert np.array_equal(maths, marks[:, 0]), "`maths` should be 72, 50, 90 and 38. Maths is column 0: `marks[:, 0]`."
```

- hint: Ben is row 1. Maths is column 0, and the colon stands for "every row".
- hint: `ben = marks[1]` and `maths = marks[:, 0]`

> success: A row has three numbers and a column has four. Taking a column out of a list of lists needs a loop. Here it takes one colon.

## step: mask

Comparing an array with a number compares every entry. The result is an array of `True` and `False`:

```python
a = np.array([3, 8, 5, 1])
print(a > 4)       # [False  True  True False]
```

Such an array is called a **mask**. Put it in the square brackets, and you get the entries where the mask says `True`:

```python
print(a[a > 4])    # [8 5]
```

A mark of 50 or more is a pass. Make `mask`, which says for each student whether the mark in maths is a pass, and `passed`, the maths marks that are.

```python starter
mask = ...
passed = ...
print(mask)
print(passed)
```

```python solution
mask = maths >= 50
passed = maths[mask]
print(mask)
print(passed)
```

```python check
_need("mask", "passed")
_maths = marks[:, 0]
assert isinstance(mask, np.ndarray) and mask.dtype == bool, "`mask` should be an array of `True` and `False`. Compare the whole array with 50: `maths >= 50`."
assert mask.shape == (4,), "`mask` should have one entry for each of the four maths marks: `maths >= 50`."
assert mask[1], "Ben has exactly 50, and that is a pass. Use `>=`, not `>`."
assert np.array_equal(mask, _maths >= 50), "`mask` should be `True` where the maths mark is 50 or more: `maths >= 50`."
assert isinstance(passed, np.ndarray), "`passed` should be an array. Put the mask in the brackets: `maths[mask]`."
assert np.array_equal(passed, _maths[_maths >= 50]), "`passed` should be the three maths marks of 50 or more: `maths[mask]`."
```

- hint: "50 or more" is `>=` in Python. The comparison goes on the whole array `maths`.
- hint: `mask = maths >= 50`
- hint: `passed = maths[mask]`

> success: Three passes: 72, 50 and 90. The mask can also count them: `mask.sum()` is 3, because `True` counts as 1.

## step: change

An index can also stand on the left of `=`. That changes the array itself. A position, a slice and a mask all work:

```python
a = np.array([3, 8, 5, 1, 9])
a[0] = 7
a[3:] = 0
print(a)    # [7 8 5 0 0]
a[a > 6] = 6
print(a)    # [6 6 5 0 0]
```

Dev's mark in art was typed in wrong: it should be 54, not 45. The first line of the starter makes a separate copy of the table with `marks.copy()`, so that `marks` itself stays as it is. Correct the mark in the copy.

```python starter
fixed = marks.copy()
...
print(fixed)
```

```python solution
fixed = marks.copy()
fixed[3, 2] = 54
print(fixed)
```

```python check
_need("fixed")
assert isinstance(fixed, np.ndarray) and fixed.shape == (4, 3), "`fixed` should be a table like `marks`. Keep the first line: `fixed = marks.copy()`."
assert not np.shares_memory(fixed, marks), "`fixed` should be a copy, so that `marks` stays as it is. Keep the first line: `fixed = marks.copy()`."
assert fixed[3, 2] == 54, "Dev is row 3 and art is column 2. Set that cell: `fixed[3, 2] = 54`."
_expected = marks.copy()
_expected[3, 2] = 54
assert np.array_equal(fixed, _expected), "Only Dev's mark in art should change. Every other cell of `fixed` should be as it is in `marks`."
```

- hint: Write the cell as you would to read it, `fixed[row, column]`, and put `= 54` after it.
- hint: `fixed[3, 2] = 54`

> success: The copy has 54 in the bottom right corner, and `marks` still has 45 there. A mask changes many cells at once: `fixed[fixed < 50] = 50` would raise the three marks below 50 to 50.

## recap

You can now take what you need out of an array: one entry (`quiz[0]`, `marks[2, 1]`), a part (`quiz[-3:]`), a whole row (`marks[1]`), a whole column (`marks[:, 0]`), and everything that passes a test (`maths[maths >= 50]`). The same brackets on the left of `=` change the array.

One thing is different from lists, and it is worth knowing early. A slice of an array is not a copy. It is a window onto the same numbers: after `maths = marks[:, 0]`, the line `maths[0] = 0` would change `marks` too. When you want a separate array, say so with `.copy()`, as the last step did. Taking entries with a mask, as in `maths[mask]`, does give a new array.

Next: sums, averages and the largest value, for a whole table and for each of its rows and columns.
