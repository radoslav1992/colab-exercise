---
title: A tool describes itself
summary: Read a tool's name, purpose and arguments off its function, so the text the model gets cannot drift away from the code.
minutes: 10
level: Intermediate
concepts: tool description, docstring, annotations, dataclass, registry
---

A model knows a tool only through text. In the lesson "Tools are functions" that text was one line per tool, built from the docstring. In "Describe your tools" it was a schema that you typed by hand, next to the function. Text that is typed by hand next to code goes out of date: somebody renames an argument, forgets the schema, and the model keeps asking for an argument that is gone.

There is a way around that. A Python function already carries what the model needs: its name, a docstring that says what it does, and its parameters with their types. In this lesson you read all three off the function and build the description from them. Then the description cannot disagree with the code, because it is made from the code.

This track builds one agent from start to finish: a customer-service assistant for Fernhill Garden Supply, a made-up wholesaler of garden tools. It answers questions about the table of orders in the setup, one row per order. The same table comes back in every lesson of the track.

`model` is a stand-in: a short Python function with fixed rules, written for this lesson so that it runs in your browser. It is given the text about the tools and a question, and like a real model it knows nothing about a tool beyond that text. A real agent calls a model's API at that one line, and nothing else in your code changes.

```python setup
import json
import re
from dataclasses import dataclass

# Fernhill Garden Supply, a made-up wholesaler of garden tools. One row per order.
ORDERS = [
    {"order_id": "O1001", "quantity": 40, "product_id": "P11", "customer_id": "C101", "country": "Germany"},
    {"order_id": "O1002", "quantity": 25, "product_id": "P14", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1003", "quantity": 12, "product_id": "P12", "customer_id": "C102", "country": "France"},
    {"order_id": "O1004", "quantity": 80, "product_id": "P11", "customer_id": "C103", "country": "Spain"},
    {"order_id": "O1005", "quantity": 60, "product_id": "P13", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1006", "quantity": 15, "product_id": "P15", "customer_id": "C105", "country": "Italy"},
    {"order_id": "O1007", "quantity": 30, "product_id": "P12", "customer_id": "C101", "country": "Germany"},
    {"order_id": "O1008", "quantity": 10, "product_id": "P11", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1009", "quantity": 120, "product_id": "P13", "customer_id": "C106", "country": "Germany"},
    {"order_id": "O1010", "quantity": 45, "product_id": "P14", "customer_id": "C102", "country": "France"},
    {"order_id": "O1011", "quantity": 20, "product_id": "P15", "customer_id": "C107", "country": "Poland"},
    {"order_id": "O1012", "quantity": 35, "product_id": "P12", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1013", "quantity": 50, "product_id": "P11", "customer_id": "C108", "country": "France"},
    {"order_id": "O1014", "quantity": 18, "product_id": "P13", "customer_id": "C105", "country": "Italy"},
    {"order_id": "O1015", "quantity": 70, "product_id": "P14", "customer_id": "C103", "country": "Spain"},
    {"order_id": "O1016", "quantity": 22, "product_id": "P15", "customer_id": "C106", "country": "Germany"},
]

def orders_of_customer(customer_id: str) -> str:
    """List the order ids of one customer, for example of "C104"."""
    found = [row["order_id"] for row in ORDERS if row["customer_id"] == customer_id]
    return ", ".join(found) if found else f"No orders for {customer_id}."

def orders_to_country(country: str, limit: int) -> str:
    """List the ids of orders that go to a country, for example "Germany", at most `limit` of them."""
    found = [row["order_id"] for row in ORDERS if row["country"] == country]
    return ", ".join(found[:limit]) if found else f"No orders to {country}."

def model(tool_text, question):
    """A stand-in for a language model. All it knows about the tools is `tool_text`.
    It asks for a tool only when the text says what the tool does and which argument it takes."""
    wanted = None
    for pattern, parameter in [(r"\bC\d{3}\b", "customer_id"), (r"\bP\d{2}\b", "product_id")]:
        found = re.search(pattern, question)
        if found:
            wanted, value = parameter, found.group()
    if wanted is None:
        return "Ask me about a customer such as C104 or a product such as P13."
    undescribed = False
    for name, purpose, schema in re.findall(r"Tool: (\w+)\nWhat it does:(.*)\nArguments: (\{.*\})", tool_text):
        try:
            parameters = json.loads(schema)
        except json.JSONDecodeError:
            continue
        if wanted in parameters and purpose.strip():
            return json.dumps({"name": name, "input": {wanted: value}})
        if wanted in parameters:
            undescribed = True
    if undescribed:
        return f"One tool takes a {wanted}, but nothing says what it does. I will not guess."
    return f"I cannot look that up: none of the tools I was told about takes a {wanted}."
```

## step: read-a-function

Python keeps three facts about a function on the function itself. Take this one:

```python
def area(width: float, height: float) -> float:
    """Area of a rectangle."""
    return width * height

area.__name__          # "area"
area.__doc__           # "Area of a rectangle."
area.__annotations__   # {"width": float, "height": float, "return": float}
```

The name and the docstring you know. The third is new. The `: float` after a parameter and the `-> float` after the parentheses are **annotations**: notes that say which type goes in and which comes out. Python does not check them when the function runs. It stores them in a dictionary, with the result under the key `"return"`.

The names have two underscores on each side, and there are no parentheses after them: you are reading from the function, not calling it.

Read the three facts off `orders_to_country`, one of the two tools in the setup.

```python starter
name = ...
purpose = ...
annotations = ...
print(name)
print(purpose)
print(annotations)
```

```python solution
name = orders_to_country.__name__
purpose = orders_to_country.__doc__
annotations = orders_to_country.__annotations__
print(name)
print(purpose)
print(annotations)
```

```python check
_need("name", "purpose", "annotations")
assert name is not Ellipsis and purpose is not Ellipsis and annotations is not Ellipsis, "Replace each `...`: the first line is `name = orders_to_country.__name__`."
assert name != "orders_of_customer", "Read the facts off `orders_to_country`, the second tool of the setup, not off `orders_of_customer`."
assert name == "orders_to_country", "`name` should be the function's name as a string: `name = orders_to_country.__name__`, without parentheses."
assert isinstance(purpose, str), "`purpose` should be the docstring, a string: `purpose = orders_to_country.__doc__`."
assert purpose == orders_to_country.__doc__, "`purpose` should be the docstring of `orders_to_country`: `purpose = orders_to_country.__doc__`."
assert isinstance(annotations, dict), "`annotations` should be a dictionary: `annotations = orders_to_country.__annotations__`."
assert annotations == {"country": str, "limit": int, "return": str}, "`annotations` should be the annotations of `orders_to_country`: `annotations = orders_to_country.__annotations__`."
```

- hint: Write the function's name, a dot, and then `__name__`, `__doc__` or `__annotations__`. No parentheses.
- hint: `name = orders_to_country.__name__`, `purpose = orders_to_country.__doc__`, `annotations = orders_to_country.__annotations__`

> success: Everything a description needs is there: the name, a sentence on what the tool does, and `{'country': <class 'str'>, 'limit': <class 'int'>, 'return': <class 'str'>}`. The values of that dictionary are types, not text. That is the next thing to change.

## step: schema

A model reads text, and the annotations hold types. `str` is a Python object, and `json.dumps` cannot write it down. A type has a `__name__` as well: `str.__name__` is `"str"` and `int.__name__` is `"int"`.

The model also does not send a result, it sends arguments. So the `"return"` entry has to go.

Write `schema_of(func)`. It returns a dictionary from every parameter's name to the name of its type, without `"return"`. For `orders_to_country` that is `{"country": "str", "limit": "int"}`. A dictionary comprehension with a condition does it in one line: fill in the value and the condition.

```python starter
def schema_of(func):
    return {name: ... for name, kind in func.__annotations__.items() if ...}

print(schema_of(orders_to_country))
print(schema_of(orders_of_customer))
print(json.dumps(schema_of(orders_to_country)))
```

```python solution
def schema_of(func):
    return {name: kind.__name__ for name, kind in func.__annotations__.items() if name != "return"}

print(schema_of(orders_to_country))
print(schema_of(orders_of_customer))
print(json.dumps(schema_of(orders_to_country)))
```

```python check
_need("schema_of")
assert callable(schema_of), "`schema_of` should be a function: `def schema_of(func):`."
_s = schema_of(orders_to_country)
assert isinstance(_s, dict), "`schema_of` should return a dictionary. Keep the braces of the starter."
assert "return" not in _s, "Leave the result out: the model sends arguments only. The condition is `if name != \"return\"`."
assert set(_s) == {"country", "limit"}, "The keys should be the parameters of the function: `country` and `limit`. Keep `name` as the key, and use the condition `if name != \"return\"`."
assert not any(isinstance(v, type) for v in _s.values()), "The values are still types. The model needs text: use `kind.__name__` as the value."
assert _s == {"country": "str", "limit": "int"}, f"`schema_of(orders_to_country)` should be `{{\"country\": \"str\", \"limit\": \"int\"}}`, not `{_s}`. The value is `kind.__name__`."
def _mix(ratio: float, loud: bool, *, tags: list) -> dict:
    return {}
assert schema_of(_mix) == {"ratio": "float", "loud": "bool", "tags": "list"}, "`schema_of` should work for any function: read `func.__annotations__`, not the annotations of one tool."
assert schema_of(lambda x: x) == {}, "A function without annotations should give an empty dictionary. Build the result from `func.__annotations__.items()`."
```

- hint: The value is the name of the type, `kind.__name__`. The condition keeps every entry whose key is not `"return"`.
- hint: `return {name: kind.__name__ for name, kind in func.__annotations__.items() if name != "return"}`

> success: `{'country': 'str', 'limit': 'int'}`: plain text, so the last line can write it as JSON. This small dictionary plays the part of the schema you typed by hand in "Describe your tools". Nobody typed this one.

## step: tool-info

Three facts belong together, so give them a home. A **dataclass** is a class whose `__init__` Python writes for you. You list the attributes with their types, put `@dataclass` above the class, and `ToolInfo(name="a", description="b", schema={})` works without another line.

The class also gets a way to build itself from a function. `@classmethod` marks a method that you call on the class, not on an object: `ToolInfo.from_function(orders_to_country)`. Its first parameter, `cls`, is the class, so `cls(...)` makes a new `ToolInfo`.

Fill in the three values. One detail: a function without a docstring has `None` as its `__doc__`. Write `func.__doc__ or ""`, which gives the empty string in that case, so that the description is always text.

```python starter
@dataclass
class ToolInfo:
    name: str
    description: str
    schema: dict

    @classmethod
    def from_function(cls, func):
        return cls(name=..., description=..., schema=...)

info = ToolInfo.from_function(orders_to_country)
print(info)
print(info.schema)
```

```python solution
@dataclass
class ToolInfo:
    name: str
    description: str
    schema: dict

    @classmethod
    def from_function(cls, func):
        return cls(name=func.__name__, description=func.__doc__ or "", schema=schema_of(func))

info = ToolInfo.from_function(orders_to_country)
print(info)
print(info.schema)
```

```python check
_need("ToolInfo", "info")
assert isinstance(ToolInfo, type) and hasattr(ToolInfo, "from_function"), "`ToolInfo` should be the class of the starter, with its method `from_function`."
_i = ToolInfo.from_function(orders_of_customer)
assert isinstance(_i, ToolInfo), "`from_function` should return a new `ToolInfo`: keep `return cls(...)` from the starter."
assert _i.name == "orders_of_customer", "The name should come from the function: `name=func.__name__`."
assert isinstance(_i.description, str) and _i.description.strip() == orders_of_customer.__doc__.strip(), "The description should be the function's docstring: `description=func.__doc__ or \"\"`."
assert _i.schema == {"customer_id": "str"}, "The schema should be the one from the last step: `schema=schema_of(func)`."
def _quiet(x: int):
    return x
_j = ToolInfo.from_function(_quiet)
assert _j.description == "", "For a function without a docstring the description should be the empty string, not `None`: `description=func.__doc__ or \"\"`."
assert _j.name == "_quiet" and _j.schema == {"x": "int"}, "`from_function` should work for any function. Use `func`, not the name of one tool."
assert isinstance(info, ToolInfo) and info.name == "orders_to_country" and info.schema == {"country": "str", "limit": "int"}, "`info` should be the `ToolInfo` of `orders_to_country`. Keep the line `info = ToolInfo.from_function(orders_to_country)`."
```

- hint: The three values are the three facts of the first step, read off `func`. The schema is already a function: `schema_of(func)`.
- hint: `return cls(name=func.__name__, description=func.__doc__ or "", schema=schema_of(func))`

> success: One call, and the function has turned into a record of what a model may know about it. Printing a dataclass shows its attributes, which is a second thing `@dataclass` wrote for you.

## step: as-text

The record still has to become text for a prompt. Write `describe(info)`, which returns three lines:

```text
Tool: orders_to_country
What it does: List the ids of orders that go to a country, for example "Germany", at most `limit` of them.
Arguments: {"country": "str", "limit": "int"}
```

The first line is in the starter. Add the other two. Write the schema with `json.dumps(info.schema)`: JSON is the form in which the model will send its arguments back, so show it the arguments in the same form.

```python starter
def describe(info):
    lines = [
        f"Tool: {info.name}",
        ...,
        ...,
    ]
    return "\n".join(lines)

print(describe(info))
```

```python solution
def describe(info):
    lines = [
        f"Tool: {info.name}",
        f"What it does: {info.description}",
        f"Arguments: {json.dumps(info.schema)}",
    ]
    return "\n".join(lines)

print(describe(info))
```

```python check
_need("describe")
assert callable(describe), "`describe` should be a function: `def describe(info):`."
_i = ToolInfo(name="find_thing", description="Find a thing by its colour.", schema={"colour": "str", "count": "int"})
_d = describe(_i)
assert isinstance(_d, str), "`describe` should return one string. Keep `return \"\\n\".join(lines)` and put strings in place of the two `...`."
_l = _d.split("\n")
assert len(_l) == 3, f"The text should have 3 lines, not {len(_l)}: the tool, what it does, and its arguments."
assert _l[0] == "Tool: find_thing", "Keep the first line of the starter: `f\"Tool: {info.name}\"`."
assert _l[1].startswith("What it does:"), "The second line starts with `What it does:`. Write `f\"What it does: {info.description}\"`."
assert _l[1] == "What it does: Find a thing by its colour.", "The second line should hold the description: `f\"What it does: {info.description}\"`."
assert _l[2].startswith("Arguments:"), "The third line starts with `Arguments:`. Write `f\"Arguments: {json.dumps(info.schema)}\"`."
assert "'" not in _l[2], "The schema is written the way Python prints a dictionary, with single quotes. Write it as JSON: `json.dumps(info.schema)`."
assert _l[2] == "Arguments: {\"colour\": \"str\", \"count\": \"int\"}", "The third line should hold the schema as JSON: `f\"Arguments: {json.dumps(info.schema)}\"`."
```

- hint: Both lines are f-strings like the first: one with `info.description`, one with `json.dumps(info.schema)`.
- hint: `f"What it does: {info.description}",` and `f"Arguments: {json.dumps(info.schema)}",`

> success: Three lines, and every word of them came out of the function. Read the middle one as the model will: it is the only explanation of the tool that the model ever gets.

## step: all-tools

An agent has several tools, and it needs two things made from the same list of functions.

The first is the registry from "Tools are functions": a dictionary from each name to its function, so that the program can run a request. You typed the names there. Now they come from `func.__name__`.

The second is the text for the model: the description of every tool, with an empty line between them. Fill in both gaps. The last lines give the text to the model with a question, and run the request it sends back.

```python starter
FUNCTIONS = [orders_of_customer, orders_to_country]

TOOLS = {...: func for func in FUNCTIONS}

def describe_tools(functions):
    blocks = [... for func in functions]
    return "\n\n".join(blocks)

tool_text = describe_tools(FUNCTIONS)
print(tool_text)
print()
reply = model(tool_text, "Which orders does customer C104 have?")
print(reply)
request = json.loads(reply)
print(TOOLS[request["name"]](**request["input"]))
```

```python solution
FUNCTIONS = [orders_of_customer, orders_to_country]

TOOLS = {func.__name__: func for func in FUNCTIONS}

def describe_tools(functions):
    blocks = [describe(ToolInfo.from_function(func)) for func in functions]
    return "\n\n".join(blocks)

tool_text = describe_tools(FUNCTIONS)
print(tool_text)
print()
reply = model(tool_text, "Which orders does customer C104 have?")
print(reply)
request = json.loads(reply)
print(TOOLS[request["name"]](**request["input"]))
```

```python check
_need("TOOLS", "describe_tools", "tool_text")
def _block(f):
    _schema = {k: v.__name__ for k, v in f.__annotations__.items() if k != "return"}
    return f"Tool: {f.__name__}\nWhat it does: {f.__doc__ or ''}\nArguments: {json.dumps(_schema)}"
assert isinstance(TOOLS, dict) and Ellipsis not in TOOLS, "`TOOLS` should have the name of each function as its key: `TOOLS = {func.__name__: func for func in FUNCTIONS}`."
assert TOOLS == {"orders_of_customer": orders_of_customer, "orders_to_country": orders_to_country}, "`TOOLS` should lead from each name to its function: `TOOLS = {func.__name__: func for func in FUNCTIONS}`."
assert callable(describe_tools), "`describe_tools` should be a function: `def describe_tools(functions):`."
_one = describe_tools([orders_of_customer])
assert isinstance(_one, str), "`describe_tools` should return a string. Keep `return \"\\n\\n\".join(blocks)`."
assert _one == _block(orders_of_customer), "Each block should be the description of one tool: `describe(ToolInfo.from_function(func))`."
def _colour(item: str, shade: float) -> str:
    """Colour of an item."""
    return "green"
assert describe_tools([_colour, orders_of_customer]) == _block(_colour) + "\n\n" + _block(orders_of_customer), "`describe_tools` should describe whatever functions it is given, in their order, with an empty line between them."
assert tool_text == _block(orders_of_customer) + "\n\n" + _block(orders_to_country), "`tool_text` should be the description of the two tools: keep `tool_text = describe_tools(FUNCTIONS)`."
```

- hint: The key of the registry is `func.__name__`. A block is made in two moves: a `ToolInfo` from the function, then `describe` of it.
- hint: `TOOLS = {func.__name__: func for func in FUNCTIONS}` and `blocks = [describe(ToolInfo.from_function(func)) for func in functions]`

> success: The model read the text, asked for `orders_of_customer` with `{"customer_id": "C104"}`, and the registry ran it: `O1002, O1005, O1008, O1012`. To give the agent another tool, you add one function to one list.

## step: nothing-to-go-on

Now the other side of the bargain. If the description is made from the function, a careless function gives a careless description.

The starter begins with `bare`, a correct tool that adds up the units on order of one product. It has no docstring and no annotations. The first lines of the output will show what the model gets for it: a name, an empty "What it does" and `{}`. The model does not even learn that the tool takes a product. So it says that it cannot help, although the tool that could is right there.

Below `bare` is the same tool under a better name. Give it what a model needs: the type of its parameter, the type of its result, and a docstring. A docstring is a string on the first line of the function's body, in triple quotes. Write one sentence for a reader who knows nothing else about the tool: what it returns, and for what.

The stand-in wants both. With the types and no docstring it knows the argument, and still refuses to call a tool when nothing says what it does. A real model might guess from the name, and a guess should not decide which tool runs.

```python starter
def bare(product_id):
    return str(sum(row["quantity"] for row in ORDERS if row["product_id"] == product_id))

question = "How many units of product P13 are on order?"
print(describe_tools([bare]))
print(model(describe_tools(FUNCTIONS + [bare]), question))
print()

def units_of_product(product_id: ...) -> ...:
    ...   # the docstring: one sentence in triple quotes
    return str(sum(row["quantity"] for row in ORDERS if row["product_id"] == product_id))

tool_text = describe_tools(FUNCTIONS + [units_of_product])
print(describe_tools([units_of_product]))
choice = model(tool_text, question)
print(choice)
print(units_of_product("P13"))
```

```python solution
def bare(product_id):
    return str(sum(row["quantity"] for row in ORDERS if row["product_id"] == product_id))

question = "How many units of product P13 are on order?"
print(describe_tools([bare]))
print(model(describe_tools(FUNCTIONS + [bare]), question))
print()

def units_of_product(product_id: str) -> str:
    """Add up the units on order of one product, for example of "P13"."""
    return str(sum(row["quantity"] for row in ORDERS if row["product_id"] == product_id))

tool_text = describe_tools(FUNCTIONS + [units_of_product])
print(describe_tools([units_of_product]))
choice = model(tool_text, question)
print(choice)
print(units_of_product("P13"))
```

```python check
_need("units_of_product", "choice")
assert callable(units_of_product), "`units_of_product` should be a function, as in the starter."
_a = getattr(units_of_product, "__annotations__", {})
assert _a.get("product_id") is not Ellipsis and _a.get("return") is not Ellipsis, "Replace the two `...` in the `def` line with types: `def units_of_product(product_id: str) -> str:`."
assert _a.get("product_id") is str, "A product id such as \"P13\" is text. Annotate the parameter: `product_id: str`."
assert _a.get("return") is str, "The tool returns a string, so the result is annotated with `-> str`."
_doc = units_of_product.__doc__
assert isinstance(_doc, str) and len(_doc.strip()) >= 10, "The tool has no docstring yet. Make the first line of its body a sentence in triple quotes, such as `\"\"\"Add up the units on order of one product.\"\"\"`."
_products = sorted({row["product_id"] for row in ORDERS})
assert all(units_of_product(p) == str(sum(row["quantity"] for row in ORDERS if row["product_id"] == p)) for p in _products), "The tool should still add up the units of the product it is given. Keep the `return` line of the starter."
_expected = json.dumps({"name": "units_of_product", "input": {"product_id": "P13"}})
assert choice == _expected, f"`choice` should be the model's request for the new tool, `{_expected}`. Keep the lines of the starter after the function."
```

- hint: The `def` line gets two types, both `str`. The first `...` in the body becomes a string in triple quotes.
- hint: `def units_of_product(product_id: str) -> str:` and under it, for example, `"""Add up the units on order of one product, for example of "P13"."""`

> success: Same code inside, and a different outcome. For `bare` the model saw nothing it could use. For `units_of_product` it asked for the tool with `{"product_id": "P13"}`, and the tool answered `198`. The annotations and the docstring are not decoration any more: they are the interface the model works with.

## recap

You stopped writing descriptions and started reading them off the code:

```python
def schema_of(func):
    return {name: kind.__name__ for name, kind in func.__annotations__.items() if name != "return"}

@dataclass
class ToolInfo:
    name: str
    description: str
    schema: dict

    @classmethod
    def from_function(cls, func):
        return cls(name=func.__name__, description=func.__doc__ or "", schema=schema_of(func))

def describe(info):
    lines = [
        f"Tool: {info.name}",
        f"What it does: {info.description}",
        f"Arguments: {json.dumps(info.schema)}",
    ]
    return "\n".join(lines)

def describe_tools(functions):
    return "\n\n".join(describe(ToolInfo.from_function(func)) for func in functions)

TOOLS = {func.__name__: func for func in FUNCTIONS}
```

One list of functions gives the registry for the program and the text for the model. A tool is added by writing a function with a docstring and annotations, and by nothing else.

Libraries for building agents work the same way. Many of them make a tool's description from the function's name, its docstring and its type annotations, and write the result as JSON Schema, the format from "Describe your tools", where `str` becomes `"string"`. Their rules are more thorough than `schema_of`: they handle optional parameters, default values and lists of a given type.

The stand-in chose its tool by the name of an argument. A real model reads the whole description, and when two tools take the same arguments, the docstrings are all it has to tell them apart. So a docstring of a tool is part of the prompt. Changing it changes what the agent does, and it deserves the same review as a change to the code.

Next: the tool text needs a place to go. One prompt carries the tools, the question and everything the agent has done so far.
