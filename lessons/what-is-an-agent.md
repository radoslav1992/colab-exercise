---
title: What is an agent?
summary: A model that can only write text asks for a tool, and your program runs it. Walk one full round by hand.
minutes: 7
level: Beginner
concepts: agent, tool request, tool result, JSON
---

A chat model does one thing: it reads a conversation and writes text. It cannot open your stock list, and it is not reliable at arithmetic. Ask it how many notebooks are left in your shop and, on its own, it can only guess.

An **agent** is a model with two additions: **tools**, which are ordinary functions that your program can run, and a loop. The model reads the conversation and either answers or asks for a tool. Your program runs the tool and puts the result into the conversation. Then the model reads again.

In this lesson you are the loop. You make each move yourself, one at a time, for the assistant of the Paper Corner, a small stationery shop. You need two things from before: a conversation is a list of `{"role": ..., "content": ...}` dictionaries, and `model(messages)` returns the model's reply as a string.

The `model` below is a stand-in: a short function with fixed rules, written for this lesson so that it runs in your browser. A real agent calls a real language model at that line, and nothing else in your code changes.

```python setup
import json
import re

# The Paper Corner, a small stationery shop.
PRICES = {"notebook": 4.50, "pen": 1.20, "backpack": 32.00, "ruler": 0.80}
STOCK = {"notebook": 40, "pen": 250, "backpack": 3, "ruler": 0}

def get_price(item):
    return f"{PRICES[item]:.2f}"

def get_stock(item):
    return str(STOCK[item])

def model(messages):
    """A stand-in for a language model: a few fixed rules, written for this lesson."""
    question, results = "", []
    for m in messages:
        if m["role"] == "user":
            question, results = m["content"].lower(), []
        if m["role"] == "tool":
            results.append(str(m["content"]))
    found = re.search(r"\b(notebook|pen|backpack|ruler)s?\b", question)
    if not found:
        return "Hello. I am the assistant of the Paper Corner. Ask me about prices and stock."
    item = found.group(1)
    tool = "get_stock" if "stock" in question else "get_price"
    if not results:
        return json.dumps({"tool": tool, "args": {"item": item}})
    if tool == "get_stock":
        return f"We have {results[-1]} {item}s in stock."
    return f"One {item} costs {results[-1]}."
```

## step: chat

Start with what a model can do alone. The conversation has one message, from the user. Call `model(messages)` and keep its reply in `greeting`.

```python starter
messages = [{"role": "user", "content": "Hello, who are you?"}]
greeting = ...
print(greeting)
```

```python solution
messages = [{"role": "user", "content": "Hello, who are you?"}]
greeting = model(messages)
print(greeting)
```

```python check
_need("messages", "greeting")
assert isinstance(greeting, str), "`greeting` should be the model's reply, a string: `greeting = model(messages)`."
assert isinstance(messages, list) and messages and all(isinstance(m, dict) for m in messages), "Keep `messages` as it is in the starter: a list with one dictionary."
assert greeting == model(messages), "`greeting` should be what the model replies to `messages`: `greeting = model(messages)`."
```

- hint: The model is a function. Give it the whole conversation.
- hint: `greeting = model(messages)`

> success: Plain text. A greeting needs no facts, so the model answers by itself.

## step: tool-request

Now ask something the model cannot know: how many notebooks are on the shelf. That number is in `STOCK`, in your program. The model has never seen it.

Build `messages`, a list with one user message whose content is `question`. The starter then sends it to the model.

```python starter
question = "How many notebooks are in stock?"
messages = ...
reply = model(messages)
print(reply)
```

```python solution
question = "How many notebooks are in stock?"
messages = [{"role": "user", "content": question}]
reply = model(messages)
print(reply)
```

```python check
_need("question", "messages", "reply")
assert isinstance(messages, list) and len(messages) == 1 and isinstance(messages[0], dict), "`messages` should be a list with one dictionary: `[{\"role\": \"user\", \"content\": question}]`."
assert messages[0] == {"role": "user", "content": question}, "The one message should have the role \"user\" and `question` as its content: `{\"role\": \"user\", \"content\": question}`."
assert isinstance(reply, str) and reply == model(messages), "Keep the line `reply = model(messages)` from the starter."
assert '"get_stock"' in reply, "For this lesson the question should be about the stock of an item. Keep the `question` from the starter."
```

- hint: One dictionary with two keys, `"role"` and `"content"`, inside a list.
- hint: `messages = [{"role": "user", "content": question}]`

> success: No answer this time. The reply is a **tool request**: JSON that names a tool, `get_stock`, and the arguments to call it with. The model was told in advance that this tool exists. The next lesson shows how.

## step: parse

The request is still one string. To use it, your program has to read it. `json.loads(text)` turns JSON text into Python objects: here, a dictionary with the keys `"tool"` and `"args"`.

Parse `reply` into `request`.

```python starter
request = ...
print(request["tool"])
print(request["args"])
```

```python solution
request = json.loads(reply)
print(request["tool"])
print(request["args"])
```

```python check
_need("request")
assert isinstance(request, dict), "`request` should be a dictionary. `json.loads(reply)` makes one from the text."
assert request == json.loads(reply), "`request` should be the parsed reply: `request = json.loads(reply)`."
```

- hint: `json.loads` takes a string and gives back what the JSON describes.
- hint: `request = json.loads(reply)`

> success: Two parts: the name of the tool, and a dictionary of arguments for it.

## step: run-the-tool

Nothing has been looked up yet. The model only wrote text, and it has no way to reach `STOCK`. **Running the tool is your program's job.**

The request names `get_stock`. That is an ordinary Python function from the setup. Call it with the item from the request and keep what it returns in `result`.

```python starter
item = request["args"]["item"]
result = ...
print(result)
```

```python solution
item = request["args"]["item"]
result = get_stock(item)
print(result)
```

```python check
_need("request", "result")
assert isinstance(result, str), "`result` should be what the tool returns, a string: `result = get_stock(item)`."
assert result == get_stock(request["args"]["item"]), "`result` should be the stock of the item in the request: `result = get_stock(item)`."
```

- hint: `get_stock` takes the name of an item and returns the number in stock as text.
- hint: `result = get_stock(item)`

> success: The number comes from your data, through your function. The model has not seen it yet.

## step: send-it-back

The model learns the result the only way it learns anything: by reading the conversation. Two messages are added, in this order:

1. the model's own request, with the role `"assistant"`, so that the conversation shows what it asked for;
2. the tool's result, with the role `"tool"`.

The first is written for you. Append the second.

```python starter
messages = [{"role": "user", "content": question}]
messages.append({"role": "assistant", "content": reply})
messages.append(...)
for m in messages:
    print(m)
```

```python solution
messages = [{"role": "user", "content": question}]
messages.append({"role": "assistant", "content": reply})
messages.append({"role": "tool", "content": result})
for m in messages:
    print(m)
```

```python check
_need("messages", "reply", "result")
assert isinstance(messages, list) and len(messages) == 3, "`messages` should have three entries now: the question, the model's request and the tool's result. Append one dictionary for the result."
assert all(isinstance(m, dict) for m in messages), "Every entry of `messages` should be a dictionary: `messages.append({\"role\": \"tool\", \"content\": result})`."
assert messages[0] == {"role": "user", "content": question}, "Keep the first line of the starter: the conversation starts with the user's question."
assert messages[1] == {"role": "assistant", "content": reply}, "The second message should be the model's request: `{\"role\": \"assistant\", \"content\": reply}`."
assert messages[2].get("role") == "tool", "The result goes back with the role \"tool\": `{\"role\": \"tool\", \"content\": result}`."
assert messages[2].get("content") == result, "The content of the tool message should be `result`, the text the tool returned."
```

- hint: The new message is a dictionary like the others. Its role is `"tool"` and its content is `result`.
- hint: `messages.append({"role": "tool", "content": result})`

> success: Three messages: a question, a request, a result. Everything the model needs is now in the conversation.

## step: answer

Call the model once more, with the longer conversation. Keep the reply in `answer`.

```python starter
answer = ...
print(answer)
```

```python solution
answer = model(messages)
print(answer)
```

```python check
_need("answer", "messages", "result")
assert isinstance(answer, str), "`answer` should be the model's reply, a string: `answer = model(messages)`."
assert answer == model(messages), "`answer` should be the reply to the whole conversation, with the tool result in it: `answer = model(messages)`."
assert result in answer, "The answer should contain the tool's result. Run the step before this one again, then this one."
```

- hint: The same call as in the first step. Only the conversation has changed.
- hint: `answer = model(messages)`

> success: "We have 40 notebooks in stock." Plain text again, and this time it is a fact from your data, not a guess.

## recap

You walked one round of an agent by hand:

1. call the model with the conversation;
2. the reply is a **tool request**, so parse it;
3. run the tool, which is an ordinary function in **your** program;
4. append the request and the result to the conversation;
5. call the model again, and it answers.

That is the whole idea. An **agent** is a model, plus tools, plus a loop that repeats these moves until the model answers. The model decides *what* to ask for. The program does everything else, so the program also decides what the model is allowed to do.

The stand-in follows a handful of rules. A real model reads descriptions of the tools and decides for itself when one is needed, and many chat services return a tool request in a field of its own instead of as JSON in the text. The moves stay the same.

Next: keep the tools in one dictionary, call them by name, and tell the model that they exist.
