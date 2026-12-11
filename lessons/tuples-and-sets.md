---
title: Tuples and sets
summary: Group values that belong together in a tuple, walk through two lists at once, and remove duplicates with a set.
minutes: 9
level: Beginner
concepts: tuples, unpacking, enumerate and zip, sets
---

Lists and dictionaries are not the only ways to group values. A **tuple** is a small fixed group, such as a name and a mark that belong together. A **set** is a collection in which every value appears once, built for one question: is this value in here?

Both show up all the time in other people's code, often without being named. When a loop takes two names at once, or a function hands back two results, a tuple is at work.

In this lesson you work with a class of four pupils: their names, their marks in a test, and the sheet on which they signed up for a trip.

```python setup
names = ["Ana", "Ben", "Chen", "Dia"]
marks = [72, 85, 64, 91]
signups = ["Ben", "Dia", "Ben", "Ana", "Dia", "Ben"]
```

## step: tuple

A **tuple** is written like a list, with round brackets in place of the square ones:

```python
point = (3, 4)
```

You read from it as from a list: `point[0]` is `3`, and `len(point)` is `2`. The difference is that a tuple cannot be changed once it is made. It has no `append`, and `point[0] = 5` is an error. That makes a tuple a good fit for values that belong together and stay together.

Make a tuple `student` that holds Ana's name and her mark, 72.

```python starter
student = ...
print(student)
print(student[0], "has", student[1], "marks")
```

```python solution
student = ("Ana", 72)
print(student)
print(student[0], "has", student[1], "marks")
```

```python check
_need("student")
assert isinstance(student, tuple), "`student` should be a tuple: round brackets, as in `(\"Ana\", 72)`. Square brackets make a list."
assert len(student) == 2, "`student` should hold two values: the name and the mark."
assert student == ("Ana", 72), "`student` should be the name first and then the mark: `(\"Ana\", 72)`."
```

- hint: Two values in round brackets, with a comma between them. The name is a string, the mark is a number.
- hint: `student = ("Ana", 72)`

> success: Python prints a tuple with round brackets, so you can tell it from a list at a glance.

## step: unpack

You can take a tuple apart in one line. Write as many names on the left of the `=` as the tuple has values:

```python
x, y = point
```

Now `x` is `3` and `y` is `4`. This is called **unpacking**. It is what happened in the last lesson when a loop began with `for item, price in prices.items():`. Every pair was a tuple, and the loop unpacked it into two names.

Unpack `student` into `name` and `mark`.

```python starter
...
print(f"{name}: {mark}")
```

```python solution
name, mark = student
print(f"{name}: {mark}")
```

```python check
_need("student", "name", "mark")
assert name == student[0], "`name` should be the first value of `student`. Unpack with `name, mark = student`."
assert mark == student[1], "`mark` should be the second value of `student`. Unpack with `name, mark = student`."
```

- hint: Two names with a comma between them, then `=`, then the tuple.
- hint: `name, mark = student`

> success: One line, two variables. The number of names has to match: `a, b, c = student` stops with a `ValueError`, because there are only two values to hand out.

## step: two-values

A function returns one thing. That one thing can be a tuple, and this is how a function hands back two results. Write the values after `return` with a comma between them. The round brackets may be left out there:

```python
def word_and_length(word):
    return word, len(word)

w, n = word_and_length("tea")
```

The pass mark of the test is 70. Finish `count_passes(marks)` so that it returns two numbers: how many marks are 70 or more, and how many are below.

```python starter
def count_passes(marks):
    passed = 0
    failed = 0
    for mark in marks:
        if mark >= 70:
            passed = passed + 1
        else:
            failed = failed + 1
    return ...

passed, failed = count_passes(marks)
print(passed, "passed,", failed, "failed")
```

```python solution
def count_passes(marks):
    passed = 0
    failed = 0
    for mark in marks:
        if mark >= 70:
            passed = passed + 1
        else:
            failed = failed + 1
    return passed, failed

passed, failed = count_passes(marks)
print(passed, "passed,", failed, "failed")
```

```python check
_need("count_passes", "passed", "failed")
assert callable(count_passes), "`count_passes` should be a function: keep the line `def count_passes(marks):`."
_out = count_passes([70, 10, 99])
assert isinstance(_out, tuple) and len(_out) == 2, "`count_passes` should return two values with a comma between them: `return passed, failed`."
assert _out == (2, 1), "For the marks 70, 10 and 99, `count_passes` should return 2 and 1: the passes first, then the fails. End with `return passed, failed`."
assert count_passes([]) == (0, 0), "For an empty list, `count_passes` should return 0 and 0."
assert (passed, failed) == count_passes(marks), "`passed` and `failed` should come from the call: `passed, failed = count_passes(marks)`."
```

- hint: Both counts are ready when the loop ends. Return them together, passes first.
- hint: `return passed, failed`

> success: Three passed and one failed. The function returned one tuple, `(3, 1)`, and the line that called it unpacked the tuple straight away.

## step: enumerate

Often a loop needs the position of each item as well as the item. `enumerate` gives both, as a tuple of the position and the item, and the loop unpacks it:

```python
for i, fruit in enumerate(["fig", "pear"]):
    print(i, fruit)
```

This prints `0 fig` and `1 pear`. Positions start at 0, as everywhere in Python.

Build the class register `register`: a list of lines such as `"1. Ana"`, numbered from 1.

```python starter
register = []
for i, name in ...:
    register.append(f"{i + 1}. {name}")
print(register)
```

```python solution
register = []
for i, name in enumerate(names):
    register.append(f"{i + 1}. {name}")
print(register)
```

```python check
_need("register")
assert isinstance(register, list), "`register` should be a list. Keep the first line, `register = []`."
assert len(register) == len(names), "`register` should have one line for each of the four names. Loop with `for i, name in enumerate(names):`."
assert register == [f"{i + 1}. {n}" for i, n in enumerate(names)], "`register` should be \"1. Ana\", \"2. Ben\" and so on. Loop with `for i, name in enumerate(names):` and keep the `append` line as it is."
```

- hint: The loop needs pairs of a position and a name. `enumerate` makes them from the list `names`.
- hint: `for i, name in enumerate(names):`

> success: `i` counts 0, 1, 2, 3, which is why the line says `i + 1`. With `enumerate(names, start=1)` the count begins at 1.

## step: zip

The names are in one list and the marks in another, in the same order. `zip` walks through two lists side by side and gives one tuple for each position: the first of each, then the second of each, and so on.

```python
list(zip(["a", "b"], [1, 2]))    # [("a", 1), ("b", 2)]
```

`zip` hands the pairs out one at a time, and `list(...)` collects them into a list.

Make `pairs`, the list of name and mark tuples for the class. The loop below it unpacks each pair.

```python starter
pairs = ...
print(pairs)
for name, mark in pairs:
    print(f"{name} got {mark}")
```

```python solution
pairs = list(zip(names, marks))
print(pairs)
for name, mark in pairs:
    print(f"{name} got {mark}")
```

```python check
_need("pairs")
assert isinstance(pairs, list), "`pairs` should be a list: put `list(...)` around the `zip`."
assert len(pairs) == len(names), "`pairs` should have one entry for each pupil: `list(zip(names, marks))`."
assert all(isinstance(p, tuple) and len(p) == 2 for p in pairs), "Every entry of `pairs` should be a tuple of a name and a mark. `zip(names, marks)` makes them."
assert pairs == list(zip(names, marks)), "`pairs` should be the names with their marks, the name first: `list(zip(names, marks))`."
```

- hint: `zip` takes the two lists, the names first. Wrap the result in `list(...)`.
- hint: `pairs = list(zip(names, marks))`

> success: Four tuples, each a name with its mark. `dict(zip(names, marks))` turns the same pairs into a dictionary with the names as keys.

## step: sets

A **set** is a collection in which every value appears only once. Write one with curly brackets, `{"red", "blue"}`, or make one from a list with `set(...)`. Duplicates in the list disappear:

```python
set([1, 2, 2, 3, 3, 3])    # {1, 2, 3}
```

A set is made for the question "is this value in here?", written `x in s`. The opposite is `x not in s`.

The sign-up sheet for the class trip is in `signups`, and some pupils signed more than once. Make the set `signed` of the pupils on the sheet. Then collect in `missing` every name of the class that is not in the set.

```python starter
signed = ...
print(signed)
missing = []
for name in names:
    if ...:
        missing.append(name)
print(missing)
```

```python solution
signed = set(signups)
print(signed)
missing = []
for name in names:
    if name not in signed:
        missing.append(name)
print(missing)
```

```python check
_need("signed", "missing")
assert isinstance(signed, set), "`signed` should be a set. `set(signups)` makes one from the list."
assert signed == set(signups), "`signed` should hold each pupil on the sheet once: `set(signups)`."
assert isinstance(missing, list), "`missing` should be a list. Keep the line `missing = []`."
assert missing == [n for n in names if n not in signups], "`missing` should be the names that are not on the sheet: only Chen. The condition is `if name not in signed:`."
```

- hint: `set(signups)` removes the duplicates. The condition asks whether `name` is absent from that set.
- hint: `signed = set(signups)` and `if name not in signed:`

> success: Six signatures, three pupils, and Chen still has to sign. The order in which the set prints can change from run to run: a set does not keep its values in a row, so there is no `signed[0]`.

## recap

You met two more ways to group values.

- A **tuple** is a fixed group: `("Ana", 72)`. Unpacking takes it apart, `name, mark = student`. The same mechanism lets a function return two values, and lets a loop take two names with `enumerate`, `zip` and `.items()`.
- A **set** holds each value once. `set(a_list)` removes duplicates, and `in` asks whether a value is there. `list(set(a_list))` gives you a list again, though not in the original order.

One more difference matters in bigger programs. To find a value in a list, Python checks the items one after another. A set finds it almost at once, however many values it holds.

Next: comprehensions, a way to build a list or a dictionary in a single line.
