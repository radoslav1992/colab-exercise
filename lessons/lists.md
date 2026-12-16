---
title: Lists
summary: Keep many values in one list, pick items out by their position, add new ones, and cut a list into parts.
minutes: 8
level: Beginner
concepts: lists, index, append, slicing, in
---

A variable holds one value. A shopping list holds many. Python's **list** keeps any number of values in order, under one name. Almost every Python program uses one.

In this lesson you write a shopping list, pick items out of it by their position, fill a basket one item at a time, and split the list between two people.

```python setup
```

## step: make

A list is written in square brackets, with commas between the items:

```python
colors = ["red", "green", "blue"]
print(colors)
```

The items can be strings, numbers or any other values. Each string keeps its own quotes.

Write the shopping list. Put these four items in it, in this order and in small letters: bread, milk, eggs, apples.

```python starter
shopping = ...
print(shopping)
```

```python solution
shopping = ["bread", "milk", "eggs", "apples"]
print(shopping)
```

```python check
_need("shopping")
assert isinstance(shopping, list), "`shopping` should be a list. Use square brackets: `shopping = [\"bread\", \"milk\", \"eggs\", \"apples\"]`."
assert all(isinstance(item, str) for item in shopping), "Every item should be a text. Give each one its own quotes: `[\"bread\", \"milk\", \"eggs\", \"apples\"]`."
assert len(shopping) == 4, "The list should have four items, with a comma between each two: bread, milk, eggs, apples."
assert [item.strip().lower() for item in shopping] == ["bread", "milk", "eggs", "apples"], "The items should be bread, milk, eggs and apples, in this order: `[\"bread\", \"milk\", \"eggs\", \"apples\"]`."
assert shopping == ["bread", "milk", "eggs", "apples"], "Write the items in small letters and without spaces inside the quotes: `[\"bread\", \"milk\", \"eggs\", \"apples\"]`."
```

- hint: Square brackets around the whole list, quotes around each item, commas between the items.
- hint: `shopping = ["bread", "milk", "eggs", "apples"]`

> success: Four items under one name, and the list remembers their order. Python shows the strings of a list with single quotes. They are the same strings.

## step: index

Every item has a position in the list, called its **index**. You get an item by writing its index in square brackets after the name of the list. The surprise is that counting starts at 0:

```python
colors = ["red", "green", "blue"]
print(colors[0])
print(colors[1])
```

This shows `red` and `green`. The first item has index 0, the second has index 1, and so on. It helps to read the index as "how many items come before this one".

Take the first item of `shopping`, and the third.

```python starter
first_item = ...
third_item = ...
print(first_item, third_item)
```

```python solution
first_item = shopping[0]
third_item = shopping[2]
print(first_item, third_item)
```

```python check
_need("first_item", "third_item")
assert first_item != shopping[1], "`shopping[1]` is the second item. Counting starts at 0, so the first item is `shopping[0]`."
assert first_item == shopping[0], "`first_item` should be \"bread\": `first_item = shopping[0]`."
assert third_item != shopping[3], "`shopping[3]` is the fourth item. Counting starts at 0, so the third item is `shopping[2]`."
assert third_item == shopping[2], "`third_item` should be \"eggs\": `third_item = shopping[2]`."
```

- hint: The first item has index 0. Which index does the third item have, when two items come before it?
- hint: `first_item = shopping[0]` and `third_item = shopping[2]`

> success: `bread eggs`. An index that does not exist, such as `shopping[4]` here, stops the program with an `IndexError`.

## step: end

`len` works on a list as it does on a string: it counts the items.

A negative index counts from the end. `-1` is the last item, and `-2` is the one before it:

```python
colors = ["red", "green", "blue"]
print(len(colors))
print(colors[-1])
```

This shows `3` and `blue`. With `-1` you get the last item without knowing how long the list is.

Store the number of items of `shopping` in `how_many`, and its last item in `last_item`.

```python starter
how_many = ...
last_item = ...
print(how_many, last_item)
```

```python solution
how_many = len(shopping)
last_item = shopping[-1]
print(how_many, last_item)
```

```python check
_need("how_many", "last_item")
assert isinstance(how_many, int) and not isinstance(how_many, bool), "`how_many` should be a whole number. `len` gives one: `how_many = len(shopping)`."
assert how_many == len(shopping), "`how_many` should be the number of items in the list: `how_many = len(shopping)`."
assert last_item != shopping[-2], "That is the item before the last one. The last item has the index `-1`: `last_item = shopping[-1]`."
assert last_item == shopping[-1], "`last_item` should be \"apples\": `last_item = shopping[-1]`."
```

- hint: `len(shopping)` counts the items. The index `-1` means "the last one".
- hint: `how_many = len(shopping)` and `last_item = shopping[-1]`

> success: `4 apples`. Four items have the indexes 0 to 3, so the last index is always one less than the length. `shopping[-1]` spares you that calculation.

## step: append

A list can grow. `append` adds one item at the end:

```python
colors = ["red", "green"]
colors.append("blue")
print(colors)
```

This shows `['red', 'green', 'blue']`. Unlike the methods of a string, `append` changes the list itself and gives nothing back. That is why there is no `colors =` in front of it.

In the shop you fill a basket. It starts as an empty list, `[]`, and the bread is in it already. Add the milk and then the eggs, each with an `append` of its own.

```python starter
basket = []
basket.append("bread")
...
print(basket)
print(len(basket))
```

```python solution
basket = []
basket.append("bread")
basket.append("milk")
basket.append("eggs")
print(basket)
print(len(basket))
```

```python check
_need("basket")
assert isinstance(basket, list), "`basket` is not a list any more. `append` changes the list itself, so write `basket.append(\"milk\")` with no `basket =` in front."
assert len(basket) == 3, "The basket should hold three items: the bread, then the milk, then the eggs. Add each one with a line of its own, such as `basket.append(\"milk\")`."
assert basket == ["bread", "milk", "eggs"], "The basket should be `[\"bread\", \"milk\", \"eggs\"]`, in this order. Add `basket.append(\"milk\")` and then `basket.append(\"eggs\")`."
```

- hint: Two lines replace the dots. Each one starts with `basket.append(` and has one item in quotes.
- hint: `basket.append("milk")` and, on the next line, `basket.append("eggs")`

> success: `['bread', 'milk', 'eggs']` and `3`. The list grew by one item with every `append`.

## step: slice

A **slice** is a part of a list. Write two indexes with a colon between them: where to start, and where to stop. The item at the stop index is not included.

```python
letters = ["a", "b", "c", "d", "e"]
print(letters[1:3])
print(letters[:2])
print(letters[2:])
```

This shows `['b', 'c']`, `['a', 'b']` and `['c', 'd', 'e']`. Leave out the first index to start at the beginning, and leave out the second to go on to the end. A slice is a new list, and the original stays as it is.

You and a friend split the shopping. You take the first two items of `shopping`, and your friend takes the rest. Store the two parts in `mine` and `theirs`.

```python starter
mine = ...
theirs = ...
print(mine)
print(theirs)
```

```python solution
mine = shopping[:2]
theirs = shopping[2:]
print(mine)
print(theirs)
```

```python check
_need("mine", "theirs")
assert isinstance(mine, list), "`mine` should be a list. A slice gives one: `mine = shopping[:2]`."
assert mine == shopping[:2], "`mine` should be the first two items, bread and milk: `mine = shopping[:2]`. The item at the stop index, 2, is not included."
assert isinstance(theirs, list), "`theirs` should be a list. A slice gives one: `theirs = shopping[2:]`."
assert theirs == shopping[2:], "`theirs` should be everything from index 2 on, eggs and apples: `theirs = shopping[2:]`."
```

- hint: The first two items are the slice that stops at index 2. The rest is the slice that starts there.
- hint: `mine = shopping[:2]` and `theirs = shopping[2:]`

> success: The same number, 2, ends one slice and starts the other, and no item is lost or taken twice. That is the reason the stop index is left out.

## step: in

The word `in` asks whether a value is somewhere in a list. The answer is `True` or `False`:

```python
colors = ["red", "green", "blue"]
print("green" in colors)
print("pink" in colors)
```

This shows `True` and `False`.

Is milk on the shopping list? And tea? Store the two answers in `has_milk` and `has_tea`. The `if` below, which you know from the last lesson, uses one of them.

```python starter
has_milk = ...
has_tea = ...
print(has_milk, has_tea)
if has_tea:
    print("Tea is on the list.")
else:
    print("No tea on the list.")
```

```python solution
has_milk = "milk" in shopping
has_tea = "tea" in shopping
print(has_milk, has_tea)
if has_tea:
    print("Tea is on the list.")
else:
    print("No tea on the list.")
```

```python check
_need("has_milk", "has_tea")
assert isinstance(has_milk, bool), "`has_milk` should be `True` or `False`. Ask the list: `has_milk = \"milk\" in shopping`."
assert has_milk == ("milk" in shopping), "Milk is on the list, so `has_milk` should be `True`: `has_milk = \"milk\" in shopping`."
assert isinstance(has_tea, bool), "`has_tea` should be `True` or `False`. Ask the list: `has_tea = \"tea\" in shopping`."
assert has_tea == ("tea" in shopping), "Tea is not on the list, so `has_tea` should be `False`: `has_tea = \"tea\" in shopping`."
```

- hint: The item you look for comes first, in quotes, then `in`, then the list.
- hint: `has_milk = "milk" in shopping` and `has_tea = "tea" in shopping`

> success: `True False`, and the program reports that there is no tea. `in` looked through the whole list for you.

## recap

You can keep many values together now:

- A **list** is written in square brackets: `["bread", "milk"]`. `[]` is an empty list.
- An **index** picks one item. Counting starts at 0, and `-1` is the last item.
- `len` counts the items, and `append` adds one at the end.
- A **slice** such as `shopping[:2]` is a part of the list, up to but not including the stop index.
- `in` tells you whether a value is in the list.

So far you took items out one at a time. Most work on a list does the same thing to every item, and writing a line for each one does not get far.

Next: loops, which run the same lines once for every item of a list.
