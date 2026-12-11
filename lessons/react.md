---
title: Thinking before acting
summary: Let the agent write a short thought before each action, read its replies line by line, and keep a trace you can debug.
minutes: 10
level: Intermediate
concepts: ReAct, thought, observation, trace, debugging
---

The agent loop you know reads a reply as either a tool request or an answer. It does not tell you why the model asked for that tool. When the answer comes out wrong, you see the result and nothing of the reasoning behind it.

A simple change helps. Ask the model to write one short **thought** before each step, and then either an **action** (a tool request) or its **final** answer. The tool's result, the **observation**, goes back into the conversation, and the model writes its next thought. The pattern is called **ReAct**, from "reasoning and acting", after a research paper of 2022. A reply looks like this:

```text
Thought: I need the details of order A102.
Action: {"tool": "find_order", "args": {"number": "A102"}}
```

In this lesson you read replies of that form, run the loop with them, and keep every thought, action and observation in a **trace**. Then a customer gets a wrong answer, and you use the trace to find out why. The shop is Juniper Tea again. `model` is a stand-in: fixed rules that react to the messages, written for this lesson so that it runs in your browser. A real agent calls a real language model at that line, and nothing else in your code changes. `run_tool` is finished: it runs a tool request and turns any failure into a string that starts with `Error`.

```python setup
import json
import re

# Juniper Tea, a small tea shop.
ORDERS = {
    "A102": {"item": "three tins of green tea", "arrives": "Thursday"},
    "A215": {"item": "a cast-iron teapot", "arrives": "Monday"},
    "A307": {"item": "a bag of rooibos", "arrives": "Wednesday"},
}

def find_order(number):
    """Look up one order. Argument: number, for example "A102"."""
    if number not in ORDERS:
        return f"No order {number}."
    order = ORDERS[number]
    return f"Order {number}: {order['item']}, arrives {order['arrives']}."

TOOLS = {"find_order": find_order}

SYSTEM = """You are the support helper of Juniper Tea, a small tea shop.
Reply in two lines. First "Thought:" and what you think. Then either "Action:"
and a tool request in JSON, or "Final:" and your answer to the customer.
Your tool: find_order(number) looks up an order."""

def run_tool(action):
    """Run a request such as {"tool": "find_order", "args": {"number": "A102"}}."""
    if not isinstance(action, dict) or action.get("tool") not in TOOLS:
        return "Error: unknown tool."
    try:
        return str(TOOLS[action["tool"]](**action.get("args", {})))
    except Exception as error:
        return f"Error: {error}"

def model(messages):
    """A stand-in for a language model that writes a thought before every step."""
    question, seen = "", []
    for m in messages:
        if m["role"] == "user":
            question, seen = m["content"], []
        elif m["role"] == "tool":
            seen.append(m["content"])
    numbers = re.findall(r"\b[Aa]\d{3}\b", question)
    if not numbers:
        return "Thought: The customer gives no order number.\nFinal: Which order do you mean?"
    if len(seen) < len(numbers):
        number = numbers[len(seen)]
        request = json.dumps({"tool": "find_order", "args": {"number": number}})
        return f"Thought: I need the details of order {number}.\nAction: {request}"
    thought, parts = "I have looked up every order.", []
    for number, observation in zip(numbers, seen):
        found = re.match(r"Order (\w+): .+, arrives (\w+)\.", observation)
        if found:
            parts.append(f"order {found.group(1)} arrives on {found.group(2)}")
        else:
            thought = f"The tool has no order {number}, so that order does not exist."
            parts.append(f"I cannot find order {number}")
    final = " and ".join(parts)
    return f"Thought: {thought}\nFinal: {final[0].upper() + final[1:]}."
```

## step: read-a-line

A ReAct reply is text with labelled lines. Start with a helper that finds one of them.

Write `field(text, label)`. It goes through the lines of `text` and, for the first line that starts with the label and a colon, returns the rest of that line without the spaces around it. When no line starts that way, it returns `None`. Three string tools do the work:

```python
line = "Price: 4.50"
line.startswith("Price:")      # True
line[len("Price:"):]           # " 4.50"
line[len("Price:"):].strip()   # "4.50"
```

The starter asks the model a first question and prints its reply, then the three fields.

```python starter
def field(text, label):
    start = label + ":"
    for line in text.splitlines():
        if ...:
            return ...
    return None

messages = [
    {"role": "system", "content": SYSTEM},
    {"role": "user", "content": "When does order A102 arrive?"},
]
reply = model(messages)
print(reply)
print("---")
print(field(reply, "Thought"))
print(field(reply, "Action"))
print(field(reply, "Final"))
```

```python solution
def field(text, label):
    start = label + ":"
    for line in text.splitlines():
        if line.startswith(start):
            return line[len(start):].strip()
    return None

messages = [
    {"role": "system", "content": SYSTEM},
    {"role": "user", "content": "When does order A102 arrive?"},
]
reply = model(messages)
print(reply)
print("---")
print(field(reply, "Thought"))
print(field(reply, "Action"))
print(field(reply, "Final"))
```

```python check
_need("field")
assert callable(field), "`field` should be a function: `def field(text, label):`."
_text = "Thought: look it up\nAction: {\"tool\": \"x\"}"
_r = field(_text, "Thought")
assert isinstance(_r, str), "`field` should return the text after the label, a string: `return line[len(start):].strip()`."
assert _r == "look it up", f"For the line `Thought: look it up`, `field(text, \"Thought\")` should give `\"look it up\"`, not `{_r!r}`. Cut the label off and strip the spaces: `line[len(start):].strip()`."
assert field(_text, "Action") == "{\"tool\": \"x\"}", "`field` should find the label on any line, not only on the first. Test each line with `line.startswith(start)`."
assert field("Thought: x\nFinal:   Monday.  ", "Final") == "Monday.", "Strip the spaces around the text with `.strip()`."
assert field(_text, "Final") is None, "When no line starts with the label, `field` should return `None`. Keep the last line of the starter."
assert field("Thought: the Final: line comes later", "Final") is None, "Only a line that STARTS with the label counts: `if line.startswith(start):`."
```

- hint: The test is `line.startswith(start)`. What is left of the line is `line[len(start):]`.
- hint: `if line.startswith(start):` and `return line[len(start):].strip()`

> success: The model wrote a thought and an action, and no final answer yet. `field` gives you each part on its own, and `None` for the part that is missing.

## step: parse-react

Now read a whole reply into a dictionary with three entries:

- `"thought"`: the text of the Thought line;
- `"action"`: the Action line read as JSON, a dictionary such as `{"tool": "find_order", "args": {"number": "A102"}}`, or `None`;
- `"final"`: the text of the Final line, or `None`.

`json.loads` turns JSON text into a dictionary: `json.loads('{"a": 1}')` is `{"a": 1}`. A model can write JSON that is broken, such as a number without its quotes. Then `json.loads` raises `json.JSONDecodeError`. The starter catches it and leaves the action at `None`, so that the loop can tell the model instead of stopping with an error.

```python starter
def parse_react(text):
    action = None
    line = field(text, "Action")
    if line is not None:
        try:
            action = ...
        except json.JSONDecodeError:
            pass
    return {"thought": ..., "action": action, "final": field(text, "Final")}

print(parse_react(reply))
print(parse_react("Thought: I know this one.\nFinal: The shop is closed on Sunday."))
print(parse_react('Thought: I will look.\nAction: {"tool": "find_order", "args": {"number": A102}}'))
```

```python solution
def parse_react(text):
    action = None
    line = field(text, "Action")
    if line is not None:
        try:
            action = json.loads(line)
        except json.JSONDecodeError:
            pass
    return {"thought": field(text, "Thought"), "action": action, "final": field(text, "Final")}

print(parse_react(reply))
print(parse_react("Thought: I know this one.\nFinal: The shop is closed on Sunday."))
print(parse_react('Thought: I will look.\nAction: {"tool": "find_order", "args": {"number": A102}}'))
```

```python check
_need("parse_react")
assert callable(parse_react), "`parse_react` should be a function: `def parse_react(text):`."
_p = parse_react("Thought: Look it up.\nAction: {\"tool\": \"find_order\", \"args\": {\"number\": \"A307\"}}")
assert isinstance(_p, dict), "`parse_react` should return the dictionary in the last line of the starter."
assert _p.get("thought") == "Look it up.", "`\"thought\"` should be the text of the Thought line: `field(text, \"Thought\")`."
assert _p.get("action") == {"tool": "find_order", "args": {"number": "A307"}}, "`\"action\"` should be the Action line read as JSON, a dictionary: `action = json.loads(line)`."
assert _p.get("final") is None, "This reply has no Final line, so `\"final\"` should be `None`. Keep `field(text, \"Final\")` from the starter."
_q = parse_react("Thought: Easy.\nFinal: We are closed on Sunday.")
assert _q.get("final") == "We are closed on Sunday." and _q.get("action") is None and _q.get("thought") == "Easy.", "For a reply with a Final line, `\"final\"` should hold the answer and `\"action\"` should be `None`."
_bad = parse_react("Thought: Hm.\nAction: {\"tool\": find_order}")
assert _bad.get("action") is None and _bad.get("thought") == "Hm.", "When the Action line is not valid JSON, `\"action\"` should stay `None`. Call `json.loads(line)` inside the `try` of the starter."
```

- hint: The Action line is in `line`. The thought comes from `field`, like the final answer.
- hint: `action = json.loads(line)` and `"thought": field(text, "Thought")`

> success: Three replies, three shapes: an action, a final answer, and an action that could not be read. The last one is `None`, and nothing crashed.

## step: trace

Now the loop. It is the loop from the first track, with two changes. Each reply is read with `parse_react`. And every step goes into a list, the **trace**: the dictionary from `parse_react`, with the observation added under `"observation"` once the tool has run.

Add the step to the trace as soon as it is read, before the `if`, so that the trace also holds the step with the final answer. The trace holds the dictionary itself, not a copy, so an observation you put into `step` afterwards shows up in the trace too.

```python starter
def run_react(question, max_steps=5):
    messages = [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": question},
    ]
    trace = []
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        step = parse_react(reply)
        ...
        if step["final"] is not None:
            return step["final"], trace
        if step["action"] is None:
            observation = "Error: end your reply with an Action line or a Final line."
        else:
            observation = run_tool(step["action"])
        ...
        messages.append({"role": "tool", "content": observation})
    return "Stopped: too many steps.", trace

answer, trace = run_react("When do my orders A102 and A215 arrive?")
print(answer)
for step in trace:
    print(step)
```

```python solution
def run_react(question, max_steps=5):
    messages = [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": question},
    ]
    trace = []
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        step = parse_react(reply)
        trace.append(step)
        if step["final"] is not None:
            return step["final"], trace
        if step["action"] is None:
            observation = "Error: end your reply with an Action line or a Final line."
        else:
            observation = run_tool(step["action"])
        step["observation"] = observation
        messages.append({"role": "tool", "content": observation})
    return "Stopped: too many steps.", trace

answer, trace = run_react("When do my orders A102 and A215 arrive?")
print(answer)
for step in trace:
    print(step)
```

```python check
_need("run_react")
assert callable(run_react), "`run_react` should be a function: `def run_react(question, max_steps=5):`."
_out = run_react("When does order A307 arrive?")
assert isinstance(_out, tuple) and len(_out) == 2, "`run_react` should return two things, the answer and the trace. Keep the `return` lines of the starter."
_a, _t = _out
assert _a == "Order A307 arrives on Wednesday.", "The answer to \"When does order A307 arrive?\" should be \"Order A307 arrives on Wednesday.\". Keep the lines of the starter around the two gaps."
assert isinstance(_t, list) and len(_t) == 2, "For one order the trace should hold 2 steps: the action and the final answer. Right after `parse_react`, add the step: `trace.append(step)`."
assert all(isinstance(s, dict) for s in _t) and _t[0].get("action") == {"tool": "find_order", "args": {"number": "A307"}}, "Each entry of the trace should be the dictionary from `parse_react`. Append `step` itself."
assert _t[0].get("observation") == "Order A307: a bag of rooibos, arrives Wednesday.", "An action step should also hold what the tool returned. After the tool has run: `step[\"observation\"] = observation`."
assert _t[1].get("final") == _a, "The last entry of the trace should be the step with the final answer. Append the step before the `if` that returns."
assert isinstance(trace, list) and len(trace) == 3, "`trace` should be the trace for the two orders of the starter: three steps."
```

- hint: One gap adds `step` to `trace`. The other puts `observation` into `step` under the key `"observation"`.
- hint: `trace.append(step)` and `step["observation"] = observation`

> success: Three steps: two actions, each with its observation, and the final answer. Every decision the model made is in the trace, with the reason it gave.

## step: show-trace

A list of dictionaries is hard to read. Write `show_trace(trace)`, which turns a trace into text with one numbered block per step:

```text
1. Thought: I need the details of order A307.
   Action: {"tool": "find_order", "args": {"number": "A307"}}
   Observation: Order A307: a bag of rooibos, arrives Wednesday.
2. Thought: I have looked up every order.
   Final: Order A307 arrives on Wednesday.
```

The starter writes the Thought and Final lines. Add the two lines of an action step. `json.dumps` turns the action back into JSON text, and an action that could not be read, `None`, into `null`. `enumerate(trace, start=1)` counts the steps from 1.

```python starter
def show_trace(trace):
    lines = []
    for number, step in enumerate(trace, start=1):
        lines.append(f"{number}. Thought: {step['thought']}")
        if step["final"] is not None:
            lines.append(f"   Final: {step['final']}")
        else:
            ...
    return "\n".join(lines)

print(show_trace(trace))
```

```python solution
def show_trace(trace):
    lines = []
    for number, step in enumerate(trace, start=1):
        lines.append(f"{number}. Thought: {step['thought']}")
        if step["final"] is not None:
            lines.append(f"   Final: {step['final']}")
        else:
            lines.append(f"   Action: {json.dumps(step['action'])}")
            lines.append(f"   Observation: {step['observation']}")
    return "\n".join(lines)

print(show_trace(trace))
```

```python check
_need("show_trace")
assert callable(show_trace), "`show_trace` should be a function: `def show_trace(trace):`."
_t = [
    {"thought": "Look it up.", "action": {"tool": "find_order", "args": {"number": "A307"}}, "final": None, "observation": "Order A307: a bag of rooibos, arrives Wednesday."},
    {"thought": "Done.", "action": None, "final": "Order A307 arrives on Wednesday."},
]
_s = show_trace(_t)
assert isinstance(_s, str), "`show_trace` should return one string. Keep `return \"\\n\".join(lines)` from the starter."
_lines = [_l.strip() for _l in _s.splitlines()]
assert len(_lines) == 5, f"A trace with one action and one final answer should give 5 lines, not {len(_lines)}. For an action step, append two lines: the action and the observation."
assert _lines[1] == "Action: {\"tool\": \"find_order\", \"args\": {\"number\": \"A307\"}}", "The line after the thought should be the action as JSON: `lines.append(f\"   Action: {json.dumps(step['action'])}\")`."
assert _lines[2] == "Observation: Order A307: a bag of rooibos, arrives Wednesday.", "Then comes the observation: `lines.append(f\"   Observation: {step['observation']}\")`."
try:
    _n = show_trace([{"thought": "Hm.", "action": None, "final": None, "observation": "Error: end your reply with an Action line or a Final line."}])
except Exception:
    _n = ""
assert "Action: null" in _n, "A step whose action could not be read should show `Action: null`. Write the action with `json.dumps(step['action'])`."
```

- hint: In the `else`, append two strings to `lines`: one for the action, one for the observation. Indent them with three spaces, like the Final line.
- hint: `lines.append(f"   Action: {json.dumps(step['action'])}")` and `lines.append(f"   Observation: {step['observation']}")`

> success: Now the trace reads like a log: what the model thought, what it did, what it saw, step by step.

## step: debug

A customer writes: "Hello, when does my order a215 arrive?" Run the starter as it is first. The agent answers "I cannot find order a215.", yet order A215 is in `ORDERS`. The answer alone does not say what went wrong. Read step 1 of the trace, one line at a time:

- The thought, "I need the details of order a215.", is right.
- The action asks for `"a215"`, written the way the customer typed it. That is reasonable.
- The observation says `No order a215.` This is where it breaks. `find_order` looks the number up exactly as it is given, and the keys of `ORDERS` are in capitals.

In step 2 the model believed the tool. Its thought, "so that order does not exist", is wrong, but it follows from what it was told.

Fix the tool, not the prompt: a tool should accept the forms of its input that a model is likely to send. Fill in the first line of the new `find_order`. It turns the number into capitals without spaces around it: `" b7 ".strip().upper()` is `"B7"`. The starter then registers the new tool and asks again. The new answer goes into `fixed`.

```python starter
answer, trace = run_react("Hello, when does my order a215 arrive?")
print(answer)
print(show_trace(trace))
print()

def find_order(number):
    ...  # the number in capitals, without spaces around it
    if number not in ORDERS:
        return f"No order {number}."
    order = ORDERS[number]
    return f"Order {number}: {order['item']}, arrives {order['arrives']}."

TOOLS["find_order"] = find_order
fixed, trace = run_react("Hello, when does my order a215 arrive?")
print(fixed)
print(show_trace(trace))
```

```python solution
answer, trace = run_react("Hello, when does my order a215 arrive?")
print(answer)
print(show_trace(trace))
print()

def find_order(number):
    number = number.strip().upper()
    if number not in ORDERS:
        return f"No order {number}."
    order = ORDERS[number]
    return f"Order {number}: {order['item']}, arrives {order['arrives']}."

TOOLS["find_order"] = find_order
fixed, trace = run_react("Hello, when does my order a215 arrive?")
print(fixed)
print(show_trace(trace))
```

```python check
_need("fixed")
_tool = TOOLS.get("find_order")
assert callable(_tool), "Register the new tool under its name: `TOOLS[\"find_order\"] = find_order`."
_r = _tool(number="a307")
assert isinstance(_r, str) and "Wednesday" in _r, f"The tool in `TOOLS` should find order a307 written in small letters, but it returns {_r!r}. Start `find_order` with `number = number.strip().upper()`."
assert "Thursday" in _tool(number=" A102 "), "Spaces around the number should not matter either: `number = number.strip().upper()`."
assert _tool(number="B999") == "No order B999.", "A number that is not in `ORDERS` should still give `No order B999.`. Keep the rest of the function from the starter."
assert fixed == "Order A215 arrives on Monday.", "`fixed` should be the agent's new answer to the customer. Keep the last lines of the starter."
```

- hint: The first line of the function gives `number` a new value, made from the old one with `.strip()` and `.upper()`.
- hint: `number = number.strip().upper()`

> success: The same question and the same model, one new line in a tool, and the answer is right: "Order A215 arrives on Monday." The trace showed which of the three lines to look at.

## recap

You gave the agent a voice you can read:

- replies in the **ReAct** form: a thought, then an action or a final answer;
- `field` and `parse_react`, which read such a reply and survive broken JSON;
- a loop that keeps a **trace** of every thought, action and observation;
- `show_trace`, which prints it, and a bug that only the trace could show.

The habit carries over to every agent: when an answer is wrong, read the trace and find the first line that is wrong. Was the thought wrong, the action, or the observation? Often the model reasoned well about something false.

Real systems differ. Many chat services today have their own fields for tool requests and for the model's reasoning, so you parse less text by hand, but the trace is kept the same way. And a thought is text the model wrote, not a view of how it computed. It can sound right and still not be the reason for the action, so compare it with what the agent actually did.

Next: a task with several parts, where the agent first makes a plan and then works through it step by step.
