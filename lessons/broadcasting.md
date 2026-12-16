---
title: Broadcasting: maths between different shapes
summary: Combine a table with a single number, a row or a column, and learn the rule NumPy uses to decide which shapes fit together.
minutes: 10
level: Beginner
concepts: broadcasting, shapes, reshape, centering
---

So far, maths between two arrays needed two arrays of the same shape. But you have broken that rule already: `afternoon * 9 / 5 + 32` combines an array of seven numbers with single numbers, and it works. NumPy stretches the single number to fit the array. This stretching is called **broadcasting**.

Broadcasting also works between a table and a row, and between a table and a column. It lets you write "subtract from each column its own average" as one short line. And when two shapes do not fit, NumPy stops with an error that names them. You will learn to read it.

The data is a small bakery. `sold` says how many of each product were sold on four days: each row is a day and each column is a product. `prices` has the price of each product.

```python setup
import numpy as np

products = ["bread", "cake", "coffee"]
days = ["Thu", "Fri", "Sat", "Sun"]
prices = np.array([3.0, 4.5, 2.5])
sold = np.array([
    [20, 6, 30],
    [24, 8, 34],
    [30, 14, 50],
    [18, 12, 46],
])
```

## step: number

Start with the case you know. Between a number and an array, the number is used for every entry.

```python
a = np.array([1, 2, 3])
print(a + 10)    # [11 12 13]
```

You can picture NumPy stretching the 10 into `[10 10 10]` before it adds. (It does not really build that array, which is one reason why broadcasting is fast.) A table is no different: `sold * 2` doubles all twelve numbers.

All prices go up by 20 percent. Compute `new_prices`: every price multiplied by 1.2.

```python starter
new_prices = ...
print(new_prices)
```

```python solution
new_prices = prices * 1.2
print(new_prices)
```

```python check
_need("new_prices")
assert isinstance(new_prices, np.ndarray), "`new_prices` should be a NumPy array. Multiply the whole array: `prices * 1.2`."
assert new_prices.shape == (3,), "`new_prices` should have three numbers, one for each product: `prices * 1.2`."
assert np.allclose(new_prices, prices * 1.2), "`new_prices` should be every price multiplied by 1.2: `prices * 1.2`."
```

- hint: One multiplication, with the array on one side and the number on the other.
- hint: `new_prices = prices * 1.2`

> success: One number met three prices: 3.6, 5.4 and 3.0.

## step: row

Now a table and a row. `sold` has the shape `(4, 3)` and `prices` has the shape `(3,)`: three prices, and three numbers in every row of the table. NumPy uses the row of prices for **every row** of the table.

```python
t = np.array([[1, 2, 3],
              [4, 5, 6]])
row = np.array([10, 100, 1000])
print(t * row)
# [[  10  200 3000]
#  [  40  500 6000]]
```

Compute `revenue`: the money that each product brought in on each day. That is the number sold times the price.

```python starter
revenue = ...
print(revenue)
```

```python solution
revenue = sold * prices
print(revenue)
```

```python check
_need("revenue")
assert isinstance(revenue, np.ndarray), "`revenue` should be a NumPy array: the table times the row of prices, `sold * prices`."
assert revenue.shape == (4, 3), "`revenue` should be a table with the shape of `sold`, four days by three products: `sold * prices`."
assert np.allclose(revenue, sold * prices), "`revenue` should be each number sold times the price of its product: `sold * prices`."
```

- hint: No loop over the days is needed. Multiply the table by the row.
- hint: `revenue = sold * prices`

> success: A table with the shape of `sold`. The first column was multiplied by 3.0, the second by 4.5 and the third by 2.5. On Saturday, coffee alone brought in 125.

## step: center

A row often comes out of the table itself. `sold.mean(axis=0)` is a row of three numbers: the average number sold of each product.

Subtract that row from the table, and you get how far each day was above or below the average, for every product. This is called **centering** the columns. Afterwards, every column has an average of 0. Data is often centered like this before a model learns from it.

The starter computes the row `means`. Compute `centered`.

```python starter
means = sold.mean(axis=0)
print(means)
centered = ...
print(centered)
```

```python solution
means = sold.mean(axis=0)
print(means)
centered = sold - means
print(centered)
```

```python check
_need("means", "centered")
assert isinstance(centered, np.ndarray) and centered.shape == (4, 3), "`centered` should be a table with the shape of `sold`: `sold - means`."
assert np.allclose(centered.mean(axis=0), 0), "Every column of `centered` should have an average of 0. Subtract the row of column averages from the table: `sold - means`."
assert np.allclose(centered, sold - sold.mean(axis=0)), "`centered` should be `sold` minus the average of each column: `sold - means`."
```

- hint: `means` is a row of three numbers, like `prices` in the last step. Subtract it from the table.
- hint: `centered = sold - means`

> success: Saturday stands out: 7 more loaves of bread, 4 more cakes and 10 more coffees than on an average day.

## step: column

A row fits a table when it has one number for each column. For one number for each **row**, such as the total of each day, you need a column: a table that is one column wide. Its shape is `(4, 1)`, not `(4,)`.

`a.reshape(-1, 1)` turns a 1-D array into such a column. The 1 asks for one column, and the -1 means "as many rows as it takes".

```python
a = np.array([1, 2, 3])
print(a.reshape(-1, 1))
# [[1]
#  [2]
#  [3]]
```

`a[:, None]` is a shorter way to write the same thing.

The starter computes `day_totals`, the bakery's revenue on each day. Make `column` from it.

```python starter
day_totals = revenue.sum(axis=1)
print(day_totals, day_totals.shape)
column = ...
print(column, column.shape)
```

```python solution
day_totals = revenue.sum(axis=1)
print(day_totals, day_totals.shape)
column = day_totals.reshape(-1, 1)
print(column, column.shape)
```

```python check
_need("day_totals", "column")
_totals = (sold * prices).sum(axis=1)
assert isinstance(column, np.ndarray), "`column` should be a NumPy array: `day_totals.reshape(-1, 1)`."
assert column.shape == (4, 1), "`column` should have the shape `(4, 1)`: four rows and one column. Use `day_totals.reshape(-1, 1)`."
assert np.allclose(column, _totals.reshape(-1, 1)), "`column` should hold the four day totals, from top to bottom: `day_totals.reshape(-1, 1)`."
```

- hint: Call `reshape` on `day_totals`, with -1 for the rows and 1 for the columns.
- hint: `column = day_totals.reshape(-1, 1)`

> success: The same four numbers, now one above the other. The shape went from `(4,)` to `(4, 1)`.

## step: shapes

Which share of each day's revenue came from each product? Divide every row of `revenue` by the total of its day.

Dividing by `day_totals` itself does not work:

```python
revenue / day_totals
# ValueError: operands could not be broadcast together with shapes (4,3) (4,)
```

The message names the two shapes that do not fit. To decide, NumPy lines the shapes up **from the right** and compares the sizes in pairs. A pair fits when the two sizes are equal, or when one of them is 1. A size of 1 is stretched. Where one shape is shorter than the other, the missing size counts as 1.

```text
revenue       (4, 3)
prices           (3,)    3 and 3 are equal: fits
day_totals       (4,)    3 and 4 are different: error
column        (4, 1)    1 is stretched to 3, and 4 and 4 are equal: fits
```

Compute `share`: `revenue` divided by `column`.

```python starter
share = ...
print(np.round(share, 2))
print(share.sum(axis=1))
```

```python solution
share = revenue / column
print(np.round(share, 2))
print(share.sum(axis=1))
```

```python check
_need("share")
_revenue = sold * prices
assert isinstance(share, np.ndarray) and share.shape == (4, 3), "`share` should be a table with the shape of `revenue`: `revenue / column`."
assert np.allclose(share.sum(axis=1), 1), "Every row of `share` should add up to 1. Divide by the column of day totals: `revenue / column`."
assert np.allclose(share, _revenue / _revenue.sum(axis=1).reshape(-1, 1)), "`share` should be each entry of `revenue` divided by the total of its day: `revenue / column`."
```

- hint: `column` has the shape `(4, 1)`, which fits `(4, 3)`. One division is enough.
- hint: `share = revenue / column`

> success: Every row adds up to 1. Coffee brings in between 44 and 52 percent of each day's revenue.

## step: both-stretch

The rule allows one more thing: both sides can be stretched at once. A column of shape `(2, 1)` and a row of shape `(3,)` give a table of shape `(2, 3)`, in which every entry of the column has met every entry of the row.

```python
col = np.array([[1], [2]])
row = np.array([10, 20, 30])
print(col + row)
# [[11 21 31]
#  [12 22 32]]
```

The bakery wants a price list for 1, 2, 3 and 4 pieces of each product. The starter makes `counts`, a column with those four numbers. Compute `price_list`.

```python starter
counts = np.arange(1, 5).reshape(-1, 1)
price_list = ...
print(price_list)
```

```python solution
counts = np.arange(1, 5).reshape(-1, 1)
price_list = counts * prices
print(price_list)
```

```python check
_need("counts", "price_list")
assert isinstance(price_list, np.ndarray), "`price_list` should be a NumPy array: the column times the row, `counts * prices`."
assert price_list.shape == (4, 3), "`price_list` should have four rows, one for each count, and three columns, one for each product: `counts * prices`."
assert np.allclose(price_list, np.arange(1, 5).reshape(-1, 1) * prices), "`price_list` should be each count times each price: `counts * prices`."
```

- hint: `counts` has the shape `(4, 1)` and `prices` has the shape `(3,)`. Multiply them and look at the shape of the result.
- hint: `price_list = counts * prices`

> success: Four counts and three prices gave twelve results, and neither array had twelve numbers.

## recap

**Broadcasting** is how NumPy does maths between arrays of different shapes. A number fits anything. A row fits a table with as many columns as the row has entries. A column, made with `reshape(-1, 1)` or `[:, None]`, fits a table with as many rows. One rule covers all three: line the shapes up from the right, and each pair of sizes must be equal or have a 1 in it.

When shapes do not fit, the error names both of them, and printing `.shape` shows which array is not what you thought it was. One caution: shapes can also fit by accident. In a table with three rows and three columns, an array of three row totals would be used as a row, without an error, and the result would be wrong. `sum`, `mean` and the others can return a column directly: `revenue.sum(axis=1, keepdims=True)` has the shape `(4, 1)`.

Next: multiplying a row by a list of weights and adding up the results, in one operation.
