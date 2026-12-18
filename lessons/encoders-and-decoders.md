---
title: Read or write
summary: BERT reads and GPT writes. In the attention the only difference is who may look at whom. Cross-attention joins the two.
minutes: 12
level: Advanced
concepts: encoder, decoder, bidirectional attention, causal mask, cross-attention, encoder-decoder
---

The two exercises of the last lesson ask for two different models. To predict the next token, a model must not see it: that is the causal mask of the track before this one. To fill a gap, a model should see both sides of it: no mask at all.

That one difference splits transformers into families. An **encoder**, such as BERT, lets every position look at every position. It is built to read. A **decoder**, such as GPT, lets a position look only at itself and at what came before. It is built to write. The blocks are the same in both: attention, an MLP, residual connections and layer norm.

In this lesson you run one sentence through both kinds of attention and measure what the difference does. Then you build the link between the two that a translation model needs.

The setup has an embedding table, the position table and three attention matrices, as in the lessons on the tiny transformer. `attention(X, allowed)` is one head of self-attention, and the table `allowed` says who may look at whom. `rows_changed(A, B)` counts the rows in which two tables differ. A second set of matrices, `Cq`, `Ck` and `Cv`, and a few French words are for the second half. All weights are random and untrained, so nothing here understands or translates anything. The wiring is the real one.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

vocab = ["the", "dog", "cat", "bird", "sees", "eats", ".", "le", "chien", "chat", "voit", "mange"]
word_to_id = {word: i for i, word in enumerate(vocab)}
d = 8
rng = np.random.default_rng(0)
E = rng.normal(size=(len(vocab), d)).round(1)  # embedding table: random, not trained

def position_table(max_len, d):
    rates = 1 / 10000 ** (np.arange(0, d, 2) / d)
    angles = np.outer(np.arange(max_len), rates)
    P = np.zeros((max_len, d))
    P[:, 0::2] = np.sin(angles)
    P[:, 1::2] = np.cos(angles)
    return P

P = position_table(8, d)

def embed(ids):
    return E[ids] + P[:len(ids)]

def softmax_rows(S):
    S = S - S.max(axis=1, keepdims=True)
    exps = np.exp(S)
    return exps / exps.sum(axis=1, keepdims=True)

# Self-attention: random, not trained.
Wq = rng.normal(scale=0.5, size=(d, d))
Wk = rng.normal(scale=0.5, size=(d, d))
Wv = rng.normal(scale=0.5, size=(d, d))

# Cross-attention, for the second half: random, not trained.
Cq = rng.normal(scale=0.5, size=(d, d))
Ck = rng.normal(scale=0.5, size=(d, d))
Cv = rng.normal(scale=0.5, size=(d, d))

def attention(X, allowed):
    """One head of self-attention. allowed[i, j] is True when position i may look at position j."""
    Q, K, V = X @ Wq, X @ Wk, X @ Wv
    scores = Q @ K.T / np.sqrt(d)
    weights = softmax_rows(np.where(allowed, scores, -1e9))
    return weights @ V

def rows_changed(A, B):
    """In how many rows do the tables A and B differ?"""
    return int(np.sum(~np.isclose(A, B).all(axis=1)))

words = ["the", "dog", "sees", "the", "cat"]
ids = [word_to_id[w] for w in words]
X = embed(ids)
n = len(ids)

target_words = ["le", "chien", "voit"]  # the start of a translation
target_ids = [word_to_id[w] for w in target_words]
T = embed(target_ids)
```

## step: two-tables

In the lesson on the causal mask, a table marked the forbidden places. Here the table says the opposite, which is easier to read: `allowed[i, j]` is `True` when position `i` may look at position `j`.

An encoder allows everything: a table of `True`. A decoder allows a position to look at itself and at earlier positions, the part of the table on and below its diagonal. `np.tril(A)` keeps exactly that part of a table and sets the rest to zero, or to `False` ("tril" is short for lower triangle).

Build `full` for the encoder and `causal` for the decoder, both `n` by `n`.

```python starter
full = ...
causal = ...
print(full.astype(int))
print(causal.astype(int))
```

```python solution
full = np.ones((n, n), dtype=bool)
causal = np.tril(full)
print(full.astype(int))
print(causal.astype(int))
```

```python check
_need("full", "causal")
_tri = np.tril(np.ones((n, n), dtype=bool))
assert isinstance(full, np.ndarray) and full.shape == (n, n), "`full` should be a table of five by five: `np.ones((n, n), dtype=bool)`."
assert full.astype(bool).all(), "In `full` every entry should be `True`: an encoder lets every position look at every position. Use `np.ones((n, n), dtype=bool)`."
assert isinstance(causal, np.ndarray) and causal.shape == (n, n), "`causal` should be a table of five by five: `np.tril(full)`."
_c = causal.astype(bool)
assert _c.diagonal().all(), "A position may look at itself, so the diagonal of `causal` should be `True`. `np.tril(full)` keeps the diagonal."
assert not _c[~_tri].any(), "Above the diagonal a position would look ahead: those entries of `causal` should be `False`. Use `np.tril`, the lower triangle: `np.tril(full)`."
assert _c[_tri].all(), "On and below the diagonal `causal` should be `True`: `np.tril(full)`."
```

- hint: A table of `True`: `np.ones((n, n), dtype=bool)`.
- hint: `full = np.ones((n, n), dtype=bool)` and `causal = np.tril(full)`

> success: A square of ones and a triangle of ones. Row 0 of the triangle has a single 1: the first word of a decoder sees only itself. The last row is the same in both tables.

## step: read-and-write

Run the sentence through both. `attention(X, allowed)` takes the vectors and one of your tables. The weight matrices are the same in both calls, so every difference in the result comes from the table.

Compute `enc` with the table of the encoder and `dec` with the table of the decoder. The starter then prints, row by row, whether the two results are equal.

```python starter
enc = ...
dec = ...
print(enc.shape, dec.shape)
print([bool(np.allclose(enc[i], dec[i])) for i in range(n)])
```

```python solution
enc = attention(X, full)
dec = attention(X, causal)
print(enc.shape, dec.shape)
print([bool(np.allclose(enc[i], dec[i])) for i in range(n)])
```

```python check
_need("enc", "dec")
_X = embed([word_to_id[w] for w in words])
_enc = attention(_X, np.ones((n, n), dtype=bool))
_dec = attention(_X, np.tril(np.ones((n, n), dtype=bool)))
assert isinstance(enc, np.ndarray) and enc.shape == (n, d), "`enc` should be five vectors of 8 numbers: `attention(X, full)`."
assert isinstance(dec, np.ndarray) and dec.shape == (n, d), "`dec` should be five vectors of 8 numbers: `attention(X, causal)`."
assert not (np.allclose(enc, _dec) and np.allclose(dec, _enc)), "The two are swapped. The encoder gets the table that allows everything: `enc = attention(X, full)` and `dec = attention(X, causal)`."
assert np.allclose(enc, _enc), "`enc` should be the attention with the table that allows everything: `attention(X, full)`."
assert np.allclose(dec, _dec), "`dec` should be the attention with the causal table: `attention(X, causal)`."
```

- hint: Two calls of `attention`, with the same `X` and a different table.
- hint: `enc = attention(X, full)` and `dec = attention(X, causal)`

> success: False, False, False, False, True. The same sentence and the same weights give four different vectors out of five. Only the last position gets the same vector from both: under the causal table too, the last word looks at everything.

## step: change-a-word

Now measure what each kind of model knows at each position. `X2` is the sentence with its last word replaced: "the dog sees the bird".

Run both attentions on `X2`, as `enc2` and `dec2`. Then count the rows that moved with `rows_changed` from the setup: `changed_enc` compares `enc` with `enc2`, and `changed_dec` compares `dec` with `dec2`.

```python starter
ids2 = ids[:-1] + [word_to_id["bird"]]
X2 = embed(ids2)
enc2 = ...
dec2 = ...
changed_enc = ...
changed_dec = ...
print("encoder: rows that changed:", changed_enc, "of", n)
print("decoder: rows that changed:", changed_dec, "of", n)
```

```python solution
ids2 = ids[:-1] + [word_to_id["bird"]]
X2 = embed(ids2)
enc2 = attention(X2, full)
dec2 = attention(X2, causal)
changed_enc = rows_changed(enc, enc2)
changed_dec = rows_changed(dec, dec2)
print("encoder: rows that changed:", changed_enc, "of", n)
print("decoder: rows that changed:", changed_dec, "of", n)
```

```python check
_need("enc2", "dec2", "changed_enc", "changed_dec")
_ids = [word_to_id[w] for w in words]
_X2 = embed(_ids[:-1] + [word_to_id["bird"]])
_enc2 = attention(_X2, np.ones((n, n), dtype=bool))
_dec2 = attention(_X2, np.tril(np.ones((n, n), dtype=bool)))
assert isinstance(enc2, np.ndarray) and enc2.shape == (n, d) and np.allclose(enc2, _enc2), "`enc2` should be the encoder's attention on the new sentence: `attention(X2, full)`."
assert isinstance(dec2, np.ndarray) and dec2.shape == (n, d) and np.allclose(dec2, _dec2), "`dec2` should be the decoder's attention on the new sentence: `attention(X2, causal)`."
assert isinstance(changed_enc, (int, np.integer)) and not isinstance(changed_enc, bool), "`changed_enc` should be a whole number: `rows_changed(enc, enc2)`."
assert isinstance(changed_dec, (int, np.integer)) and not isinstance(changed_dec, bool), "`changed_dec` should be a whole number: `rows_changed(dec, dec2)`."
assert changed_enc == 5, "`changed_enc` should count the rows in which `enc` and `enc2` differ: `rows_changed(enc, enc2)`."
assert changed_dec == 1, "`changed_dec` should count the rows in which `dec` and `dec2` differ: `rows_changed(dec, dec2)`."
```

- hint: The first two gaps are the calls of the last step with `X2` in place of `X`.
- hint: `enc2 = attention(X2, full)`, `dec2 = attention(X2, causal)`, `changed_enc = rows_changed(enc, enc2)` and `changed_dec = rows_changed(dec, dec2)`

> success: 5 of 5 against 1 of 5. In the encoder every vector depends on the whole sentence: the vector of "dog" knows whether a cat or a bird is seen. That is what you want from a model that reads. In the decoder nothing before the last word moved. Its vectors know only the past, so every position is a fair exercise in predicting the next token, and a text can grow at its end without anything before it being computed again.

## step: cross-attention

Translation needs both abilities. The English sentence is there in full and should be read in both directions. The French sentence is written word by word.

The transformer of 2017 was built for this: an encoder reads the source, a decoder writes the target, and a third kind of attention connects them. In **cross-attention** the queries come from the target and the keys and values come from the source. Every target position asks its own question and gets its answer from the source text. No mask is needed, because the whole source is known from the start.

It has matrices of its own: `Cq`, `Ck` and `Cv`. Complete `cross_attention(T, S)` for the target vectors `T` and the source vectors `S`. The starter calls it with `T`, the French words so far, and `enc`, the English sentence as the encoder read it.

```python starter
def cross_attention(T, S):
    Q = T @ Cq    # the queries come from the target
    K = ...       # the keys come from the source
    V = ...       # and so do the values
    scores = Q @ K.T / np.sqrt(d)
    weights = softmax_rows(scores)
    return weights, weights @ V

cross_w, cross_out = cross_attention(T, enc)
print(cross_w.shape, cross_out.shape)
print(cross_w.round(2))
```

```python solution
def cross_attention(T, S):
    Q = T @ Cq    # the queries come from the target
    K = S @ Ck    # the keys come from the source
    V = S @ Cv    # and so do the values
    scores = Q @ K.T / np.sqrt(d)
    weights = softmax_rows(scores)
    return weights, weights @ V

cross_w, cross_out = cross_attention(T, enc)
print(cross_w.shape, cross_out.shape)
print(cross_w.round(2))
```

```python check
_need("cross_attention", "cross_w", "cross_out")
assert callable(cross_attention), "`cross_attention` should be a function: `def cross_attention(T, S):`."

def _reference(T, S):
    w = softmax_rows((T @ Cq) @ (S @ Ck).T / np.sqrt(d))
    return w, w @ (S @ Cv)

_T = embed([word_to_id["le"], word_to_id["chat"]])
_S = embed([word_to_id[w] for w in ["the", "bird", "eats", "."]])
_got = cross_attention(_T, _S)
assert isinstance(_got, tuple) and len(_got) == 2, "`cross_attention` should return the weights and the new vectors: keep `return weights, weights @ V`."
_w, _out = _got
assert isinstance(_w, np.ndarray) and _w.shape == (2, 4), "The weights should have one row for each target position and one column for each source position. Take the keys from the source: `K = S @ Ck`."
assert isinstance(_out, np.ndarray) and _out.shape == (2, d), "The result should be one vector of 8 numbers for each target position. Take the values from the source: `V = S @ Cv`."
assert np.allclose(_w, _reference(_T, _S)[0]), "The keys should be the source vectors times the key matrix of the cross-attention: `K = S @ Ck`."
assert np.allclose(_out, _reference(_T, _S)[1]), "The values should be the source vectors times the value matrix of the cross-attention: `V = S @ Cv`."
_X = embed([word_to_id[w] for w in words])
_enc = attention(_X, np.ones((n, n), dtype=bool))
_T3 = embed([word_to_id[w] for w in target_words])
assert isinstance(cross_w, np.ndarray) and cross_w.shape == (3, 5) and np.allclose(cross_w, _reference(_T3, _enc)[0]), "`cross_w` should be the weights of `cross_attention(T, enc)`, as in the starter."
assert isinstance(cross_out, np.ndarray) and cross_out.shape == (3, d) and np.allclose(cross_out, _reference(_T3, _enc)[1]), "`cross_out` should be the new vectors of `cross_attention(T, enc)`, as in the starter."
```

- hint: The line for `Q` uses the target `T` and the matrix `Cq`. The keys and the values use the source `S` and the matrices `Ck` and `Cv`.
- hint: `K = S @ Ck` and `V = S @ Cv`

> success: The weights have the shape (3, 5): three French words, each spreading its attention over five English words. The table is not square, because the two texts need not have the same length. The result has the shape (3, 8): one new vector for each French word, mixed from the English sentence. In a trained model, the row of "chien" would put most of its weight on "dog".

## step: encoder-decoder

Put the three attentions together. This is the flow of an **encoder-decoder** model:

1. the encoder reads the source, and every position may look at every position;
2. the decoder reads the target so far, and no position may look ahead;
3. cross-attention lets each target position look the source up.

Fill the gaps in `encode_decode(S, T)`. The two tables are made for you, for texts of any length. The lines after the function repeat the experiment of this lesson, once on each side.

```python starter
def encode_decode(S, T):
    everything = np.ones((len(S), len(S)), dtype=bool)
    no_future = np.tril(np.ones((len(T), len(T)), dtype=bool))
    memory = attention(S, ...)    # 1: the encoder reads the source
    h = attention(T, ...)         # 2: the decoder reads the target so far
    weights, out = cross_attention(..., ...)    # 3: the target looks the source up
    return out

out = encode_decode(X, T)
print(out.shape)
T2 = embed(target_ids[:-1] + [word_to_id["mange"]])
print("last target word replaced:", rows_changed(out, encode_decode(X, T2)), "of", len(T), "rows change")
print("last source word replaced:", rows_changed(out, encode_decode(X2, T)), "of", len(T), "rows change")
```

```python solution
def encode_decode(S, T):
    everything = np.ones((len(S), len(S)), dtype=bool)
    no_future = np.tril(np.ones((len(T), len(T)), dtype=bool))
    memory = attention(S, everything)    # 1: the encoder reads the source
    h = attention(T, no_future)          # 2: the decoder reads the target so far
    weights, out = cross_attention(h, memory)    # 3: the target looks the source up
    return out

out = encode_decode(X, T)
print(out.shape)
T2 = embed(target_ids[:-1] + [word_to_id["mange"]])
print("last target word replaced:", rows_changed(out, encode_decode(X, T2)), "of", len(T), "rows change")
print("last source word replaced:", rows_changed(out, encode_decode(X2, T)), "of", len(T), "rows change")
```

```python check
_need("encode_decode", "out")
assert callable(encode_decode), "`encode_decode` should be a function: `def encode_decode(S, T):`."

def _reference(S, T, enc_full=True, dec_causal=True):
    a = np.ones((len(S), len(S)), dtype=bool)
    b = np.ones((len(T), len(T)), dtype=bool)
    memory = attention(S, a if enc_full else np.tril(a))
    h = attention(T, np.tril(b) if dec_causal else b)
    w = softmax_rows((h @ Cq) @ (memory @ Ck).T / np.sqrt(d))
    return w @ (memory @ Cv)

_S = embed([word_to_id[w] for w in ["the", "bird", "eats", "the", "cat", "."]])
_T = embed([word_to_id[w] for w in ["le", "chat", "mange", "le"]])
_out = encode_decode(_S, _T)
assert _out is not None, "`encode_decode` returns nothing yet: keep `return out`."
assert isinstance(_out, np.ndarray) and _out.shape == (4, d), "`encode_decode` should return one vector for each target position. The queries come from the decoder and the source from the encoder: `cross_attention(h, memory)`."
assert not np.allclose(_out, _reference(_S, _T, enc_full=False)), "The encoder should see the whole source, in both directions: `memory = attention(S, everything)`."
assert not np.allclose(_out, _reference(_S, _T, dec_causal=False)), "The decoder must not look ahead in its own text: `h = attention(T, no_future)`."
assert np.allclose(_out, _reference(_S, _T)), "Three lines: `memory = attention(S, everything)`, `h = attention(T, no_future)` and `weights, out = cross_attention(h, memory)`."
_X = embed([word_to_id[w] for w in words])
_T3 = embed([word_to_id[w] for w in target_words])
assert isinstance(out, np.ndarray) and out.shape == (3, d) and np.allclose(out, _reference(_X, _T3)), "`out` should be `encode_decode(X, T)`, as in the starter."
```

- hint: The encoder gets the table `everything`, the decoder gets `no_future`.
- hint: `memory = attention(S, everything)`, `h = attention(T, no_future)` and `weights, out = cross_attention(h, memory)`

> success: Three vectors of 8 numbers, one for each French word. Replace the last French word and 1 of 3 rows changes: the target side is causal, so it can be written word by word. Replace the last English word and 3 of 3 rows change: every French word sees the whole source. A real encoder-decoder has separate weights for its two halves, an MLP after each attention, residual connections and layer norm, and several blocks on each side. Here one set of random matrices stands in for all of them.

## recap

In the attention, the three families of transformers differ in one thing: who may look at whom.

```python
full = np.ones((n, n), dtype=bool)   # encoder: every position sees every position
causal = np.tril(full)               # decoder: only itself and the past

def cross_attention(T, S):           # encoder-decoder: the target reads the source
    Q, K, V = T @ Cq, S @ Ck, S @ Cv
    weights = softmax_rows(Q @ K.T / np.sqrt(d))
    return weights, weights @ V
```

- An **encoder** is bidirectional. Every vector it returns describes its token in the light of the whole text. It cannot write: it has no exercise that teaches it what comes next.
- A **decoder** is causal. Its vectors know only what came before, which makes every position a training example and lets it write one token at a time.
- An **encoder-decoder** has both, joined by **cross-attention**: the weights have one row for each target position and one column for each source position.

Which family for which task:

- Encoders, such as BERT: classifying a text, search, finding names or answers in a text. The task is to understand a text that is already there.
- Decoders, such as the GPT models: writing. Continuing a text, answering a question, chat.
- Encoder-decoders, such as the transformer of 2017 and T5: turning one text into another, as in translation and summarization.

The names say it. BERT stands for "Bidirectional Encoder Representations from Transformers" and GPT for "Generative Pre-trained Transformer". The borders are not strict: the large chat models of today are decoders, and they translate and summarize as well, by reading the source as the start of their own text and writing the answer after it.

Next: "large" is a number. Count the parameters of GPT-2.
