---
title: The model writes
summary: Score every word of the vocabulary, choose one, add it to the text and repeat: the tiny transformer writes.
minutes: 12
level: Advanced
concepts: unembedding, logits, generation loop, greedy and sampling, context window
---

The stack of blocks turns a text into one vector per position. A language model has to turn that into a prediction: which token comes next?

Two short steps do it. A last matrix gives every word of the vocabulary a score, and the softmax turns the scores into probabilities. Then the model writes the way the counting model of the first track did: choose a token, add it to the text, ask again.

In this lesson you add those steps and write the loop. The setup holds the whole model so far, in the finished functions of the earlier lessons. `hidden(ids)` runs it: embeddings and positions, two blocks, and one last layer normalization.

A reminder before the model says anything. Its weights are random numbers. It has never seen a sentence, so what it writes is nonsense. Every step of the computation is the real one.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

vocab = ["the", "dog", "cat", "bird", "saw", "chased", "sat", "on", "mat", "."]
word_to_id = {word: i for i, word in enumerate(vocab)}
d, n_heads, max_len = 8, 2, 8
rng = np.random.default_rng(0)
E = rng.normal(size=(len(vocab), d)).round(1)  # embedding table: random, not trained

def position_table(max_len, d):
    rates = 1 / 10000 ** (np.arange(0, d, 2) / d)
    angles = np.outer(np.arange(max_len), rates)
    P = np.zeros((max_len, d))
    P[:, 0::2] = np.sin(angles)
    P[:, 1::2] = np.cos(angles)
    return P

P = position_table(max_len, d)

def embed(ids):
    return E[ids] + P[:len(ids)]

def softmax(z):
    """The softmax of one vector, or of every row of a table (axis=-1 is the last axis)."""
    z = z - z.max(axis=-1, keepdims=True)
    exps = np.exp(z)
    return exps / exps.sum(axis=-1, keepdims=True)

def layer_norm(x, scale, shift):
    mean = x.mean(axis=1, keepdims=True)
    var = x.var(axis=1, keepdims=True)
    return scale * (x - mean) / np.sqrt(var + 1e-5) + shift

def split_heads(M):
    n, d = M.shape
    return M.reshape(n, n_heads, d // n_heads).transpose(1, 0, 2)

def multi_head_attention(x, p):
    n, d = x.shape
    Qh, Kh, Vh = split_heads(x @ p["Wq"]), split_heads(x @ p["Wk"]), split_heads(x @ p["Wv"])
    mask = np.triu(np.ones((n, n), dtype=bool), k=1)
    heads = []
    for h in range(n_heads):
        scores = Qh[h] @ Kh[h].T / np.sqrt(d // n_heads)
        heads.append(softmax(np.where(mask, -1e9, scores)) @ Vh[h])
    return np.concatenate(heads, axis=1) @ p["Wo"]

def mlp(x, p):
    return np.maximum(0, x @ p["W1"] + p["b1"]) @ p["W2"] + p["b2"]

def block(x, p):
    h = x + multi_head_attention(layer_norm(x, p["scale1"], p["shift1"]), p)
    return h + mlp(layer_norm(h, p["scale2"], p["shift2"]), p)

def new_block():
    """The weights of one block: random, not trained."""
    def w(*shape):
        return rng.normal(scale=0.5, size=shape)
    return {
        "Wq": w(d, d), "Wk": w(d, d), "Wv": w(d, d), "Wo": w(d, d),
        "W1": w(d, 4 * d), "b1": np.zeros(4 * d), "W2": w(4 * d, d), "b2": np.zeros(d),
        "scale1": np.ones(d), "shift1": np.zeros(d), "scale2": np.ones(d), "shift2": np.zeros(d),
    }

blocks = [new_block(), new_block()]
final_scale, final_shift = np.ones(d), np.zeros(d)
W_out = rng.normal(scale=0.5, size=(d, len(vocab)))  # the last matrix: random, not trained

def hidden(ids):
    """The model so far: embeddings and positions, both blocks, one last layer norm."""
    x = embed(ids)
    for p in blocks:
        x = block(x, p)
    return layer_norm(x, final_scale, final_shift)

prompt = ["the", "dog", "saw"]
ids = [word_to_id[word] for word in prompt]
```

## step: logits

`h = hidden(ids)` has one vector of 8 numbers per position. A prediction needs something else: one score for every word of the vocabulary.

The matrix `W_out` makes that step. It has 8 rows and 10 columns, from the width of the model to the size of the vocabulary. It is called the **unembedding**, because it is the embedding in reverse: `E` takes a token to a vector, and `W_out` takes a vector to a score for every token.

Compute `logits`: the final vectors times `W_out`.

```python starter
h = hidden(ids)
logits = ...
print(h.shape, "->", logits.shape)
```

```python solution
h = hidden(ids)
logits = h @ W_out
print(h.shape, "->", logits.shape)
```

```python check
_need("logits")
assert isinstance(logits, np.ndarray), "`logits` should be a NumPy array: `h @ W_out`."
assert logits.shape == (len(ids), len(vocab)), "`logits` should have one row per position and one column per word of the vocabulary, shape (3, 10): `h @ W_out`."
assert np.allclose(logits, hidden(ids) @ W_out), "`logits` should be the final vectors times the unembedding matrix: `h @ W_out`."
```

- hint: A matrix product: three rows of 8 numbers times a table of 8 by 10.
- hint: `logits = h @ W_out`

> success: (3, 8) becomes (3, 10): a row of ten scores for every position. Row `i` scores the word that comes *after* position `i`. In training every row is compared with the word that really follows. For writing, only the last row matters.

## step: probabilities

The last row, `logits[-1]`, scores the word that would follow the whole prompt. The softmax turns those ten scores into probabilities.

Compute `probs`. The starter prints the words from the most likely to the least.

```python starter
probs = ...
for k in np.argsort(probs)[::-1]:
    print(f"{vocab[k]:7} {probs[k]:.2f}")
```

```python solution
probs = softmax(logits[-1])
for k in np.argsort(probs)[::-1]:
    print(f"{vocab[k]:7} {probs[k]:.2f}")
```

```python check
_need("probs")
assert isinstance(probs, np.ndarray), "`probs` should be a NumPy array: `softmax(logits[-1])`."
assert probs.shape == (len(vocab),), "`probs` should be ten numbers, one per word of the vocabulary. Take the last row of the scores only: `softmax(logits[-1])`."
assert abs(float(probs.sum()) - 1) < 1e-9, "`probs` should add up to 1: `softmax(logits[-1])`."
assert np.allclose(probs, softmax((hidden(ids) @ W_out)[-1])), "`probs` should be the softmax of the last row of `logits`: `softmax(logits[-1])`."
```

- hint: `logits[-1]` is the last row. Give it to `softmax`.
- hint: `probs = softmax(logits[-1])`

> success: After "the dog saw", this model gives "mat" a probability of 0.48. That says nothing about dogs or mats: the weights are random. A trained model does the same computation with weights that have been adjusted on a great deal of text, and its probabilities make sense.

## step: next-probs

Put the whole path into one function. `next_probs(ids)` takes the ids of a text and returns the probabilities of the next token: `hidden`, the last position, the unembedding, the softmax.

```python starter
def next_probs(ids):
    return ...

print(next_probs(ids).round(2))
```

```python solution
def next_probs(ids):
    return softmax(hidden(ids)[-1] @ W_out)

print(next_probs(ids).round(2))
```

```python check
_need("next_probs")
assert callable(next_probs), "`next_probs` should be a function."
_out = next_probs(ids)
assert _out is not None and _out is not Ellipsis, "`next_probs` returns nothing yet: `return softmax(hidden(ids)[-1] @ W_out)`."
assert isinstance(_out, np.ndarray) and _out.shape == (len(vocab),), "`next_probs(ids)` should return ten probabilities, one per word of the vocabulary. Use the last position only: `hidden(ids)[-1]`."
assert np.allclose(_out, softmax(hidden(ids)[-1] @ W_out)), "`next_probs(ids)` should be `softmax(hidden(ids)[-1] @ W_out)`."
for _ids in ([2], [0, 3, 5, 0, 1], [8, 9]):
    assert np.allclose(next_probs(_ids), softmax(hidden(_ids)[-1] @ W_out)), "`next_probs` should work for any text. Compute everything from its argument `ids`: `softmax(hidden(ids)[-1] @ W_out)`."
```

- hint: `hidden(ids)[-1]` is the final vector of the last position. Multiply it by `W_out`, then take the softmax.
- hint: `return softmax(hidden(ids)[-1] @ W_out)`

> success: Token ids in, ten probabilities out. This function *is* the language model. Everything else in the lesson is about how to use it.

## step: generate

Writing is a loop: ask for the probabilities, choose a token, add it to the text, and ask again with the longer text.

`generate(ids, n_new, choose)` adds `n_new` tokens to a text. `choose` is a function that picks a position from the probabilities. `greedy`, in the starter, takes the most likely one.

Complete the loop.

```python starter
def greedy(probs):
    return int(np.argmax(probs))

def generate(ids, n_new, choose):
    ids = list(ids)  # a copy, so that the prompt itself stays as it is
    for _ in range(n_new):
        probs = ...
        ids.append(...)
    return ids

text = generate(ids, 5, greedy)
print(" ".join(vocab[k] for k in text))
```

```python solution
def greedy(probs):
    return int(np.argmax(probs))

def generate(ids, n_new, choose):
    ids = list(ids)  # a copy, so that the prompt itself stays as it is
    for _ in range(n_new):
        probs = next_probs(ids)
        ids.append(choose(probs))
    return ids

text = generate(ids, 5, greedy)
print(" ".join(vocab[k] for k in text))
```

```python check
_need("greedy", "generate", "text")
assert callable(generate), "`generate` should be a function."
_ref = list(ids)
for _ in range(5):
    _ref.append(int(np.argmax(softmax(hidden(_ref)[-1] @ W_out))))
_start = list(ids)
_out = generate(_start, 5, greedy)
assert isinstance(_out, list) and len(_out) == len(ids) + 5, "`generate(ids, 5, greedy)` should return the prompt with five more tokens: a list of 8 ids. Append one token in every turn of the loop."
assert _out[:len(ids)] == ids, "The text should start with the prompt. Append to `ids`, and return it."
assert all(isinstance(k, int) and 0 <= k < len(vocab) for k in _out), "Every token should be an id from 0 to 9. Append what `choose` returns: `ids.append(choose(probs))`."
assert generate(ids, 3, lambda probs: 9) == ids + [9, 9, 9], "`generate` should use the function it is given to pick the token: `ids.append(choose(probs))`."
assert _out == _ref, "In every turn, ask for the probabilities of the text so far, `probs = next_probs(ids)`, and append the choice, `ids.append(choose(probs))`."
assert _start == ids, "`generate` should not change the list it is given. Keep the line `ids = list(ids)`."
assert text == _ref, "`text` should be `generate(ids, 5, greedy)`."
```

- hint: The probabilities for the text so far are `next_probs(ids)`.
- hint: `probs = next_probs(ids)` and `ids.append(choose(probs))`

> success: "the dog saw mat mat mat mat mat". Every new word is computed from all the words before it, the model's own words included. And the greedy choice goes in circles, as it did for the counting model: here it is stuck on one word.

## step: sample

The greedy choice writes the same text every time. The other way is to draw the next token at random, each one as often as its probability says. `rng.choice(n, p=probs)` picks a number from 0 to `n - 1` in that way.

The starter makes a new generator with a fixed seed, so that the "random" text is the same each time you run this step.

Write `sample(probs)`: it returns one position drawn with the probabilities `probs`, as an `int`. Then the starter writes a text with it.

```python starter
rng = np.random.default_rng(1)

def sample(probs):
    return ...

sampled = generate(ids, 5, sample)
print(" ".join(vocab[k] for k in sampled))
```

```python solution
rng = np.random.default_rng(1)

def sample(probs):
    return int(rng.choice(len(probs), p=probs))

sampled = generate(ids, 5, sample)
print(" ".join(vocab[k] for k in sampled))
```

```python check
_need("sample", "sampled")
assert callable(sample), "`sample` should be a function."
assert isinstance(sample(np.array([0.5, 0.5])), int), "`sample` should return an ordinary int: `int(rng.choice(len(probs), p=probs))`."
assert all(sample(np.array([0.0, 1.0, 0.0])) == 1 for _ in range(20)), "With the probabilities 0, 1 and 0, `sample` should always return 1. Pass the probabilities on: `rng.choice(len(probs), p=probs)`."
_draws = [sample(np.array([0.8, 0.2])) for _ in range(1000)]
assert set(_draws) <= {0, 1}, "`sample` should return a position from 0 to `len(probs) - 1`."
assert 0.7 < _draws.count(0) / 1000 < 0.9, "`sample` should pick each position with its probability: about 80% of the draws from 0.8 and 0.2 should be 0. Use `p=probs`."
assert isinstance(sampled, list) and len(sampled) == len(ids) + 5 and sampled[:len(ids)] == ids, "`sampled` should be the prompt with five more tokens: `generate(ids, 5, sample)`."
assert all(isinstance(k, int) and 0 <= k < len(vocab) for k in sampled), "Every token of `sampled` should be an id from 0 to 9."
```

- hint: The first argument of `rng.choice` is how many positions there are: `len(probs)`.
- hint: `return int(rng.choice(len(probs), p=probs))`

> success: With this seed: "the dog saw mat . the . dog". Another seed gives another text, and none of them means anything. Sampling can only choose among what the probabilities offer. The temperature and top-k of the first track fit in here too: they change `probs` before the draw.

## step: context-window

Ask `generate` for 12 new tokens and it stops with an error. The position table `P` has 8 rows, so `embed` has no position to give to a ninth token. The model can read at most `max_len` tokens at once. That limit is its **context window**, and every language model has one.

The usual way on is to show the model only the most recent tokens. `ids[-max_len:]` is the last 8 entries of the list, or all of them when there are fewer. The text keeps growing, and the model reads the end of it.

Complete this version of `generate`.

```python starter
def generate(ids, n_new, choose):
    ids = list(ids)
    for _ in range(n_new):
        context = ...
        ids.append(choose(next_probs(context)))
    return ids

long_text = generate(ids, 12, greedy)
print(len(long_text), "tokens")
print(" ".join(vocab[k] for k in long_text))
```

```python solution
def generate(ids, n_new, choose):
    ids = list(ids)
    for _ in range(n_new):
        context = ids[-max_len:]
        ids.append(choose(next_probs(context)))
    return ids

long_text = generate(ids, 12, greedy)
print(len(long_text), "tokens")
print(" ".join(vocab[k] for k in long_text))
```

```python check
_need("long_text")
assert callable(generate), "`generate` should be a function."
_ref = list(ids)
for _ in range(12):
    _ref.append(int(np.argmax(softmax(hidden(_ref[-max_len:])[-1] @ W_out))))
try:
    _out = generate(ids, 12, greedy)
except (ValueError, IndexError):
    _out = None
assert _out is not None, "`generate` still stops when the text is longer than 8 tokens. Give the model the last tokens only: `context = ids[-max_len:]`."
assert isinstance(_out, list) and len(_out) == len(ids) + 12, "`generate(ids, 12, greedy)` should return the prompt with 12 more tokens. Shorten only `context`, never `ids` itself."
assert _out[:len(ids)] == ids, "The text should still start with the prompt. Shorten only `context`, never `ids` itself."
assert _out == _ref, "The model should read the *last* `max_len` tokens of the text: `context = ids[-max_len:]`."
assert generate(ids, 2, greedy) == _ref[:len(ids) + 2], "For a short text nothing should change: `ids[-max_len:]` is the whole list when it has 8 entries or fewer."
assert long_text == _ref, "`long_text` should be `generate(ids, 12, greedy)`."
```

- hint: A negative start in a slice counts from the end: `ids[-3:]` is the last three entries.
- hint: `context = ids[-max_len:]`

> success: 15 tokens, more than the model can read at once. Towards the end the text leaves its loop: the first words have dropped out of the window, so the model is reading a different text. Whatever falls out of the window, the model no longer knows.

## recap

A GPT-style language model, from text to text:

```text
token ids
  -> embedding table + position table        one vector per token
  -> blocks: attention, then MLP             each with layer norm and a residual
  -> final layer norm
  -> unembedding                             one score per word of the vocabulary
  -> softmax of the last position            probabilities of the next token
  -> choose a token, append it, start again
```

```python
def next_probs(ids):
    return softmax(hidden(ids)[-1] @ W_out)

def generate(ids, n_new, choose):
    ids = list(ids)
    for _ in range(n_new):
        context = ids[-max_len:]
        ids.append(choose(next_probs(context)))
    return ids
```

You have built every line of that, and it is the structure of the real thing. What a model like GPT adds is not another part. It is two things:

- **Scale.** This model has 10 words, a width of 8, 2 heads, 2 blocks, a window of 8 tokens and 1,856 numbers to learn. The smallest GPT-2 has about 50,000 tokens (pieces of words), a width of 768, 12 heads, 12 blocks, a window of 1,024 tokens and 124 million numbers. Today's large models have many billions.
- **Training.** Your weights are random. Training shows the model a huge amount of text. At every position it compares the probabilities with the token that really came next, and moves every weight a little so that this token becomes more likely. Repeated over billions of words of text, that is where everything such a model can do comes from.

The differences in the details are small: learned position tables or other position schemes, GELU in place of ReLU, and in some models, GPT-2 among them, the embedding table used a second time as the unembedding.

Where to go from here: the track "Diffusion: pictures out of noise" uses the same tools to make pictures instead of text. The tracks on using language models in code start from the other end: a trained model behind a function call, and what you can build around it.
