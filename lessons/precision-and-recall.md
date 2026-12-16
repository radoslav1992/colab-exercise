---
title: Precision and recall
summary: Count a filter's false alarms and misses, turn them into precision, recall and F1, and move the threshold.
minutes: 8
level: Intermediate
concepts: confusion matrix, precision, recall, threshold, F1
---

Accuracy counts every mistake the same. But a spam filter can be wrong in two ways, and they do not cost the same: a real email that lands in the spam folder is a **false alarm**, and a spam email that reaches the inbox is a **miss**.

Two numbers keep them apart. **Precision** asks: of the emails the filter called spam, how many were spam? **Recall** asks: of the emails that were spam, how many did the filter find? The class you are looking for is called the **positive** class. Here it is spam, written as 1.

In this lesson you count the four kinds of outcome, compute precision and recall from them, see what happens to both when the filter becomes stricter or more relaxed, and join them into one number, F1.

```python setup
# 20 emails from a test set. labels: 1 means spam, 0 means not spam.
labels = [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0]

# scores: how sure the filter is that each email is spam, from 0 to 1.
scores = [0.95, 0.08, 0.62, 0.78, 0.22, 0.55, 0.41, 0.02, 0.91, 0.33,
          0.52, 0.35, 0.15, 0.72, 0.45, 0.05, 0.85, 0.38, 0.64, 0.12]

# The filter calls an email spam when its score is 0.5 or more.
preds = [1 if s >= 0.5 else 0 for s in scores]
```

## step: four-counts

Every email falls into one of four groups:

- **true positive** (TP): it is spam, and the filter said spam.
- **false positive** (FP): it is not spam, but the filter said spam. A false alarm.
- **false negative** (FN): it is spam, but the filter said not spam. A miss.
- **true negative** (TN): it is not spam, and the filter said so.

"True" and "false" say whether the filter was right. "Positive" and "negative" say what the filter answered. The four counts together are called the **confusion matrix**.

Finish `confusion(preds, labels)`. The line for `tp` is written. In each pair, `p` is the prediction and `y` is the label.

```python starter
def confusion(preds, labels):
    pairs = list(zip(preds, labels))
    tp = sum(p == 1 and y == 1 for p, y in pairs)
    fp = ...
    fn = ...
    tn = ...
    return tp, fp, fn, tn

tp, fp, fn, tn = confusion(preds, labels)
print("tp", tp, "fp", fp, "fn", fn, "tn", tn)
```

```python solution
def confusion(preds, labels):
    pairs = list(zip(preds, labels))
    tp = sum(p == 1 and y == 1 for p, y in pairs)
    fp = sum(p == 1 and y == 0 for p, y in pairs)
    fn = sum(p == 0 and y == 1 for p, y in pairs)
    tn = sum(p == 0 and y == 0 for p, y in pairs)
    return tp, fp, fn, tn

tp, fp, fn, tn = confusion(preds, labels)
print("tp", tp, "fp", fp, "fn", fn, "tn", tn)
```

```python check
_need("confusion")
assert callable(confusion), "`confusion` should be a function: `def confusion(preds, labels):`."
_c = confusion(preds, labels)
assert isinstance(_c, (tuple, list)) and len(_c) == 4, "`confusion` should return the four counts: `return tp, fp, fn, tn`."
assert all(isinstance(n, int) for n in _c), "Each of the four counts should be a whole number. Fill in `fp`, `fn` and `tn` the way `tp` is written."
assert sum(_c) == len(labels), "The four counts should add up to 20, because every email is in exactly one group. Use each combination of `p` and `y` once."
assert _c[0] == 7, "`tp` should be 7: `sum(p == 1 and y == 1 for p, y in pairs)`."
assert _c[1] == 2, "`fp` should be 2: emails that the filter called spam (`p == 1`) and that are not spam (`y == 0`)."
assert _c[2] == 1, "`fn` should be 1: emails that the filter let through (`p == 0`) and that are spam (`y == 1`)."
assert _c[3] == 10, "`tn` should be 10: emails where both `p` and `y` are 0."
assert tuple(confusion([1, 1, 0, 0, 1], [1, 0, 1, 0, 0])) == (1, 2, 1, 1), "`confusion` should work for any two lists, not only for the emails. Count from `pairs`."
```

- hint: A false positive is a pair where the prediction `p` is 1 and the label `y` is 0.
- hint: `fp = sum(p == 1 and y == 0 for p, y in pairs)`, then `p == 0 and y == 1` for `fn`, and `p == 0 and y == 0` for `tn`.

> success: 7 spam emails caught, 2 false alarms, 1 miss, 10 real emails left alone. The accuracy is (7 + 10) / 20 = 0.85, but now you can see what the three mistakes are.

## step: precision

**Precision**: when the filter says spam, how often is it right? Take the emails it flagged, TP + FP of them, and ask what share really is spam.

$$\text{precision} = \frac{TP}{TP + FP}$$

```python starter
def precision(preds, labels):
    tp, fp, fn, tn = confusion(preds, labels)
    return ...

print(precision(preds, labels))
```

```python solution
def precision(preds, labels):
    tp, fp, fn, tn = confusion(preds, labels)
    return tp / (tp + fp)

print(precision(preds, labels))
```

```python check
_need("precision")
assert callable(precision), "`precision` should be a function: `def precision(preds, labels):`."
_p = precision(preds, labels)
assert isinstance(_p, float), "`precision` should return a share between 0 and 1: `return tp / (tp + fp)`."
assert abs(_p - 7 / 8) > 1e-9, "That is the recall. Precision divides by everything the filter flagged: `tp / (tp + fp)`."
assert abs(_p - 7 / 9) < 1e-9, "`precision(preds, labels)` should be 7 / 9, about 0.78: `return tp / (tp + fp)`. Mind the brackets."
assert abs(precision([1, 1, 0, 0, 1], [1, 0, 1, 0, 0]) - 1 / 3) < 1e-9, "`precision` should work for any two lists: there, 1 of the 3 flagged cases is positive."
```

- hint: The filter flagged `tp + fp` emails, and `tp` of them are spam.
- hint: `return tp / (tp + fp)`

> success: About 0.78: of the 9 emails the filter called spam, 7 were. Low precision means many false alarms.

## step: recall

**Recall**: of all the spam there was, how much did the filter find? Take the emails that really are spam, TP + FN of them, and ask what share was caught.

$$\text{recall} = \frac{TP}{TP + FN}$$

```python starter
def recall(preds, labels):
    tp, fp, fn, tn = confusion(preds, labels)
    return ...

print(recall(preds, labels))
```

```python solution
def recall(preds, labels):
    tp, fp, fn, tn = confusion(preds, labels)
    return tp / (tp + fn)

print(recall(preds, labels))
```

```python check
_need("recall")
assert callable(recall), "`recall` should be a function: `def recall(preds, labels):`."
_r = recall(preds, labels)
assert isinstance(_r, float), "`recall` should return a share between 0 and 1: `return tp / (tp + fn)`."
assert abs(_r - 7 / 9) > 1e-9, "That is the precision again. Recall divides by all the real spam: `tp / (tp + fn)`."
assert abs(_r - 7 / 8) < 1e-9, "`recall(preds, labels)` should be 7 / 8, which is 0.875: `return tp / (tp + fn)`. Mind the brackets."
assert abs(recall([1, 1, 0, 0, 1], [1, 0, 1, 0, 0]) - 1 / 2) < 1e-9, "`recall` should work for any two lists: there, 1 of the 2 positive cases was found."
```

- hint: There are `tp + fn` spam emails, and the filter found `tp` of them.
- hint: `return tp / (tp + fn)`

> success: 0.875: the filter found 7 of the 8 spam emails. Low recall means many misses.

## step: threshold

The filter does not answer "spam" or "not spam". It gives a score, and a **threshold** turns the score into a verdict. So far the threshold was 0.5, but that is a choice.

Write `predict(scores, threshold)`: a list with 1 for every score that is at or above the threshold, and 0 for the others. The loop under it prints precision and recall for three thresholds.

```python starter
def predict(scores, threshold):
    return ...

for t in [0.3, 0.5, 0.7]:
    p = predict(scores, t)
    print(t, "precision", round(precision(p, labels), 2), "recall", round(recall(p, labels), 2))
```

```python solution
def predict(scores, threshold):
    return [1 if s >= threshold else 0 for s in scores]

for t in [0.3, 0.5, 0.7]:
    p = predict(scores, t)
    print(t, "precision", round(precision(p, labels), 2), "recall", round(recall(p, labels), 2))
```

```python check
_need("predict")
assert callable(predict), "`predict` should be a function: `def predict(scores, threshold):`."
_p = predict(scores, 0.5)
assert isinstance(_p, (list, tuple)) and len(_p) == len(scores), "`predict` should return a list with one verdict for each score: `[1 if s >= threshold else 0 for s in scores]`."
assert all(v in (0, 1) for v in _p), "Every verdict should be 1 or 0: `1 if s >= threshold else 0`."
assert [int(v) for v in _p] == preds, "With the threshold 0.5, `predict(scores, 0.5)` should give the same list as `preds`: 1 where the score is 0.5 or more."
assert [int(v) for v in predict([0.2, 0.6, 0.9], 0.8)] == [0, 0, 1], "`predict` should use its argument `threshold`: with 0.8, the scores 0.2, 0.6 and 0.9 give 0, 0 and 1."
assert [int(v) for v in predict([0.2, 0.6, 0.9], 0.1)] == [1, 1, 1], "`predict` should use its argument `scores`: with the threshold 0.1, the scores 0.2, 0.6 and 0.9 all give 1."
```

- hint: The setup built `preds` this way for the threshold 0.5. Do the same with `threshold` in place of 0.5.
- hint: `return [1 if s >= threshold else 0 for s in scores]`

> success: At 0.3 the filter finds every spam email (recall 1.0), but only 0.57 of what it flags is spam. At 0.7 everything it flags is spam (precision 1.0), but it finds only 0.62 of it. Moving the threshold buys one number with the other.

## step: f1

Two numbers are awkward to compare. Is precision 0.78 with recall 0.88 better than precision 1.0 with recall 0.62? **F1** joins them into one:

$$F_1 = \frac{2 \cdot P \cdot R}{P + R}$$

It is an average that stays close to the smaller of the two. Precision 1.0 with recall 0.1 has an ordinary average of 0.55, but an F1 of 0.18. A filter cannot get a high F1 by being good at one of the two only.

Write `f1(preds, labels)`. The loop under it prints the F1 for the three thresholds.

```python starter
def f1(preds, labels):
    p = precision(preds, labels)
    r = recall(preds, labels)
    return ...

for t in [0.3, 0.5, 0.7]:
    print(t, "F1", round(f1(predict(scores, t), labels), 2))
```

```python solution
def f1(preds, labels):
    p = precision(preds, labels)
    r = recall(preds, labels)
    return 2 * p * r / (p + r)

for t in [0.3, 0.5, 0.7]:
    print(t, "F1", round(f1(predict(scores, t), labels), 2))
```

```python check
_need("f1")
assert callable(f1), "`f1` should be a function: `def f1(preds, labels):`."
_f = f1(preds, labels)
assert isinstance(_f, float), "`f1` should return a number between 0 and 1: `return 2 * p * r / (p + r)`."
assert abs(_f - (7 / 9 + 7 / 8) / 2) > 1e-9, "That is the ordinary average of precision and recall. F1 is `2 * p * r / (p + r)`."
assert abs(_f - 14 / 17) < 1e-9, "`f1(preds, labels)` should be about 0.82: `return 2 * p * r / (p + r)`."
assert abs(f1([1, 1, 0, 0, 1], [1, 0, 1, 0, 0]) - 0.4) < 1e-9, "`f1` should work for any two lists: with precision 1/3 and recall 1/2, F1 is 0.4."
```

- hint: Two times precision times recall, divided by their sum.
- hint: `return 2 * p * r / (p + r)`

> success: 0.73, 0.82 and 0.77. With one number for each threshold you can choose: of these three, 0.5 is the best. The strict filter at 0.7 comes second, and the relaxed one at 0.3 pays for its six false alarms.

## recap

You took a filter's mistakes apart:

- The **confusion matrix**: true positives, false positives (false alarms), false negatives (misses) and true negatives.
- **Precision**, TP / (TP + FP): how much of what was flagged is right.
- **Recall**, TP / (TP + FN): how much of what was there got found.
- The **threshold** trades one for the other, and **F1** is one number that needs both to be high.

F1 treats a false alarm and a miss as equally bad. Often they are not. A medical screening test should miss almost no one who is ill, so it is run at a low threshold: high recall, and the false alarms are sorted out by a second test. A spam filter should almost never hide a real email, so it wants high precision. Choose the threshold for the mistake that costs more, not for F1.

Two things differ in real work. The threshold is chosen on a separate set of cases, not on the test set, because a threshold tuned to the test set makes the test result look better than it is. And when a threshold is so high that nothing is flagged, TP + FP is 0 and precision cannot be computed: most libraries report 0 and warn you.

Next: grading a language model, where there is no single right answer to count, with perplexity.
