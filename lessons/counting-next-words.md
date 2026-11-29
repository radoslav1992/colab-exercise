---
title: A model that counts
summary: Build the simplest language model there is: count which word follows which, then write with it.
minutes: 8
level: Beginner
concepts: bigram, probabilities, greedy generation
---

A language model answers one question: **given the text so far, which token comes next?** A large model answers it with billions of numbers. The oldest kind answers it by counting.

In this lesson you count, in a small text, how often each word follows each other word. Those counts become probabilities, and the probabilities become a model that writes.

```python setup
corpus = "the cat sat on the mat . the cat sat on the rug . the dog ate the fish ."
words = corpus.split()
```

## step: pairs

The text is already split into `words`. Make `pairs`: a list of every word together with the word that follows it, like `("the", "cat")`.

`zip(words, words[1:])` walks through the list and the list shifted by one at the same time.

```python starter
pairs = ...
print(pairs[:4])
```

```python solution
pairs = list(zip(words, words[1:]))
print(pairs[:4])
```

```python check
_need("pairs")
assert isinstance(pairs, list), "`pairs` should be a list. Wrap the zip in `list(...)`."
assert [tuple(p) for p in pairs] == list(zip(words, words[1:])), "`pairs` should hold each word with the one after it: `list(zip(words, words[1:]))`."
```

- hint: `words[1:]` is the list without its first word, so its first entry is the word after `words[0]`.
- hint: `pairs = list(zip(words, words[1:]))`

> success: One pair fewer than there are words: the last word has nothing after it.

## step: counts

Count the pairs. `counts` is a dictionary of dictionaries: `counts["the"]["cat"]` is how often "cat" follows "the".

The loop creates the inner dictionary the first time a word is seen. Fill in the line that adds one to the count. `d.get(key, 0)` gives the value for `key`, or `0` if there is none yet.

```python starter
counts = {}
for word, nxt in pairs:
    if word not in counts:
        counts[word] = {}
    counts[word][nxt] = ...
print(counts["the"])
```

```python solution
counts = {}
for word, nxt in pairs:
    if word not in counts:
        counts[word] = {}
    counts[word][nxt] = counts[word].get(nxt, 0) + 1
print(counts["the"])
```

```python check
_need("counts")
assert isinstance(counts, dict), "`counts` should be a dictionary."
_expected = {}
for _w, _n in zip(words, words[1:]):
    _expected.setdefault(_w, {})
    _expected[_w][_n] = _expected[_w].get(_n, 0) + 1
assert set(counts) == set(_expected), "`counts` should have an entry for every word that has a word after it."
assert all(isinstance(v, dict) for v in counts.values()), "Each entry of `counts` should be a dictionary of next words."
assert counts.get("the", {}).get("cat") == 2, "`counts[\"the\"][\"cat\"]` should be 2: \"the cat\" is in the text twice. The line is `counts[word][nxt] = counts[word].get(nxt, 0) + 1`."
assert counts == _expected, "Some counts are off. Each time a pair is seen, its count goes up by one: `counts[word].get(nxt, 0) + 1`."
```

- hint: The new count is the old count plus one, and the old count is 0 if the pair is new.
- hint: `counts[word][nxt] = counts[word].get(nxt, 0) + 1`

> success: After "the", the text has "cat" twice and "mat", "rug", "dog" and "fish" once each.

## step: probabilities

Counts become probabilities by dividing by their total. Write `next_word_probs(word)`: it returns a dictionary with the probability of each word that can follow `word`.

For "the", the total is 6, so "cat" gets 2 / 6.

```python starter
def next_word_probs(word):
    following = counts[word]
    total = sum(following.values())
    probs = {}
    for nxt, count in following.items():
        probs[nxt] = ...
    return probs

print(next_word_probs("the"))
```

```python solution
def next_word_probs(word):
    following = counts[word]
    total = sum(following.values())
    probs = {}
    for nxt, count in following.items():
        probs[nxt] = count / total
    return probs

print(next_word_probs("the"))
```

```python check
_need("next_word_probs")
assert callable(next_word_probs), "`next_word_probs` should be a function."
_p = next_word_probs("the")
assert isinstance(_p, dict), "`next_word_probs(\"the\")` should return a dictionary."
assert set(_p) == set(counts["the"]), "The result should have one entry for each word that follows \"the\"."
assert all(isinstance(v, float) for v in _p.values()), "Each probability is a count divided by the total: `count / total`."
assert abs(sum(_p.values()) - 1) < 1e-9, "The probabilities should add up to 1. Divide each count by `total`."
assert abs(_p["cat"] - 2 / 6) < 1e-9, "The probability of \"cat\" after \"the\" should be 2 / 6. Use `count / total`."
assert next_word_probs("cat") == {"sat": 1.0}, "After \"cat\" there is only \"sat\", so its probability should be 1.0."
```

- hint: A probability is this word's count divided by the count of all words that follow.
- hint: `probs[nxt] = count / total`

> success: This table of probabilities *is* the model. It is called a **bigram model**, because it looks at pairs of words.

## step: predict

Use the model. Write `predict(word)`: it returns the most likely next word.

`max(probs, key=probs.get)` gives the key of a dictionary that has the largest value.

```python starter
def predict(word):
    probs = next_word_probs(word)
    return ...

print(predict("the"))
```

```python solution
def predict(word):
    probs = next_word_probs(word)
    return max(probs, key=probs.get)

print(predict("the"))
```

```python check
_need("predict")
assert callable(predict), "`predict` should be a function."
assert isinstance(predict("the"), str), "`predict` should return a word. Use `max(probs, key=probs.get)`."
assert predict("the") == "cat", "`predict(\"the\")` should be \"cat\", the word that follows \"the\" most often. Use `max(probs, key=probs.get)`."
assert predict("on") == "the" and predict("dog") == "ate", "`predict` should work for every word: after \"on\" comes \"the\", after \"dog\" comes \"ate\"."
```

- hint: You want the key of `probs` with the largest value.
- hint: `return max(probs, key=probs.get)`

## step: generate

A model writes by predicting a word, adding it to the text, and predicting again from there. Write `generate(start, n)`: it starts with the word `start`, adds `n` predicted words, and returns the text.

```python starter
def generate(start, n):
    out = [start]
    for _ in range(n):
        ...
    return " ".join(out)

print(generate("the", 8))
```

```python solution
def generate(start, n):
    out = [start]
    for _ in range(n):
        out.append(predict(out[-1]))
    return " ".join(out)

print(generate("the", 8))
```

```python check
_need("generate")
assert callable(generate), "`generate` should be a function."
assert generate("the", 0) == "the", "`generate(\"the\", 0)` adds no words, so it should be \"the\"."
assert generate("dog", 2) == "dog ate the", "`generate(\"dog\", 2)` should be \"dog ate the\". Each turn of the loop appends `predict(out[-1])`, the word predicted from the last one."
assert generate("the", 5) == "the cat sat on the cat", "`generate(\"the\", 5)` should be \"the cat sat on the cat\". Append `predict(out[-1])` in the loop."
```

- hint: `out[-1]` is the last word so far. Predict from it and append the result.
- hint: `out.append(predict(out[-1]))`

> success: "the cat sat on the cat sat on the": it goes round in a circle. Always taking the most likely word does that. The fix is to choose with some randomness, which comes two lessons from now.

## recap

You built a language model from nothing but counting:

- **pairs** of neighbouring words,
- **counts** of each pair,
- counts divided by their total: **probabilities** of the next word,
- **predict** the most likely word, and repeat it to **generate** text.

A large language model does the same job, "which token comes next?", with two differences. It looks at thousands of tokens of context where yours looks at one word. And it does not store a table of counts: it computes a score for every token of its vocabulary. Turning those scores into probabilities is the next lesson.
