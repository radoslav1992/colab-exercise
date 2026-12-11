---
title: How wrong is it? Loss functions
summary: A loss is one number for how wrong predictions are. You compute mean squared error and cross-entropy, and price a confident mistake.
minutes: 8
level: Intermediate
concepts: loss, mean squared error, cross-entropy
---

The network with random weights at the end of the last lesson was wrong. But how wrong? To improve a network, "wrong" has to become a number: large when the predictions are bad, 0 when they are perfect. That number is the **loss**, and training a network means making its loss smaller.

Which loss to use depends on what is predicted. For a quantity, such as a temperature, the usual loss is the **mean squared error**. For a choice among several answers, where every answer gets a probability, it is the **cross-entropy**. You write both.

The example is a weather forecast for four days, with made-up numbers: the temperature, and the probabilities of sun, cloud and rain. The forecast stands in for the output of a network. A loss does not care where the predictions come from.

```python setup
import numpy as np

# Four days: the temperature that was forecast, and the temperature it turned out to be.
forecast = np.array([21.0, 18.0, 25.0, 15.0])
actual = np.array([20.0, 18.5, 22.0, 15.5])

# The same four days: the forecast probabilities of each kind of weather, one row for each day,
classes = ["sun", "cloud", "rain"]
probs = np.array([
    [0.7, 0.2, 0.1],
    [0.1, 0.6, 0.3],
    [0.3, 0.4, 0.3],
    [0.9, 0.08, 0.02],
])
# and the weather that came, as a position in `classes`: sun, cloud, rain, rain.
labels = np.array([0, 1, 2, 2])
```

## step: mse

You have met the mean squared error with gradient descent: take the difference between each prediction and the true value, square it, and average.

$$\text{MSE} = \frac{1}{n} \sum_{i} (\hat{y}_i - y_i)^2$$

Here $\hat{y}_i$ is the prediction for day $i$, $y_i$ is the true value, and $n$ is the number of days.

Write `mse(pred, target)`. `np.mean` averages an array.

```python starter
def mse(pred, target):
    return ...

temperature_loss = mse(forecast, actual)
print(temperature_loss)
```

```python solution
def mse(pred, target):
    return np.mean((pred - target) ** 2)

temperature_loss = mse(forecast, actual)
print(temperature_loss)
```

```python check
_need("mse", "temperature_loss")
assert callable(mse), "`mse` should be a function: `def mse(pred, target):`."
_m = mse(forecast, actual)
assert isinstance(_m, (float, np.floating)), "`mse` should return one number: `np.mean((pred - target) ** 2)`."
assert abs(_m - 0.75) > 1e-9, "Square the differences before averaging: `(pred - target) ** 2`."
assert abs(_m - 10.5) > 1e-9, "That is the sum of the squares. Take their average: `np.mean((pred - target) ** 2)`."
assert abs(_m - 2.625) < 1e-9, "`mse(forecast, actual)` should be 2.625: `np.mean((pred - target) ** 2)`."
assert abs(mse(np.array([1.0, 2.0, 3.0]), np.array([1.0, 2.0, 6.0])) - 3.0) < 1e-9, "`mse` should use its arguments `pred` and `target`: for 1, 2, 3 against 1, 2, 6 it is 3."
assert isinstance(temperature_loss, (float, np.floating)) and abs(temperature_loss - 2.625) < 1e-9, "`temperature_loss` should be `mse(forecast, actual)`."
```

- hint: The differences are `pred - target`, and `** 2` squares each of them.
- hint: `return np.mean((pred - target) ** 2)`

> success: 2.625. The errors were 1, -0.5, 3 and -0.5 degrees. Squared, they are 1, 0.25, 9 and 0.25: the one day that was 3 degrees off makes up most of the loss.

## step: right-probability

Now the weather itself. For each day the forecast gives three probabilities, a row of `probs`, and `labels` says which weather came. A good forecast gave a high probability to what then happened. So the first thing to do is to pick that one probability out of each row.

NumPy does it with two lists of positions: `table[rows, columns]` takes one entry for each pair. An example with other values:

```python
t = np.array([[1, 2], [3, 4], [5, 6]])
t[np.arange(3), [0, 1, 1]]    # array([1, 4, 6])
```

`np.arange(3)` is the rows 0, 1, 2, and the second list says which column to take in each of them.

Compute `p_right`: for each of the four days, the probability the forecast gave to the weather that came.

```python starter
p_right = ...
print(p_right)
```

```python solution
p_right = probs[np.arange(4), labels]
print(p_right)
```

```python check
_need("p_right")
assert isinstance(p_right, np.ndarray), "`p_right` should be a NumPy array: `probs[np.arange(4), labels]`."
assert p_right.shape != (4, 4), "That takes whole columns. Give the rows too, so that one entry is taken from each row: `probs[np.arange(4), labels]`."
assert p_right.shape == (4,), "`p_right` should have four numbers, one for each day: `probs[np.arange(4), labels]`."
assert np.allclose(p_right, [0.7, 0.6, 0.3, 0.02]), "`p_right` should be 0.7, 0.6, 0.3 and 0.02: the entry of each row at the position given in `labels`. Use `probs[np.arange(4), labels]`."
```

- hint: The rows are `np.arange(4)`, and the column to take in each row is in `labels`.
- hint: `p_right = probs[np.arange(4), labels]`

> success: 0.7, 0.6, 0.3 and 0.02. The first two days were forecast well. On the last day the forecast gave rain 2%, and it rained.

## step: minus-log

A loss should be 0 when the right answer got a probability of 1, and grow as that probability shrinks. Minus the logarithm does this:

```python
-np.log(1.0)     # 0.0
-np.log(0.5)     # 0.69
-np.log(0.01)    # 4.61
```

`np.log` is the natural logarithm, and it works on every entry of an array. Compute `day_losses`, the loss of each day.

```python starter
day_losses = ...
print(day_losses.round(3))
```

```python solution
day_losses = -np.log(p_right)
print(day_losses.round(3))
```

```python check
_need("day_losses")
assert isinstance(day_losses, np.ndarray) and day_losses.shape == (4,), "`day_losses` should have four numbers, one for each day: `-np.log(p_right)`."
assert not np.allclose(day_losses, np.log([0.7, 0.6, 0.3, 0.02])), "The minus sign is missing: `-np.log(p_right)`. A loss is never negative."
assert np.allclose(day_losses, -np.log([0.7, 0.6, 0.3, 0.02])), "`day_losses` should be minus the logarithm of each probability in `p_right`: `-np.log(p_right)`."
```

- hint: Take `np.log` of `p_right` and put a minus sign in front.
- hint: `day_losses = -np.log(p_right)`

> success: 0.357, 0.511, 1.204 and 3.912. The last day costs more than the three others together.

## step: cross-entropy

The **cross-entropy** loss is the average of those numbers: minus the logarithm of the probability given to the right answer, averaged over all the examples.

$$L = -\frac{1}{n} \sum_{i} \log p_{i, y_i}$$

Here $y_i$ is the right answer for example $i$, and $p_{i, y_i}$ is the probability that it was given.

Write `cross_entropy(probs, labels)`. The first line, which picks out the probabilities, is there. `len(labels)` is used in place of 4, so that the function works for any number of examples.

```python starter
def cross_entropy(probs, labels):
    p_right = probs[np.arange(len(labels)), labels]
    return ...

weather_loss = cross_entropy(probs, labels)
print(weather_loss)
```

```python solution
def cross_entropy(probs, labels):
    p_right = probs[np.arange(len(labels)), labels]
    return -np.mean(np.log(p_right))

weather_loss = cross_entropy(probs, labels)
print(weather_loss)
```

```python check
_need("cross_entropy", "weather_loss")
assert callable(cross_entropy), "`cross_entropy` should be a function."
_c = cross_entropy(probs, labels)
assert isinstance(_c, (float, np.floating)), "`cross_entropy` should return one number: `-np.mean(np.log(p_right))`."
_ref = -np.mean(np.log([0.7, 0.6, 0.3, 0.02]))
assert abs(_c + _ref) > 1e-9, "The minus sign is missing: `return -np.mean(np.log(p_right))`."
assert abs(_c - 4 * _ref) > 1e-9, "That is the sum over the days. Take the average: `-np.mean(np.log(p_right))`."
assert abs(_c - _ref) < 1e-9, "`cross_entropy(probs, labels)` should be about 1.496: `-np.mean(np.log(p_right))`."
_two = cross_entropy(np.array([[0.5, 0.5], [0.25, 0.75], [1.0, 0.0]]), np.array([0, 1, 0]))
assert abs(_two - (-(np.log(0.5) + np.log(0.75)) / 3)) < 1e-9, "`cross_entropy` should use its arguments `probs` and `labels`, for any number of examples and answers."
assert isinstance(weather_loss, (float, np.floating)) and abs(weather_loss - _ref) < 1e-9, "`weather_loss` should be `cross_entropy(probs, labels)`."
```

- hint: The logarithms are `np.log(p_right)`. Average them and put a minus sign in front.
- hint: `return -np.mean(np.log(p_right))`

> success: About 1.50. A forecast that gives the weather that comes a probability of 1 every day would get 0, the lowest possible.

## step: hedge

Change only the fourth day. The forecast said 0.9 for sun, 0.08 for cloud and 0.02 for rain. Let it hedge: 0.5, 0.3 and 0.2. Sun is still its first choice, so it is still wrong about the rain. It is less sure.

`probs.copy()` makes a copy, so that `probs` itself stays as it is. Replace row 3 of the copy, and compute the loss of the new forecast as `hedged_loss`.

The last line prints one more loss for comparison: that of a forecaster who knows nothing and gives each kind of weather one third, every day. `np.full((4, 3), 1 / 3)` is a table of 4 rows and 3 columns filled with one third.

```python starter
hedged = probs.copy()
hedged[3] = ...
hedged_loss = ...
print("confident:     ", weather_loss)
print("hedged:        ", hedged_loss)
print("one third each:", cross_entropy(np.full((4, 3), 1 / 3), labels))
```

```python solution
hedged = probs.copy()
hedged[3] = [0.5, 0.3, 0.2]
hedged_loss = cross_entropy(hedged, labels)
print("confident:     ", weather_loss)
print("hedged:        ", hedged_loss)
print("one third each:", cross_entropy(np.full((4, 3), 1 / 3), labels))
```

```python check
_need("hedged", "hedged_loss")
assert isinstance(hedged, np.ndarray) and hedged.shape == (4, 3), "`hedged` should be a copy of `probs` with a new last row."
assert np.allclose(probs[3], [0.9, 0.08, 0.02]), "`probs` itself should not change. Keep the line `hedged = probs.copy()` and change `hedged` only."
assert np.allclose(hedged[3], [0.5, 0.3, 0.2]), "Row 3 of `hedged` should be the new forecast: `hedged[3] = [0.5, 0.3, 0.2]`."
assert np.allclose(hedged[:3], probs[:3]), "Only the last row should change: `hedged[3] = [0.5, 0.3, 0.2]`."
assert isinstance(hedged_loss, (float, np.floating)), "`hedged_loss` should be one number: `cross_entropy(hedged, labels)`."
assert abs(hedged_loss - (-np.mean(np.log([0.7, 0.6, 0.3, 0.2])))) < 1e-9, "`hedged_loss` should be the loss of the new forecast: `cross_entropy(hedged, labels)`."
```

- hint: Assign a list of three numbers to the row: `hedged[3] = [0.5, 0.3, 0.2]`.
- hint: Then `hedged_loss = cross_entropy(hedged, labels)`

> success: Knowing nothing costs about 1.10, the logarithm of 3, the number of answers. The confident forecast, at 1.50, was worse than that, and the hedged one, at 0.92, is better. Both got the fourth day wrong. The cross-entropy charges for how sure the wrong forecast was: 3.91 for giving rain 2%, 1.61 for giving it 20%.

## recap

Two losses, each one number that is 0 for perfect predictions and grows as they get worse:

```python
def mse(pred, target):
    return np.mean((pred - target) ** 2)

def cross_entropy(probs, labels):
    p_right = probs[np.arange(len(labels)), labels]
    return -np.mean(np.log(p_right))
```

- **Mean squared error** is for quantities. Squaring makes one large error count more than several small ones.
- **Cross-entropy** is for probabilities. It looks only at the probability given to the right answer, and its cost grows without limit as that probability goes to 0. A model trained with it learns not to be sure without a reason.

Language models are trained with this cross-entropy: the right answer is the token that really came next in the text, and the average runs over billions of tokens. One practical difference: a probability of exactly 0 would give an infinite loss, so libraries compute the loss from the scores before the softmax, in a way that cannot overflow.

Next: the loss says how wrong the network is. Backpropagation says how to change every weight to make it less wrong.
