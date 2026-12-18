---
title: Spot a word
summary: Recognize a spoken word by comparing it with stored examples, with dynamic time warping to cope with slow and fast speech.
minutes: 14
level: Advanced
concepts: templates, distance matrix, dynamic time warping, dynamic programming, keyword spotting
---

Nobody says a word twice in the same way. The biggest difference is speed: "yes" can take a fifth of a second or a full second, and a slow "yes" is not a fast one stretched evenly. Some of its sounds get much longer, others hardly change.

The oldest way to recognize a word works with examples. Keep one recording of each word, called a **template**. To recognize a new recording, an **utterance**, compare it with every template and take the closest. The whole difficulty is in "compare": the two recordings have different lengths, and their sounds do not line up. The method that solves this is **dynamic time warping**, and you write it in this lesson.

A recording arrives as a sequence of feature vectors, one per frame. Real features are the log-mel features of a frame, often 40 or 80 numbers. Here a frame has only 2 numbers, so that you can look at them, and the "speech" is invented: each letter of a word stands for one sound, each sound is a point in the plane, and `say(word, frames)` holds each sound for a number of frames and adds a little noise. The setup stores three templates and six test utterances of the same words, slower or faster.

```python setup
import numpy as np

np.set_printoptions(suppress=True, precision=2)
rng = np.random.default_rng(0)

# Six sounds as points in a feature space of two numbers. The positions are invented.
sounds = {"y": [1.0, 4.0], "e": [3.0, 3.0], "s": [0.5, 0.5], "t": [3.5, 2.5], "n": [1.5, 2.0], "o": [4.0, 1.0]}

def say(word, frames):
    """The features of a spoken word: sound number k lasts frames[k] frames. One row per frame."""
    rows = [sounds[ch] for ch, count in zip(word, frames) for _ in range(count)]
    return np.array(rows) + 0.25 * rng.normal(size=(len(rows), 2))

# One stored example of each word.
templates = {"yes": say("yes", [4, 6, 6]), "yet": say("yet", [4, 5, 6]), "no": say("no", [5, 9])}

# Six test utterances: the same words, spoken slower or faster. `truth` says which word each one is.
truth = ["yes", "no", "yet", "no", "yes", "yet"]
utterances = [say("yes", [8, 14, 8]), say("no", [3, 5]), say("yet", [7, 12, 10]),
              say("no", [10, 22]), say("yes", [2, 4, 3]), say("yet", [2, 3, 3])]
slow_yes = utterances[0]

# A word for which there is no template.
unknown = say("so", [9, 8])
```

## step: frame-distances

Start with what can be compared directly: one frame of one recording with one frame of the other. Both are points, and the distance between two points `p` and `q` is `np.sqrt(((p - q) ** 2).sum())`, as for the nearest neighbours.

Compute this for every pair of frames. For two sequences `a` and `b`, the result is a table `D` with one row for each frame of `a` and one column for each frame of `b`: `D[i, j]` is the distance between frame `i` of `a` and frame `j` of `b`.

Fill in the line inside the loops. The starter then compares the slow "yes" (30 frames) with the template of "yes" (16 frames) and draws the table: `#` where two frames are close, `.` where they are not.

```python starter
def frame_distances(a, b):
    D = np.zeros((len(a), len(b)))
    for i in range(len(a)):
        for j in range(len(b)):
            D[i, j] = ...
    return D

D = frame_distances(slow_yes, templates["yes"])
print(D.shape)
for row in D:
    print("".join("#" if d < 1 else "." for d in row))
```

```python solution
def frame_distances(a, b):
    D = np.zeros((len(a), len(b)))
    for i in range(len(a)):
        for j in range(len(b)):
            D[i, j] = np.sqrt(((a[i] - b[j]) ** 2).sum())
    return D

D = frame_distances(slow_yes, templates["yes"])
print(D.shape)
for row in D:
    print("".join("#" if d < 1 else "." for d in row))
```

```python check
_need("frame_distances", "D")
assert callable(frame_distances), "`frame_distances` should be a function: `def frame_distances(a, b):`."
_a = np.array([[0.0, 0.0], [3.0, 4.0], [6.0, 8.0]])
_b = np.array([[0.0, 0.0], [3.0, 0.0]])
_out = frame_distances(_a, _b)
assert isinstance(_out, np.ndarray) and _out.shape == (3, 2), "`frame_distances(a, b)` should return a table with `len(a)` rows and `len(b)` columns. Keep the lines around the gap as they are."
assert _out.dtype.kind == "f", "The table should hold distances, which are numbers: `D[i, j] = np.sqrt(((a[i] - b[j]) ** 2).sum())`."
assert not np.allclose(_out, [[0, 9], [25, 16], [100, 73]]), "Take the square root of the sum of the squares: the distance between (3, 4) and (0, 0) is 5, not 25. `np.sqrt(((a[i] - b[j]) ** 2).sum())`"
assert np.allclose(_out, [[0, 3], [5, 4], [10, np.sqrt(73)]]), "`D[i, j]` should be the distance between frame `i` of `a` and frame `j` of `b`: `np.sqrt(((a[i] - b[j]) ** 2).sum())`. Check the two indices."
_ref = np.sqrt(((slow_yes[:, None, :] - templates["yes"][None, :, :]) ** 2).sum(axis=2))
assert isinstance(D, np.ndarray) and D.shape == _ref.shape and np.allclose(D, _ref), "`D` should be the table for the slow \"yes\" and the template: `D = frame_distances(slow_yes, templates[\"yes\"])`."
```

- hint: Frame `i` of `a` is `a[i]`, frame `j` of `b` is `b[j]`. Subtract, square, add up, take the square root.
- hint: `D[i, j] = np.sqrt(((a[i] - b[j]) ** 2).sum())`

> success: A table of 30 rows and 16 columns with three blocks of `#`, one for each sound: "y" against "y", "e" against "e", "s" against "s". The blocks go from the top left to the bottom right like a staircase. They are taller than they are wide, because the utterance spends more frames on every sound than the template does.

## step: frame-by-frame

The simplest comparison takes the frames in step: frame 0 with frame 0, frame 1 with frame 1 and so on, as far as the shorter recording goes. In the table these are the cells `D[i, i]`: a straight line from the top left corner, one step down for each step to the right.

Write `naive(a, b)`: the mean of `D[i, i]` for `i` from 0 to `m - 1`, where `m` is the length of the shorter sequence. The starter prints it for the slow "yes" against each template. The smallest number wins.

```python starter
def naive(a, b):
    D = frame_distances(a, b)
    m = min(len(a), len(b))
    return ...

for word in templates:
    print(word, round(naive(slow_yes, templates[word]), 2))
```

```python solution
def naive(a, b):
    D = frame_distances(a, b)
    m = min(len(a), len(b))
    return np.mean([D[i, i] for i in range(m)])

for word in templates:
    print(word, round(naive(slow_yes, templates[word]), 2))
```

```python check
_need("naive")
assert callable(naive), "`naive` should be a function: `def naive(a, b):`."
_a = np.array([[0.0, 0.0], [3.0, 4.0], [6.0, 8.0]])
_b = np.array([[0.0, 0.0], [3.0, 0.0]])
_v = naive(_a, _b)
assert _v is not None and _v is not Ellipsis, "`naive` returns nothing yet: `return np.mean([D[i, i] for i in range(m)])`."
assert isinstance(_v, (int, float, np.integer, np.floating)), "`naive` should return one number: `np.mean([D[i, i] for i in range(m)])`."
assert abs(_v - 4) > 1e-9, "Add the cells up and divide by how many there are: `np.mean(...)`, not `sum(...)`."
assert abs(_v - 2) < 1e-9, "For that pair `D[0, 0]` is 0 and `D[1, 1]` is 4, so the result should be 2. Use `np.mean([D[i, i] for i in range(m)])`."
assert abs(naive(_b, _a) - 2) < 1e-9, "`naive` should also work when the first sequence is the shorter one. Go only as far as `m`: `range(m)`."
_m = len(templates["yet"])
_ref = float(np.sqrt(((slow_yes[:_m] - templates["yet"][:_m]) ** 2).sum(axis=1)).mean())
assert abs(naive(slow_yes, templates["yet"]) - _ref) < 1e-9, "`naive(a, b)` should be the mean distance between frame `i` of `a` and frame `i` of `b`: `np.mean([D[i, i] for i in range(m)])`."
```

- hint: The cells are `D[0, 0]`, `D[1, 1]` and so on up to `D[m - 1, m - 1]`. Put them in a list and take `np.mean` of it.
- hint: `return np.mean([D[i, i] for i in range(m)])`

> success: 2.04 for "yes", 1.08 for "yet", 2.63 for "no". The comparison picks "yet", and it is wrong. Look at the table again: the straight line leaves the first block after four frames. From then on it compares the long "y" of the utterance with the "e" of the template, and later its "e" with the template's "s". The last 14 frames of the utterance are never looked at.

## step: cumulative-cost

The straight line is the wrong path through the table. A better path follows the blocks: where the utterance is slower than the template, it takes more steps down than to the right.

A **warping path** starts in the top left cell and ends in the bottom right one. Each step goes one cell down, one cell to the right, or one cell diagonally down and to the right. So both recordings are read from start to end, never backwards, and either of them may wait while the other moves on. The cost of a path is the sum of the distances in its cells. The best way to line up the two recordings is the cheapest path.

There are far too many paths to try them all. **Dynamic programming** finds the cheapest one by filling in a second table, `C`. `C[i, j]` is the cost of the cheapest path from the top left cell to cell `(i, j)`. Such a path arrives from one of three neighbours: from above, `(i - 1, j)`, from the left, `(i, j - 1)`, or diagonally, `(i - 1, j - 1)`. It takes the cheapest of the three and pays for its own cell:

$$C_{i,j} = D_{i,j} + \min(C_{i-1,j},\ C_{i,j-1},\ C_{i-1,j-1})$$

The first row and the first column have only one neighbour and are filled in for you. Write the line for all the other cells. Python's `min(x, y, z)` gives the smallest of three numbers.

```python starter
def cumulative_cost(D):
    n, m = D.shape
    C = np.zeros((n, m))
    C[0, 0] = D[0, 0]
    for i in range(1, n):
        C[i, 0] = C[i - 1, 0] + D[i, 0]
    for j in range(1, m):
        C[0, j] = C[0, j - 1] + D[0, j]
    for i in range(1, n):
        for j in range(1, m):
            C[i, j] = ...
    return C

C = cumulative_cost(D)
print("cheapest path:", round(C[-1, -1], 2))
print("straight line:", round(sum(D[i, i] for i in range(16)), 2), "for 16 of the 30 frames")
```

```python solution
def cumulative_cost(D):
    n, m = D.shape
    C = np.zeros((n, m))
    C[0, 0] = D[0, 0]
    for i in range(1, n):
        C[i, 0] = C[i - 1, 0] + D[i, 0]
    for j in range(1, m):
        C[0, j] = C[0, j - 1] + D[0, j]
    for i in range(1, n):
        for j in range(1, m):
            C[i, j] = D[i, j] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])
    return C

C = cumulative_cost(D)
print("cheapest path:", round(C[-1, -1], 2))
print("straight line:", round(sum(D[i, i] for i in range(16)), 2), "for 16 of the 30 frames")
```

```python check
_need("cumulative_cost", "C")
assert callable(cumulative_cost), "`cumulative_cost` should be a function: `def cumulative_cost(D):`."

def _cum(D):
    n, m = D.shape
    C = np.full((n + 1, m + 1), np.inf)
    C[0, 0] = 0
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            C[i, j] = D[i - 1, j - 1] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])
    return C[1:, 1:]

_D = np.array([[1.0, 2.0, 3.0], [4.0, 5.0, 6.0]])
_out = cumulative_cost(_D)
assert isinstance(_out, np.ndarray) and _out.shape == (2, 3), "`cumulative_cost(D)` should return the table `C`, with the shape of `D`. Keep the lines around the gap as they are."
assert _out.dtype.kind == "f", "Every cell of `C` should be a number: `C[i, j] = D[i, j] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])`."
assert not np.allclose(_out, [[1, 3, 6], [5, 8, 12]]), "A path may also arrive diagonally. Give `min` the third neighbour: `C[i - 1, j - 1]`."
assert not np.allclose(_out, [[1, 3, 6], [5, 1, 3]]), "The path also pays for its own cell. Add `D[i, j]` to the smallest neighbour."
assert not np.allclose(_out, [[1, 3, 6], [5, 6, 8]]), "The neighbours are cells of `C`, the costs so far, not cells of `D`: `min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])`."
assert np.allclose(_out, [[1, 3, 6], [5, 6, 9]]), "For the table [[1, 2, 3], [4, 5, 6]] the result should be [[1, 3, 6], [5, 6, 9]]. Each cell: `D[i, j] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])`."
_D2 = np.array([[0.0, 2.0, 5.0], [3.0, 0.0, 2.0], [6.0, 3.0, 0.0], [9.0, 5.0, 1.0]])
assert np.allclose(cumulative_cost(_D2), _cum(_D2)), "`cumulative_cost` should work for any table. Each cell: `D[i, j] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])`."
_ref = _cum(np.sqrt(((slow_yes[:, None, :] - templates["yes"][None, :, :]) ** 2).sum(axis=2)))
assert isinstance(C, np.ndarray) and C.shape == _ref.shape and np.allclose(C, _ref), "`C` should be the table for the slow \"yes\" and its template: `C = cumulative_cost(D)`, with `D` from the first step."
```

- hint: The cell's own distance is `D[i, j]`. The three costs so far are `C[i - 1, j]`, `C[i, j - 1]` and `C[i - 1, j - 1]`.
- hint: `C[i, j] = D[i, j] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])`

> success: The cheapest path through the whole table costs 9.15. The straight line cost 32.67 and compared only the first 16 frames. The last cell of `C`, the bottom right one, holds the cost of the best way to line up the two recordings from start to end.

## step: dtw

The cost in the last cell is the **dynamic time warping** distance between two sequences, DTW for short. One correction is needed before distances to different templates can be compared: a path through a large table has more cells to pay for than a path through a small one, so long recordings look far apart. Dividing by the number of frames of both sequences, `len(a) + len(b)`, makes the distances comparable.

Write the last line of `dtw(a, b)`: the bottom right cell of `C`, which is `C[-1, -1]`, divided by `len(a) + len(b)`.

```python starter
def dtw(a, b):
    C = cumulative_cost(frame_distances(a, b))
    return ...

for word in templates:
    print(word, round(dtw(slow_yes, templates[word]), 2))
```

```python solution
def dtw(a, b):
    C = cumulative_cost(frame_distances(a, b))
    return C[-1, -1] / (len(a) + len(b))

for word in templates:
    print(word, round(dtw(slow_yes, templates[word]), 2))
```

```python check
_need("dtw")
assert callable(dtw), "`dtw` should be a function: `def dtw(a, b):`."

def _dtw(a, b):
    D = np.sqrt(((a[:, None, :] - b[None, :, :]) ** 2).sum(axis=2))
    C = np.full((len(a) + 1, len(b) + 1), np.inf)
    C[0, 0] = 0
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            C[i, j] = D[i - 1, j - 1] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])
    return C[-1, -1] / (len(a) + len(b))

_v = dtw(slow_yes, templates["yes"])
_ref = _dtw(slow_yes, templates["yes"])
assert _v is not None and _v is not Ellipsis, "`dtw` returns nothing yet: `return C[-1, -1] / (len(a) + len(b))`."
assert isinstance(_v, (int, float, np.integer, np.floating)), "`dtw` should return one number: the last cell of `C`, divided by `len(a) + len(b)`."
assert abs(_v - _ref * 46) > 1e-9, "That is the cost of the cheapest path. Divide it by the number of frames of both sequences: `C[-1, -1] / (len(a) + len(b))`."
assert abs(_v - _ref) < 1e-9, "`dtw(a, b)` should be the bottom right cell of `C` divided by the frames of both sequences: `return C[-1, -1] / (len(a) + len(b))`."
assert abs(dtw(templates["no"], templates["no"])) < 1e-9, "The distance from a sequence to itself should be 0."
assert abs(dtw(utterances[1], templates["yet"]) - _dtw(utterances[1], templates["yet"])) < 1e-9, "`dtw` should work for any two sequences. Use its arguments `a` and `b`: `C[-1, -1] / (len(a) + len(b))`."
```

- hint: `C[-1, -1]` is the cell in the last row and the last column.
- hint: `return C[-1, -1] / (len(a) + len(b))`

> success: 0.2 for "yes", 0.77 for "yet" and 1.47 for "no". Now "yes" is the closest by far. The path let the template wait where the utterance was slow. And the whole utterance counts now: its "s" at the end, which "yet" does not have, makes "yet" expensive.

## step: recognize

Now the recognizer: compare an utterance with every template and return the closest word.

`recognize(x)` goes through `templates` and remembers the best word so far and its distance. Fill in the distance of `x` to the template, and the condition under which this template becomes the best so far. The function returns both the word and its distance. The loop below it runs all six test utterances.

```python starter
def recognize(x):
    best_word, best_distance = None, float("inf")
    for word, template in templates.items():
        distance = ...
        if ...:
            best_word, best_distance = word, distance
    return best_word, best_distance

correct = 0
for x, word in zip(utterances, truth):
    guess, distance = recognize(x)
    correct += guess == word
    print(f"{len(x):2d} frames, said: {word:3s}  heard: {str(guess):3s}  distance: {distance:.2f}")
print(correct, "of", len(utterances), "correct")
```

```python solution
def recognize(x):
    best_word, best_distance = None, float("inf")
    for word, template in templates.items():
        distance = dtw(x, template)
        if distance < best_distance:
            best_word, best_distance = word, distance
    return best_word, best_distance

correct = 0
for x, word in zip(utterances, truth):
    guess, distance = recognize(x)
    correct += guess == word
    print(f"{len(x):2d} frames, said: {word:3s}  heard: {str(guess):3s}  distance: {distance:.2f}")
print(correct, "of", len(utterances), "correct")
```

```python check
_need("recognize")
assert callable(recognize), "`recognize` should be a function: `def recognize(x):`."

def _dtw(a, b):
    D = np.sqrt(((a[:, None, :] - b[None, :, :]) ** 2).sum(axis=2))
    C = np.full((len(a) + 1, len(b) + 1), np.inf)
    C[0, 0] = 0
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            C[i, j] = D[i - 1, j - 1] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])
    return C[-1, -1] / (len(a) + len(b))

_out = recognize(slow_yes)
assert isinstance(_out, tuple) and len(_out) == 2, "`recognize` should return the word and its distance. Keep the last line: `return best_word, best_distance`."
assert _out[0] is not None, "No template was ever chosen. A template becomes the best so far when its distance is smaller: `if distance < best_distance:`."
assert isinstance(_out[0], str) and isinstance(_out[1], (int, float, np.integer, np.floating)), "`recognize` should return a word and a number: `distance = dtw(x, template)`, then `if distance < best_distance:`."
assert _out[0] != "no", "For the slow \"yes\" the answer was \"no\", the last template in the dictionary: every template replaced the one before it. Replace only when the new distance is smaller: `if distance < best_distance:`."
for _x in utterances + [unknown, templates["yet"], templates["no"][::2]]:
    _d = {_w: _dtw(_x, _t) for _w, _t in templates.items()}
    _w = min(_d, key=_d.get)
    _got = recognize(_x)
    assert _got[0] == _w and abs(_got[1] - _d[_w]) < 1e-9, f"For a sequence of {len(_x)} frames the closest template is \"{_w}\" at a distance of {_d[_w]:.2f}, but `recognize` gave {_got[0]!r}. Use `distance = dtw(x, template)` and `if distance < best_distance:`."
```

- hint: The distance of the utterance to one template is `dtw(x, template)`.
- hint: `distance = dtw(x, template)` and then `if distance < best_distance:`

> success: 6 of 6 correct, for utterances from 8 to 32 frames compared with templates of 14 to 16 frames. Every right word is at a distance of 0.20 to 0.28. That is the noise: two recordings of the same word are never equal.

## step: reject

A recognizer that always answers with its closest word hears words everywhere. Give it the recording `unknown`, the word "so", for which there is no template: `recognize` says "no", at a distance of 0.66. Listening for one word or a few, and staying quiet the rest of the time, is called **keyword spotting**. A device that does it has this problem all day long, because almost everything it hears is something else.

So the distance has to be small enough as well. `spot(x, limit)` returns the word when its distance is at most `limit`, and `None` otherwise. Fill in the condition.

The right words were at 0.28 or less and the wrong one is at 0.66, so the starter tries a limit of 0.4.

```python starter
def spot(x, limit):
    word, distance = recognize(x)
    if ...:
        return word
    return None

for name, x in [("unknown", unknown), ("slow yes", slow_yes)]:
    word, distance = recognize(x)
    print(f"{name}: closest is {word} at {distance:.2f} -> {spot(x, 0.4)}")
```

```python solution
def spot(x, limit):
    word, distance = recognize(x)
    if distance <= limit:
        return word
    return None

for name, x in [("unknown", unknown), ("slow yes", slow_yes)]:
    word, distance = recognize(x)
    print(f"{name}: closest is {word} at {distance:.2f} -> {spot(x, 0.4)}")
```

```python check
_need("spot")
assert callable(spot), "`spot` should be a function: `def spot(x, limit):`."
assert spot(slow_yes, 0.4) is not None or spot(unknown, 0.4) is not None, "`spot` never returns a word. Return it when the distance is small enough: `if distance <= limit:`."
assert spot(unknown, 0.4) is None, "`spot(unknown, 0.4)` should be `None`: the closest template is 0.66 away, more than the limit. Compare the distance with the limit: `if distance <= limit:`."
assert spot(slow_yes, 0.4) == "yes", "`spot(slow_yes, 0.4)` should be \"yes\": its distance of 0.2 is below the limit. The condition: `if distance <= limit:`."
assert spot(unknown, 5.0) == "no", "`spot` should use its argument `limit`: with a limit of 5.0 even the unknown word passes, as \"no\"."
assert spot(slow_yes, 0.01) is None, "`spot` should use its argument `limit`: with a limit of 0.01 not even the slow \"yes\" is close enough, so the result should be `None`."
assert [spot(_x, 0.4) for _x in utterances] == truth, "With a limit of 0.4, `spot` should still return the right word for all six test utterances. The condition: `if distance <= limit:`."
```

- hint: The word counts only if its distance is not larger than the limit.
- hint: `if distance <= limit:`

> success: "so" is turned away with `None`, and the slow "yes" still passes. The limit of 0.4 was read off a handful of examples. A real system sets it from many recordings and has to choose: a low limit misses words that were said, a high limit reacts to words that were not.

## recap

You built a word recognizer from examples and **dynamic time warping**:

```python
def dtw(a, b):
    C = cumulative_cost(frame_distances(a, b))
    return C[-1, -1] / (len(a) + len(b))
```

- `frame_distances` compares every frame of one recording with every frame of the other.
- `cumulative_cost` finds the cheapest path through that table by dynamic programming. Each cell needs only its three neighbours: `D[i, j] + min(C[i - 1, j], C[i, j - 1], C[i - 1, j - 1])`.
- The closest template is the answer, if it is close enough.

Comparing frame by frame failed because a slow word is not a fast word stretched evenly. The warping path lets either recording wait for the other, sound by sound.

This is how the word recognizers of the 1970s worked: a few templates for each word, and dynamic time warping to compare. It needs no training at all, and one example per word is a start. It does not scale: every utterance is compared with every template, and a table is filled in for each. And a template is one voice on one day. Later systems replaced the templates with statistical models of each sound, and today a neural network reads the features and gives the answer directly.

The task is still there. The **wake word** of a voice assistant is a case of keyword spotting: a small model listens all the time for one phrase, and its limit decides between "that was it" and "that was something else". Dynamic time warping itself is in use wherever two sequences run at different speeds, such as gestures or recordings from sensors.

Next: a modern recognizer gives a probability for every letter in every frame. The next lesson turns such a table into text.
