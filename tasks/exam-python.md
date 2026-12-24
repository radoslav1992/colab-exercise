## vat
title: Add the tax
level: Beginner
lesson: functions
def: with_tax(price, rate)
gives: 12.0

`rate` is a percentage, such as 20. Return the price with that tax added, rounded to 2 decimals.

```python solution
def with_tax(price, rate):
    return round(price * (1 + rate / 100), 2)
```

```python cases
10, 20
99.99, 9
5, 0
```

## last-name
title: The last name
level: Beginner
lesson: text-and-strings
def: last_name(name)
gives: 'LOVELACE'

Return the last word of `name` in capitals.

```python solution
def last_name(name):
    return name.split()[-1].upper()
```

```python cases
"Ada Lovelace"
"John von Neumann"
"plato"
```

## leap
title: Leap years
level: Beginner
lesson: true-or-false
def: is_leap(year)
gives: True

A year is a leap year if it divides by 4. Years that divide by 100 are not, unless they also divide by 400. Return `True` or `False`.

```python solution
def is_leap(year):
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)
```

```python cases
2024
1900
2000
2023
```

## swap-ends
title: Swap the ends
level: Beginner
lesson: lists
def: swap_ends(items)
gives: [4, 2, 3, 1]

Return a new list in which the first and the last item have changed places. The list you were given must stay as it was. An empty list gives an empty list.

```python solution
def swap_ends(items):
    out = list(items)
    if out:
        out[0], out[-1] = out[-1], out[0]
    return out
```

```python cases
[1, 2, 3, 4]
["a", "b"]
[7]
[]
```

## countdown
title: Count down
level: Beginner
lesson: loops
def: countdown(n)
gives: [3, 2, 1, 'go']

Return a list that counts down from `n` to 1 and ends with the text `go`.

```python solution
def countdown(n):
    return list(range(n, 0, -1)) + ["go"]
```

```python cases
3
1
0
```

## above-average
title: Above the average
level: Beginner
lesson: loops
def: above(values)
gives: 1

Return how many values are larger than the average of all of them. The list is never empty.

```python solution
def above(values):
    average = sum(values) / len(values)
    return sum(1 for v in values if v > average)
```

```python cases
[1, 2, 9]
[5, 5, 5]
[0, 10, 20, 30]
```

## price-of-basket
title: The price of a basket
level: Beginner
lesson: dictionaries
def: cost(basket, prices)
gives: 7.0

`basket` is a list of items and `prices` a dictionary from an item to its price. Return the total. An item without a price costs nothing.

```python solution
def cost(basket, prices):
    return sum(prices.get(item, 0) for item in basket)
```

```python cases
["tea", "tea", "cake"], {"tea": 2.0, "cake": 3.0}
["soup"], {"tea": 2.0}
[], {}
```

## common
title: What they share
level: Intermediate
lesson: tuples-and-sets
def: common(a, b)
gives: ['bread', 'milk']

Return the items that are in both lists, each once, in alphabetical order.

```python solution
def common(a, b):
    return sorted(set(a) & set(b))
```

```python cases
["milk", "bread", "milk", "eggs"], ["bread", "milk"]
["a"], ["b"]
[], ["x"]
```

## squares
title: Squares by name
level: Intermediate
lesson: comprehensions
def: squares(n)
gives: {1: 1, 2: 4, 3: 9}

Return a dictionary from every whole number from 1 to `n` to its square.

```python solution
def squares(n):
    return {i: i * i for i in range(1, n + 1)}
```

```python cases
3
1
0
```

## title-slug
title: From title to address
level: Intermediate
lesson: strings-in-depth
def: slug(title)
gives: 'what-is-an-agent'

Turn a title into the end of a web address: small letters, words joined by single hyphens, and no characters other than letters, digits and hyphens.

```python solution
def slug(title):
    kept = "".join(c if c.isalnum() else " " for c in title.lower())
    return "-".join(kept.split())
```

```python cases
"What is an agent?"
"  Loops,  part 2 "
"Hello"
```

## invert-index
title: Who takes what?
level: Intermediate
lesson: dictionaries
def: by_course(choices)
gives: {'art': ['Ana', 'Ben'], 'maths': ['Ana']}

`choices` is a dictionary from a student to a list of courses. Return a dictionary from each course to the list of its students, in the order in which they come up.

```python solution
def by_course(choices):
    out = {}
    for student, courses in choices.items():
        for course in courses:
            out.setdefault(course, []).append(student)
    return out
```

```python cases
{"Ana": ["art", "maths"], "Ben": ["art"]}
{"Ana": []}
{}
```

## safe-divide
title: Divide without a crash
level: Intermediate
lesson: errors-and-debugging
def: ratios(pairs)
gives: [2.0, None]

`pairs` is a list of `(a, b)`. Return the list of `a / b`, with `None` wherever `b` is 0.

```python solution
def ratios(pairs):
    return [a / b if b else None for a, b in pairs]
```

```python cases
[(4, 2), (1, 0)]
[(0, 5)]
[]
```

## second-largest
title: The runner-up
level: Intermediate
lesson: lists
def: second(values)
gives: 8

Return the second largest different value, or `None` if there is none.

```python solution
def second(values):
    ordered = sorted(set(values), reverse=True)
    return ordered[1] if len(ordered) > 1 else None
```

```python cases
[3, 9, 9, 8]
[5, 5]
[1, 2]
[]
```

## run-lengths
title: How many in a row?
level: Intermediate
lesson: loops
def: longest_run(items)
gives: 3

Return the length of the longest run of equal neighbours. For an empty list return 0.

```python solution
def longest_run(items):
    best = run = 0
    for i, item in enumerate(items):
        run = run + 1 if i and item == items[i - 1] else 1
        best = max(best, run)
    return best
```

```python cases
[1, 2, 2, 2, 3, 3]
["a", "b"]
[7, 7, 1, 7, 7, 7, 7]
[]
```

## account
title: A bank account
level: Advanced
lesson: classes
def: balance(actions)
gives: 70

Write a class `Account` whose balance starts at 0, with the methods `deposit(amount)` and `withdraw(amount)`. A withdrawal of more than the balance changes nothing. `balance(actions)` makes an account, carries out the actions, which are pairs such as `("deposit", 100)`, and returns the final balance.

```python solution
class Account:
    def __init__(self):
        self.balance = 0

    def deposit(self, amount):
        self.balance += amount

    def withdraw(self, amount):
        if amount <= self.balance:
            self.balance -= amount


def balance(actions):
    account = Account()
    for name, amount in actions:
        getattr(account, name)(amount)
    return account.balance
```

```python cases
[("deposit", 100), ("withdraw", 30)]
[("deposit", 10), ("withdraw", 50), ("deposit", 5)]
[]
```

## merge-sorted
title: Merge two sorted lists
level: Advanced
lesson: lists
def: merge(a, b)
gives: [1, 2, 3, 4, 9]

Both lists are sorted. Return one sorted list with all their items, repeats included.

```python solution
def merge(a, b):
    return sorted(a + b)
```

```python cases
[1, 4, 9], [2, 3]
[], [1]
[2, 2], [2]
[], []
```

## nested-total
title: Lists within lists
level: Advanced
lesson: functions
def: deep_sum(items)
gives: 15

`items` holds numbers and lists, and those lists can again hold numbers and lists, as deep as you like. Return the sum of all numbers.

```python solution
def deep_sum(items):
    return sum(deep_sum(x) if isinstance(x, list) else x for x in items)
```

```python cases
[1, [2, 3], [4, [5]]]
[]
[[[[7]]], 1]
```

## anagrams
title: Words with the same letters
level: Advanced
lesson: tuples-and-sets
def: groups(words)
gives: [['tea', 'eat'], ['dog']]

Group the words that have exactly the same letters. The groups, and the words in each, stay in the order in which they first appear.

```python solution
def groups(words):
    out = {}
    for word in words:
        out.setdefault("".join(sorted(word)), []).append(word)
    return list(out.values())
```

```python cases
["tea", "dog", "eat"]
["ab", "ba", "abb", "bab"]
[]
```
