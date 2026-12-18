---
title: Frozen features
summary: Keep a pre-trained model as it is and train only a small layer on top. Eight labelled reviews are enough to judge words never seen.
minutes: 12
level: Intermediate
concepts: transfer learning, frozen weights, feature extraction, classification head, logistic regression
---

A pre-trained model has seen more text than a person reads in a lifetime. Your own task comes with far less: perhaps a few hundred labelled examples, perhaps eight. **Transfer learning** means carrying over what the big model learned from its data to your task.

The cheapest way to do it has two parts. The pre-trained model is **frozen**: it is used as it is and no step of training changes it. It turns each text into a vector. On top sits a small new layer, the **head**, which turns that vector into the answer to your task. Only the head is trained.

In this lesson the task is to tell a positive film review from a negative one. There are eight labelled reviews to learn from. The test reviews use other opinion words: "superb" and "awful" never occur in the training set.

A real pre-trained model does not fit into this page, so the setup has a small stand-in: `E`, a table with a vector of 8 numbers for each of 25 words. It was not learned from text. It is computed from three properties of a word (whether it is praise or blame, whether it names a part of a film, whether it is a small grammar word), mixed into 8 numbers with some noise on top. That copies the one feature of real word vectors that matters here: words that are used alike have similar vectors. In a real model nobody writes such properties down. They come out of pre-training.

The setup also has `cosine(a, b)` from the track on word vectors, `sigmoid(z)`, and `loss(w, b, X, y)` for the head you will train.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

positive = ["good", "great", "loved", "fun", "wonderful", "superb", "enjoyed", "brilliant"]
negative = ["bad", "boring", "hated", "dull", "terrible", "awful", "disliked", "dreadful"]
things = ["film", "acting", "story", "plot", "ending"]
small_words = ["a", "the", "i", "was"]
vocab = positive + negative + things + small_words
word_to_id = {word: i for i, word in enumerate(vocab)}
d = 8

def pretrained_table():
    """A small stand-in for word vectors learned from a huge amount of text."""
    rng = np.random.default_rng(0)
    properties = np.zeros((len(vocab), 3))
    properties[[word_to_id[w] for w in positive], 0] = 1      # praise
    properties[[word_to_id[w] for w in negative], 0] = -1     # blame
    properties[[word_to_id[w] for w in things], 1] = 1        # a part of a film
    properties[[word_to_id[w] for w in small_words], 2] = 1   # a small grammar word
    mix = rng.normal(size=(3, d))
    return properties @ mix + 0.3 * rng.normal(size=(len(vocab), d))

E = pretrained_table()

# The labelled data: 1 is a positive review, 0 a negative one.
train_texts = ["a good film", "the acting was great", "i loved the ending", "the story was fun",
               "a bad story", "the plot was boring", "i hated the acting", "the film was dull"]
y_train = np.array([1, 1, 1, 1, 0, 0, 0, 0])

# The test reviews come in pairs. Their opinion words do not occur in the training set.
test_texts = ["a wonderful film", "a terrible film",
              "the acting was superb", "the acting was awful",
              "i enjoyed the ending", "i disliked the ending",
              "the plot was brilliant", "the plot was dreadful"]
y_test = np.array([1, 0, 1, 0, 1, 0, 1, 0])

def cosine(a, b):
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

def loss(w, b, X, y):
    """Cross-entropy for two classes: p is the probability of class 1."""
    p = sigmoid(X @ w + b)
    return float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p)))
```

## step: neighbours

First look at what the table knows. "great" is in the training set. "superb" and "awful" are not: no label will ever say which of the two is praise.

Take the vectors of "superb" and "awful" out of the table, as the starter does for "great". Then compute two cosine similarities with `cosine` from the setup: `near` between "great" and "superb", and `far` between "great" and "awful".

```python starter
great = E[word_to_id["great"]]
superb = ...
awful = ...
near = ...
far = ...
print("great and superb:", round(near, 2))
print("great and awful: ", round(far, 2))
```

```python solution
great = E[word_to_id["great"]]
superb = E[word_to_id["superb"]]
awful = E[word_to_id["awful"]]
near = cosine(great, superb)
far = cosine(great, awful)
print("great and superb:", round(near, 2))
print("great and awful: ", round(far, 2))
```

```python check
_need("superb", "awful", "near", "far")
_E = pretrained_table()
_g, _s, _a = _E[word_to_id["great"]], _E[word_to_id["superb"]], _E[word_to_id["awful"]]
assert isinstance(superb, np.ndarray) and superb.shape == (d,) and np.allclose(superb, _s), "`superb` should be the row of that word in the table: `E[word_to_id[\"superb\"]]`."
assert isinstance(awful, np.ndarray) and awful.shape == (d,) and np.allclose(awful, _a), "`awful` should be the row of that word in the table: `E[word_to_id[\"awful\"]]`."
assert isinstance(near, (float, np.floating)) and isinstance(far, (float, np.floating)), "`near` and `far` should be numbers: `cosine(great, superb)` and `cosine(great, awful)`."
assert not (abs(near - cosine(_g, _a)) < 1e-9 and abs(far - cosine(_g, _s)) < 1e-9), "The two are swapped: `near = cosine(great, superb)` and `far = cosine(great, awful)`."
assert abs(near - cosine(_g, _s)) < 1e-9, "`near` should be the cosine similarity of `great` and `superb`: `cosine(great, superb)`."
assert abs(far - cosine(_g, _a)) < 1e-9, "`far` should be the cosine similarity of `great` and `awful`: `cosine(great, awful)`."
```

- hint: The row of a word is `E[word_to_id["superb"]]`, as in the first line.
- hint: `superb = E[word_to_id["superb"]]`, `awful = E[word_to_id["awful"]]`, then `near = cosine(great, superb)` and `far = cosine(great, awful)`

> success: 0.91 and -0.92. The table puts "superb" next to "great" and "awful" on the opposite side. That knowledge is in the table before any label is used, and it is what the eight reviews will be able to lean on.

## step: sentence-vector

The head needs one vector for each review. The simplest choice is the one from the lesson on the embedding table: the mean of the vectors of its words.

Complete `sentence_vector(text)`. The list of ids is there. Look the rows up in `E` and average them with `.mean(axis=0)`. Nothing is assigned to `E` in this lesson: that is all "frozen" means.

The starter tries the function on one review.

```python starter
def sentence_vector(text):
    ids = [word_to_id[word] for word in text.split()]
    return ...

v = sentence_vector("the acting was great")
print(v.shape)
print(v.round(2))
```

```python solution
def sentence_vector(text):
    ids = [word_to_id[word] for word in text.split()]
    return E[ids].mean(axis=0)

v = sentence_vector("the acting was great")
print(v.shape)
print(v.round(2))
```

```python check
_need("sentence_vector", "v")
assert callable(sentence_vector), "`sentence_vector` should be a function: `def sentence_vector(text):`."
_E = pretrained_table()
_rows = _E[[word_to_id["the"], word_to_id["plot"], word_to_id["was"], word_to_id["superb"]]]
_got = sentence_vector("the plot was superb")
assert _got is not None and _got is not Ellipsis, "`sentence_vector` returns nothing yet: `return E[ids].mean(axis=0)`."
assert isinstance(_got, np.ndarray) and _got.shape != (4, d), "That is one vector for each word. Average them into one: `return E[ids].mean(axis=0)`."
assert isinstance(_got, np.ndarray) and _got.shape == (d,), "`sentence_vector` should return one vector of 8 numbers. `axis=0` averages over the words: `return E[ids].mean(axis=0)`."
assert not np.allclose(_got, _rows.sum(axis=0)), "That is the sum of the word vectors. Take their mean, so that a long review does not get a longer vector: `return E[ids].mean(axis=0)`."
assert np.allclose(_got, _rows.mean(axis=0)), "`sentence_vector` should be the mean of the rows of `E` for the words of the text: `return E[ids].mean(axis=0)`."
assert np.allclose(sentence_vector("film"), _E[word_to_id["film"]]), "For a text of one word the result should be the vector of that word: `return E[ids].mean(axis=0)`."
assert isinstance(v, np.ndarray) and v.shape == (d,) and np.allclose(v, _E[[word_to_id[w] for w in "the acting was great".split()]].mean(axis=0)), "`v` should be `sentence_vector(\"the acting was great\")`, as in the starter."
```

- hint: `E[ids]` is a table with one row for each word of the text.
- hint: `return E[ids].mean(axis=0)`

> success: One vector of 8 numbers for a review of four words. A review of three words gives 8 numbers as well, so every review can go into the same classifier. From here on a review is these numbers.

## step: train-head

The head is the smallest classifier there is, a single neuron: a weight for each of the 8 features, a bias, and a sigmoid. Its output `p = sigmoid(X @ w + b)` is the probability that a review is positive. This model is called **logistic regression**.

It is trained by gradient descent on the cross-entropy. The gradient is as short as it was for the softmax: the probabilities minus the labels, passed back to the weights and averaged over the `n` examples.

$$\frac{\partial L}{\partial w} = \frac{1}{n} X^\top (p - y) \qquad \frac{\partial L}{\partial b} = \frac{1}{n} \sum_i (p_i - y_i)$$

In NumPy that is `X.T @ (p - y) / len(y)` and `np.mean(p - y)`. Fill in the three lines of the loop.

The first two lines of the starter turn both sets of reviews into tables with one row for each review. The lines after the function train the head on the training table.

```python starter
X_train = np.array([sentence_vector(text) for text in train_texts])
X_test = np.array([sentence_vector(text) for text in test_texts])

def train_head(X, y, steps=300, lr=1.0):
    w = np.zeros(X.shape[1])   # one weight for each feature
    b = 0.0
    for step in range(steps):
        p = ...
        dw = ...
        db = ...
        w = w - lr * dw
        b = b - lr * db
    return w, b

w, b = train_head(X_train, y_train)
print(X_train.shape, X_test.shape)
print("loss before:", round(loss(np.zeros(d), 0.0, X_train, y_train), 4))
print("loss after: ", round(loss(w, b, X_train, y_train), 4))
print(sigmoid(X_train @ w + b).round(2))
```

```python solution
X_train = np.array([sentence_vector(text) for text in train_texts])
X_test = np.array([sentence_vector(text) for text in test_texts])

def train_head(X, y, steps=300, lr=1.0):
    w = np.zeros(X.shape[1])   # one weight for each feature
    b = 0.0
    for step in range(steps):
        p = sigmoid(X @ w + b)
        dw = X.T @ (p - y) / len(y)
        db = np.mean(p - y)
        w = w - lr * dw
        b = b - lr * db
    return w, b

w, b = train_head(X_train, y_train)
print(X_train.shape, X_test.shape)
print("loss before:", round(loss(np.zeros(d), 0.0, X_train, y_train), 4))
print("loss after: ", round(loss(w, b, X_train, y_train), 4))
print(sigmoid(X_train @ w + b).round(2))
```

```python check
_need("train_head", "w", "b")
assert callable(train_head), "`train_head` should be a function: `def train_head(X, y, steps=300, lr=1.0):`."

def _train(X, y, steps=300, lr=1.0, sign=1):
    w, b = np.zeros(X.shape[1]), 0.0
    for _ in range(steps):
        p = 1 / (1 + np.exp(-(X @ w + b)))
        w, b = w - sign * lr * X.T @ (p - y) / len(y), b - sign * lr * np.mean(p - y)
    return w, b

_A = np.array([[1.0, 0.0, 2.0], [0.0, 1.0, 1.0], [2.0, 1.0, 0.0], [1.0, 3.0, 1.0], [0.0, 2.0, 2.0]])
_t = np.array([1, 0, 1, 0, 0])
_got = train_head(_A, _t, steps=1, lr=0.5)
assert isinstance(_got, tuple) and len(_got) == 2, "`train_head` should return the weights and the bias: keep `return w, b`."
_w, _b = _got
assert isinstance(_w, np.ndarray) and _w.shape == (3,), "The weights should stay one number for each feature. The gradient is `dw = X.T @ (p - y) / len(y)`."
assert isinstance(_b, (float, np.floating)), "The bias should stay one number: `db = np.mean(p - y)`."
_step = _train(_A, _t, 1, 0.5)[0]
assert not np.allclose(_w, -_step), "The weights move the wrong way. The gradient is the probabilities minus the labels: `dw = X.T @ (p - y) / len(y)` and `db = np.mean(p - y)`."
assert not np.allclose(_w, _step * len(_t)), "The gradient should be an average over the examples. Divide by their number: `dw = X.T @ (p - y) / len(y)`."
assert np.allclose(_w, _step), "In the loop: `p = sigmoid(X @ w + b)`, then `dw = X.T @ (p - y) / len(y)`."
assert np.isclose(_b, _train(_A, _t, 1, 0.5)[1]), "The gradient of the bias is the mean of the probabilities minus the labels: `db = np.mean(p - y)`."
_w, _b = train_head(_A, _t, steps=3, lr=0.5)
assert np.allclose(_w, _train(_A, _t, 3, 0.5)[0]), "Compute `p` again in every pass of the loop, from the current `w` and `b`: `p = sigmoid(X @ w + b)`, then `dw = X.T @ (p - y) / len(y)`."
assert np.isclose(_b, _train(_A, _t, 3, 0.5)[1]), "After three steps the bias is not right. Update it in every pass with `db = np.mean(p - y)`, as the starter does."
_E = pretrained_table()
_Xtr = np.array([_E[[word_to_id[v] for v in t.split()]].mean(axis=0) for t in train_texts])
_wr, _br = _train(_Xtr, y_train)
assert isinstance(w, np.ndarray) and w.shape == (d,) and np.allclose(w, _wr) and np.isclose(b, _br), "`w` and `b` should be the head trained on the eight reviews with the default settings: `w, b = train_head(X_train, y_train)`."
```

- hint: The first line is the forward pass: `p = sigmoid(X @ w + b)`.
- hint: `dw = X.T @ (p - y) / len(y)` and `db = np.mean(p - y)`

> success: Two tables of shape (8, 8): eight reviews of 8 numbers each. On the training table the loss falls from 0.6931, the loss of saying 0.5 to everything, to 0.016. The head gives the four positive reviews a probability of 0.98 or 0.99 and the four negative ones 0.01 or 0.02. That is the training set, though. A model with 9 numbers can learn 8 answers by heart.

## step: unseen-words

The real question is the test set. Its opinion words, "wonderful", "terrible", "superb", "awful" and four more, were in no training review. The head has never been told what they mean.

Complete `accuracy(w, b, X, y)`: the share of the reviews for which the prediction is right. The prediction is "positive" when the probability is above 0.5. Then compute `acc_test` on the test set.

```python starter
def accuracy(w, b, X, y):
    pred = ...
    return float(np.mean(pred == y))

acc_train = accuracy(w, b, X_train, y_train)
acc_test = ...
for text, p in zip(test_texts, sigmoid(X_test @ w + b)):
    print(f"{p:.2f}  {text}")
print("train:", acc_train, " test:", acc_test)
```

```python solution
def accuracy(w, b, X, y):
    pred = sigmoid(X @ w + b) > 0.5
    return float(np.mean(pred == y))

acc_train = accuracy(w, b, X_train, y_train)
acc_test = accuracy(w, b, X_test, y_test)
for text, p in zip(test_texts, sigmoid(X_test @ w + b)):
    print(f"{p:.2f}  {text}")
print("train:", acc_train, " test:", acc_test)
```

```python check
_need("accuracy", "acc_test")
assert callable(accuracy), "`accuracy` should be a function: `def accuracy(w, b, X, y):`."
_A = np.array([[2.0, 0.0], [0.0, 2.0], [1.0, 1.0], [3.0, 1.0]])
_got = accuracy(np.array([1.0, -1.0]), 0.5, _A, np.array([1, 0, 0, 1]))
assert isinstance(_got, float), "`accuracy` should return a number between 0 and 1: keep `return float(np.mean(pred == y))`."
assert abs(_got - 0.25) > 1e-9, "The prediction is 1 when the probability is above 0.5, not below: `pred = sigmoid(X @ w + b) > 0.5`."
assert abs(_got - 0.75) < 1e-9, "`pred` should be `True` where the probability of a positive review is above 0.5: `pred = sigmoid(X @ w + b) > 0.5`."

def _train(X, y, steps=300, lr=1.0):
    w, b = np.zeros(X.shape[1]), 0.0
    for _ in range(steps):
        p = 1 / (1 + np.exp(-(X @ w + b)))
        w, b = w - lr * X.T @ (p - y) / len(y), b - lr * np.mean(p - y)
    return w, b

_E = pretrained_table()
_Xtr = np.array([_E[[word_to_id[v] for v in t.split()]].mean(axis=0) for t in train_texts])
_Xte = np.array([_E[[word_to_id[v] for v in t.split()]].mean(axis=0) for t in test_texts])
_w, _b = _train(_Xtr, y_train)
_ref = float(np.mean((_Xte @ _w + _b > 0) == y_test))
assert isinstance(acc_test, (float, np.floating)), "`acc_test` should be a number: `accuracy(w, b, X_test, y_test)`."
assert abs(acc_test - _ref) < 1e-9, "`acc_test` should be the accuracy of the trained head on the test reviews: `accuracy(w, b, X_test, y_test)`."
```

- hint: The probabilities are `sigmoid(X @ w + b)`. Comparing them with 0.5 gives `True` and `False`.
- hint: `pred = sigmoid(X @ w + b) > 0.5` and `acc_test = accuracy(w, b, X_test, y_test)`

> success: 8 of 8, and not by a narrow margin: every positive review gets at least 0.97, every negative one at most 0.01. The head learned from "good", "great", "loved" and "fun" which direction in the space of vectors means praise. The frozen table had put "superb" and "wonderful" in that direction long before.

## step: from-scratch

Was the table needed? Train the same head without it.

Without pre-trained vectors, a review becomes a vector of word counts, as in a bag of words: one number for each of the 25 words of the vocabulary, saying how often the word occurs. Nothing is known about any word in advance.

Complete `count_vector(text)`. Then train a head on the counts with your `train_head`, as `w_bow` and `b_bow`, and compute `acc_bow`, its accuracy on the test counts.

```python starter
def count_vector(text):
    counts = np.zeros(len(vocab))
    for word in text.split():
        ...
    return counts

C_train = np.array([count_vector(text) for text in train_texts])
C_test = np.array([count_vector(text) for text in test_texts])
w_bow, b_bow = ...
acc_bow = ...
print("train:", accuracy(w_bow, b_bow, C_train, y_train), " test:", acc_bow)
for text, p in zip(test_texts, sigmoid(C_test @ w_bow + b_bow)):
    print(f"{p:.2f}  {text}")
print("weight of superb:", w_bow[word_to_id["superb"]], " weight of awful:", w_bow[word_to_id["awful"]])
```

```python solution
def count_vector(text):
    counts = np.zeros(len(vocab))
    for word in text.split():
        counts[word_to_id[word]] += 1
    return counts

C_train = np.array([count_vector(text) for text in train_texts])
C_test = np.array([count_vector(text) for text in test_texts])
w_bow, b_bow = train_head(C_train, y_train)
acc_bow = accuracy(w_bow, b_bow, C_test, y_test)
print("train:", accuracy(w_bow, b_bow, C_train, y_train), " test:", acc_bow)
for text, p in zip(test_texts, sigmoid(C_test @ w_bow + b_bow)):
    print(f"{p:.2f}  {text}")
print("weight of superb:", w_bow[word_to_id["superb"]], " weight of awful:", w_bow[word_to_id["awful"]])
```

```python check
_need("count_vector", "w_bow", "b_bow", "acc_bow")
assert callable(count_vector), "`count_vector` should be a function: `def count_vector(text):`."
_got = count_vector("the film was the film")
assert isinstance(_got, np.ndarray) and _got.shape == (len(vocab),), "`count_vector` should return one number for each word of the vocabulary: keep `counts = np.zeros(len(vocab))` and `return counts`."
assert _got.sum() > 0, "`count_vector` returns only zeros. In the loop, add 1 at the position of the word: `counts[word_to_id[word]] += 1`."
assert _got[word_to_id["the"]] != 1, "A word that occurs twice should count twice. Add 1 each time: `counts[word_to_id[word]] += 1`."
assert _got[word_to_id["the"]] == 2 and _got[word_to_id["film"]] == 2 and _got[word_to_id["was"]] == 1 and _got.sum() == 5, "`count_vector` should count each word at its own position: `counts[word_to_id[word]] += 1`."

def _counts(text):
    v = np.zeros(len(vocab))
    for word in text.split():
        v[word_to_id[word]] += 1
    return v

def _train(X, y, steps=300, lr=1.0):
    w, b = np.zeros(X.shape[1]), 0.0
    for _ in range(steps):
        p = 1 / (1 + np.exp(-(X @ w + b)))
        w, b = w - lr * X.T @ (p - y) / len(y), b - lr * np.mean(p - y)
    return w, b

_Ctr = np.array([_counts(t) for t in train_texts])
_Cte = np.array([_counts(t) for t in test_texts])
_w, _b = _train(_Ctr, y_train)
assert isinstance(w_bow, np.ndarray) and w_bow.shape != (d,), "`w_bow` has 8 weights: that is a head on the sentence vectors. Train it on the counts: `train_head(C_train, y_train)`."
assert isinstance(w_bow, np.ndarray) and w_bow.shape == (len(vocab),) and np.allclose(w_bow, _w) and np.isclose(b_bow, _b), "`w_bow` and `b_bow` should be a head trained on the counts of the training reviews: `w_bow, b_bow = train_head(C_train, y_train)`."
assert isinstance(acc_bow, (float, np.floating)) and abs(acc_bow - float(np.mean((_Cte @ _w + _b > 0) == y_test))) < 1e-9, "`acc_bow` should be the accuracy of the new head on the test counts: `accuracy(w_bow, b_bow, C_test, y_test)`."
```

- hint: In the loop, the position of a word is `word_to_id[word]`. Add 1 there with `+= 1`.
- hint: `counts[word_to_id[word]] += 1`, then `w_bow, b_bow = train_head(C_train, y_train)` and `acc_bow = accuracy(w_bow, b_bow, C_test, y_test)`

> success: Right on all 8 training reviews and on 4 of the 8 test reviews: no better than a coin. Look at the pairs. "the acting was superb" and "the acting was awful" both get 0.63. They differ in one word, and its weight is 0.0: a word that never occurred in training never got a gradient. The count model cannot tell the two reviews apart, so it is wrong on one review of every pair. This would be the same for any eight training reviews without those words.

## step: what-was-trained

Count what was learned from the eight reviews and what was brought along.

Compute `frozen`, the number of entries of the table `E`, and `trainable`, the numbers of the head on top of it: its weights `w` and its one bias. `a.size` is the number of entries of an array.

```python starter
frozen = ...
trainable = ...
print("frozen:   ", frozen)
print("trainable:", trainable)
print("head on counts:", w_bow.size + 1)
```

```python solution
frozen = E.size
trainable = w.size + 1
print("frozen:   ", frozen)
print("trainable:", trainable)
print("head on counts:", w_bow.size + 1)
```

```python check
_need("frozen", "trainable")
assert isinstance(frozen, (int, np.integer)) and not isinstance(frozen, bool), "`frozen` should be a whole number: `E.size`."
assert frozen != len(vocab), "That is the number of rows of the table. Count all its entries: `E.size`."
assert frozen == len(vocab) * d, "`frozen` should be the number of entries of the table, 25 rows of 8 numbers: `E.size`."
assert isinstance(trainable, (int, np.integer)) and not isinstance(trainable, bool), "`trainable` should be a whole number: `w.size + 1`."
assert trainable != d, "The bias is trained as well. Add 1 for it: `w.size + 1`."
assert trainable != len(vocab) + 1, "That is the head on the word counts. The head on the frozen table has the weights `w`: `w.size + 1`."
assert trainable == d + 1, "`trainable` should be the 8 weights of the head and its bias: `w.size + 1`."
```

- hint: The table is `E` and the weights of the head are `w`. The bias is one more number.
- hint: `frozen = E.size` and `trainable = w.size + 1`

> success: 200 numbers were brought along and 9 were trained. The head on the counts trained 26 numbers and did worse, because none of them knew anything beforehand. With a real model the two sides are further apart: BERT in its base size has about 110 million parameters and vectors of 768 numbers, so a head like this one would train 769 numbers on top of 110 million frozen ones.

## recap

**Transfer learning** with **frozen** features, in three moves: let the pre-trained model turn every text into a vector, leave that model untouched, and train a small **head** on the vectors.

```python
def sentence_vector(text):
    ids = [word_to_id[word] for word in text.split()]
    return E[ids].mean(axis=0)            # E is frozen: read, never changed

def train_head(X, y, steps=300, lr=1.0):
    w, b = np.zeros(X.shape[1]), 0.0
    for step in range(steps):
        p = sigmoid(X @ w + b)
        w = w - lr * X.T @ (p - y) / len(y)
        b = b - lr * np.mean(p - y)
    return w, b
```

- Eight labelled reviews were enough to judge reviews with words the head had never seen: 8 of 8 right, against 4 of 8 for the same head on word counts.
- The labels did not teach the meaning of words. They only had to point out which direction, in a space that pre-training had already arranged, belongs to the task.
- Training is cheap. Only the head gets gradients, and the vectors of the frozen model can be computed once and stored.

The table of this lesson was a stand-in with 200 numbers, built so that similar words have similar vectors. A real pre-trained model learns that from text, and it does more than look words up: a transformer returns vectors that depend on the whole sentence, so the "good" in "not good" gets another vector than the "good" in "good film". In a table every word has one vector, wherever it stands. The method is the same. The text goes through the frozen model, one vector for the text is taken from its last layer, and a head is trained on it. This is called **feature extraction**.

Its limit is the word "frozen": the model cannot adapt to the task. If the features do not hold what the task needs, no head can find it.

Next: let the pre-trained weights move as well. Fine-tuning, and what can go wrong with it.
