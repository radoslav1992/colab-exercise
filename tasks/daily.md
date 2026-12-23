## tip
title: Split the bill
level: Beginner
lesson: functions
def: share(bill, people)
gives: 12.5

Friends split a bill evenly. Return what each one pays, rounded to 2 decimals.

```python solution
def share(bill, people):
    return round(bill / people, 2)
```

```python cases
50, 4
10, 3
99.9, 1
```

- hint: Divide the bill by the number of people. `round(x, 2)` keeps two decimals.

> why: `round(x, 2)` rounds to two decimals. Rounding at the very end keeps the small errors out of the steps before it.

## initials
title: Initials
level: Beginner
lesson: text-and-strings
def: initials(name)
gives: 'AL'

Return the first letter of every word in `name`, in capitals and with nothing between them.

```python solution
def initials(name):
    return "".join(word[0].upper() for word in name.split())
```

```python cases
"ada lovelace"
"Alan Mathison Turing"
"grace"
```

- hint: `name.split()` gives the words. Each word has a first letter, `word[0]`.
- hint: Collect the letters in a list and glue them with `"".join(letters)`.

> why: `split()` without an argument cuts at any amount of space, so a double space does no harm.

## longest-word
title: The longest word
level: Beginner
lesson: loops
def: longest(words)
gives: 'python'

Return the longest word in the list. If two are equally long, return the one that comes first.

```python solution
def longest(words):
    best = words[0]
    for word in words:
        if len(word) > len(best):
            best = word
    return best
```

```python cases
["tea", "python", "code"]
["one", "two", "six"]
["a"]
["ab", "abcd", "wxyz"]
```

- hint: Start with the first word as the best so far, and go through the list.
- hint: Replace the best only when the new word is longer, `>` and not `>=`. That keeps the first of two equal ones.

> why: `max(words, key=len)` does the same: `max` also keeps the first of equal items.

## evens
title: Only the even ones
level: Beginner
lesson: true-or-false
def: evens(numbers)
gives: [2, 8]

Return a list with the even numbers of `numbers`, in the same order.

```python solution
def evens(numbers):
    return [n for n in numbers if n % 2 == 0]
```

```python cases
[1, 2, 5, 8]
[7, 9]
[0, -4, 3]
[]
```

- hint: A number is even when dividing by 2 leaves nothing: `n % 2 == 0`.

> why: `%` gives the remainder. It works for 0 and for negative numbers too.

## clock
title: Minutes on the clock
level: Beginner
lesson: text-and-strings
def: clock(minutes)
gives: '2:05'

A film lasts `minutes` minutes. Return the length as hours and minutes, with two digits for the minutes.

```python solution
def clock(minutes):
    return f"{minutes // 60}:{minutes % 60:02d}"
```

```python cases
125
60
59
600
```

- hint: `minutes // 60` gives the whole hours, and `minutes % 60` what is left.
- hint: In an f-string, `{left:02d}` writes at least two digits.

> why: `//` and `%` belong together: one says how many whole parts fit, the other what remains.

## count-vowels
title: Count the vowels
level: Beginner
lesson: loops
def: vowels(text)
gives: 3

Count the vowels (a, e, i, o, u) in `text`. Capital letters count as well.

```python solution
def vowels(text):
    return sum(1 for letter in text.lower() if letter in "aeiou")
```

```python cases
"Machine"
"AEIOU"
"rhythm"
""
```

- hint: Turn the text into small letters first, with `text.lower()`.
- hint: `letter in "aeiou"` is true for a vowel.

> why: `in` works on a string the way it works on a list.

## temperatures
title: The warmest day
level: Beginner
lesson: lists
def: warmest(temps)
gives: 2

`temps` holds one temperature per day. Return the position of the warmest day, counting from 0. If there is a tie, return the first.

```python solution
def warmest(temps):
    return temps.index(max(temps))
```

```python cases
[18, 21, 25, 19]
[30, 10]
[-5, -2, -2]
```

- hint: `max(temps)` is the highest temperature. Which list method finds a value's position?

> why: `index` stops at the first match, which is what the tie needs. Finding the position of the largest value is also how a model turns scores into a choice.

## discount
title: A discount over 100
level: Beginner
lesson: true-or-false
def: to_pay(total)
gives: 108.0

An order of 100 or more gets 10% off. Return what the customer pays.

```python solution
def to_pay(total):
    if total >= 100:
        return total * 0.9
    return total
```

```python cases
120
100
99.99
0
```

- hint: "100 or more" includes 100 itself: `>=`.

> why: The case that catches most people is exactly 100. It pays to test the edge of every condition.

## word-count
title: Count the words
level: Intermediate
lesson: dictionaries
def: count_words(text)
gives: {'to': 2, 'be': 2, 'or': 1, 'not': 1}

Return a dictionary that says how often each word appears in `text`. Capitals do not matter: `To` and `to` are the same word.

```python solution
def count_words(text):
    counts = {}
    for word in text.lower().split():
        counts[word] = counts.get(word, 0) + 1
    return counts
```

```python cases
"To be or not to be"
"a A a"
""
```

- hint: `counts.get(word, 0)` is the count so far, or 0 for a new word.

> why: Counting is the first language model: a word that often follows another is a likely next word.

## flatten
title: One flat list
level: Intermediate
lesson: comprehensions
def: flatten(rows)
gives: [1, 2, 3, 4, 5]

`rows` is a list of lists. Return one list with all their items, in order.

```python solution
def flatten(rows):
    return [item for row in rows for item in row]
```

```python cases
[[1, 2], [3], [4, 5]]
[[], ["a"], []]
[]
```

- hint: Two loops: one over the rows, and inside it one over the items of the row.
- hint: In a comprehension the loops stand in the same order: `[item for row in rows for item in row]`.

> why: Images are flattened like this before they go into a simple neural network.

## dedupe
title: Keep the first of each
level: Intermediate
lesson: tuples-and-sets
def: unique(items)
gives: [3, 1, 2]

Return the items without repeats, in the order in which they first appear.

```python solution
def unique(items):
    seen = set()
    out = []
    for item in items:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out
```

```python cases
[3, 1, 3, 2, 1]
["b", "a", "b"]
[]
```

- hint: `set(items)` loses the order. Keep a set of what you have seen, and a list for the answer.

> why: `list(dict.fromkeys(items))` does it in one line, because dictionaries keep their order.

## chunks
title: Cut into pieces
level: Intermediate
lesson: chunking
def: chunks(items, size)
gives: [[1, 2], [3, 4], [5]]

Cut the list into pieces of `size` items. The last piece may be shorter.

```python solution
def chunks(items, size):
    return [items[i : i + size] for i in range(0, len(items), size)]
```

```python cases
[1, 2, 3, 4, 5], 2
[1, 2, 3], 3
[1], 4
[], 2
```

- hint: The pieces start at 0, `size`, `2 * size`… That is `range(0, len(items), size)`.
- hint: A slice that goes past the end stops at the end: no special case is needed.

> why: Documents are cut into chunks this way before a model searches them, and training data into batches.

## distance
title: How far apart
level: Intermediate
lesson: word-vectors
def: distance(a, b)
gives: 5.0

`a` and `b` are points with the same number of coordinates. Return the straight-line distance between them.

```python solution
def distance(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b)) ** 0.5
```

```python cases
[0, 0], [3, 4]
[1, 1, 1], [1, 1, 1]
[1, 2, 3], [4, 6, 3]
[2], [-1]
```

- hint: Take the difference of each pair of coordinates, square it, and add them up.
- hint: `zip(a, b)` walks along both lists together. The square root is `** 0.5`.

> why: The same formula works in 2 dimensions and in 768, which is how texts with a similar meaning are found.

## moving-average
title: Smooth the line
level: Intermediate
lesson: lists
def: smooth(values, window)
gives: [2.0, 3.0, 4.0]

Return the average of every `window` neighbouring values. The first average covers the first `window` values, the next one starts one place further.

```python solution
def smooth(values, window):
    return [sum(values[i : i + window]) / window for i in range(len(values) - window + 1)]
```

```python cases
[1, 2, 3, 4, 5], 3
[4, 8], 2
[5, 7, 9], 1
```

- hint: How many windows fit? `len(values) - window + 1`.

> why: A sliding window is also how sound is cut into frames, and how a convolution looks at a picture.

## top-k
title: The best k
level: Intermediate
lesson: sampling
def: top_k(scores, k)
gives: ['cat', 'dog']

`scores` is a dictionary from a word to its score. Return the `k` words with the highest scores, the best first. No two scores are equal.

```python solution
def top_k(scores, k):
    return sorted(scores, key=scores.get, reverse=True)[:k]
```

```python cases
{"dog": 2.0, "cat": 3.5, "car": 0.1}, 2
{"a": 1, "b": 9, "c": 4}, 1
{"x": -1, "y": -3}, 2
```

- hint: `sorted` takes a `key`: what to compare the items by.
- hint: `sorted(scores, key=scores.get, reverse=True)` sorts the words by their score, the best first.

> why: Top-k sampling keeps the k most likely next words and draws from those.

## parse-pairs
title: Read the settings
level: Intermediate
lesson: strings-in-depth
def: settings(text)
gives: {'model': 'small', 'steps': '20'}

`text` holds settings such as `"model=small; steps=20"`. Return them as a dictionary of strings, without the spaces around names and values.

```python solution
def settings(text):
    out = {}
    for part in text.split(";"):
        if "=" in part:
            name, value = part.split("=", 1)
            out[name.strip()] = value.strip()
    return out
```

```python cases
"model=small; steps=20"
"a = 1"
"url=x?y=2 ; z=3"
""
```

- hint: Split at `;`, then each part at `=`. `strip()` takes the spaces off.
- hint: A value may contain an `=` itself: `part.split("=", 1)` cuts only once.

> why: The second argument of `split` is how many cuts to make at most.

## accuracy
title: How often was it right?
level: Intermediate
lesson: accuracy-and-baselines
def: accuracy(predicted, actual)
gives: 0.75

Return the share of predictions that match the right answers, as a number from 0 to 1. For empty lists return 0.

```python solution
def accuracy(predicted, actual):
    if not actual:
        return 0
    return sum(p == a for p, a in zip(predicted, actual)) / len(actual)
```

```python cases
["cat", "dog", "cat", "cat"], ["cat", "dog", "dog", "cat"]
[1, 1], [0, 0]
[], []
[1], [1]
```

- hint: Count the pairs that are equal and divide by how many there are.

> why: `True` counts as 1 in a sum, so adding up comparisons counts the hits.

## normalise
title: From 0 to 1
level: Intermediate
lesson: array-maths
def: rescale(values)
gives: [0.0, 0.5, 1.0]

Rescale the values so that the smallest becomes 0 and the largest 1. If all values are equal, return zeros.

```python solution
def rescale(values):
    low, high = min(values), max(values)
    if low == high:
        return [0 for _ in values]
    return [(v - low) / (high - low) for v in values]
```

```python cases
[10, 15, 20]
[-1, 0, 1, 3]
[4, 4]
```

- hint: Take the smallest away from every value, then divide by the distance from smallest to largest.
- hint: When all values are equal that distance is 0. Deal with it before you divide.

> why: Models learn faster when their inputs are on a similar scale.

## safe-number
title: A number, or the default
level: Intermediate
lesson: errors-and-debugging
def: to_number(text, default)
gives: 3.5

Turn `text` into a float. If it is not a number, return `default`.

```python solution
def to_number(text, default):
    try:
        return float(text)
    except ValueError:
        return default
```

```python cases
"3.5", 0
"n/a", 0
" 12 ", -1
"", None
```

- hint: `float("n/a")` raises a `ValueError`. Catch it with `try` and `except ValueError`.

> why: Naming the error you expect keeps other mistakes visible. A bare `except` hides them all.

## last-messages
title: Keep the last turns
level: Intermediate
lesson: context-window
def: trim(messages, limit)
gives: ['be brief', 'c', 'd']

The first message holds the instructions and always stays. Return it with the last messages of the rest, so that there are at most `limit` messages altogether. `limit` is at least 2.

```python solution
def trim(messages, limit):
    if len(messages) <= limit:
        return messages
    return messages[:1] + messages[-(limit - 1):]
```

```python cases
["be brief", "a", "b", "c", "d"], 3
["be brief", "a"], 5
["s", "a", "b"], 2
```

- hint: If everything fits, return it as it is.
- hint: One place is taken by the instructions, so `limit - 1` are left for the newest messages.

> why: Without the first check, a short list would repeat its first message.

## softmax
title: Scores to probabilities
level: Advanced
lesson: softmax
def: softmax(scores)
gives: [0.5, 0.5]

Turn the scores into probabilities: `e` to the power of each score, divided by the sum of all of those. Scores can be as large as 1000, and that must not overflow.

```python solution
import math


def softmax(scores):
    top = max(scores)
    powers = [math.exp(s - top) for s in scores]
    total = sum(powers)
    return [p / total for p in powers]
```

```python cases
[0, 0]
[1, 2, 3]
[1000, 1001]
[-5]
```

- hint: `math.exp(1000)` is too large for a float. The result does not change if you take the same number away from every score.
- hint: Take the largest score away first. The powers are then between 0 and 1.

> why: Every library does this shift. Without it, one large score turns the whole answer into an error.

## edit-distance
title: How many edits?
level: Advanced
lesson: word-error-rate
def: edits(a, b)
gives: 3

Return the smallest number of single-letter changes (add one, remove one, replace one) that turns `a` into `b`.

```python solution
def edits(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        new = [i]
        for j, y in enumerate(b, 1):
            new.append(min(row[j] + 1, new[j - 1] + 1, row[j - 1] + (x != y)))
        row = new
    return row[-1]
```

```python cases
"kitten", "sitting"
"", "abc"
"same", "same"
"flaw", "lawn"
```

- hint: Fill a table: how many edits turn the first `i` letters of `a` into the first `j` letters of `b`?
- hint: Each entry is the smallest of: the one above plus 1, the one to the left plus 1, and the one diagonally before plus 1 if the letters differ.

> why: The same table over words instead of letters gives the word error rate of a speech recognizer.

## merge-pair
title: Merge a pair
level: Advanced
lesson: merging-pairs
def: merge(tokens, pair)
gives: ['l', 'ow', 'l', 'ow']

`pair` holds two tokens. Wherever they stand next to each other in `tokens`, join them into one. Go from left to right.

```python solution
def merge(tokens, pair):
    out = []
    i = 0
    while i < len(tokens):
        if i + 1 < len(tokens) and (tokens[i], tokens[i + 1]) == tuple(pair):
            out.append(tokens[i] + tokens[i + 1])
            i += 2
        else:
            out.append(tokens[i])
            i += 1
    return out
```

```python cases
["l", "o", "w", "l", "o", "w"], ("o", "w")
["a", "a", "a"], ("a", "a")
["x"], ("x", "y")
[], ("a", "b")
```

- hint: Use a `while` loop with a position, because a merge moves you two places on.
- hint: Check that there is a next token before you look at it.

> why: Byte-pair encoding, the tokenizer behind GPT models, is this step repeated thousands of times.

## matmul
title: Multiply two matrices
level: Advanced
lesson: matrix-multiplication
def: matmul(a, b)
gives: [[19, 22], [43, 50]]

`a` and `b` are lists of rows. Return their matrix product, without NumPy.

```python solution
def matmul(a, b):
    columns = list(zip(*b))
    return [[sum(x * y for x, y in zip(row, column)) for column in columns] for row in a]
```

```python cases
[[1, 2], [3, 4]], [[5, 6], [7, 8]]
[[1, 0], [0, 1]], [[2], [3]]
[[1, 2, 3]], [[1], [1], [1]]
```

- hint: Each entry is a row of `a` times a column of `b`: multiply in pairs and add up.
- hint: `zip(*b)` gives the columns of `b`.

> why: Almost all the time a neural network takes goes into this one operation.

## brackets
title: Do the brackets match?
level: Advanced
lesson: structured-output
def: balanced(text)
gives: True

Return `True` if every bracket in `text`, of the kinds `()`, `[]` and `{}`, is closed by the right one in the right order, and `False` if not. Ignore all other characters.

```python solution
def balanced(text):
    closes = {")": "(", "]": "[", "}": "{"}
    open_ones = []
    for c in text:
        if c in "([{":
            open_ones.append(c)
        elif c in closes:
            if not open_ones or open_ones.pop() != closes[c]:
                return False
    return not open_ones
```

```python cases
'{"a": [1, 2]}'
"(]"
"(()"
")("
""
```

- hint: Keep a list of the brackets that are open. A closing one must fit the last of them.
- hint: At the end nothing may be left open.

> why: A list used from one end is a stack. This is how a parser knows whether a model's JSON is complete.

## group-by
title: Total per customer
level: Advanced
lesson: query-tool
def: totals(orders)
gives: [('Mia', 50), ('Leo', 20)]

`orders` is a list of dictionaries with a `"customer"` and an `"amount"`. Return a list of `(customer, total)` pairs, the largest total first. Customers with equal totals go in alphabetical order.

```python solution
def totals(orders):
    sums = {}
    for order in orders:
        sums[order["customer"]] = sums.get(order["customer"], 0) + order["amount"]
    return sorted(sums.items(), key=lambda pair: (-pair[1], pair[0]))
```

```python cases
[{"customer": "Leo", "amount": 20}, {"customer": "Mia", "amount": 30}, {"customer": "Mia", "amount": 20}]
[{"customer": "Zoe", "amount": 5}, {"customer": "Ana", "amount": 5}]
[]
```

- hint: Add up in a dictionary first, then sort its items.
- hint: Sort by a pair: `key=lambda pair: (-pair[1], pair[0])` puts large totals first and breaks ties by name.

> why: A minus sign in the key turns the order of one part around while the other stays as it is.

## gradient-step
title: Walk downhill
level: Advanced
lesson: downhill
def: descend(slope, x, rate, steps)
gives: 1.0

`slope` is a function that gives the slope at a point. Start at `x` and take `steps` steps: each one moves against the slope by `rate` times the slope. Return where you end.

```python solution
def descend(slope, x, rate, steps):
    for _ in range(steps):
        x = x - rate * slope(x)
    return x
```

```python cases
lambda x: 2 * x, 2, 0.25, 1
lambda x: 2 * (x - 3), 0, 0.1, 50
lambda x: 1, 5, 0.5, 0
```

- hint: One step is `x = x - rate * slope(x)`. Repeat it `steps` times.

> why: Every neural network is trained with this line. The only difference is that `x` is then millions of numbers.

## route
title: Which tool?
level: Advanced
lesson: tool-calls
def: run_calls(calls, tools)
gives: [5, 'no tool called fly']

`calls` is a list such as `[{"name": "add", "args": {"a": 2, "b": 3}}]`, and `tools` a dictionary from a name to a function. Run every call and return the results in order. For a name that is not in `tools`, the result is the text `no tool called NAME`. If a tool raises an error, the result is `error: ` and the error's message.

```python solution
def run_calls(calls, tools):
    results = []
    for call in calls:
        tool = tools.get(call["name"])
        if tool is None:
            results.append(f"no tool called {call['name']}")
            continue
        try:
            results.append(tool(**call["args"]))
        except Exception as error:
            results.append(f"error: {error}")
    return results
```

```python cases
[{"name": "add", "args": {"a": 2, "b": 3}}, {"name": "fly", "args": {}}], {"add": lambda a, b: a + b}
[{"name": "div", "args": {"a": 1, "b": 0}}], {"div": lambda a, b: a / b}
[], {}
```

- hint: `tools.get(name)` gives `None` when there is no such tool.
- hint: `tool(**args)` calls a function with the arguments from a dictionary. Put it in a `try`.

> why: This is the heart of an agent. Errors go back to the model as text, so that it can try something else.
