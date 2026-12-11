---
title: Describe your tools
summary: Give every tool a schema, check the model's arguments against it, and send the problems back so the model can correct itself.
minutes: 10
level: Intermediate
concepts: tool schema, validation, self-correction
---

You know the agent loop: the model asks for a tool with JSON such as `{"tool": "lookup_customer", "args": {"customer_id": "C-102"}}`, your code runs the function, and the result goes back as a `"tool"` message. So far nothing checks the arguments. The model wrote them, and a model can leave one out, invent one, or write a number where the tool wants text.

A **schema** describes a tool: its name, what it is for, and every parameter with a type and whether it is required. It has two readers. A real model is shown the schemas, so that it knows what it may ask for. And your code checks every request against the schema before it runs anything. The schemas here are plain dictionaries in the spirit of JSON Schema, the standard that chat APIs use for this, and much simpler than it.

You write a schema, a validator that returns a list of problems, and a tool call that refuses bad arguments and tells the model why. The setting is the office assistant of Quillby & Moss, a made-up stationery shop.

`model` is a stand-in written for this lesson, so that it runs in your browser: a short Python function with fixed rules, which gets its first request wrong on purpose. A real agent would call a real language model at that line, and nothing else in your code would change.

```python setup
import json
import re

CUSTOMERS = {
    "C-101": {"name": "Mira Tanaka", "city": "Lisbon", "orders": 12},
    "C-102": {"name": "Jonas Petrov", "city": "Oslo", "orders": 3},
}
OUTBOX = []

def lookup_customer(customer_id):
    record = CUSTOMERS.get(customer_id)
    return json.dumps(record) if record else "No customer " + str(customer_id)

def send_message(to, text, urgent=False):
    OUTBOX.append({"to": to, "text": text, "urgent": urgent})
    return "Message sent to " + to

TOOLS = {"lookup_customer": lookup_customer, "send_message": send_message}

SCHEMAS = {
    "lookup_customer": {
        "name": "lookup_customer",
        "description": "Get the record of a customer by id.",
        "parameters": {"customer_id": {"type": "string", "required": True}},
    },
}
TYPES = {"string": str, "integer": int, "number": (int, float), "boolean": bool}

def has_type(value, type_name):
    """Does the value fit the schema type? In Python True is also an int, so booleans come first."""
    if isinstance(value, bool):
        return type_name == "boolean"
    return isinstance(value, TYPES[type_name])

def parse_reply(text):
    """("tool", name, args) for a tool request, ("answer", text) for anything else."""
    try:
        data = json.loads(text)
        return ("tool", data["tool"], data.get("args", {}))
    except (ValueError, KeyError, TypeError, AttributeError):
        return ("answer", text)

def model(messages):
    """A stand-in for a language model. Its first request has a mistake, on purpose:
    the customer id is a number, where the tool wants text such as "C-102"."""
    question = [m["content"] for m in messages if m["role"] == "user"][-1]
    number = re.search(r"\d+", question).group()
    last = messages[-1]["content"]
    if messages[-1]["role"] == "user":
        return json.dumps({"tool": "lookup_customer", "args": {"customer_id": int(number)}})
    if last.startswith("{"):       # a record came back: answer
        record = json.loads(last)
        return record["name"] + " has placed " + str(record["orders"]) + " orders."
    if "string" in last:           # the result says what was wrong: ask again, corrected
        return json.dumps({"tool": "lookup_customer", "args": {"customer_id": "C-" + number}})
    return "I could not find that customer."

def run_agent(question, call, max_steps=5):
    """The agent loop. `call(name, args)` runs one tool request and returns the result as text."""
    messages = [{"role": "user", "content": question}]
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1]
        messages.append({"role": "tool", "content": call(parsed[1], parsed[2])})
    return "Stopped after " + str(max_steps) + " steps."
```

## step: schema

A schema is a dictionary with three keys: the tool's `name`, a `description` written for the model, and its `parameters`. Every parameter has a `type` (`"string"`, `"integer"`, `"number"` or `"boolean"`) and says whether it is `required`. `SCHEMAS` in the setup already holds the schema of `lookup_customer`.

Write the schema of `send_message(to, text, urgent=False)`. `to` and `text` are required strings. `urgent` is a boolean that may be left out.

```python starter
send_schema = {
    "name": "send_message",
    "description": "Send a short message to a colleague.",
    "parameters": {
        "to": {"type": "string", "required": True},
        "text": ...,
        "urgent": ...,
    },
}
SCHEMAS["send_message"] = send_schema
print(json.dumps(send_schema, indent=2))
```

```python solution
send_schema = {
    "name": "send_message",
    "description": "Send a short message to a colleague.",
    "parameters": {
        "to": {"type": "string", "required": True},
        "text": {"type": "string", "required": True},
        "urgent": {"type": "boolean", "required": False},
    },
}
SCHEMAS["send_message"] = send_schema
print(json.dumps(send_schema, indent=2))
```

```python check
_need("send_schema")
assert isinstance(send_schema, dict) and isinstance(send_schema.get("parameters"), dict), "`send_schema` should be a dictionary with a `\"parameters\"` dictionary inside, as in the starter."
_p = send_schema["parameters"]
assert set(_p) == {"to", "text", "urgent"}, "The parameters of `send_message` are `to`, `text` and `urgent`: one entry for each."
assert all(isinstance(_p[k], dict) for k in _p), "Each parameter is a dictionary such as `{\"type\": \"string\", \"required\": True}`."
assert _p["to"].get("type") == "string" and _p["to"].get("required") is True, "Leave `to` as it was: `{\"type\": \"string\", \"required\": True}`."
assert _p["text"].get("type") == "string" and _p["text"].get("required") is True, "`text` is a required string: `{\"type\": \"string\", \"required\": True}`."
assert _p["urgent"].get("type") == "boolean", "`urgent` is `True` or `False`, so its type is `\"boolean\"`."
assert _p["urgent"].get("required") is False, "`urgent` may be left out. Say so: `\"required\": False`."
assert SCHEMAS.get("send_message") == send_schema, "Keep the line `SCHEMAS[\"send_message\"] = send_schema`, so that the schema is stored with the other one."
```

- hint: `text` looks exactly like `to`.
- hint: `"urgent": {"type": "boolean", "required": False}`

> success: This dictionary is what a real model would be shown, next to the conversation. The description matters there: it is all the model knows about the tool.

## step: missing

Now check a request against a schema. The first mistake to look for: a required argument is not there.

Write `find_missing(schema, args)`. `args` is the dictionary the model sent. The function returns a list with one line of text for every required parameter that is not in `args`, such as `"missing: text"`. An empty list means nothing is missing.

```python starter
def find_missing(schema, args):
    problems = []
    for name, spec in schema["parameters"].items():
        if ...:
            problems.append("missing: " + name)
    return problems

print(find_missing(SCHEMAS["send_message"], {"to": "rosa@quillby.example"}))
print(find_missing(SCHEMAS["send_message"], {"to": "rosa@quillby.example", "text": "Lunch?"}))
```

```python solution
def find_missing(schema, args):
    problems = []
    for name, spec in schema["parameters"].items():
        if spec["required"] and name not in args:
            problems.append("missing: " + name)
    return problems

print(find_missing(SCHEMAS["send_message"], {"to": "rosa@quillby.example"}))
print(find_missing(SCHEMAS["send_message"], {"to": "rosa@quillby.example", "text": "Lunch?"}))
```

```python check
_need("find_missing")
assert callable(find_missing), "`find_missing` should be a function: `def find_missing(schema, args):`."
_m = find_missing(SCHEMAS["send_message"], {"to": "rosa@quillby.example"})
assert isinstance(_m, list), "`find_missing` should return a list of problems (an empty list when there are none)."
assert len(_m) == 1 and "text" in str(_m[0]), "With only `to` given, the one problem is `\"missing: text\"`. `urgent` is not required, so it is not missing. The test is `spec[\"required\"] and name not in args`."
assert find_missing(SCHEMAS["send_message"], {"to": "a", "text": "b"}) == [], "When every required argument is there, return an empty list. Test `name not in args` as well as `spec[\"required\"]`."
assert len(find_missing(SCHEMAS["send_message"], {})) == 2, "With no arguments at all, two are missing: `to` and `text`."
assert len(find_missing(SCHEMAS["lookup_customer"], {"id": 7})) == 1, "`find_missing` should work for any schema: `lookup_customer` called with `{\"id\": 7}` is missing `customer_id`."
```

- hint: A parameter is a problem when two things are true: the schema says it is required, and its name is not a key of `args`.
- hint: `if spec["required"] and name not in args:`

> success: One problem for the first request, none for the second. `urgent` is never reported: the schema says it may be left out.

## step: validate

Two more mistakes can be in the arguments that *are* there. An argument may be one the tool does not have: Python would stop with a `TypeError` if you passed it on. Or it may be the wrong kind of value. `has_type(value, type_name)` from the setup tells you whether a value fits a schema type: `has_type("C-102", "string")` is `True`, and `has_type(102, "string")` is `False`.

Write `validate_args(schema, args)`. It returns all problems in one list: the missing arguments, then for every argument that was sent either `"unexpected: colour"` (the schema has no such parameter, so `spec` is `None`) or `"to should be string"` (the value does not have the type the schema asks for).

```python starter
def validate_args(schema, args):
    problems = find_missing(schema, args)
    for name, value in args.items():
        spec = schema["parameters"].get(name)
        if ...:
            problems.append("unexpected: " + name)
        elif ...:
            problems.append(name + " should be " + spec["type"])
    return problems

print(validate_args(SCHEMAS["lookup_customer"], {"customer_id": 102}))
print(validate_args(SCHEMAS["send_message"], {"to": 7, "colour": "red"}))
```

```python solution
def validate_args(schema, args):
    problems = find_missing(schema, args)
    for name, value in args.items():
        spec = schema["parameters"].get(name)
        if spec is None:
            problems.append("unexpected: " + name)
        elif not has_type(value, spec["type"]):
            problems.append(name + " should be " + spec["type"])
    return problems

print(validate_args(SCHEMAS["lookup_customer"], {"customer_id": 102}))
print(validate_args(SCHEMAS["send_message"], {"to": 7, "colour": "red"}))
```

```python check
_need("validate_args")
assert callable(validate_args), "`validate_args` should be a function: `def validate_args(schema, args):`."
try:
    _v = validate_args(SCHEMAS["send_message"], {"to": "a", "text": "b", "colour": "red"})
except Exception:
    _v = None
assert isinstance(_v, list), "`validate_args` should return a list of problems, also for an argument the schema does not know. Test `spec is None` first, before anything that uses `spec`."
assert len(_v) == 1 and "colour" in str(_v[0]), "`colour` is not a parameter of `send_message`, so the result should be `[\"unexpected: colour\"]`. The first test is `spec is None`."
_v = validate_args(SCHEMAS["lookup_customer"], {"customer_id": 102})
assert len(_v) == 1 and "customer_id" in str(_v[0]) and "string" in str(_v[0]), "The number 102 is not a string, so the result should be `[\"customer_id should be string\"]`. The second test is `not has_type(value, spec[\"type\"])`."
assert validate_args(SCHEMAS["send_message"], {"to": "a", "text": "b", "urgent": True}) == [], "A request with known arguments of the right types has no problems. Report a type only when `has_type(value, spec[\"type\"])` is `False`."
assert len(validate_args(SCHEMAS["send_message"], {"to": 7, "colour": "red"})) == 3, "`{\"to\": 7, \"colour\": \"red\"}` has three problems: `text` is missing, `to` should be a string, and `colour` is unexpected. Keep the first line of the starter."
```

- hint: `schema["parameters"].get(name)` gives `None` for a name the schema does not have. That is the first test.
- hint: The second test: `elif not has_type(value, spec["type"]):`

> success: Three problems in the second request, all reported at once. A validator that stopped at the first one would cost the model three rounds to fix them.

## step: checked-call

Use the validator where it matters: between the model's request and the tool.

Finish `call_tool(name, args)`. When the arguments do not validate, the tool does not run. What goes back to the model is a text that says what was wrong: `"Invalid arguments: "` followed by the problems, joined with `"; "`. To the model this is a tool result like any other, so it can read it and try again. `"; ".join(problems)` makes one text out of the list.

`call_unchecked` is the loop's tool call without any check. The last lines ask the same question both ways.

```python starter
def call_unchecked(name, args):
    return TOOLS[name](**args)

def call_tool(name, args):
    if name not in SCHEMAS:
        return "Unknown tool: " + name
    problems = validate_args(SCHEMAS[name], args)
    if problems:
        return ...
    return TOOLS[name](**args)

question = "How many orders has customer 102 placed?"
print("unchecked:", run_agent(question, call_unchecked))
print("checked:  ", run_agent(question, call_tool))
```

```python solution
def call_unchecked(name, args):
    return TOOLS[name](**args)

def call_tool(name, args):
    if name not in SCHEMAS:
        return "Unknown tool: " + name
    problems = validate_args(SCHEMAS[name], args)
    if problems:
        return "Invalid arguments: " + "; ".join(problems)
    return TOOLS[name](**args)

question = "How many orders has customer 102 placed?"
print("unchecked:", run_agent(question, call_unchecked))
print("checked:  ", run_agent(question, call_tool))
```

```python check
_need("call_tool")
assert callable(call_tool), "`call_tool` should be a function: `def call_tool(name, args):`."
_n = len(OUTBOX)
_r = call_tool("send_message", {"to": 7, "colour": "red"})
assert isinstance(_r, str), "For bad arguments, `call_tool` should return a text: `\"Invalid arguments: \" + \"; \".join(problems)`."
assert len(OUTBOX) == _n, "With bad arguments the tool must not run. Return the problems before the line that calls `TOOLS[name]`."
assert all(word in _r for word in ["text", "to", "colour"]), "The text should name every problem, so that the model can fix all of them at once: `\"Invalid arguments: \" + \"; \".join(problems)`."
assert "string" in call_tool("lookup_customer", {"customer_id": 101}), "`call_tool(\"lookup_customer\", {\"customer_id\": 101})` should say that `customer_id` should be a string. Join the list from `validate_args` into the text."
assert call_tool("lookup_customer", {"customer_id": "C-101"}) == lookup_customer("C-101"), "With good arguments, `call_tool` should return what the tool returns: keep the last line of the starter."
assert run_agent("How many orders has customer 101 placed?", call_tool) == "Mira Tanaka has placed 12 orders.", "With `call_tool`, the agent should recover from its own mistake and answer \"Mira Tanaka has placed 12 orders.\" for customer 101. Send the problems back as text."
```

- hint: The text starts with `"Invalid arguments: "`. Then come the problems, made into one text with `"; ".join(problems)`.
- hint: `return "Invalid arguments: " + "; ".join(problems)`

> success: Unchecked, the tool looked for a customer called `102`, found none, and the agent gave a wrong answer without any sign of trouble. Checked, the model was told `customer_id should be string`, asked again with `"C-102"`, and got it right.

## recap

You gave a tool a **schema**, wrote `validate_args` to compare a request with it, and put the check in front of the tool. A bad request is never run. It comes back to the model as a list of problems, and the model corrects itself in the next turn of the loop.

Real systems do the same with more detail. JSON Schema can also describe lists, nested objects, allowed values and ranges. Chat APIs take the schemas of your tools together with the conversation, and some can force the model's request to fit the schema. Checking in your own code is still worth it: a well-formed request can be wrong in ways no type catches, such as `"C-999"`, a perfectly good string that is nobody's id.

Next: some tools should not run at all without somebody saying yes.
