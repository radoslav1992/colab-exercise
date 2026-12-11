---
title: Functions
summary: Give a piece of code a name with def, pass values in, hand a result back with return, and combine functions.
minutes: 10
level: Beginner
concepts: def, parameters, return, default values
---

You have used functions since the first lesson: `print`, `len`, `int`. Each one is a piece of code with a name. You hand it a value, it does its work, and often it hands a result back.

In this lesson you write functions of your own. A function lets you write a piece of code once and use it as often as you like, and it gives that piece a name that says what it does. The example is a pizza order: the cost of the pizzas, the delivery, and sharing the bill.

```python setup
order = [9, 11, 9, 4]
```

## step: def

A function is defined with the word `def`:

```python
def double(number):
    return number * 2

print(double(4))
print(double(10))
```

The first line gives the function its name, `double`, and, in the brackets, a **parameter**: `number`, a name for the value the function will be given. The line ends with a colon, and the indented block under it is the body of the function. `return` ends the function and hands a result back.

Defining a function does not run it. It runs when you **call** it. `double(4)` runs the body with `number` set to 4, and the call stands for the result, 8. The second call gives `20`.

The delivery of an order costs 3. Complete `add_delivery`: it takes an amount and returns that amount with the delivery added.

```python starter
def add_delivery(amount):
    return ...

print(add_delivery(18))
```

```python solution
def add_delivery(amount):
    return amount + 3

print(add_delivery(18))
```

```python check
_need("add_delivery")
assert callable(add_delivery), "`add_delivery` should be a function. Keep the first line: `def add_delivery(amount):`."
_out = add_delivery(18)
assert _out is not None, "`add_delivery` hands nothing back. Its body should be `return amount + 3`."
assert isinstance(_out, (int, float)) and not isinstance(_out, bool), "`add_delivery(18)` should give a number back: `return amount + 3`."
assert _out == 21, "`add_delivery(18)` should be 21: the amount plus 3 for the delivery. Write `return amount + 3`."
assert add_delivery(10) == 13 and add_delivery(0) == 3, "`add_delivery` should work for any amount, not only for 18. Use the parameter: `return amount + 3`."
```

- hint: Inside the function, the amount is in the parameter `amount`. Add 3 to it.
- hint: `return amount + 3`

> success: 21. Inside the function `amount` was 18, because that is the value the call handed in. The name `amount` exists only inside the function.

## step: parameters

A function can take several parameters, with commas between them. When you call it, the values are matched to the parameters by their order: the first value goes to the first parameter.

```python
def area(width, height):
    return width * height

print(area(3, 5))
```

This shows `15`: `width` is 3 and `height` is 5. The values that a call hands in are called **arguments**.

Write `split`: it takes an amount and a number of people, and returns what each person pays.

```python starter
def split(amount, people):
    return ...

print(split(24, 4))
```

```python solution
def split(amount, people):
    return amount / people

print(split(24, 4))
```

```python check
_need("split")
assert callable(split), "`split` should be a function. Keep the first line: `def split(amount, people):`."
_out = split(24, 4)
assert isinstance(_out, (int, float)) and not isinstance(_out, bool), "`split(24, 4)` should give a number back: `return amount / people`."
assert abs(_out - 4 / 24) > 1e-9, "`split(24, 4)` divided 4 by 24. Divide the amount by the people: `return amount / people`."
assert abs(_out - 6) < 1e-9, "`split(24, 4)` should be 6.0: 24 shared among 4 people. Write `return amount / people`."
assert abs(split(21, 2) - 10.5) < 1e-9, "`split` should work for any amount and any number of people: `split(21, 2)` is 10.5. Use `/` and both parameters: `return amount / people`."
```

- hint: Sharing is dividing: the amount, divided by the number of people.
- hint: `return amount / people`

> success: `6.0`. The order of the arguments matters: `split(4, 24)` would share 4 among 24 people.

## step: return

`print` and `return` are easy to mix up, because both seem to give a value to someone. They give it to different readers. `print` shows a value on the screen, for you. `return` hands a value back to the program, to the line that called the function, where it can be stored under a name or used in a calculation.

```python
def show_double(number):
    print(number * 2)

def double(number):
    return number * 2

a = show_double(4)
b = double(4)
print(a, b)
```

This shows `8` and then `None 8`. `show_double` printed 8 but handed nothing back, and `None` is Python's word for "nothing". `double` showed nothing, but `b` is 8.

Write `receipt_line`: it takes the name of an item and an amount, and **returns** a text such as `pizza: 18`. The lines under the function store what it hands back, and then print it.

```python starter
def receipt_line(item, amount):
    ...

line = receipt_line("pizza", 18)
print(line)
```

```python solution
def receipt_line(item, amount):
    return f"{item}: {amount}"

line = receipt_line("pizza", 18)
print(line)
```

```python check
_need("receipt_line")
assert callable(receipt_line), "`receipt_line` should be a function. Keep the first line: `def receipt_line(item, amount):`."
_out = receipt_line("pizza", 18)
assert _out is not None, "`receipt_line` hands nothing back yet. If it prints the text, use `return` in place of `print`: `return f\"{item}: {amount}\"`."
assert isinstance(_out, str), "`receipt_line` should return a text. An f-string builds it: `return f\"{item}: {amount}\"`."
assert _out == "pizza: 18", "`receipt_line(\"pizza\", 18)` should be exactly `pizza: 18`: the item, a colon, one space, the amount. Write `return f\"{item}: {amount}\"`."
assert receipt_line("delivery", 3) == "delivery: 3", "`receipt_line` should use its parameters, so that it works for any item: `return f\"{item}: {amount}\"`."
```

- hint: Build the text with an f-string that has `{item}` and `{amount}` in it, and hand it back with `return`.
- hint: `return f"{item}: {amount}"`

> success: `pizza: 18`. Because the function returns its text, the line that calls it decides what happens next: print the text, store it, or join it to other lines.

## step: default

A parameter can have a **default value**: the value it takes when a call leaves it out. You write it in the `def` line, after an `=`:

```python
def greet(name, greeting="Hello"):
    return f"{greeting}, {name}"

print(greet("Maya"))
print(greet("Maya", "Good evening"))
```

This shows `Hello, Maya` and `Good evening, Maya`. Parameters with a default come after the ones without.

Most pizzas cost 9. Complete `pizza_cost`: it takes a number of pizzas and the price of one, and returns what they cost together. The price is 9 unless the call says something else.

```python starter
def pizza_cost(count, price=...):
    return ...

print(pizza_cost(2))
print(pizza_cost(2, 11))
```

```python solution
def pizza_cost(count, price=9):
    return count * price

print(pizza_cost(2))
print(pizza_cost(2, 11))
```

```python check
_need("pizza_cost")
assert callable(pizza_cost), "`pizza_cost` should be a function. Keep the first line and put 9 in its gap: `def pizza_cost(count, price=9):`."
try:
    _two = pizza_cost(2)
except TypeError:
    _two = "failed"
assert _two != "failed", "`pizza_cost(2)` does not work yet. Give `price` the default 9 in the first line, `def pizza_cost(count, price=9):`, and write `return count * price` under it."
assert _two is not None, "`pizza_cost` hands nothing back. Its body should be `return count * price`."
assert _two == 18, "`pizza_cost(2)` should be 18: two pizzas at the default price of 9. The first line is `def pizza_cost(count, price=9):`, and the body is `return count * price`."
assert pizza_cost(2, 11) == 22, "`pizza_cost(2, 11)` should be 22: a price in the call replaces the default. Return `count * price`, not `count * 9`."
assert pizza_cost(3) == 27, "`pizza_cost` should work for any number of pizzas: `return count * price`."
```

- hint: The default goes in the first line: `price=9`. The body multiplies the two parameters.
- hint: `def pizza_cost(count, price=9):` and, under it, `return count * price`

> success: `18` and `22`. The short call covers the usual case, and the long one is there for the pizza that costs more.

## step: compose

A function can call other functions. That is how programs grow: small pieces that each do one thing, and larger pieces built from them.

```python
def double(number):
    return number * 2

def quadruple(number):
    return double(double(number))

print(quadruple(5))
```

This shows `20`. The inner call, `double(5)`, gives 10, and that result goes straight into the outer call.

Write `order_total`: it takes a number of pizzas and returns their cost with the delivery added. Do not calculate anything in it yourself. Call the two functions you have: `pizza_cost` and `add_delivery`.

```python starter
def order_total(count):
    ...

print(order_total(2))
```

```python solution
def order_total(count):
    return add_delivery(pizza_cost(count))

print(order_total(2))
```

```python check
_need("order_total", "pizza_cost", "add_delivery")
assert callable(order_total), "`order_total` should be a function. Keep the first line: `def order_total(count):`."
_out = order_total(2)
assert _out is not None, "`order_total` hands nothing back yet. Its body should be `return add_delivery(pizza_cost(count))`."
assert _out != 18, "`order_total(2)` is the cost of the pizzas alone. Pass that cost on to `add_delivery`: `return add_delivery(pizza_cost(count))`."
assert _out == 21, "`order_total(2)` should be 21: 18 for two pizzas, plus 3 for the delivery. Write `return add_delivery(pizza_cost(count))`."
assert order_total(1) == 12 and order_total(5) == 48, "`order_total` should work for any number of pizzas. Pass `count` on: `pizza_cost(count)`."
_real_cost, _real_delivery = pizza_cost, add_delivery
try:
    pizza_cost = lambda count, price=9: 100
    _calls_cost = order_total(2) == 103
    pizza_cost = _real_cost
    add_delivery = lambda amount: amount + 1000
    _calls_delivery = order_total(2) == 1018
finally:
    pizza_cost, add_delivery = _real_cost, _real_delivery
assert _calls_cost, "`order_total` works out the cost of the pizzas itself. Let your function do that: `pizza_cost(count)`."
assert _calls_delivery, "`order_total` adds the 3 for the delivery itself. Let your function do that: `return add_delivery(pizza_cost(count))`."
```

- hint: `pizza_cost(count)` is the cost of the pizzas. Hand that result to `add_delivery`.
- hint: `return add_delivery(pizza_cost(count))`

> success: 21. If the delivery gets more expensive one day, you change `add_delivery`, and `order_total` is right again without being touched.

## step: loop-inside

Everything you know can go inside a function: variables, `if`, loops. The body is indented once, and a loop inside it indents its own block once more. `return` comes after the loop, at the same level as the `for`, so that it runs when the loop has finished.

```python
def count_long(words):
    count = 0
    for word in words:
        if len(word) > 4:
            count = count + 1
    return count

print(count_long(["tea", "coffee", "water"]))
```

This shows `2`.

An order with different items is a list of prices, such as `order`: two pizzas at 9, one at 11, and a drink for 4. Write `basket_total`: it takes a list of prices and returns their sum. It is the adding-up loop from the last lesson, inside a function.

```python starter
def basket_total(prices):
    total = 0
    for price in prices:
        ...
    return total

print(basket_total(order))
print(add_delivery(basket_total(order)))
```

```python solution
def basket_total(prices):
    total = 0
    for price in prices:
        total = total + price
    return total

print(basket_total(order))
print(add_delivery(basket_total(order)))
```

```python check
_need("basket_total")
assert callable(basket_total), "`basket_total` should be a function. Keep the first line: `def basket_total(prices):`."
_out = basket_total(order)
assert order == [9, 11, 9, 4], "`basket_total` should not change the list it is given. Only add each price to `total`."
assert _out is not None, "`basket_total` hands nothing back. Keep `return total` as its last line, at the same level as `for`."
assert _out != 0, "`basket_total(order)` is 0, because `total` never changes. Inside the loop: `total = total + price`."
assert _out != 9, "`basket_total` stopped after the first price. Keep `return total` at the same level as `for`, not inside the loop."
assert _out != 4, "`basket_total(order)` is only the last price. Add to the old total, do not replace it: `total = total + price`."
assert _out == 33, "`basket_total(order)` should be 33. Inside the loop, add each price to the total: `total = total + price`."
assert basket_total([5, 5]) == 10 and basket_total([7]) == 7, "`basket_total` should work for any list of prices. Loop over the parameter `prices`, not over `order`."
assert basket_total([]) == 0, "For an empty list, `basket_total` should return 0. Keep `total = 0` as the first line of the body."
```

- hint: In every round, the new total is the old total plus `price`.
- hint: `total = total + price`

> success: 33 for the items, and 36 with the delivery. Python has this function built in under the name `sum`: `sum(order)` is 33 too. Now you know what it does inside.

## recap

You can write functions now:

- `def name(parameters):` starts a function, and the indented block under it is its body. The body runs each time the function is called.
- **Arguments** are matched to parameters by their order. A parameter with a **default value**, as in `price=9`, may be left out of the call.
- `return` hands a result back to the line that called the function. `print` only shows a value on the screen. A function without `return` hands back `None`.
- Functions can call other functions, and they can hold loops and `if`s.

With variables, strings, conditions, lists, loops and functions you have the core of the language, and you can read and write real programs with it.

Next comes the track **Python building blocks**: dictionaries, comprehensions, errors and classes.
