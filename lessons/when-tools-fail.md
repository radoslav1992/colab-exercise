---
title: When tools fail
summary: Tools raise errors and models ask for tools that do not exist. Return every error as text, and let the model try again.
minutes: 9
level: Intermediate
concepts: exceptions, try and except, error messages, recovery
---

So far every tool call has worked. Real ones do not always. A tool raises an error because it cannot read its input, or because it is asked about something that is not there. The model asks for a tool that does not exist, or calls a real one with the wrong argument names. In the agent you have built, any of these raises an exception, the exception stops the whole run, and the customer gets nothing.

The repair is one change of mind: **an error is a result too**. `run_tool` catches the exception and returns it as text. The text goes into the conversation like any other result, the model reads it, and it can try again with a correct call, or tell the customer that it cannot help.

In this lesson you make `run_tool` catch errors, give an unknown tool name a message that lists the real tools, and watch the agent recover. The setup holds the agent from the last lessons, with its step limit and its check for repeats. Its `run_tool` is still the trusting one from the lesson on reading replies.

`model` is a stand-in with fixed rules, written for this lesson so that it runs in your browser. It is careless on purpose: it writes `x` for times, and it asks for the stock tool under the name `check_stock`. Real models make mistakes of this kind now and then, however good the system message is. Like a real model, the stand-in reads the results that come back, and it tries again when an error tells it how. A real agent calls a real language model at that line, and the rest of your code stays the same.

```python setup
import json
import re

# The Paper Corner, a small stationery shop.
PRICES = {"notebook": 4.50, "pen": 1.20, "backpack": 32.00, "ruler": 0.80}
STOCK = {"notebook": 40, "pen": 250, "backpack": 3, "ruler": 0}

def get_price(item):
    """Price of one item. Argument: item, for example "pen"."""
    return f"{PRICES[item]:.2f}"

def get_stock(item):
    """Number of one item in stock. Argument: item, for example "pen"."""
    return str(STOCK[item])

def calculator(expression):
    """Result of a sum. Argument: expression, for example "3 * 4.50"."""
    if "**" in expression or not re.fullmatch(r"[0-9+\-*/(). ]+", expression):
        raise ValueError("only numbers and + - * / ( ) are allowed")
    return f"{eval(expression):.2f}"

TOOLS = {"get_price": get_price, "get_stock": get_stock, "calculator": calculator}

SYSTEM = "You are the assistant of the Paper Corner. To use a tool, reply with JSON such as\n"
SYSTEM += '{"tool": "get_price", "args": {"item": "pen"}}\nYour tools:\n'
SYSTEM += "\n".join(f"- {name}: {tool.__doc__}" for name, tool in TOOLS.items())

def start(question):
    return [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]

def parse_reply(text):
    """("tool", name, args) for a tool request, ("answer", text) for anything else."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return ("answer", text)
    if not isinstance(data, dict) or "tool" not in data:
        return ("answer", text)
    args = data.get("args", {})
    return ("tool", data["tool"], args if isinstance(args, dict) else {})

def run_tool(name, args):
    """The trusting version from the earlier lessons. This lesson repairs it."""
    return str(TOOLS[name](**args))

def request(tool, args):
    return json.dumps({"tool": tool, "args": args})

def model(messages):
    """A stand-in for a language model: a few fixed rules, written for this lesson.
    It makes two careless mistakes, and it reads the errors that come back."""
    question, results = "", []
    for m in messages:
        if m["role"] == "user":
            question, results = m["content"].lower(), []
        if m["role"] == "tool":
            results.append(str(m["content"]))
    found = re.search(r"\b(?:a|an|many|\d+) ([a-z]+?)s?\b", question)
    count = re.search(r"\d+", question)
    if not found:
        return "Hello. Ask me about prices and stock at the Paper Corner."
    item = found.group(1)
    last = results[-1] if results else ""
    failed = last.startswith("Error")
    if "stock" in question:
        if not results:
            return request("check_stock", {"item": item})   # a mistake: there is no such tool
        if failed and "get_stock" in last:
            return request("get_stock", {"item": item})     # the right name, read in the error
        if failed:
            return f"Sorry, I could not find out how many {item}s we have."
        return f"We have {last} {item}s in stock."
    if not results:
        return request("get_price", {"item": item})
    if results[0].startswith("Error"):
        return f"Sorry, I could not find a price for {item}s."
    if not count:
        return f"One {item} costs {results[0]}."
    if len(results) == 1:
        return request("calculator", {"expression": f"{count.group()} x {results[0]}"})   # a mistake: x
    if failed and "*" in last:
        return request("calculator", {"expression": f"{count.group()} * {results[0]}"})   # repaired
    if failed:
        return "Sorry, I could not work out the total."
    return f"{count.group()} {item}s cost {last}."

def run_agent(question, max_steps=5, model=model):
    """The agent from the last lesson. It prints each tool call, so that you can watch."""
    messages = start(question)
    seen = []
    for step in range(1, max_steps + 1):
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1], step
        call = (parsed[1], parsed[2])
        if call in seen:
            return "Stopped: the model asked for the same tool call twice.", step
        seen.append(call)
        result = run_tool(parsed[1], parsed[2])
        print("  tool:", parsed[1], parsed[2], "->", result)
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
    return f"Stopped: step limit of {max_steps} reached.", max_steps
```

## step: catch

See the problem first. Ask the agent what 3 notebooks cost. The stand-in looks up the price, then asks the calculator for `3 x 4.50`, and the calculator raises a `ValueError`. Nothing catches it, so it travels up through `run_tool` and `run_agent`, and the run stops.

Python catches an exception with `try` and `except`. The code under `try:` runs. If it raises, Python jumps to `except Exception as err:`, and `err` is the exception. Two things in it are useful: `{err}` in an f-string is its message, and `type(err).__name__` is the name of its kind.

```python
try:
    int("ten")
except Exception as err:
    print(type(err).__name__)   # ValueError
    print(err)                  # invalid literal for int() with base 10: 'ten'
```

The starter runs the agent under `try`. In the `except` part, make `message` a line of text in this form, built from `err`:

```text
Error: ValueError: only numbers and + - * / ( ) are allowed
```

```python starter
try:
    run_agent("How much do 3 notebooks cost?")
except Exception as err:
    message = ...
print(message)
```

```python solution
try:
    run_agent("How much do 3 notebooks cost?")
except Exception as err:
    message = f"Error: {type(err).__name__}: {err}"
print(message)
```

```python check
_need("message")
assert isinstance(message, str), "`message` should be a line of text built from `err`: `f\"Error: {type(err).__name__}: {err}\"`."
assert message.startswith("Error"), "`message` should start with \"Error\", so that nobody can take it for a result: `f\"Error: {type(err).__name__}: {err}\"`."
assert "only numbers" in message, "`message` should hold the error's own message, which says what went wrong. Put `{err}` in the f-string."
assert "ValueError" in message, "`message` should name the kind of error too: put `{type(err).__name__}` in the f-string."
```

- hint: Inside an f-string, `{err}` gives the message and `{type(err).__name__}` gives the kind, here `ValueError`.
- hint: `message = f"Error: {type(err).__name__}: {err}"`

> success: The run still stopped after one tool call, but now your program holds the error instead of falling over. Read the message: it says exactly what the calculator accepts. A model could use that, if it got to read it.

## step: errors-as-results

Catching the error outside the agent is too late: the run is over and the conversation is lost. Catch it inside `run_tool`, the one place where every tool is called. When the tool raises, return the text you built in the last step **as the result**. The loop then puts it into the conversation, with the role `"tool"`, like any other result.

One `except Exception` covers the three ways a call goes wrong, and the starter tries each one:

1. the tool raises an error of its own, as the calculator does for `x`;
2. the tool is asked about something that is not there: `PRICES["umbrella"]` raises a `KeyError`;
3. the model gets an argument name wrong: a function called with a keyword it does not have raises a `TypeError`.

Fill in the `return` of the `except` part.

```python starter
def run_tool(name, args):
    try:
        return str(TOOLS[name](**args))
    except Exception as err:
        return ...

bad_calls = [
    ("calculator", {"expression": "3 x 4.50"}),
    ("get_price", {"item": "umbrella"}),
    ("get_price", {"name": "pen"}),
]
outcomes = [run_tool(name, args) for name, args in bad_calls]
for line in outcomes:
    print(line)
```

```python solution
def run_tool(name, args):
    try:
        return str(TOOLS[name](**args))
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

bad_calls = [
    ("calculator", {"expression": "3 x 4.50"}),
    ("get_price", {"item": "umbrella"}),
    ("get_price", {"name": "pen"}),
]
outcomes = [run_tool(name, args) for name, args in bad_calls]
for line in outcomes:
    print(line)
```

```python check
_need("run_tool", "outcomes")
assert callable(run_tool), "`run_tool` should be a function: `def run_tool(name, args):`."
def _quiet(f, *args):
    try:
        return f(*args)
    except Exception as _err:
        return _err
_out = _quiet(run_tool, "calculator", {"expression": "3 x 4.50"})
assert not isinstance(_out, Exception), f"`run_tool` still raises: {_out!r}. Call the tool under `try:` and return the error as text under `except Exception as err:`."
assert isinstance(_out, str), "When the tool raises, `run_tool` should return a string: `return f\"Error: {type(err).__name__}: {err}\"`."
assert _out.startswith("Error"), "An error should come back as text that starts with \"Error\", so that the model can tell it from a result: `f\"Error: {type(err).__name__}: {err}\"`."
assert "only numbers" in _out and "ValueError" in _out, "The text should hold the kind of error and its message: `f\"Error: {type(err).__name__}: {err}\"`."
_out = _quiet(run_tool, "get_price", {"item": "umbrella"})
assert isinstance(_out, str) and _out.startswith("Error") and "umbrella" in _out and "KeyError" in _out, "An item that is not in `PRICES` should give an error as text too, such as `Error: KeyError: 'umbrella'`."
_out = _quiet(run_tool, "get_price", {"name": "pen"})
assert isinstance(_out, str) and _out.startswith("Error") and "name" in _out, "A wrong argument name should give an error as text that names the argument. Catch every kind with `except Exception as err:`."
def _till():
    raise RuntimeError("the till is closed")
TOOLS["_till"] = _till
try:
    _out = _quiet(run_tool, "_till", {})
finally:
    del TOOLS["_till"]
assert isinstance(_out, str) and "the till is closed" in _out, "`run_tool` should catch an error from any tool, whatever its kind and message: `except Exception as err:` with `{err}` in the text."
assert run_tool("get_price", {"item": "notebook"}) == "4.50" and run_tool("get_stock", {"item": "pen"}) == "250", "A call that works should still return the tool's result. Keep `return str(TOOLS[name](**args))` under `try:`."
assert outcomes == [run_tool(name, args) for name, args in bad_calls], "Keep the starter's lines that fill `outcomes`."
```

- hint: The same f-string as in the step before, now after `return`.
- hint: `return f"Error: {type(err).__name__}: {err}"`

> success: Three errors, three lines of text, and no crash. The last one even names the argument that was wrong: `get_price() got an unexpected keyword argument 'name'`.

## step: recover

Ask the agent the question from the first step again. This time the calculator's error becomes a result, and the model reads it. Keep the two values that `run_agent` returns in `answer` and `steps`.

The starter also asks about an umbrella, which the shop does not sell. The `tool:` lines show each call and its result as it happens.

```python starter
answer, steps = ...
print(answer, "| steps:", steps)
print()
print(run_agent("How much is an umbrella?"))
```

```python solution
answer, steps = run_agent("How much do 3 notebooks cost?")
print(answer, "| steps:", steps)
print()
print(run_agent("How much is an umbrella?"))
```

```python check
_need("answer", "steps")
assert isinstance(answer, str) and isinstance(steps, int), "`run_agent` returns two values, the text and the number of steps: `answer, steps = run_agent(\"How much do 3 notebooks cost?\")`."
assert "notebook" in answer and steps > 1, "Ask the agent the question from the first step: `answer, steps = run_agent(\"How much do 3 notebooks cost?\")`."
assert answer == "3 notebooks cost 13.50.", f"The agent should recover and answer \"3 notebooks cost 13.50.\", but it said {answer!r}. Check that `run_tool` returns the error's own message, with `{{err}}` in it."
assert (answer, steps) == ("3 notebooks cost 13.50.", 4), "`answer` and `steps` should be what `run_agent(\"How much do 3 notebooks cost?\")` returns."
```

- hint: The same call as in the first step, with two names on the left of the `=`.
- hint: `answer, steps = run_agent("How much do 3 notebooks cost?")`

> success: The model asked for `3 x 4.50`, read that only `+ - * / ( )` are allowed, and asked again with `3 * 4.50`: four steps instead of a crash. For the umbrella there is nothing to repair, so it says sorry. Either way the customer gets a sentence.

## step: unknown-tool

One mistake is left. Ask about stock and the stand-in asks for a tool called `check_stock`. There is none, so `TOOLS[name]` raises a `KeyError`, and your `run_tool` returns `Error: KeyError: 'check_stock'`. That tells the model the name is wrong, but not what the right one is, and it gives up.

Test for an unknown name before calling anything, and answer with a message that lists the real tools. `", ".join(...)` on a dictionary joins its keys: `" / ".join({"a": 1, "b": 2})` is `"a / b"`. Fill in `names`, the names in `TOOLS` joined with `", "`, and return this:

```text
Error: there is no tool called check_stock. The tools are: get_price, get_stock, calculator.
```

The starter asks the same stock question before and after the change.

```python starter
print("before:", run_agent("How many pens are in stock?"))

def run_tool(name, args):
    if name not in TOOLS:
        names = ...
        return ...
    try:
        return str(TOOLS[name](**args))
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

unknown = run_tool("check_stock", {"item": "pen"})
print(unknown)
print("after:", run_agent("How many pens are in stock?"))
```

```python solution
print("before:", run_agent("How many pens are in stock?"))

def run_tool(name, args):
    if name not in TOOLS:
        names = ", ".join(TOOLS)
        return f"Error: there is no tool called {name}. The tools are: {names}."
    try:
        return str(TOOLS[name](**args))
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

unknown = run_tool("check_stock", {"item": "pen"})
print(unknown)
print("after:", run_agent("How many pens are in stock?"))
```

```python check
_need("run_tool", "unknown")
assert callable(run_tool), "`run_tool` should be a function, as in the starter."
def _quiet(f, *args):
    try:
        return f(*args)
    except Exception as _err:
        return _err
_out = _quiet(run_tool, "check_stock", {"item": "pen"})
assert not isinstance(_out, Exception), f"`run_tool` stopped with an error: {_out!r}. Keep the starter's lines and fill in the two gaps."
assert isinstance(_out, str), "For an unknown name, `run_tool` should return a line of text: `return f\"Error: there is no tool called {name}. The tools are: {names}.\"`."
assert _out.startswith("Error"), "The text for an unknown name should start with \"Error\", like every other error."
assert "check_stock" in _out, "The text should say which name is unknown: put `{name}` in it."
assert all(n in _out for n in TOOLS), "The text should list every real tool: `names = \", \".join(TOOLS)`, and `{names}` in the f-string."
TOOLS["get_colour"] = lambda item: "blue"
try:
    _new = _quiet(run_tool, "colour", {"item": "pen"})
finally:
    del TOOLS["get_colour"]
assert isinstance(_new, str) and "get_colour" in _new, "The list should be made from `TOOLS`, so that a tool added later is listed too: `names = \", \".join(TOOLS)`."
assert _quiet(run_tool, "get_price", {"item": "pen"}) == "1.20", "A tool that exists should still run. Keep the `try` part of the starter."
_bad = _quiet(run_tool, "calculator", {"expression": "3 x 4.50"})
assert isinstance(_bad, str) and _bad.startswith("Error") and "only numbers" in _bad, "Errors raised inside a tool should still come back as text. Keep the starter's `try` and `except` lines."
assert unknown == _quiet(run_tool, "check_stock", {"item": "pen"}), "Keep the starter's line `unknown = run_tool(\"check_stock\", {\"item\": \"pen\"})`."
```

- hint: `", ".join(TOOLS)` gives `"get_price, get_stock, calculator"`. Put `{name}` and `{names}` into the f-string.
- hint: `names = ", ".join(TOOLS)` and `return f"Error: there is no tool called {name}. The tools are: {names}."`

> success: Before: one failed call and an apology, in 2 steps. After: the model reads the list, finds `get_stock` in it and asks again, and the customer learns that there are 250 pens, in 3 steps. A good error message says what is wrong **and** what would be right.

## step: every-question

Test the finished agent the way you would before letting it serve customers: give it a handful of questions, and look at every answer.

Complete the loop: for each question, call the agent and keep its two values in `text` and `steps`. The starter adds them to `report` and prints them.

```python starter
questions = [
    "How many pens are in stock?",
    "How many umbrellas are in stock?",
    "How much do 2 backpacks cost?",
    "How much is a ruler?",
]
report = []
for q in questions:
    print(q)
    text, steps = ...
    report.append((text, steps))
    print("->", text, f"({steps} steps)")
    print()
```

```python solution
questions = [
    "How many pens are in stock?",
    "How many umbrellas are in stock?",
    "How much do 2 backpacks cost?",
    "How much is a ruler?",
]
report = []
for q in questions:
    print(q)
    text, steps = run_agent(q)
    report.append((text, steps))
    print("->", text, f"({steps} steps)")
    print()
```

```python check
_need("questions", "report")
assert isinstance(report, list) and len(report) == len(questions), "`report` should hold one entry for each question. Keep the starter's loop and its `report.append((text, steps))`."
assert all(isinstance(r, tuple) and len(r) == 2 for r in report), "Each entry of `report` should be the two values the agent returns: `text, steps = run_agent(q)`."
assert report == [run_agent(q) for q in questions], "Each entry should be the agent's answer to that question: `text, steps = run_agent(q)`."
assert not any(t.startswith("Stopped") for t, s in report), "No question should hit a limit. Check that `run_tool` is the one from the step before."
```

- hint: Inside the loop, `q` is the question. Give it to the agent.
- hint: `text, steps = run_agent(q)`

> success: Four questions, four sentences, no crash. Three runs met an error on the way. The pens and the backpacks recovered, in 3 and 4 steps. The umbrellas got past the wrong tool name, then hit a `KeyError`, because the shop has none, and the agent said sorry. The ruler went straight through in 2 steps.

## recap

This is the whole agent, apart from the tools themselves and the model:

```python
TOOLS = {"get_price": get_price, "get_stock": get_stock, "calculator": calculator}

SYSTEM = "You are the assistant of the Paper Corner. To use a tool, reply with JSON such as\n"
SYSTEM += '{"tool": "get_price", "args": {"item": "pen"}}\nYour tools:\n'
SYSTEM += "\n".join(f"- {name}: {tool.__doc__}" for name, tool in TOOLS.items())

def start(question):
    return [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]

def parse_reply(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return ("answer", text)
    if not isinstance(data, dict) or "tool" not in data:
        return ("answer", text)
    args = data.get("args", {})
    return ("tool", data["tool"], args if isinstance(args, dict) else {})

def run_tool(name, args):
    if name not in TOOLS:
        names = ", ".join(TOOLS)
        return f"Error: there is no tool called {name}. The tools are: {names}."
    try:
        return str(TOOLS[name](**args))
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

def run_agent(question, max_steps=5):
    messages = start(question)
    seen = []
    for step in range(1, max_steps + 1):
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1], step
        call = (parsed[1], parsed[2])
        if call in seen:
            return "Stopped: the model asked for the same tool call twice.", step
        seen.append(call)
        result = run_tool(parsed[1], parsed[2])
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
    return f"Stopped: step limit of {max_steps} reached.", max_steps
```

About 40 lines. A tool that raises, an unknown tool name and a wrong argument all come back as text that starts with "Error", and the model reads it like any other result. A model that keeps failing still stops: every retry is a step, and a repeated call ends the run.

To make it a real agent, replace `model` with a call to a chat service. Nothing else changes. With a real model, the errors matter even more: it will make mistakes that no stand-in rule foresees, and the error text is all it has to correct them. Write that text for the model as you wrote the docstrings: say what went wrong and what would be right. Keep passwords, file paths and other internal details out of it, because everything in the conversation is sent to the model.

You have built an agent from nothing: tools, a registry, a system message, a careful reader for replies, a loop, limits, and errors it survives. Give it tools of your own and it can serve a different shop.

Next: the track "Agents that remember and plan", where the agent keeps a memory across questions and plans its work before it starts.
