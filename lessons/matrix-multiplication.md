---
title: Matrix multiplication
summary: Work out what one shopping basket costs, then four baskets in two shops at once, with the @ operator and its shape rule.
minutes: 9
level: Beginner
concepts: dot product, matrix multiplication, shape rule, transpose
---

What does a shopping basket cost? Multiply each quantity by its price, and add up the results. This pattern, multiply in pairs and then add, is everywhere in machine learning: it is how a model weighs its inputs. It has a name, the **dot product**, and Python has an operator for it: `@`.

Doing the same for many baskets at once is called **matrix multiplication**. A **matrix** is what mathematics calls a table of numbers, and a single row of numbers, such as a list of prices, is called a **vector**. That is all the vocabulary this lesson needs.

The data is a bakery again. `prices` has the prices of three products, and `basket` says how many of each one customer buys. `baskets` has the baskets of four customers, one in each row. `shop_prices` has the prices of two shops, one shop in each row. The first of the two is the shop whose prices are in `prices`.

```python setup
import numpy as np

products = ["bread", "cake", "coffee"]
prices = np.array([3.0, 4.5, 2.5])
basket = np.array([2, 1, 3])

baskets = np.array([
    [2, 1, 3],
    [0, 2, 2],
    [5, 0, 1],
    [1, 1, 1],
])
shops = ["Corner Bakery", "Market Hall"]
shop_prices = np.array([
    [3.0, 4.5, 2.5],
    [3.5, 4.0, 2.0],
])
```

## step: by-hand

First with what you know already. `a * b` multiplies two arrays in pairs, and `.sum()` adds up the results.

```python
a = np.array([1, 2, 3])
b = np.array([10, 20, 30])
print(a * b)            # [10 40 90]
print((a * b).sum())    # 140
```

Compute `by_hand`, what the basket costs: each price times the number of pieces, added up.

```python starter
by_hand = ...
print(by_hand)
```

```python solution
by_hand = (prices * basket).sum()
print(by_hand)
```

```python check
_need("by_hand")
assert isinstance(by_hand, (int, float, np.number)), "`by_hand` should be one number: `(prices * basket).sum()`. Do not forget the brackets after `sum`."
assert abs(float(by_hand) - 18) < 1e-9, "`by_hand` should be 18: each price times its quantity, added up. Use `(prices * basket).sum()`."
```

- hint: `prices * basket` is three numbers: what the customer pays for each product. Add them up.
- hint: `by_hand = (prices * basket).sum()`

> success: 2 loaves at 3.00, 1 cake at 4.50 and 3 coffees at 2.50: 6 + 4.5 + 7.5 is 18. A sum in which each number counts as often as its partner says is called a **weighted sum**.

## step: dot

Multiplying in pairs and adding up is the **dot product** of two vectors. NumPy writes it with the operator `@`:

```python
a = np.array([1, 2, 3])
b = np.array([10, 20, 30])
print(a @ b)    # 140
```

Keep the two operators apart: `a * b` gives three numbers, and `a @ b` adds them up into one. The two vectors must have the same length.

Compute `total`, what the basket costs, with `@`.

```python starter
total = ...
print(total)
print(total == by_hand)
```

```python solution
total = prices @ basket
print(total)
print(total == by_hand)
```

```python check
_need("total")
assert isinstance(total, (int, float, np.number)), "`total` should be one number. `prices * basket` gives three: the dot product is `prices @ basket`."
assert abs(float(total) - float(prices @ basket)) < 1e-9, "`total` should be 18, the dot product of the prices and the basket: `prices @ basket`."
```

- hint: Put `@` between the two vectors.
- hint: `total = prices @ basket`

> success: The same 18.0, and `True`. In other people's code you will also see `np.dot(prices, basket)`, an older way to write the same thing.

## step: many-baskets

Now four customers. `baskets` has the shape `(4, 3)`: a row for each customer and a column for each product. A matrix `@` a vector takes the dot product of **each row** of the matrix with the vector, and gives one number for each row.

```python
m = np.array([[1, 2, 3],
              [0, 0, 1]])
v = np.array([10, 20, 30])
print(m @ v)    # [140  30]
```

For this, each row of the matrix must be as long as the vector: here both have three numbers.

Compute `totals`: what each of the four customers pays.

```python starter
totals = ...
print(totals)
```

```python solution
totals = baskets @ prices
print(totals)
```

```python check
_need("totals")
assert isinstance(totals, np.ndarray), "`totals` should be an array with one number for each customer: `baskets @ prices`."
assert totals.shape == (4,), "`totals` should have four numbers, one for each customer. Use `@`, not `*`: `baskets @ prices`."
assert np.allclose(totals, baskets @ prices), "`totals` should be the dot product of each row of `baskets` with `prices`: `baskets @ prices`."
```

- hint: The matrix goes on the left and the vector on the right.
- hint: `totals = baskets @ prices`

> success: Four totals from one `@`. The first is the 18.0 from before, because the first row of `baskets` is the basket you started with.

## step: transpose

`shop_prices` has the prices of two shops: a row for each shop and a column for each product. Its shape is `(2, 3)`.

For the next step you need the same numbers the other way round: a row for each product and a column for each shop. Swapping the rows and the columns of a matrix is called the **transpose**, and it is written `.T`:

```python
m = np.array([[1, 2, 3],
              [4, 5, 6]])
print(m.T)
# [[1 4]
#  [2 5]
#  [3 6]]
print(m.shape, m.T.shape)    # (2, 3) (3, 2)
```

Make `by_product`, the transpose of `shop_prices`.

```python starter
by_product = ...
print(by_product)
print(by_product.shape)
```

```python solution
by_product = shop_prices.T
print(by_product)
print(by_product.shape)
```

```python check
_need("by_product")
assert isinstance(by_product, np.ndarray), "`by_product` should be a NumPy array: `shop_prices.T`, with no brackets after the `T`."
assert by_product.shape == (3, 2), "`by_product` should have the shape `(3, 2)`: a row for each product and a column for each shop. Use `shop_prices.T`."
assert np.allclose(by_product, shop_prices.T), "`by_product` should be `shop_prices` with rows and columns swapped: `shop_prices.T`."
```

- hint: The transpose is written after the array's name, with a dot and a capital T.
- hint: `by_product = shop_prices.T`

> success: Three rows and two columns. The first row now has the two prices of bread, and the first column is the whole price list of the Corner Bakery.

## step: two-shops

What would each customer pay in each shop? That is four baskets and two price lists: eight dot products, and one `@` does them all. A matrix `@` a matrix takes the dot product of every **row** of the left one with every **column** of the right one.

That only works when a row on the left is as long as a column on the right. This is the **shape rule**: write the two shapes next to each other, and the two inner sizes must be equal. The two outer sizes are the shape of the result.

```text
baskets @ by_product     (4, 3) @ (3, 2)    inner sizes 3 and 3: fits, the result is (4, 2)
baskets @ shop_prices    (4, 3) @ (2, 3)    inner sizes 3 and 2: error
```

The error is a long one. Its last words are the ones to read:

```python
baskets @ shop_prices
# ValueError: matmul: Input operand 1 has a mismatch in its core dimension 0, with gufunc signature (n?,k),(k,m?)->(n?,m?) (size 2 is different from 3)
```

Compute `costs` with the two shapes that fit.

```python starter
costs = ...
print(costs)
print(costs.shape)
```

```python solution
costs = baskets @ by_product
print(costs)
print(costs.shape)
```

```python check
_need("costs")
assert isinstance(costs, np.ndarray), "`costs` should be a NumPy array: `baskets @ by_product`."
assert costs.shape != (2, 4), "`costs` should have a row for each customer and a column for each shop. Put the baskets on the left: `baskets @ by_product`."
assert costs.shape == (4, 2), "`costs` should have the shape `(4, 2)`, four customers by two shops: `baskets @ by_product`."
assert np.allclose(costs, baskets @ shop_prices.T), "`costs` should be the dot product of each basket with each shop's prices: `baskets @ by_product`."
```

- hint: `baskets` is `(4, 3)`. Which of `shop_prices` and `by_product` starts with a 3?
- hint: `costs = baskets @ by_product`

> success: A row for each customer and a column for each shop. Three customers pay less at the Market Hall. The third, who buys five loaves of bread, pays 17.5 at the Corner Bakery and 19.5 at the Market Hall.

## recap

The **dot product** multiplies two vectors in pairs and adds up the results: a weighted sum. **Matrix multiplication**, written `@`, does that for every row of the left side with every column of the right side. The shapes must fit: in `(4, 3) @ (3, 2)` the inner sizes are equal, and the result has the shape `(4, 2)`. When they do not fit, the transpose `.T` is often what is missing.

Keep `*` and `@` apart. `*` works entry by entry and follows the rules of broadcasting. `@` multiplies and adds, and follows the shape rule. When the shapes happen to allow both, NumPy cannot tell you that you took the wrong one.

This one operation does most of the work in a neural network. A layer of a network holds a matrix of weights, and applying the layer to data is `data @ weights`: a weighted sum of the inputs for every output, as with the baskets and the price lists.

Next: random numbers, which a model needs when it starts to learn and when it chooses its words.
