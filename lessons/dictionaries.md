---
title: Dictionaries
summary: Store values under names instead of positions: look prices up, change them, and count the items of an order.
minutes: 8
level: Beginner
concepts: dictionaries, keys and values, get, counting
---

A list keeps its values in a row, and you reach one by its position: `prices[0]`. That works until you have to remember which position the tea was in. A **dictionary** stores each value under a name of your choice, called a **key**, and you reach the value by its key: `prices["tea"]`.

Dictionaries are everywhere in Python programs: settings, records about people, counts of words. In this lesson you keep the price list of a small café in one, and then use a second one to count what a table ordered.

`order` is that table's order. You need it in the last step.

```python setup
order = ["tea", "coffee", "tea", "cake", "tea", "juice"]
```

## step: make

A dictionary is written in curly brackets. Every entry is a **key**, a colon and a **value**, and the entries are separated by commas:

```python
ages = {"Ana": 31, "Ben": 27}
```

Here the keys are names and the values are ages.

Make the café's price list `prices`: tea costs 2.5, coffee 3.0 and juice 2.0. The keys are the strings `"tea"`, `"coffee"` and `"juice"`.

```python starter
prices = ...
print(prices)
```

```python solution
prices = {"tea": 2.5, "coffee": 3.0, "juice": 2.0}
print(prices)
```

```python check
_need("prices")
assert isinstance(prices, dict), "`prices` should be a dictionary: curly brackets around `key: value` entries, such as `{\"tea\": 2.5}`."
assert set(prices) == {"tea", "coffee", "juice"}, "`prices` should have exactly three keys: \"tea\", \"coffee\" and \"juice\". Check the spelling and the quotes."
assert prices == {"tea": 2.5, "coffee": 3.0, "juice": 2.0}, "The prices should be 2.5 for tea, 3.0 for coffee and 2.0 for juice: `{\"tea\": 2.5, \"coffee\": 3.0, \"juice\": 2.0}`."
```

- hint: Three entries inside curly brackets, each one written `"name": price`, with commas between them.
- hint: `prices = {"tea": 2.5, "coffee": 3.0, "juice": 2.0}`

> success: Python prints a dictionary the way you wrote it. The entries stay in the order in which you put them in.

## step: look-up

To get a value out, write its key in square brackets after the name of the dictionary. With the example from before, `ages["Ben"]` is `27`.

It looks like taking an item from a list, with a key where the position was. Look up the price of tea and store it in `tea_price`.

```python starter
tea_price = ...
print(f"A tea costs {tea_price}")
```

```python solution
tea_price = prices["tea"]
print(f"A tea costs {tea_price}")
```

```python check
_need("prices", "tea_price")
assert isinstance(tea_price, (int, float)), "`tea_price` should be a number: the value stored under \"tea\". Write `prices[\"tea\"]`."
assert tea_price == prices.get("tea"), "`tea_price` should be the price stored under the key \"tea\": `prices[\"tea\"]`."
```

- hint: The name of the dictionary, then the key in quotes inside square brackets.
- hint: `tea_price = prices["tea"]`

> success: Read `prices["tea"]` as "the price of tea". Asking for a key that is not there, such as `prices["soup"]`, stops the program with a `KeyError`. You deal with that two steps from now.

## step: add-and-change

The same square brackets, on the left of an `=`, store a value. If the key is new, an entry is added. If the key is already there, its value is replaced:

```python
ages["Chen"] = 45    # a new entry
ages["Ben"] = 28     # Ben's entry changes
```

The café starts selling cake for 4.0, and the coffee goes up to 3.5. Make both changes to `prices`. Then store the number of entries in `n_items`: `len` works on a dictionary as it does on a list.

```python starter
prices["cake"] = ...
prices["coffee"] = ...
n_items = ...
print(prices)
print(n_items, "items on the menu")
```

```python solution
prices["cake"] = 4.0
prices["coffee"] = 3.5
n_items = len(prices)
print(prices)
print(n_items, "items on the menu")
```

```python check
_need("prices", "n_items")
assert isinstance(prices, dict), "`prices` should still be a dictionary. Run the first step again, then change entries with `prices[key] = value`."
assert prices.get("cake") == 4.0, "The cake should cost 4.0: `prices[\"cake\"] = 4.0`."
assert prices.get("coffee") == 3.5, "The coffee should now cost 3.5: `prices[\"coffee\"] = 3.5`."
assert isinstance(n_items, int) and n_items == len(prices), "`n_items` should be the number of entries in the dictionary: `len(prices)`."
```

- hint: Both changes look the same: `prices[key] = value`. Python works out whether the key is new.
- hint: `prices["cake"] = 4.0`, then `prices["coffee"] = 3.5`, then `n_items = len(prices)`

> success: Four entries. A key appears only once in a dictionary, which is why storing under `"coffee"` replaced the old price and did not add a second coffee.

## step: missing-keys

Looking up a key that is not in the dictionary stops the program with a `KeyError`. There are two ways to avoid that.

`key in d` asks whether the key is there. The answer is `True` or `False`:

```python
"Ben" in ages     # True
"Dia" in ages     # False
```

`d.get(key, default)` looks the key up, and gives you the `default` when the key is missing:

```python
ages.get("Ben", 0)    # 28
ages.get("Dia", 0)    # 0
```

A customer asks for soup. Store in `has_soup` whether `"soup"` is on the menu, and in `soup_price` what it costs, with 0 when there is none.

```python starter
has_soup = ...
soup_price = ...
print(has_soup, soup_price)
```

```python solution
has_soup = "soup" in prices
soup_price = prices.get("soup", 0)
print(has_soup, soup_price)
```

```python check
_need("prices", "has_soup", "soup_price")
assert isinstance(has_soup, bool), "`has_soup` should be `True` or `False`. Write `\"soup\" in prices`."
assert has_soup == ("soup" in prices), "`has_soup` should say whether \"soup\" is a key of `prices`: `\"soup\" in prices`."
assert isinstance(soup_price, (int, float)) and not isinstance(soup_price, bool), "`soup_price` should be a number. Write `prices.get(\"soup\", 0)`."
assert soup_price == prices.get("soup", 0), "`soup_price` should be 0, because there is no soup on the menu: `prices.get(\"soup\", 0)`."
```

- hint: The first line is a question with `in`. The second is a look-up with `.get` and a default of 0.
- hint: `has_soup = "soup" in prices` and `soup_price = prices.get("soup", 0)`

> success: `False` and `0`, and no error. Use `in` when the program has to decide what to do, and `get` when a sensible stand-in value exists.

## step: items

A `for` loop can go through a dictionary and give you each key together with its value. `d.items()` produces the pairs, and the loop takes two names, one for each half:

```python
for name, age in ages.items():
    print(name, "is", age)
```

Collect the name of everything that costs less than 3 in the list `cheap`. The body of the loop is written. What it loops over is missing.

```python starter
cheap = []
for item, price in ...:
    if price < 3:
        cheap.append(item)
print(cheap)
```

```python solution
cheap = []
for item, price in prices.items():
    if price < 3:
        cheap.append(item)
print(cheap)
```

```python check
_need("prices", "cheap")
assert isinstance(cheap, list), "`cheap` should be a list. Keep the first line, `cheap = []`, and append to it inside the loop."
assert all(isinstance(x, str) for x in cheap), "`cheap` should hold the names of the items, not their prices. Loop with `for item, price in prices.items():`."
assert sorted(cheap) == sorted(k for k, v in prices.items() if v < 3), "`cheap` should hold every item that costs less than 3: tea and juice. Loop with `for item, price in prices.items():`."
```

- hint: The loop needs pairs of a key and a value. A method of `prices` produces them.
- hint: `for item, price in prices.items():`

> success: Tea and juice. A plain `for item in prices:` gives you the keys only, and `.items()` gives both halves at once.

## step: counting

Dictionaries are the usual tool for counting. The keys are the things you count, and each value is how many you have seen so far.

Go through `order` and build `counts`, so that `counts["tea"]` is the number of teas. For every item there are two cases. Either it has a count already, and the count goes up by one. Or it is seen for the first time, and its count starts at 1.

```python starter
counts = {}
for item in order:
    if item in counts:
        counts[item] = ...
    else:
        counts[item] = ...
print(counts)
```

```python solution
counts = {}
for item in order:
    if item in counts:
        counts[item] = counts[item] + 1
    else:
        counts[item] = 1
print(counts)
```

```python check
_need("counts")
assert isinstance(counts, dict), "`counts` should be a dictionary. Keep the first line, `counts = {}`."
assert set(counts) == set(order), "`counts` should have one key for each different item in `order`: tea, coffee, cake and juice."
assert all(isinstance(n, int) for n in counts.values()), "Every value in `counts` should be a whole number: `1` for a first sighting, and `counts[item] + 1` after that."
assert counts == {item: order.count(item) for item in order}, "`counts[\"tea\"]` should be 3 and the other counts 1. In the `if` branch: `counts[item] = counts[item] + 1`. In the `else` branch: `counts[item] = 1`."
```

- hint: When the item is already a key, its new count is its old count plus one.
- hint: `counts[item] = counts[item] + 1` in the first branch, and `counts[item] = 1` in the second.

> success: Three teas and one of everything else. With `get`, the four lines of the `if` shrink to one: `counts[item] = counts.get(item, 0) + 1`.

## recap

You made a **dictionary**, looked values up by their **key**, added and changed entries, handled missing keys with `in` and `get`, looped over `.items()`, and counted with a dictionary.

Keys are usually strings or numbers. A value can be anything: a number, a string, a list, even another dictionary. That is how programs keep records, such as `{"name": "Ana", "age": 31}`.

Counting is so common that Python has a ready-made tool for it, `Counter` in the `collections` module. It does what your loop does.

Next: tuples and sets, two more ways to group values, and the reason a loop can take two names at once.
