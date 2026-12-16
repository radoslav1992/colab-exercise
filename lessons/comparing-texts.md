---
title: When the answer is text
summary: Score a written answer against a reference with exact match and word overlap, and see what both miss.
minutes: 8
level: Intermediate
concepts: normalization, exact match, token F1, references
---

A spam filter answers with one of two labels, and checking it is a matter of `==`. A chat assistant answers with text, and the same right answer can be written in many ways: "Paris", "paris.", "It is Paris". How do you grade that without reading every answer yourself?

The oldest method is to write down a **reference** answer for each question and to measure how close the model's answer is to it. **Exact match** asks whether the two are the same text once small differences are cleaned away. **Word overlap** gives part of the credit when they share some of their words.

In this lesson you write both, run them on six answers, and compare their verdicts with those of a person. Neither needs a model to run, which makes them cheap and fast, and both go wrong in ways worth knowing.

```python setup
import string
from collections import Counter

# Six questions: the reference answer, the answer a model gave,
# and whether a person who read that answer called it correct.
qa = [
    {"question": "What is the capital of France?",
     "reference": "Paris", "answer": "paris.", "correct": True},
    {"question": "Who wrote the play Hamlet?",
     "reference": "William Shakespeare", "answer": "It was written by William Shakespeare.", "correct": True},
    {"question": "At what temperature does water boil at sea level?",
     "reference": "100 degrees Celsius", "answer": "100  degrees celsius", "correct": True},
    {"question": "How many days are there in a week?",
     "reference": "seven", "answer": "7", "correct": True},
    {"question": "Which planet is the largest in the solar system?",
     "reference": "Jupiter", "answer": "Saturn", "correct": False},
    {"question": "What is the capital of Australia?",
     "reference": "The capital of Australia is Canberra", "answer": "The capital of Australia is Sydney.", "correct": False},
]
```

## step: normalize

`"paris."` and `"Paris"` are the same answer, but `==` says they differ. Before two texts are compared, both are **normalized**: brought to one form, in lower case, without punctuation, with single spaces.

Three tools do it:

- `text.lower()` gives the text in lower case.
- The middle line of the function, which is written for you, keeps every character that is not in `string.punctuation`, a string of all the punctuation marks.
- `text.split()` cuts a text at every run of spaces, and `" ".join(pieces)` glues the pieces together with one space between them.

Fill in the first and the last line.

```python starter
def normalize(text):
    text = ...
    text = "".join(ch for ch in text if ch not in string.punctuation)
    return ...

print(normalize("  The  CAT sat, finally. "))
```

```python solution
def normalize(text):
    text = text.lower()
    text = "".join(ch for ch in text if ch not in string.punctuation)
    return " ".join(text.split())

print(normalize("  The  CAT sat, finally. "))
```

```python check
_need("normalize")
assert callable(normalize), "`normalize` should be a function: `def normalize(text):`."
_n = normalize("  The  CAT sat, finally. ")
assert isinstance(_n, str), "`normalize` should return a string: `return \" \".join(text.split())`."
assert _n == _n.lower(), "The result should be in lower case. First line: `text = text.lower()`."
assert "  " not in _n and _n == _n.strip(), "The result should have single spaces and none at the ends. Last line: `return \" \".join(text.split())`."
assert _n == "the cat sat finally", "`normalize(\"  The  CAT sat, finally. \")` should be \"the cat sat finally\". Keep the middle line as it is."
assert normalize("paris.") == normalize("Paris") == "paris", "`normalize` should work for any text: \"paris.\" and \"Paris\" should both become \"paris\"."
```

- hint: The first line: `text = text.lower()`.
- hint: The last line: `return " ".join(text.split())`

> success: "the cat sat finally": no capitals, no comma, no full stop, no double spaces.

## step: exact-match

**Exact match** is the strictest grade: the answer passes when it is the same as the reference after both have been normalized, and fails otherwise.

Write `exact_match(answer, reference)`. It returns `True` or `False`. The loop prints the verdict for each of the six answers.

```python starter
def exact_match(answer, reference):
    return ...

for pair in qa:
    print(exact_match(pair["answer"], pair["reference"]), "|", pair["answer"])
```

```python solution
def exact_match(answer, reference):
    return normalize(answer) == normalize(reference)

for pair in qa:
    print(exact_match(pair["answer"], pair["reference"]), "|", pair["answer"])
```

```python check
_need("exact_match")
assert callable(exact_match), "`exact_match` should be a function: `def exact_match(answer, reference):`."
_e = exact_match("paris.", "Paris")
assert isinstance(_e, bool), "`exact_match` should return `True` or `False`: `return normalize(answer) == normalize(reference)`."
assert _e is True, "`exact_match(\"paris.\", \"Paris\")` should be `True`. Normalize both sides before comparing them."
assert exact_match("Saturn", "Jupiter") is False, "`exact_match(\"Saturn\", \"Jupiter\")` should be `False`: compare `normalize(answer)` with `normalize(reference)`."
assert exact_match("It was written by William Shakespeare.", "William Shakespeare") is False, "Exact match means the whole answer equals the reference, not that it contains it. Use `==`."
assert exact_match("A  b!", "a b") is True, "`exact_match` should work for any two texts. Normalize both: `normalize(answer) == normalize(reference)`."
```

- hint: Normalize the answer, normalize the reference, and compare the two with `==`.
- hint: `return normalize(answer) == normalize(reference)`

> success: Two of six pass. "It was written by William Shakespeare." is right and fails, because it has four more words than the reference.

## step: token-f1

To be less strict, count the words the two texts share, and turn the count into a score with precision and recall, the two numbers you computed for the spam filter:

- **precision**: the shared words as a share of the words in the *answer*. It is low when the answer says much that the reference does not.
- **recall**: the shared words as a share of the words in the *reference*. It is low when the answer leaves out part of the reference.

Their F1 is the score, often called **token F1**. In the function, `a` and `r` are the words of the two texts. `Counter` counts the words of a list, and `&` between two counters keeps each word as often as it appears in both, so `shared` is the number of words the texts have in common.

Fill in the two lines.

```python starter
def token_f1(answer, reference):
    a = normalize(answer).split()
    r = normalize(reference).split()
    shared = sum((Counter(a) & Counter(r)).values())
    if shared == 0:
        return 0.0
    precision = ...
    recall = ...
    return 2 * precision * recall / (precision + recall)

print(token_f1("It was written by William Shakespeare.", "William Shakespeare"))
```

```python solution
def token_f1(answer, reference):
    a = normalize(answer).split()
    r = normalize(reference).split()
    shared = sum((Counter(a) & Counter(r)).values())
    if shared == 0:
        return 0.0
    precision = shared / len(a)
    recall = shared / len(r)
    return 2 * precision * recall / (precision + recall)

print(token_f1("It was written by William Shakespeare.", "William Shakespeare"))
```

```python check
_need("token_f1")
assert callable(token_f1), "`token_f1` should be a function: `def token_f1(answer, reference):`."
_f = token_f1("It was written by William Shakespeare.", "William Shakespeare")
assert isinstance(_f, float), "`token_f1` should return a number between 0 and 1. Fill in `precision` and `recall` with divisions."
assert abs(_f - 0.5) < 1e-9, "That answer shares 2 words with its reference, so precision is 2 / 6, recall is 2 / 2 and F1 is 0.5. Use `shared / len(a)` and `shared / len(r)`."
assert abs(token_f1("paris.", "Paris") - 1.0) < 1e-9, "`token_f1(\"paris.\", \"Paris\")` should be 1.0: after normalizing, the texts are the same."
assert token_f1("Saturn", "Jupiter") == 0, "`token_f1(\"Saturn\", \"Jupiter\")` should be 0. Keep the lines that return 0.0 when nothing is shared."
assert abs(token_f1("a b c d", "a b") - 2 / 3) < 1e-9, "`token_f1` should work for any two texts: for \"a b c d\" against \"a b\", precision is 0.5, recall is 1 and F1 is 2/3."
```

- hint: Precision divides `shared` by the number of words in the answer, `len(a)`.
- hint: `precision = shared / len(a)` and `recall = shared / len(r)`

> success: 0.5. Every word of the reference is in the answer (recall 1.0), but only 2 of the answer's 6 words are in the reference (precision 0.33). A long answer that includes the right words gets part of the credit.

## step: scores

Now grade the whole set. The score of a metric on a test set is its average over all the pairs.

Compute `em_score`, the share of pairs that pass exact match, and `f1_score`, the average token F1. Each pair is a dictionary: the texts are `pair["answer"]` and `pair["reference"]`. The last line prints the share that a person called correct.

```python starter
em_score = ...
f1_score = ...
print("exact match:", round(em_score, 2))
print("token F1:   ", round(f1_score, 2))
print("a person:   ", round(sum(pair["correct"] for pair in qa) / len(qa), 2))
```

```python solution
em_score = sum(exact_match(pair["answer"], pair["reference"]) for pair in qa) / len(qa)
f1_score = sum(token_f1(pair["answer"], pair["reference"]) for pair in qa) / len(qa)
print("exact match:", round(em_score, 2))
print("token F1:   ", round(f1_score, 2))
print("a person:   ", round(sum(pair["correct"] for pair in qa) / len(qa), 2))
```

```python check
_need("em_score", "f1_score")
assert isinstance(em_score, float), "`em_score` should be a share between 0 and 1: `sum(exact_match(pair[\"answer\"], pair[\"reference\"]) for pair in qa) / len(qa)`."
assert abs(em_score - 2 / 6) < 1e-9, "`em_score` should be 2 / 6: two of the six answers pass exact match. Add up `exact_match(pair[\"answer\"], pair[\"reference\"])` over `qa` and divide by `len(qa)`."
assert isinstance(f1_score, float), "`f1_score` should be a number between 0 and 1: `sum(token_f1(pair[\"answer\"], pair[\"reference\"]) for pair in qa) / len(qa)`."
assert abs(f1_score - (1 + 0.5 + 1 + 0 + 0 + 5 / 6) / 6) < 1e-9, "`f1_score` should be about 0.56: add up `token_f1(pair[\"answer\"], pair[\"reference\"])` over `qa` and divide by `len(qa)`."
```

- hint: In a sum, `True` counts as 1, so `sum(exact_match(...) for pair in qa)` is the number of passes.
- hint: `f1_score = sum(token_f1(pair["answer"], pair["reference"]) for pair in qa) / len(qa)`, and the same with `exact_match` for `em_score`.

> success: Three graders, three numbers: exact match says 0.33, token F1 says 0.56, and a person says 0.67. The averages do not tell you which answers the metrics got wrong.

## step: disagreements

Find the answers where token F1 and the person disagree. Turn the F1 into a verdict first: the answer passes when its F1 is 0.5 or more. That line is written. Then keep the pairs for which this verdict is not the same as `pair["correct"]`.

```python starter
disagree = []
for pair in qa:
    verdict = token_f1(pair["answer"], pair["reference"]) >= 0.5
    if ...:
        disagree.append(pair)

for pair in disagree:
    print(pair["answer"], "| reference:", pair["reference"], "| correct:", pair["correct"])
```

```python solution
disagree = []
for pair in qa:
    verdict = token_f1(pair["answer"], pair["reference"]) >= 0.5
    if verdict != pair["correct"]:
        disagree.append(pair)

for pair in disagree:
    print(pair["answer"], "| reference:", pair["reference"], "| correct:", pair["correct"])
```

```python check
_need("disagree")
assert isinstance(disagree, list), "`disagree` should be a list of pairs from `qa`."
assert len(disagree) != len(qa), "Every pair was kept. Keep a pair only when the metric and the person differ: `if verdict != pair[\"correct\"]:`."
assert all(isinstance(p, dict) and "answer" in p for p in disagree), "`disagree` should hold whole pairs from `qa`: `disagree.append(pair)`."
assert sorted(p["answer"] for p in disagree) != sorted(p["answer"] for p in qa if (token_f1(p["answer"], p["reference"]) >= 0.5) == p["correct"]), "Those are the pairs where the metric and the person agree. Use `!=`: `if verdict != pair[\"correct\"]:`."
assert sorted(p["answer"] for p in disagree) == ["7", "The capital of Australia is Sydney."], "`disagree` should hold the two pairs where the verdict differs from `pair[\"correct\"]`: `if verdict != pair[\"correct\"]:`."
```

- hint: `verdict` is what the metric says and `pair["correct"]` is what the person says. Keep the pair when they are not equal.
- hint: `if verdict != pair["correct"]:`

> success: Two mistakes, one in each direction. "7" is right and scores 0, because it shares no word with "seven". The Sydney answer is wrong and scores 0.83, because five of its six words match. Word overlap measures wording, not meaning.

## recap

You wrote the two classic ways to grade text against a reference:

- **Exact match**: normalize both texts, then compare. Strict, and right for short answers with one correct form: a name, a number, a label.
- **Token F1**: precision and recall over the shared words. It gives part of the credit to longer answers.

Both are still in use, because they are fast, cost nothing and give the same result every time. Benchmarks of question answering report this pair, usually with several reference answers for each question. The scores used for translation and for summaries, BLEU and ROUGE, are relatives that also count shared sequences of words.

All of them compare words, so all of them make the two mistakes you found: a right answer in other words gets nothing, and a wrong answer in nearly the same words gets nearly everything. That is why you measured the metric against a person. Do that with any automatic grade before you trust it.

Grading by meaning takes more: a person who reads the answers, or a second model that is asked to judge them.

Next: put test cases and graders together into an eval for a language model.
