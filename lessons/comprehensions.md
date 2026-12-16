---
title: Comprehensions
summary: Build lists and dictionaries in one line, then add up, compare and sort them with Python's built-in functions.
minutes: 9
level: Beginner
concepts: list comprehension, dict comprehension, sum max min, sorted
---

You have written this loop many times by now: start with an empty list, go through some values, append something for each one. Python has a short form for it, the **comprehension**. It says the same thing in one line, and it reads almost like a sentence: "the price in euros, for each price in cents".

Comprehensions go together with a few built-in functions that take a whole list and answer one question about it: `sum`, `max`, `min` and `sorted`. Between them they replace most of the loops in everyday programs.

The example is a small grocery shop. It keeps its prices in cents, as whole numbers.

```python setup
items = ["apples", "bread", "cheese", "milk", "olives"]
cents = [150, 225, 400, 125, 350]
```

## step: list-comprehension

Here is the loop you know, and under it the comprehension that does the same:

```python
doubled = []
for n in [1, 2, 3]:
    doubled.append(n * 2)

doubled = [n * 2 for n in [1, 2, 3]]
```

Both give `[2, 4, 6]`. Inside the square brackets comes first what goes into the new list, `n * 2`, and then the `for` part, without a colon.

The shop's prices are in `cents`. Make the list `prices` with the same prices in euros: each number divided by 100.

```python starter
prices = ...
print(prices)
```

```python solution
prices = [c / 100 for c in cents]
print(prices)
```

```python check
_need("prices")
assert isinstance(prices, list), "`prices` should be a list. A comprehension is written in square brackets: `[c / 100 for c in cents]`."
assert len(prices) == len(cents), "`prices` should have one price for each number in `cents`."
assert all(isinstance(p, (int, float)) for p in prices), "Every entry of `prices` should be a number: `c / 100`."
assert all(abs(p - c / 100) < 1e-9 for p, c in zip(prices, cents)), "Each price should be the number of cents divided by 100: `[c / 100 for c in cents]`."
```

- hint: What goes into the new list is `c / 100`. The `for` part is `for c in cents`.
- hint: `prices = [c / 100 for c in cents]`

> success: `[1.5, 2.25, 4.0, 1.25, 3.5]`, in one line, with no empty list to set up first.

## step: with-a-condition

A comprehension can also leave values out. Put an `if` at the end, and only the values that pass it are kept:

```python
big = [n for n in [5, 12, 8, 20] if n > 10]    # [12, 20]
```

Make the list `cheap` of the prices that are below 2 euros.

```python starter
cheap = ...
print(cheap)
```

```python solution
cheap = [p for p in prices if p < 2]
print(cheap)
```

```python check
_need("prices", "cheap")
assert isinstance(cheap, list), "`cheap` should be a list: `[p for p in prices if p < 2]`."
assert all(isinstance(p, (int, float)) for p in cheap), "`cheap` should hold prices, which are numbers: `[p for p in prices if p < 2]`."
assert all(p < 2 for p in cheap), "Everything in `cheap` should be below 2. Put the condition at the end: `if p < 2`."
assert cheap == [p for p in prices if p < 2], "`cheap` should be every price below 2, in the original order: `[p for p in prices if p < 2]`."
```

- hint: The values go in unchanged, so the comprehension starts with `p for p in prices`. The test comes last.
- hint: `cheap = [p for p in prices if p < 2]`

> success: Two prices pass: 1.5 and 1.25. The part before `for` can still change the value, so `[p * 2 for p in prices if p < 2]` filters and transforms in one go.

## step: dict-comprehension

The same idea builds a dictionary. Use curly brackets, and write a key and a value with a colon between them:

```python
lengths = {word: len(word) for word in ["fig", "pear"]}    # {"fig": 3, "pear": 4}
```

The shop wants to look a price up by the name of the item. Make the dictionary `price_of`, with the items as keys and the prices in euros as values. `zip(items, prices)` gives you each item together with its price, as in the last lesson.

```python starter
price_of = ...
print(price_of)
print(price_of["milk"])
```

```python solution
price_of = {item: price for item, price in zip(items, prices)}
print(price_of)
print(price_of["milk"])
```

```python check
_need("prices", "price_of")
assert isinstance(price_of, dict), "`price_of` should be a dictionary: curly brackets, and `item: price` before the `for`."
assert set(price_of) == set(items), "The keys of `price_of` should be the five items: `{item: price for item, price in zip(items, prices)}`."
assert price_of == dict(zip(items, prices)), "Each item should map to its own price in euros: `{item: price for item, price in zip(items, prices)}`."
```

- hint: The loop part is `for item, price in zip(items, prices)`. Before it goes `item: price`.
- hint: `price_of = {item: price for item, price in zip(items, prices)}`

> success: `price_of["milk"]` is 1.25. Two lists that belonged together are now one dictionary.

## step: sum-max-min

Three built-in functions take a list of numbers and return one number. `sum` adds them all up, `max` gives the largest and `min` the smallest:

```python
sum([4, 1, 7])    # 12
max([4, 1, 7])    # 7
min([4, 1, 7])    # 1
```

A customer buys one of everything. Compute the `total` of `prices`, and the `highest` and the `lowest` price.

```python starter
total = ...
highest = ...
lowest = ...
print(total, highest, lowest)
```

```python solution
total = sum(prices)
highest = max(prices)
lowest = min(prices)
print(total, highest, lowest)
```

```python check
_need("prices", "total", "highest", "lowest")
assert all(isinstance(x, (int, float)) for x in (total, highest, lowest)), "`total`, `highest` and `lowest` should each be one number: `sum(prices)`, `max(prices)` and `min(prices)`."
assert abs(total - sum(prices)) < 1e-9, "`total` should be all the prices added up, 12.5: `sum(prices)`."
assert highest == max(prices), "`highest` should be the largest price, 4.0: `max(prices)`."
assert lowest == min(prices), "`lowest` should be the smallest price, 1.25: `min(prices)`."
```

- hint: Each line is one function called on `prices`.
- hint: `total = sum(prices)`, `highest = max(prices)`, `lowest = min(prices)`

> success: 12.5 in all, and every price lies between 1.25 and 4.0. These functions also take a comprehension without its square brackets: `sum(p for p in prices if p < 2)` adds up the cheap prices only.

## step: sorted

`sorted` takes a list and returns a new list with the same values in order, smallest first. The original list stays as it was. Add `reverse=True` for largest first:

```python
sorted([4, 1, 7])                  # [1, 4, 7]
sorted([4, 1, 7], reverse=True)    # [7, 4, 1]
```

`reverse=True` is a **keyword argument**: an argument that you pass by its name.

Make `ascending`, the prices from lowest to highest, and `descending`, from highest to lowest.

```python starter
ascending = ...
descending = ...
print(ascending)
print(descending)
print(prices)
```

```python solution
ascending = sorted(prices)
descending = sorted(prices, reverse=True)
print(ascending)
print(descending)
print(prices)
```

```python check
_need("prices", "ascending", "descending")
assert isinstance(ascending, list) and isinstance(descending, list), "`ascending` and `descending` should both be lists. `sorted(prices)` returns one."
assert ascending == sorted(prices), "`ascending` should be the prices from lowest to highest: `sorted(prices)`."
assert descending == sorted(prices, reverse=True), "`descending` should be the prices from highest to lowest: `sorted(prices, reverse=True)`."
assert all(abs(p - c / 100) < 1e-9 for p, c in zip(prices, cents)), "`prices` itself should keep its order. Run the first step again, then use `sorted(prices)`, which makes a new list."
```

- hint: `sorted(prices)` gives the lowest first. One extra argument turns the order round.
- hint: `ascending = sorted(prices)` and `descending = sorted(prices, reverse=True)`

> success: Two new lists, and `prices` is still in the shop's order. `sorted` works on strings too: a list of words comes back in alphabetical order.

## step: sorted-key

Sorting the prices loses track of which item each price belongs to. What the shop wants is the *items*, in order of their price.

`sorted` has a second keyword argument for this: `key=`. You give it a function. `sorted` calls the function on every value and orders the values by the results. With `key=len`, words are ordered by their length:

```python
sorted(["pear", "fig", "banana"], key=len)    # ["fig", "pear", "banana"]
```

Pass the function itself, without brackets after its name.

The function `get_price` below returns the price of an item. Use it as the key to make `by_price`: the items from the most expensive to the cheapest.

```python starter
def get_price(item):
    return price_of[item]

by_price = ...
print(by_price)
```

```python solution
def get_price(item):
    return price_of[item]

by_price = sorted(items, key=get_price, reverse=True)
print(by_price)
```

```python check
_need("price_of", "by_price")
assert isinstance(by_price, list), "`by_price` should be a list: `sorted(items, key=get_price, reverse=True)`."
assert all(isinstance(x, str) for x in by_price), "`by_price` should hold the names of the items, not their prices. Sort `items`, and let `key=get_price` decide the order."
assert sorted(by_price) == sorted(items), "`by_price` should hold each of the five items once. Sort `items`: `sorted(items, key=get_price, reverse=True)`."
assert by_price == sorted(items, key=lambda item: price_of[item], reverse=True), "`by_price` should start with the most expensive item, cheese, and end with milk: `sorted(items, key=get_price, reverse=True)`."
```

- hint: Sort `items`, with two keyword arguments: `key=get_price` and `reverse=True`.
- hint: `by_price = sorted(items, key=get_price, reverse=True)`

> success: Cheese first, milk last. `key=` works the same way in `max` and `min`: `max(items, key=get_price)` is the most expensive item.

## recap

A **comprehension** builds a collection in one line:

```python
[c / 100 for c in cents]                               # a new value for each item
[p for p in prices if p < 2]                           # only the items that pass a test
{item: price for item, price in zip(items, prices)}    # a dictionary
```

`sum`, `max`, `min` and `sorted` then answer questions about the whole collection. `key=` tells `sorted` what to order by, and `reverse=` in which direction.

A comprehension is not always the better choice. When the work for each item takes several lines, an ordinary loop is easier to read.

Next: strings in depth, where the same tools take text apart and put it back together.
