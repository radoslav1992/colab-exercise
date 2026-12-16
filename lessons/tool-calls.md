---
title: Reading the model's reply
summary: A reply can be an answer, a tool request or something broken. Write the code that tells them apart, and runs the tool.
minutes: 9
level: Intermediate
concepts: parsing, validation, tool call, JSON
---

Every turn of an agent starts with the same question: what did the model send? A tool request means "run this and come back". Anything else is the answer for the user. The program has to decide, and it has only a string to go on.

You cannot trust that string. Most replies are plain sentences. Some are correct requests. A few are JSON that is not a request at all, or a request with a brace missing. A program that calls `json.loads` on all of them and hopes will stop with an error in front of a customer.

In this lesson you write the two functions at the centre of every agent: `parse_reply(text)`, which turns any reply into either `("answer", text)` or `("tool", name, args)`, and `run_tool(name, args)`, which carries a request out.

`REPLIES` in the setup holds six replies of the kinds a model sends. `model` is a stand-in with fixed rules, written for this lesson so that it runs in your browser. A real agent calls a real language model there, and the code you write here stays the same.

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

# Six replies of the kinds a model sends.
REPLIES = [
    "We open at nine.",                                         # a plain answer
    '{"tool": "get_price", "args": {"item": "pen"}}',           # a tool request
    '{"tool": "get_stock", "args": {"item": "backpack"}',       # a request with a brace missing
    '{"item": "pen", "price": 1.2}',                            # JSON, but not a request
    "42",                                                       # also JSON: a number
    '{"tool": "calculator"}',                                   # a request without arguments
]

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

## step: try-json

`json.loads` works on JSON and raises an exception on everything else, and most replies are something else. The exception is `json.JSONDecodeError`.

Write `try_json(text)`: it returns what the JSON describes, or `None` when the text is not JSON. Fill in the exception to catch and the value to return.

```python starter
def try_json(text):
    try:
        return json.loads(text)
    except ...:
        return ...

for reply in REPLIES:
    print(repr(try_json(reply)))
```

```python solution
def try_json(text):
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None

for reply in REPLIES:
    print(repr(try_json(reply)))
```

```python check
_need("try_json")
assert callable(try_json), "`try_json` should be a function: `def try_json(text):`."
def _quiet(f, *args):
    try:
        return f(*args)
    except Exception as _err:
        return _err
_out = _quiet(try_json, "We open at nine.")
assert not isinstance(_out, Exception), "`try_json` should not raise for text that is not JSON. Catch the exception: `except json.JSONDecodeError:`."
assert _out is None, "`try_json(\"We open at nine.\")` should be `None`: return `None` in the `except` part."
assert _quiet(try_json, '{"tool": "get_price"') is None, "`try_json` should return `None` for broken JSON too, such as a request with a brace missing."
assert _quiet(try_json, '{"a": [1, 2]}') == {"a": [1, 2]}, "For text that is JSON, `try_json` should return what `json.loads(text)` gives."
assert _quiet(try_json, "42") == 42, "`try_json(\"42\")` should be the number 42: a number on its own is JSON as well."
```

- hint: The exception that `json.loads` raises is called `json.JSONDecodeError`.
- hint: `except json.JSONDecodeError:` and then `return None`

> success: Two replies give `None`: the sentence, and the request with the missing brace. Four are JSON, but look at them: a number and a price record are not tool requests.

## step: is-request

Being JSON is not enough. A tool request is a JSON **object**, which Python reads as a dictionary, **with a `"tool"` key**.

Write `is_request(data)`: `True` for a dictionary that has the key `"tool"`, `False` for everything else. `isinstance(data, dict)` tells you whether `data` is a dictionary. Test that first, and join the two tests with `and`: for `None` or `42` the second test would stop with an error, and `and` does not run it when the first is false.

```python starter
def is_request(data):
    return ...

for reply in REPLIES:
    print(is_request(try_json(reply)), reply)
```

```python solution
def is_request(data):
    return isinstance(data, dict) and "tool" in data

for reply in REPLIES:
    print(is_request(try_json(reply)), reply)
```

```python check
_need("is_request")
assert callable(is_request), "`is_request` should be a function: `def is_request(data):`."
def _quiet(f, *args):
    try:
        return f(*args)
    except Exception as _err:
        return _err
assert _quiet(is_request, {"tool": "get_price", "args": {}}) is True, "`is_request` should be `True` for a dictionary with a \"tool\" key: `isinstance(data, dict) and \"tool\" in data`."
assert _quiet(is_request, {"item": "pen", "price": 1.2}) is False, "A dictionary without a \"tool\" key is not a request. Test `\"tool\" in data`."
assert _quiet(is_request, None) is False, "`is_request(None)` should be `False`, without an error. Test `isinstance(data, dict)` first, then `and \"tool\" in data`."
assert _quiet(is_request, 42) is False, "`is_request(42)` should be `False`, without an error. Test `isinstance(data, dict)` first."
assert _quiet(is_request, ["tool"]) is False and _quiet(is_request, "tool") is False, "A list or a string is not a request, even when it contains \"tool\". Test `isinstance(data, dict)` first."
```

- hint: Two tests joined with `and`: is it a dictionary, and is `"tool"` one of its keys?
- hint: `return isinstance(data, dict) and "tool" in data`

> success: Two of the six are requests. The one with the missing brace is not: it never became a dictionary.

## step: parse-reply

Now the function the agent will call on every reply. `parse_reply(text)` returns a tuple whose first entry says what the reply is:

- `("answer", text)` when the reply is not a request;
- `("tool", name, args)` when it is, with the tool's name and its arguments.

The starter already reads the arguments. `data.get("args", {})` gives an empty dictionary when the model left them out, and the two lines after it replace anything that is not a dictionary. Write the two `return` lines.

```python starter
def parse_reply(text):
    data = try_json(text)
    if not is_request(data):
        return ...
    args = data.get("args", {})
    if not isinstance(args, dict):
        args = {}
    return ...

for reply in REPLIES:
    print(parse_reply(reply))
```

```python solution
def parse_reply(text):
    data = try_json(text)
    if not is_request(data):
        return ("answer", text)
    args = data.get("args", {})
    if not isinstance(args, dict):
        args = {}
    return ("tool", data["tool"], args)

for reply in REPLIES:
    print(parse_reply(reply))
```

```python check
_need("parse_reply")
assert callable(parse_reply), "`parse_reply` should be a function: `def parse_reply(text):`."
def _quiet(f, *args):
    try:
        return f(*args)
    except Exception as _err:
        return _err
_out = _quiet(parse_reply, "We open at nine.")
assert not isinstance(_out, Exception), "`parse_reply` should never raise, whatever the text is. Keep the starter's lines and fill in the two `return` lines."
assert isinstance(_out, tuple), "`parse_reply` should return a tuple, such as `(\"answer\", text)`."
assert _out == ("answer", "We open at nine."), "A plain sentence is an answer: `return (\"answer\", text)`."
assert _quiet(parse_reply, '{"tool": "get_stock", "args": {"item": "ruler"}}') == ("tool", "get_stock", {"item": "ruler"}), "A request should give the tool's name and its arguments: `return (\"tool\", data[\"tool\"], args)`."
assert _quiet(parse_reply, '{"tool": "calculator", "args": {"expression": "2 + 2"}}') == ("tool", "calculator", {"expression": "2 + 2"}), "`parse_reply` should take the name from the reply, whatever the tool is: `data[\"tool\"]`."
assert _quiet(parse_reply, '{"tool": "get_stock", "args": {"item": "backpack"}') == ("answer", '{"tool": "get_stock", "args": {"item": "backpack"}'), "Broken JSON is not a request. It should come back as `(\"answer\", text)`, with the text unchanged."
assert _quiet(parse_reply, '{"item": "pen", "price": 1.2}') == ("answer", '{"item": "pen", "price": 1.2}'), "JSON without a \"tool\" key is an answer, and the answer is the original `text`, not the parsed data."
assert _quiet(parse_reply, "42") == ("answer", "42"), "`parse_reply(\"42\")` should be `(\"answer\", \"42\")`: the original text, a string."
assert _quiet(parse_reply, '{"tool": "calculator"}') == ("tool", "calculator", {}), "A request without arguments should get an empty dictionary: keep the `data.get(\"args\", {})` line and return `args`."
assert _quiet(parse_reply, '{"tool": "get_price", "args": "pen"}') == ("tool", "get_price", {}), "Arguments that are not a dictionary should be replaced by `{}`. Keep the starter's `isinstance(args, dict)` lines and return `args`."
```

- hint: The answer is the text as it came in. The request has three parts: the word `"tool"`, the name in `data["tool"]`, and `args`.
- hint: `return ("answer", text)` and, at the end, `return ("tool", data["tool"], args)`

> success: Six replies in, and every one comes out as a tuple the program can act on. Nothing here can raise an exception, whatever the model sends.

## step: run-tool

A parsed request is a name and a dictionary of arguments. Write `run_tool(name, args)`: it looks the function up in `TOOLS`, calls it with the arguments, and returns the result as a string.

From the last lesson: `TOOLS[name](**args)` calls the tool named `name` with the entries of `args` as named arguments. Wrap the call in `str(...)`, so that the result is text even if a tool returns a number.

```python starter
def run_tool(name, args):
    return ...

print(run_tool("get_price", {"item": "notebook"}))
print(run_tool("calculator", {"expression": "3 * 4.50"}))
```

```python solution
def run_tool(name, args):
    return str(TOOLS[name](**args))

print(run_tool("get_price", {"item": "notebook"}))
print(run_tool("calculator", {"expression": "3 * 4.50"}))
```

```python check
_need("run_tool")
assert callable(run_tool), "`run_tool` should be a function: `def run_tool(name, args):`."
assert run_tool("get_price", {"item": "notebook"}) == "4.50", "`run_tool(\"get_price\", {\"item\": \"notebook\"})` should be \"4.50\": `str(TOOLS[name](**args))`."
assert run_tool("get_stock", {"item": "pen"}) == "250", "`run_tool` should call the tool that `name` names, not always the same one. Look it up: `TOOLS[name]`."
assert run_tool("calculator", {"expression": "2 + 2"}) == "4.00", "`run_tool` should pass the arguments on: `TOOLS[name](**args)`."
TOOLS["_count"] = lambda: len(PRICES)
try:
    _out = run_tool("_count", {})
finally:
    del TOOLS["_count"]
assert _out == "4", "`run_tool` should return a string even when the tool returns a number. Wrap the call: `str(TOOLS[name](**args))`."
```

- hint: Look up, call, convert: `TOOLS[name]`, then `(**args)`, then `str(...)` around it all.
- hint: `return str(TOOLS[name](**args))`

> success: `4.50` and `13.50`. One line carries out any request, for any tool in the registry.

## step: together

Use both functions on a reply from the model. The starter asks a question and gets a reply. Parse the reply into `parsed`, then run the tool it asks for and keep the result in `result`.

`parsed` is a tuple: `parsed[1]` is the name and `parsed[2]` is the dictionary of arguments.

```python starter
messages = [{"role": "user", "content": "How many pens are in stock?"}]
reply = model(messages)
parsed = ...
result = ...
print(parsed)
print(result)
```

```python solution
messages = [{"role": "user", "content": "How many pens are in stock?"}]
reply = model(messages)
parsed = parse_reply(reply)
result = run_tool(parsed[1], parsed[2])
print(parsed)
print(result)
```

```python check
_need("reply", "parsed", "result")
assert isinstance(parsed, tuple) and parsed == parse_reply(reply), "`parsed` should be the parsed reply: `parsed = parse_reply(reply)`."
assert parsed[0] == "tool", "The reply should be a tool request. Keep the question from the starter."
assert isinstance(result, str), "`result` should be what the tool returns, a string: `run_tool(parsed[1], parsed[2])`."
assert result == run_tool(parsed[1], parsed[2]), "`result` should be the result of the tool that the reply asks for: `run_tool(parsed[1], parsed[2])`."
```

- hint: `parse_reply` takes the reply. `run_tool` takes the name and the arguments, which are the second and third entries of `parsed`.
- hint: `parsed = parse_reply(reply)` and `result = run_tool(parsed[1], parsed[2])`

> success: From a string to `250` in two lines, and neither line knows which tool it is running.

## recap

Two functions stand between the model's text and your tools:

```python
def parse_reply(text):
    data = try_json(text)
    if not is_request(data):
        return ("answer", text)
    args = data.get("args", {})
    if not isinstance(args, dict):
        args = {}
    return ("tool", data["tool"], args)

def run_tool(name, args):
    return str(TOOLS[name](**args))
```

`parse_reply` never raises, and it never guesses: a reply is a request only if it is a JSON object with a `"tool"` key. Everything else is passed on as an answer.

That last choice is the simplest one, not the only one. The request with the missing brace was meant as a request, and here the user would get it as an answer. A stricter program tells the model that its reply could not be read and asks again. Real models also wrap JSON in a sentence now and then, which is one reason many chat services deliver tool requests in a field of their own. Wherever the request arrives, the rule you practised holds: check what the model sent before acting on it.

`run_tool` still trusts too much. An unknown name or a wrong argument stops it with an error. That is repaired in the last lesson of this track.

Next: put the two functions in a loop, and the agent runs by itself.
