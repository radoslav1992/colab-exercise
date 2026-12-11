---
title: Your first lines of Python
summary: Run your first program, let Python do the arithmetic, and give values names that you can use again and change.
minutes: 7
level: Beginner
concepts: print, arithmetic, variables
---

A program is a list of instructions for a computer. **Python** is a language for writing such instructions, and it is the language of this whole course. You need no experience: this lesson starts with the very first line.

Every step works the same way. There is a box with a few lines of code. Three dots, `...`, mark a gap that is left for you. Type your code in place of the dots and press **Run**. Python then carries out the lines in the box from top to bottom, and whatever the program shows appears under the box. After that, the page looks at your result and tells you whether the step is done, or what to change. The **Hint** button helps when you are stuck.

In this lesson you show things on the screen, calculate, and give values names. The example is an evening at the cinema with friends.

```python setup
```

## step: hello

`print` is the instruction that shows something on the screen. You write what to show between the round brackets. Text goes between quotes, and a number is written as it is.

The first two lines below are finished. The third line has the gap: it gives a number the name `lucky`, and the last line shows that number. Type any whole number you like in place of the three dots, then press **Run**.

```python starter
print("Hello")
print(7)
lucky = ...
print(lucky)
```

```python solution
print("Hello")
print(7)
lucky = 13
print(lucky)
```

```python check
_need("lucky")
assert not isinstance(lucky, str), "`lucky` is a text now, because of the quotes. Write the number without quotes: `lucky = 13`."
assert isinstance(lucky, (int, float)) and not isinstance(lucky, bool), "`lucky` should be a number. Write one in place of the dots, for example `lucky = 13`."
```

- hint: Any number will do. Type it where the three dots are, with nothing around it.
- hint: `lucky = 13`

> success: Three lines appeared under the box: `Hello`, `7` and your number. Python ran the four lines from top to bottom, and each `print` showed one line.

## step: calculate

Python is a calculator too. `+` adds, `-` subtracts, `*` multiplies and `/` divides:

```python
print(2 + 3)
print(10 - 4)
print(6 * 7)
print(9 / 2)
```

This shows `5`, `6`, `42` and `4.5`. When one line has several of these signs, Python multiplies and divides first, and adds and subtracts after that, the same order as on paper.

Now the cinema. You buy 4 tickets that cost 9 each, and one bag of popcorn for 6. Write the calculation in place of the dots. Python stores the result under the name `total`, and the last line shows it.

```python starter
total = ...
print(total)
```

```python solution
total = 4 * 9 + 6
print(total)
```

```python check
_need("total")
assert not isinstance(total, str), "`total` is a text now. Write the calculation without quotes: `total = 4 * 9 + 6`."
assert isinstance(total, (int, float)) and not isinstance(total, bool), "`total` should be a number. Write the calculation in place of the dots: `total = 4 * 9 + 6`."
assert total != 60, "60 is what you get when the popcorn is added to the ticket price first. No brackets are needed here: `total = 4 * 9 + 6`."
assert total == 42, "`total` should be 42: 4 tickets at 9 each is `4 * 9`, and the popcorn adds 6."
```

- hint: Four tickets at 9 each is `4 * 9`. Then add the popcorn.
- hint: `total = 4 * 9 + 6`

> success: 42. Python worked out `4 * 9` first and added the 6 after that.

## step: names

In the last two steps a value got a name: first `lucky`, then `total`. A name with a value is called a **variable**. You make one with a single `=` sign:

```python
age = 30
print(age + 1)
```

Read `age = 30` as "store 30 under the name `age`". From then on, wherever you write `age`, Python uses 30, so this shows `31`. A name cannot have spaces in it. Use `_` to join words, as in `ticket_price`.

Names make a calculation readable. The first two lines below name the price of a ticket and the number of friends. Compute `tickets_cost` from those two names, without typing the numbers again.

```python starter
ticket = 9
friends = 4
tickets_cost = ...
print(tickets_cost)
```

```python solution
ticket = 9
friends = 4
tickets_cost = ticket * friends
print(tickets_cost)
```

```python check
_need("ticket", "friends", "tickets_cost")
assert isinstance(tickets_cost, (int, float)) and not isinstance(tickets_cost, bool), "`tickets_cost` should be a number. Multiply the two names: `tickets_cost = ticket * friends`."
assert tickets_cost == ticket * friends, "`tickets_cost` should be the price of one ticket times the number of friends: `tickets_cost = ticket * friends`."
```

- hint: Write the names where you would write the numbers: `ticket` for 9 and `friends` for 4.
- hint: `tickets_cost = ticket * friends`

> success: 36, and the line says what it means. If the price of a ticket changes, you change one number in one place.

## step: share

Names and numbers can be mixed in one calculation, and round brackets say what to work out first:

```python
print(2 + 3 * 4)
print((2 + 3) * 4)
```

The first line shows `14`, because the multiplication comes first. The second shows `20`, because whatever is in brackets comes before everything else.

The popcorn costs 6, and the friends share the whole bill equally. Compute `share`: the cost of the tickets plus the popcorn, divided by the number of friends.

```python starter
popcorn = 6
share = ...
print(share)
```

```python solution
popcorn = 6
share = (tickets_cost + popcorn) / friends
print(share)
```

```python check
_need("popcorn", "share")
assert isinstance(share, (int, float)) and not isinstance(share, bool), "`share` should be a number: `share = (tickets_cost + popcorn) / friends`."
assert abs(share - (tickets_cost + popcorn / friends)) > 1e-9, "Without brackets, only the popcorn is divided. Put the sum in brackets: `share = (tickets_cost + popcorn) / friends`."
assert abs(share - (tickets_cost + popcorn) / friends) < 1e-9, "`share` should be the tickets plus the popcorn, in brackets, divided by the friends: `share = (tickets_cost + popcorn) / friends`."
```

- hint: Add `tickets_cost` and `popcorn` inside brackets, then divide by `friends`.
- hint: `share = (tickets_cost + popcorn) / friends`

> success: 10.5 each. Dividing with `/` always gives a number with a decimal point, even when it comes out even: `8 / 2` is `4.0`.

## step: change

A variable can get a new value at any time. The old value is gone.

```python
score = 10
score = score + 5
print(score)
```

The second line is not an equation. Python first works out the right-hand side with the old value, 10 + 5, and then stores the result under the same name. This shows `15`.

A fifth friend decides to come. Add 1 to `friends`, using its own value. The first line sets `friends` to 4 again, so that the step starts from the same place every time you run it, and the lines after the gap work out the new share.

`print` can show several things in one go: separate them with commas, and it puts a space between them.

```python starter
friends = 4
print("before:", friends)
friends = ...
print("after:", friends)
new_share = (ticket * friends + popcorn) / friends
print("each pays", new_share)
```

```python solution
friends = 4
print("before:", friends)
friends = friends + 1
print("after:", friends)
new_share = (ticket * friends + popcorn) / friends
print("each pays", new_share)
```

```python check
_need("friends", "new_share")
assert friends != 4, "`friends` is still 4. Give it a new value, one more than the old one: `friends = friends + 1`."
assert friends == 5, "`friends` should be 5 now: one more than 4. Write `friends = friends + 1`."
assert isinstance(new_share, (int, float)) and abs(new_share - (ticket * 5 + popcorn) / 5) < 1e-9, "Keep the line that computes `new_share` as it was: `new_share = (ticket * friends + popcorn) / friends`."
```

- hint: The new value is the old value plus 1. The name `friends` appears on both sides of the `=`.
- hint: `friends = friends + 1`

> success: Each friend pays 10.2 now. Notice that `tickets_cost` is still 36: Python worked it out once, when that line ran, and does not go back when `friends` changes. That is why the last lines compute the share again from `ticket` and `friends`.

## recap

You wrote and ran your first lines of Python:

- `print` shows text and numbers under the box, and several things at once when you separate them with commas.
- `+`, `-`, `*` and `/` calculate. Multiplication and division come first, and brackets come before everything.
- A **variable** is a name for a value: `ticket = 9`. A name can get a new value, also one that is computed from its old value: `friends = friends + 1`.

Every Python program, however large, is made of lines like these: values, names for them, and instructions that run from top to bottom.

Next: text. You join pieces of it, measure it, and fill values into a sentence.
