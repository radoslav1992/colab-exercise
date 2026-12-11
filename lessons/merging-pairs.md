---
title: Merging a pair
summary: Replace the most frequent pair by one new token everywhere in the text, and watch the sequence get shorter.
minutes: 8
level: Intermediate
concepts: byte-pair encoding, merge, tokens
---

Byte-pair encoding repeats one move: find the pair of neighbouring tokens that appears most often, and replace it by a single new token. You did the counting in the last lesson. This lesson is the replacing, called a **merge**.

The setup has the training text, its tokens (one for each character), the function `count_pairs` from the last lesson, and its result: `pair` is the most frequent pair, `e` followed by `r`.

You write the function `merge`, use it on the text, and then do a second round by hand to see what changes.

```python setup
from collections import Counter

text = "low lower lowest new newer newest wide wider widest old older tall taller"
tokens = list(text)

def count_pairs(tokens):
    return Counter(zip(tokens, tokens[1:]))

counts = count_pairs(tokens)
pair = max(counts, key=counts.get)
```

## step: new-token

A merge needs a new token to put in place of the pair. It is the two halves joined into one string. `pair[0]` is the first half and `pair[1]` the second, and `+` joins two strings.

Make `new_token` from `pair`.

```python starter
print(pair, counts[pair])
new_token = ...
print(new_token)
```

```python solution
print(pair, counts[pair])
new_token = pair[0] + pair[1]
print(new_token)
```

```python check
_need("new_token")
assert isinstance(new_token, str), "`new_token` should be one string, not a pair: `pair[0] + pair[1]`."
assert new_token == pair[0] + pair[1], "`new_token` should be the two halves of `pair` joined, \"er\": `pair[0] + pair[1]`."
```

- hint: Join the two halves with `+`.
- hint: `new_token = pair[0] + pair[1]`

> success: `er` is the new token. So far it is only a string. The text still has `e` and `r` as two tokens.

## step: merge

Write `merge(tokens, pair, new_token)`. It returns a new list in which every occurrence of the pair is replaced by `new_token`.

The function walks through the tokens with a position `i`:

- If the tokens at `i` and `i + 1` are the pair, it adds `new_token` to the output and moves on by two, past both halves.
- If not, it copies the token at `i` and moves on by one.

`tokens[i:i + 2]` is the list of the two tokens that start at position `i`. At the very end it has only one token, so the comparison never reads past the end.

The second case is written for you. Fill in the first.

```python starter
def merge(tokens, pair, new_token):
    out = []
    i = 0
    while i < len(tokens):
        if tokens[i:i + 2] == list(pair):
            out.append(...)
            i += ...
        else:
            out.append(tokens[i])
            i += 1
    return out

print(merge(["l", "o", "w", "e", "r"], ("e", "r"), "er"))
```

```python solution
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

print(merge(["l", "o", "w", "e", "r"], ("e", "r"), "er"))
```

```python check
_need("merge")
assert callable(merge), "`merge` should be a function: `def merge(tokens, pair, new_token):`."
_given = ["l", "o", "w", "e", "r"]
_out = merge(_given, ("e", "r"), "er")
assert isinstance(_out, list), "`merge` should return the list `out`."
assert "er" in _out, "When the pair is found, the new token goes into the output: `out.append(new_token)`."
assert _out == ["l", "o", "w", "er"], "`merge([\"l\", \"o\", \"w\", \"e\", \"r\"], (\"e\", \"r\"), \"er\")` should be `[\"l\", \"o\", \"w\", \"er\"]`. After a match, move past both halves of the pair: `i += 2`."
assert _given == ["l", "o", "w", "e", "r"], "`merge` should not change the list it is given. Build the result in `out`."
assert merge(["x", "y"], ("x", "y"), "Z") == ["Z"], "`merge` should put in the `new_token` it is given: `out.append(new_token)`."
assert merge(list("abab"), ("a", "b"), "ab") == ["ab", "ab"], "`merge` should replace every occurrence of the pair, not only the first."
assert merge(list("aaa"), ("a", "a"), "aa") == ["aa", "a"], "`merge(list(\"aaa\"), (\"a\", \"a\"), \"aa\")` should be `[\"aa\", \"a\"]`: a token that is already merged cannot be used again. After a match: `i += 2`."
assert merge(list("abc"), ("c", "a"), "ca") == ["a", "b", "c"], "When the pair does not appear, `merge` should return the tokens unchanged."
assert merge(["lo", "w", " ", "lo", "w"], ("lo", "w"), "low") == ["low", " ", "low"], "`merge` should work for any tokens, also for tokens longer than one letter."
```

- hint: On a match, one token goes into `out` in place of two: the new one.
- hint: `out.append(new_token)` and then `i += 2`

> success: Five tokens went in and four came out: `e` and `r` are now the single token `er`.

## step: overlap

What happens when the matches overlap? In the letters of "hmmm", the pair `m m` appears twice according to `count_pairs`: at positions 1 and 2, and at positions 2 and 3. The two share the middle `m`.

Before you run anything, work out what `merge` returns here. Go through the letters from the left, as the function does. Write your answer as a list in `expected`.

```python starter
print(count_pairs(list("hmmm"))[("m", "m")])
expected = ...
result = merge(list("hmmm"), ("m", "m"), "mm")
print(result)
print(expected == result)
```

```python solution
print(count_pairs(list("hmmm"))[("m", "m")])
expected = ["h", "mm", "m"]
result = merge(list("hmmm"), ("m", "m"), "mm")
print(result)
print(expected == result)
```

```python check
_need("expected")
assert isinstance(expected, list), "`expected` should be a list of tokens, such as `[\"h\", \"m\", \"m\", \"m\"]` with the merge done."
assert "".join(str(t) for t in expected) == "hmmm", "The tokens in `expected` should still spell \"hmmm\" when joined. A merge never adds or removes letters."
assert expected == ["h", "mm", "m"], "From the left: `h` is copied. Then `m`, `m` match and become `mm`, and the walk goes on after both. One `m` is left over. So `expected` is `[\"h\", \"mm\", \"m\"]`."
```

- hint: After a match the function jumps past both tokens, so the middle `m` is used only once.
- hint: `expected = ["h", "mm", "m"]`

> success: Counted twice, merged once. The matches never overlap, because the walk goes from left to right and jumps past every match.

## step: apply

Now use `merge` on the training text. Replace `pair` by `new_token` in `tokens`, and store the result in `merged`.

```python starter
merged = ...
print(merged[:16])
print(len(tokens), "tokens before,", len(merged), "after")
```

```python solution
merged = merge(tokens, pair, new_token)
print(merged[:16])
print(len(tokens), "tokens before,", len(merged), "after")
```

```python check
_need("merged")
assert isinstance(merged, list), "`merged` should be the list that `merge` returns: `merge(tokens, pair, new_token)`."
assert tokens == list(text), "Leave `tokens` as it was, and store the result in `merged`."
assert "".join(str(t) for t in merged) == text, "Joined together, the tokens in `merged` should still be the text. Use `merge(tokens, pair, new_token)`."
assert merged.count("er") == 5 and len(merged) == 68, "`merged` should have the token \"er\" 5 times and be 68 tokens long: `merge(tokens, pair, new_token)`."
```

- hint: Call `merge` with the three names you have: `tokens`, `pair` and `new_token`.
- hint: `merged = merge(tokens, pair, new_token)`

> success: 73 tokens became 68. The pair appeared 5 times, and every merge saves one token. The text itself is unchanged: join the tokens and it is all there.

## step: again

Do a second round on the new list. Count the pairs in `merged` (that line is written), take the most frequent one as `pair2`, and merge it to get `merged2`.

`max(counts2, key=counts2.get)` gives the pair with the highest count, as in the last lesson.

```python starter
counts2 = count_pairs(merged)
pair2 = ...
merged2 = ...
print(pair2, counts2[pair2])
print(merged2[:14])
print(len(merged2), "tokens")
```

```python solution
counts2 = count_pairs(merged)
pair2 = max(counts2, key=counts2.get)
merged2 = merge(merged, pair2, pair2[0] + pair2[1])
print(pair2, counts2[pair2])
print(merged2[:14])
print(len(merged2), "tokens")
```

```python check
_need("counts2", "pair2", "merged2")
assert isinstance(pair2, tuple) and len(pair2) == 2, "`pair2` should be a pair: `max(counts2, key=counts2.get)`."
assert pair2 == ("er", " "), "`pair2` should be the most frequent pair in `merged`, which is `(\"er\", \" \")`. Use `max(counts2, key=counts2.get)`."
assert isinstance(merged2, list), "`merged2` should be a list of tokens: `merge(merged, pair2, pair2[0] + pair2[1])`."
assert "".join(str(t) for t in merged2) == text, "Joined together, the tokens in `merged2` should still be the text. The new token is `pair2[0] + pair2[1]`."
assert merged2.count("er ") == 4 and len(merged2) == 64, "`merged2` should have the token \"er \" (with the space) 4 times and be 64 tokens long. Merge in `merged`, not in `tokens`: `merge(merged, pair2, pair2[0] + pair2[1])`."
```

- hint: Start from `merged`, the result of the first round, not from `tokens`.
- hint: `pair2 = max(counts2, key=counts2.get)` and `merged2 = merge(merged, pair2, pair2[0] + pair2[1])`

> success: The winner is `er` followed by a space, 4 times. One half of this pair is the token you made a moment ago, so the new token `er ` is three characters long. This is how tokens grow.

## recap

You wrote `merge`: it walks through the tokens from left to right and replaces every occurrence of a pair by one new token, jumping past each match so that no token is used twice. One merge made the text 5 tokens shorter, and a second one 4 more.

Two things to keep in mind. A merged token can be part of a later pair, so tokens of three, four and more characters appear. And the space is a character like any other here, so it was merged too: `er ` says that `er` usually ends a word in this text. Real tokenizers handle spaces with more care, as the last lesson of this track explains.

Next: repeat the two moves in a loop, and you have trained a tokenizer.
