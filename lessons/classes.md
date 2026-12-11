---
title: Classes
summary: Bundle data and the functions that work on it into objects of your own: a loyalty card and a shopping basket.
minutes: 10
level: Beginner
concepts: classes, objects, attributes, methods
---

You have been using objects all along. A list is an object: it holds data, and it has **methods** such as `append` that work on that data. A string is an object with methods such as `split`. A **class** is how you make a kind of object of your own.

A class is a blueprint. It says what data every object of that kind carries, and what the object can do. From one class you can make as many objects as you like, and each one keeps its own data.

In this lesson you write two classes for a small shop: a loyalty card that collects points, and a shopping basket that knows what is in it and what it costs.

```python setup
prices = {"tea": 2.5, "coffee": 3.0, "cake": 4.0}
```

## step: init

A class starts with the word `class` and a name, which by convention begins with a capital letter. Inside it you define functions. The one called `__init__`, with two underscores on each side, runs every time a new object is made. Its job is to give the object its starting data.

```python
class Dog:
    def __init__(self, name):
        self.name = name
        self.tricks = 0

rex = Dog("Rex")
print(rex.name, rex.tricks)    # Rex 0
```

`Dog("Rex")` makes a new object and runs `__init__` on it. The first parameter, `self`, is the new object, and `"Rex"` arrives as `name`. A line such as `self.name = name` stores a value on the object. Values stored this way are called **attributes**, and you read them with a dot: `rex.name`.

Write the `__init__` of the class `Card`: it stores the `owner` it is given, and starts the attribute `points` at 0.

```python starter
class Card:
    def __init__(self, owner):
        ...

card = Card("Ana")
print(card.owner, card.points)
```

```python solution
class Card:
    def __init__(self, owner):
        self.owner = owner
        self.points = 0

card = Card("Ana")
print(card.owner, card.points)
```

```python check
_need("Card", "card")
assert isinstance(Card, type), "`Card` should be a class: keep the line `class Card:`."
assert isinstance(card, Card), "`card` should be made from the class: `card = Card(\"Ana\")`."
assert hasattr(card, "owner"), "The card has no attribute `owner` yet. In `__init__`, write `self.owner = owner`."
assert hasattr(card, "points"), "The card has no attribute `points` yet. In `__init__`, write `self.points = 0`."
assert card.owner == "Ana" and card.points == 0, "`card.owner` should be \"Ana\" and `card.points` should be 0. In `__init__`: `self.owner = owner` and `self.points = 0`."
_other = Card("Ben")
assert _other.owner == "Ben" and _other.points == 0, "`Card(\"Ben\")` should belong to Ben. Store the parameter, `self.owner = owner`, not a fixed name."
```

- hint: Two lines, both starting with `self.` and a name. One stores the parameter `owner`, the other the number 0.
- hint: `self.owner = owner` and `self.points = 0`

> success: `Ana 0`. Nobody called `__init__` by name: Python ran it when you wrote `Card("Ana")`.

## step: method

A function defined inside a class is a **method**. You call it on an object with a dot, as in `words.append("tea")`, and Python passes that object in as `self`. Through `self`, a method reads the object's attributes and changes them:

```python
class Dog:
    def __init__(self, name):
        self.name = name
        self.tricks = 0

    def learn(self):
        self.tricks = self.tricks + 1
```

After `rex.learn()`, `rex.tricks` is 1. The brackets of the call are empty: `self` is filled in for you.

Give `Card` a method `add(self, n)` that adds `n` to the card's points. To change a class you run its whole definition again, so the starter repeats what you wrote.

```python starter
class Card:
    def __init__(self, owner):
        self.owner = owner
        self.points = 0

    def add(self, n):
        ...

ana = Card("Ana")
ana.add(5)
ana.add(3)
print(ana.owner, "has", ana.points, "points")
```

```python solution
class Card:
    def __init__(self, owner):
        self.owner = owner
        self.points = 0

    def add(self, n):
        self.points = self.points + n

ana = Card("Ana")
ana.add(5)
ana.add(3)
print(ana.owner, "has", ana.points, "points")
```

```python check
_need("Card", "ana")
assert isinstance(Card, type) and callable(getattr(Card, "add", None)), "`Card` should have a method `add`: keep the line `def add(self, n):` inside the class."
assert isinstance(ana, Card), "`ana` should be made from the new version of the class. Run the whole step, with the line `ana = Card(\"Ana\")`."
assert getattr(ana, "points", None) == 8, "After `ana.add(5)` and `ana.add(3)`, `ana.points` should be 8. In `add`, write `self.points = self.points + n`."
_c = Card("Test")
_c.add(2)
_c.add(10)
assert _c.points == 12, "`add` should add `n` to the points the card already has: `self.points = self.points + n`."
```

- hint: The card's points are `self.points`. Their new value is the old value plus `n`.
- hint: `self.points = self.points + n`

> success: 5 and then 3 make 8. The card remembers its points between the two calls. That is what an object is for: the data and the code that changes it are kept together.

## step: two-objects

Every object made from a class has its own attributes. `__init__` runs afresh for each new object, and what a method changes through `self` belongs to that one object.

Ben gets a card too. Make it, and the next line adds 2 points to it. Then compare the two cards.

```python starter
ben = ...
ben.add(2)
print(ana.owner, ana.points)
print(ben.owner, ben.points)
```

```python solution
ben = Card("Ben")
ben.add(2)
print(ana.owner, ana.points)
print(ben.owner, ben.points)
```

```python check
_need("Card", "ana", "ben")
assert isinstance(ben, Card), "`ben` should be a new card, made from the class: `ben = Card(\"Ben\")`."
assert ben is not ana, "`ben` should be a card of its own, not Ana's card under a second name: `ben = Card(\"Ben\")`."
assert ben.owner == "Ben", "Ben's card should have Ben as its owner: `Card(\"Ben\")`."
assert ben.points == 2, "`ben.points` should be 2. Make a fresh card with `ben = Card(\"Ben\")` and keep the line `ben.add(2)`."
```

- hint: Make a card the way `ana` was made, with Ben's name.
- hint: `ben = Card("Ben")`

> success: Ana still has 8 points, and Ben has 2. The class is one blueprint, and `ana` and `ben` are two separate objects built from it.

## step: basket

An attribute can hold any value, also a list or a dictionary. That lets an object look after a whole collection.

A shopping basket has to remember how many of each item are in it. That is the counting dictionary from the first lesson of this track, now kept inside an object. `__init__` creates it empty, so that every basket starts with a dictionary of its own.

Write the method `add(self, item)`: it raises the count of `item` in `self.counts` by one. `self.counts.get(item, 0)` is the count so far, with 0 for an item that is not in the basket yet.

```python starter
class Basket:
    def __init__(self):
        self.counts = {}

    def add(self, item):
        ...

basket = Basket()
basket.add("tea")
basket.add("cake")
basket.add("tea")
print(basket.counts)
```

```python solution
class Basket:
    def __init__(self):
        self.counts = {}

    def add(self, item):
        self.counts[item] = self.counts.get(item, 0) + 1

basket = Basket()
basket.add("tea")
basket.add("cake")
basket.add("tea")
print(basket.counts)
```

```python check
_need("Basket", "basket")
assert isinstance(Basket, type) and callable(getattr(Basket, "add", None)), "`Basket` should be a class with a method `add`. Keep the lines of the starter and fill in the body of `add`."
assert isinstance(basket, Basket), "`basket` should be made from the class: `basket = Basket()`."
assert getattr(basket, "counts", None) == {"tea": 2, "cake": 1}, "`basket.counts` should be `{\"tea\": 2, \"cake\": 1}`. In `add`, write `self.counts[item] = self.counts.get(item, 0) + 1`."
_a = Basket()
_b = Basket()
_a.add("pen")
_a.add("pen")
_a.add("ink")
assert _a.counts == {"pen": 2, "ink": 1}, "`add` should count any item, not only tea and cake: `self.counts[item] = self.counts.get(item, 0) + 1`."
assert _b.counts == {}, "Every basket should have a dictionary of its own. Create it in `__init__` with `self.counts = {}`."
```

- hint: The new count of `item` is its count so far plus one, stored back under the same key.
- hint: `self.counts[item] = self.counts.get(item, 0) + 1`

> success: Two teas and a cake. Code that uses the basket calls `add`, and does not need to know that there is a dictionary inside.

## step: total

A method can also compute something from the object's data and return it, without changing anything.

Add the method `total(self, prices)`: it goes through the basket's counts and adds up what everything costs, using the price list it is given. One item costs `prices[item]`, and the basket holds `count` of them.

```python starter
class Basket:
    def __init__(self):
        self.counts = {}

    def add(self, item):
        self.counts[item] = self.counts.get(item, 0) + 1

    def total(self, prices):
        total = 0
        for item, count in self.counts.items():
            ...
        return total

basket = Basket()
basket.add("tea")
basket.add("cake")
basket.add("tea")
bill = basket.total(prices)
print(bill)
```

```python solution
class Basket:
    def __init__(self):
        self.counts = {}

    def add(self, item):
        self.counts[item] = self.counts.get(item, 0) + 1

    def total(self, prices):
        total = 0
        for item, count in self.counts.items():
            total = total + prices[item] * count
        return total

basket = Basket()
basket.add("tea")
basket.add("cake")
basket.add("tea")
bill = basket.total(prices)
print(bill)
```

```python check
_need("Basket", "basket", "bill")
assert isinstance(Basket, type) and callable(getattr(Basket, "total", None)), "`Basket` should have a method `total`: keep the line `def total(self, prices):` inside the class."
assert isinstance(bill, (int, float)) and abs(bill - 9.0) < 1e-9, "`bill` should be 9.0: two teas at 2.5 and one cake at 4.0. In the loop: `total = total + prices[item] * count`."
_b = Basket()
_b.add("pen")
_b.add("pen")
_b.add("ink")
_t = _b.total({"pen": 1.5, "ink": 5.0})
assert isinstance(_t, (int, float)) and abs(_t - 8.0) < 1e-9, "`total` should use the price list it is given and the basket's own counts: `total = total + prices[item] * count`."
assert _b.counts == {"pen": 2, "ink": 1}, "`total` should not change the basket. It only reads `self.counts`."
assert Basket().total({}) == 0, "An empty basket should cost 0. Keep the lines `total = 0` and `return total`."
```

- hint: Each item adds its price times its count to `total`.
- hint: `total = total + prices[item] * count`

> success: 9.0: two teas at 2.5 and a cake at 4.0. The basket holds the counts, the price list stays outside it, and `total` brings the two together.

## recap

You wrote two classes. A **class** is a blueprint, and every **object** made from it has its own **attributes**, set up by `__init__`. **Methods** are the functions of the class. They reach the object through `self`, to change its data, as `add` does, or to compute something from it, as `total` does.

```python
card = Card("Ana")     # make an object
card.add(5)            # call a method on it
print(card.points)     # read an attribute
```

Python itself is built this way. Lists, dictionaries and strings are objects of built-in classes, and `"a b".split()` is a method call like `basket.add("tea")`. Classes can also build on other classes, which is called inheritance. You do not need it yet.

That completes Python building blocks. With dictionaries, tuples and sets, comprehensions, string methods, error handling and classes, you know enough Python for the rest of the course: the tracks on NumPy, on how language models work, and on building agents.
