---
title: Errors and debugging
summary: Read a traceback, catch the errors you expect, and write functions that refuse bad input with a clear message.
minutes: 10
level: Beginner
concepts: traceback, try and except, raise, assert
---

Every program meets things it did not expect: a word where a number should be, a key that is missing, a list that is empty. Python reacts by raising an **error**, also called an exception. Unless the program deals with it, the error stops the program, and Python prints a report called a **traceback**.

An error is information. It tells you what went wrong and where. In this lesson you learn to read that report, to catch the errors you can foresee, and to raise errors of your own when a function is given input it cannot use.

The example is the order form of a stationery shop, where customers type in what they want.

```python setup
prices = {"pen": 1.5, "notebook": 4.0, "ruler": 2.0}
typed = ["3", "12", "two", "", "7"]
orders = [("pen", 4), ("stapler", 1), ("notebook", 0), ("ruler", 2)]
```

## step: traceback

A first version of the shop's program adds up the quantities that customers typed. It stops with this report:

```text
Traceback (most recent call last):
  File "shop.py", line 9, in <module>
    print(total_quantity(typed))
  File "shop.py", line 6, in total_quantity
    total = total + int(text)
ValueError: invalid literal for int() with base 10: 'two'
```

Read a traceback from the bottom up.

- The **last line** names the kind of error, here a `ValueError`, and then says what happened: `int()` was given `'two'`, which it cannot turn into a number.
- The lines above it say where. They come in pairs: a file with a line number, and the code on that line. The last pair is the place where the error happened. The pairs before it show how the program got there: line 9, at the top level of the file, called `total_quantity`, and inside that function line 6 failed.

Answer three questions about this traceback by filling in the variables.

```python starter
error_kind = ...    # the name of the error, in quotes
error_line = ...    # the number of the line where the error happened
bad_text = ...      # the text that could not be turned into a number
print(f"{error_kind} on line {error_line}, caused by '{bad_text}'")
```

```python solution
error_kind = "ValueError"
error_line = 6
bad_text = "two"
print(f"{error_kind} on line {error_line}, caused by '{bad_text}'")
```

```python check
_need("error_kind", "error_line", "bad_text")
assert error_kind in ("ValueError", ValueError), "`error_kind` should be the first word of the last line of the traceback, in quotes: `\"ValueError\"`."
assert error_line != 9, "Line 9 is where `total_quantity` was called. The error happened inside it: look at the last `File` line of the traceback."
assert error_line == 6, "`error_line` should be the number 6, without quotes: the line number in the last `File` line of the traceback."
assert isinstance(bad_text, str) and bad_text.strip("'\" ") == "two", "`bad_text` should be `\"two\"`: the text at the very end of the traceback."
```

- hint: All three answers are in the last three lines of the traceback.
- hint: `error_kind = "ValueError"`, `error_line = 6` and `bad_text = "two"`

> success: Kind, place and cause: with those three you can usually find the bug. Newer versions of Python also underline the exact part of the line that failed.

## step: try-except

Some errors can be foreseen. A customer who types "two" is not a bug in the program, and the program should not stop because of it.

`try` and `except` handle such an error. Python runs the lines under `try`. If one of them raises the error named after `except`, Python jumps to the lines under `except` and carries on from there:

```python
try:
    age = int("forty")
except ValueError:
    age = 0
print(age)    # 0
```

Always name the error you expect. An `except:` without a name also swallows errors you did not foresee, such as a misspelled variable name, and hides your bugs from you.

Write the body of `quantity(text)`: it returns `int(text)`, or 0 when the text is not a whole number. The loop below it adds up everything in `typed`.

```python starter
def quantity(text):
    ...

total = 0
for text in typed:
    total = total + quantity(text)
print(total)
```

```python solution
def quantity(text):
    try:
        return int(text)
    except ValueError:
        return 0

total = 0
for text in typed:
    total = total + quantity(text)
print(total)
```

```python check
_need("quantity", "total")
assert callable(quantity), "`quantity` should be a function: keep the line `def quantity(text):`."
def _run(f, *args):
    try:
        return "returned", f(*args)
    except Exception as err:
        return "raised", err
assert _run(quantity, "12") == ("returned", 12), "`quantity(\"12\")` should be the number 12. Under `try:` write `return int(text)`."
assert _run(quantity, "two")[0] == "returned", "`quantity(\"two\")` still stops with an error. Catch it with `except ValueError:` and, under that line, `return 0`."
assert _run(quantity, "two") == ("returned", 0), "`quantity(\"two\")` should be 0. Under `except ValueError:` write `return 0`."
assert _run(quantity, "") == ("returned", 0) and _run(quantity, "3.5") == ("returned", 0), "`quantity` should return 0 for every text that is not a whole number, such as an empty string or \"3.5\"."
assert _run(quantity, ["3"])[0] == "raised", "`quantity` hides every kind of error, even those you did not expect. Name the one you do expect: `except ValueError:`."
assert total == 22, "`total` should be 22: 3 + 12 + 7, with 0 for the two entries that are not numbers. Keep the loop of the starter."
```

- hint: Four lines: `try:`, a `return` that may fail, `except ValueError:`, and a `return` for that case.
- hint: `try:` / `return int(text)` / `except ValueError:` / `return 0`, with each `return` indented under the line before it.

> success: 22. The two entries that are not numbers count as 0, and the program keeps going. Whether 0 is the right answer to bad input is a decision. Often it is better to say that something is wrong, which is the next step.

## step: raise

Catching is one half. The other half is raising an error yourself, when your function is given something it cannot work with. Returning a made-up answer hides the problem. Stopping with a clear message shows it.

`raise` stops the function at once with the error you name. The message for the reader goes in the brackets:

```python
raise ValueError("the age cannot be negative")
```

`ValueError` is the usual choice when a value has the right type but is not acceptable.

Finish `check_quantity(n)`: it raises a `ValueError` with a message when `n` is less than 1, and returns `n` otherwise. The lines below it try both cases. `except ValueError as err` catches the error and gives it the name `err`, and printing `err` shows its message.

```python starter
def check_quantity(n):
    if n < 1:
        ...
    return n

print(check_quantity(3))
try:
    check_quantity(0)
except ValueError as err:
    print("refused:", err)
```

```python solution
def check_quantity(n):
    if n < 1:
        raise ValueError("the quantity must be at least 1")
    return n

print(check_quantity(3))
try:
    check_quantity(0)
except ValueError as err:
    print("refused:", err)
```

```python check
_need("check_quantity")
assert callable(check_quantity), "`check_quantity` should be a function: keep the line `def check_quantity(n):`."
def _run(f, *args):
    try:
        return "returned", f(*args)
    except Exception as err:
        return "raised", err
assert _run(check_quantity, 3) == ("returned", 3) and _run(check_quantity, 1) == ("returned", 1), "`check_quantity` should return `n` when it is 1 or more. Keep the last line, `return n`."
_how, _what = _run(check_quantity, 0)
assert _how == "raised", "`check_quantity(0)` should stop with an error. Under the `if`, write `raise ValueError(\"the quantity must be at least 1\")`."
assert isinstance(_what, ValueError), "Raise a `ValueError`, not another kind of error: `raise ValueError(\"the quantity must be at least 1\")`."
assert str(_what).strip(), "Give the error a message that says what is wrong: `raise ValueError(\"the quantity must be at least 1\")`."
assert _run(check_quantity, -5)[0] == "raised", "`check_quantity` should refuse every number below 1, not only 0. Keep the line `if n < 1:`."
```

- hint: One line under the `if`: the word `raise`, then `ValueError` with a message in brackets.
- hint: `raise ValueError("the quantity must be at least 1")`

> success: The function refuses to go on, and says why. Whoever calls it can catch the error, as the last four lines do, or let the program stop with a traceback that ends in your message.

## step: assert

`assert` is a check in one line: a condition, a comma and a message. If the condition is true, nothing happens. If it is false, the program stops with an `AssertionError` that carries the message:

```python
assert len(names) > 0, "there should be at least one name"
```

Use `raise` for bad input that can really arrive from outside, such as what a customer types. Use `assert` for things that must be true if the program is correct, so that a mistake in the code shows up at once and not three steps later as a wrong number. The checks behind the steps of this course are written with `assert`. Their messages are what you read when a step is not done yet.

`order_total` multiplies quantities by prices, pair by pair. `zip` stops at the end of the shorter list without a word, so when the two lists differ in length, the total is wrong and nothing shows it. Add an `assert` that says the two lists are equally long.

```python starter
def order_total(quantities, unit_prices):
    assert ..., "there should be one price for every quantity"
    total = 0
    for n, price in zip(quantities, unit_prices):
        total = total + n * price
    return total

print(order_total([2, 1], [1.5, 4.0]))
try:
    order_total([2, 1, 5], [1.5, 4.0])
except AssertionError as err:
    print("stopped:", err)
```

```python solution
def order_total(quantities, unit_prices):
    assert len(quantities) == len(unit_prices), "there should be one price for every quantity"
    total = 0
    for n, price in zip(quantities, unit_prices):
        total = total + n * price
    return total

print(order_total([2, 1], [1.5, 4.0]))
try:
    order_total([2, 1, 5], [1.5, 4.0])
except AssertionError as err:
    print("stopped:", err)
```

```python check
_need("order_total")
assert callable(order_total), "`order_total` should be a function: keep the line `def order_total(quantities, unit_prices):`."
def _run(f, *args):
    try:
        return "returned", f(*args)
    except Exception as err:
        return "raised", err
assert _run(order_total, [2, 1], [1.5, 4.0]) == ("returned", 7.0), "`order_total([2, 1], [1.5, 4.0])` should be 7.0. The condition has to be true when both lists are equally long: `len(quantities) == len(unit_prices)`."
_how, _what = _run(order_total, [2, 1, 5], [1.5, 4.0])
assert _how == "raised", "With three quantities and two prices, `order_total` should stop. The condition is `len(quantities) == len(unit_prices)`."
assert isinstance(_what, AssertionError), "Stop with an `assert`, in the first line of the function: `assert len(quantities) == len(unit_prices), \"there should be one price for every quantity\"`."
assert _run(order_total, [3], [2.0]) == ("returned", 6.0) and _run(order_total, [], [])[0] == "returned", "`order_total` should work for lists of any length, as long as both are equally long. Compare `len(quantities)` with `len(unit_prices)`."
```

- hint: The condition compares two lengths with `==`.
- hint: `assert len(quantities) == len(unit_prices), "there should be one price for every quantity"`

> success: 7.0 for a correct call, and a clear stop for a wrong one. One caution: Python can be started in a mode that skips every `assert`, so never use one to check what users type. That is the job of `raise`.

## step: validate

A function that **validates** its input checks everything that could be wrong before it does any work, and raises an error that says what to fix.

`order_cost(item, n)` returns what an order costs. The quantity is checked by your `check_quantity`. The item is not checked yet. Ask for a stapler, which the shop does not sell, and the function stops with `KeyError: 'stapler'`, which tells a customer nothing.

Add the missing check as the first lines of the function: when `item` is not in `prices`, raise a `ValueError` whose message names the item. An f-string builds such a message: `f"we do not sell {item}"`.

The loop below goes through `orders`. It prints the cost of every good order and collects the messages of the refused ones. `str(err)` is the message of an error, as a string.

```python starter
def order_cost(item, n):
    ...
    check_quantity(n)
    return prices[item] * n

refused = []
for item, n in orders:
    try:
        print(item, order_cost(item, n))
    except ValueError as err:
        refused.append(str(err))
print(refused)
```

```python solution
def order_cost(item, n):
    if item not in prices:
        raise ValueError(f"we do not sell {item}")
    check_quantity(n)
    return prices[item] * n

refused = []
for item, n in orders:
    try:
        print(item, order_cost(item, n))
    except ValueError as err:
        refused.append(str(err))
print(refused)
```

```python check
_need("check_quantity", "order_cost", "refused")
assert callable(order_cost), "`order_cost` should be a function: keep the line `def order_cost(item, n):`."
def _run(f, *args):
    try:
        return "returned", f(*args)
    except Exception as err:
        return "raised", err
assert _run(order_cost, "pen", 4) == ("returned", 6.0), "`order_cost(\"pen\", 4)` should be 6.0. Raise the error only when the item is missing: `if item not in prices:`."
_how, _what = _run(order_cost, "stapler", 1)
assert _how == "raised", "`order_cost(\"stapler\", 1)` should stop with an error, because the shop sells no stapler. Start the function with `if item not in prices:`."
assert isinstance(_what, ValueError), "`order_cost(\"stapler\", 1)` should raise a `ValueError`, not a `KeyError`. Check first: `if item not in prices:` and then `raise ValueError(f\"we do not sell {item}\")`."
assert "stapler" in str(_what), "The message should name the item that is not sold. Use an f-string: `raise ValueError(f\"we do not sell {item}\")`."
_how, _what = _run(order_cost, "glue", 2)
assert _how == "raised" and "glue" in str(_what), "`order_cost` should refuse every item that is not in `prices`, and name it: `raise ValueError(f\"we do not sell {item}\")`."
_how, _what = _run(order_cost, "ruler", 0)
assert _how == "raised" and isinstance(_what, ValueError), "A quantity of 0 should still be refused. Keep the line `check_quantity(n)`."
assert isinstance(refused, list) and len(refused) == 2, "`refused` should hold two messages: one for the stapler and one for the quantity 0. Keep the loop of the starter."
```

- hint: Two lines: an `if` that asks whether `item` is not in `prices`, and under it a `raise` with an f-string.
- hint: `if item not in prices:` and under it `raise ValueError(f"we do not sell {item}")`

> success: Two orders go through and two are refused, each with a message that a person can act on. The loop kept going after each refusal, because the error was caught at the place that knew what to do with it.

## recap

You can read a **traceback** from the bottom up: the kind of error, its message, and the line. And you have the tools for handling errors:

- `try` and `except ValueError` catch an error you expect, at the place that knows what to do about it.
- `raise ValueError("message")` stops a function that was given input it cannot use, and says why.
- `assert condition, "message"` guards what must be true if your own code is right.

Debugging is mostly finding out what your program really does. The first tool is the plainest one: `print` the values before the line that fails, and compare them with what you expected.

Python has many kinds of error besides `ValueError`. Two you will meet often are `KeyError`, for a dictionary key that is missing, and `TypeError`, for a value of the wrong type. The name on the last line of the traceback is the place to start.

Next: classes, a way to keep data and the functions that work on it in one place.
