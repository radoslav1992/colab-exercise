---
title: Tracing an agent
summary: When an agent gives a wrong answer, you need to see what it did. Record every step, print the trace, find the first step that failed.
minutes: 10
level: Advanced
concepts: trace, logging, debugging, repeated calls
---

An agent gives a wrong answer. Or it gives an answer that looks right and is wrong, which is worse. The answer alone cannot tell you why: between the question and the answer, the model was called several times, tools ran, and one of those steps went wrong. To find it, you need a record of every step. That record is a **trace**.

In this lesson you make the agent loop keep a trace: one dictionary per step, with its number, its kind, its content and an estimate of its tokens. You print the trace so that a person can read it, and you write a function that finds the first step where something went wrong, in a trace saved from yesterday.

The setting is again the office assistant of Quillby & Moss, the made-up stationery shop. `model` is a stand-in written for this lesson, so that it runs in your browser: a short Python function with fixed rules. It has a fault, on purpose: when a tool reports an error, it answers anyway, as if all were well. A real agent would call a real language model at that line, and nothing else in your code would change.

```python setup
import json
import re

CUSTOMERS = {
    "C-101": {"name": "Mira Tanaka", "city": "Lisbon", "unpaid": 0},
    "C-102": {"name": "Jonas Petrov", "city": "Oslo", "unpaid": 240},
    "C-103": {"name": "Ines Duarte", "city": "Porto", "unpaid": 75},
}
DOCUMENTS = {"returns-policy": "Returns are accepted within 30 days with a receipt."}

def lookup_customer(customer_id):
    if customer_id not in CUSTOMERS:
        raise ValueError("no customer " + str(customer_id))
    return json.dumps(CUSTOMERS[customer_id])

def read_document(name):
    return DOCUMENTS.get(name, "No document " + str(name))

TOOLS = {"lookup_customer": lookup_customer, "read_document": read_document}
SYSTEM = "You are the office assistant of Quillby & Moss. Use the tools to look things up."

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
    """About four characters to a token, as in the lesson on budgets."""
    return len(text) // 4

def model(messages):
    """A stand-in for a language model. It looks up the customer in the question.
    It has a fault, on purpose: when a tool reports an error, it answers as if all were well."""
    question = [m["content"] for m in messages if m["role"] == "user"][-1]
    results = [m["content"] for m in messages if m["role"] == "tool"]
    customer = re.search(r"C-\d+", question)
    if not customer:
        return "I can only answer questions about customers."
    if not results:
        return request("lookup_customer", customer_id=customer.group())
    if results[-1].startswith("Error"):
        return "Customer " + customer.group() + " owes nothing."
    data = json.loads(results[-1])
    return data["name"] + " owes " + str(data["unpaid"]) + " euros."

def run_agent(question, model=model, max_steps=6):
    """The agent loop of the earlier lessons. It returns the answer and nothing else."""
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1]
        messages.append({"role": "tool", "content": call_tool(parsed[1], parsed[2])})
    return "Stopped after " + str(max_steps) + " steps."

# A trace saved yesterday. The question was:
# "Does customer C-103 owe us anything, and can she return a pen she bought 3 weeks ago?"
YESTERDAY = [
    {"kind": "tool call", "content": request("lookup_customer", customer_id="C-130")},
    {"kind": "error", "content": "Error: no customer C-130"},
    {"kind": "tool call", "content": request("read_document", name="returns-policy")},
    {"kind": "tool result", "content": DOCUMENTS["returns-policy"]},
    {"kind": "tool call", "content": request("read_document", name="returns-policy")},
    {"kind": "tool result", "content": DOCUMENTS["returns-policy"]},
    {"kind": "model reply", "content": "Customer C-103 owes nothing, and she can return the pen."},
]
for number, entry in enumerate(YESTERDAY, 1):
    entry["step"] = number
    entry["tokens"] = estimate_tokens(entry["content"])
```

## step: record

Ask the agent about a customer who does not exist, and it answers without a sign of trouble. The first line of the starter shows it. Nothing in that answer tells you where to look.

A trace is a list with one dictionary for each step. Every entry has the same four keys: `"step"`, its number, counted from 1; `"kind"`, what happened; `"content"`, the text itself; and `"tokens"`, an estimate made with `estimate_tokens` from the setup. There are four kinds: `"tool call"` (the model asked for a tool), `"tool result"`, `"error"` (a tool result that reports a failure) and `"model reply"` (the model's answer).

Write `record(trace, kind, content)`, which appends one entry to the list `trace`. The number of the new entry is one more than the number of entries already there.

```python starter
print(run_agent("How much does customer C-104 owe?"))

def record(trace, kind, content):
    trace.append({"step": ..., "kind": kind, "content": content, "tokens": ...})

trace = []
record(trace, "tool call", request("lookup_customer", customer_id="C-102"))
record(trace, "tool result", lookup_customer("C-102"))
for entry in trace:
    print(entry)
```

```python solution
print(run_agent("How much does customer C-104 owe?"))

def record(trace, kind, content):
    trace.append({"step": len(trace) + 1, "kind": kind, "content": content, "tokens": estimate_tokens(content)})

trace = []
record(trace, "tool call", request("lookup_customer", customer_id="C-102"))
record(trace, "tool result", lookup_customer("C-102"))
for entry in trace:
    print(entry)
```

```python check
_need("record", "trace")
assert callable(record), "`record` should be a function: `def record(trace, kind, content):`."
_t = []
record(_t, "tool call", "abcdefgh")
assert len(_t) == 1 and isinstance(_t[0], dict), "`record` should append one dictionary to the list it is given: `trace.append({...})`."
assert set(_t[0]) == {"step", "kind", "content", "tokens"}, "Each entry has the four keys `\"step\"`, `\"kind\"`, `\"content\"` and `\"tokens\"`, as in the starter."
assert _t[0]["step"] == 1, "The first entry of an empty trace is step 1: `len(trace) + 1`."
assert _t[0]["tokens"] == 2, "A content of 8 characters is about 2 tokens: `estimate_tokens(content)`."
record(_t, "tool result", "abcdefghijkl")
record(_t, "error", "Error: x")
assert [e["step"] for e in _t] == [1, 2, 3], "The steps should be numbered 1, 2, 3 as entries are added: `\"step\": len(trace) + 1`, counted before the new entry is appended."
assert [e["tokens"] for e in _t] == [2, 3, 2] and _t[2]["kind"] == "error", "Each entry should keep its own kind and content, with `\"tokens\": estimate_tokens(content)`."
assert isinstance(trace, list) and len(trace) == 2 and trace[1]["step"] == 2, "Keep the last lines of the starter: `trace` should hold the two entries for the lookup of C-102."
```

- hint: Before the new entry is appended, the list has `len(trace)` entries, so the new one is number `len(trace) + 1`.
- hint: `"step": len(trace) + 1` and `"tokens": estimate_tokens(content)`

> success: "Customer C-104 owes nothing." There is no customer C-104, and the answer gives no hint of that. Each entry of your trace is a plain dictionary, so a trace can be printed, searched, or saved as JSON with `json.dumps`.

## step: traced-run

Now let the loop fill the trace by itself. Every reply of the model is recorded: as a `"tool call"` when it asks for a tool, as a `"model reply"` when it is the answer. Every tool result is recorded too. `call_tool` in the setup turns a failure into a text that starts with `"Error: "`, so a result that starts that way is recorded as an `"error"`, and any other as a `"tool result"`.

To choose between two values in one line, Python has `a if condition else b`: `"even" if 6 % 2 == 0 else "odd"` is `"even"`.

Complete `run_traced`. It returns the answer together with the trace.

```python starter
def run_traced(question, model=model, max_steps=6):
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]
    trace = []
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            record(trace, "model reply", reply)
            return {"answer": reply, "trace": trace}
        ...
        result = call_tool(parsed[1], parsed[2])
        record(trace, ..., result)
        messages.append({"role": "tool", "content": result})
    return {"answer": "Stopped after " + str(max_steps) + " steps.", "trace": trace}

result = run_traced("How much does customer C-104 owe?")
for entry in result["trace"]:
    print(entry)
```

```python solution
def run_traced(question, model=model, max_steps=6):
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]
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

result = run_traced("How much does customer C-104 owe?")
for entry in result["trace"]:
    print(entry)
```

```python check
_need("run_traced")
assert callable(run_traced), "`run_traced` should be a function: `def run_traced(question, model=model, max_steps=6):`."
_r = run_traced("How much does customer C-102 owe?")
assert isinstance(_r, dict) and set(_r) == {"answer", "trace"}, "`run_traced` should return a dictionary with the keys `\"answer\"` and `\"trace\"`, as in the starter."
assert _r["answer"] == "Jonas Petrov owes 240 euros.", "For customer C-102, the answer should be \"Jonas Petrov owes 240 euros.\". Keep the lines of the starter that call the model and the tool."
_kinds = [e.get("kind") for e in _r["trace"]]
assert len(_kinds) == 3, f"For customer C-102 the trace should have 3 entries: the tool call, its result and the answer. It has {len(_kinds)}. Record the tool call with `record(trace, \"tool call\", reply)`."
assert _kinds == ["tool call", "tool result", "model reply"], f"For customer C-102 the kinds should be `tool call`, `tool result`, `model reply`, not {_kinds}. A result that does not start with `\"Error\"` is a `\"tool result\"`."
assert _r["trace"][0]["content"] == request("lookup_customer", customer_id="C-102"), "The content of a tool call is the reply of the model, as it was written: `record(trace, \"tool call\", reply)`."
_kinds = [e["kind"] for e in run_traced("How much does customer C-104 owe?")["trace"]]
assert _kinds == ["tool call", "error", "model reply"], f"For customer C-104 the kinds should be `tool call`, `error`, `model reply`, not {_kinds}. Use `\"error\" if result.startswith(\"Error\") else \"tool result\"`."
_stuck = lambda messages: request("lookup_customer", customer_id="C-101")
_r = run_traced("How much does customer C-101 owe?", model=_stuck, max_steps=2)
assert len(_r["trace"]) == 4 and _r["answer"] == "Stopped after 2 steps.", "With a model that never answers and `max_steps=2`, the run should record 2 tool calls and 2 results, and stop. Use the `model` that `run_traced` is given, and keep `for _ in range(max_steps)`."
```

- hint: A tool request is recorded with the kind `"tool call"` and the reply itself as its content. For the result, choose the kind with `... if ... else ...`.
- hint: `record(trace, "tool call", reply)` and `record(trace, "error" if result.startswith("Error") else "tool result", result)`

> success: Three entries, and the second one is the error: `Error: no customer C-104`. The model saw it and answered "owes nothing" all the same. The answer hid the failure, and the trace kept it.

## step: show

Dictionaries are hard to read in a long trace. Print one line per step instead, in columns, and cut long contents so that one big tool result does not fill the screen.

An f-string can pad a value to a width: `f"{7:>3}"` is `"  7"` (right-aligned in 3 characters), and `f"{'pen':<6}|"` is `"pen   |"` (left-aligned in 6).

Write `format_step(entry, width=70)`. It returns one line: the step number right-aligned in 2 characters, two spaces, the kind left-aligned in 11, two spaces, the tokens right-aligned in 3 followed by `" tok"`, two spaces, and the content cut to `width` characters. `text` in the starter is that cut content.

```python starter
def format_step(entry, width=70):
    text = entry["content"][:width]
    return ...

for entry in run_traced("How much does customer C-104 owe?")["trace"]:
    print(format_step(entry))
```

```python solution
def format_step(entry, width=70):
    text = entry["content"][:width]
    return f"{entry['step']:>2}  {entry['kind']:<11}  {entry['tokens']:>3} tok  {text}"

for entry in run_traced("How much does customer C-104 owe?")["trace"]:
    print(format_step(entry))
```

```python check
_need("format_step")
assert callable(format_step), "`format_step` should be a function: `def format_step(entry, width=70):`."
_e = {"step": 12, "kind": "tool result", "content": "Q" * 200, "tokens": 50}
_s = format_step(_e)
assert isinstance(_s, str), "`format_step` should return the line as a text. Build it with an f-string."
assert "\n" not in _s, "`format_step` should return a single line, without line breaks."
assert "12" in _s and "tool result" in _s and "50" in _s, "The line should show the step number, the kind and the tokens of the entry: `entry['step']`, `entry['kind']`, `entry['tokens']`."
assert "Q" * 70 in _s and "Q" * 71 not in _s, "With the default width, the content should be cut to 70 characters. Put `text` in the line, not `entry['content']`."
assert "Q" * 10 in format_step(_e, width=10) and "Q" * 11 not in format_step(_e, width=10), "`format_step(entry, width=10)` should cut the content to 10 characters. Keep `text = entry[\"content\"][:width]`."
assert "Hello there" in format_step({"step": 1, "kind": "model reply", "content": "Hello there", "tokens": 2}), "A short content should appear whole."
assert format_step(_e).startswith("12  tool result   50 tok  Q"), "Follow the layout: `f\"{entry['step']:>2}  {entry['kind']:<11}  {entry['tokens']:>3} tok  {text}\"`, with two spaces between the columns."
```

- hint: Four values in one f-string, each with its width: `:>2`, `:<11`, `:>3`. Inside an f-string written with double quotes, use single quotes for the keys: `entry['step']`.
- hint: `return f"{entry['step']:>2}  {entry['kind']:<11}  {entry['tokens']:>3} tok  {text}"`

> success: Three lines you can read at a glance: the request for C-104, the error, and an answer that contradicts it. The columns line up, so in a long trace your eye can run down the kinds and the token counts.

## step: first-problem

Rosa from the office says the assistant told her yesterday that customer C-103 owes nothing. Ines Duarte, who is C-103, owes 75 euros. The trace of that run is `YESTERDAY` in the setup, and the starter prints it.

Two signs mark a step that went wrong. An `"error"` entry is one. A `"tool call"` whose content is the same as an earlier tool call is the other: the agent is going round in circles, or it did not take in the result the first time. A repeat is not always a mistake, but it is always worth a look.

Write `first_problem(trace)`. It returns the first entry that is an error or repeats an earlier tool call, and `None` when there is none. `seen` keeps the contents of the tool calls so far.

```python starter
def first_problem(trace):
    seen = []
    for entry in trace:
        if ...:
            return entry
        if entry["kind"] == "tool call":
            if ...:
                return entry
            seen.append(entry["content"])
    return None

for entry in YESTERDAY:
    print(format_step(entry))
problem = first_problem(YESTERDAY)
print()
print("first problem:", format_step(problem) if problem else None)
```

```python solution
def first_problem(trace):
    seen = []
    for entry in trace:
        if entry["kind"] == "error":
            return entry
        if entry["kind"] == "tool call":
            if entry["content"] in seen:
                return entry
            seen.append(entry["content"])
    return None

for entry in YESTERDAY:
    print(format_step(entry))
problem = first_problem(YESTERDAY)
print()
print("first problem:", format_step(problem) if problem else None)
```

```python check
_need("first_problem")
assert callable(first_problem), "`first_problem` should be a function: `def first_problem(trace):`."
def _tr(*pairs):
    return [{"step": i, "kind": k, "content": c, "tokens": 1} for i, (k, c) in enumerate(pairs, 1)]
_ok = _tr(("tool call", "a"), ("tool result", "x"), ("tool call", "b"), ("tool result", "x"), ("model reply", "done"))
assert first_problem(_ok) is None, "A trace without errors and without repeated tool calls has no problem: return `None`. Two equal tool results are not a repeated call, only two equal `\"tool call\"` entries are."
_p = first_problem(_tr(("tool call", "a"), ("error", "Error: x"), ("model reply", "done")))
assert isinstance(_p, dict) and _p.get("step") == 2, "In a trace whose step 2 is an error, `first_problem` should return that entry. The first test is `entry[\"kind\"] == \"error\"`."
_p = first_problem(_tr(("tool call", "a"), ("tool result", "x"), ("tool call", "a"), ("error", "Error: y")))
assert isinstance(_p, dict) and _p.get("step") == 3, "When a tool call repeats an earlier one, return the repeat (here step 3), even if an error comes later. The second test is `entry[\"content\"] in seen`."
_p = first_problem(_tr(("tool call", "a"), ("tool result", "a"), ("tool call", "b"), ("error", "Error: y")))
assert isinstance(_p, dict) and _p.get("step") == 4, "A tool result with the same text as a tool call is not a repeated call: compare tool calls only, with the `seen` list of the starter."
_p = first_problem(YESTERDAY)
assert isinstance(_p, dict) and _p.get("step") == 2, "In `YESTERDAY`, the first problem is the error at step 2. Return the first entry that has a problem, as soon as you find it."
```

- hint: The first test asks whether the entry is an error. The second asks whether this tool call's content is already in `seen`.
- hint: `if entry["kind"] == "error":` and `if entry["content"] in seen:`

> success: Step 2. Look one step earlier for the cause: the model asked for `C-130`, not `C-103`. The lookup failed, and the model answered "owes nothing" from no data at all. The repeated read at step 5 is a second fault, but it did not cause the wrong answer.

## recap

You made the agent loop keep a **trace**: one entry per step, with its number, kind, content and token estimate. `format_step` prints it so that a person can read it, and `first_problem` finds the first error or repeated tool call, which is where the search for a cause starts. Look one step before it, too: the error in yesterday's run came from a wrong id in the request before. And run it on every trace, not only on the runs somebody complains about. Rosa noticed one wrong answer; most of them nobody notices.

Real systems trace in the same way, with more in each entry: the time each step took, the exact token counts that the API reports, the full input of every model call, and an id that ties the steps of one run together. The traces are written to a log or a tracing service, not printed, and you search them when something goes wrong. Two cautions: a trace holds everything the agent saw, customer data included, so keep it as safe as the data itself. And an answer that hides an error, like "owes nothing" here, is a fault of the agent to fix, in the prompt or in the code, once the trace has shown it to you.

Next: a trace explains one run. Tests check many runs at once, every time you change the agent.
