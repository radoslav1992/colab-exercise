---
title: Accuracy and its baseline
summary: Measure a spam filter with accuracy, then find out why 95% right can be worth nothing at all.
minutes: 7
level: Beginner
concepts: accuracy, baseline, class imbalance
---

A **classifier** is a model that puts each case into one of a few classes: an email is spam or it is not, a payment is fraud or it is not. To find out whether a classifier is any good, you keep some cases aside that it never learned from (the **test set**), let it predict them, and compare its answers with the truth.

The first number everyone computes is **accuracy**: the share of answers that are right. It is easy to compute and easy to misread. A number such as 0.85 means little until you know what a rule that has learned nothing would score.

In this lesson you compute the accuracy of a spam filter, build that know-nothing rule, and then meet a fraud detector whose 95% is worth nothing.

```python setup
from collections import Counter

# 20 emails from a test set: what each one really is, and what the spam filter said.
labels = [
    "ok", "spam", "ok", "ok", "spam",
    "ok", "spam", "ok", "ok", "spam",
    "ok", "ok", "spam", "ok", "spam",
    "ok", "ok", "spam", "ok", "spam",
]
preds = [
    "ok", "spam", "ok", "spam", "spam",
    "ok", "spam", "ok", "ok", "ok",
    "ok", "ok", "spam", "ok", "spam",
    "ok", "ok", "ok", "ok", "spam",
]

# 100 card payments from another test set. Five of them are fraud.
fraud_labels = ["ok"] * 100
for i in [7, 23, 41, 68, 90]:
    fraud_labels[i] = "fraud"

# A fraud detector looked at the same payments and flagged two of them.
fraud_preds = ["ok"] * 100
for i in [23, 55]:
    fraud_preds[i] = "fraud"
```

## step: count-correct

`labels` holds what each of the 20 emails really is, and `preds` holds what the filter said about it. Count the emails where the two agree.

`zip(preds, labels)` walks through both lists at once and gives pairs: the first prediction with the first label, the second with the second, and so on. Fill in the test after `if`.

```python starter
correct = 0
for pred, label in zip(preds, labels):
    if ...:
        correct += 1
print(correct, "of", len(labels))
```

```python solution
correct = 0
for pred, label in zip(preds, labels):
    if pred == label:
        correct += 1
print(correct, "of", len(labels))
```

```python check
_need("correct")
assert isinstance(correct, int), "`correct` should be a whole number: the count of emails the filter got right."
assert correct != len(labels), "Every email was counted. The test after `if` should be true only when the two agree: `if pred == label:`."
assert correct == sum(p == y for p, y in zip(preds, labels)), "`correct` should be the number of positions where `preds` and `labels` agree, which is 17. Count an email when `pred == label`."
```

- hint: The filter is right when its prediction is the same as the label.
- hint: `if pred == label:`

> success: 17 of 20. The three mistakes are one real email called spam and two spam emails let through.

## step: accuracy

**Accuracy** is that count as a share: the number of right answers divided by the number of answers. It goes from 0 (all wrong) to 1 (all right).

Write it as a function, so that you can use it on any two lists. The first line counts the right answers in one go: in a sum, `True` counts as 1 and `False` as 0.

```python starter
def accuracy(preds, labels):
    correct = sum(p == y for p, y in zip(preds, labels))
    return ...

print(accuracy(preds, labels))
```

```python solution
def accuracy(preds, labels):
    correct = sum(p == y for p, y in zip(preds, labels))
    return correct / len(labels)

print(accuracy(preds, labels))
```

```python check
_need("accuracy")
assert callable(accuracy), "`accuracy` should be a function: `def accuracy(preds, labels):`."
_a = accuracy(preds, labels)
assert isinstance(_a, float), "`accuracy` should return a share between 0 and 1. Divide the count: `return correct / len(labels)`."
assert abs(_a - 0.85) < 1e-9, "`accuracy(preds, labels)` should be 17 divided by 20, which is 0.85: `return correct / len(labels)`."
assert abs(accuracy(["a", "b", "b", "a"], ["a", "b", "a", "b"]) - 0.5) < 1e-9, "`accuracy` should work for any two lists, not only for the emails. Divide by `len(labels)`, the length of the list it is given."
assert abs(accuracy(["x"], ["x"]) - 1.0) < 1e-9, "When every answer is right, `accuracy` should be 1.0."
```

- hint: Divide the number of right answers by the number of answers.
- hint: `return correct / len(labels)`

> success: 0.85, or 85%. Is that good? You cannot tell yet: it depends on how hard the task is.

## step: most-common

To judge 0.85 you need something to compare it with. Start by looking at the labels alone: which class is the most common?

`Counter(labels)` counts how often each value appears. Its method `most_common(1)` gives a list with one pair in it, the most frequent value and its count: `Counter("banana").most_common(1)` is `[("a", 3)]`. Add `[0][0]` to take the value out of the pair in the list.

```python starter
counts = Counter(labels)
print(counts)
majority = ...
print(majority)
```

```python solution
counts = Counter(labels)
print(counts)
majority = counts.most_common(1)[0][0]
print(majority)
```

```python check
_need("majority")
assert isinstance(majority, str), "`majority` should be the name of a class, a string. `counts.most_common(1)` is a list holding one pair, `(\"ok\", 12)`: take the name out with `[0][0]`."
assert majority == Counter(labels).most_common(1)[0][0], "`majority` should be the most common label, \"ok\": `counts.most_common(1)[0][0]`."
```

- hint: `counts.most_common(1)` is `[("ok", 12)]`. You want the `"ok"`.
- hint: `majority = counts.most_common(1)[0][0]`

> success: 12 of the 20 emails are "ok" and 8 are spam.

## step: baseline

A **baseline** is a rule so simple that it cannot have learned anything. The usual one for a classifier: answer with the most common class, every time, without looking at the case.

Build the baseline's predictions for the 20 emails and compute its accuracy. Multiplying a list repeats it: `["a"] * 3` is `["a", "a", "a"]`.

```python starter
baseline_preds = ...
baseline_acc = ...
print("baseline:", baseline_acc)
print("filter:  ", accuracy(preds, labels))
```

```python solution
baseline_preds = [majority] * len(labels)
baseline_acc = accuracy(baseline_preds, labels)
print("baseline:", baseline_acc)
print("filter:  ", accuracy(preds, labels))
```

```python check
_need("baseline_preds", "baseline_acc")
assert isinstance(baseline_preds, list), "`baseline_preds` should be a list: `[majority] * len(labels)`."
assert len(baseline_preds) == len(labels), "`baseline_preds` should have one prediction for each of the 20 emails: `[majority] * len(labels)`."
assert all(p == "ok" for p in baseline_preds), "Every prediction of the baseline should be the most common class, \"ok\": `[majority] * len(labels)`."
assert isinstance(baseline_acc, float), "`baseline_acc` should be the accuracy of the baseline: `accuracy(baseline_preds, labels)`."
assert abs(baseline_acc - 0.6) < 1e-9, "`baseline_acc` should be 0.6, because 12 of the 20 emails are \"ok\": `accuracy(baseline_preds, labels)`."
```

- hint: The baseline says `majority` once for every email: `[majority] * len(labels)`.
- hint: `baseline_acc = accuracy(baseline_preds, labels)`

> success: Saying "ok" to everything scores 0.6 without reading one email. The filter's 0.85 is well above that, so it has learned something.

## step: imbalanced

Now the second test set: 100 card payments, of which 5 are fraud. A fraud detector's verdicts are in `fraud_preds`, and the truth is in `fraud_labels`.

Compute the detector's accuracy, and the accuracy of the baseline that calls every payment "ok".

```python starter
always_ok = ["ok"] * len(fraud_labels)
detector_acc = ...
always_ok_acc = ...
print("detector:", detector_acc)
print("baseline:", always_ok_acc)
```

```python solution
always_ok = ["ok"] * len(fraud_labels)
detector_acc = accuracy(fraud_preds, fraud_labels)
always_ok_acc = accuracy(always_ok, fraud_labels)
print("detector:", detector_acc)
print("baseline:", always_ok_acc)
```

```python check
_need("detector_acc", "always_ok_acc")
assert isinstance(detector_acc, float), "`detector_acc` should be the detector's accuracy on the payments: `accuracy(fraud_preds, fraud_labels)`."
assert abs(detector_acc - accuracy(fraud_preds, fraud_labels)) < 1e-9, "`detector_acc` should compare the detector's verdicts with the truth: `accuracy(fraud_preds, fraud_labels)`."
assert isinstance(always_ok_acc, float), "`always_ok_acc` should be the baseline's accuracy on the payments: `accuracy(always_ok, fraud_labels)`."
assert abs(always_ok_acc - 0.95) < 1e-9, "`always_ok_acc` should be 0.95, because 95 of the 100 payments are \"ok\": `accuracy(always_ok, fraud_labels)`."
```

- hint: Use your `accuracy` function twice, each time with `fraud_labels` as the truth.
- hint: `detector_acc = accuracy(fraud_preds, fraud_labels)` and `always_ok_acc = accuracy(always_ok, fraud_labels)`

> success: Both score 0.95. The detector's 95% sounds excellent, and it is what you get by never looking at a payment. When 95 of 100 cases belong to one class, 95% is where you start.

## step: caught

So what did the detector do about the five frauds? Count the payments that really are fraud and that the detector flagged as fraud.

`and` joins two tests into one that is true only when both are.

```python starter
frauds = fraud_labels.count("fraud")
caught = 0
for pred, label in zip(fraud_preds, fraud_labels):
    if ...:
        caught += 1
print("caught", caught, "of", frauds)
```

```python solution
frauds = fraud_labels.count("fraud")
caught = 0
for pred, label in zip(fraud_preds, fraud_labels):
    if pred == "fraud" and label == "fraud":
        caught += 1
print("caught", caught, "of", frauds)
```

```python check
_need("caught")
assert isinstance(caught, int), "`caught` should be a whole number: how many frauds the detector flagged."
assert caught != len(fraud_labels), "Every payment was counted. Count a payment only when it is fraud and was flagged: `if pred == \"fraud\" and label == \"fraud\":`."
assert caught != 5, "That counts every fraud, also the ones the detector missed. The prediction has to be \"fraud\" too: `if pred == \"fraud\" and label == \"fraud\":`."
assert caught != 2, "That counts every payment the detector flagged, also its false alarm. The label has to be \"fraud\" too: `if pred == \"fraud\" and label == \"fraud\":`."
assert caught == 1, "`caught` should be 1: the number of payments where both `pred` and `label` are \"fraud\"."
```

- hint: Two things must be true at once: the label is "fraud", and the prediction is "fraud".
- hint: `if pred == "fraud" and label == "fraud":`

> success: One of five. Four frauds went through, one honest payment was flagged, and the accuracy still said 95%.

## recap

You measured two classifiers with **accuracy**, the share of right answers, and compared each with a **baseline** that always says the most common class.

- The spam filter scored 0.85 against a baseline of 0.6. It learned something.
- The fraud detector scored 0.95 against a baseline of 0.95. It caught one fraud in five, and accuracy did not show it.

Accuracy treats every case the same, so when one class is rare, the rare cases hardly count, and they are often the ones you care about. Two habits protect you: always report the baseline next to the accuracy, and look at the rare class on its own, as you did in the last step.

Real test sets have thousands of cases, not 20 or 100, because with a small set one or two lucky answers move the number a lot. The arithmetic is the same.

Next: two numbers that look at the rare class directly, precision and recall.
