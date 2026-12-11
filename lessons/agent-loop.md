---
title: The agent loop
summary: Call the model, run the tool it asks for, send the result back, and repeat until it answers. Write the loop that is an agent.
minutes: 9
level: Intermediate
concepts: agent loop, conversation, tool results
---

You have every part of an agent: tools in a registry, a system message that describes them, `parse_reply` to read what the model sends, and `run_tool` to carry a request out. What is missing is the thing that keeps them going without you: the **loop**.

The loop is short. Call the model. If the reply is an answer, return it. If it is a tool request, run the tool, add the request and the result to the conversation, and go round again. How many times it goes round is not written anywhere in your code. The model decides, one reply at a time.

In this lesson you write that loop as `run_agent(question)` and try it on a question that takes two tools, one after the other. The setup holds finished versions of what the earlier lessons built.

`model` is a stand-in with fixed rules, written for this lesson so that it runs in your browser. It can do one more thing than before: asked what several items cost, it looks up the price and then asks for the calculator. Like a real chat service, it refuses a conversation that is out of order. A real agent calls a real language model at that line, and the loop stays the same.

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
        if m["role"] not in ("system", "user", "assistant", "tool"):
            raise ValueError(f"unknown role {m['role']!r}")
        if m["role"] == "user":
            question, results = m["content"].lower(), []
        if m["role"] == "tool":
            results.append(str(m["content"]))
    if messages and messages[-1]["role"] == "assistant":
        raise ValueError('the last message is from the assistant: after a tool request, append the result with the role "tool"')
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
```

## step: start

Every run of the agent begins with a new conversation of two messages: the system message, with the text in `SYSTEM`, and the user's question.

Write `start(question)`, which returns that list. The first message is there. Add the second.

(The stand-in knows its three tools without being told, so it does not read the system message. A real model has nothing else to go on.)

```python starter
def start(question):
    return [
        {"role": "system", "content": SYSTEM},
        ...,
    ]

for m in start("How many pens are in stock?"):
    print(m["role"], "|", m["content"][:60])
```

```python solution
def start(question):
    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": question},
    ]

for m in start("How many pens are in stock?"):
    print(m["role"], "|", m["content"][:60])
```

```python check
_need("start")
assert callable(start), "`start` should be a function: `def start(question):`."
_out = start("How much is a ruler?")
assert isinstance(_out, list) and len(_out) == 2, "`start` should return a list of two messages: the system message and the user's question."
assert _out[0] == {"role": "system", "content": SYSTEM}, "Keep the first message as it is in the starter: the role \"system\" and the content `SYSTEM`."
assert isinstance(_out[1], dict) and _out[1].get("role") == "user", "The second message should have the role \"user\": `{\"role\": \"user\", \"content\": question}`."
assert _out[1].get("content") == "How much is a ruler?", "The content of the user message should be the `question` that was passed in."
assert start("a") is not start("a"), "`start` should build a new list every time it is called."
```

- hint: The second message is a dictionary with the role `"user"` and the question as its content.
- hint: `{"role": "user", "content": question},`

> success: Two messages. Everything the loop does from here is adding to this list.

## step: one-turn

Before the loop, one turn of it by hand. The starter calls the model, parses the reply and runs the tool. Finish the turn: append two messages to the conversation, **in this order**.

1. The model's request: role `"assistant"`, content `reply`.
2. The tool's result: role `"tool"`, content `result`.

The order matters. The model reads the conversation from the top, and a result makes sense only after the request it belongs to.

```python starter
messages = start("How much do 3 notebooks cost?")
reply = model(messages)
parsed = parse_reply(reply)
result = run_tool(parsed[1], parsed[2])
messages.append(...)
messages.append(...)
for m in messages[1:]:
    print(m)
```

```python solution
messages = start("How much do 3 notebooks cost?")
reply = model(messages)
parsed = parse_reply(reply)
result = run_tool(parsed[1], parsed[2])
messages.append({"role": "assistant", "content": reply})
messages.append({"role": "tool", "content": result})
for m in messages[1:]:
    print(m)
```

```python check
_need("messages", "reply", "result")
assert isinstance(messages, list) and len(messages) == 4, "`messages` should have four entries now: system, user, the model's request and the tool's result. Append exactly two."
assert all(isinstance(m, dict) for m in messages), "Every entry of `messages` should be a dictionary with a \"role\" and a \"content\"."
assert [m.get("role") for m in messages] == ["system", "user", "assistant", "tool"], "The roles should be system, user, assistant, tool, in that order. Append the assistant's request first, then the tool's result."
assert messages[2].get("content") == reply, "The assistant message should hold the model's reply as it came: `{\"role\": \"assistant\", \"content\": reply}`."
assert messages[3].get("content") == result, "The tool message should hold the result: `{\"role\": \"tool\", \"content\": result}`."
```

- hint: Both are dictionaries with a `"role"` and a `"content"`. The request goes in first.
- hint: `messages.append({"role": "assistant", "content": reply})` and then `messages.append({"role": "tool", "content": result})`

> success: The model asked for `get_price`, and the conversation now holds the request and the price, `4.50`. The question was about three notebooks, though.

## step: second-request

The turn is done. Is the agent done? Ask the model: call it again with the conversation as it is now, and keep the reply in `reply2`.

```python starter
reply2 = ...
print(reply2)
print(parse_reply(reply2)[0])
```

```python solution
reply2 = model(messages)
print(reply2)
print(parse_reply(reply2)[0])
```

```python check
_need("reply2", "messages")
assert isinstance(reply2, str), "`reply2` should be the model's reply, a string: `reply2 = model(messages)`."
assert reply2 == model(messages), "`reply2` should be the reply to the conversation so far: `reply2 = model(messages)`."
assert parse_reply(reply2)[0] == "tool", "The second reply should be another tool request. Run the step before this one again, so that `messages` holds one request and one result, then run this one."
```

- hint: The same call as before. The conversation is longer now.
- hint: `reply2 = model(messages)`

> success: Not an answer: a second request, this time for the calculator, with the price it has read from the conversation. You could not have known that in advance, and neither can your program. That is why an agent needs a loop and not a fixed list of steps.

## step: loop

Now the loop. `while True:` repeats until a `return` leaves the function. Each time round:

- call the model and parse the reply;
- if it is an answer, return the text, which is `parsed[1]`;
- otherwise run the tool and append the two messages, as you did by hand.

The frame is in the starter. Fill in the three gaps. The `print` shows each tool call as it happens.

```python starter
def run_agent(question):
    messages = start(question)
    while True:
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return ...
        result = run_tool(parsed[1], parsed[2])
        print("tool:", parsed[1], parsed[2], "->", result)
        messages.append(...)
        messages.append(...)

print(run_agent("How many pens are in stock?"))
```

```python solution
def run_agent(question):
    messages = start(question)
    while True:
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1]
        result = run_tool(parsed[1], parsed[2])
        print("tool:", parsed[1], parsed[2], "->", result)
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})

print(run_agent("How many pens are in stock?"))
```

```python check
_need("run_agent")
assert callable(run_agent), "`run_agent` should be a function: `def run_agent(question):`."
_seen = []
_real = model
def model(messages):
    _seen.append([dict(m) for m in messages])
    return _real(messages)
try:
    _out = run_agent("How many pens are in stock?")
except Exception as _err:
    _out = _err
finally:
    model = _real
assert not isinstance(_out, Exception), f"`run_agent(\"How many pens are in stock?\")` stopped with an error: {_out!r}. Compare your three lines with the ones you wrote by hand in the step `one-turn`."
assert _out is not None, "`run_agent` returns nothing. When the reply is an answer, return its text: `return parsed[1]`."
assert _out == "We have 250 pens in stock.", "`run_agent(\"How many pens are in stock?\")` should return the model's answer, \"We have 250 pens in stock.\": `return parsed[1]`."
assert len(_seen) == 2, "For this question the model should be called twice: once for the request, and once with the result. Keep the starter's frame."
assert [m.get("role") for m in _seen[1]] == ["system", "user", "assistant", "tool"], "After a tool call the conversation should be system, user, assistant, tool. Append the request, then the result."
assert _seen[1][2].get("content") == '{"tool": "get_stock", "args": {"item": "pen"}}', "The assistant message should hold the model's reply as it came: `{\"role\": \"assistant\", \"content\": reply}`."
assert _seen[1][3].get("content") == "250", "The tool message should hold the tool's result: `{\"role\": \"tool\", \"content\": result}`."
assert run_agent("Hello") == "Hello. Ask me about prices and stock at the Paper Corner.", "When the first reply is an answer already, `run_agent` should return it without running a tool."
assert run_agent("How much do 3 notebooks cost?") == "3 notebooks cost 13.50.", "`run_agent` should go round as often as the model asks: \"How much do 3 notebooks cost?\" takes two tool calls. Append both messages inside the loop."
```

- hint: The answer is the second entry of `parsed`. The two `append` lines are the ones from the step `one-turn`.
- hint: `return parsed[1]`, then `messages.append({"role": "assistant", "content": reply})` and `messages.append({"role": "tool", "content": result})`

> success: One tool call, then the answer. You did not call the model or the tool yourself this time: the loop did. This function is an agent.

## step: two-calls

Give the agent the question that needed a second request. Ask it what 5 backpacks cost, and keep its answer in `total`.

The stand-in only understands simple questions. Write one like the question about notebooks: a number, then the item.

```python starter
total = ...
print(total)
```

```python solution
total = run_agent("How much do 5 backpacks cost?")
print(total)
```

```python check
_need("total", "run_agent")
assert isinstance(total, str), "`total` should be the agent's answer, a string: `total = run_agent(\"How much do 5 backpacks cost?\")`."
assert "160.00" in total, "`total` should be the answer to a question about 5 backpacks, with the sum 160.00 in it. Try `run_agent(\"How much do 5 backpacks cost?\")`."
assert total == run_agent("How much do 5 backpacks cost?"), "`total` should be what the agent answers: `total = run_agent(\"How much do 5 backpacks cost?\")`."
```

- hint: Call `run_agent` with a question that has the number 5 and the word "backpacks" in it.
- hint: `total = run_agent("How much do 5 backpacks cost?")`

> success: Two tool calls, in an order that makes sense: the price first, then the multiplication with that price in it. Nothing in `run_agent` says so. The model chose each step after reading the result of the one before.

## recap

This is an agent:

```python
def run_agent(question):
    messages = start(question)
    while True:
        reply = model(messages)
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1]
        result = run_tool(parsed[1], parsed[2])
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "tool", "content": result})
```

The model is called again and again on a conversation that grows. Each request and each result is appended, so the model always reads everything that has happened so far. The program never plans. It carries out one request at a time, until the model answers in plain text.

With a real model, only the line `reply = model(messages)` changes: it becomes a call to a chat service. The loop is the same in every agent, however large.

Look at `while True` once more. The loop ends when the model answers. What if it never does?

Next: limits, so that an agent always stops.
