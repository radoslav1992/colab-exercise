---
title: Random numbers you can repeat
summary: Draw random numbers, pick from a list with given probabilities and shuffle, with a seed that makes every run give the same result.
minutes: 9
level: Beginner
concepts: random generator, seed, choice, permutation
---

Programs that learn need chance. A model starts out filled with random numbers, its training data is shuffled, and a language model draws its next word at random from the likely ones. NumPy makes random numbers with a **generator**, and this lesson goes through the calls you will use most.

A computer cannot roll dice. A generator computes its numbers from a starting number, the **seed**, by a fixed recipe. The numbers look random, but the same seed always gives the same numbers. That sounds like a flaw, and it is a great help: a result can be repeated, a mistake can be found, and this page can check your answers.

For that reason, every step of this lesson builds a fresh generator from a seed that the step names, and tells you exactly which call to make. Make that one call and no other after the generator is built, and your numbers are the ones the check expects.

The example is a made-up week at a small café.

```python setup
import numpy as np

days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
staff = ["Ana", "Ben", "Chloe", "Dev", "Emma"]
```

## step: generator

`np.random.default_rng(seed)` builds a generator. By habit it is called `rng`, short for "random number generator". Its plainest method is `rng.random()`. It gives a number between 0 and 1, and every value in between is equally likely.

```python
rng = np.random.default_rng(42)
print(rng.random())    # 0.7739560485559633
print(rng.random())    # 0.4388784397520523
```

Every call gives the next number of the series that belongs to the seed.

Build `rng` with the seed 0, and store its first number in `x`.

```python starter
rng = ...
x = ...
print(x)
```

```python solution
rng = np.random.default_rng(0)
x = rng.random()
print(x)
```

```python check
_need("rng", "x")
assert isinstance(rng, np.random.Generator), "`rng` should be a generator: `rng = np.random.default_rng(0)`."
assert isinstance(x, float), "`x` should be one number from the generator. Call `rng.random()` with nothing in the brackets."
assert abs(x - np.random.default_rng(0).random()) < 1e-12, "`x` should be the first number of the generator with the seed 0. Build `rng` with `np.random.default_rng(0)` and call `rng.random()` once."
```

- hint: The seed goes in the brackets of `np.random.default_rng`.
- hint: `rng = np.random.default_rng(0)` and then `x = rng.random()`

> success: 0.6369616873214543, and the same again every time you run the step, because the step builds the generator from the seed 0 each time.

## step: seed

`rng.random(3)` gives three numbers at once, as an array.

Now watch what the seed does. The starter builds a generator with the seed 7 and draws three numbers from it. Then it builds a second generator with the same seed. Draw three numbers from that one too, with the same call.

```python starter
rng = np.random.default_rng(7)
first = rng.random(3)

rng = np.random.default_rng(7)
again = ...

print(first)
print(again)
```

```python solution
rng = np.random.default_rng(7)
first = rng.random(3)

rng = np.random.default_rng(7)
again = rng.random(3)

print(first)
print(again)
```

```python check
_need("first", "again")
assert isinstance(again, np.ndarray), "`again` should be an array of three numbers: `rng.random(3)`."
assert again.shape == (3,), "`again` should have three numbers. The number in the brackets says how many: `rng.random(3)`."
assert np.allclose(again, np.random.default_rng(7).random(3)), "`again` should be the first three numbers of a generator with the seed 7. Make one call after the second `default_rng(7)` line: `rng.random(3)`."
```

- hint: Make the same call as two lines above.
- hint: `again = rng.random(3)`

> success: The two rows are the same, digit for digit. Change the first 7 to an 8 and run the step again: the first row has nothing in common with the second any more.

## step: integers

`rng.integers(low, high)` gives a whole number from `low` up to `high`, and `high` itself is left out, as with `range`. With `size=` you get several at once.

```python
rng = np.random.default_rng(5)
print(rng.integers(1, 7))            # 5            one roll of a die
print(rng.integers(1, 7, size=5))    # [5 1 5 3 4]  five rolls
```

The café has between 20 and 50 customers a day. Make up a week. Draw `customers`: seven whole numbers from 20 to 50, where 50 itself is possible. The call is `rng.integers(20, 51, size=7)`.

```python starter
rng = np.random.default_rng(1)
customers = ...
print(customers)
```

```python solution
rng = np.random.default_rng(1)
customers = rng.integers(20, 51, size=7)
print(customers)
```

```python check
_need("customers")
assert isinstance(customers, np.ndarray), "`customers` should be an array of seven numbers: `rng.integers(20, 51, size=7)`."
assert customers.shape == (7,), "`customers` should have seven numbers, one for each day. Say so with `size=7`."
assert np.issubdtype(customers.dtype, np.integer), "`customers` should be whole numbers. Use `rng.integers`, not `rng.random`."
assert not np.array_equal(customers, np.random.default_rng(1).integers(20, 50, size=7)), "With `rng.integers(20, 50, size=7)` a day can never have 50 customers. The upper end is left out, so write 51."
assert np.array_equal(customers, np.random.default_rng(1).integers(20, 51, size=7)), "`customers` should be the numbers that the seed 1 gives. Keep the first line and make exactly one call after it: `rng.integers(20, 51, size=7)`."
```

- hint: The lower end is included and the upper end is not. For "up to 50", the upper end is 51.
- hint: `customers = rng.integers(20, 51, size=7)`

> success: A quiet Friday with 21 customers and a busy Thursday with 49. Every number from 20 to 50 had the same chance.

## step: normal

Many things in the world gather around a usual value: most days are close to the usual temperature, and a few are far from it. `rng.normal(center, spread, size=n)` draws numbers like that. About two thirds of them are less than one `spread` away from the `center`, and almost all are less than three spreads away. The proper name of the spread is the standard deviation.

```python
rng = np.random.default_rng(5)
print(np.round(rng.normal(100, 10, size=4), 1))    # [ 92.   86.8  97.5 104.2]
```

Numbers like these are called normally distributed. A chart of how often each value comes up is the well-known bell curve. A new neural network is filled with small numbers drawn in this way.

Draw `temps`: the afternoon temperature on each of the seven days, around 20 degrees, with a spread of 3. The call is `rng.normal(20, 3, size=7)`.

```python starter
rng = np.random.default_rng(2)
temps = ...
print(np.round(temps, 1))
```

```python solution
rng = np.random.default_rng(2)
temps = rng.normal(20, 3, size=7)
print(np.round(temps, 1))
```

```python check
_need("temps")
assert isinstance(temps, np.ndarray), "`temps` should be an array of seven numbers: `rng.normal(20, 3, size=7)`."
assert temps.shape == (7,), "`temps` should have seven numbers, one for each day. Say so with `size=7`."
assert np.issubdtype(temps.dtype, np.floating), "`temps` should be numbers with a decimal point, drawn by `rng.normal(20, 3, size=7)`."
assert not np.allclose(temps, np.random.default_rng(2).normal(3, 20, size=7)), "The center comes first and the spread second: `rng.normal(20, 3, size=7)`, not `rng.normal(3, 20, size=7)`."
assert np.allclose(temps, np.random.default_rng(2).normal(20, 3, size=7)), "`temps` should be the numbers that the seed 2 gives. Keep the first line and make exactly one call after it: `rng.normal(20, 3, size=7)`."
```

- hint: The center comes first, then the spread, then `size=`.
- hint: `temps = rng.normal(20, 3, size=7)`

> success: Four of the seven days are less than 3 degrees away from 20. Thursday is far off, at 12.7: a normal draw gives a value like that now and then.

## step: choice

`rng.choice(options)` picks one entry of a list, each with the same chance. With `p=` you give every entry its own probability. The probabilities must add up to 1.

```python
rng = np.random.default_rng(5)
print(rng.choice(["heads", "tails"], size=6))
# ['tails' 'tails' 'heads' 'tails' 'heads' 'tails']
print(rng.choice(["heads", "tails"], size=6, p=[0.9, 0.1]))
# ['heads' 'heads' 'heads' 'heads' 'heads' 'heads']
```

At the café, a day is sunny with probability 0.6, cloudy with probability 0.3 and rainy with probability 0.1. Both lists are in the starter. Draw `weather` for the seven days. The call is `rng.choice(kinds, size=7, p=chances)`.

```python starter
kinds = ["sun", "cloud", "rain"]
chances = [0.6, 0.3, 0.1]

rng = np.random.default_rng(8)
weather = ...
for day, kind in zip(days, weather):
    print(day, kind)
```

```python solution
kinds = ["sun", "cloud", "rain"]
chances = [0.6, 0.3, 0.1]

rng = np.random.default_rng(8)
weather = rng.choice(kinds, size=7, p=chances)
for day, kind in zip(days, weather):
    print(day, kind)
```

```python check
_need("kinds", "chances", "weather")
_kinds = ["sun", "cloud", "rain"]
assert isinstance(weather, np.ndarray), "`weather` should be an array of seven words: `rng.choice(kinds, size=7, p=chances)`."
assert weather.shape == (7,), "`weather` should have seven entries, one for each day. Say so with `size=7`."
assert set(weather.tolist()) <= set(_kinds), "`weather` should be made of the words in `kinds`. Give the list as the first argument: `rng.choice(kinds, size=7, p=chances)`."
assert weather.tolist() != np.random.default_rng(8).choice(_kinds, size=7).tolist(), "Without `p=`, all three kinds of weather are equally likely. Pass the probabilities: `rng.choice(kinds, size=7, p=chances)`."
assert weather.tolist() == np.random.default_rng(8).choice(_kinds, size=7, p=[0.6, 0.3, 0.1]).tolist(), "`weather` should be the draw that the seed 8 gives. Keep the lines above and make exactly one call: `rng.choice(kinds, size=7, p=chances)`."
```

- hint: Three arguments: the list to pick from, `size=7`, and `p=` with the list of probabilities.
- hint: `weather = rng.choice(kinds, size=7, p=chances)`

> success: Four sunny days, two cloudy ones and one with rain: close to 60, 30 and 10 percent. A language model picks its next word in the same way: it has a probability for every word it knows, and draws one.

## step: permutation

`rng.permutation(n)` gives the numbers 0 to `n - 1` in a random order. Given a list or an array, it gives a shuffled copy, and the original stays as it is.

```python
rng = np.random.default_rng(5)
print(rng.permutation(5))                  # [4 3 1 2 0]
print(rng.permutation(["a", "b", "c"]))    # ['c' 'b' 'a']
```

The five people in `staff` all want the same Saturday off, so they draw lots for the order in which they may choose. Make `order`, a shuffled copy of `staff`. The call is `rng.permutation(staff)`.

```python starter
rng = np.random.default_rng(4)
order = ...
print(order)
print(staff)
```

```python solution
rng = np.random.default_rng(4)
order = rng.permutation(staff)
print(order)
print(staff)
```

```python check
_need("order")
assert isinstance(order, np.ndarray), "`order` should be an array with the five names: `rng.permutation(staff)`."
assert order.shape == (5,), "`order` should have five entries, one for each person in `staff`: `rng.permutation(staff)`."
assert sorted(order.tolist()) == sorted(staff), "`order` should have every name of `staff` exactly once. Give the list itself to the call: `rng.permutation(staff)`."
assert order.tolist() == np.random.default_rng(4).permutation(staff).tolist(), "`order` should be the shuffle that the seed 4 gives. Keep the first line and make exactly one call after it: `rng.permutation(staff)`."
```

- hint: Give the list `staff` to `rng.permutation`.
- hint: `order = rng.permutation(staff)`

> success: Chloe chooses first and Dev last. Every name is there exactly once, which `rng.choice` would not promise. The examples a model learns from are shuffled like this before each round of training.

## recap

A **generator** made by `np.random.default_rng(seed)` gives random numbers that can be repeated. `rng.random` gives numbers between 0 and 1, `rng.integers` whole numbers, and `rng.normal` numbers gathered around a center. `rng.choice` picks from a list, with probabilities if you give them, and `rng.permutation` shuffles.

In this lesson every step built a new generator, so that its numbers did not depend on the steps before it. A real program builds one generator at the start, with one seed, and uses it everywhere. Without a seed, `np.random.default_rng()` starts somewhere different on every run. In older code you will also meet `np.random.seed(0)` and `np.random.rand(3)`. They do the same job with one hidden generator that the whole program shares, and `default_rng` is what NumPy recommends today.

That completes the NumPy track: arrays, indexing, sums along an axis, broadcasting, matrix multiplication and chance. The rest of the course is written with these tools. The track on machine learning uses them to fit a model to data, and the track on how a language model picks the next word ends with a call you now know: `rng.choice`, with a probability for every word.
