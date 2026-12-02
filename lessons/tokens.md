---
title: Text becomes tokens
summary: Cut a sentence into pieces and give every piece a number, the way a language model reads text.
minutes: 6
level: Beginner
concepts: tokens, vocabulary, encode, decode
---

A language model never sees letters. Before anything else happens, the text is cut into pieces called **tokens**, and every token is replaced by a number. Real models use pieces of words. Here a token is a whole word, which is enough to see how it works.

In this lesson you build a tiny tokenizer: a vocabulary, a function that turns text into numbers, and one that turns the numbers back into text.

```python setup
text = "the cat sat on the mat"
```

## step: split

The sentence is in `text`. Cut it into words: `text.split()` gives a list of the pieces between the spaces.

```python starter
words = ...
print(words)
```

```python solution
words = text.split()
print(words)
```

```python check
_need("words")
assert isinstance(words, list), "`words` should be a list. `text.split()` gives one."
assert words == text.split(), "`words` should be the six words of the sentence, in order. Try `text.split()`."
```

- hint: A string has a method that cuts it at the spaces.
- hint: `words = text.split()`

> success: Six words, but "the" is there twice. A model needs each *different* word only once.

## step: vocabulary

The **vocabulary** is the list of all the different tokens a model knows. Build it from `words`: `set(words)` removes the duplicates, and `sorted(...)` puts the result in alphabetical order, so the list is the same every time.

```python starter
vocab = ...
print(vocab)
```

```python solution
vocab = sorted(set(words))
print(vocab)
```

```python check
_need("vocab")
assert isinstance(vocab, list), "`vocab` should be a list. `sorted(...)` gives one."
assert len(vocab) == len(set(words)), "`vocab` should have each word once: 5 words. `set(words)` drops the second \"the\"."
assert vocab == sorted(set(words)), "`vocab` should be in alphabetical order. Use `sorted(set(words))`."
```

- hint: `set(words)` keeps one of each word, but in no particular order.
- hint: `vocab = sorted(set(words))`

> success: Five tokens: `cat`, `mat`, `on`, `sat`, `the`. The vocabulary of GPT-2 has 50,257.

## step: ids

Every token gets a number: its position in the vocabulary. Make a dictionary `word_to_id` that maps each word to that number, so that `word_to_id["cat"]` is `0`.

`enumerate(vocab)` gives pairs of a position and a word.

```python starter
word_to_id = {}
for i, word in enumerate(vocab):
    ...
print(word_to_id)
```

```python solution
word_to_id = {}
for i, word in enumerate(vocab):
    word_to_id[word] = i
print(word_to_id)
```

```python check
_need("word_to_id")
assert isinstance(word_to_id, dict), "`word_to_id` should be a dictionary."
assert set(word_to_id) == set(vocab), "`word_to_id` should have one entry for every word in `vocab`. Inside the loop: `word_to_id[word] = i`."
assert all(word_to_id[w] == i for i, w in enumerate(vocab)), "Each word should map to its position in `vocab`, so `word_to_id[\"cat\"]` is 0. Inside the loop: `word_to_id[word] = i`."
```

- hint: Inside the loop, store the position `i` under the key `word`.
- hint: `word_to_id[word] = i`

## step: encode

Now the first half of the tokenizer. Write `encode(text)`: it splits the text into words and returns the list of their ids.

```python starter
def encode(text):
    ids = []
    for word in text.split():
        ...
    return ids

print(encode("the cat sat"))
```

```python solution
def encode(text):
    ids = []
    for word in text.split():
        ids.append(word_to_id[word])
    return ids

print(encode("the cat sat"))
```

```python check
_need("encode")
assert callable(encode), "`encode` should be a function: `def encode(text):`."
assert encode("the cat sat") == [word_to_id["the"], word_to_id["cat"], word_to_id["sat"]], "`encode(\"the cat sat\")` should be `[4, 0, 3]`: the id of each word, in order. Append `word_to_id[word]` to `ids`."
assert encode("mat on mat") == [word_to_id["mat"], word_to_id["on"], word_to_id["mat"]], "`encode` should work for any sentence made of words from the vocabulary, not for one sentence only."
assert encode("") == [], "`encode(\"\")` should be an empty list."
```

- hint: Look each word up in `word_to_id` and add the result to `ids`.
- hint: `ids.append(word_to_id[word])`

> success: `[4, 0, 3]` is what the model gets instead of "the cat sat". Everything it does from here on is arithmetic on numbers like these.

## step: decode

The model answers in numbers too, so the tokenizer needs a way back. Write `decode(ids)`: it looks each id up in `vocab` and joins the words with spaces.

`" ".join(words)` glues a list of words together.

```python starter
def decode(ids):
    words = []
    for i in ids:
        ...
    return " ".join(words)

print(decode([4, 0, 3]))
```

```python solution
def decode(ids):
    words = []
    for i in ids:
        words.append(vocab[i])
    return " ".join(words)

print(decode([4, 0, 3]))
```

```python check
_need("decode", "encode")
assert callable(decode), "`decode` should be a function: `def decode(ids):`."
assert decode([4, 0, 3]) == "the cat sat", "`decode([4, 0, 3])` should be \"the cat sat\". Append `vocab[i]` to `words`."
assert decode(encode("on the mat")) == "on the mat", "Decoding what `encode` produced should give the text back."
assert decode([]) == "", "`decode([])` should be an empty string."
```

- hint: `vocab[i]` is the word with the id `i`.
- hint: `words.append(vocab[i])`

> success: Text in, numbers out, and back again without losing anything.

## recap

You built a tokenizer: a **vocabulary** of the different tokens, `encode` to turn text into ids, and `decode` to turn ids back into text.

Real tokenizers differ in one way that matters. Their tokens are pieces of words, such as `token`, `iz` and `ation`, so a word the tokenizer has never seen can still be written with pieces it knows. Yours cannot do that: `encode("the bird sat")` stops with a `KeyError`, because "bird" is not in the vocabulary.

Next: what a model does with the numbers to choose the next word.
