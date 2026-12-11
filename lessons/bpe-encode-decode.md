---
title: Encoding with the learned merges
summary: Apply the learned merges to new text, join the pieces back, and see an unknown word split into parts the tokenizer knows.
minutes: 9
level: Intermediate
concepts: byte-pair encoding, encode, decode, subwords
---

Training gave you a list of merges. Now you use it. To **encode** a text, start from its characters and apply every merge, in the order in which it was learned. To **decode**, join the pieces back together.

The setup holds everything from the earlier lessons of this track: the training text, `count_pairs`, `merge` and `train`. It has already trained a tokenizer with 16 merges. `merges` is the ordered list of pairs, and `vocab` is the vocabulary: the 12 characters of the training text, followed by the 16 tokens the merges made.

You write `encode` and `decode`, try them on words that were never in the training text, and count how much shorter the token sequences are than the characters.

```python setup
from collections import Counter

text = "low lower lowest new newer newest wide wider widest old older tall taller"
sentence = "the oldest tower is taller and wider"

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

def train(text, num_merges):
    tokens = list(text)
    merges = []
    for step in range(num_merges):
        counts = count_pairs(tokens)
        if not counts:
            break
        pair = max(counts, key=counts.get)
        tokens = merge(tokens, pair, pair[0] + pair[1])
        merges.append(pair)
    return merges

merges = train(text, 16)
vocab = sorted(set(text)) + [a + b for a, b in merges]
```

## step: encode

Write `encode(text)`. It starts from the characters of the text, as training did. Then it goes through `merges` from the first pair to the last, and applies each one with `merge`. The new token of a pair is its two halves joined: `pair[0] + pair[1]`.

The order matters. The pair `lo`, `w` can only be found after the merge of `l` and `o` has been applied.

```python starter
def encode(text):
    tokens = list(text)
    for pair in merges:
        tokens = ...
    return tokens

print(merges)
print(encode("lower"))
print(encode("lower and newer"))
```

```python solution
def encode(text):
    tokens = list(text)
    for pair in merges:
        tokens = merge(tokens, pair, pair[0] + pair[1])
    return tokens

print(merges)
print(encode("lower"))
print(encode("lower and newer"))
```

```python check
_need("encode")
assert callable(encode), "`encode` should be a function: `def encode(text):`."
_e = encode("lower")
assert isinstance(_e, list), "`encode` should return a list of tokens. Inside the loop: `tokens = merge(tokens, pair, pair[0] + pair[1])`."
assert all(isinstance(t, str) for t in _e), "Every token should be a string. The new token is the two halves joined: `merge(tokens, pair, pair[0] + pair[1])`."
assert "".join(_e) == "lower", "Joined together, the tokens of `encode(\"lower\")` should spell \"lower\". Inside the loop: `tokens = merge(tokens, pair, pair[0] + pair[1])`."
assert _e == ["low", "er"], "`encode(\"lower\")` should be `[\"low\", \"er\"]`. Apply every pair in `merges` to the result of the one before: `tokens = merge(tokens, pair, pair[0] + pair[1])`."
_t = list(text)
for _p in merges:
    _t = merge(_t, _p, _p[0] + _p[1])
assert encode(text) == _t, "`encode` should apply all the merges, in order, to the text it is given. For the training text that leaves 27 tokens."
assert encode("lower and newer") == ["low", "er ", "a", "n", "d", " ", "new", "er"], "`encode(\"lower and newer\")` should be `[\"low\", \"er \", \"a\", \"n\", \"d\", \" \", \"new\", \"er\"]`. Start from `list(text)` and apply every merge."
assert encode("") == [], "`encode(\"\")` should be an empty list."
```

- hint: Each round replaces `tokens` by the result of one `merge`, as in training. Only the pair is not chosen by counting now: it comes from the list.
- hint: `tokens = merge(tokens, pair, pair[0] + pair[1])`

> success: "lower" is two tokens, `low` and `er`. In the longer text the first `er` has its space attached, because `er` followed by a space was a merge of its own. "and" stays in single characters: the training text never had it.

## step: decode

The way back is short, because every token is a piece of the text itself, spaces included. `"".join(pieces)` glues a list of strings together with nothing in between.

Write `decode(tokens)`: it returns the text for a list of tokens.

```python starter
def decode(tokens):
    return ...

print(decode(["low", "er ", "wid", "er"]))
print(decode(encode(sentence)))
```

```python solution
def decode(tokens):
    return "".join(tokens)

print(decode(["low", "er ", "wid", "er"]))
print(decode(encode(sentence)))
```

```python check
_need("decode", "encode")
assert callable(decode), "`decode` should be a function: `def decode(tokens):`."
assert isinstance(decode(["low", "er"]), str), "`decode` should return one string: `\"\".join(tokens)`."
assert decode(["low", "er"]) == "lower", "`decode([\"low\", \"er\"])` should be \"lower\". Join with an empty string, not with a space: `\"\".join(tokens)`."
assert decode(["low", "er ", "wid", "er"]) == "lower wider", "`decode([\"low\", \"er \", \"wid\", \"er\"])` should be \"lower wider\". The space is inside the token `er `, so nothing has to be added: `\"\".join(tokens)`."
assert decode(encode(sentence)) == sentence, "Decoding what `encode` produced should give the text back."
assert decode(encode(text)) == text, "Decoding what `encode` produced should give the text back, for the training text too."
assert decode([]) == "", "`decode([])` should be an empty string."
```

- hint: The tokens already hold every character and every space. They only need gluing together.
- hint: `return "".join(tokens)`

> success: Text in, tokens out, and back again with nothing lost. That works for any text, because merging never throws a character away.

## step: unseen-word

"oldest" is not in the training text: it has "old" and "older", and "est" only at the end of other words. A word-level tokenizer would stop here with an error.

Encode "oldest" and store the result in `pieces`.

```python starter
print("oldest" in text)
pieces = ...
print(pieces)
print(encode("tallest"), encode("slowest"), encode("street"))
```

```python solution
print("oldest" in text)
pieces = encode("oldest")
print(pieces)
print(encode("tallest"), encode("slowest"), encode("street"))
```

```python check
_need("pieces")
assert isinstance(pieces, list), "`pieces` should be the list that `encode` returns: `encode(\"oldest\")`."
assert "".join(str(t) for t in pieces) == "oldest", "`pieces` should be the tokens of the word \"oldest\": `encode(\"oldest\")`."
assert pieces == ["old", "est"], "`pieces` should be `[\"old\", \"est\"]`, the result of `encode(\"oldest\")`."
```

- hint: Call `encode` with the word as a string.
- hint: `pieces = encode("oldest")`

> success: A new word, written with two pieces the tokenizer knows: `old` and `est`. "slowest" needs a single `s` in front. "street" has none of the learned pieces in it and falls back to six single characters. Text made of known characters never causes an error.

## step: lengths

How much shorter does a text get? `sentence` is a sentence the tokenizer has not seen. With characters as tokens, it has `n_chars` tokens. Count the tokens that `encode` makes of it, in `n_tokens`.

```python starter
n_chars = len(sentence)
n_tokens = ...
print(encode(sentence))
print(n_chars, "characters,", n_tokens, "tokens")
print(len(text), "characters,", len(encode(text)), "tokens in the training text")
```

```python solution
n_chars = len(sentence)
n_tokens = len(encode(sentence))
print(encode(sentence))
print(n_chars, "characters,", n_tokens, "tokens")
print(len(text), "characters,", len(encode(text)), "tokens in the training text")
```

```python check
_need("n_chars", "n_tokens")
assert isinstance(n_tokens, int), "`n_tokens` should be a number: `len(encode(sentence))`."
assert n_tokens == 21, "`n_tokens` should be the number of tokens in the encoded sentence, which is 21: `len(encode(sentence))`."
```

- hint: `encode(sentence)` is a list. `len` counts its entries.
- hint: `n_tokens = len(encode(sentence))`

> success: 36 characters became 21 tokens. The training text itself went from 73 to 27. The sentence gains less, because words such as "the" and "is" were never in the training text and stay in single characters.

## step: ids

A model needs numbers, not strings. As in a word-level tokenizer, the id of a token is its position in the vocabulary. The dictionary `token_to_id` maps each token in `vocab` to that position.

Write `encode_ids(text)`: it encodes the text and returns the id of each token.

```python starter
token_to_id = {token: i for i, token in enumerate(vocab)}

def encode_ids(text):
    return [... for token in encode(text)]

print(encode_ids("oldest"))
print(encode_ids("newer and taller"))
```

```python solution
token_to_id = {token: i for i, token in enumerate(vocab)}

def encode_ids(text):
    return [token_to_id[token] for token in encode(text)]

print(encode_ids("oldest"))
print(encode_ids("newer and taller"))
```

```python check
_need("token_to_id", "encode_ids")
assert callable(encode_ids), "`encode_ids` should be a function: `def encode_ids(text):`."
_ids = encode_ids("oldest")
assert isinstance(_ids, list) and all(isinstance(i, int) for i in _ids), "`encode_ids` should return a list of numbers: `[token_to_id[token] for token in encode(text)]`."
assert _ids == [vocab.index("old"), vocab.index("est")], "`encode_ids(\"oldest\")` should be `[24, 17]`: the positions of `old` and `est` in `vocab`. Look each token up: `token_to_id[token]`."
assert encode_ids("newer and taller") == [vocab.index(t) for t in encode("newer and taller")], "`encode_ids` should give the id of every token of the text it is given: `[token_to_id[token] for token in encode(text)]`."
assert encode_ids("") == [], "`encode_ids(\"\")` should be an empty list."
```

- hint: Look each token up in `token_to_id`.
- hint: `return [token_to_id[token] for token in encode(text)]`

> success: `[24, 17]` is "oldest" for a model: token 24 is `old` and token 17 is `est`. For the way back, `vocab[24]` gives the piece again.

## recap

You have built byte-pair encoding from start to finish: count the pairs, merge the most frequent one, repeat, and then apply the learned merges in the same order to any new text. A word the tokenizer has never seen is written with smaller pieces it knows, down to single characters if need be.

One gap is left. `encode_ids(sentence)` stops with a `KeyError`, because the letter `h` is not in the training text and so has no id. Real tokenizers differ from yours in three ways, and the first one closes this gap:

- **They start from bytes, not characters.** The first 256 ids are the 256 possible bytes, so every text in every language has ids, as you saw in the first lesson of this track.
- **They learn far more merges from far more text.** The vocabulary of GPT-2 has 50,257 tokens: the 256 bytes, 50,000 merges, and one special token that marks the end of a text.
- **They treat spaces specially.** GPT-2 first cuts the text into words and punctuation marks and never merges across those cuts, and it keeps the space at the front of the following word, so that ` lower` with its space is one token. Your tokenizer merged whatever stood side by side, and attached the space to the end, as in `er `.

Next: the track *Meaning as vectors* turns each id into a list of numbers that carries its meaning.
