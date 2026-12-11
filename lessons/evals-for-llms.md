---
title: Evals for language models
summary: Build a small eval: test cases, graders, a pass rate and a failure report, then compare two prompts.
minutes: 10
level: Intermediate
concepts: test cases, graders, pass rate, regressions
---

You change one sentence in a prompt and try three questions in a chat window. The answers look better. Are they? Three tries cannot tell you, and next week you will not remember which three you tried.

An **eval** replaces the tries with a measurement. It has two parts: a list of **test cases**, each with an input and what a good answer looks like, and a **grader** that decides whether an output passes. Run all the cases, count the passes, read the failures. Then change the prompt and run the same cases again.

In this lesson you build an eval from its parts: a function that grades one output, a runner, a pass rate, a report of the failures, and a comparison of two prompts. One thing is not real: `model` in the setup is a stand-in written for this lesson, a short Python function that answers from a table, so that everything runs in your browser. A real eval calls a real language model at that one line, and nothing else in your code changes.

```python setup
import string

def normalize(text):
    """Lower case, no punctuation, single spaces: the function from the previous lesson."""
    text = "".join(ch for ch in text.lower() if ch not in string.punctuation)
    return " ".join(text.split())

# The stand-in for a language model. For each word it knows: a short answer and a full sentence.
KNOWN = {
    "france": ("Paris", "The capital of France is Paris."),
    "planet": ("Jupiter", "The largest planet is Jupiter."),
    "boil": ("100", "Water boils at 100 degrees Celsius."),
    "week": ("7", "A week has 7 days."),
    "australia": ("Sydney", "The capital of Australia is Sydney."),
}

def model(prompt):
    """Takes a prompt, returns text. It gives the short answer when the prompt says 'answer only'."""
    text = prompt.lower()
    for key, (short, sentence) in KNOWN.items():
        if key in text:
            return short if "answer only" in text else sentence
    return "I am not sure."

# Two graders. Each takes the model's output and the expected answer, and returns True or False.
def exact(output, expected):
    return normalize(output) == normalize(expected)

def contains(output, expected):
    return normalize(expected) in normalize(output)

def any_of(output, expected):
    """A custom grader: `expected` is a list, and the output passes if it has one of its words."""
    return any(normalize(e) in normalize(output).split() for e in expected)

# The test cases: what goes in, what should come out, and how to grade it.
cases = [
    {"input": "What is the capital of France?", "expected": "Paris", "grade": "exact"},
    {"input": "Which planet is the largest in the solar system?", "expected": "Jupiter", "grade": "exact"},
    {"input": "At what temperature does water boil at sea level?", "expected": "100 degrees Celsius", "grade": "contains"},
    {"input": "How many days are there in a week?", "expected": ["7", "seven"], "grade": any_of},
    {"input": "What is the capital of Australia?", "expected": "Canberra", "grade": "contains"},
    {"input": "Who wrote the play Hamlet?", "expected": "Shakespeare", "grade": "contains"},
]

# Two versions of the instructions that are put in front of every question.
PROMPT_V1 = "Answer the question."
PROMPT_V2 = "Answer the question. Give the answer only, not a full sentence."
```

## step: grade

A **grader** is a function that takes the model's output and the expected answer and returns `True` (pass) or `False` (fail). The setup has two simple ones: `exact` is the exact match of the previous lesson, and `contains` passes when the expected text appears somewhere in the output.

Each case says how it wants to be graded, under the key `"grade"`. The value is the string `"exact"`, the string `"contains"`, or a function of its own, as in the case about the week. A custom function takes the same two arguments and can test anything you can write in Python.

Finish `grade(output, case)`. The first branch is written. In the last line, `how` is a function: call it. The loop runs the model on every case and grades what it says.

```python starter
def grade(output, case):
    how = case["grade"]
    if how == "exact":
        return exact(output, case["expected"])
    if how == "contains":
        return ...
    return ...

for case in cases:
    output = model(case["input"])
    print(grade(output, case), "|", output)
```

```python solution
def grade(output, case):
    how = case["grade"]
    if how == "exact":
        return exact(output, case["expected"])
    if how == "contains":
        return contains(output, case["expected"])
    return how(output, case["expected"])

for case in cases:
    output = model(case["input"])
    print(grade(output, case), "|", output)
```

```python check
_need("grade")
assert callable(grade), "`grade` should be a function: `def grade(output, case):`."
assert grade("Paris", {"input": "q", "expected": "paris", "grade": "exact"}) is True, "For a case graded \"exact\", `grade` should return `exact(output, case[\"expected\"])`. Keep the first branch as it is."
_c = {"input": "q", "expected": "Canberra", "grade": "contains"}
assert grade("It is Canberra.", _c) is True, "For a case graded \"contains\", `grade` should return `contains(output, case[\"expected\"])`."
assert grade("It is Sydney.", _c) is False, "For a case graded \"contains\", `grade` should return `contains(output, case[\"expected\"])`, which is `False` when the expected text is missing."
_f = {"input": "q", "expected": ["x"], "grade": lambda output, expected: output.startswith(expected[0])}
assert grade("xyz", _f) is True, "When `case[\"grade\"]` is a function, call it with the output and the expected answer: `return how(output, case[\"expected\"])`."
assert grade("abc", _f) is False, "When `case[\"grade\"]` is a function, return what it returns: `return how(output, case[\"expected\"])`."
```

- hint: The second branch is like the first, with `contains` in place of `exact`.
- hint: The last line: `return how(output, case["expected"])`

> success: The model answers in full sentences. That fails `exact` and passes `contains`: the grader you choose decides what counts as right. The week case passes because its own grader accepts "7" as well as "seven".

## step: run-eval

Now the run itself. For every case: build the prompt, call the model, grade the output, and keep a record of what happened.

The prompt for a case is the instructions, an empty line, and the case's input: `prompt + "\n\n" + case["input"]`. Finish `run_eval(model, prompt, cases)`, which returns one record for each case.

```python starter
def run_eval(model, prompt, cases):
    results = []
    for case in cases:
        output = ...
        passed = ...
        results.append({"input": case["input"], "expected": case["expected"], "output": output, "passed": passed})
    return results

results_v1 = run_eval(model, PROMPT_V1, cases)
for r in results_v1:
    print("PASS" if r["passed"] else "FAIL", "|", r["output"])
```

```python solution
def run_eval(model, prompt, cases):
    results = []
    for case in cases:
        output = model(prompt + "\n\n" + case["input"])
        passed = grade(output, case)
        results.append({"input": case["input"], "expected": case["expected"], "output": output, "passed": passed})
    return results

results_v1 = run_eval(model, PROMPT_V1, cases)
for r in results_v1:
    print("PASS" if r["passed"] else "FAIL", "|", r["output"])
```

```python check
_need("run_eval", "results_v1")
assert callable(run_eval), "`run_eval` should be a function: `def run_eval(model, prompt, cases):`."
_seen = []
def _fake(prompt):
    _seen.append(prompt)
    return "Paris"
_res = run_eval(_fake, "Be brief.", cases[:2])
assert isinstance(_res, list) and len(_res) == 2, "`run_eval` should return a list with one record for each case it is given."
assert all(isinstance(r, dict) and {"input", "expected", "output", "passed"} <= set(r) for r in _res), "Each record should be a dictionary with the keys \"input\", \"expected\", \"output\" and \"passed\". Keep the `results.append` line as it is."
assert len(_seen) == 2, "`run_eval` should call the model it is given once for each case: `output = model(prompt + \"\\n\\n\" + case[\"input\"])`."
assert all(isinstance(p, str) for p in _seen), "The model should be given one string: `model(prompt + \"\\n\\n\" + case[\"input\"])`."
assert all("Be brief." in p for p in _seen), "The text given to the model should start with the instructions in `prompt`: `model(prompt + \"\\n\\n\" + case[\"input\"])`."
assert cases[0]["input"] in _seen[0] and cases[1]["input"] in _seen[1], "The text given to the model should contain the case's input: `model(prompt + \"\\n\\n\" + case[\"input\"])`."
assert [r["output"] for r in _res] == ["Paris", "Paris"], "`output` should be what the model returned: `output = model(prompt + \"\\n\\n\" + case[\"input\"])`."
assert [r["passed"] for r in _res] == [True, False], "`passed` should be the grade of the output for that case: `passed = grade(output, case)`."
assert isinstance(results_v1, list) and [r.get("passed") for r in results_v1 if isinstance(r, dict)] == [False, False, True, True, False, False], "`results_v1` should be `run_eval(model, PROMPT_V1, cases)`: with these instructions, only the third and the fourth case pass."
```

- hint: Call `model` with the instructions, an empty line and the input: `model(prompt + "\n\n" + case["input"])`.
- hint: `passed = grade(output, case)`

> success: Two passes and four failures. `run_eval` takes the model as an argument, so the same function can test any model: this stand-in, or a function that calls a real one.

## step: pass-rate

Sum the run up in one number. The **pass rate** is the share of cases that passed.

Write `pass_rate(results)`. Each record has `True` or `False` under `"passed"`.

```python starter
def pass_rate(results):
    return ...

rate_v1 = pass_rate(results_v1)
print("pass rate:", round(rate_v1, 2))
```

```python solution
def pass_rate(results):
    return sum(r["passed"] for r in results) / len(results)

rate_v1 = pass_rate(results_v1)
print("pass rate:", round(rate_v1, 2))
```

```python check
_need("pass_rate", "rate_v1")
assert callable(pass_rate), "`pass_rate` should be a function: `def pass_rate(results):`."
_r = pass_rate([{"passed": True}, {"passed": False}, {"passed": True}, {"passed": True}])
assert isinstance(_r, float), "`pass_rate` should return a share between 0 and 1: `return sum(r[\"passed\"] for r in results) / len(results)`."
assert abs(_r - 0.75) < 1e-9, "`pass_rate` should work for any list of records: three passes out of four is 0.75. Divide the number of passes by `len(results)`."
assert isinstance(rate_v1, float) and abs(rate_v1 - 2 / 6) < 1e-9, "`rate_v1` should be `pass_rate(results_v1)`: two of six, about 0.33."
```

- hint: In a sum, `True` counts as 1. Add up `r["passed"]` over the records and divide by how many there are.
- hint: `return sum(r["passed"] for r in results) / len(results)`

> success: 0.33. The number says how many cases failed. It does not say why.

## step: failures

The pass rate is for comparing runs. The failures are for learning what to fix. Collect the records that did not pass into `failed`. The loop prints a report: what went in, what was expected, what came out.

```python starter
failed = ...
for r in failed:
    print("input:   ", r["input"])
    print("expected:", r["expected"])
    print("output:  ", r["output"])
    print()
```

```python solution
failed = [r for r in results_v1 if not r["passed"]]
for r in failed:
    print("input:   ", r["input"])
    print("expected:", r["expected"])
    print("output:  ", r["output"])
    print()
```

```python check
_need("failed")
assert isinstance(failed, list), "`failed` should be a list of records: `[r for r in results_v1 if not r[\"passed\"]]`."
assert all(isinstance(r, dict) and "passed" in r for r in failed), "`failed` should hold whole records from `results_v1`: `[r for r in results_v1 if not r[\"passed\"]]`."
assert not any(r["passed"] for r in failed), "`failed` should hold only the records that did not pass: `if not r[\"passed\"]`."
assert len(failed) == 4, "`failed` should hold all four records of `results_v1` that did not pass: `[r for r in results_v1 if not r[\"passed\"]]`."
```

- hint: A list comprehension over `results_v1` with a condition at the end.
- hint: `failed = [r for r in results_v1 if not r["passed"]]`

> success: Four failures, three causes. France and Jupiter: the model is right, but it wrote a sentence and the case wants an exact match. Australia: the model is wrong. Hamlet: the model does not know. Reading the outputs tells you what to change: the prompt, the grader or the model.

## step: compare

Try to fix the first cause with the prompt. `PROMPT_V2` asks for the answer only. Run the same cases with it, then list the cases whose result changed.

Fill in the run, and the test that is true when a case passed in one run and failed in the other. `old` and `new` are the records of the same case in the two runs.

```python starter
results_v2 = ...
rate_v2 = pass_rate(results_v2)
print("v1:", round(rate_v1, 2), " v2:", round(rate_v2, 2))

changed = []
for old, new in zip(results_v1, results_v2):
    if ...:
        changed.append((old["input"], old["passed"], new["passed"]))
for row in changed:
    print(row)
```

```python solution
results_v2 = run_eval(model, PROMPT_V2, cases)
rate_v2 = pass_rate(results_v2)
print("v1:", round(rate_v1, 2), " v2:", round(rate_v2, 2))

changed = []
for old, new in zip(results_v1, results_v2):
    if old["passed"] != new["passed"]:
        changed.append((old["input"], old["passed"], new["passed"]))
for row in changed:
    print(row)
```

```python check
_need("results_v2", "rate_v2", "changed")
assert isinstance(results_v2, list) and len(results_v2) == len(cases), "`results_v2` should be the records of a run over all six cases: `run_eval(model, PROMPT_V2, cases)`."
assert all(isinstance(r, dict) and "passed" in r for r in results_v2), "`results_v2` should be what `run_eval` returns: `run_eval(model, PROMPT_V2, cases)`."
assert [r["passed"] for r in results_v2] == [True, True, False, True, False, False], "`results_v2` should come from the second version of the instructions: `run_eval(model, PROMPT_V2, cases)`."
assert isinstance(rate_v2, float) and abs(rate_v2 - 0.5) < 1e-9, "`rate_v2` should be `pass_rate(results_v2)`, which is 0.5."
assert isinstance(changed, list), "`changed` should be a list. Keep the lines of the starter that fill it."
assert len(changed) != len(cases), "Every case was listed. Keep a case only when its result changed: `if old[\"passed\"] != new[\"passed\"]:`."
assert [row[0] for row in changed] == [c["input"] for c in cases[:3]], "`changed` should list the three cases whose result is not the same in both runs: `if old[\"passed\"] != new[\"passed\"]:`."
```

- hint: The second run: `results_v2 = run_eval(model, PROMPT_V2, cases)`.
- hint: `if old["passed"] != new["passed"]:`

> success: The pass rate rose from 0.33 to 0.5: France and Jupiter now pass. But the water case went from pass to fail. Asked for the answer only, the model says "100" and drops the unit. The pass rate alone would have hidden that.

## recap

You built an **eval**: test cases as dictionaries with an input, an expected answer and a way to grade; graders (`exact`, `contains`, and any function); a runner; a pass rate; a report of the failures; and a comparison of two runs on the same cases.

This is how teams decide whether a new prompt or a new model is better. They do not try a few questions and trust the impression. They keep a fixed set of cases, run it before and after every change, compare the pass rates, and read the cases that changed, because a change that fixes some cases often breaks others.

How the real thing differs:

- `model` here is a lookup table. In a real eval, that line calls a real language model, and the rest of your code stays as it is. A chat model is usually given a list of messages with roles in place of one string.
- A real model does not give the same output every time. So an eval has hundreds of cases, not six, and is often run several times. With six cases, one case moves the pass rate by 17 points, and a difference that small proves nothing.
- A custom grader can itself call a model that reads the output and judges it. That catches right answers in other words, which `exact` and `contains` miss. Such a grader makes mistakes too, so it is checked against the verdicts of people, as you did with token F1.
- The cases matter most. Good ones come from real use: questions people asked, and failures you have seen once and never want to see again.

That is the end of this track. To use what you built, go on to the track on prompting, where an eval tells you whether a change to a prompt helped, and to the track on building agents, which has a lesson on testing agents.
