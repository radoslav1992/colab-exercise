---
title: Classifying points
summary: With a softmax output, the network learns which spots on a lawn get wet, and is tested on spots it never saw.
minutes: 11
level: Intermediate
concepts: classification, one-hot, softmax and cross-entropy, accuracy, held-out data
---

So far the network had one output, and its loss was the mean squared error. Many tasks are a choice instead: which of several classes does an input belong to? For that the network gets one output for each class, a score. A softmax turns the scores into probabilities, and the cross-entropy measures them. You have met both. In this lesson you put them on top of the network, train it, and test it.

The task is made up. A sprinkler stands in the middle of a lawn and waters everything closer than 0.7 metres. Each example is a spot on the lawn, given by its two coordinates in metres, measured from the sprinkler, and its class is dry (0) or wet (1). The wet spots form a disc with dry spots all around it, so no straight line separates the two classes. The network is never told the rule, or that the shape is round. It sees 30 spots and their classes. Ten more spots are kept aside, to test it on places it has never seen.

The setup makes the spots with a seeded generator, so that they are the same every time, and holds finished versions of the earlier pieces. The network has 2 inputs, 8 hidden neurons and 2 outputs, one score for each class. As in the softmax lesson, the scores are called **logits**, so `forward` now returns `z1`, `h` and `logits`.

```python setup
import numpy as np

classes = ["dry", "wet"]

def make_spots(rng, count):
    """Random spots on the lawn, from -1 to 1 metre in each direction, and whether they get wet."""
    X = rng.uniform(-1, 1, size=(count, 2))
    y = ((X ** 2).sum(axis=1) < 0.7 ** 2).astype(int)   # 1 (wet) closer than 0.7 metres to the sprinkler
    return X, y

rng = np.random.default_rng(2)
X_train, y_train = make_spots(rng, 30)   # the network learns from these 30
X_test, y_test = make_spots(rng, 10)     # and is tested on these 10, which it never trains on
n = len(X_train)

def relu(z):
    return np.maximum(z, 0)

def cross_entropy(probs, labels):
    p_right = probs[np.arange(len(labels)), labels]
    return -np.mean(np.log(p_right))

def init_weights(seed):
    """Random weights for 2 inputs, 8 hidden neurons and 2 outputs. Biases start at 0."""
    rng = np.random.default_rng(seed)
    W1 = rng.normal(size=(2, 8))
    b1 = np.zeros(8)
    W2 = rng.normal(size=(8, 2))
    b2 = np.zeros(2)
    return W1, b1, W2, b2

def forward(X, W1, b1, W2, b2):
    z1 = X @ W1 + b1
    h = relu(z1)
    logits = h @ W2 + b2   # one score for each class
    return z1, h, logits

def backward(X, z1, h, d_logits, W2):
    """From d_logits, the slope of the loss at the output, to the slope for every weight."""
    dW2 = h.T @ d_logits
    db2 = d_logits.sum(axis=0)
    d_z1 = (d_logits @ W2.T) * (z1 > 0)
    dW1 = X.T @ d_z1
    db1 = d_z1.sum(axis=0)
    return dW1, db1, dW2, db2

def numerical_gradient(f, A, eps=1e-6):
    """Nudge each entry of A up and down by eps, and measure how much f() changes."""
    grad = np.zeros_like(A)
    for i in np.ndindex(A.shape):
        old = A[i]
        A[i] = old + eps
        up = f()
        A[i] = old - eps
        down = f()
        A[i] = old
        grad[i] = (up - down) / (2 * eps)
    return grad
```

## step: softmax-rows

The softmax you wrote works on one row of scores. Here `logits` is a table: one row for each spot, one column for each class. Each row needs its own softmax, so the largest score and the sum have to be taken row by row.

Most NumPy functions take `axis=1` for "along each row", and `keepdims=True` keeps the result as a column, so that subtracting or dividing by it works row by row. An example with other values:

```python
t = np.array([[1.0, 5.0], [3.0, 2.0]])
t.max(axis=1)                       # array([5., 3.])          the largest of each row
t.max(axis=1, keepdims=True)        # array([[5.], [3.]])      the same, as a column
t - t.max(axis=1, keepdims=True)    # array([[-4., 0.], [0., -1.]])
```

Complete `softmax(z)` for a table of scores. The lines after it run the untrained network on the 30 training spots.

```python starter
def softmax(z):
    z = z - ...
    exps = np.exp(z)
    return exps / ...

W1, b1, W2, b2 = init_weights(0)
z1, h, logits = forward(X_train, W1, b1, W2, b2)
probs = softmax(logits)
print(probs[:4].round(3))
print("loss:", cross_entropy(probs, y_train))
```

```python solution
def softmax(z):
    z = z - z.max(axis=1, keepdims=True)
    exps = np.exp(z)
    return exps / exps.sum(axis=1, keepdims=True)

W1, b1, W2, b2 = init_weights(0)
z1, h, logits = forward(X_train, W1, b1, W2, b2)
probs = softmax(logits)
print(probs[:4].round(3))
print("loss:", cross_entropy(probs, y_train))
```

```python check
_need("softmax", "probs")
assert callable(softmax), "`softmax` should be a function: `def softmax(z):`."
_t = np.array([[1.0, 2.0, 3.0], [0.0, 0.0, 0.0]])
with np.errstate(all="ignore"):
    _r = softmax(_t)
assert isinstance(_r, np.ndarray) and _r.shape == (2, 3), "`softmax` should return a table of the same shape as the one it is given."
assert np.allclose(_r.sum(axis=1), 1), "Each row should add up to 1, not the whole table. Divide by the sums of the rows: `exps / exps.sum(axis=1, keepdims=True)`."
assert np.allclose(_r, [np.exp([1.0, 2.0, 3.0]) / np.exp([1.0, 2.0, 3.0]).sum(), [1 / 3, 1 / 3, 1 / 3]]), "Each row should be the softmax of that row. Subtract a column and divide by a column: `keepdims=True` in both places."
with np.errstate(all="ignore"):
    _big = softmax(np.array([[1000.0, 1001.0], [0.0, 1.0]]))
assert np.all(np.isfinite(_big)), "`softmax` gives `nan` when one row has much larger scores than another. Subtract each row's own largest score: `z - z.max(axis=1, keepdims=True)`."
assert np.allclose(_big[0], _big[1]), "Scores of 1000 and 1001 should give the same probabilities as 0 and 1: `z - z.max(axis=1, keepdims=True)`."
assert np.allclose(_t, [[1.0, 2.0, 3.0], [0.0, 0.0, 0.0]]), "`softmax` should not change the table it is given. Write `z = z - z.max(axis=1, keepdims=True)`, not `z -= ...`."
_lg = forward(X_train, *init_weights(0))[2]
_p = np.exp(_lg) / np.exp(_lg).sum(axis=1, keepdims=True)
assert isinstance(probs, np.ndarray) and probs.shape == (30, 2) and np.allclose(probs, _p), "`probs` should be `softmax(logits)` for the weights of `init_weights(0)`. Keep the lines after the function as they are."
```

- hint: The largest score of each row is `z.max(axis=1, keepdims=True)`, and the sum of each row is `exps.sum(axis=1, keepdims=True)`.
- hint: `z = z - z.max(axis=1, keepdims=True)` and `return exps / exps.sum(axis=1, keepdims=True)`

> success: Every row adds up to 1. The untrained network gives each spot a guess that has nothing to do with the sprinkler, and the loss is 0.85, a little worse than 0.69, the loss of saying one half for every spot.

## step: one-hot

The loss needs the right class of each spot, which `y_train` holds as 0 or 1. The gradient in the next step needs the same thing in another form: as the probabilities a perfect network would give. For a wet spot that is the row `[0, 1]`, for a dry one `[1, 0]`. This is called a **one-hot** row: a 1 at the position of the right class, 0 everywhere else.

`np.eye(2)` is the table `[[1, 0], [0, 1]]`, and indexing it with a list of positions takes one row for each of them. An example with three classes:

```python
np.eye(3)[[2, 0]]    # array([[0., 0., 1.], [1., 0., 0.]])
```

Compute `onehot`, one row for each training spot.

```python starter
onehot = ...
print(y_train[:4])
print(onehot[:4])
```

```python solution
onehot = np.eye(2)[y_train]
print(y_train[:4])
print(onehot[:4])
```

```python check
_need("onehot")
assert isinstance(onehot, np.ndarray), "`onehot` should be a NumPy array: `np.eye(2)[y_train]`."
assert onehot.shape == (30, 2), "`onehot` should have one row for each of the 30 spots and one column for each class: `np.eye(2)[y_train]`."
assert np.allclose(onehot.sum(axis=1), 1), "Each row of `onehot` should have exactly one 1: `np.eye(2)[y_train]`."
assert np.allclose(onehot[:, 1], y_train), "The 1 should be at the position of the right class: column 1 for a wet spot, column 0 for a dry one. Use `np.eye(2)[y_train]`."
```

- hint: Index `np.eye(2)` with the whole array `y_train`.
- hint: `onehot = np.eye(2)[y_train]`

> success: The first four spots are wet, dry, wet, dry, and the rows say the same: `[0, 1]`, `[1, 0]`, `[0, 1]`, `[1, 0]`.

## step: gradient

The backward pass starts with the slope of the loss for every logit. For the mean squared error that was `2 * (out - Y) / n`. For the softmax followed by the cross-entropy, the chain rule runs through the exponentials, the sum and the logarithm, and nearly all of it cancels. For spot $i$ and class $j$:

$$\frac{\partial L}{\partial z_{ij}} = \frac{1}{n} (p_{ij} - t_{ij})$$

Here $p$ is `probs`, $t$ is `onehot`, and the $\frac{1}{n}$ is there because the loss is a mean over the $n$ spots. The right class gets $p - 1$, which is negative: raising its score lowers the loss. Every other class gets its own probability, which is positive: raising its score raises the loss, and the more probability it already takes, the steeper the slope.

Compute `d_logits`. The starter checks it against the slow method from the backpropagation lesson: it nudges every logit and measures the loss.

```python starter
d_logits = ...
print(d_logits[:4].round(4))

def loss_of_logits():
    return cross_entropy(softmax(logits), y_train)

print("largest difference:", np.abs(d_logits - numerical_gradient(loss_of_logits, logits)).max())
```

```python solution
d_logits = (probs - onehot) / n
print(d_logits[:4].round(4))

def loss_of_logits():
    return cross_entropy(softmax(logits), y_train)

print("largest difference:", np.abs(d_logits - numerical_gradient(loss_of_logits, logits)).max())
```

```python check
_need("d_logits")
_lg = forward(X_train, *init_weights(0))[2]
_p = np.exp(_lg) / np.exp(_lg).sum(axis=1, keepdims=True)
_t = np.eye(2)[y_train]
assert isinstance(d_logits, np.ndarray) and d_logits.shape == (30, 2), "`d_logits` should have the shape of `logits`, 30 rows and 2 columns: `(probs - onehot) / n`."
assert not np.allclose(d_logits, _p - _t), "Divide by `n`, because the loss is the mean over the 30 spots: `(probs - onehot) / n`."
assert not np.allclose(d_logits, (_t - _p) / n), "The sign is the wrong way round. Use `probs - onehot`, not `onehot - probs`."
assert np.allclose(d_logits, (_p - _t) / n), "`d_logits` should be `(probs - onehot) / n`."
```

- hint: Translate the formula: `probs` minus `onehot`, divided by `n`.
- hint: `d_logits = (probs - onehot) / n`

> success: The difference is below 0.000000001, the rounding error of the nudging. Look at the first row: the spot is wet, so the wet score gets the negative slope, and the two entries of each row add up to 0.

## step: train-step

The training step of the last lesson needs two new lines, and nothing else changes: the softmax after the forward pass, and the new start of the backward pass. `backward` does not care which loss produced `d_logits`.

Fill in the two lines. The loop below the function trains from `init_weights(0)` for 1000 steps with a learning rate of 0.5, and prints the loss every 100 steps.

```python starter
def train_step(W1, b1, W2, b2, lr):
    z1, h, logits = forward(X_train, W1, b1, W2, b2)       # forward
    probs = ...
    loss = cross_entropy(probs, y_train)                    # loss
    d_logits = ...                                          # backward
    dW1, db1, dW2, db2 = backward(X_train, z1, h, d_logits, W2)
    return W1 - lr * dW1, b1 - lr * db1, W2 - lr * dW2, b2 - lr * db2, loss   # update

W1, b1, W2, b2 = init_weights(0)
losses = []
for step in range(1000):
    W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.5)
    losses.append(loss)
    if step % 100 == 0:
        print(step, round(loss, 4))
print("last loss:", losses[-1])
```

```python solution
def train_step(W1, b1, W2, b2, lr):
    z1, h, logits = forward(X_train, W1, b1, W2, b2)       # forward
    probs = softmax(logits)
    loss = cross_entropy(probs, y_train)                    # loss
    d_logits = (probs - onehot) / n                         # backward
    dW1, db1, dW2, db2 = backward(X_train, z1, h, d_logits, W2)
    return W1 - lr * dW1, b1 - lr * db1, W2 - lr * dW2, b2 - lr * db2, loss   # update

W1, b1, W2, b2 = init_weights(0)
losses = []
for step in range(1000):
    W1, b1, W2, b2, loss = train_step(W1, b1, W2, b2, lr=0.5)
    losses.append(loss)
    if step % 100 == 0:
        print(step, round(loss, 4))
print("last loss:", losses[-1])
```

```python check
_need("train_step", "losses")
assert callable(train_step), "`train_step` should be a function."
_old = init_weights(3)
_got = train_step(*_old, lr=0.1)
assert isinstance(_got, tuple) and len(_got) == 5, "`train_step` should return five things: `return W1, b1, W2, b2, loss`."
_z1 = X_train @ _old[0] + _old[1]
_h = np.maximum(_z1, 0)
_lg = _h @ _old[2] + _old[3]
_p = np.exp(_lg - _lg.max(axis=1, keepdims=True))
_p = _p / _p.sum(axis=1, keepdims=True)
_ce = -np.mean(np.log(_p[np.arange(n), y_train]))
assert isinstance(_got[4], (float, np.floating)) and abs(_got[4] - _ce) < 1e-9, "The loss `train_step` returns is wrong. The probabilities are the softmax of the scores: `probs = softmax(logits)`."
_d = (_p - np.eye(2)[y_train]) / n
assert isinstance(_got[2], np.ndarray) and _got[2].shape == (8, 2), "The new `W2` should have the shape of the old one, 8 rows and 2 columns. Keep the `return` line as it is."
assert not np.allclose(_got[2], _old[2] - 0.1 * (_h.T @ (_d * n))), "The steps are 30 times too large. Divide by `n`: `d_logits = (probs - onehot) / n`."
assert np.allclose(_got[2], _old[2] - 0.1 * (_h.T @ _d)), "The weights move the wrong way. The backward pass starts from `d_logits = (probs - onehot) / n`, as in the last step."
assert isinstance(losses, list) and len(losses) == 1000, "`losses` should hold 1000 numbers, one for each step. Keep the loop as it is."
assert losses[-1] < 0.05, "After 1000 steps the loss should be below 0.05. Keep the loop as it is: it starts from `init_weights(0)` and uses `lr=0.5`."
```

- hint: The first line is the softmax of the scores. The second is the line you wrote in the last step.
- hint: `probs = softmax(logits)` and `d_logits = (probs - onehot) / n`

> success: The loss falls from 0.8501 to 0.244 after 100 steps and to about 0.021 at the end. The loop is the one that learned XOR, with a different first and last line in the middle.

## step: predict

A loss of 0.021 sounds good, but the question to ask a classifier is simpler: how often is it right?

The network's answer for a spot is the class with the highest probability. The softmax never changes which score is the largest, so the highest score is enough. `np.argmax(t, axis=1)` gives, for each row of a table, the position of its largest entry.

Complete `predict(X)`: the class the trained network chooses for each spot in `X`. Then compute `train_accuracy`, the fraction of training spots it gets right. `np.mean` of an array of `True` and `False` is the fraction of `True`.

```python starter
def predict(X):
    z1, h, logits = forward(X, W1, b1, W2, b2)
    return ...

train_pred = predict(X_train)
train_accuracy = ...
print(train_pred)
print(y_train)
print("accuracy on the training spots:", train_accuracy)
```

```python solution
def predict(X):
    z1, h, logits = forward(X, W1, b1, W2, b2)
    return np.argmax(logits, axis=1)

train_pred = predict(X_train)
train_accuracy = np.mean(train_pred == y_train)
print(train_pred)
print(y_train)
print("accuracy on the training spots:", train_accuracy)
```

```python check
_need("predict", "train_accuracy")
assert callable(predict), "`predict` should be a function: `def predict(X):`."
_ref = np.argmax(np.maximum(X_train @ W1 + b1, 0) @ W2 + b2, axis=1)
_pr = predict(X_train)
assert isinstance(_pr, np.ndarray), "`predict` should return an array with one class for each spot: `np.argmax(logits, axis=1)`. Without `axis=1`, `np.argmax` gives one position for the whole table."
assert _pr.shape != (2,), "That is one answer for each class. Take the largest entry of each row, not of each column: `np.argmax(logits, axis=1)`."
assert _pr.shape == (30,), "`predict` should return one class for each spot: `np.argmax(logits, axis=1)`."
assert np.array_equal(_pr, _ref), "`predict` should return the position of the largest score in each row: `np.argmax(logits, axis=1)`."
_other = predict(np.array([[0.0, 0.0], [0.9, 0.9], [0.1, -0.2]]))
assert isinstance(_other, np.ndarray) and _other.shape == (3,), "`predict` should work for any spots: run the network on its argument `X`, not on `X_train`."
assert isinstance(train_accuracy, (float, np.floating)), "`train_accuracy` should be a fraction between 0 and 1: `np.mean(train_pred == y_train)`."
assert abs(train_accuracy - np.mean(_ref == y_train)) < 1e-9, "`train_accuracy` should be the fraction of spots where the prediction is right: `np.mean(train_pred == y_train)`."
```

- hint: In `predict`, the largest entry of each row of `logits` is `np.argmax(logits, axis=1)`. For the accuracy, compare `train_pred` with `y_train` and average.
- hint: `return np.argmax(logits, axis=1)` and `train_accuracy = np.mean(train_pred == y_train)`

> success: 1.0: all 30 training spots are right. Before training, the network got 16 of them right, about what a coin would do.

## step: held-out

Getting the training spots right is the easy part: the network has seen them a thousand times. A network can learn its examples and still be wrong everywhere else. The real test is spots it has never seen, **held-out** data. That is what `X_test` and `y_test` are for: ten spots made by the same generator, and never used in training.

Compute `test_pred` and `test_accuracy` for the held-out spots. The loop prints each one: where it is, how far from the sprinkler, the probability the network gives to "wet", and the truth.

```python starter
test_pred = ...
test_accuracy = ...

test_probs = softmax(forward(X_test, W1, b1, W2, b2)[2])
distance = np.sqrt((X_test ** 2).sum(axis=1))
for i in range(len(X_test)):
    print(X_test[i].round(2), "distance:", distance[i].round(2), "wet:", test_probs[i, 1].round(3), "really:", classes[y_test[i]])
print("accuracy on the held-out spots:", test_accuracy)
```

```python solution
test_pred = predict(X_test)
test_accuracy = np.mean(test_pred == y_test)

test_probs = softmax(forward(X_test, W1, b1, W2, b2)[2])
distance = np.sqrt((X_test ** 2).sum(axis=1))
for i in range(len(X_test)):
    print(X_test[i].round(2), "distance:", distance[i].round(2), "wet:", test_probs[i, 1].round(3), "really:", classes[y_test[i]])
print("accuracy on the held-out spots:", test_accuracy)
```

```python check
_need("test_pred", "test_accuracy")
_ref = np.argmax(np.maximum(X_test @ W1 + b1, 0) @ W2 + b2, axis=1)
assert isinstance(test_pred, np.ndarray) and test_pred.shape == (10,), "`test_pred` should hold one class for each of the 10 held-out spots: `predict(X_test)`."
assert np.array_equal(test_pred, _ref), "`test_pred` should be the network's answers for the held-out spots: `predict(X_test)`."
assert isinstance(test_accuracy, (float, np.floating)), "`test_accuracy` should be a fraction between 0 and 1: `np.mean(test_pred == y_test)`."
assert abs(test_accuracy - np.mean(_ref == y_test)) < 1e-9, "`test_accuracy` should be the fraction of held-out spots where the prediction is right: `np.mean(test_pred == y_test)`."
```

- hint: `predict` works for any spots. Then compare its answers with `y_test`, as you did with `y_train`.
- hint: `test_pred = predict(X_test)` and `test_accuracy = np.mean(test_pred == y_test)`

> success: 0.9: nine of ten. The mistake is the spot at (-0.8, -0.1), 0.81 metres out and dry, which the network calls wet with a probability that rounds to 1.0. None of the 30 training spots lies within 0.4 metres of it, and the three closest are all wet. Where it has no examples, the network guesses, and its probabilities do not tell you that it is guessing.

## recap

A classifier is the same network with two changes at the output:

```python
probs = softmax(logits)                 # one probability for each class
loss = cross_entropy(probs, y_train)
d_logits = (probs - onehot) / n         # the start of the backward pass
```

- The network gives one **score** for each class, and the softmax turns the scores into probabilities. Its answer is the class with the highest one.
- The softmax and the cross-entropy together have a short gradient: the probabilities minus the **one-hot** targets, divided by the number of examples.
- **Accuracy** on the training data says little. Accuracy on **held-out** data, which the network never trained on, says how well it does on new inputs. Even there, ten spots are a small test.

This is, in miniature, what happens inside every deep learning library: a forward pass, a loss, a backward pass and an update, in a loop. Real classifiers train on thousands or millions of examples, in small random batches, and hold out a separate set to choose their settings. And nobody writes the backward pass by hand any more: a library records the forward pass and works out every gradient from it, with the same rules you applied here, one operation at a time. That is called **automatic differentiation**.

You can now read a neural network as code: matrix products, an activation, a softmax, and a loop that follows the slopes. Where to go from here: the track "Attention" shows the step at the heart of the transformer, and "A tiny transformer, end to end" builds a small language model from parts like these.
