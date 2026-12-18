---
title: How good is a transcript?
summary: Count the words a recognizer got wrong with the edit distance, and turn the count into the word error rate.
minutes: 12
level: Intermediate
concepts: word error rate, edit distance, dynamic programming, normalization, character error rate
---

A recognizer has written down what it heard. To say how good the transcript is, you need a second text: what was really said, written down by a person. That text is the **reference**, and the recognizer's text is the **hypothesis**.

Comparing them word by word, first with first and second with second, does not work. If the recognizer misses one word near the start, every word after it is shifted by one place and counts as wrong. A fair count needs three kinds of mistake:

- a **substitution**: one word was replaced by another ("lunch" became "launch"),
- a **deletion**: a word of the reference is missing from the transcript,
- an **insertion**: the transcript has a word that nobody said.

The smallest number of such mistakes that turns the reference into the hypothesis is the **edit distance** between the two. Divided by the number of words in the reference, it is the **word error rate**, or WER: the number every speech recognizer is judged by.

In this lesson you compute the edit distance with a table, as you computed the warping path, and then measure six invented transcripts.

```python setup
import string
import numpy as np

# What was said (the reference), and what a recognizer wrote (the hypothesis). Invented examples.
pairs = [
    ("The weather is nice today.", "the weather is nice today"),
    ("Please call me back after lunch.", "Please call me back after launch."),
    ("I would like a cup of tea.", "I would like cup of tea"),
    ("Turn left at the next corner.", "turn left at the the next corner"),
    ("She sells sea shells.", "She sells seashells."),
    ("Okay.", "Okay, thank you for watching."),
]
```

## step: table-edges

The edit distance is found with a table `d`. Take a reference of `n` words and a hypothesis of `m` words. The entry `d[i, j]` answers a smaller question: how many edits turn the first `i` words of the reference into the first `j` words of the hypothesis? The table has `n + 1` rows and `m + 1` columns, because "the first 0 words" is a case too. The answer to the whole question ends up in the last entry, `d[n, m]`.

The edges of the table need no thought:

- The first column, `d[i, 0]`: `i` words of the reference against nothing. All `i` words have to be deleted.
- The first row, `d[0, j]`: nothing against `j` words of the hypothesis. All `j` words were inserted.

Fill in the two edges.

```python starter
ref = "the cat sat on the mat".split()
hyp = "the cat sit on mat".split()
n, m = len(ref), len(hyp)

d = np.zeros((n + 1, m + 1), dtype=int)
for i in range(n + 1):
    d[i, 0] = ...
for j in range(m + 1):
    d[0, j] = ...
print(d)
```

```python solution
ref = "the cat sat on the mat".split()
hyp = "the cat sit on mat".split()
n, m = len(ref), len(hyp)

d = np.zeros((n + 1, m + 1), dtype=int)
for i in range(n + 1):
    d[i, 0] = i
for j in range(m + 1):
    d[0, j] = j
print(d)
```

```python check
_need("d")
assert isinstance(d, np.ndarray) and d.shape == (7, 6), "`d` should be a table of 7 rows and 6 columns: one more than the number of words of each text. Keep the line with `np.zeros` as it is."
assert not (d[:, 0] == 0).all(), "The first column is still empty. `i` words against nothing take `i` deletions: `d[i, 0] = i`."
assert not (d[0, :] == 0).all(), "The first row is still empty. Nothing against `j` words takes `j` insertions: `d[0, j] = j`."
assert list(d[:, 0]) == [0, 1, 2, 3, 4, 5, 6], "The first column should count up from 0 to 6: `d[i, 0] = i`."
assert list(d[0, :]) == [0, 1, 2, 3, 4, 5], "The first row should count up from 0 to 5: `d[0, j] = j`."
assert (d[1:, 1:] == 0).all(), "Only the first row and the first column are filled in at this step. The rest of the table stays 0 for now."
```

- hint: Deleting `i` words costs `i` edits, and inserting `j` words costs `j`.
- hint: `d[i, 0] = i` and `d[0, j] = j`

> success: A table of 7 rows and 6 columns. The first column counts from 0 to 6 and the first row from 0 to 5. Everything inside is still 0.

## step: edit-distance

Every other entry is computed from three entries next to it, as in the table of the warping path. To line up the first `i` reference words with the first `j` hypothesis words, look at the last word of each: `ref[i - 1]` and `hyp[j - 1]`. There are three ways to deal with them:

- **Pair them.** The words before them cost `d[i - 1, j - 1]`. If the two words are the same, the pair costs nothing more. If they differ, it is a substitution and costs 1. The starter stores this 0 or 1 in `cost`.
- **The reference word has no partner.** It was deleted. The other `i - 1` reference words are lined up with all `j` hypothesis words, which costs `d[i - 1, j]`, and the deletion costs 1.
- **The hypothesis word has no partner.** It was inserted. All `i` reference words are lined up with the other `j - 1` hypothesis words, which costs `d[i, j - 1]`, and the insertion costs 1.

The entry is the smallest of the three. Fill in the three lines. The function works for lists of anything, so the starter also tries it on the letters of two words.

```python starter
def edit_distance(ref, hyp):
    n, m = len(ref), len(hyp)
    d = np.zeros((n + 1, m + 1), dtype=int)
    for i in range(n + 1):
        d[i, 0] = i
    for j in range(m + 1):
        d[0, j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = 0 if ref[i - 1] == hyp[j - 1] else 1
            substitution = ...
            deletion = ...
            insertion = ...
            d[i, j] = min(substitution, deletion, insertion)
    return int(d[n, m])

print(edit_distance(ref, hyp))
print(edit_distance(list("kitten"), list("sitting")))
```

```python solution
def edit_distance(ref, hyp):
    n, m = len(ref), len(hyp)
    d = np.zeros((n + 1, m + 1), dtype=int)
    for i in range(n + 1):
        d[i, 0] = i
    for j in range(m + 1):
        d[0, j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = 0 if ref[i - 1] == hyp[j - 1] else 1
            substitution = d[i - 1, j - 1] + cost
            deletion = d[i - 1, j] + 1
            insertion = d[i, j - 1] + 1
            d[i, j] = min(substitution, deletion, insertion)
    return int(d[n, m])

print(edit_distance(ref, hyp))
print(edit_distance(list("kitten"), list("sitting")))
```

```python check
_need("edit_distance")
assert callable(edit_distance), "`edit_distance` should be a function: `def edit_distance(ref, hyp):`."

def _ed(a, b):
    row = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        new = [i]
        for j in range(1, len(b) + 1):
            new.append(min(row[j - 1] + (a[i - 1] != b[j - 1]), row[j] + 1, new[j - 1] + 1))
        row = new
    return row[-1]

_v = edit_distance(["a", "b", "c"], ["a", "b", "c"])
assert isinstance(_v, int), "`edit_distance` should return a whole number. Keep the last line: `return int(d[n, m])`."
assert _v == 0, "Two equal lists should be at a distance of 0. Pairing two equal words costs nothing: `substitution = d[i - 1, j - 1] + cost`, not `+ 1`."
assert edit_distance(["a"], ["b"]) == 1, "One word replaced by another is one substitution: `edit_distance([\"a\"], [\"b\"])` should be 1. Add the cost of the pair: `substitution = d[i - 1, j - 1] + cost`."
assert edit_distance(["a", "b"], ["a"]) == 1, "A missing word is one deletion: `edit_distance([\"a\", \"b\"], [\"a\"])` should be 1. The line: `deletion = d[i - 1, j] + 1`."
assert edit_distance(["a"], ["a", "b"]) == 1, "An extra word is one insertion: `edit_distance([\"a\"], [\"a\", \"b\"])` should be 1. The line: `insertion = d[i, j - 1] + 1`."
assert edit_distance("the cat sat on the mat".split(), "the cat sit on mat".split()) == 2, "For \"the cat sat on the mat\" and \"the cat sit on mat\" the distance should be 2: one substitution and one deletion. The three lines: `d[i - 1, j - 1] + cost`, `d[i - 1, j] + 1`, `d[i, j - 1] + 1`."
assert edit_distance(list("kitten"), list("sitting")) == 3, "The letters of \"kitten\" and \"sitting\" should be at a distance of 3. The three lines: `d[i - 1, j - 1] + cost`, `d[i - 1, j] + 1`, `d[i, j - 1] + 1`."
assert edit_distance([], ["a", "b"]) == 2 and edit_distance(["a", "b", "c"], []) == 3, "Against an empty list, every word is an insertion or a deletion. Keep the two loops that fill in the edges."
for _a, _b in [("intention", "execution"), ("flaw", "lawn"), ("abcabc", "bcab"), ("aaaa", "a")]:
    assert edit_distance(list(_a), list(_b)) == _ed(_a, _b), f"For the letters of \"{_a}\" and \"{_b}\" the distance should be {_ed(_a, _b)}. The three lines: `d[i - 1, j - 1] + cost`, `d[i - 1, j] + 1`, `d[i, j - 1] + 1`."
```

- hint: Each line is one neighbouring entry plus what the step costs. Pairing costs `cost`. A deletion or an insertion costs 1.
- hint: `substitution = d[i - 1, j - 1] + cost`, `deletion = d[i - 1, j] + 1` and `insertion = d[i, j - 1] + 1`

> success: 2 for the two sentences: "sat" became "sit", a substitution, and the second "the" is missing, a deletion. The words after the missing one still count as right. And 3 for the letters of "kitten" and "sitting". Computed on the letters of two words, the edit distance is also known as the Levenshtein distance.

## step: wer

The number of mistakes alone says little: 2 mistakes in 6 words is poor, 2 in 600 is very good. The **word error rate** divides by the length of the reference:

$$\text{WER} = \frac{\text{substitutions} + \text{deletions} + \text{insertions}}{\text{words in the reference}}$$

Write `wer(ref, hyp)` for two lists of words. The starter cuts each text into words with `.split()` and prints the WER of the six transcripts.

```python starter
def wer(ref, hyp):
    return ...

for reference, hypothesis in pairs:
    print(f"{wer(reference.split(), hypothesis.split()):6.1%}  {hypothesis}")
```

```python solution
def wer(ref, hyp):
    return edit_distance(ref, hyp) / len(ref)

for reference, hypothesis in pairs:
    print(f"{wer(reference.split(), hypothesis.split()):6.1%}  {hypothesis}")
```

```python check
_need("wer")
assert callable(wer), "`wer` should be a function: `def wer(ref, hyp):`."
_w = wer(["a", "b", "c", "d"], ["a", "x", "c"])
assert _w is not None and _w is not Ellipsis, "`wer` returns nothing yet: `return edit_distance(ref, hyp) / len(ref)`."
assert isinstance(_w, (int, float, np.integer, np.floating)) and not isinstance(_w, bool), "`wer` should return one number: `edit_distance(ref, hyp) / len(ref)`."
assert abs(_w - 2) > 1e-9, "That is the number of mistakes. Divide it by the number of words in the reference: `edit_distance(ref, hyp) / len(ref)`."
assert abs(_w - 2 / 3) > 1e-9, "Divide by the length of the reference, not of the hypothesis: `edit_distance(ref, hyp) / len(ref)`."
assert abs(_w - 50) > 1e-9, "The WER is a share, not a number of per cent: 0.5, not 50. The starter turns it into a percentage when it prints: `return edit_distance(ref, hyp) / len(ref)`."
assert abs(_w - 0.5) < 1e-9, "For a reference of 4 words and a transcript with one word replaced and one missing, the WER should be 2 / 4 = 0.5: `return edit_distance(ref, hyp) / len(ref)`."
assert abs(wer(["a"], ["a", "b", "c"]) - 2.0) < 1e-9, "`wer([\"a\"], [\"a\", \"b\", \"c\"])` should be 2.0: two insertions for one reference word. Divide by `len(ref)` only, and do not cut the result off at 1."
assert wer(["a", "b"], ["a", "b"]) == 0, "A transcript without mistakes should have a WER of 0."
```

- hint: The number of mistakes is `edit_distance(ref, hyp)`, and the reference has `len(ref)` words.
- hint: `return edit_distance(ref, hyp) / len(ref)`

> success: The first transcript has every word right and still gets 40%. "The" is not the same string as "the", and "today." is not "today". The score is measuring capital letters and full stops, not the recognizer. The 500% in the last line is not a slip either: more on that two steps from now.

## step: clean

Whether a recognizer writes "The" or "the" says nothing about how well it hears. So both texts are brought to one form before they are compared: lower case, no punctuation. This is called **normalization**.

Write `clean(text)`. It returns the list of words of the cleaned text. Three tools:

- `text.lower()` gives the text in lower case.
- The middle line, which is written for you, keeps every character that is not in `string.punctuation`, a string of all the punctuation marks.
- `text.split()` cuts a text into a list of words.

The starter prints the WER of every transcript before and after cleaning.

```python starter
def clean(text):
    text = ...
    text = "".join(ch for ch in text if ch not in string.punctuation)
    return ...

print(clean("Okay, thank you!"))
for reference, hypothesis in pairs:
    before = wer(reference.split(), hypothesis.split())
    after = wer(clean(reference), clean(hypothesis))
    print(f"{before:6.1%} -> {after:6.1%}  {hypothesis}")
```

```python solution
def clean(text):
    text = text.lower()
    text = "".join(ch for ch in text if ch not in string.punctuation)
    return text.split()

print(clean("Okay, thank you!"))
for reference, hypothesis in pairs:
    before = wer(reference.split(), hypothesis.split())
    after = wer(clean(reference), clean(hypothesis))
    print(f"{before:6.1%} -> {after:6.1%}  {hypothesis}")
```

```python check
_need("clean")
assert callable(clean), "`clean` should be a function: `def clean(text):`."
_c = clean("Okay, thank YOU!")
assert _c is not None and _c is not Ellipsis, "`clean` returns nothing yet. Its last line: `return text.split()`."
assert isinstance(_c, list), "`clean` should return a list of words, not one string: `return text.split()`."
assert all(isinstance(_w, str) for _w in _c), "`clean` should return a list of words: `return text.split()`."
assert _c != ["Okay", "thank", "YOU"], "The words should be in lower case. First line: `text = text.lower()`."
assert _c == ["okay", "thank", "you"], f"`clean(\"Okay, thank YOU!\")` should be [\"okay\", \"thank\", \"you\"], not {_c}. First line: `text = text.lower()`. Last line: `return text.split()`. Keep the middle line."
assert clean("  The   end. ") == ["the", "end"], "`clean` should work for any text: `clean(\"  The   end. \")` should be [\"the\", \"end\"]. `text.split()` without an argument copes with several spaces."
```

- hint: The first line makes the text lower case, and the last line cuts it into words.
- hint: `text = text.lower()` and `return text.split()`

> success: The first transcript drops from 40% to 0%, as it should. Four of the six scores changed, and not one transcript did. Two WERs can only be compared if both were computed with the same cleaning.

## step: test-set

Look at the last transcript: 400%. The reference has one word, "okay", and the recognizer added four that nobody said. The WER is not a share of anything. Insertions have no limit, so it can go above 100%.

A recognizer is judged on a whole test set, and there are two ways to sum up. The average of the six WERs gives that one short sentence as much weight as each of the long ones. The standard way counts words: all the mistakes of the test set, divided by all the words of its references.

Compute `errors`, the mistakes of all six pairs added up, and `words`, the number of reference words added up. Use `clean` on every text. The starter divides them and prints the average of the six WERs next to the result.

```python starter
errors = ...
words = ...
total_wer = errors / words

average = sum(wer(clean(r), clean(h)) for r, h in pairs) / len(pairs)
print(errors, "mistakes in", words, "words")
print(f"WER of the test set:  {total_wer:.1%}")
print(f"average of the WERs:  {average:.1%}")
```

```python solution
errors = sum(edit_distance(clean(r), clean(h)) for r, h in pairs)
words = sum(len(clean(r)) for r, h in pairs)
total_wer = errors / words

average = sum(wer(clean(r), clean(h)) for r, h in pairs) / len(pairs)
print(errors, "mistakes in", words, "words")
print(f"WER of the test set:  {total_wer:.1%}")
print(f"average of the WERs:  {average:.1%}")
```

```python check
_need("errors", "words", "total_wer")

def _clean(text):
    return "".join(ch for ch in text.lower() if ch not in string.punctuation).split()

def _ed(a, b):
    row = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        new = [i]
        for j in range(1, len(b) + 1):
            new.append(min(row[j - 1] + (a[i - 1] != b[j - 1]), row[j] + 1, new[j - 1] + 1))
        row = new
    return row[-1]

_errors = sum(_ed(_clean(_r), _clean(_h)) for _r, _h in pairs)
_words = sum(len(_clean(_r)) for _r, _h in pairs)
assert isinstance(errors, (int, np.integer)) and not isinstance(errors, bool), "`errors` should be a whole number of mistakes: `sum(edit_distance(clean(r), clean(h)) for r, h in pairs)`."
assert int(errors) != sum(_ed(_r.split(), _h.split()) for _r, _h in pairs), "Clean the texts before counting: `edit_distance(clean(r), clean(h))`, not `.split()`."
assert int(errors) == _errors, f"`errors` should be {_errors}, the mistakes of all six pairs added up: `sum(edit_distance(clean(r), clean(h)) for r, h in pairs)`."
assert isinstance(words, (int, np.integer)) and not isinstance(words, bool), "`words` should be a whole number of words: `sum(len(clean(r)) for r, h in pairs)`."
assert int(words) != sum(len(_clean(_h)) for _r, _h in pairs), "Count the words of the references, not of the hypotheses: `sum(len(clean(r)) for r, h in pairs)`."
assert int(words) == _words, f"`words` should be {_words}, the number of words in the six references: `sum(len(clean(r)) for r, h in pairs)`."
assert abs(float(total_wer) - _errors / _words) < 1e-9, "`total_wer` should be all the mistakes divided by all the reference words. Keep the line `total_wer = errors / words`."
```

- hint: Both are sums over `for r, h in pairs`. For `errors`, each pair gives `edit_distance(clean(r), clean(h))`.
- hint: `errors = sum(edit_distance(clean(r), clean(h)) for r, h in pairs)` and `words = sum(len(clean(r)) for r, h in pairs)`

> success: 9 mistakes in 29 words: a WER of 31.0% for the test set. The average of the six WERs is 82.9%, because the one-word sentence with its 400% counts as much as each of the others. A WER in a paper or on a leaderboard is the first of the two.

## step: cer

The WER treats every wrong word alike. "launch" for "lunch" is one letter off and counts as much as a word that has nothing to do with the reference. And "seashells" for "sea shells" counts as two mistakes, though only a space is missing.

The **character error rate**, CER, is the same computation on characters: the edit distance between the characters of the two texts, divided by the number of characters in the reference. Spaces count as characters.

In `cer`, the first line is written: `" ".join(clean(reference))` is the cleaned reference as one string, and `list(...)` of a string is the list of its characters. Write the line for `hyp` and the `return`.

```python starter
def cer(reference, hypothesis):
    ref = list(" ".join(clean(reference)))
    hyp = ...
    return ...

for reference, hypothesis in pairs:
    print(f"WER {wer(clean(reference), clean(hypothesis)):6.1%}  CER {cer(reference, hypothesis):6.1%}  {hypothesis}")
```

```python solution
def cer(reference, hypothesis):
    ref = list(" ".join(clean(reference)))
    hyp = list(" ".join(clean(hypothesis)))
    return edit_distance(ref, hyp) / len(ref)

for reference, hypothesis in pairs:
    print(f"WER {wer(clean(reference), clean(hypothesis)):6.1%}  CER {cer(reference, hypothesis):6.1%}  {hypothesis}")
```

```python check
_need("cer")
assert callable(cer), "`cer` should be a function: `def cer(reference, hypothesis):`."
_v = cer("Sea shells.", "seashells")
assert _v is not None and _v is not Ellipsis, "`cer` returns nothing yet: `return edit_distance(ref, hyp) / len(ref)`."
assert isinstance(_v, (int, float, np.integer, np.floating)) and not isinstance(_v, bool), "`cer` should return one number: `edit_distance(ref, hyp) / len(ref)`."
assert abs(_v - 1) > 1e-9, "That is the number of wrong characters. Divide it by the number of characters in the reference: `edit_distance(ref, hyp) / len(ref)`."
assert abs(_v - 1 / 9) > 1e-9, "Divide by the length of the reference, not of the hypothesis: `edit_distance(ref, hyp) / len(ref)`."
assert abs(_v - 1 / 10) < 1e-9, "\"sea shells\" has 10 characters and one of them, the space, is missing from \"seashells\", so the CER should be 0.1. Lines: `hyp = list(\" \".join(clean(hypothesis)))` and `return edit_distance(ref, hyp) / len(ref)`."
assert cer("Lunch!", "lunch") == 0 and cer("the lunch", "The lunch!") == 0, "`cer` should clean both texts: `cer(\"the lunch\", \"The lunch!\")` should be 0. Build `hyp` like `ref`: `list(\" \".join(clean(hypothesis)))`."
assert abs(cer("abc", "abd") - 1 / 3) < 1e-9, "`cer(\"abc\", \"abd\")` should be 1 / 3: one of three characters is wrong."
```

- hint: `hyp` is built like `ref`, from `hypothesis`.
- hint: `hyp = list(" ".join(clean(hypothesis)))` and `return edit_distance(ref, hyp) / len(ref)`

> success: "seashells" costs 50% in words and 5% in characters, and "launch" 16.7% against 3.2%. The four invented words cost 400% in words and far more in characters, because the reference is only four letters long. The CER is gentle with small slips of spelling and as hard as the WER on words that were never said.

## recap

You built the measure that speech recognizers are judged by:

```python
def wer(ref, hyp):
    return edit_distance(ref, hyp) / len(ref)
```

- The **edit distance** is the smallest number of substitutions, deletions and insertions that turn one list into the other. A table finds it: each entry is the smallest of `d[i - 1, j - 1] + cost`, `d[i - 1, j] + 1` and `d[i, j - 1] + 1`.
- The **word error rate** divides it by the number of words in the reference. For a test set, all the mistakes are divided by all the reference words.
- Both texts are **normalized** first. Real normalizers go further than yours: they also bring "7" and "seven", or "okay" and "OK", to one form.
- The **character error rate** does the same on characters. It is the usual measure for languages that are written without spaces between the words, such as Chinese and Japanese.

When you read a WER, keep three things in mind. It depends on the cleaning, so numbers from two sources are only comparable if they were cleaned in the same way. It depends even more on the recordings: on clean, read English, good recognizers today make fewer than 5 mistakes in 100 words, and the same recognizers make several times as many on noisy recordings, strong accents or people talking over each other. And it counts every word alike: a missing "not" turns the meaning around and costs as much as a missing "the".

It can also go above 100%, and that is not only a curiosity. Recognizers that write their text freely, token by token, sometimes produce words nobody said, most often over silence or noise.

Next: the other direction. The last lesson of the track goes from text to sound and builds a vowel.
