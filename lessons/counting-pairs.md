---
title: Counting pairs
summary: Start from single characters and count every pair of neighbours to find the one that appears most often.
minutes: 7
level: Intermediate
concepts: byte-pair encoding, pairs, zip, Counter
---

Characters and bytes make tokens that can write any text, but the sequences are long. **Byte-pair encoding**, BPE for short, fixes that with one move, done again and again: find the two neighbouring tokens that appear together most often, and glue them into one new token.

This lesson is the first half of that move, the counting. The gluing comes in the next lesson.

The text to learn from is in `text`: thirteen words about size and age, made up for this track. A real tokenizer learns from billions of words and starts from bytes. Here you start from characters, so that every token can be read on the screen. For plain English letters the two are the same, because each letter is one byte.

```python setup
from collections import Counter

text = "low lower lowest new newer newest wide wider widest old older tall taller"
```

## step: tokens

At the start, every character is a token of its own. `list(text)` gives the characters of a string as a list.

Make `tokens`, the starting tokens of `text`.

```python starter
tokens = ...
print(tokens[:16])
print(len(tokens), "tokens,", len(set(tokens)), "different ones")
```

```python solution
tokens = list(text)
print(tokens[:16])
print(len(tokens), "tokens,", len(set(tokens)), "different ones")
```

```python check
_need("tokens")
assert isinstance(tokens, list), "`tokens` should be a list. `list(text)` gives one."
assert len(tokens) == len(text), "`tokens` should have one entry for every character of `text`, spaces included: 73 of them. Use `list(text)`, not `text.split()`."
assert tokens == list(text), "`tokens` should be the characters of `text`, in order: `list(text)`."
```

- hint: `list(...)` around a string gives its characters.
- hint: `tokens = list(text)`

> success: 73 tokens, but only 12 different ones: eleven letters and the space. The space is a token like any other.

## step: neighbours

A **pair** is two tokens that stand next to each other. To list all pairs, line the tokens up with the same list moved one place to the left. `zip` walks through two lists side by side:

```python
letters = ["c", "a", "t", "s"]
list(zip(letters, letters[1:]))   # [("c", "a"), ("a", "t"), ("t", "s")]
```

`letters[1:]` is the list without its first entry. Every pair is a tuple: two values in round brackets.

Make `pairs`, the list of all pairs of neighbours in `tokens`.

```python starter
pairs = ...
print(pairs[:6])
print(len(pairs), "pairs")
```

```python solution
pairs = list(zip(tokens, tokens[1:]))
print(pairs[:6])
print(len(pairs), "pairs")
```

```python check
_need("pairs")
assert isinstance(pairs, list), "`pairs` should be a list: put `list(...)` around the `zip`."
assert len(pairs) == len(tokens) - 1, "There should be 72 pairs, one fewer than there are tokens. Use `zip(tokens, tokens[1:])`."
assert all(isinstance(p, tuple) and len(p) == 2 for p in pairs), "Every pair should be a tuple of two tokens, such as `(\"l\", \"o\")`. `zip(tokens, tokens[1:])` makes them."
assert pairs == list(zip(tokens, tokens[1:])), "Each pair should be a token and its right-hand neighbour: `list(zip(tokens, tokens[1:]))`."
```

- hint: The second list in the `zip` is `tokens[1:]`, the tokens moved one place to the left.
- hint: `pairs = list(zip(tokens, tokens[1:]))`

> success: 72 pairs, one fewer than tokens, because the last token has no neighbour to its right. The pairs overlap: `o` is the end of one pair and the start of the next.

## step: counting

Now count how often each pair appears. `Counter` (from Python's `collections`) takes a list and counts its entries. The result works like a dictionary from an entry to its count:

```python
drinks = Counter(["tea", "milk", "tea"])
drinks["tea"]   # 2
```

Count the pairs.

```python starter
counts = ...
print(len(counts), "different pairs")
print(counts[("e", "r")], counts[("l", "o")], counts[("w", "i")])
```

```python solution
counts = Counter(pairs)
print(len(counts), "different pairs")
print(counts[("e", "r")], counts[("l", "o")], counts[("w", "i")])
```

```python check
_need("counts")
assert isinstance(counts, dict), "`counts` should be a `Counter`: `Counter(pairs)`."
assert len(counts) == len(set(pairs)), "`counts` should have one entry for each different pair: 28 of them. Use `Counter(pairs)`."
assert dict(counts) == dict(Counter(pairs)), "`counts` should say how often each pair appears in `pairs`: `Counter(pairs)`."
```

- hint: Give the whole list of pairs to `Counter`.
- hint: `counts = Counter(pairs)`

> success: The 72 pairs are only 28 different ones. `e` followed by `r` appears 5 times, `l` followed by `o` 3 times.

## step: count-pairs

The counting will be needed again and again, each time on a different list of tokens. Put it in a function.

Write `count_pairs(tokens)`: it returns a `Counter` of the pairs of neighbours in the list it is given.

```python starter
def count_pairs(tokens):
    return ...

print(count_pairs(list("banana")))
```

```python solution
def count_pairs(tokens):
    return Counter(zip(tokens, tokens[1:]))

print(count_pairs(list("banana")))
```

```python check
_need("count_pairs")
assert callable(count_pairs), "`count_pairs` should be a function: `def count_pairs(tokens):`."
_c = count_pairs(list("banana"))
assert isinstance(_c, dict), "`count_pairs` should return a `Counter`: `Counter(zip(tokens, tokens[1:]))`."
assert dict(_c) == {("b", "a"): 1, ("a", "n"): 2, ("n", "a"): 2}, "For the letters of \"banana\", `count_pairs` should count `(\"a\", \"n\")` twice, `(\"n\", \"a\")` twice and `(\"b\", \"a\")` once. Use the argument: `Counter(zip(tokens, tokens[1:]))`."
assert dict(count_pairs(list(text))) == dict(Counter(zip(text, text[1:]))), "`count_pairs(tokens)` should give the same counts as the step before: `Counter(zip(tokens, tokens[1:]))`."
assert dict(count_pairs(["lo", "w", "lo", "w"])) == {("lo", "w"): 2, ("w", "lo"): 1}, "`count_pairs` should work for any list of tokens, also when a token is longer than one letter."
assert len(count_pairs(["a"])) == 0, "A single token has no neighbour, so `count_pairs([\"a\"])` should be empty."
```

- hint: Do the two steps before in one line: `zip` the tokens with `tokens[1:]`, and give the result to `Counter`.
- hint: `return Counter(zip(tokens, tokens[1:]))`

> success: In "banana", `a n` and `n a` both appear twice. The function takes any list of tokens, not only single letters. That matters from the next lesson on.

## step: most-frequent

Which pair appears most often? `max` can answer that for a dictionary, if you tell it what to compare:

```python
stock = {"tea": 2, "milk": 7, "rice": 4}
max(stock, key=stock.get)   # "milk"
```

`max(stock)` alone would compare the names. With `key=stock.get` it compares the numbers stored under the names, and returns the name with the largest number.

Find `best`, the most frequent pair in `counts`.

```python starter
counts = count_pairs(tokens)
print(Counter(counts).most_common(4))
best = ...
print(best, counts[best])
```

```python solution
counts = count_pairs(tokens)
print(Counter(counts).most_common(4))
best = max(counts, key=counts.get)
print(best, counts[best])
```

```python check
_need("best")
assert isinstance(best, tuple) and len(best) == 2, "`best` should be a pair, such as `(\"l\", \"o\")`, not its count. Use `max(counts, key=counts.get)`."
assert best in counts, "`best` should be one of the pairs in `counts`. Use `max(counts, key=counts.get)`."
assert counts[best] == max(counts.values()), "`best` should be the pair with the highest count: `(\"e\", \"r\")`, which appears 5 times. Use `max(counts, key=counts.get)`."
```

- hint: It is the `stock` example with `counts` in place of `stock`.
- hint: `best = max(counts, key=counts.get)`

> success: `('e', 'r')` wins with 5: it is in lower, newer, wider, older and taller. Three pairs follow with 4. The first line, `most_common(4)`, is a `Counter` method that lists the top of the table.

## recap

You turned a text into a list of single-character **tokens**, listed every **pair** of neighbours with `zip`, counted the pairs with `Counter`, and found the most frequent one with `max`.

That pair, `e` followed by `r`, is the first thing byte-pair encoding learns about this text: these two characters belong together so often that they deserve a token of their own.

A real tokenizer counts in the same way, over bytes instead of characters and over a text many million times longer.

Next: glue the winning pair into one new token, everywhere it appears.
