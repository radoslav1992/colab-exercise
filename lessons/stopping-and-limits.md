---
title: Stopping and limits
summary: A loop that a model drives can run for ever. Give it a step limit, catch repeated calls, and report how far it got.
minutes: 8
level: Intermediate
concepts: step limit, repeated calls, stop reasons
---

The loop from the last lesson ends when the model answers. Nothing makes the model answer. A model can get stuck: it asks for a tool, reads the result, and asks for the same tool again. With `while True`, your program then runs until someone stops it, and with a real model every round costs time and money.

So the program sets the limits, not the model. In this lesson you give the agent a **step limit**, make it report how many steps it used, and make it notice a model that repeats itself, so that it can stop early.

The setup holds the pieces from the earlier lessons, and two stand-ins. `model` is the one you know: fixed rules, written for this lesson so that it runs in your browser. `stubborn_model` is new. It never answers: whatever the conversation holds, it asks for the stock of backpacks once more. A real agent calls a real language model in their place, and the limits you write stay the same.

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
    return str(TOOLS[name](**args))

def request(tool, args):
    return json.dumps({"tool": tool, "args": args})

def model(messages):
    """A stand-in for a language model: a few fixed rules, written for this lesson."""
    question, results = "", []
    for m in messages:
        if m["role"] == "user":
            question, results = m["content"].lower(), []
        if m["role"] == "tool":
            results.append(str(m["content"]))
    found = re.search(r"\b(notebook|pen|backpack|ruler)s?\b", question)
    count = re.search(r"\d+", question)
    if not found:
        return "Hello. Ask me about prices and stock at the Paper Corner."
    item = found.group(1)
    if results and results[-1].startswith("Error"):
        return "Sorry, I could not find that out."
    if "stock" in question:
        if not results:
            return request("get_stock", {"item": item})
        return f"We have {results[0]} {item}s in stock."
    if not results:
        return request("get_price", {"item": item})
    if count and len(results) == 1:
        return request("calculator", {"expression": f"{count.group()} * {results[0]}"})
    if count:
        return f"{count.group()} {item}s cost {results[1]}."
    return f"One {item} costs {results[0]}."

def stubborn_model(messages):
    """A stand-in that is stuck: it asks for the same tool call every time."""
    return request("get_stock", {"item": "backpack"})
```

## step: max-steps

Replace `while True` with a loop that can only go round so many times. One **step** is one call of the model. `for step in range(1, max_steps + 1):` counts the steps from 1 to `max_steps`, and then the loop is over.

When that happens the model has not answered, and the function must say so. Return a clear sentence. Do not return `None`, and do not pass off the last tool result as an answer.

`run_agent` has two new parameters. `max_steps` is the limit. `model` is the model to call, so that you can hand in `stubborn_model`. Left out, it is the usual `model`.

Write the `for` line, and the `return` after the loop: the text `f"Stopped: step limit of {max_steps} reached."`.

```python starter
def run_agent(question, max_steps=5, model=model):
    messages = start(question)
    for step in ...:
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1]
        result = run_tool(parsed[1], parsed[2])
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
    return ...

print(run_agent("How much do 3 notebooks cost?"))
print(run_agent("Are there backpacks in stock?", model=stubborn_model))
```

```python solution
def run_agent(question, max_steps=5, model=model):
    messages = start(question)
    for step in range(1, max_steps + 1):
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1]
        result = run_tool(parsed[1], parsed[2])
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
    return f"Stopped: step limit of {max_steps} reached."

print(run_agent("How much do 3 notebooks cost?"))
print(run_agent("Are there backpacks in stock?", model=stubborn_model))
```

```python check
_need("run_agent")
assert callable(run_agent), "`run_agent` should be a function, as in the starter."
_calls = []
def _counting(messages):
    _calls.append(len(messages))
    return stubborn_model(messages)
def _quiet(*args, **kwargs):
    try:
        return run_agent(*args, **kwargs)
    except Exception as _err:
        return _err
_out = _quiet("Are there backpacks in stock?", model=_counting)
assert not isinstance(_out, Exception), f"`run_agent` stopped with an error: {_out!r}. Keep the starter's parameters, `max_steps=5` and `model=model`, and write `for step in range(1, max_steps + 1):`."
assert len(_calls) == 5, f"With a model that never answers and the usual limit of 5, the model should be called 5 times. It was called {len(_calls)} times. Write `for step in range(1, max_steps + 1):`."
assert isinstance(_out, str), "When the limit is reached, `run_agent` should return a sentence, not `None`: `return f\"Stopped: step limit of {max_steps} reached.\"`."
assert _out.startswith("Stopped"), "The sentence for a reached limit should start with \"Stopped\": `return f\"Stopped: step limit of {max_steps} reached.\"`."
_calls.clear()
_out = _quiet("Are there backpacks in stock?", max_steps=2, model=_counting)
assert len(_calls) == 2 and isinstance(_out, str) and _out.startswith("Stopped"), "`run_agent` should use its `max_steps`: with `max_steps=2` the model is called twice, and then the function reports that it stopped."
assert "2" in _out, "The sentence should name the limit that was reached. Use `{max_steps}` in the f-string."
assert _quiet("How much do 3 notebooks cost?") == "3 notebooks cost 13.50.", "A question the model can answer within the limit should still get its answer. Keep the starter's lines inside the loop."
assert _quiet("How much do 3 notebooks cost?", max_steps=3) == "3 notebooks cost 13.50.", "With `max_steps=3` there is room for three calls of the model, which is enough for two tools and an answer. Count with `range(1, max_steps + 1)`."
```

- hint: `range(1, max_steps + 1)` gives the numbers from 1 to `max_steps`. The `return` after the loop is only reached when no answer was returned inside it.
- hint: `for step in range(1, max_steps + 1):` and, as the last line, `return f"Stopped: step limit of {max_steps} reached."`

> success: The first question gets its answer as before. The stubborn model gets five tries and then the program ends the run, with a sentence that says what happened.

## step: steps-used

Whoever calls the agent wants to know how much work a run was: to show it, to log it, to see when something is going wrong. Make `run_agent` return two things, the text and the number of steps used.

`return a, b` returns a tuple of two values, and `x, y = f()` takes it apart again. For an answer, the number is `step`, the step in which the answer came. At the limit, it is `max_steps`.

```python starter
def run_agent(question, max_steps=5, model=model):
    messages = start(question)
    for step in range(1, max_steps + 1):
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1], ...
        result = run_tool(parsed[1], parsed[2])
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
    return f"Stopped: step limit of {max_steps} reached.", ...

answer, steps = run_agent("How much do 3 notebooks cost?")
print(answer, "| steps:", steps)
print(run_agent("Hello"))
print(run_agent("Are there backpacks in stock?", model=stubborn_model))
```

```python solution
def run_agent(question, max_steps=5, model=model):
    messages = start(question)
    for step in range(1, max_steps + 1):
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1], step
        result = run_tool(parsed[1], parsed[2])
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
    return f"Stopped: step limit of {max_steps} reached.", max_steps

answer, steps = run_agent("How much do 3 notebooks cost?")
print(answer, "| steps:", steps)
print(run_agent("Hello"))
print(run_agent("Are there backpacks in stock?", model=stubborn_model))
```

```python check
_need("run_agent", "answer", "steps")
def _quiet(*args, **kwargs):
    try:
        return run_agent(*args, **kwargs)
    except Exception as _err:
        return _err
_out = _quiet("How much do 3 notebooks cost?")
assert not isinstance(_out, Exception), f"`run_agent` stopped with an error: {_out!r}. Keep the starter's lines and fill in the two gaps."
assert isinstance(_out, tuple) and len(_out) == 2, "`run_agent` should return two values now, the text and the number of steps: `return parsed[1], step`."
assert isinstance(_out[1], int), "The second value should be a whole number: `step` for an answer, `max_steps` at the limit."
assert _out == ("3 notebooks cost 13.50.", 3), "\"How much do 3 notebooks cost?\" takes two tool calls and an answer: `run_agent` should return `(\"3 notebooks cost 13.50.\", 3)`. Return `parsed[1], step`."
assert _quiet("Hello")[1] == 1, "An answer in the first reply is one step: `run_agent(\"Hello\")` should end with 1. Return `step`, which counts from 1."
assert _quiet("How many pens are in stock?") == ("We have 250 pens in stock.", 2), "One tool call and an answer are two steps."
_out = _quiet("Are there backpacks in stock?", model=stubborn_model)
assert isinstance(_out, tuple) and len(_out) == 2 and isinstance(_out[0], str) and _out[0].startswith("Stopped"), "At the limit, `run_agent` should return two values as well: the sentence that starts with \"Stopped\", and `max_steps`."
assert _out[1] == 5, "At the limit, the number of steps used is the limit: `return f\"Stopped: step limit of {max_steps} reached.\", max_steps`."
assert _quiet("Are there backpacks in stock?", max_steps=2, model=stubborn_model)[1] == 2, "At the limit, return `max_steps` as the second value, not a fixed number."
assert (answer, steps) == _quiet("How much do 3 notebooks cost?"), "Keep the starter's line `answer, steps = run_agent(\"How much do 3 notebooks cost?\")`."
```

- hint: Inside the loop the variable `step` holds the number of the current step. After the loop, all `max_steps` steps have been used.
- hint: `return parsed[1], step` and `return f"Stopped: step limit of {max_steps} reached.", max_steps`

> success: Three steps for the notebooks: two tool calls and the answer. One step for "Hello". Five for the stubborn model, which is every step it was allowed.

## step: right-size

How large should the limit be? Too large, and a stuck model wastes many steps. Too small, and the agent is cut off in the middle of honest work.

The starter runs the same question with limits from 1 to 4. Read the output, then set `needed` to the smallest limit that still gives an answer. You can type the number, or let the agent tell you: the second value that `run_agent(question)` returns is the number of steps it used.

```python starter
question = "How much do 3 notebooks cost?"
for limit in range(1, 5):
    print(limit, run_agent(question, max_steps=limit))
needed = ...
```

```python solution
question = "How much do 3 notebooks cost?"
for limit in range(1, 5):
    print(limit, run_agent(question, max_steps=limit))
needed = run_agent(question)[1]
```

```python check
_need("needed")
assert isinstance(needed, int) and not isinstance(needed, bool), "`needed` should be a whole number: the smallest limit in the output that gives an answer and not \"Stopped\"."
assert needed != 2, "With a limit of 2 the agent is stopped after the second tool request, before the model can answer. Look at the output again."
assert needed == 3, "`needed` should be 3: two steps that end in a tool call, and a third in which the model answers. You can also write `needed = run_agent(question)[1]`."
```

- hint: Find the first line of the output that does not say "Stopped".
- hint: `needed = 3`, or `needed = run_agent(question)[1]`

> success: With a limit of 2, the agent had the price and the total and was stopped before it could say so. Set a limit well above what your usual questions need. It is a safety net, not a target.

## step: same-call

The stubborn model used all five steps to ask for the same thing five times. The program can see that much sooner. In this shop a tool gives the same result every time, so a second identical call can teach the model nothing.

Remember every call the agent has made in `seen`, a list of `(name, args)` pairs. Before running a tool, test whether the same pair is in the list already: `call in seen`. If it is, stop at once.

The starter has the bookkeeping. Write the test.

```python starter
def run_agent(question, max_steps=5, model=model):
    messages = start(question)
    seen = []
    for step in range(1, max_steps + 1):
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1], step
        call = (parsed[1], parsed[2])
        if ...:
            return "Stopped: the model asked for the same tool call twice.", step
        seen.append(call)
        result = run_tool(parsed[1], parsed[2])
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
    return f"Stopped: step limit of {max_steps} reached.", max_steps

early = run_agent("Are there backpacks in stock?", model=stubborn_model)
print(early)
print(run_agent("How much do 3 notebooks cost?"))
```

```python solution
def run_agent(question, max_steps=5, model=model):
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

early = run_agent("Are there backpacks in stock?", model=stubborn_model)
print(early)
print(run_agent("How much do 3 notebooks cost?"))
```

```python check
_need("run_agent", "early")
_calls = []
def _counting(messages):
    _calls.append(len(messages))
    return stubborn_model(messages)
_items = ["notebook", "pen", "backpack", "ruler"]
def _curious(messages):
    return request("get_stock", {"item": _items[(len(messages) // 2 - 1) % 4]})
def _quiet(*args, **kwargs):
    try:
        return run_agent(*args, **kwargs)
    except Exception as _err:
        return _err
_out = _quiet("Are there backpacks in stock?", model=_counting)
assert not isinstance(_out, Exception), f"`run_agent` stopped with an error: {_out!r}. Keep the starter's lines and replace the gap with a test: `if call in seen:`."
assert isinstance(_out, tuple) and len(_out) == 2, "`run_agent` should still return two values, the text and the number of steps. Keep the starter's `return` lines."
assert len(_calls) == 2, f"With the stubborn model, the agent should stop at the second request, after 2 calls of the model. It made {len(_calls)}. Test `if call in seen:` before the tool runs."
assert _out == ("Stopped: the model asked for the same tool call twice.", 2), "A repeated call should end the run in step 2 with the starter's sentence. Keep that `return` line as it is."
assert _quiet("How much do 3 notebooks cost?") == ("3 notebooks cost 13.50.", 3), "Two different calls are not a repeat: \"How much do 3 notebooks cost?\" should still be answered in 3 steps. The test is `call in seen`, and `seen.append(call)` comes after it."
assert _quiet("How many pens are in stock?") == ("We have 250 pens in stock.", 2), "A question with one tool call should still be answered. Test `call in seen` before `seen.append(call)`."
_out = _quiet("What is in stock?", max_steps=4, model=_curious)
assert _out == ("Stopped: step limit of 4 reached.", 4), "The same tool with different arguments is not a repeat. Compare the whole pair of name and arguments: `call in seen`."
assert early == _quiet("Are there backpacks in stock?", model=stubborn_model), "Keep the starter's line `early = run_agent(\"Are there backpacks in stock?\", model=stubborn_model)`."
```

- hint: `seen` is a list, and `x in some_list` is `True` when the list holds something equal to `x`.
- hint: `if call in seen:`

> success: Stopped in step 2, not in step 5, and the sentence says why. The honest question is not touched: its two calls are different.

## recap

An agent's loop needs an end that does not depend on the model:

```python
def run_agent(question, max_steps=5, model=model):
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

Three things make it safe to leave alone. The **step limit** ends every run. The check for **repeated calls** ends a stuck run early. And when the agent stops, it **says so**, in words that cannot be mistaken for an answer, with the number of steps it used.

Real agents add limits of the same kind for time and for cost, since a real model is paid for by the amount of text it reads and writes. The rule for repeats needs more thought there: a tool that reads a clock or checks whether a delivery has arrived may well be called twice. In this shop, where every lookup gives the same result, twice is always once too many.

Next: the tools themselves go wrong. What the agent does when a tool raises an error.
