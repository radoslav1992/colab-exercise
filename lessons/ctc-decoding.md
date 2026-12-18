---
title: From frames to letters
summary: Turn a recognizer's table of probabilities, one row per frame, into text: best symbol, merge repeats, drop the blank.
minutes: 11
level: Intermediate
concepts: CTC, blank symbol, greedy decoding, argmax, paths
---

A modern speech recognizer does not compare recordings with templates. A neural network reads the frames of the sound and gives, for every frame, a probability for every symbol it knows: each letter, the space, and one special symbol called the **blank**, which means "no letter here".

The result is a table with one row per frame and one column per symbol. It is not yet a text. Somebody who says "hello" in half a second fills dozens of frames, and the word has five letters. Which frame belongs to which letter? The answer most recognizers use has a long name, **connectionist temporal classification**, and a short one: **CTC**. Its rule for reading the table has three moves, and you write them in this lesson.

The table here is made by hand, not by a network. `make_probs(path, sure)` builds one: in frame `t` the symbol `path[t]` gets the probability `sure[t]`, and the other symbols share the rest. The blank is written `_` and is symbol number 0. `probs` is a recording of twelve frames in which somebody says "hello".

```python setup
import itertools
import numpy as np

np.set_printoptions(suppress=True, precision=3)

# The symbols the recognizer chooses between. Number 0 is the blank, the last one is the space.
symbols = ["_", "d", "e", "h", "l", "o", "r", "w", " "]

def make_probs(path, sure):
    """A table as a recognizer gives it: one row per frame, one column per symbol.

    In frame t the symbol path[t] gets the probability sure[t]; the others share the rest."""
    table = np.zeros((len(path), len(symbols)))
    for t, (ch, p) in enumerate(zip(path, sure)):
        table[t] = (1 - p) / (len(symbols) - 1)
        table[t, symbols.index(ch)] = p
    return table

# Twelve frames of somebody saying "hello".
probs = make_probs("hh_eeel_lloo", [0.9, 0.6, 0.7, 0.8, 0.9, 0.5, 0.8, 0.6, 0.9, 0.7, 0.9, 0.8])

# A second recording, of 22 frames.
probs2 = make_probs("_hheel_lloo _woorrld__", [0.8, 0.9, 0.7, 0.9, 0.6, 0.8, 0.7, 0.9, 0.8, 0.9, 0.6, 0.7,
                                               0.8, 0.9, 0.7, 0.9, 0.8, 0.6, 0.9, 0.8, 0.9, 0.7])

# A table of two frames in which only the blank (0.6) and "o" (0.4) are possible.
tiny = np.zeros((2, len(symbols)))
tiny[:, 0] = 0.6
tiny[:, symbols.index("o")] = 0.4
```

## step: best-symbol

Look at one row first: `probs[0]` holds nine probabilities that add up to 1, and the largest, 0.9, is in column 3, the column of "h".

The first move takes the most likely symbol of every frame. `probs.argmax(axis=1)` gives the position of the largest entry in each row. Store the result in `best`.

```python starter
print(probs.shape)
print(probs[0])
best = ...
print(best)
```

```python solution
print(probs.shape)
print(probs[0])
best = probs.argmax(axis=1)
print(best)
```

```python check
_need("best")
_best = make_probs("hh_eeel_lloo", [0.9, 0.6, 0.7, 0.8, 0.9, 0.5, 0.8, 0.6, 0.9, 0.7, 0.9, 0.8]).argmax(axis=1)
assert isinstance(best, (np.ndarray, list)), "`best` should be an array with one symbol number for each frame: `probs.argmax(axis=1)`."
assert np.ndim(best) == 1, "`best` should hold one number for each frame. `axis=1` looks along each row: `probs.argmax(axis=1)`."
assert len(best) != 9, "`best` has 9 entries, one for each symbol. You want one for each of the 12 frames: `axis=1`, not `axis=0`."
assert len(best) == 12, "`best` should have 12 entries, one for each frame: `probs.argmax(axis=1)`."
assert np.asarray(best).dtype.kind in "iu", "`best` should hold positions, not probabilities. `argmax` gives the position of the largest entry; `max` gives the entry itself."
assert np.array_equal(np.asarray(best), _best), "`best` should be the position of the largest probability in each row: `best = probs.argmax(axis=1)`."
```

- hint: `argmax` with `axis=1` works row by row and returns one position per row.
- hint: `best = probs.argmax(axis=1)`

> success: Twelve frames, twelve symbol numbers: 3 3 0 2 2 2 4 0 4 4 5 5. Number 3 is "h", 2 is "e" and 0 is the blank, so as symbols the row reads `hh_eeel_lloo`. You can see the word in it, but it is not the word yet: letters are repeated, and there are blanks between them.

## step: merge-repeats

A recognizer decides many times per second, and a sound lasts longer than one frame. So a letter that is said once shows up in several frames in a row: `hh`, `eee`. The first line of the starter prints the row of the last step as symbols.

The second move keeps one symbol of every run. Go through `best` and keep a symbol only if it differs from the one kept last, which is `merged[-1]`. The first symbol has nothing before it and is always kept: `not merged` is `True` while the list is still empty.

Fill in the condition.

```python starter
print("".join(symbols[k] for k in best))
merged = []
for k in best:
    if ...:
        merged.append(int(k))
print(merged)
print("".join(symbols[k] for k in merged))
```

```python solution
print("".join(symbols[k] for k in best))
merged = []
for k in best:
    if not merged or k != merged[-1]:
        merged.append(int(k))
print(merged)
print("".join(symbols[k] for k in merged))
```

```python check
_need("merged")
assert isinstance(merged, (list, np.ndarray)), "`merged` should be a list of symbol numbers. Keep the lines around the gap as they are."
_m = [int(_k) for _k in merged]
assert _m != [3, 3, 0, 2, 2, 2, 4, 0, 4, 4, 5, 5], "Every symbol was kept. Keep one only if it differs from the last one kept: `if not merged or k != merged[-1]:`."
assert _m != [3, 0, 2, 4, 5], "A symbol may come back later: the blank appears twice, and so does \"l\". Compare only with the symbol kept last: `k != merged[-1]`."
assert _m == [3, 0, 2, 4, 0, 4, 5], f"`merged` should be [3, 0, 2, 4, 0, 4, 5], one symbol for each run, not {_m}. The condition: `if not merged or k != merged[-1]:`."
```

- hint: Two cases keep the symbol: the list is still empty (`not merged`), or the symbol differs from `merged[-1]`.
- hint: `if not merged or k != merged[-1]:`

> success: `h_el_lo`: seven symbols are left of twelve. Each run has become one symbol.

## step: remove-blanks

The third move drops the blanks. The blank is symbol number 0, so keep every entry of `merged` that is not 0.

Store the numbers that remain in `letters`. The starter turns them into `text`.

```python starter
letters = ...
text = "".join(symbols[k] for k in letters)
print(text)
```

```python solution
letters = [k for k in merged if k != 0]
text = "".join(symbols[k] for k in letters)
print(text)
```

```python check
_need("letters", "text")
assert isinstance(letters, (list, np.ndarray)), "`letters` should be a list of symbol numbers: `[k for k in merged if k != 0]`."
_l = [int(_k) for _k in letters]
assert 0 not in _l, "There is still a blank in `letters`. Keep only the entries that are not 0: `[k for k in merged if k != 0]`."
assert _l != [3, 2, 4, 5], "One \"l\" is missing. Take the blanks out of `merged` and change nothing else: `[k for k in merged if k != 0]`."
assert _l == [3, 2, 4, 4, 5], f"`letters` should be [3, 2, 4, 4, 5], the entries of `merged` without the blanks, not {_l}: `[k for k in merged if k != 0]`."
assert text == "hello", "`text` should be \"hello\". Keep the line `text = \"\".join(symbols[k] for k in letters)`."
```

- hint: A list comprehension with a condition: every `k` of `merged` for which `k != 0`.
- hint: `letters = [k for k in merged if k != 0]`

> success: "hello". Best symbol in every frame, merge the repeats, drop the blanks: that is the whole rule.

## step: without-blank

Why does the recognizer need a symbol that means nothing? For two reasons. Not every frame holds a letter: there is silence, and there is the passage from one sound to the next. The blank gives the network something to say there. The second reason is in the word itself, and you can see it by doing the moves in the wrong order.

Remove the blanks from `best` first, and store the result in `no_blanks`. The starter then merges the repeats, as before.

```python starter
no_blanks = ...
wrong = []
for k in no_blanks:
    if not wrong or k != wrong[-1]:
        wrong.append(int(k))
print("".join(symbols[k] for k in no_blanks))
print("".join(symbols[k] for k in wrong))
```

```python solution
no_blanks = [k for k in best if k != 0]
wrong = []
for k in no_blanks:
    if not wrong or k != wrong[-1]:
        wrong.append(int(k))
print("".join(symbols[k] for k in no_blanks))
print("".join(symbols[k] for k in wrong))
```

```python check
_need("no_blanks", "wrong")
assert isinstance(no_blanks, (list, np.ndarray)), "`no_blanks` should be a list of symbol numbers: `[k for k in best if k != 0]`."
_n = [int(_k) for _k in no_blanks]
assert 0 not in _n, "There is still a blank in `no_blanks`. Keep only the entries of `best` that are not 0: `[k for k in best if k != 0]`."
assert _n != [3, 2, 4, 4, 5], "Start from `best`, the twelve symbols of the first step, not from `merged`: `[k for k in best if k != 0]`."
assert _n == [3, 3, 2, 2, 2, 4, 4, 4, 5, 5], f"`no_blanks` should be the ten entries of `best` that are not blanks, [3, 3, 2, 2, 2, 4, 4, 4, 5, 5], not {_n}: `[k for k in best if k != 0]`."
assert [int(_k) for _k in wrong] == [3, 2, 4, 5], "`wrong` should be `no_blanks` with its repeats merged. Keep the loop of the starter as it is."
```

- hint: The same comprehension as in the last step, over `best` in place of `merged`.
- hint: `no_blanks = [k for k in best if k != 0]`

> success: `hheeellloo` becomes "helo". Without the blank between them, the two l's are one run, and merging makes one letter of it. A recognizer without a blank could never write "hello", "see" or "off". With it, a double letter is written as letter, blank, letter, and that is why the order matters: merge first, then drop the blanks.

## step: function

Put the three moves into functions. `collapse(path)` takes a sequence of symbol numbers, one per frame, and returns the text: merge the repeats, then drop the blanks. `ctc_greedy(probs)` takes a table, picks the best symbol of every frame and collapses the result.

The decoder is called **greedy** because it takes the best symbol in each frame without looking at the others. The starter tries it on both recordings.

```python starter
def collapse(path):
    merged = []
    for k in path:
        if ...:
            merged.append(int(k))
    return "".join(symbols[k] for k in merged if ...)

def ctc_greedy(probs):
    return ...

print(ctc_greedy(probs))
print(ctc_greedy(probs2))
```

```python solution
def collapse(path):
    merged = []
    for k in path:
        if not merged or k != merged[-1]:
            merged.append(int(k))
    return "".join(symbols[k] for k in merged if k != 0)

def ctc_greedy(probs):
    return collapse(probs.argmax(axis=1))

print(ctc_greedy(probs))
print(ctc_greedy(probs2))
```

```python check
_need("collapse", "ctc_greedy")
assert callable(collapse) and callable(ctc_greedy), "`collapse` and `ctc_greedy` should both be functions."
_c = collapse([3, 3, 0, 2, 4, 0, 4, 5])
assert isinstance(_c, str), "`collapse` should return a text. Keep the `return \"\".join(...)` line and fill in its condition: `if k != 0`."
assert _c != "hh_el_lo", "`collapse` kept every symbol. In the loop: `if not merged or k != merged[-1]:`. In the last line: `if k != 0`."
assert "_" not in _c, "`collapse` should drop the blanks. The condition in the last line: `if k != 0`."
assert _c != "helo", "`collapse` should merge the repeats before it drops the blanks, or \"hello\" loses an \"l\". In the loop: `if not merged or k != merged[-1]:`."
assert _c == "hello", f"`collapse([3, 3, 0, 2, 4, 0, 4, 5])` should be \"hello\", not {_c!r}. Loop: `if not merged or k != merged[-1]:`. Last line: `if k != 0`."
assert collapse([0, 0, 0]) == "", "A path of blanks only is the empty text: `collapse([0, 0, 0])` should be \"\"."
assert collapse([5, 5, 0, 5, 0, 1, 1, 1]) == "ood", "`collapse([5, 5, 0, 5, 0, 1, 1, 1])` should be \"ood\": the two o's are kept apart by the blank."
_g = ctc_greedy(probs)
assert _g is not None and _g is not Ellipsis, "`ctc_greedy` returns nothing yet: `return collapse(probs.argmax(axis=1))`."
assert _g == "hello", f"`ctc_greedy(probs)` should be \"hello\", not {_g!r}: `return collapse(probs.argmax(axis=1))`."
assert ctc_greedy(probs2) == "hello world", "`ctc_greedy(probs2)` should be \"hello world\". Use the argument `probs` of the function: `collapse(probs.argmax(axis=1))`."
assert ctc_greedy(make_probs("ww_ee_ll_l", [0.7] * 10)) == "well", "`ctc_greedy` should work for any table: for a table that spells w, w, blank, e, e, blank, l, l, blank, l it should give \"well\"."
assert ctc_greedy(make_probs("_rr_eedd_", [0.6] * 9)) == "red", "`ctc_greedy` should work for any table: for a table that spells blank, r, r, blank, e, e, d, d, blank it should give \"red\"."
```

- hint: The loop of `collapse` has the condition of the second step, and its last line the condition of the third: `if k != 0`.
- hint: In the loop `if not merged or k != merged[-1]:`, in the last line `if k != 0`, and for the decoder `return collapse(probs.argmax(axis=1))`

> success: "hello" and "hello world". The second recording has 22 frames for 11 characters, and the space is a symbol like any other.

## step: all-paths

Is the greedy answer the most likely text? Not always, and a table of two frames shows it. In `tiny`, each frame gives 0.6 to the blank and 0.4 to "o". The greedy decoder takes the blank twice and answers with the empty text.

But a text can be written in many ways. Each way of choosing one symbol per frame is a **path**, and the probability of a path is the product of the probabilities of its symbols, frame by frame. The paths `o_`, `_o` and `oo` all collapse to "o". The probability of a text is the sum over all its paths.

The loop goes through every path of two frames: `path` is a pair of symbol numbers, `path[0]` for frame 0 and `path[1]` for frame 1. Compute `p`, the probability of the path, from the two entries of `tiny`. The starter adds it to the total of the path's text.

```python starter
totals = {}
for path in itertools.product(range(len(symbols)), repeat=2):
    p = ...
    text = collapse(path)
    totals[text] = totals.get(text, 0) + p

print("greedy:", repr(ctc_greedy(tiny)))
for text, p in totals.items():
    if p > 0:
        print(repr(text), round(p, 2))
```

```python solution
totals = {}
for path in itertools.product(range(len(symbols)), repeat=2):
    p = tiny[0, path[0]] * tiny[1, path[1]]
    text = collapse(path)
    totals[text] = totals.get(text, 0) + p

print("greedy:", repr(ctc_greedy(tiny)))
for text, p in totals.items():
    if p > 0:
        print(repr(text), round(p, 2))
```

```python check
_need("totals")
assert isinstance(totals, dict) and "" in totals and "o" in totals, "`totals` should be the dictionary the loop fills in, with a total for each text. Keep the lines around the gap as they are."
assert all(isinstance(_v, (int, float, np.integer, np.floating)) for _v in totals.values()), "Every total should be a number. The probability of a path: `p = tiny[0, path[0]] * tiny[1, path[1]]`."
assert abs(sum(totals.values()) - 18) > 1e-6, "Multiply the two probabilities, do not add them: `p = tiny[0, path[0]] * tiny[1, path[1]]`."
assert abs(sum(totals.values()) - 1) < 1e-9, "The totals of all the texts should add up to 1. The probability of a path is the product of its two entries: `p = tiny[0, path[0]] * tiny[1, path[1]]`."
assert abs(totals[""] - 0.36) < 1e-9, "The empty text has one path, blank and blank, so its total should be 0.6 * 0.6 = 0.36: `p = tiny[0, path[0]] * tiny[1, path[1]]`."
assert abs(totals["o"] - 0.64) < 1e-9, "\"o\" has three paths, so its total should be 0.4 * 0.6 + 0.6 * 0.4 + 0.4 * 0.4 = 0.64: `p = tiny[0, path[0]] * tiny[1, path[1]]`."
```

- hint: Frame 0 gives the symbol `path[0]` the probability `tiny[0, path[0]]`. Frame 1 does the same with `path[1]`.
- hint: `p = tiny[0, path[0]] * tiny[1, path[1]]`

> success: The empty text has a probability of 0.36, and "o" has 0.64. The greedy decoder chose the best single path, blank and blank, and missed the text that is more likely when its three paths are counted together.

## recap

A recognizer trained with **CTC** gives a table of probabilities, one row per frame, with a **blank** among the symbols. Reading it takes three moves: the best symbol of each frame, merge the repeats, drop the blanks.

```python
def collapse(path):
    merged = []
    for k in path:
        if not merged or k != merged[-1]:
            merged.append(int(k))
    return "".join(symbols[k] for k in merged if k != 0)

def ctc_greedy(probs):
    return collapse(probs.argmax(axis=1))
```

The blank says "no letter in this frame", and it keeps the two l's of "hello" apart.

The same idea is used to train the network. Nobody tells it which frame belongs to which letter: there is only the sound and its text. CTC adds up the probability of every path that collapses to the right text, as you did for two frames, and training makes that sum larger. For a real recording there are far too many paths to list, and dynamic programming does the sum, with a table over frames and letters like the tables of the last lesson. Models such as wav2vec 2.0 are fine-tuned for recognition in this way and read out as you did. wav2vec 2.0 gives one row for every 20 ms of sound.

Better decoders do not stop at the best symbol of each frame. A **beam search** keeps several candidate texts while it goes through the frames, and adds up the paths that lead to the same text. Many systems also let a language model score the candidates, so that "recognize speech" wins over "wreck a nice beach".

Not every recognizer works like this. Whisper is an encoder-decoder transformer: one part reads the sound, and the other writes the text token by token, like a language model that listens. It has no blank and no table to collapse.

Next: the recognizer has written its text. How many of the words are right?
