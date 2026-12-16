---
title: One neuron
summary: A neuron is a weighted sum plus a bias, passed through an activation. Build one, and set its weights so that it computes AND.
minutes: 8
level: Intermediate
concepts: neuron, weights and bias, sigmoid, XOR
---

A neural network is one small part, repeated many times. The part is the **neuron**: it takes a few numbers, multiplies each by a **weight**, adds the results and one more number called the **bias**, and passes the sum through a fixed function, the **activation**.

In this lesson you compute one neuron: for one input, then for several inputs at once. Then you choose its weights yourself, so that it computes something useful, and you meet a task that no single neuron can do.

The inputs are two switches. Each is off (0) or on (1), so there are four possible inputs, and `X` holds all of them. You need one thing from NumPy: for two arrays of the same length, `w @ x` multiplies them entry by entry and adds up the products.

```python setup
import numpy as np

# Two switches, each off (0) or on (1): all four positions.
X = np.array([
    [0.0, 0.0],
    [0.0, 1.0],
    [1.0, 0.0],
    [1.0, 1.0],
])

x = np.array([1.0, 1.0])    # one input: both switches on
w = np.array([2.0, -3.0])   # one weight for each input
b = 0.5                     # the bias
```

## step: weighted-sum

A neuron has one weight for each of its inputs. It multiplies each input by its weight, adds the products, and adds the bias:

$$z = w_1 x_1 + w_2 x_2 + b$$

A positive weight means "this input speaks for switching on", a negative weight speaks against, and the bias is what the neuron says when every input is 0.

Compute `z` for the input `x`. `w @ x` is the sum of the products.

```python starter
z = ...
print(z)
```

```python solution
z = w @ x + b
print(z)
```

```python check
_need("z")
assert isinstance(z, (int, float, np.integer, np.floating)), "`z` should be one number: `w @ x + b`."
assert abs(z - w @ x) > 1e-9, "The bias is missing. Add it to the sum: `w @ x + b`."
assert abs(z - (w @ x + b)) < 1e-9, "`z` should be the weighted sum plus the bias: `w @ x + b`."
```

- hint: `w @ x` is `2.0 * 1.0 + (-3.0) * 1.0`. Add the bias `b` to it.
- hint: `z = w @ x + b`

> success: 2 - 3 + 0.5 = -0.5. The second switch, with its weight of -3, pulled the sum below zero.

## step: sigmoid

The sum can be any number. The output of the neuron should say "how much on" on a scale from 0 to 1. The **sigmoid** function squeezes any number into that range:

$$\sigma(z) = \frac{1}{1 + e^{-z}}$$

A large positive $z$ gives nearly 1, a large negative $z$ gives nearly 0, and $z = 0$ gives exactly 0.5. A function applied to the sum in this way is called an **activation function**.

Write `sigmoid(z)`. `np.exp(-z)` is $e^{-z}$, and it works on a number and on a whole array.

```python starter
def sigmoid(z):
    return ...

a = sigmoid(z)
print(a)
print(sigmoid(np.array([-4.0, 0.0, 4.0])).round(3))
```

```python solution
def sigmoid(z):
    return 1 / (1 + np.exp(-z))

a = sigmoid(z)
print(a)
print(sigmoid(np.array([-4.0, 0.0, 4.0])).round(3))
```

```python check
_need("sigmoid", "a")
assert callable(sigmoid), "`sigmoid` should be a function: `def sigmoid(z):`."
_half = sigmoid(0.0)
assert isinstance(_half, (float, np.floating)), "`sigmoid` should return a number: `return 1 / (1 + np.exp(-z))`."
assert abs(_half - 0.5) < 1e-9, "`sigmoid(0)` should be 0.5: `1 / (1 + np.exp(-z))`."
_many = sigmoid(np.array([-2.0, 3.0]))
assert isinstance(_many, np.ndarray) and _many.shape == (2,), "`sigmoid` should also work on an array. Use `np.exp`, not `math.exp`."
assert np.allclose(_many, [1 / (1 + np.exp(2.0)), 1 / (1 + np.exp(-3.0))]), "`sigmoid(z)` should be `1 / (1 + np.exp(-z))`. Check the minus sign."
assert isinstance(a, (float, np.floating)) and abs(a - 1 / (1 + np.exp(-(w @ x + b)))) < 1e-9, "`a` should be `sigmoid(z)`."
```

- hint: Translate the formula: 1 divided by (1 plus `np.exp(-z)`).
- hint: `return 1 / (1 + np.exp(-z))`

> success: The neuron's output for this input is about 0.38: more off than on. The second line shows the squeeze: -4 gives 0.018, 0 gives 0.5, and 4 gives 0.982.

## step: neuron

Put the two together in a function `neuron(x, w, b)`: the weighted sum plus the bias, then the sigmoid.

Write the sum as `x @ w`, with the inputs on the left. Then the same line also works for a table of inputs: `X @ w` computes one weighted sum for each row of `X`. Four inputs go in, four outputs come out, and there is no loop.

```python starter
def neuron(x, w, b):
    return ...

print(neuron(x, w, b))
outputs = neuron(X, w, b)
print(outputs.round(2))
```

```python solution
def neuron(x, w, b):
    return sigmoid(x @ w + b)

print(neuron(x, w, b))
outputs = neuron(X, w, b)
print(outputs.round(2))
```

```python check
_need("neuron", "outputs")
assert callable(neuron), "`neuron` should be a function: `def neuron(x, w, b):`."
_one = neuron(np.array([1.0, 2.0]), np.array([0.5, -1.0]), 1.5)
assert isinstance(_one, (float, np.floating)), "`neuron` should return a number for one input: `return sigmoid(x @ w + b)`."
assert abs(_one - 0.5) < 1e-9, "`neuron` should use its arguments: for inputs 1 and 2, weights 0.5 and -1 and bias 1.5 the sum is 0, so the output is 0.5. Return `sigmoid(x @ w + b)`."
try:
    _all = neuron(X, w, b)
except ValueError:
    _all = None
assert _all is not None, "`neuron(X, w, b)` fails for the table of four inputs. Put the inputs on the left: `x @ w`, not `w @ x`."
assert isinstance(_all, np.ndarray) and _all.shape == (4,), "`neuron(X, w, b)` should give four outputs, one for each row of `X`. Use `x @ w + b` inside the function."
assert np.allclose(_all, 1 / (1 + np.exp(-(X @ w + b)))), "`neuron` should return `sigmoid(x @ w + b)`."
assert isinstance(outputs, np.ndarray) and np.allclose(outputs, _all), "`outputs` should be `neuron(X, w, b)`."
```

- hint: The sum is `x @ w + b`, and you already have the function that squeezes it.
- hint: `return sigmoid(x @ w + b)`

> success: Four outputs: 0.62, 0.08, 0.92 and 0.38. The last one is the input you computed by hand. Feeding many inputs at once is called a **batch**.

## step: and-gate

The weights decide what a neuron computes. So far they were arbitrary. Now choose them yourself.

Make a neuron that is on only when *both* switches are on: the logical AND. Count an output above 0.5 as "on". That is the same as a weighted sum above 0.

Think of the bias as a threshold. With a negative bias, the neuron is off when nothing comes in, and the inputs have to push the sum back above 0. Choose `w_and` and `b_and` so that one switch alone does not manage that, but two together do.

```python starter
w_and = np.array([..., ...])
b_and = ...
print(neuron(X, w_and, b_and).round(2))
```

```python solution
w_and = np.array([10.0, 10.0])
b_and = -15.0
print(neuron(X, w_and, b_and).round(2))
```

```python check
_need("w_and", "b_and")
assert isinstance(w_and, (np.ndarray, list, tuple)) and np.shape(w_and) == (2,) and np.asarray(w_and).dtype.kind in "fiu", "`w_and` should hold two numbers, one weight for each switch, such as `np.array([1.0, 1.0])`."
assert isinstance(b_and, (int, float, np.integer, np.floating)) and not isinstance(b_and, bool), "`b_and` should be one number, the bias."
_z = X @ np.asarray(w_and, dtype=float) + b_and
assert _z[0] <= 0, "With both switches off, the sum is the bias alone, and the neuron is on. Make `b_and` negative."
assert _z[3] > 0, "With both switches on, the neuron is still off. The two weights together have to beat the bias: `w_and[0] + w_and[1] + b_and` should be above 0."
assert _z[1] <= 0 and _z[2] <= 0, "One switch alone turns the neuron on. Each weight on its own should stay below the threshold: `w_and[0] + b_and` and `w_and[1] + b_and` should both be below 0."
```

- hint: Give both switches the same positive weight. The bias has to be more negative than one weight, and less negative than two.
- hint: `w_and = np.array([10.0, 10.0])` and `b_and = -15.0` is one choice. Weights of 1 and a bias of -1.5 work too.

> success: Only the last output is above 0.5. Many choices work. Large weights such as 10, 10 and -15 make the neuron sure of itself: 0.0, 0.01, 0.01 and 0.99.

## step: xor-search

Now the light in a hallway with a switch at each end: it is on when *exactly one* switch is on. This is called XOR, "one or the other, not both". Try for a moment to find weights for it in your head.

The computer can try for you. The loop below goes through every combination of two weights and a bias taken from -10, -8, and so on up to 10. That is 1331 different neurons. For each one, `on` holds its four decisions as `True` or `False`.

Complete the `if`: a neuron counts when its four decisions are equal to `target`. `np.array_equal(p, q)` is `True` when two arrays have the same entries.

```python starter
grid = np.linspace(-10, 10, 11)

def count_neurons(target):
    count = 0
    for w1 in grid:
        for w2 in grid:
            for bias in grid:
                on = neuron(X, np.array([w1, w2]), bias) > 0.5
                if ...:
                    count += 1
    return count

and_count = count_neurons(np.array([False, False, False, True]))
xor_count = count_neurons(np.array([False, True, True, False]))
print("neurons that compute AND:", and_count)
print("neurons that compute XOR:", xor_count)
```

```python solution
grid = np.linspace(-10, 10, 11)

def count_neurons(target):
    count = 0
    for w1 in grid:
        for w2 in grid:
            for bias in grid:
                on = neuron(X, np.array([w1, w2]), bias) > 0.5
                if np.array_equal(on, target):
                    count += 1
    return count

and_count = count_neurons(np.array([False, False, False, True]))
xor_count = count_neurons(np.array([False, True, True, False]))
print("neurons that compute AND:", and_count)
print("neurons that compute XOR:", xor_count)
```

```python check
_need("count_neurons", "and_count", "xor_count")
assert callable(count_neurons), "`count_neurons` should be a function."
assert isinstance(and_count, (int, np.integer)) and isinstance(xor_count, (int, np.integer)), "`and_count` and `xor_count` should be whole numbers, as `count_neurons` returns them."
_g = np.linspace(-10, 10, 11)
_combos = np.array([(_p, _q, _r) for _p in _g for _q in _g for _r in _g])
_on = (X @ _combos[:, :2].T + _combos[:, 2]) > 0

def _count(target):
    return int((_on == np.array(target, dtype=bool)[:, None]).all(axis=0).sum())

assert xor_count != len(_combos), "Every neuron is counted now. The `if` should compare the decisions with the target: `if np.array_equal(on, target):`."
assert and_count == _count([False, False, False, True]), "`and_count` should be 35. Count a neuron only when all four decisions match: `if np.array_equal(on, target):`."
assert xor_count == 0, "`xor_count` should be 0. Count a neuron only when all four decisions match: `if np.array_equal(on, target):`."
_or = np.array([False, True, True, True])
assert count_neurons(_or) == _count(_or), "`count_neurons` should compare with its argument `target`, whatever the target is."
```

- hint: The two arrays to compare are `on` and `target`.
- hint: `if np.array_equal(on, target):`

> success: 35 neurons compute AND, and not one computes XOR. A finer grid would not help. A neuron is on where its weighted sum is above 0, and that region is always one side of a straight line. The two inputs that should be on, (0, 1) and (1, 0), sit at opposite corners of a square, and no straight line has those two corners on one side and the other two on the other.

## recap

A neuron in one line:

```python
def neuron(x, w, b):
    return sigmoid(x @ w + b)
```

- The **weights** say how much each input counts, and in which direction. The **bias** shifts the threshold.
- The **activation**, here the sigmoid, turns the sum into the output.
- With `X @ w`, one line computes the neuron for a whole batch of inputs.
- A single neuron can only split its inputs with a straight line. AND can be split that way. XOR cannot.

In a real network nobody sets the weights by hand: there are millions of them, and they are found by training. And the way around the straight line is to use more than one neuron.

Next: many neurons side by side make a layer, and two layers compute XOR.
