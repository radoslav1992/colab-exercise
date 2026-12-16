---
title: Loops
summary: Run the same lines for every item of a list, count with range, add values up, and repeat while a condition holds.
minutes: 9
level: Beginner
concepts: for, range, accumulator, while
---

Seven temperatures can be printed with seven lines of `print`. Seven thousand cannot. A **loop** runs the same lines again and again, once for every item, however many there are. With loops a program of five lines can do the work of a long day.

In this lesson you walk through the temperatures of one week: you print them, add them up and count the warm days. At the end you meet a second kind of loop, which repeats until something changes. The days and their temperatures, in degrees, are stored for you in two lists.

```python setup
days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
temperatures = [14, 18, 20, 21, 18, 17, 11]
```

## step: for

A `for` loop takes the items of a list one at a time:

```python
for fruit in ["apple", "pear", "plum"]:
    print("I like", fruit)
```

This shows three lines, one for each fruit. `fruit` is a name that you choose. Before every round, Python stores the next item under that name, and then it runs the indented block. As with `if`, the first line ends with a colon and the block is indented by four spaces.

Print the days of the week, one on each line. Fill both gaps: the list to walk through, and what to print in every round.

```python starter
for day in ...:
    print(...)
```

```python solution
for day in days:
    print(day)
```

```python check
_need("day")
assert day != temperatures[-1], "The loop walked through the temperatures. Walk through the names of the days: `for day in days:`."
assert day == days[-1], "After the loop, `day` should hold the last day, \"Sun\". Walk through the whole list: `for day in days:`."
```

- hint: The list with the names of the days is `days`. In every round, the current one is in `day`.
- hint: `for day in days:` and, under it, `print(day)`

> success: Seven lines of output from two lines of code. After the loop, `day` still holds the last item, `Sun`.

## step: range

Sometimes you need numbers to count with, not items. `range(n)` gives the whole numbers from 0 up to, but not including, `n`:

```python
for i in range(3):
    print(i)
```

This shows `0`, `1` and `2`: three rounds, starting at 0, the same numbers as the indexes of a list with three items. That makes `range` the tool for walking through two lists side by side: in round `i`, you take item `i` of each list.

The loop below builds a line of text for every day and collects the lines in `report`. Give the loop the numbers to count through: one for each of the seven days.

```python starter
report = []
for i in ...:
    line = f"{days[i]}: {temperatures[i]} degrees"
    print(line)
    report.append(line)
```

```python solution
report = []
for i in range(len(days)):
    line = f"{days[i]}: {temperatures[i]} degrees"
    print(line)
    report.append(line)
```

```python check
_need("report")
assert isinstance(report, list), "Keep `report` as it was: a list that the loop adds a line to in every round."
assert len(report) == len(days), "`report` should have seven lines, one for each day. Count through all seven positions: `for i in range(7):` or `for i in range(len(days)):`."
assert report == [f"{days[i]}: {temperatures[i]} degrees" for i in range(len(days))], "Each line should pair a day with its temperature, from Monday on. Count from 0: `for i in range(len(days)):`."
```

- hint: The list has seven items, so the indexes go from 0 to 6. `range(7)` gives those numbers.
- hint: `for i in range(len(days)):`

> success: From `Mon: 14 degrees` down to `Sun: 11 degrees`. `range(7)` works, and `range(len(days))` is the safer answer: it stays right when the list gets longer.

## step: total

A loop can build up a result as it goes. The pattern: make a variable before the loop, and change it in every round.

```python
count = 0
for word in ["a", "b", "c"]:
    count = count + 1
print(count)
```

This shows `3`. `count` starts at 0 and grows by 1 in each of the three rounds. A variable that is used this way is called an **accumulator**.

Add up the temperatures of the week. `total` starts at 0. In every round, add the current temperature to it. The lines after the loop are not indented, so they run once, when the loop has finished. They compute the average and show both numbers.

```python starter
total = 0
for temp in temperatures:
    ...
average = total / len(temperatures)
print("total:", total)
print("average:", average)
```

```python solution
total = 0
for temp in temperatures:
    total = total + temp
average = total / len(temperatures)
print("total:", total)
print("average:", average)
```

```python check
_need("total", "average")
assert isinstance(total, (int, float)) and not isinstance(total, bool), "`total` should be a number. Inside the loop: `total = total + temp`."
assert total != 0, "`total` is still 0. Inside the loop, add the current temperature to it: `total = total + temp`."
assert total != temperatures[-1], "`total` holds only the last temperature. Add to the old value, do not replace it: `total = total + temp`."
assert total != len(temperatures), "`total` counted the days. Add the temperature, not 1: `total = total + temp`."
assert total == sum(temperatures), "`total` should be the seven temperatures added together, 119. Inside the loop: `total = total + temp`."
assert isinstance(average, (int, float)) and abs(average - total / len(temperatures)) < 1e-9, "Keep the line `average = total / len(temperatures)` after the loop."
```

- hint: The new total is the old total plus `temp`. The line is indented, because it belongs to the loop.
- hint: `total = total + temp`

> success: 119 in total, and 17.0 on average. Adding to a variable is so common that it has a short form: `total += temp` does the same as `total = total + temp`.

## step: count-warm

A loop can have an `if` inside it. The block of that `if` is then indented twice, by eight spaces: once for the loop and once for the `if`.

```python
for number in [3, 8, 5, 12]:
    if number > 6:
        print(number, "is big")
```

This shows `8 is big` and `12 is big`. The loop looks at every number, and the `if` lets only some of them through.

Count the days that were warmer than 17 degrees. `warm` starts at 0. Add 1 to it, but only in the rounds where `temp` is above 17. Two lines replace the dots.

```python starter
warm = 0
for temp in temperatures:
    ...
print("warm days:", warm)
```

```python solution
warm = 0
for temp in temperatures:
    if temp > 17:
        warm = warm + 1
print("warm days:", warm)
```

```python check
_need("warm")
assert isinstance(warm, int) and not isinstance(warm, bool), "`warm` should be a whole number that the loop counts up: `warm = warm + 1`."
assert warm != 0, "`warm` is still 0. Inside the loop, write `if temp > 17:` and, indented under it, `warm = warm + 1`."
assert warm != len(temperatures), "Every day was counted. Put the counting line under an `if`: first `if temp > 17:`, then, indented once more, `warm = warm + 1`."
assert warm != sum(t for t in temperatures if t > 17), "`warm` added up the temperatures of the warm days. To count the days, add 1 each time: `warm = warm + 1`."
assert warm != sum(1 for t in temperatures if t >= 17), "Saturday was counted too, but 17 degrees is not warmer than 17. Use `>`, not `>=`: `if temp > 17:`."
assert warm != sum(1 for t in temperatures if t < 17), "`warm` counted the days that were colder than 17 degrees. Turn the sign around: `if temp > 17:`."
assert warm == sum(1 for t in temperatures if t > 17), "`warm` should be 4: the days with 18, 20, 21 and 18 degrees. The condition is `temp > 17`, and the line under it is `warm = warm + 1`."
```

- hint: The first line is the condition, `if temp > 17:`. The second line is indented once more and adds 1 to `warm`.
- hint: `if temp > 17:` and, under it with eight spaces in front, `warm = warm + 1`

> success: 4 warm days, from Tuesday to Friday. Saturday, with exactly 17 degrees, is not counted, because 17 is not greater than 17. A loop, an `if` and an accumulator together answer most "how many" questions about a list.

## step: while

A `for` loop knows from the start how many rounds it will make. A `while` loop does not. It repeats its block as long as a condition is true, and it checks the condition before every round:

```python
count = 3
while count > 0:
    print(count)
    count = count - 1
print("Go")
```

This shows `3`, `2`, `1` and `Go`. Every round lowers `count`, so after three rounds `count > 0` is `False` and the loop ends. Something inside the block has to change what the condition looks at. If nothing does, the loop never ends.

A cup of tea is 90 degrees, too hot to drink. Say it cools by 8 degrees every minute. How many minutes pass until it is at 60 degrees or less? The loop cools the tea already. Add the line that counts the minutes.

```python starter
tea = 90
minutes = 0
while tea > 60:
    tea = tea - 8
    ...
print(minutes, "minutes, tea at", tea)
```

```python solution
tea = 90
minutes = 0
while tea > 60:
    tea = tea - 8
    minutes = minutes + 1
print(minutes, "minutes, tea at", tea)
```

```python check
_need("tea", "minutes")
assert isinstance(minutes, int) and not isinstance(minutes, bool), "`minutes` should be a whole number that the loop counts up: `minutes = minutes + 1`."
assert minutes != 0, "`minutes` is still 0. Inside the loop, under the line that cools the tea: `minutes = minutes + 1`."
assert tea == 58, "Keep the lines that cool the tea as they were: `tea = 90`, `while tea > 60:` and `tea = tea - 8`."
assert minutes == 4, "`minutes` should be 4: one for each round of the loop. Add 1 in every round, indented like the line above it: `minutes = minutes + 1`."
```

- hint: Every round of the loop is one minute. Add 1 to `minutes` inside the loop.
- hint: `minutes = minutes + 1`

> success: 4 minutes, and the tea is at 58 degrees. Nobody told the loop to make four rounds: it stopped when its condition became false. Real tea cools more slowly the cooler it gets. The steady 8 degrees keep the example small.

## recap

You can repeat things now:

- `for item in a_list:` runs its block once for every item.
- `range(n)` counts from 0 to `n - 1`, which are the indexes of a list with `n` items.
- An **accumulator** is a variable made before the loop and changed in every round: a total, a count.
- An `if` inside a loop picks out some of the items.
- `while` repeats as long as a condition is true. Something in its block must change the condition, or the loop never ends.

Use `for` when you know what to walk through, and `while` when you only know when to stop. In everyday Python, `for` is much the more common of the two.

Next: functions, which give a piece of code a name so that you can use it again and again.
