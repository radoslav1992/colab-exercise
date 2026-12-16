---
title: Training a tokenizer
summary: Count, pick the most frequent pair, merge and repeat: the list of merges you record is the trained tokenizer.
minutes: 10
level: Intermediate
concepts: byte-pair encoding, training, merges, vocabulary
---

You have the two moves of byte-pair encoding: `count_pairs` counts every pair of neighbouring tokens, and `merge` replaces one pair by a new token. **Training** a tokenizer means repeating them: count, pick the most frequent pair, merge, and write down which pair it was.

The list of merges, in the order they were made, is what training produces. That list is the tokenizer.

In this lesson you write that loop, decide how many merges are enough, and look at the vocabulary that comes out. The setup has the training text and the two functions from the earlier lessons.

```python setup
from collections import Counter

text = "low lower lowest new newer newest wide wider widest old older tall taller"

def count_pairs(tokens):
    return Counter(zip(tokens, tokens[1:]))

def merge(tokens, pair, new_token):
    out = []
    i = 0
    while i < len(tokens):
        if tokens[i:i + 2] == list(pair):
            out.append(new_token)
            i += 2
        else:
            out.append(tokens[i])
            i += 1
    return out
```

## step: best-pair

Training picks the most frequent pair over and over, and sooner or later two pairs share the highest count. In the letters of "banana", `a n` and `n a` both appear twice. The result of training must not depend on chance, so fix a rule now:

**When several pairs have the highest count, take the one that appears first in the text.**

`max(counts, key=counts.get)` returns the pair with the highest count, and it follows this rule without extra code. A `Counter` keeps its pairs in the order in which they were first counted, and `count_pairs` counts from left to right. And when several entries are equally large, `max` returns the first of them.

Write `best_pair(counts)`: it returns the most frequent pair in `counts`, and the rule decides a tie.

```python starter
def best_pair(counts):
    return ...

print(best_pair(count_pairs(list(text))))
print(best_pair(count_pairs(list("banana"))))
```

```python solution
def best_pair(counts):
    return max(counts, key=counts.get)

print(best_pair(count_pairs(list(text))))
print(best_pair(count_pairs(list("banana"))))
```

```python check
_need("best_pair")
assert callable(best_pair), "`best_pair` should be a function: `def best_pair(counts):`."
_b = best_pair(count_pairs(list(text)))
assert isinstance(_b, tuple) and len(_b) == 2, "`best_pair` should return a pair, such as `(\"e\", \"r\")`, not a count: `max(counts, key=counts.get)`."
assert _b == ("e", "r"), "For the training text, `best_pair` should return `(\"e\", \"r\")`, which appears 5 times. Use `max(counts, key=counts.get)`."
assert best_pair(count_pairs(list("mama mia"))) == ("m", "a"), "`best_pair` should use the counts it is given, not the ones of the training text: in \"mama mia\" the most frequent pair is `(\"m\", \"a\")`. Use `max(counts, key=counts.get)`."
assert best_pair(count_pairs(list("banana"))) == ("a", "n"), "In \"banana\", `(\"a\", \"n\")` and `(\"n\", \"a\")` both appear twice. The rule says: take the one that appears first in the text, `(\"a\", \"n\")`. `max(counts, key=counts.get)` does that."
assert best_pair(count_pairs(list("baba abab"))) == ("b", "a"), "In \"baba abab\", `(\"b\", \"a\")` and `(\"a\", \"b\")` both appear 3 times. The one that appears first in the text wins, not the first in the alphabet: `max(counts, key=counts.get)`."
```

- hint: This is the line that found the most frequent pair in the lesson on counting, with a `return` in front.
- hint: `return max(counts, key=counts.get)`

> success: `('e', 'r')` for the text, and `('a', 'n')` for "banana", because it comes first. Real tokenizers each have their own rule for ties. What matters is that there is one.

## step: three-rounds

Now the loop, three rounds of it. Each round counts the pairs and picks the best one (those two lines are written). Then it has to:

- replace `tokens` by the merged list, where the new token is the two halves of the pair joined: `pair[0] + pair[1]`;
- add `pair` to the end of the list `merges`.

The `print` shows the round, the pair, how often it appeared, and how many tokens are left.

```python starter
tokens = list(text)
merges = []
for step in range(3):
    counts = count_pairs(tokens)
    pair = best_pair(counts)
    tokens = ...
    merges.append(...)
    print(step + 1, pair, counts[pair], len(tokens))
print(merges)
```

```python solution
tokens = list(text)
merges = []
for step in range(3):
    counts = count_pairs(tokens)
    pair = best_pair(counts)
    tokens = merge(tokens, pair, pair[0] + pair[1])
    merges.append(pair)
    print(step + 1, pair, counts[pair], len(tokens))
print(merges)
```

```python check
_need("tokens", "merges")
assert isinstance(merges, list), "`merges` should be a list of pairs. Inside the loop: `merges.append(pair)`."
assert len(merges) == 3, "`merges` should have 3 pairs, one for each round. Inside the loop: `merges.append(pair)`."
assert all(isinstance(p, tuple) and len(p) == 2 for p in merges), "Record each merge as the pair itself, such as `(\"e\", \"r\")`: `merges.append(pair)`."
assert merges[1] != merges[0], "The second round found the same pair as the first. Replace `tokens` in every round: `tokens = merge(tokens, pair, pair[0] + pair[1])`."
assert merges == [("e", "r"), ("er", " "), ("l", "o")], "The three merges should be `(\"e\", \"r\")`, `(\"er\", \" \")` and `(\"l\", \"o\")`. The new token is the two halves joined: `merge(tokens, pair, pair[0] + pair[1])`."
assert isinstance(tokens, list) and "".join(str(t) for t in tokens) == text, "Joined together, `tokens` should still be the text: `tokens = merge(tokens, pair, pair[0] + pair[1])`."
assert len(tokens) == 61, "After three merges there should be 61 tokens left. Run the step again from the top, so that `tokens` starts as `list(text)`."
```

- hint: `merge` takes the tokens, the pair and the new token, and returns the new list. Store it in `tokens` again.
- hint: `tokens = merge(tokens, pair, pair[0] + pair[1])` and `merges.append(pair)`

> success: 73 tokens went down to 68, 64 and 61. In the third round nine pairs appeared 3 times each. The rule picked `l o`, because the text starts with it.

## step: train

Put the loop into a function, so that it can run on any text for any number of rounds.

Write `train(text, num_merges)`: it starts from the characters of `text`, does `num_merges` rounds, and returns the list of merges. The loop body is the same as in the step before, without the `print`.

One addition is written for you. When a text is down to a single token, there are no pairs left to count, and the loop stops early.

```python starter
def train(text, num_merges):
    tokens = list(text)
    merges = []
    for step in range(num_merges):
        counts = count_pairs(tokens)
        if not counts:
            break
        ...
    return merges

print(train(text, 5))
```

```python solution
def train(text, num_merges):
    tokens = list(text)
    merges = []
    for step in range(num_merges):
        counts = count_pairs(tokens)
        if not counts:
            break
        pair = best_pair(counts)
        tokens = merge(tokens, pair, pair[0] + pair[1])
        merges.append(pair)
    return merges

print(train(text, 5))
```

```python check
_need("train")
assert callable(train), "`train` should be a function: `def train(text, num_merges):`."
_m = train(text, 3)
assert isinstance(_m, list), "`train` should return the list `merges`."
assert len(_m) == 3, "`train(text, 3)` should return 3 merges, one for each round. In the loop: pick the pair, merge it, and `merges.append(pair)`."
assert all(isinstance(p, tuple) and len(p) == 2 for p in _m), "Record each merge as the pair itself, such as `(\"e\", \"r\")`: `merges.append(pair)`."
assert _m[0] == ("e", "r"), "The first merge should be `(\"e\", \"r\")`, the most frequent pair: `pair = best_pair(counts)`."
assert _m[1] != _m[0], "The second round found the same pair as the first. Replace `tokens` in every round: `tokens = merge(tokens, pair, pair[0] + pair[1])`."
assert _m == [("e", "r"), ("er", " "), ("l", "o")], "`train(text, 3)` should be `(\"e\", \"r\")`, `(\"er\", \" \")` and `(\"l\", \"o\")`. The three lines are: `pair = best_pair(counts)`, `tokens = merge(tokens, pair, pair[0] + pair[1])`, `merges.append(pair)`."
_m16 = train(text, 16)
assert len(_m16) == 16 and [p[0] + p[1] for p in _m16[3:]] == ["low", "es", "est", "est ", "ne", "new", "wi", "wid", "ol", "old", "ta", "tal", "tall"], "`train(text, 16)` should go on in the same way for 16 rounds, and its last merge should make `tall`: pick the best pair, merge it, record it."
assert train("banana band", 4) == [("a", "n"), ("b", "an"), ("ban", "an"), ("banan", "a")], "`train` should work for any text, not only the training text. Use the `tokens` and `merges` made inside the function."
try:
    _short = train("ab", 5)
except ValueError:
    _short = None
assert _short == [("a", "b")], "`train(\"ab\", 5)` should return one merge and stop, because no pairs are left. Keep the lines `if not counts:` and `break`."
assert train(text, 0) == [], "`train(text, 0)` should return an empty list."
```

- hint: Three lines: pick the pair with `best_pair`, replace `tokens` with the merged list, add the pair to `merges`.
- hint: `pair = best_pair(counts)`, then `tokens = merge(tokens, pair, pair[0] + pair[1])`, then `merges.append(pair)`

> success: Five merges: `er`, `er` with a space, `lo`, `low` and `es`. The fourth one joins `lo` and `w`, so it builds on the third. That is why the order of the list matters.

## step: too-many

How many merges should there be? Ask for far more than the text can give, and look at what happens.

Train with 100 merges and store the result in `all_merges`.

```python starter
all_merges = ...
print(len(all_merges), "merges")
print(all_merges[15:18])
print(all_merges[-1])
```

```python solution
all_merges = train(text, 100)
print(len(all_merges), "merges")
print(all_merges[15:18])
print(all_merges[-1])
```

```python check
_need("all_merges")
assert isinstance(all_merges, list), "`all_merges` should be the list that `train` returns: `train(text, 100)`."
assert len(all_merges) == 42, "`all_merges` should have 42 merges: that is all `train(text, 100)` can do with this text. Call it with `text` and 100."
assert all(isinstance(p, tuple) and len(p) == 2 for p in all_merges), "`all_merges` should be a list of pairs: `train(text, 100)`."
assert all_merges[0] == ("e", "r") and all_merges[-1][0] + all_merges[-1][1] == text, "`all_merges` should start with `(\"e\", \"r\")` and end with a pair that makes up the whole text: `train(text, 100)`."
```

- hint: `train` takes the text and the number of merges.
- hint: `all_merges = train(text, 100)`

> success: Only 42 merges, not 100: after the last one the whole text is a single token and no pair is left. The second line shows merges 16, 17 and 18. Merge 16 makes `tall`. From merge 17 on, the best pair appears only once, and the merges glue whole words together. That is learning the text by heart, and it is of no use for any other text.

## step: vocabulary

So 16 merges it is for this text: every one of them is a pair that appears at least twice.

The **vocabulary** of the tokenizer is every token it can produce. It starts with the single characters of the text, in alphabetical order, and each merge adds one new token: the two halves of the pair joined.

`merges` and the start of `vocab` are written. Add the new token of every merge to `vocab`, in order.

```python starter
merges = train(text, 16)
vocab = sorted(set(text))
for pair in merges:
    ...
print(vocab)
print(len(vocab), "tokens")
```

```python solution
merges = train(text, 16)
vocab = sorted(set(text))
for pair in merges:
    vocab.append(pair[0] + pair[1])
print(vocab)
print(len(vocab), "tokens")
```

```python check
_need("merges", "vocab")
assert isinstance(vocab, list), "`vocab` should be a list that starts as `sorted(set(text))`."
assert len(vocab) == 28, "`vocab` should have 28 tokens: 12 characters and one new token for each of the 16 merges. Inside the loop: `vocab.append(pair[0] + pair[1])`. Run the step again from the top if you added tokens twice."
assert vocab[:12] == sorted(set(text)), "`vocab` should start with the 12 characters of the text: keep the line `vocab = sorted(set(text))`."
assert all(isinstance(t, str) for t in vocab), "Every token in `vocab` should be a string. Add the two halves joined, not the pair: `vocab.append(pair[0] + pair[1])`."
assert vocab[12:] == [p[0] + p[1] for p in merges], "After the characters, `vocab` should have the new token of each merge, in order: `vocab.append(pair[0] + pair[1])`."
```

- hint: The new token of a merge is `pair[0] + pair[1]`. Add it to the end of `vocab`.
- hint: `vocab.append(pair[0] + pair[1])`

> success: 28 tokens. After the 12 characters come `er`, `lo`, `low`, `est`, `new`, `wid`, `old`, `tall` and the steps that led to them. Nobody told the tokenizer what a word or an ending is. It found them by counting.

## recap

You trained a tokenizer. `train` repeats three lines: pick the most frequent pair with `best_pair`, `merge` it, record it. A fixed rule decides ties, so the same text always gives the same merges.

Training leaves you with two things:

- **the merges**, an ordered list of pairs. Later merges build on earlier ones.
- **the vocabulary**, which follows from the merges: the starting characters, plus one new token for each merge.

The number of merges is yours to choose. Too few, and the tokens stay small and the sequences long. Too many for the text, and the tokenizer learns the text by heart. Real tokenizers make tens of thousands of merges, on a text so large that even the last pair merged still appears many times.

Next: use the merges to encode text the tokenizer has never seen.
