---
title: Your first array
summary: Put a week of temperatures into NumPy arrays and do maths on all seven numbers at once, without writing a loop.
minutes: 8
level: Beginner
concepts: np.array, shape, dtype, element-wise maths
---

A Python list can hold numbers, but it cannot do maths with them. To add 1 to every number of a list, you write a loop. **NumPy** is the library that takes that loop away. Its main object is the **array**: a row of numbers of the same kind that you can add, multiply and compare as a whole.

Almost all of machine learning is written this way. The data, the numbers inside a model, the words of a sentence: all of them are stored in arrays, and the work is maths on whole arrays.

In this lesson you make your first arrays. The data is one week of temperatures in degrees Celsius, measured every morning and every afternoon. All you need from Python is lists and loops. `import numpy as np` loads NumPy under the short name `np`, which is the name everybody uses for it.

```python setup
import numpy as np

morning_list = [12.0, 13.5, 15.0, 11.0, 10.5, 14.0, 16.0]
afternoon_list = [18.5, 20.0, 22.5, 19.0, 17.5, 21.0, 23.5]
```

## step: make-array

`np.array(some_list)` makes an array from a list:

```python
a = np.array([1, 2, 3])
print(a)    # [1 2 3]
```

Printed, an array looks like a list without the commas.

The first line of the starter makes `morning` from `morning_list`. Make `afternoon` from `afternoon_list` in the same way.

```python starter
morning = np.array(morning_list)
afternoon = ...
print(morning)
print(afternoon)
```

```python solution
morning = np.array(morning_list)
afternoon = np.array(afternoon_list)
print(morning)
print(afternoon)
```

```python check
_need("morning", "afternoon")
assert isinstance(afternoon, np.ndarray), "`afternoon` should be a NumPy array. Use `np.array(afternoon_list)`."
assert afternoon.shape == (7,), "`afternoon` should hold the seven afternoon temperatures: `np.array(afternoon_list)`."
assert np.allclose(afternoon, afternoon_list), "`afternoon` should have the numbers of `afternoon_list`, in the same order: `np.array(afternoon_list)`."
assert isinstance(morning, np.ndarray) and morning.shape == (7,) and np.allclose(morning, morning_list), "Keep the first line as it was: `morning = np.array(morning_list)`."
```

- hint: Copy the first line and change the two names.
- hint: `afternoon = np.array(afternoon_list)`

> success: Seven numbers each. NumPy prints `20.` for 20.0: the dot says that the number has a decimal point.

## step: whole-array

Now the reason arrays exist. To turn Celsius into Fahrenheit, you multiply by 9, divide by 5 and add 32. With a list, that takes a loop:

```python
fahrenheit_list = []
for c in afternoon_list:
    fahrenheit_list.append(c * 9 / 5 + 32)
```

With an array, you write the calculation once, and NumPy does it for every number:

```python
a = np.array([1, 2, 3])
print(a * 10)     # [10 20 30]
print(a + 0.5)    # [1.5 2.5 3.5]
```

Compute `fahrenheit` from `afternoon`, without a loop.

```python starter
fahrenheit = ...
print(fahrenheit)
```

```python solution
fahrenheit = afternoon * 9 / 5 + 32
print(fahrenheit)
```

```python check
_need("fahrenheit")
assert isinstance(fahrenheit, np.ndarray), "`fahrenheit` should be a NumPy array. Do the calculation on the whole array: `afternoon * 9 / 5 + 32`."
assert fahrenheit.shape == (7,), "`fahrenheit` should have seven numbers, one for each afternoon: `afternoon * 9 / 5 + 32`."
assert np.allclose(fahrenheit, np.array(afternoon_list) * 9 / 5 + 32), "`fahrenheit` should be each afternoon temperature times 9, divided by 5, plus 32: `afternoon * 9 / 5 + 32`."
```

- hint: Write the calculation as you would for one number, with `afternoon` in the place of the number.
- hint: `fahrenheit = afternoon * 9 / 5 + 32`

> success: Seven conversions in one line: 18.5 degrees Celsius is 65.3 Fahrenheit. A list cannot do this: `afternoon_list * 2` is the list twice in a row, 14 numbers long.

## step: shape-and-dtype

Every array knows two things about itself.

`a.shape` is its size, as a tuple: `(3,)` for an array of three numbers. (The comma is how Python writes a tuple with one entry.) Tables, which come in the next lesson, have two numbers in their shape.

`a.dtype` is the kind of number it holds. An array holds one kind only. `float64` is a number with a decimal point, stored in 64 bits.

```python
a = np.array([1.5, 2.0, 4.25])
print(a.shape)    # (3,)
print(a.dtype)    # float64
```

There are no brackets after `shape` and `dtype`: they are values, not functions. An array made from whole numbers only, such as `np.array([1, 2, 3])`, has an integer dtype, whose name starts with `int`.

Store the shape of `afternoon` in `shape` and its dtype in `dtype`.

```python starter
shape = ...
dtype = ...
print(shape)
print(dtype)
```

```python solution
shape = afternoon.shape
dtype = afternoon.dtype
print(shape)
print(dtype)
```

```python check
_need("shape", "dtype")
assert isinstance(shape, tuple), "`shape` should be a tuple: `afternoon.shape`, with no brackets after it."
assert shape == (7,), "`shape` should be `(7,)`, the shape of `afternoon`. Use `afternoon.shape`."
assert isinstance(dtype, np.dtype), "`dtype` should be the dtype of the array: `afternoon.dtype`, with no brackets after it."
assert dtype == np.float64, "`dtype` should be `float64`, the dtype of `afternoon`. Use `afternoon.dtype`."
```

- hint: Both are written after the array's name, with a dot: `afternoon.shape`.
- hint: `shape = afternoon.shape` and `dtype = afternoon.dtype`

> success: `(7,)` and `float64`. When maths on arrays goes wrong, printing the shapes is the first thing to do.

## step: two-arrays

Maths also works between two arrays of the same length. NumPy takes the numbers in pairs: the first with the first, the second with the second, and so on. This is called **element-wise** maths.

```python
a = np.array([1, 2, 3])
b = np.array([10, 20, 30])
print(a + b)    # [11 22 33]
print(b - a)    # [ 9 18 27]
print(a * b)    # [10 40 90]
print(b / a)    # [10. 10. 10.]
```

Compute two arrays. `rise` is how much warmer each afternoon was than the morning of the same day. `average` is the middle of the two readings of each day: add them and divide by 2.

```python starter
rise = ...
average = ...
print(rise)
print(average)
```

```python solution
rise = afternoon - morning
average = (morning + afternoon) / 2
print(rise)
print(average)
```

```python check
_need("rise", "average")
_m = np.array(morning_list)
_a = np.array(afternoon_list)
assert isinstance(rise, np.ndarray) and rise.shape == (7,), "`rise` should be an array of seven numbers: `afternoon - morning`."
assert not np.allclose(rise, _m - _a), "`rise` has the wrong sign. Subtract the morning from the afternoon: `afternoon - morning`."
assert np.allclose(rise, _a - _m), "`rise` should be the afternoon temperature minus the morning temperature of each day: `afternoon - morning`."
assert isinstance(average, np.ndarray) and average.shape == (7,), "`average` should be an array of seven numbers: `(morning + afternoon) / 2`."
assert not np.allclose(average, _m + _a / 2), "Only `afternoon` was divided by 2. Put the sum in brackets: `(morning + afternoon) / 2`."
assert np.allclose(average, (_m + _a) / 2), "`average` should be the sum of the two readings of each day, divided by 2: `(morning + afternoon) / 2`."
```

- hint: `rise` is one subtraction between the two arrays.
- hint: `rise = afternoon - morning`
- hint: `average = (morning + afternoon) / 2`. The brackets make the sum happen before the division.

> success: Every afternoon was between 6.5 and 8 degrees warmer than its morning.

## step: ready-made

Sometimes you need an array before you have a list for it. Three functions make the most common ones. `np.zeros(n)` gives `n` zeros, and `np.ones(n)` gives `n` ones. `np.arange` counts, like Python's `range`, and as with `range` the end is not included.

```python
print(np.zeros(3))        # [0. 0. 0.]
print(np.ones(4))         # [1. 1. 1. 1.]
print(np.ones(4) * 7)     # [7. 7. 7. 7.]
print(np.arange(5))       # [0 1 2 3 4]
print(np.arange(2, 6))    # [2 3 4 5]
```

Make three arrays for the week. `rain` is seven zeros: no rain has been measured yet. `forecast` says 20 degrees for each of the seven days. `day_numbers` is the numbers 1 to 7.

```python starter
rain = ...
forecast = ...
day_numbers = ...
print(rain)
print(forecast)
print(day_numbers)
```

```python solution
rain = np.zeros(7)
forecast = np.ones(7) * 20
day_numbers = np.arange(1, 8)
print(rain)
print(forecast)
print(day_numbers)
```

```python check
_need("rain", "forecast", "day_numbers")
assert isinstance(rain, np.ndarray) and rain.shape == (7,), "`rain` should be an array of seven numbers, one for each day: `np.zeros(7)`."
assert np.allclose(rain, 0), "Every number in `rain` should be 0: `np.zeros(7)`."
assert isinstance(forecast, np.ndarray) and forecast.shape == (7,), "`forecast` should be an array of seven numbers, one for each day: `np.ones(7) * 20`."
assert np.allclose(forecast, 20), "Every number in `forecast` should be 20. Seven ones times 20: `np.ones(7) * 20`."
assert isinstance(day_numbers, np.ndarray), "`day_numbers` should be a NumPy array. `np.arange(1, 8)` gives one, `range(1, 8)` does not."
assert day_numbers.ndim == 1 and len(day_numbers) == 7, "`day_numbers` should have seven numbers. The end is not included, so stop at 8: `np.arange(1, 8)`."
assert day_numbers[0] == 1, "`day_numbers` should start at 1, not at 0. Give the start and the end: `np.arange(1, 8)`."
assert np.array_equal(day_numbers, [1, 2, 3, 4, 5, 6, 7]), "`day_numbers` should be the numbers 1, 2, 3, 4, 5, 6 and 7: `np.arange(1, 8)`."
```

- hint: `np.zeros(7)` is seven zeros. For seven twenties, start from seven ones and multiply.
- hint: `rain = np.zeros(7)` and `forecast = np.ones(7) * 20`
- hint: `day_numbers = np.arange(1, 8)`. The end, 8, is left out.

> success: Zeros and ones come as `float64`, with a decimal point. `np.arange` gives whole numbers, so `day_numbers` is printed without dots.

## recap

You made arrays with `np.array`, `np.zeros`, `np.ones` and `np.arange`, and read their `shape` and `dtype`. And you did maths on all their numbers at once: between an array and a number (`afternoon * 9 / 5 + 32`), and between two arrays of the same length (`afternoon - morning`).

The arrays of this lesson have seven numbers. Real ones have millions, and that is where arrays earn their place. NumPy keeps the numbers side by side in one block of memory and does the looping in fast compiled code, so one line of array maths runs many times faster than the same loop written in Python.

Next: taking numbers out of an array, and arrays with rows and columns.
