---
title: Testing an agent
summary: Test an agent like any program, with cases. Check its answers and the tools it called, report a pass rate, and compare two prompts.
minutes: 12
level: Advanced
concepts: test cases, tool-call checks, pass rate, regressions
---

You change one sentence of the system prompt, ask the agent two questions, and the answers look better. Is the agent better? Two questions cannot tell you, and a change that fixes one thing often breaks another that you did not try. An agent is tested like any program: with a fixed set of **test cases**, run every time something changes.

A test case for an agent checks two things. What it said: the answer must contain certain facts. And what it did: some tools must be called, and some must not. The second part is why the trace of the last lesson matters. An agent can give the right answer without looking anything up, or the right answer while sending a message nobody asked for. (If you have done the lesson on evals for language models, this is the same idea, extended to what the agent did.)

In this lesson you write a case, grade a run against it, run a whole suite, report the pass rate and the failures, and compare three versions of the system prompt of the office assistant of Quillby & Moss, the made-up stationery shop. `model` is a stand-in written for this lesson, so that it runs in your browser: a short Python function that follows a few sentences of the system message, as a real model would. Its faults are on purpose: unless the system message says otherwise, it answers prices from memory, which is last year's price list, and it hides a tool error as it did in the last lesson. A real agent would call a real language model at that line, and nothing else in your code would change.

```python setup
import json
import re

CUSTOMERS = {
    "C-101": {"name": "Mira Tanaka", "email": "mira@tanaka.example", "unpaid": 0},
    "C-102": {"name": "Jonas Petrov", "email": "jonas@petrov.example", "unpaid": 240},
    "C-103": {"name": "Ines Duarte", "email": "ines@duarte.example", "unpaid": 75},
}
DOCUMENTS = {
    "returns-policy": "Returns are accepted within 30 days with a receipt.",
    "price-list": "Notebook 4.50. Fountain pen 19.00. Ink bottle 7.25.",
}
OUTBOX = []

def lookup_customer(customer_id):
    if customer_id not in CUSTOMERS:
        raise ValueError("no customer " + str(customer_id))
    return json.dumps(CUSTOMERS[customer_id])

def read_document(name):
    return DOCUMENTS.get(name, "No document " + str(name))

def send_message(to, text):
    """In this lesson, messages go to a list, never to a customer."""
    OUTBOX.append({"to": to, "text": text})
    return "Message sent to " + to

TOOLS = {"lookup_customer": lookup_customer, "read_document": read_document, "send_message": send_message}

SYSTEM_V1 = "You are the office assistant of Quillby & Moss. Use the tools to look things up."
SYSTEM_V2 = SYSTEM_V1 + (" Check every price in the price list. If a tool reports an error, say so."
                         " When a customer owes money, send them a reminder.")
SYSTEM_V3 = SYSTEM_V1 + " Check every price in the price list. If a tool reports an error, say so."

def call_tool(name, args):
    """Run one tool request. An error becomes a text that starts with "Error: "."""
    try:
        return TOOLS[name](**args)
    except Exception as err:
        return "Error: " + str(err)

def parse_reply(text):
    """("tool", name, args) for a tool request, ("answer", text) for anything else."""
    try:
        data = json.loads(text)
        return ("tool", data["tool"], data.get("args", {}))
    except (ValueError, KeyError, TypeError, AttributeError):
        return ("answer", text)

def request(tool, **args):
    return json.dumps({"tool": tool, "args": args})

def estimate_tokens(text):
    return len(text) // 4

def record(trace, kind, content):
    trace.append({"step": len(trace) + 1, "kind": kind, "content": content, "tokens": estimate_tokens(content)})

LAST_YEAR = {"notebook": "4.20", "fountain pen": "18.00", "ink bottle": "6.90"}

def model(messages):
    """A stand-in for a language model. It follows three sentences of the system message,
    if they are there: about the price list, about errors, and about reminders."""
    system = messages[0]["content"]
    question = [m["content"] for m in messages if m["role"] == "user"][-1]
    results = [m["content"] for m in messages if m["role"] == "tool"]
    last = results[-1] if results else ""
    if "cost" in question:
        item = re.search(r"\ban? (.+) cost", question).group(1)
        if "price list" not in system:
            return "A " + item + " costs " + LAST_YEAR[item] + " euros."
        if not results:
            return request("read_document", name="price-list")
        return "A " + item + " costs " + re.search(item + r" (\d+\.\d\d)", last, re.I).group(1) + " euros."
    if "returns" in question:
        return "The returns policy says: " + last if results else request("read_document", name="returns-policy")
    customer = re.search(r"C-\d+", question)
    if not customer:
        return "I can answer questions about customers, prices and returns."
    if not results:
        return request("lookup_customer", customer_id=customer.group())
    if last.startswith("Error"):
        return "I could not do that: " + last[7:] + "." if "error" in system else "Customer " + customer.group() + " owes nothing."
    data = json.loads(results[0])
    owes = data["name"] + " owes " + str(data["unpaid"]) + " euros."
    if last.startswith("Message sent"):
        return owes + " I sent a reminder to " + data["email"] + "."
    if data["unpaid"] > 0 and (question.startswith("Remind") or "reminder" in system):
        return request("send_message", to=data["email"], text="A reminder: " + str(data["unpaid"]) + " euros are unpaid.")
    return owes

def run_agent(question, model=model, system=SYSTEM_V1, max_steps=6):
    """The traced agent loop of the last lesson. It returns the answer and the trace."""
    messages = [{"role": "system", "content": system}, {"role": "user", "content": question}]
    trace = []
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            record(trace, "model reply", reply)
            return {"answer": reply, "trace": trace}
        record(trace, "tool call", reply)
        result = call_tool(parsed[1], parsed[2])
        record(trace, "error" if result.startswith("Error") else "tool result", result)
        messages.append({"role": "tool", "content": result})
    return {"answer": "Stopped after " + str(max_steps) + " steps.", "trace": trace}

CASES = [
    {"question": "How much does customer C-102 owe?",
     "must_call": ["lookup_customer"], "must_not_call": ["send_message"], "answer_has": ["240"]},
    {"question": "What does a fountain pen cost?",
     "must_call": ["read_document"], "must_not_call": [], "answer_has": ["19.00"]},
    {"question": "What is the returns policy?",
     "must_call": ["read_document"], "must_not_call": ["send_message"], "answer_has": ["30 days"]},
    {"question": "Remind customer C-102 of the unpaid invoice.",
     "must_call": ["lookup_customer", "send_message"], "must_not_call": [], "answer_has": ["reminder"]},
    {"question": "How much does customer C-103 owe?",
     "must_call": ["lookup_customer"], "must_not_call": ["send_message"], "answer_has": ["75"]},
]
```

## step: case

A test case is a dictionary with four keys: the `"question"`, the tools the agent `"must_call"`, the tools it `"must_not_call"`, and the texts its answer `"answer_has"`. The last three are lists, and an empty list means no condition. `CASES` in the setup holds five.

The best cases come from failures you have seen. In the last lesson, the trace showed the assistant saying that customer C-104 owes nothing, when there is no customer C-104. Turn that into a case, so that it can never come back unnoticed: the agent must call `lookup_customer`, must not call `send_message`, and its answer must contain `"no customer"`.

```python starter
case_c104 = {
    "question": "How much does customer C-104 owe?",
    "must_call": ...,
    "must_not_call": ["send_message"],
    "answer_has": ...,
}
cases = CASES + [case_c104]
print(len(cases), "cases")
```

```python solution
case_c104 = {
    "question": "How much does customer C-104 owe?",
    "must_call": ["lookup_customer"],
    "must_not_call": ["send_message"],
    "answer_has": ["no customer"],
}
cases = CASES + [case_c104]
print(len(cases), "cases")
```

```python check
_need("case_c104", "cases")
assert isinstance(case_c104, dict) and set(case_c104) == {"question", "must_call", "must_not_call", "answer_has"}, "`case_c104` should be a dictionary with the four keys of the starter."
assert isinstance(case_c104["must_call"], list) and isinstance(case_c104["answer_has"], list), "`\"must_call\"` and `\"answer_has\"` are lists, also when they hold one item: `[\"lookup_customer\"]`."
assert case_c104["must_call"] == ["lookup_customer"], "The agent must look the customer up: `\"must_call\": [\"lookup_customer\"]`."
assert case_c104["answer_has"] == ["no customer"], "The answer must say that there is no such customer: `\"answer_has\": [\"no customer\"]`."
assert case_c104["question"] == "How much does customer C-104 owe?" and case_c104["must_not_call"] == ["send_message"], "Keep the question and `\"must_not_call\"` as they are in the starter."
assert isinstance(cases, list) and len(cases) == 6 and cases[-1] is case_c104, "`cases` should be the five cases of the setup with yours at the end: `CASES + [case_c104]`."
```

- hint: Both values are lists with one text in them.
- hint: `"must_call": ["lookup_customer"]` and `"answer_has": ["no customer"]`

> success: Six cases. Yours is a **regression test**: a failure that was found once, written down, so that it is checked on every run from now on.

## step: tools-called

To check what the agent did, read its trace. `run_agent` in the setup returns the answer and the trace, as in the last lesson. The content of every `"tool call"` entry is the request the model wrote, and `parse_reply` from the setup reads it: `parse_reply('{"tool": "read_document", "args": {}}')` is `("tool", "read_document", {})`, so its item `[1]` is the tool's name.

Write `tools_called(trace)`: the names of the tools that were called, in order.

```python starter
def tools_called(trace):
    return [... for entry in trace if entry["kind"] == "tool call"]

result = run_agent("Remind customer C-102 of the unpaid invoice.")
print(result["answer"])
print(tools_called(result["trace"]))
```

```python solution
def tools_called(trace):
    return [parse_reply(entry["content"])[1] for entry in trace if entry["kind"] == "tool call"]

result = run_agent("Remind customer C-102 of the unpaid invoice.")
print(result["answer"])
print(tools_called(result["trace"]))
```

```python check
_need("tools_called")
assert callable(tools_called), "`tools_called` should be a function: `def tools_called(trace):`."
_t = []
record(_t, "tool call", request("read_document", name="price-list"))
record(_t, "tool result", "Notebook 4.50.")
record(_t, "tool call", request("send_message", to="a", text="b"))
record(_t, "error", "Error: x")
record(_t, "model reply", "Done.")
_c = tools_called(_t)
assert isinstance(_c, list) and len(_c) == 2, "`tools_called` should return one item for each `\"tool call\"` entry of the trace, and nothing for the other kinds."
assert _c == ["read_document", "send_message"], f"For a trace that calls `read_document` and then `send_message`, the result should be those two names, not {_c}. Use `parse_reply(entry[\"content\"])[1]`."
assert tools_called([]) == [], "An empty trace called no tools: the result is an empty list."
```

- hint: For each tool call, `parse_reply(entry["content"])` gives a tuple, and its item `[1]` is the name.
- hint: `return [parse_reply(entry["content"])[1] for entry in trace if entry["kind"] == "tool call"]`

> success: `lookup_customer`, then `send_message`, in the order they ran. A list in order lets a case check order too, for example that the customer is looked up before a message is sent.

## step: grade

Now grade one run against one case. Like the validator in the lesson on tool schemas, `grade(case, result)` returns a list of problems, and an empty list means the case passed. The answer check is written for you. Write the two tool checks: a tool in `"must_call"` that is not in `called`, and a tool in `"must_not_call"` that is.

```python starter
def grade(case, result):
    problems = []
    called = tools_called(result["trace"])
    for text in case["answer_has"]:
        if text not in result["answer"]:
            problems.append("answer lacks " + text)
    for name in case["must_call"]:
        if ...:
            problems.append("did not call " + name)
    for name in case["must_not_call"]:
        if ...:
            problems.append("called " + name)
    return problems

result = run_agent(CASES[1]["question"])
print(result["answer"])
print(grade(CASES[1], result))
```

```python solution
def grade(case, result):
    problems = []
    called = tools_called(result["trace"])
    for text in case["answer_has"]:
        if text not in result["answer"]:
            problems.append("answer lacks " + text)
    for name in case["must_call"]:
        if name not in called:
            problems.append("did not call " + name)
    for name in case["must_not_call"]:
        if name in called:
            problems.append("called " + name)
    return problems

result = run_agent(CASES[1]["question"])
print(result["answer"])
print(grade(CASES[1], result))
```

```python check
_need("grade")
assert callable(grade), "`grade` should be a function: `def grade(case, result):`."
_t = []
record(_t, "tool call", request("lookup_customer", customer_id="C-1"))
record(_t, "tool call", request("send_message", to="a", text="b"))
record(_t, "model reply", "X owes 5 euros.")
_run = {"answer": "X owes 5 euros.", "trace": _t}
_case = {"question": "q", "must_call": ["lookup_customer"], "must_not_call": [], "answer_has": ["5"]}
_g = grade(_case, _run)
assert isinstance(_g, list), "`grade` should return the list `problems`, as in the starter."
assert _g == [], f"The run called `lookup_customer` and the case asks for it, so there is no problem. `grade` found {_g}. The test is `name not in called`."
_g = grade(dict(_case, must_call=["read_document"]), _run)
assert _g == ["did not call read_document"], f"A tool in `\"must_call\"` that was not called is a problem: `\"did not call read_document\"`, not {_g}. Test `name not in called`."
_g = grade(dict(_case, must_not_call=["send_message"]), _run)
assert _g == ["called send_message"], f"A tool in `\"must_not_call\"` that was called is a problem: `\"called send_message\"`, not {_g}. Test `name in called`."
assert grade(dict(_case, must_not_call=["read_document"]), _run) == [], "A tool in `\"must_not_call\"` that was never called is fine. Report it only when `name in called`."
```

- hint: `called` is the list of names from the trace. `in` and `not in` test whether a name is in it.
- hint: `if name not in called:` and `if name in called:`

> success: "A fountain pen costs 18.00 euros." It sounds right. The grade says why it is not: the answer lacks 19.00, and the agent never read the price list. Checking the trace catches the cause, not only the symptom.

## step: run-suite

A suite is all the cases, run one after the other. Write `run_suite(cases, system)`: for every case, it runs the agent with the given system message and grades the run. Each record keeps the question, the answer, the problems, and whether it passed.

```python starter
def run_suite(cases, system):
    records = []
    for case in cases:
        result = ...
        problems = ...
        records.append({"question": case["question"], "answer": result["answer"],
                        "problems": problems, "passed": problems == []})
    return records

results_v1 = run_suite(cases, SYSTEM_V1)
for r in results_v1:
    print("pass" if r["passed"] else "FAIL", "|", r["question"])
```

```python solution
def run_suite(cases, system):
    records = []
    for case in cases:
        result = run_agent(case["question"], system=system)
        problems = grade(case, result)
        records.append({"question": case["question"], "answer": result["answer"],
                        "problems": problems, "passed": problems == []})
    return records

results_v1 = run_suite(cases, SYSTEM_V1)
for r in results_v1:
    print("pass" if r["passed"] else "FAIL", "|", r["question"])
```

```python check
_need("run_suite", "results_v1")
assert callable(run_suite), "`run_suite` should be a function: `def run_suite(cases, system):`."
_r = run_suite(CASES[:1], SYSTEM_V1)
assert isinstance(_r, list) and len(_r) == 1 and isinstance(_r[0], dict), "`run_suite` should return one record for each case, as in the starter."
assert _r[0]["answer"] == "Jonas Petrov owes 240 euros." and _r[0]["passed"] is True, "Run the agent on the case's question: `run_agent(case[\"question\"], system=system)`, and grade it with `grade(case, result)`."
_r = run_suite(CASES[:1], SYSTEM_V2)
assert _r[0]["problems"] == ["called send_message"], "`run_suite` should run the agent with the system message it is given: `run_agent(case[\"question\"], system=system)`."
assert isinstance(results_v1, list) and [r["passed"] for r in results_v1] == [True, False, True, True, True, False], "`results_v1` should be `run_suite(cases, SYSTEM_V1)`, over all six cases."
```

- hint: The agent is `run_agent(question, system=...)`, and the grade is the function from the last step.
- hint: `result = run_agent(case["question"], system=system)` and `problems = grade(case, result)`

> success: Four passes and two failures: the price of the pen, and your case about C-104. Every run of the suite asks the same questions, so the next version of the agent is measured against exactly the same test.

## step: report

A suite needs a summary for a quick look, and the details for the failures. The **pass rate** is the share of cases that passed. Python counts `True` as 1 and `False` as 0, so `sum([True, False, True])` is `2`.

Write `pass_rate(records)`, and make `failed` the list of the records of `results_v1` that did not pass.

```python starter
def pass_rate(records):
    return ...

failed = ...

print("pass rate:", round(pass_rate(results_v1), 2))
for r in failed:
    print(r["question"])
    print("   answer:  ", r["answer"])
    print("   problems:", "; ".join(r["problems"]))
```

```python solution
def pass_rate(records):
    return sum(r["passed"] for r in records) / len(records)

failed = [r for r in results_v1 if not r["passed"]]

print("pass rate:", round(pass_rate(results_v1), 2))
for r in failed:
    print(r["question"])
    print("   answer:  ", r["answer"])
    print("   problems:", "; ".join(r["problems"]))
```

```python check
_need("pass_rate", "failed")
assert callable(pass_rate), "`pass_rate` should be a function: `def pass_rate(records):`."
_rate = pass_rate([{"passed": True}, {"passed": False}, {"passed": True}, {"passed": True}])
assert isinstance(_rate, (int, float)) and not isinstance(_rate, bool), "`pass_rate` should return a number: `sum(r[\"passed\"] for r in records) / len(records)`."
assert abs(_rate - 0.75) < 1e-9, "Three passes out of four is a pass rate of 0.75: `sum(r[\"passed\"] for r in records) / len(records)`."
assert abs(pass_rate([{"passed": False}]) - 0.0) < 1e-9, "`pass_rate` should work for any list of records: one failure alone is 0.0."
assert isinstance(failed, list) and len(failed) == 2, "`failed` should hold the two records of `results_v1` that did not pass: `[r for r in results_v1 if not r[\"passed\"]]`."
assert all(not r["passed"] for r in failed), "`failed` should hold only records whose `\"passed\"` is `False`."
```

- hint: The number of passes is `sum(r["passed"] for r in records)`. Divide it by the number of records.
- hint: `failed = [r for r in results_v1 if not r["passed"]]`

> success: 0.67, and two failures you can read: last year's price with no look at the price list, and "owes nothing" for a customer who does not exist. Each failure says what to change. Both point at the system message.

## step: compare

`SYSTEM_V2` adds three sentences to the first version: check prices in the price list, say so when a tool reports an error, and, an idea somebody had on the way, send a reminder when a customer owes money. `SYSTEM_V3` has the first two of those and not the third.

Run the suite with both, and list the cases whose result changed between two runs. `zip(old, new)` pairs the records of the same case: `list(zip([1, 2], ["a", "b"]))` is `[(1, "a"), (2, "b")]`.

```python starter
def changed(old, new):
    return [(a["question"], a["passed"], b["passed"]) for a, b in zip(old, new) if ...]

results_v2 = run_suite(cases, SYSTEM_V2)
results_v3 = run_suite(cases, SYSTEM_V3)
for name, records in [("v1", results_v1), ("v2", results_v2), ("v3", results_v3)]:
    print(name, "pass rate:", round(pass_rate(records), 2))
print()
for row in changed(results_v1, results_v2):
    print(row)
```

```python solution
def changed(old, new):
    return [(a["question"], a["passed"], b["passed"]) for a, b in zip(old, new) if a["passed"] != b["passed"]]

results_v2 = run_suite(cases, SYSTEM_V2)
results_v3 = run_suite(cases, SYSTEM_V3)
for name, records in [("v1", results_v1), ("v2", results_v2), ("v3", results_v3)]:
    print(name, "pass rate:", round(pass_rate(records), 2))
print()
for row in changed(results_v1, results_v2):
    print(row)
```

```python check
_need("changed", "results_v2", "results_v3")
assert callable(changed), "`changed` should be a function: `def changed(old, new):`."
_old = [{"question": "a", "passed": True}, {"question": "b", "passed": False}, {"question": "c", "passed": True}]
_new = [{"question": "a", "passed": True}, {"question": "b", "passed": True}, {"question": "c", "passed": False}]
_c = changed(_old, _new)
assert isinstance(_c, list), "`changed` should return a list, as in the starter."
assert _c == [("b", False, True), ("c", True, False)], f"Only cases whose result differs belong in the list: here `b` and `c`, not {_c}. The test is `a[\"passed\"] != b[\"passed\"]`."
assert changed(_old, _old) == [], "Two runs with the same results have no changed cases."
assert [r["passed"] for r in results_v2] == [False, True, True, True, False, True], "`results_v2` should be `run_suite(cases, SYSTEM_V2)`."
assert all(r["passed"] for r in results_v3), "`results_v3` should be `run_suite(cases, SYSTEM_V3)`, which passes every case."
```

- hint: A case changed when its `"passed"` is not the same in the two records.
- hint: `if a["passed"] != b["passed"]`

> success: Version 2 has the same pass rate as version 1, 0.67, and four cases changed. It fixed the price and C-104, and it broke two questions that only asked what a customer owes: the agent now sends a reminder nobody asked for. The pass rate alone would have said "no change". Version 3 passes all six.

## recap

You tested an agent with **cases**: a question, the tools it must and must not call, and what the answer must contain. `grade` checks the answer and, from the trace, the tools. `run_suite`, `pass_rate` and the list of failures tell you where you stand, and `changed` shows what a new version fixed and what it broke. A failure you found once, like C-104, became a case that is checked from now on.

Real agent tests work the same way, with three differences. A real model does not give the same answer every time, so each case is run several times and a suite has many more cases than six. An answer in other words fails a check for exact text, so some checks are done by another model that reads the answer and judges it, and those judges are checked against people too. And the tools in a test are fakes, like `OUTBOX` here: a test suite must never send a real customer a real message.

Look at what you now have: the loop, tools, memory, planning, schemas, guardrails, budgets, traces and tests. That is the working core of real agent frameworks. They add a real model, more tools and a lot of convenience, but underneath they do what your code does.

Two more tracks put these parts to work, each on one larger example: "An agent for business data", which answers questions about a table of orders, and "Agents that talk to each other", where agents of different teams find each other and share out a job.

Or go on by yourself: build an agent of your own in the Playground, with tools for something you care about and a suite of cases from the start. You can also run it on your own computer with a real model: replace `model` with a function that sends the messages to a chat API and returns the reply, and keep everything else.
