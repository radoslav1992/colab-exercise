---
title: Labels for free
summary: Plain text makes its own training examples: predict the next token, as GPT does, or a hidden one, as BERT does.
minutes: 10
level: Intermediate
concepts: self-supervised learning, pre-training, next-token prediction, masked language modelling
---

Every model you have trained so far needed examples with answers: a delivery and its time, a point and its class. Somebody has to supply those answers, the **labels**, and for most tasks that means people writing them by hand. A few thousand labelled examples are expensive. A few billion are out of reach.

Text is different. A sentence already holds the answers to questions about itself: hide a word, and the hidden word is the label. Nobody has to write anything. Training on labels that are made from the data itself is called **self-supervised learning**, and it is why a language model can be trained on a large part of the public web.

Training a large model this way, on plain text and for no task in particular, is called **pre-training**. The two best-known recipes are that of GPT, which predicts the next token, and that of BERT, which predicts hidden tokens. In this lesson you build the training examples of both.

The setup has a text of four short sentences, cut into words. Real models cut text into pieces of words with a tokenizer such as byte-pair encoding. Whole words keep the example readable. `ids` holds the text as numbers. The vocabulary has one extra entry at the end, `[MASK]`, for the second half of the lesson. `untrained_model` is for the last step.

```python setup
import numpy as np

text = "the dog saw the cat . the cat sat on the mat . the bird saw the dog . the dog chased the bird ."
tokens = text.split()
vocab = sorted(set(tokens)) + ["[MASK]"]
word_to_id = {word: i for i, word in enumerate(vocab)}
ids = np.array([word_to_id[word] for word in tokens])
MASK = word_to_id["[MASK]"]

def untrained_model(input_ids):
    """A stand-in for a model: for every position, a probability for each token of the vocabulary.
    The numbers are random. Nothing was trained, and the input is not even looked at."""
    scores = np.random.default_rng(1).normal(size=(len(input_ids), len(vocab)))
    exps = np.exp(scores)
    return exps / exps.sum(axis=1, keepdims=True)
```

## step: shift

A GPT-style model reads a text and predicts, at every position, the token that comes next. So the input is the text, and the target is the same text moved by one place: the target at position `i` is the token at position `i + 1`.

The last token has nothing after it, so it is only a target. The first token is never a target, so it is only an input.

Make `inputs`, all the ids but the last, and `targets`, all the ids but the first.

```python starter
inputs = ...
targets = ...
print(len(ids), "tokens,", len(inputs), "examples")
for i in range(5):
    print(" ".join(vocab[t] for t in inputs[:i + 1]), "->", vocab[targets[i]])
```

```python solution
inputs = ids[:-1]
targets = ids[1:]
print(len(ids), "tokens,", len(inputs), "examples")
for i in range(5):
    print(" ".join(vocab[t] for t in inputs[:i + 1]), "->", vocab[targets[i]])
```

```python check
_need("inputs", "targets")
_ids = np.array([word_to_id[word] for word in tokens])
assert isinstance(inputs, np.ndarray) and isinstance(targets, np.ndarray), "`inputs` and `targets` should be slices of the array `ids`: `ids[:-1]` and `ids[1:]`."
assert not (np.array_equal(inputs, _ids[1:]) and np.array_equal(targets, _ids[:-1])), "The two are swapped. The input comes first and the target is the token after it: `inputs = ids[:-1]` and `targets = ids[1:]`."
assert len(inputs) == len(_ids) - 1, "`inputs` should have 24 entries, every id but the last: `ids[:-1]`."
assert len(targets) == len(_ids) - 1, "`targets` should have 24 entries, every id but the first: `ids[1:]`."
assert np.array_equal(inputs, _ids[:-1]), "`inputs` should be every id but the last: `ids[:-1]`."
assert np.array_equal(targets, _ids[1:]), "`targets` should be every id but the first, so that `targets[i]` is the token after `inputs[i]`: `ids[1:]`."
```

- hint: A slice `a[:-1]` leaves out the last entry, and `a[1:]` leaves out the first.
- hint: `inputs = ids[:-1]` and `targets = ids[1:]`

> success: 25 tokens give 24 examples, and nobody wrote a label. Because of the causal mask, position `i` sees only the tokens up to `i`, so every line is an exercise of its own: from "the" predict "dog", from "the dog" predict "saw".

## step: windows

A model reads a limited number of tokens at once: its context window. A long text is therefore cut into windows of that length, and each window becomes one row of a table.

For a window that starts at position `start` and is `block` tokens long, the inputs are `ids[start:start + block]`. The targets are the same slice moved by one place.

Complete `windows(ids, block)`. The loop starts a new window every `block` tokens, and it stops while one more token is left after the window, because the last target needs it. The line for the inputs is there. The line for the targets is missing.

```python starter
def windows(ids, block):
    X, Y = [], []
    for start in range(0, len(ids) - block, block):
        X.append(ids[start:start + block])
        Y.append(...)
    return np.array(X), np.array(Y)

X, Y = windows(ids, 6)
print(X.shape, Y.shape)
for row in range(len(X)):
    print(" ".join(vocab[t] for t in X[row]), " ->  ", " ".join(vocab[t] for t in Y[row]))
```

```python solution
def windows(ids, block):
    X, Y = [], []
    for start in range(0, len(ids) - block, block):
        X.append(ids[start:start + block])
        Y.append(ids[start + 1:start + block + 1])
    return np.array(X), np.array(Y)

X, Y = windows(ids, 6)
print(X.shape, Y.shape)
for row in range(len(X)):
    print(" ".join(vocab[t] for t in X[row]), " ->  ", " ".join(vocab[t] for t in Y[row]))
```

```python check
_need("windows", "X", "Y")
assert callable(windows), "`windows` should be a function: `def windows(ids, block):`."
_text = np.array([word_to_id[word] for word in tokens])
_got = windows(_text, 6)
assert isinstance(_got, tuple) and len(_got) == 2, "`windows` should return the two tables: keep `return np.array(X), np.array(Y)`."
_X, _Y = _got
assert isinstance(_X, np.ndarray) and _X.shape == (4, 6), "The inputs should be 4 windows of 6 tokens. Keep the loop and the line for `X` as they were given."
assert isinstance(_Y, np.ndarray) and _Y.dtype != object and _Y.shape == (4, 6), "The targets should be 4 windows of 6 tokens, like the inputs: `Y.append(ids[start + 1:start + block + 1])`."
assert not np.array_equal(_Y, _X), "The targets are the same as the inputs. Move the slice by one place: `ids[start + 1:start + block + 1]`."
assert np.array_equal(_Y[:, :-1], _X[:, 1:]), "Each row of targets should be its row of inputs moved by one place: `Y.append(ids[start + 1:start + block + 1])`."
assert np.array_equal(_Y[:, -1], _text[6::6]), "The last target of a window should be the token right after the window: `ids[start + 1:start + block + 1]`."
_a, _b = windows(np.arange(20), 4)
assert np.shape(_a) == (4, 4) and np.array_equal(_b, np.asarray(_a) + 1), "`windows` should work for any text and any length: use its arguments `ids` and `block`, as in `ids[start + 1:start + block + 1]`."
assert isinstance(X, np.ndarray) and isinstance(Y, np.ndarray) and np.array_equal(X, _X) and np.array_equal(Y, _Y), "`X` and `Y` should be `windows(ids, 6)`, as in the starter."
```

- hint: The targets start one token later than the inputs and end one token later.
- hint: `Y.append(ids[start + 1:start + block + 1])`

> success: Four windows of 6 tokens: the 24 examples of the last step, as two tables of shape (4, 6). Row for row, `Y` is `X` moved by one token. GPT-2 reads windows of 1024 tokens, so a single window gives it 1024 exercises.

## step: choose

BERT is trained on a different exercise. It does not predict what comes next. It gets the whole text with some tokens hidden and has to say what was there. This is **masked language modelling**.

About 15% of the tokens are hidden, and chance decides which. `rng.random(n)` gives `n` random numbers between 0 and 1, and each of them is below 0.15 with a chance of 15%. Comparing them with 0.15 therefore gives an array of `True` and `False` that is `True` at about 15% of the positions.

The first line starts a generator with a fixed seed, so that you get the same choice every time. Make `picked` with one call of `rng.random`, for the `len(ids)` positions of the text.

```python starter
rng = np.random.default_rng(3)
picked = ...
print(picked.astype(int))
print(int(picked.sum()), "of", len(ids), "tokens:", [tokens[i] for i in range(len(ids)) if picked[i]])
```

```python solution
rng = np.random.default_rng(3)
picked = rng.random(len(ids)) < 0.15
print(picked.astype(int))
print(int(picked.sum()), "of", len(ids), "tokens:", [tokens[i] for i in range(len(ids)) if picked[i]])
```

```python check
_need("picked")
_draw = np.random.default_rng(3).random(len(tokens))
assert isinstance(picked, np.ndarray) and picked.shape == (len(tokens),), "`picked` should have one entry for each of the 25 tokens: `rng.random(len(ids)) < 0.15`."
assert picked.dtype == bool, "`picked` should hold `True` and `False`. Compare the random numbers with 0.15: `rng.random(len(ids)) < 0.15`."
assert not np.array_equal(picked, _draw > 0.15), "That picks about 85% of the tokens. A number is below 0.15 with a chance of 15%: `rng.random(len(ids)) < 0.15`."
assert np.array_equal(picked, _draw < 0.15), "`picked` should come from the first 25 numbers of the generator with the seed 3. Keep the first line and call `rng.random(len(ids))` once: `picked = rng.random(len(ids)) < 0.15`."
```

- hint: `rng.random(len(ids))` gives 25 numbers between 0 and 1. A comparison with `<` turns them into `True` and `False`.
- hint: `picked = rng.random(len(ids)) < 0.15`

> success: Four of the 25 tokens, 16%: "the", "cat", "on" and "dog". In a text this short the share is only roughly 15%. Over millions of tokens it comes very close.

## step: hide

Now make the exercise. The input is the text with `[MASK]` in the chosen places, and `MASK` is the id of that token. The labels say what was there, and only there: BERT is not asked about the tokens it can see. A label of -1 stands for "no question at this position".

`np.where(condition, a, b)` takes `a` where the condition is true and `b` elsewhere. Use it once for `masked` and once for `labels`.

```python starter
masked = ...
labels = ...
print(" ".join(vocab[t] for t in masked))
print(labels)
```

```python solution
masked = np.where(picked, MASK, ids)
labels = np.where(picked, ids, -1)
print(" ".join(vocab[t] for t in masked))
print(labels)
```

```python check
_need("masked", "labels")
_ids = np.array([word_to_id[word] for word in tokens])
_picked = np.random.default_rng(3).random(len(_ids)) < 0.15
assert isinstance(masked, np.ndarray) and masked.shape == _ids.shape, "`masked` should have one id for each of the 25 tokens: `np.where(picked, MASK, ids)`."
assert isinstance(labels, np.ndarray) and labels.shape == _ids.shape, "`labels` should have one entry for each of the 25 tokens: `np.where(picked, ids, -1)`."
assert not np.array_equal(masked, np.where(_picked, _ids, MASK)), "It is the other way round: `[MASK]` goes where `picked` is `True`, and the other tokens stay: `np.where(picked, MASK, ids)`."
assert np.all(masked[_picked] == MASK), "At the chosen positions `masked` should hold the id of `[MASK]`: `np.where(picked, MASK, ids)`."
assert np.array_equal(masked[~_picked], _ids[~_picked]), "The tokens that were not chosen should stay as they are: `np.where(picked, MASK, ids)`."
assert np.all(labels[~_picked] == -1), "Where nothing is hidden the label should be -1, for no question: `np.where(picked, ids, -1)`."
assert np.array_equal(labels[_picked], _ids[_picked]), "At the chosen positions the label should be the token that was there, taken from `ids` and not from `masked`: `np.where(picked, ids, -1)`."
```

- hint: For `masked`: where `picked` is true take `MASK`, elsewhere the id. For `labels`: where `picked` is true take the id, elsewhere -1.
- hint: `masked = np.where(picked, MASK, ids)` and `labels = np.where(picked, ids, -1)`

> success: The text now starts "[MASK] dog saw the [MASK] . the cat sat [MASK] the mat". Four questions with their answers, again without a person. The first one shows what this exercise allows: nothing comes before the first word, but the words after it say a lot about it.

## step: grade

The loss is the cross-entropy you know: minus the logarithm of the probability that the model gave to the right token. For BERT it is averaged over the hidden positions only.

`untrained_model(masked)` from the setup stands in for a model. It returns a table with one row for each position and one column for each token of the vocabulary. Its numbers are random: it has learned nothing.

`positions` holds the four hidden positions. Indexing a table with two arrays, `probs[rows, columns]`, picks one entry for each pair. The rows are the hidden positions, and the columns are the tokens that were hidden there, `ids[positions]`. Take those four probabilities as `right`. Then compute `loss`: the mean of `-np.log(right)`.

```python starter
probs = untrained_model(masked)
positions = np.flatnonzero(picked)   # the positions where picked is True
right = ...
loss = ...
print(positions, right.round(3))
print("loss:", loss, " guessing:", np.log(len(vocab)))
```

```python solution
probs = untrained_model(masked)
positions = np.flatnonzero(picked)   # the positions where picked is True
right = probs[positions, ids[positions]]
loss = -np.log(right).mean()
print(positions, right.round(3))
print("loss:", loss, " guessing:", np.log(len(vocab)))
```

```python check
_need("right", "loss")
_ids = np.array([word_to_id[word] for word in tokens])
_pos = np.flatnonzero(np.random.default_rng(3).random(len(_ids)) < 0.15)
_probs = untrained_model(_ids)
_right = _probs[_pos, _ids[_pos]]
assert isinstance(right, np.ndarray) and right.shape == (4,), "`right` should hold four probabilities, one for each hidden position: `probs[positions, ids[positions]]`."
assert not np.allclose(right, _probs[_pos, MASK]), "That is the probability of `[MASK]` itself. The right answer is the token that was hidden, which is in `ids`: `probs[positions, ids[positions]]`."
assert np.allclose(right, _right), "`right` should be the probability of the hidden token at each hidden position: `probs[positions, ids[positions]]`."
assert isinstance(loss, (float, np.floating)), "`loss` should be one number: `-np.log(right).mean()`."
assert abs(loss - (-np.log(_probs[np.arange(len(_ids)), _ids]).mean())) > 1e-9, "That is the average over all 25 positions. BERT is graded only where a token was hidden: `-np.log(right).mean()`."
assert abs(loss + (-np.log(_right).mean())) > 1e-9, "The loss should be positive. Put the minus sign in front: `-np.log(right).mean()`."
assert abs(loss - (-np.log(_right).mean())) < 1e-9, "`loss` should be the mean of minus the logarithm of the four probabilities: `-np.log(right).mean()`."
```

- hint: The rows are `positions` and the columns are `ids[positions]`: `probs[positions, ids[positions]]`.
- hint: `right = probs[positions, ids[positions]]` and `loss = -np.log(right).mean()`

> success: A loss of 2.66. A model that gave each of the 11 tokens the same probability would score 2.40, the logarithm of 11, so these random numbers are a little worse than plain guessing. Pre-training is gradient descent on this number, over billions of hidden tokens.

## recap

**Self-supervised learning** makes the labels out of the data. For text there are two main recipes, and each is a few lines:

```python
# Next-token prediction (GPT): the targets are the inputs, moved by one place.
inputs, targets = ids[:-1], ids[1:]

# Masked language modelling (BERT): hide about 15%, ask only about those.
picked = rng.random(len(ids)) < 0.15
masked = np.where(picked, MASK, ids)
labels = np.where(picked, ids, -1)
```

- A text of `n` tokens gives a GPT-style model `n - 1` examples. A long text is cut into windows of the context length, and every position of a window is an exercise.
- BERT gets a question at about one position in seven. In return it may use the words on both sides of a gap.
- The loss is the cross-entropy in both cases: at every position for GPT, at the hidden positions for BERT.

The real recipe of BERT has one more detail. Of the chosen tokens, 80% become `[MASK]`, 10% become a random token and 10% stay as they are. The model then cannot rely on seeing `[MASK]`, which never occurs in the texts it is used on later.

Because no labels are needed, the amount of training text is limited only by what can be collected and computed. BERT was pre-trained on the English Wikipedia and a collection of books, about 3.3 billion words together. GPT-2 was pre-trained on about 40 GB of text from web pages.

The result of **pre-training** is a model that knows a lot about language and has been taught no task in particular. The rest of this track is about what such a model looks like and how to put it to use.

Next: the two recipes need two kinds of attention. BERT reads, GPT writes.
