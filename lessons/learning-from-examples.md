---
title: Learning from examples
summary: Let the computer find the threshold: score every candidate on the data and keep the one with the fewest mistakes.
minutes: 8
level: Beginner
concepts: data, loss, training, search
---

In the last lesson you found a good threshold by looking at twelve students. That does not work for twelve thousand students, or for a model with many parameters. The computer has to find the parameter itself.

The recipe is short. Choose a number that says how bad a parameter is on the examples: the **loss**. Try many parameters. Keep the one with the lowest loss. Finding a parameter this way is called **training**, or learning, and the examples are the **training data**.

You write all of it in this lesson. The students and the model `predict` are the ones from the last lesson. There is also a second class, for later.

```python setup
import numpy as np

# The data: hours of study, and whether the student passed (1) or failed (0).
hours  = np.array([1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 7.0])
passed = np.array([0,   0,   0,   0,   1,   0,   0,   1,   1,   1,   1,   1])

# The model: a pass for everyone with at least `threshold` hours.
def predict(hours, threshold):
    return (hours >= threshold).astype(int)

# The thresholds to try: 0.5, 1.0, 1.5 and so on, up to 7.5.
candidates = np.arange(0.5, 8.0, 0.5)

# A second class, which sat a harder exam.
hours_b  = np.array([1.0, 2.0, 2.5, 3.0, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5])
passed_b = np.array([0,   0,   0,   0,   0,   0,   1,   0,   0,   1,   1,   1])
```

## step: loss

The loss in this lesson is the number of mistakes: the students for whom the prediction and the real result differ.

`a != b` compares two arrays entry by entry and gives `True` where they differ. `.sum()` counts the `True` entries, and `int(...)` turns the count into an ordinary Python number.

Write `loss(threshold, hours, passed)`. The data are arguments, so that the function works for any class.

```python starter
def loss(threshold, hours, passed):
    predictions = predict(hours, threshold)
    return ...

print(loss(3.0, hours, passed))
```

```python solution
def loss(threshold, hours, passed):
    predictions = predict(hours, threshold)
    return int((predictions != passed).sum())

print(loss(3.0, hours, passed))
```

```python check
_need("loss")
assert callable(loss), "`loss` should be a function: `def loss(threshold, hours, passed):`."
_out = loss(3.0, hours, passed)
assert isinstance(_out, (int, np.integer)) and not isinstance(_out, bool), "`loss` should return a whole number, the count of mistakes: `return int((predictions != passed).sum())`."
assert int(_out) != 10, "10 is the number of right predictions. The loss counts the wrong ones: use `!=`, not `==`."
assert int(_out) == 2, "`loss(3.0, hours, passed)` should be 2: the model is wrong about the students with 3.5 and 4 hours. Use `int((predictions != passed).sum())`."
assert int(loss(4.5, hours, passed)) == 1, "`loss` should use its parameter `threshold`: with 4.5 there is 1 mistake."
assert int(loss(2.0, np.array([1.0, 3.0, 5.0]), np.array([1, 1, 0]))) == 2, "`loss` should use its arguments `hours` and `passed`, so that it works for any class and not only for this one."
```

- hint: `predictions != passed` is `True` for every mistake.
- hint: `return int((predictions != passed).sum())`

> success: 2 mistakes with a threshold of 3. A lower loss is better, and a loss of 0 would mean a model that is never wrong on this data.

## step: try-all

Now score every candidate. `candidates` holds 15 thresholds, from 0.5 to 7.5.

Fill the list `losses` with the loss of each one, in the same order.

```python starter
losses = []
for t in candidates:
    ...

for t, n in zip(candidates, losses):
    print("threshold", t, "-> mistakes:", n)
```

```python solution
losses = []
for t in candidates:
    losses.append(loss(t, hours, passed))

for t, n in zip(candidates, losses):
    print("threshold", t, "-> mistakes:", n)
```

```python check
_need("losses")
assert isinstance(losses, (list, np.ndarray)), "`losses` should be a list. Start with `losses = []` and append to it in the loop."
assert len(losses) == len(candidates), "`losses` should have one entry for each of the 15 candidates. Inside the loop: `losses.append(loss(t, hours, passed))`."
assert all(isinstance(n, (int, np.integer)) for n in losses), "Every entry of `losses` should be a count of mistakes: `losses.append(loss(t, hours, passed))`."
assert [int(n) for n in losses] == [int(((hours >= t).astype(int) != passed).sum()) for t in candidates], "Each entry of `losses` should be the loss of the candidate in the same position: `losses.append(loss(t, hours, passed))`."
```

- hint: Inside the loop, `t` is one candidate. Compute its loss and add it to the list.
- hint: `losses.append(loss(t, hours, passed))`

> success: The loss falls as the threshold rises, reaches 1 at 4.5 hours, and rises again. It does not fall evenly: 3.5 is worse than 3.

## step: keep-best

The best threshold is the one with the smallest loss. You know `np.argmax`, which gives the position of the largest entry. `np.argmin` gives the position of the smallest.

Store that position in `i`. The next two lines use it to take the best threshold out of `candidates` and its loss out of `losses`.

```python starter
i = ...
best_threshold = candidates[i]
best_loss = losses[i]
print("best threshold:", best_threshold, " mistakes:", best_loss)
```

```python solution
i = int(np.argmin(losses))
best_threshold = candidates[i]
best_loss = losses[i]
print("best threshold:", best_threshold, " mistakes:", best_loss)
```

```python check
_need("best_threshold", "best_loss")
assert isinstance(best_threshold, (int, float, np.integer, np.floating)) and not isinstance(best_threshold, bool), "`best_threshold` should be one number from `candidates`. Set `i = int(np.argmin(losses))`."
assert isinstance(best_loss, (int, np.integer)) and not isinstance(best_loss, bool), "`best_loss` should be one number from `losses`. Set `i = int(np.argmin(losses))`."
assert abs(float(best_threshold) - 4.5) < 1e-9, "`best_threshold` should be 4.5, the candidate with the fewest mistakes. Did you use `np.argmin`, not `np.argmax`?"
assert int(best_loss) == 1, "`best_loss` should be 1, the smallest entry of `losses`: `i = int(np.argmin(losses))`."
```

- hint: `np.argmin(losses)` is the position of the smallest loss.
- hint: `i = int(np.argmin(losses))`

> success: 4.5 hours, with 1 mistake. In the last lesson you had to look at the data to find a threshold this good. This time a loop found it.

## step: train

Put the search into one function. `train(hours, passed)` computes the loss of every candidate on the data it is given, and returns the candidate with the smallest loss.

This is **training**: examples go in, a parameter comes out.

```python starter
def train(hours, passed):
    losses = []
    for t in candidates:
        losses.append(loss(t, hours, passed))
    return ...

print(train(hours, passed))
```

```python solution
def train(hours, passed):
    losses = []
    for t in candidates:
        losses.append(loss(t, hours, passed))
    return candidates[int(np.argmin(losses))]

print(train(hours, passed))
```

```python check
_need("train")
assert callable(train), "`train` should be a function: `def train(hours, passed):`."
_t = train(hours, passed)
assert isinstance(_t, (int, float, np.integer, np.floating)) and not isinstance(_t, bool), "`train` should return one threshold: `return candidates[int(np.argmin(losses))]`."
assert abs(float(_t) - 4.5) < 1e-9, "`train(hours, passed)` should be 4.5, the candidate with the smallest loss: `return candidates[int(np.argmin(losses))]`."
_x = np.array([1.0, 2.0, 3.0, 4.0])
_y = np.array([0, 1, 1, 1])
_t = train(_x, _y)
assert isinstance(_t, (int, float, np.integer, np.floating)) and int(((_x >= _t).astype(int) != _y).sum()) == 0, "`train` should use the data it is given, not only this class: for 1, 2, 3 and 4 hours with the results 0, 1, 1 and 1 it should return a threshold without mistakes, such as 1.5 or 2."
```

- hint: The position of the smallest loss is `int(np.argmin(losses))`. Return the candidate in that position.
- hint: `return candidates[int(np.argmin(losses))]`

> success: 4.5 again. Nothing in `train` knows about students or exams: it gets examples and returns the parameter that fits them best.

## step: other-data

The same training code gives a different model when the data is different. `hours_b` and `passed_b` are a second class, which sat a harder exam.

Train on that class and store the result in `threshold_b`.

```python starter
threshold_a = train(hours, passed)
threshold_b = ...
print("first class: ", threshold_a)
print("second class:", threshold_b, " mistakes:", loss(threshold_b, hours_b, passed_b))
```

```python solution
threshold_a = train(hours, passed)
threshold_b = train(hours_b, passed_b)
print("first class: ", threshold_a)
print("second class:", threshold_b, " mistakes:", loss(threshold_b, hours_b, passed_b))
```

```python check
_need("threshold_b")
assert isinstance(threshold_b, (int, float, np.integer, np.floating)) and not isinstance(threshold_b, bool), "`threshold_b` should be the threshold that training returns: `train(hours_b, passed_b)`."
_mistakes = int(((hours_b >= threshold_b).astype(int) != passed_b).sum())
assert _mistakes == 1, f"A threshold of {threshold_b} makes {_mistakes} mistakes on the second class, and the best candidate makes 1. Train on the second class: `train(hours_b, passed_b)`."
```

- hint: Call `train` with the data of the second class.
- hint: `threshold_b = train(hours_b, passed_b)`

> success: 6.5 hours for the harder exam, and 4.5 for the first one. You did not change a line of the program. The data changed, and the model that came out of training changed with it.

## recap

You wrote a complete learning program. Its four pieces have names that you will meet everywhere in machine learning:

- **Data**: examples with the answer attached. Here, hours of study with pass or fail.
- **Model**: a function with a parameter. Here, `predict` and its threshold.
- **Loss**: one number that says how wrong the model is on the data. Here, the number of mistakes.
- **Training**: the search for the parameter with the lowest loss. Here, a loop over 15 candidates.

Real training differs in the search. A large model has billions of parameters and nobody can try every combination of them, so the search moves in small steps, each one towards a lower loss. And a low loss on the examples is not a promise about new students. The last lesson of this track is about that.

Next: a model that predicts a number, the rent of a flat, with two parameters to find.
