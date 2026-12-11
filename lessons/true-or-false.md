---
title: True or false
summary: Compare values, get True or False as the answer, and let a program choose what to do with if, elif and else.
minutes: 9
level: Beginner
concepts: comparisons, booleans, if and else, and or not
---

Until now your programs ran every line, in order, every time. A useful program reacts: it does one thing on a cold day and another on a warm one. For that, Python has to answer yes-or-no questions and act on the answer.

In this lesson you ask such questions and let a program choose between paths. The example is a small weather advisor. It looks at the temperature, the day of the week and the rain, and says what to wear and what to do. The three values are stored for you: see "Already run for you".

```python setup
temperature = 17
day = "Saturday"
raining = False
```

## step: compare

A comparison is a question with two possible answers. `<` asks "is it less than?", and `>` asks "is it greater than?":

```python
print(3 < 5)
print(3 > 5)
```

This shows `True` and `False`. These two values are called **booleans**. They are written with a capital letter and without quotes, because they are not text. Two more signs are useful: `<=` means "at most", and `>=` means "at least".

It is 17 degrees outside: that number is in `temperature`. Is it warmer than 20 degrees? Store the answer in `is_warm`.

```python starter
is_warm = ...
print(is_warm)
```

```python solution
is_warm = temperature > 20
print(is_warm)
```

```python check
_need("is_warm")
assert not isinstance(is_warm, str), "`is_warm` is a text now. Leave the quotes out and let Python compare: `is_warm = temperature > 20`."
assert isinstance(is_warm, bool), "`is_warm` should be `True` or `False`. A comparison gives one of the two: `is_warm = temperature > 20`."
assert is_warm == (temperature > 20), "17 is not greater than 20, so `is_warm` should be `False`. Check the direction of the sign: `temperature > 20`."
```

- hint: Compare `temperature` with 20, using `>`.
- hint: `is_warm = temperature > 20`

> success: `False`: 17 is not greater than 20. A boolean can be stored under a name like any other value.

## step: equal

To ask whether two values are the same, use `==`, with two equals signs. A single `=` is taken already: it stores a value under a name. `!=` asks the opposite question: "are they different?"

```python
print(2 + 2 == 4)
print("tea" == "Tea")
print("tea" != "coffee")
```

This shows `True`, `False` and `True`. The middle answer is `False` because a capital letter and a small letter are different characters.

The day of the week is in `day`. Is it Saturday? Store the answer in `is_saturday`.

```python starter
is_saturday = ...
print(is_saturday)
```

```python solution
is_saturday = day == "Saturday"
print(is_saturday)
```

```python check
_need("is_saturday")
assert not isinstance(is_saturday, str), "`is_saturday` is a text now: nothing was compared. Use two equals signs for the question: `is_saturday = day == \"Saturday\"`."
assert isinstance(is_saturday, bool), "`is_saturday` should be `True` or `False`. Compare with two equals signs: `is_saturday = day == \"Saturday\"`."
assert is_saturday == (day == "Saturday"), "`day` is \"Saturday\", so `is_saturday` should be `True`. Use `==`, and spell the day the same way, with a capital S: `day == \"Saturday\"`."
```

- hint: Compare `day` with the string `"Saturday"`, using `==`.
- hint: `is_saturday = day == "Saturday"`

> success: `True`. That line has both signs in it: `==` asks the question, and `=` stores the answer.

## step: if

Now the program can act on an answer. `if` runs some lines only when a condition is true:

```python
age = 20
if age >= 18:
    print("You may vote.")
print("Done.")
```

The `if` line ends with a colon. The lines that belong to the `if` are **indented**: they start with four spaces. Indentation is how Python knows where the block begins and where it ends, so it is part of the program and not decoration. Here `You may vote.` is shown because 20 is at least 18. `Done.` is shown in any case, because that line is not indented and does not belong to the `if`.

The advisor starts with the advice `"no coat"`. It should change to `"coat"` when it is colder than 18 degrees. Fill both gaps: the condition, and the new advice.

```python starter
advice = "no coat"
if ...:
    advice = ...
print(advice)
```

```python solution
advice = "no coat"
if temperature < 18:
    advice = "coat"
print(advice)
```

```python check
_need("advice")
assert isinstance(advice, str), "`advice` should be a text. The second gap is `\"coat\"`, with quotes."
assert advice.strip().lower() != "no coat", "The advice did not change, so the condition was false. It is 17 degrees, and the coat is for less than 18: `if temperature < 18:`."
assert advice.strip().lower() == "coat", "Inside the `if`, the advice should become `\"coat\"`: `advice = \"coat\"`."
```

- hint: The condition compares `temperature` with 18. The new advice is the string `"coat"`.
- hint: `if temperature < 18:` and, under it, `advice = "coat"`

> success: `coat`. The indented line ran because `temperature < 18` is `True`. On a day of 25 degrees Python would skip it, and the advice would stay `no coat`.

## step: else

Often there are two paths: one for "yes" and one for "no". `else` holds the lines for the "no" case. It stands at the same level as the `if`, ends with a colon too, and has no condition of its own:

```python
number = 7
if number > 10:
    print("big")
else:
    print("small")
```

This shows `small`. Exactly one of the two blocks runs, never both.

A condition does not have to be a comparison. `raining` holds `True` or `False` already, so `if raining:` is enough.

The `if` part of the plan is written. Add the `else` part in place of the dots: when it is not raining, `plan` should be `"sunglasses"`. Indent the line under `else:` with four spaces.

```python starter
if raining:
    plan = "umbrella"
...
print(plan)
```

```python solution
if raining:
    plan = "umbrella"
else:
    plan = "sunglasses"
print(plan)
```

```python check
_need("plan")
assert isinstance(plan, str), "`plan` should be a text: `plan = \"sunglasses\"`, with quotes."
assert plan.strip().lower() != "umbrella", "It is not raining, so the plan should not be the umbrella. Keep `if raining:` as it was and add `else:` under the first block."
assert plan.strip().lower() == "sunglasses", "It is not raining, so `plan` should be `\"sunglasses\"`. Add `else:` and, indented under it, `plan = \"sunglasses\"`."
```

- hint: Two lines replace the dots. The first is `else:`, at the same level as `if`.
- hint: `else:` and, with four spaces in front, `plan = "sunglasses"`

> success: `sunglasses`. `raining` is `False`, so Python skipped the first block and ran the one under `else`.

## step: elif

For more than two paths, put `elif` between `if` and `else`. It is short for "else if", and it has a condition of its own:

```python
hour = 15
if hour < 12:
    print("morning")
elif hour < 18:
    print("afternoon")
else:
    print("evening")
```

Python goes down the conditions in order and runs the block of the **first** one that is true. Then it skips all the rest. So this shows `afternoon`: 15 is not less than 12, but it is less than 18. `else` catches whatever is left.

Finish the advice on clothes. Below 10 degrees it is `"jacket"`, and that part is written. Add two more paths: below 20 degrees `"sweater"`, and in every other case `"T-shirt"`.

```python starter
if temperature < 10:
    clothes = "jacket"
...
print(clothes)
```

```python solution
if temperature < 10:
    clothes = "jacket"
elif temperature < 20:
    clothes = "sweater"
else:
    clothes = "T-shirt"
print(clothes)
```

```python check
_need("clothes")
assert isinstance(clothes, str), "`clothes` should be a text, such as `\"sweater\"`, with quotes."
assert clothes.strip().lower() != "t-shirt", "17 degrees should give `\"sweater\"`, not the T-shirt. The middle path needs a condition of its own: `elif temperature < 20:`."
assert clothes.strip().lower() == "sweater", "It is 17 degrees, so `clothes` should be `\"sweater\"`. Add `elif temperature < 20:` with `clothes = \"sweater\"` under it, then `else:` with `clothes = \"T-shirt\"`."
```

- hint: Four lines replace the dots: an `elif` line with its block, and an `else` line with its block.
- hint: `elif temperature < 20:` with `clothes = "sweater"` under it, then `else:` with `clothes = "T-shirt"` under it

> success: `sweater`. The order of the conditions matters, because the first true one wins. Had you asked `temperature < 20` first, a day of 5 degrees would get a sweater too.

## step: logic

Conditions can be combined with three plain words:

- `and` is true when **both** sides are true.
- `or` is true when **at least one** side is true.
- `not` turns `True` into `False`, and `False` into `True`.

```python
hungry = True
tired = False
print(hungry and tired)
print(hungry or tired)
print(not tired)
```

This shows `False`, `True` and `True`.

Three last answers from the advisor, built from values you have already: `raining`, `is_warm` and `is_saturday`.

- It is `dry` when it is **not** raining.
- A long `walk` is a good idea when it is dry **and** warm.
- You have `lunch_outside` when it is Saturday **or** warm. One reason is enough.

```python starter
dry = ...
walk = ...
lunch_outside = ...
print("dry:", dry)
print("walk:", walk)
print("lunch outside:", lunch_outside)
```

```python solution
dry = not raining
walk = dry and is_warm
lunch_outside = is_saturday or is_warm
print("dry:", dry)
print("walk:", walk)
print("lunch outside:", lunch_outside)
```

```python check
_need("dry", "walk", "lunch_outside")
assert isinstance(dry, bool), "`dry` should be `True` or `False`. Turn `raining` around: `dry = not raining`."
assert dry == (not raining), "It is not raining, so `dry` should be `True`: `dry = not raining`."
assert isinstance(walk, bool), "`walk` should be `True` or `False`. Join two booleans with `and`: `walk = dry and is_warm`."
assert walk == ((not raining) and is_warm), "It is dry but not warm, and `and` needs both sides to be true, so `walk` should be `False`: `walk = dry and is_warm`."
assert isinstance(lunch_outside, bool), "`lunch_outside` should be `True` or `False`. Join two booleans with `or`: `lunch_outside = is_saturday or is_warm`."
assert lunch_outside == (is_saturday or is_warm), "It is Saturday, and for `or` one true side is enough, so `lunch_outside` should be `True`: `lunch_outside = is_saturday or is_warm`."
```

- hint: Each line uses one of the three words. The first is `not raining`. The second joins `dry` and `is_warm`.
- hint: `dry = not raining`, then `walk = dry and is_warm`, then `lunch_outside = is_saturday or is_warm`

> success: `True`, `False` and `True`. No long walk today: it is dry, but `and` needs both sides, and it is not warm. Lunch is outside, because for `or` the Saturday alone is enough. A combined condition can go straight into an `if`, as in `if dry and is_saturday:`.

## recap

Your programs can decide now:

- A comparison with `==`, `!=`, `<` or `>` gives a **boolean**: `True` or `False`.
- `if` runs a block only when its condition is true. `elif` adds more conditions, and `else` takes whatever is left. The first true condition wins.
- A block is the lines that are indented under a line ending in a colon. Four spaces are the custom.
- `and`, `or` and `not` combine conditions.

The advisor in this lesson knows one day. A real one would look at a whole week of temperatures, and for that it needs a way to keep many values together.

Next: lists, which keep many values in order under one name.
