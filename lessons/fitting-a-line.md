---
title: Fitting a line
summary: Predict a number: the rent of a flat from its size, with a line whose two parameters you search for.
minutes: 9
level: Beginner
concepts: regression, line, mean squared error, grid search
---

Pass or fail is a class: one of a few fixed answers. Many questions ask for a number: how much, how long, how warm. Predicting a number is called **regression**.

The example is the rent of a flat. A bigger flat costs more, and each extra square metre adds roughly the same amount. A model for that is a straight line:

```text
rent = w * size + b
```

`w` is what one square metre adds to the rent. `b` is the part of the rent that does not depend on the size. These are the two **parameters** of the model, and a different pair gives a different line.

In this lesson you write the model, a loss that suits numbers, and a search for the best `w` and `b`. The data is invented: ten flats, with their size in square metres and their rent per month in euros.

```python setup
import numpy as np

# Ten flats: size in square metres, and rent per month in euros.
size = np.array([25.0, 32.0, 40.0, 48.0, 55.0, 63.0, 70.0, 82.0, 90.0, 105.0])
rent = np.array([420.0, 510.0, 540.0, 650.0, 690.0, 780.0, 840.0, 960.0, 1010.0, 1180.0])
```

## step: line

Write the model: `predict(size, w, b)` returns `w * size + b`. Because `size` is a NumPy array, one line of code predicts the rent of all ten flats.

The starter tries a first guess: 12 euros for each square metre and nothing else, so `w = 12` and `b = 0`.

```python starter
def predict(size, w, b):
    return ...

print("predicted:", predict(size, 12, 0))
print("real rent:", rent)
```

```python solution
def predict(size, w, b):
    return w * size + b

print("predicted:", predict(size, 12, 0))
print("real rent:", rent)
```

```python check
_need("predict")
assert callable(predict), "`predict` should be a function: `def predict(size, w, b):`."
_out = predict(size, 12, 0)
assert isinstance(_out, np.ndarray) and _out.shape == size.shape, "`predict(size, 12, 0)` should give one rent for each flat: `return w * size + b`."
assert np.allclose(_out, 12 * size), "`predict(size, 12, 0)` should be 12 times each size: `return w * size + b`."
assert np.allclose(predict(size, 10, 100), 10 * size + 100), "`predict` should use both parameters: `w` times the size, plus `b`."
assert np.allclose(predict(np.array([10.0, 20.0]), 2, 5), [25, 45]), "`predict` should use its argument `size`, so that it works for any flats: for 10 and 20 square metres with `w = 2` and `b = 5` it should give 25 and 45."
```

- hint: The line is in the introduction: `w` times the size, plus `b`.
- hint: `return w * size + b`

> success: The smallest flat comes out at 300 euros and really costs 420. The largest comes out at 1260 and really costs 1180. This line is too steep.

## step: errors

How wrong is the line? The **error** of one prediction is the prediction minus the real value: negative when the model says too little, positive when it says too much.

Compute `errors` for the line with `w = 12` and `b = 0`: an array with one error for each flat.

```python starter
errors = ...
print(errors)
```

```python solution
errors = predict(size, 12, 0) - rent
print(errors)
```

```python check
_need("errors")
assert isinstance(errors, np.ndarray) and errors.shape == rent.shape, "`errors` should be an array with one error for each flat: `predict(size, 12, 0) - rent`."
assert not np.allclose(errors, rent - 12 * size), "The sign is the other way round: the error is the prediction minus the real rent, `predict(size, 12, 0) - rent`."
assert np.allclose(errors, 12 * size - rent), "`errors` should be the predictions of the line with `w = 12` and `b = 0`, minus the real rents: `predict(size, 12, 0) - rent`."
```

- hint: Subtract the array `rent` from the array of predictions.
- hint: `errors = predict(size, 12, 0) - rent`

> success: From 120 euros too little for the smallest flat to 80 euros too much for the largest. If you took the mean of these numbers, the negative and the positive errors would cancel in part, and the line would look better than it is.

## step: mse

The usual loss for numbers avoids that: square every error, then take the mean. It is called the **mean squared error**, or MSE.

Squaring makes every error positive. It also makes a large error count much more than a small one: an error of 10 adds 100, and an error of 100 adds 10,000.

Write `mse(w, b)`. `errors ** 2` squares every entry of an array, and `.mean()` takes the mean.

```python starter
def mse(w, b):
    errors = predict(size, w, b) - rent
    return ...

print(mse(12, 0))
```

```python solution
def mse(w, b):
    errors = predict(size, w, b) - rent
    return (errors ** 2).mean()

print(mse(12, 0))
```

```python check
_need("mse")
assert callable(mse), "`mse` should be a function: `def mse(w, b):`."
_out = mse(12, 0)
assert isinstance(_out, (int, float, np.integer, np.floating)) and not isinstance(_out, bool), "`mse` should return one number: `return (errors ** 2).mean()`."
assert abs(_out - float(((12 * size - rent) ** 2).mean())) < 1e-6, "`mse(12, 0)` should be 5270.4: the mean of the squared errors. Square first, then take the mean: `(errors ** 2).mean()`."
assert abs(mse(10, 100) - float(((10 * size + 100 - rent) ** 2).mean())) < 1e-6, "`mse` should use its parameters `w` and `b`: `mse(10, 100)` should be 2780.0."
assert abs(mse(0, 0) - float((rent ** 2).mean())) < 1e-6, "With `w = 0` and `b = 0` every prediction is 0, so `mse(0, 0)` should be the mean of the squared rents."
```

- hint: Square the errors with `** 2`, then call `.mean()` on the result.
- hint: `return (errors ** 2).mean()`

> success: 5270.4. The number is large because it is in squared euros. Its square root, about 73 euros, is close to the size of a typical error.

## step: compare

A loss lets you compare two models without looking at single flats. Line A is the first guess: `w = 12`, `b = 0`. Line B is flatter and starts higher: `w = 10`, `b = 100`.

Compute the loss of line B.

```python starter
loss_a = mse(12, 0)
loss_b = ...
print("line A:", loss_a)
print("line B:", loss_b)
```

```python solution
loss_a = mse(12, 0)
loss_b = mse(10, 100)
print("line A:", loss_a)
print("line B:", loss_b)
```

```python check
_need("loss_a", "loss_b")
assert isinstance(loss_b, (int, float, np.integer, np.floating)) and not isinstance(loss_b, bool), "`loss_b` should be one number: `mse(10, 100)`."
assert abs(loss_b - float(((10 * size + 100 - rent) ** 2).mean())) < 1e-6, "`loss_b` should be the loss of the line with `w = 10` and `b = 100`: `mse(10, 100)`."
```

- hint: Call `mse` with the two parameters of line B.
- hint: `loss_b = mse(10, 100)`

> success: 5270.4 for line A and 2780.0 for line B. B is the better line. Is there a better one still?

## step: grid

Search for it, as you searched for the threshold. There are two parameters now, so the candidates form a grid: every `w` in `ws` combined with every `b` in `bs`.

The two loops visit every combination and compute its loss, `current`. Complete the `if`: when `current` is lower than the best loss so far, store the combination and its loss in `best_w`, `best_b` and `best_loss`.

```python starter
ws = np.arange(5.0, 13.0, 1.0)     # 5, 6, 7 and so on, up to 12
bs = np.arange(0.0, 500.0, 50.0)   # 0, 50, 100 and so on, up to 450

best_w, best_b = ws[0], bs[0]
best_loss = mse(best_w, best_b)
for w in ws:
    for b in bs:
        current = mse(w, b)
        if ...:
            ...

print("best line: w =", best_w, " b =", best_b, " loss =", best_loss)
```

```python solution
ws = np.arange(5.0, 13.0, 1.0)     # 5, 6, 7 and so on, up to 12
bs = np.arange(0.0, 500.0, 50.0)   # 0, 50, 100 and so on, up to 450

best_w, best_b = ws[0], bs[0]
best_loss = mse(best_w, best_b)
for w in ws:
    for b in bs:
        current = mse(w, b)
        if current < best_loss:
            best_w, best_b, best_loss = w, b, current

print("best line: w =", best_w, " b =", best_b, " loss =", best_loss)
```

```python check
_need("best_w", "best_b", "best_loss")
_number = (int, float, np.integer, np.floating)
assert isinstance(best_w, _number) and isinstance(best_b, _number) and isinstance(best_loss, _number), "`best_w`, `best_b` and `best_loss` should each be one number. Inside the `if`: `best_w, best_b, best_loss = w, b, current`."
_found = float(((best_w * size + best_b - rent) ** 2).mean())
_lowest = min(float(((w * size + b - rent) ** 2).mean()) for w in np.arange(5.0, 13.0, 1.0) for b in np.arange(0.0, 500.0, 50.0))
assert _found <= _lowest + 1e-6, f"The line with `w = {best_w}` and `b = {best_b}` has a loss of {_found:.1f}, and the best line of the grid has {_lowest:.1f}. The condition is `if current < best_loss:`, and inside it all three are stored: `best_w, best_b, best_loss = w, b, current`."
assert abs(best_loss - _found) < 1e-6, "`best_loss` should be the loss of the line you kept. Store all three together: `best_w, best_b, best_loss = w, b, current`."
```

- hint: The condition compares the loss of this combination with the best so far: `if current < best_loss:`.
- hint: Inside the `if`: `best_w, best_b, best_loss = w, b, current`

> success: `w = 9` and `b = 200`, with a loss of 323.6. The square root of that is about 18 euros, against 73 for the first guess. The loop tried 80 lines to find it.

## step: use

The model is trained. Use it for a flat that is not in the data: 60 square metres.

Call `predict` with the size and the two parameters that the search found.

```python starter
estimate = ...
print("a flat of 60 square metres:", estimate, "euros")
```

```python solution
estimate = predict(60, best_w, best_b)
print("a flat of 60 square metres:", estimate, "euros")
```

```python check
_need("estimate")
assert isinstance(estimate, (int, float, np.integer, np.floating)) and not isinstance(estimate, bool), "`estimate` should be one number: `predict(60, best_w, best_b)`."
assert abs(estimate - (best_w * 60 + best_b)) < 1e-6, "`estimate` should be the model's answer for 60 square metres with the parameters you found: `predict(60, best_w, best_b)`."
```

- hint: `predict` takes the size first, then `w`, then `b`.
- hint: `estimate = predict(60, best_w, best_b)`

> success: 740 euros: 9 euros for each of the 60 square metres, plus 200. No flat in the data has this size. The line fills the gap between the flats that do.

## recap

You fitted a line to data. The model is `w * size + b`, with two parameters. The loss is the **mean squared error**: the mean of the squared differences between the predictions and the real values. Training was a search of a grid for the pair with the lowest loss.

```python
def predict(size, w, b):
    return w * size + b

def mse(w, b):
    errors = predict(size, w, b) - rent
    return (errors ** 2).mean()
```

Trying every value does not scale. Two parameters with ten values each are a hundred combinations. Ten parameters with ten values each are ten billion, and a real model has millions of parameters. The grid is also coarse: the best `w` for this data lies between 9 and 10, where the search never looked.

The answer to both problems is **gradient descent**. It starts with any parameters, works out in which direction the loss goes down, takes a small step that way, and repeats. The track "Training: learning by small steps" builds it.

Next: a model with no parameters at all, which answers by looking up the most similar examples.
