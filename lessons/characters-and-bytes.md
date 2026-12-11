---
title: Characters and bytes
summary: Turn text into numbers one character or one byte at a time, and see why tokens that small are costly.
minutes: 8
level: Intermediate
concepts: characters, ord and chr, UTF-8, bytes
---

A tokenizer cuts text into pieces called **tokens** and gives every piece a number, because a language model works on numbers only. In the lesson *Text becomes tokens* a token was a whole word. That tokenizer stops with an error at the first word it has never seen.

This track builds the method that the tokenizers of GPT-style models use: **byte-pair encoding**. It starts at the other end from words, with the smallest pieces a text has.

In this lesson you look at those smallest pieces. You turn a sentence into characters, then into bytes, and write a tokenizer that can never meet an unknown word. Then you count what that costs.

```python setup
text = "the café has lower prices"
face = "🙂"
```

## step: characters

To Python, a string is a sequence of characters. `list("tea")` gives them one by one: `["t", "e", "a"]`.

Cut `text` into its characters.

```python starter
chars = ...
print(chars)
print(len(chars), "characters")
```

```python solution
chars = list(text)
print(chars)
print(len(chars), "characters")
```

```python check
_need("chars")
assert isinstance(chars, list), "`chars` should be a list. `list(text)` gives one."
assert len(chars) == len(text), "`chars` should have one entry for every character of `text`, spaces included: 25 of them. Use `list(text)`, not `text.split()`."
assert chars == list(text), "`chars` should be the characters of `text`, in order: `list(text)`."
```

- hint: `list(...)` around a string gives a list of its characters.
- hint: `chars = list(text)`

> success: 25 characters for five words. The spaces are characters too, and so is the `é`.

## step: code-points

Every character has a number. `ord("a")` is `97` and `ord("b")` is `98`.

Make `codes`: the number of every character in `chars`, in order.

```python starter
codes = [... for c in chars]
print(codes)
```

```python solution
codes = [ord(c) for c in chars]
print(codes)
```

```python check
_need("codes")
assert isinstance(codes, list), "`codes` should be a list: `[ord(c) for c in chars]`."
assert len(codes) == len(chars), "`codes` should have one number for every character in `chars`."
assert all(isinstance(n, int) for n in codes), "Every entry of `codes` should be a number. `ord(c)` gives the number of the character `c`."
assert codes == [ord(c) for c in chars], "`codes` should be `ord(c)` for every character `c` in `chars`."
```

- hint: `ord(c)` is the number of the character `c`.
- hint: `codes = [ord(c) for c in chars]`

> success: The letters a to z are the numbers 97 to 122, and a space is 32. The `é` is 233, outside that small range.

## step: back-to-text

`chr` is the opposite of `ord`: `chr(97)` is `"a"`.

Turn `codes` back into the sentence. Make the list `letters` with `chr`; the next line joins the letters into one string.

```python starter
letters = [... for n in codes]
restored = "".join(letters)
print(restored)
```

```python solution
letters = [chr(n) for n in codes]
restored = "".join(letters)
print(restored)
```

```python check
_need("restored")
assert isinstance(restored, str), "`restored` should be a string: `\"\".join(letters)`."
assert restored == text, "`restored` should be the sentence in `text` again. Use `chr(n)` for every number `n` in `codes`."
```

- hint: `chr(n)` is the character with the number `n`.
- hint: `letters = [chr(n) for n in codes]`

> success: `ord` one way and `chr` back: that is a tokenizer whose tokens are characters. It can write any word, known or not.

## step: bytes

A character tokenizer needs an id for every character anyone might type, and there are many. `ord(face)` is 128578, and Unicode, the table that `ord` looks in, lists more than 150,000 characters. A model would almost never see most of them.

Computers store text in a smaller unit. In UTF-8, the usual way to store text, a character becomes one to four **bytes**, and a byte is a number from 0 to 255. `"ñ".encode("utf-8")` gives the bytes of a string, and `list(...)` shows them as numbers:

```python
list("ñ".encode("utf-8"))   # [195, 177]
```

Write `encode(text)`: it returns the list of byte values of any text.

```python starter
def encode(text):
    return ...

print(encode("cafe"))
print(encode("café"))
print(encode(face))
```

```python solution
def encode(text):
    return list(text.encode("utf-8"))

print(encode("cafe"))
print(encode("café"))
print(encode(face))
```

```python check
_need("encode")
assert callable(encode), "`encode` should be a function: `def encode(text):`."
assert isinstance(encode("hi"), list), "`encode` should return a list of numbers. Put `list(...)` around `text.encode(\"utf-8\")`."
assert all(isinstance(n, int) for n in encode("hi")), "`encode` should return numbers: `list(text.encode(\"utf-8\"))`."
assert encode("hi") == [104, 105], "`encode(\"hi\")` should be `[104, 105]`, one byte for each letter: `list(text.encode(\"utf-8\"))`."
assert encode("é") == [195, 169], "`encode(\"é\")` should be `[195, 169]`: this letter takes two bytes. `ord` gives one number for a character; use `text.encode(\"utf-8\")` instead."
assert encode(face) == [240, 159, 153, 130], "`encode(face)` should be the four bytes `[240, 159, 153, 130]`. Use the argument: `list(text.encode(\"utf-8\"))`."
assert encode("") == [], "`encode(\"\")` should be an empty list."
```

- hint: `text.encode("utf-8")` gives the bytes. `list(...)` turns them into a list of numbers.
- hint: `return list(text.encode("utf-8"))`

> success: An `e` is one byte, 101. The `é` is two, 195 and 169, and the face is four. No number is larger than 255, whatever the text.

## step: decode

Now the way back. `bytes([104, 105])` turns a list of numbers into bytes again, and `.decode("utf-8")` reads bytes as text:

```python
bytes([104, 105]).decode("utf-8")   # "hi"
```

Write `decode(ids)`: it returns the text for a list of byte values.

```python starter
def decode(ids):
    return ...

print(decode([99, 97, 102, 195, 169]))
print(decode(encode(text)))
```

```python solution
def decode(ids):
    return bytes(ids).decode("utf-8")

print(decode([99, 97, 102, 195, 169]))
print(decode(encode(text)))
```

```python check
_need("decode", "encode")
assert callable(decode), "`decode` should be a function: `def decode(ids):`."
assert isinstance(decode([104, 105]), str), "`decode` should return a string: `bytes(ids).decode(\"utf-8\")`."
assert decode([104, 105]) == "hi", "`decode([104, 105])` should be \"hi\". Use `bytes(ids).decode(\"utf-8\")`."
assert decode([99, 97, 102, 195, 169]) == "café", "`decode([99, 97, 102, 195, 169])` should be \"café\". The last two bytes are one letter together, so `chr` on each number does not work: use `bytes(ids).decode(\"utf-8\")`."
assert decode(encode(text)) == text, "Decoding what `encode` produced should give the text back."
assert decode(encode(face)) == face, "`decode` should work for any text, also for `face`, which is four bytes."
assert decode([]) == "", "`decode([])` should be an empty string."
```

- hint: First make bytes out of the list with `bytes(ids)`, then read them as text.
- hint: `return bytes(ids).decode("utf-8")`

> success: This is a complete tokenizer with a vocabulary of only 256 tokens. It handles every word in every language, and never fails on a new one.

## step: lengths

So why not stop here? Count how many tokens the same sentence becomes with three kinds of token.

`n_words` is there already. Add `n_chars`, the number of characters in `text`, and `n_bytes`, the number of bytes that `encode` gives.

```python starter
n_words = len(text.split())
n_chars = ...
n_bytes = ...
print(n_words, "words,", n_chars, "characters,", n_bytes, "bytes")
```

```python solution
n_words = len(text.split())
n_chars = len(text)
n_bytes = len(encode(text))
print(n_words, "words,", n_chars, "characters,", n_bytes, "bytes")
```

```python check
_need("n_words", "n_chars", "n_bytes")
assert isinstance(n_chars, int), "`n_chars` should be a number: `len(text)`."
assert isinstance(n_bytes, int), "`n_bytes` should be a number: `len(encode(text))`."
assert n_chars == len(text), "`n_chars` should be the number of characters in `text`: `len(text)`, which is 25."
assert n_bytes == len(text.encode("utf-8")), "`n_bytes` should be the number of bytes: `len(encode(text))`, which is 26. The `é` counts twice."
```

- hint: `len(text)` counts characters. `len(encode(text))` counts bytes.
- hint: `n_chars = len(text)` and `n_bytes = len(encode(text))`

> success: 5 words, but 25 characters and 26 bytes. As bytes, the sentence is about five times as long as it is in words.

## recap

You wrote two tokenizers with very small tokens. With **characters**, `ord` gives the number and `chr` gives the character back. With **bytes**, `text.encode("utf-8")` gives numbers from 0 to 255, and a letter such as `é` or a face takes several of them.

The two ends of the scale have opposite problems:

- **Words**: short sequences, but a vocabulary without end, and an error at every new word.
- **Bytes**: 256 tokens and never an error, but long sequences. A model does work for every token and can only read a limited number of them at a time. And one byte on its own means very little.

Real tokenizers sit in between. They start from bytes, as you did here, and glue together the pieces that often appear side by side, so that `low` or `er` becomes one token.

Next: find out which neighbours appear together most often.
