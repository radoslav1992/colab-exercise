---
title: Tools are functions
summary: Keep an agent's tools in one dictionary, call them by name, and write the text that tells the model they exist.
minutes: 9
level: Intermediate
concepts: tools, registry, keyword arguments, system message
---

In the last lesson you ran the tool yourself, because you could read which function the request meant. A program cannot read. It gets a name, such as `"get_stock"`, and needs the function that belongs to it.

So an agent keeps its tools in a **registry**: a dictionary from each tool's name to the function. A request is then carried out in one line, whatever the tool is.

The model needs the same list in another form. It can only ask for tools it has been told about, in words: the name of each tool, what it does, and which arguments it takes. That text goes into the **system message**, the first message of a conversation, which holds the instructions for the model. You build it from the registry, so that the two can never disagree.

The shop is the Paper Corner again. `model` is a stand-in with fixed rules, written for this lesson so that it runs in your browser. Like a real model, it only asks for a tool that the system message names.

```python setup
import json
import re

# The Paper Corner, a small stationery shop.
PRICES = {"notebook": 4.50, "pen": 1.20, "backpack": 32.00, "ruler": 0.80}
STOCK = {"notebook": 40, "pen": 250, "backpack": 3, "ruler": 0}

def get_price(item):
    """Price of one item. Argument: item, for example "pen"."""
    return f"{PRICES[item]:.2f}"

def calculator(expression):
    """Result of a sum. Argument: expression, for example "3 * 4.50"."""
    # eval runs any Python it is given. The line below lets nothing through but numbers and signs.
    if "**" in expression or not re.fullmatch(r"[0-9+\-*/(). ]+", expression):
        raise ValueError("only numbers and + - * / ( ) are allowed")
    return f"{eval(expression):.2f}"

INSTRUCTIONS = """You are the assistant of the Paper Corner, a small stationery shop.
To use a tool, reply with JSON only, in this form:
{"tool": "get_price", "args": {"item": "pen"}}
When you have what you need, answer in plain text.
Your tools:"""

def model(messages):
    """A stand-in for a language model: a few fixed rules, written for this lesson.
    It only asks for a tool whose name is in the system message."""
    system, question, results = "", "", []
    for m in messages:
        if m["role"] == "system":
            system = m["content"]
        if m["role"] == "user":
            question, results = m["content"].lower(), []
        if m["role"] == "tool":
            results.append(str(m["content"]))
    found = re.search(r"\b(notebook|pen|backpack|ruler)s?\b", question)
    if not found:
        return "Hello. I am the assistant of the Paper Corner."
    item = found.group(1)
    tool = "get_stock" if "stock" in question else "get_price"
    if tool not in system:
        return "I cannot find that out: nobody has told me about a tool for it."
    if not results:
        return json.dumps({"tool": tool, "args": {"item": item}})
    if tool == "get_stock":
        return f"We have {results[-1]} {item}s in stock."
    return f"One {item} costs {results[-1]}."
```

## step: a-tool

A tool is an ordinary function with two habits. It **returns a string**, because its result goes into a conversation, and a conversation is text. And it has a **docstring** that says what it does and what its arguments are. You use the docstring later in this lesson.

`get_price` and `calculator` are in the setup. Write the third tool, `get_stock(item)`: it looks the item up in `STOCK` and returns the number as a string. `str(40)` is `"40"`.

```python starter
def get_stock(item):
    """Number of one item in stock. Argument: item, for example "pen"."""
    return ...

print(get_stock("backpack"))
```

```python solution
def get_stock(item):
    """Number of one item in stock. Argument: item, for example "pen"."""
    return str(STOCK[item])

print(get_stock("backpack"))
```

```python check
_need("get_stock")
assert callable(get_stock), "`get_stock` should be a function: `def get_stock(item):`."
assert get_stock("backpack") is not None, "`get_stock` returns nothing yet. End it with `return str(STOCK[item])`."
assert isinstance(get_stock("backpack"), str), "A tool returns text, because its result goes into the conversation. Wrap the number: `str(STOCK[item])`."
assert all(get_stock(i) == str(n) for i, n in STOCK.items()), "`get_stock` should work for every item in `STOCK`, not for one only: `return str(STOCK[item])`."
assert get_stock.__doc__, "Keep the docstring, the text in triple quotes under the `def` line. The model's description of the tool is made from it."
```

- hint: `STOCK[item]` is the number. The tool has to return it as text.
- hint: `return str(STOCK[item])`

> success: It prints `3`, and that is the string `"3"`, not a number: ready to go into a message.

## step: registry

Now the registry. In Python a function is a value like any other: you can store it in a dictionary. Write the function's name **without parentheses**. `get_price` is the function itself. `get_price("pen")` would call it and store the answer.

Complete `TOOLS` so that each of the three names leads to its function.

```python starter
TOOLS = {
    "get_price": get_price,
    "get_stock": ...,
    "calculator": ...,
}
print(list(TOOLS))
```

```python solution
TOOLS = {
    "get_price": get_price,
    "get_stock": get_stock,
    "calculator": calculator,
}
print(list(TOOLS))
```

```python check
_need("TOOLS")
assert isinstance(TOOLS, dict), "`TOOLS` should be a dictionary from names to functions."
assert set(TOOLS) == {"get_price", "get_stock", "calculator"}, "`TOOLS` should have exactly three keys: \"get_price\", \"get_stock\" and \"calculator\"."
assert all(callable(tool) for tool in TOOLS.values()), "Every value in `TOOLS` should be a function, written without quotes and without parentheses: `\"get_stock\": get_stock`."
assert TOOLS["get_price"] is get_price and TOOLS["get_stock"] is get_stock and TOOLS["calculator"] is calculator, "Each name should lead to the function with the same name: `\"get_stock\": get_stock, \"calculator\": calculator`."
```

- hint: The value is the function's name on its own, as in the first entry.
- hint: `"get_stock": get_stock,` and `"calculator": calculator,`

> success: Three names. Adding a tool to the agent will mean adding one entry here.

## step: call-by-name

A tool request gives you a name and a dictionary of arguments. Two pieces of Python turn that into a call.

`TOOLS[name]` is the function. And two stars in front of a dictionary hand its entries to a function as named arguments:

```python
values = {"item": "pen"}
get_price(**values)        # the same as get_price(item="pen")
```

Use both to carry out the request in the starter. The line you write must not mention `calculator`: it has to work for whatever `name` and `args` hold.

```python starter
name = "calculator"
args = {"expression": "3 * 4.50"}
result = ...
print(result)
```

```python solution
name = "calculator"
args = {"expression": "3 * 4.50"}
result = TOOLS[name](**args)
print(result)
```

```python check
_need("name", "args", "result")
assert name in TOOLS, "`name` should be the name of a tool in `TOOLS`. Keep the one from the starter."
assert isinstance(args, dict), "`args` should be a dictionary of arguments. Keep the one from the starter."
assert isinstance(result, str), "`result` should be what the tool returns, a string: `result = TOOLS[name](**args)`."
assert result == TOOLS[name](**args), "`result` should be the tool called `name`, called with `args`: `TOOLS[name](**args)`."
```

- hint: First take the function out of the registry with `TOOLS[name]`, then call it with `(**args)`.
- hint: `result = TOOLS[name](**args)`

> success: `13.50`, the price of three notebooks. Change `name` and `args` to another tool and the same line still works.

## step: describe

The program can find a tool now. The model cannot: it has never seen your code. It needs a description in words.

The words are already there. A function's docstring is stored in `function.__doc__`. Write `describe(name)`: it returns one line of text with the tool's name and its docstring, like this:

```text
- get_price: Price of one item. Argument: item, for example "pen".
```

```python starter
def describe(name):
    return ...

print(describe("get_price"))
```

```python solution
def describe(name):
    return f"- {name}: {TOOLS[name].__doc__}"

print(describe("get_price"))
```

```python check
_need("describe")
assert callable(describe), "`describe` should be a function: `def describe(name):`."
_out = describe("get_stock")
assert isinstance(_out, str), "`describe` should return a string, for example `f\"- {name}: {TOOLS[name].__doc__}\"`."
assert "get_stock" in _out, "The description should contain the tool's name. Use `name` in the f-string."
assert get_stock.__doc__ in _out, "The description should contain the tool's docstring: `TOOLS[name].__doc__`."
assert "calculator" in describe("calculator") and calculator.__doc__ in describe("calculator"), "`describe` should work for every tool in `TOOLS`. Look the function up with `TOOLS[name]`."
assert "\n" not in _out, "The description of one tool should be one line."
```

- hint: `TOOLS[name]` is the function, and `TOOLS[name].__doc__` is its docstring.
- hint: `return f"- {name}: {TOOLS[name].__doc__}"`

> success: A docstring is read twice: by people who read your code, and now by the model. Write it for a reader who knows nothing else about the tool.

## step: system-message

Put the descriptions where the model reads them. `INSTRUCTIONS` from the setup explains how to ask for a tool and ends with "Your tools:". The list of tools comes after it, one line each.

`"\n".join(lines)` glues a list of strings together with a line break between them. Complete `content`: the instructions, a line break, then the joined lines.

```python starter
def system_message():
    lines = [describe(name) for name in TOOLS]
    content = ...
    return {"role": "system", "content": content}

system = system_message()
print(system["content"])
```

```python solution
def system_message():
    lines = [describe(name) for name in TOOLS]
    content = INSTRUCTIONS + "\n" + "\n".join(lines)
    return {"role": "system", "content": content}

system = system_message()
print(system["content"])
```

```python check
_need("system_message", "system")
assert callable(system_message), "`system_message` should be a function, as in the starter."
assert isinstance(system, dict) and system.get("role") == "system", "`system` should be a message with the role \"system\". Keep the `return` line of the starter."
_content = system.get("content")
assert isinstance(_content, str), "The content of the system message should be a string: `INSTRUCTIONS + \"\\n\" + \"\\n\".join(lines)`."
assert INSTRUCTIONS in _content, "The content should start with `INSTRUCTIONS`."
assert all(describe(name) in _content for name in TOOLS), "The content should contain the description of every tool: add `\"\\n\".join(lines)`."
assert _content.count("\n") >= INSTRUCTIONS.count("\n") + len(TOOLS), "Each tool should be on a line of its own. Put `\"\\n\"` between the instructions and the list, and join the lines with `\"\\n\".join(lines)`."
assert system_message() == system, "`system` should be what `system_message()` returns."
```

- hint: Three parts joined with `+`: `INSTRUCTIONS`, `"\n"`, and `"\n".join(lines)`.
- hint: `content = INSTRUCTIONS + "\n" + "\n".join(lines)`

> success: This is all the model will ever know about your tools. It is built from `TOOLS`, so a tool added to the registry is described here without another change.

## step: tell-the-model

See what the system message does. `without` is the model's reply to a question on its own. Send the same question again with `system` in front of it, and keep the reply in `with_tools`.

```python starter
question = {"role": "user", "content": "How much is a backpack?"}
without = model([question])
with_tools = ...
print("without:", without)
print("with:   ", with_tools)
```

```python solution
question = {"role": "user", "content": "How much is a backpack?"}
without = model([question])
with_tools = model([system, question])
print("without:", without)
print("with:   ", with_tools)
```

```python check
_need("question", "without", "with_tools", "system")
assert isinstance(with_tools, str), "`with_tools` should be the model's reply, a string: `model([system, question])`."
assert with_tools != without, "The two replies are the same. Put the system message first in the list: `model([system, question])`."
assert with_tools == model([system, question]), "`with_tools` should be the reply to a conversation of two messages: `model([system, question])`."
assert '"get_price"' in with_tools, "With the tools described, the model should ask for `get_price`. Keep the question from the starter and send `[system, question]`."
```

- hint: The conversation is a list of two messages now. The system message comes first.
- hint: `with_tools = model([system, question])`

> success: Without the description the model can only say that it has no tool. With it, the model asks for `get_price`. Nothing else changed.

## recap

An agent's tools are plain functions that return text, kept in a **registry**:

```python
TOOLS = {"get_price": get_price, "get_stock": get_stock, "calculator": calculator}
result = TOOLS[name](**args)
```

The same registry produces the description that goes into the system message, so the model is told about exactly the tools the program can run.

Real chat services differ in the packaging. Most take the descriptions as structured data in a field of their own, with a type for every argument, instead of as lines in the system message. What carries over is the pair you built: a name-to-function table for the program, and a description for the model. The description deserves care, because the model chooses a tool by reading it.

A word on `calculator`: it uses `eval`, which runs any Python it is given. Text that comes from a model must never reach `eval` unchecked. Here a check lets through nothing but numbers and signs.

Next: the model's reply is text, and text can be anything. Read it safely.
