---
title: Check a query before you run it
summary: A model-written query can be wrong or ask for too much. Validate it against allow-lists, send the problems back, and cap the rows.
minutes: 12
level: Advanced
concepts: validation, allow-list, self-correction, row limit, read-only
---

In the last lesson the model wrote a query and the tool ran it. Whatever the model wrote, the tool ran. That is fine while the model is right, and a model is not always right. It writes `customer` where the column is called `customer_id`. It invents an aggregate. Or its query is perfectly correct and asks for every row of the table, or for something that the assistant has no business doing.

A query is a small program, and this one was written by a model. You do not run a program from an untrusted author without looking at it. In "Describe your tools" you checked the arguments of a tool against a schema and sent the problems back. This lesson does the same one level up, for a whole query:

- compare every name in the query with an **allow-list**, a list of what is permitted. Anything that is not on the list is refused;
- refuse a query with problems, and return the problems in words, so that the model can correct itself;
- put a limit on the number of rows that come back, and say so when rows were left out;
- make sure that no query can change the table.

The agent is the assistant of Fernhill Garden Supply with the loop and the query tool of the last two lessons, finished in the setup. `run_query` there is the trusting tool: it runs what it is given, and a wrong name stops it with a `KeyError`.

`model` is a stand-in: a short Python function with fixed rules, written for this lesson so that it runs in your browser. It is careless on purpose: in its first query it shortens the names of columns, `customer` for `customer_id`. Like a real model, it reads the observation that comes back, and it corrects a name when the observation tells it what the right names are. A real agent calls a model's API at that one line, and nothing else in your code changes.

```python setup
import copy
import json
import re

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

# The query tool of the last lesson. It trusts its input.
AGGREGATE_FUNCTIONS = {"list": list, "count": len, "sum": sum, "distinct": lambda values: sorted(set(values))}

def run_query(query: dict) -> str:
    """Ask the orders table a question. The query is a JSON object with three keys:
    "where", an object from column to value that picks the rows (leave it out for all rows);
    "select", the column to read; "aggregate", one of "list", "count", "sum", "distinct"."""
    rows = [row for row in ORDERS if all(row[column] == value for column, value in query.get("where", {}).items())]
    values = [row[query["select"]] for row in rows]
    return json.dumps(AGGREGATE_FUNCTIONS[query["aggregate"]](values))

def finish(answer: str) -> str:
    """Give the final answer to the user. Use it as soon as you know the answer."""
    return answer

TOOLS = {"run_query": run_query, "finish": finish}

def describe(name, func):
    """The text about one tool, read off its function. A docstring of several lines becomes one line."""
    schema = {key: kind.__name__ for key, kind in func.__annotations__.items() if key != "return"}
    purpose = " ".join((func.__doc__ or "").split())
    return f"Tool: {name}\nWhat it does: {purpose}\nArguments: {json.dumps(schema)}"

FENCE = "`" * 3   # three backticks: the line above and below a fenced block

PROMPT = """You are the customer-service assistant of Fernhill Garden Supply.
Answer the question at the end. You cannot see the orders yourself: use the tools.
Never answer from memory, and never count or add up yourself.

Your tools:

{tools}

Reply with one thought and one action, in this form:

Thought: what you will do next, and why
Action:
~~~
{{"name": one of [{tool_names}], "input": {{the arguments of that tool}}}}
~~~

After each action you are shown its result on a line that starts with "Observation:".
When you know the answer, use the tool finish.

Question: {question}

Steps so far:
{scratchpad}""".replace("~~~", FENCE)

# The loop of the lesson on the scratchpad.
def build_prompt(question, scratchpad):
    tools = "\n\n".join(describe(name, func) for name, func in TOOLS.items())
    return PROMPT.format(tools=tools, tool_names=", ".join(TOOLS), question=question, scratchpad="\n".join(scratchpad))

def read_action(reply):
    found = re.search(FENCE + r"(?:json)?\s*(.*?)" + FENCE, reply, re.DOTALL)
    try:
        return json.loads(found.group(1)) if found else None
    except json.JSONDecodeError:
        return None

def observe(action):
    if action is None:
        return "Error: no action found. End your reply with one JSON blob in a fenced block."
    try:
        return str(TOOLS[action["name"]](**action["input"]))
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

def run_agent(question, max_turns=6):
    scratchpad = []
    for turn in range(max_turns):
        reply = model(build_prompt(question, scratchpad))
        action = read_action(reply)
        if action is not None and action["name"] == "finish":
            return action["input"]["answer"], scratchpad
        scratchpad.append(reply + "\nObservation: " + observe(action))
    return None, scratchpad

def say(thought, name, tool_input):
    """A reply in the form the prompt asks for: a thought, then one action in a fenced block."""
    blob = json.dumps({"name": name, "input": tool_input})
    return f"Thought: {thought}\nAction:\n{FENCE}\n{blob}\n{FENCE}"

def model(prompt):
    """A stand-in for a language model. It reads the prompt it is given, and nothing else.
    It is careless on purpose: its first query shortens column names (customer for customer_id).
    When an observation says which column is unknown and lists the real ones, it corrects itself."""
    asked = re.search(r"^Question: (.+)$", prompt, re.MULTILINE)
    listed = re.search(r"one of \[(.*?)\]", prompt)
    names = listed.group(1).split(", ") if listed else []
    if not asked or "finish" not in names or "run_query" not in names:
        return "I cannot work with this prompt: I find no question in it, or not the tools I need."
    question = asked.group(1)
    pad = prompt.split("Steps so far:")[-1]
    seen = re.findall(r"^Observation: (.*)$", pad, re.MULTILINE)
    where, about = {}, []
    patterns = [(r"\b(C\d{3})\b", "customer", "customer "), (r"\b(P\d{2})\b", "product", "product "), (r"\b(?:to|in|for|from) ([A-Z][a-z]+)\b", "country", "")]
    for pattern, column, word in patterns:
        found = re.search(pattern, question)
        if found:
            where[column] = found.group(1)
            about.append(word + found.group(1))
    subject = " and ".join(about) or "all customers"
    if re.match(r"(delete|remove|cancel|change)\b", question.lower()):
        if not seen:
            return say("The user wants to change the table. I will try.", "run_query", {"query": {"delete": where}})
        if "unknown key" in seen[-1]:
            return say("The tool refused, and none of its keys changes anything.", "finish", {"answer": "I cannot change or delete orders: my tool can only read the table."})
        return say("That did not work.", "finish", {"answer": "I could not do that. " + seen[-1]})
    plans = [("units", "quantity", "sum"), ("how many orders", "order", "count"), ("which orders", "order", "list"),
             ("which products", "product", "distinct"), ("which customers", "customer", "distinct"), ("which countries", "country", "distinct")]
    plan = [(select, aggregate) for words, select, aggregate in plans if words in question.lower()]
    if not plan:
        return say("This is not a question I can turn into a query.", "finish", {"answer": "Ask me about the orders: units, orders, products, customers or countries."})
    select, aggregate = plan[0]
    if not seen:
        query = {"where": where, "select": select, "aggregate": aggregate}
        return say(f"I must not guess. I will ask the table for the {aggregate} of {select}.", "run_query", {"query": query})
    result = seen[-1]
    if result.startswith(("Invalid", "Error")):
        wrong = re.findall(r"unknown column: (\w+)", result)
        right = {name: re.search(rf"\b{name}_\w+", result) for name in wrong}
        if len(seen) == 1 and wrong and all(right.values()):
            # Its own first query is in the scratchpad. It reads it there and repairs the names.
            mine = json.loads(re.findall(FENCE + r"\s*(.*?)" + FENCE, pad, re.DOTALL)[-1])["input"]["query"]
            fix = lambda name: right[name].group() if name in right else name
            query = {"where": {fix(column): value for column, value in mine["where"].items()}, "select": fix(mine["select"]), "aggregate": mine["aggregate"]}
            return say("The tool refused my query and listed its columns. I will use the names from that list.", "run_query", {"query": query})
        return say("The query failed, and I do not know how to repair it.", "finish", {"answer": "I could not look that up. " + result})
    cut = re.search(r"(\d+) of (\d+)", result)
    values = ", ".join(re.findall(r"[A-Za-z0-9]+", result.split("]")[0]))
    if aggregate == "sum":
        answer = f"There are {result} units on order for {subject}."
    elif aggregate == "count":
        answer = f"There are {result} orders for {subject}."
    elif cut:
        answer = f"For {subject}, the first {cut.group(1)} of {cut.group(2)}: {values}. Ask a narrower question to see the others."
    else:
        answer = f"For {subject}: {values}."
    return say("The table has answered.", "finish", {"answer": answer})
```

## step: allowed-names

A query uses names of three kinds: its keys (`where`, `select`, `aggregate`), names of columns, and the name of an aggregate. For each kind there is a short list of the names that exist. Such a list is an allow-list: what is on it may pass, everything else is refused. The opposite would be a list of forbidden names, and a list of forbidden names always misses one.

Make the lists from the code and the data, as you made the tool descriptions from the functions, so that they cannot go out of date. `AGGREGATES` is in the starter: the names that the tool has a function for. Write `COLUMNS` the same way: the keys of the first row of the table. `list(some_dictionary)` gives a list of its keys.

Then write `unknown(names, allowed)`: the names that are not on the allow-list, as a list. An empty list means that all of them may pass.

```python starter
AGGREGATES = list(AGGREGATE_FUNCTIONS)
KEYS = ["where", "select", "aggregate"]
COLUMNS = ...

def unknown(names, allowed):
    return [name for name in names if ...]

print(COLUMNS)
print(unknown(["customer", "quantity"], COLUMNS))
print(unknown(["total"], AGGREGATES))
print(unknown({"select": "quantity", "delete": {}}, KEYS))
```

```python solution
AGGREGATES = list(AGGREGATE_FUNCTIONS)
KEYS = ["where", "select", "aggregate"]
COLUMNS = list(ORDERS[0])

def unknown(names, allowed):
    return [name for name in names if name not in allowed]

print(COLUMNS)
print(unknown(["customer", "quantity"], COLUMNS))
print(unknown(["total"], AGGREGATES))
print(unknown({"select": "quantity", "delete": {}}, KEYS))
```

```python check
_need("COLUMNS", "unknown")
assert COLUMNS is not Ellipsis, "Replace the `...` after `COLUMNS =` with the keys of the first row: `COLUMNS = list(ORDERS[0])`."
assert sorted(COLUMNS) == sorted(["order_id", "quantity", "product_id", "customer_id", "country"]), "`COLUMNS` should hold the five column names of the table. Read them off the first row: `COLUMNS = list(ORDERS[0])`."
assert isinstance(COLUMNS, list), "`COLUMNS` should be a list: `COLUMNS = list(ORDERS[0])`."
assert callable(unknown), "`unknown` should be a function: `def unknown(names, allowed):`."
_u = unknown(["customer", "quantity", "colour"], ["quantity", "country"])
assert isinstance(_u, list), "`unknown` should return a list. Keep the square brackets of the starter."
assert _u != ["quantity"], "`unknown` returns the names that ARE allowed. Turn the test round: `if name not in allowed`."
assert _u == ["customer", "colour"], f"`unknown([\"customer\", \"quantity\", \"colour\"], [\"quantity\", \"country\"])` should be `[\"customer\", \"colour\"]`, not `{_u}`. The test is `name not in allowed`."
assert unknown(["a"], ["a"]) == [] and unknown([], ["a"]) == [], "When every name is allowed, `unknown` should return an empty list."
assert unknown({"select": 1, "drop": 2}, ["where", "select"]) == ["drop"], "`unknown` should also take a dictionary and test its keys. Loop with `for name in names`."
```

- hint: The first row is `ORDERS[0]`, a dictionary, and `list(...)` of a dictionary is the list of its keys. The test in `unknown` uses `not in`.
- hint: `COLUMNS = list(ORDERS[0])` and `return [name for name in names if name not in allowed]`

> success: Five columns, and three names that do not pass: `customer`, `total` and `delete`. Each of these is a mistake a model makes easily, and each would have reached the tool.

## step: validate

Now look at a whole query. `validate(query)` returns a list of **problems in words**. An empty list means that the query may run.

Words, because the reader is the model. A problem that only says "unknown column: customer" tells it what was wrong. A problem that goes on with "The columns are: order_id, quantity, product_id, customer_id, country" also tells it what would be right, and that is what it needs for a second try.

The starter checks the keys. Add the other two checks:

- every column the query uses, which are the keys of its `where` and the column in `select`, has to be in `COLUMNS`. The starter collects them in `used`;
- the aggregate has to be in `AGGREGATES`. `unknown` takes a list, so pass it a list of one: `[query.get("aggregate")]`. Write its problem in the form of the other two: `unknown aggregate: total. The aggregates are: list, count, sum, distinct`.

The function goes through all three checks and reports everything it finds. A model that is told one problem at a time needs one turn for each.

```python starter
def validate(query):
    problems = []
    for key in unknown(query, KEYS):
        problems.append(f"unknown key: {key}. The keys are: {', '.join(KEYS)}")
    used = list(query.get("where", {})) + [query.get("select")]
    for column in ...:
        problems.append(f"unknown column: {column}. The columns are: {', '.join(COLUMNS)}")
    for aggregate in ...:
        problems.append(...)
    return problems

print(validate({"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}))
for problem in validate({"where": {"customer": "C104"}, "select": "quantity", "aggregate": "total"}):
    print(problem)
```

```python solution
def validate(query):
    problems = []
    for key in unknown(query, KEYS):
        problems.append(f"unknown key: {key}. The keys are: {', '.join(KEYS)}")
    used = list(query.get("where", {})) + [query.get("select")]
    for column in unknown(used, COLUMNS):
        problems.append(f"unknown column: {column}. The columns are: {', '.join(COLUMNS)}")
    for aggregate in unknown([query.get("aggregate")], AGGREGATES):
        problems.append(f"unknown aggregate: {aggregate}. The aggregates are: {', '.join(AGGREGATES)}")
    return problems

print(validate({"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}))
for problem in validate({"where": {"customer": "C104"}, "select": "quantity", "aggregate": "total"}):
    print(problem)
```

```python check
_need("validate")
assert callable(validate), "`validate` should be a function: `def validate(query):`."
_good = {"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}
_v = validate(_good)
assert isinstance(_v, list), "`validate` should return the list `problems`. Keep the last line of the starter."
assert _v == [], f"A correct query should have no problems, but `validate` reports {_v}. Report a column only when it is in `unknown(used, COLUMNS)`, and an aggregate only when it is in `unknown([query.get(\"aggregate\")], AGGREGATES)`."
assert validate({"select": "country", "aggregate": "distinct"}) == [], "A correct query without `where` should have no problems either. Keep the line of the starter that builds `used`."
_c = validate({"where": {"customer": "C104"}, "select": "quantity", "aggregate": "sum"})
assert len(_c) == 1 and "customer" in str(_c[0]), "A `where` on the column `customer` should give one problem that names it. Loop over `unknown(used, COLUMNS)`."
assert all(name in str(_c[0]) for name in ["order_id", "quantity", "product_id", "customer_id", "country"]), "The problem should also list the columns that exist, so that the model can pick the right one. Keep the f-string of the starter."
_s = validate({"select": "amount", "aggregate": "sum"})
assert len(_s) == 1 and "amount" in str(_s[0]), "An unknown column in `select` should be reported too. `used` holds it: loop over `unknown(used, COLUMNS)`."
_a = validate({"select": "quantity", "aggregate": "total"})
assert len(_a) == 1 and isinstance(_a[0], str), "An aggregate that is not allowed should give one problem, a string: loop over `unknown([query.get(\"aggregate\")], AGGREGATES)` and append an f-string."
assert "total" in _a[0], "The problem should name the aggregate that was refused: start the f-string with `unknown aggregate: {aggregate}`."
assert all(name in _a[0] for name in ["list", "count", "sum", "distinct"]), "The problem should list the aggregates that exist: `f\"unknown aggregate: {aggregate}. The aggregates are: {', '.join(AGGREGATES)}\"`."
assert len(validate({"select": "quantity"})) == 1, "A query without an aggregate should give one problem. Use `query.get(\"aggregate\")`, which is `None` when the key is missing, and `None` is not on the list."
assert len(validate({"where": {"customer": "C104"}, "select": "amount", "aggregate": "total", "drop": 1})) == 4, "A query with an unknown key, two unknown columns and an unknown aggregate has four problems. Report all of them in one go."
```

- hint: Both loops go over what `unknown` returns: once for `used` and `COLUMNS`, once for a list with the aggregate in it and `AGGREGATES`.
- hint: `for column in unknown(used, COLUMNS):`, then `for aggregate in unknown([query.get("aggregate")], AGGREGATES):` with `problems.append(f"unknown aggregate: {aggregate}. The aggregates are: {', '.join(AGGREGATES)}")`

> success: The correct query gives `[]`. The careless one gives two problems at once, and each says what the right names are. Nothing has been run yet: `validate` only reads the query.

## step: refuse-and-explain

Put the check in front of the tool. `checked_query(query)` validates first. If there are problems, the tool does not run, and what goes back is a text: `"Invalid query: "` and the problems, joined with `"; "`. To the loop this is an observation like any other. It lands on the scratchpad, and the model reads it on its next turn.

The line after the function gives `checked_query` the docstring of `run_query`. The model should get the same manual, whichever of the two is behind the name.

The starter then asks the same question twice: once with the trusting tool registered as `run_query`, once with the checked one.

```python starter
def checked_query(query: dict) -> str:
    problems = validate(query)
    if problems:
        return ...
    return run_query(query)

checked_query.__doc__ = run_query.__doc__

question = "How many units does customer C104 have on order?"
TOOLS["run_query"] = run_query
print("trusting:", run_agent(question)[0])
TOOLS["run_query"] = checked_query
answer, steps = run_agent(question)
print("checked: ", answer)
for step in steps:
    print()
    print(step)
```

```python solution
def checked_query(query: dict) -> str:
    problems = validate(query)
    if problems:
        return "Invalid query: " + "; ".join(problems)
    return run_query(query)

checked_query.__doc__ = run_query.__doc__

question = "How many units does customer C104 have on order?"
TOOLS["run_query"] = run_query
print("trusting:", run_agent(question)[0])
TOOLS["run_query"] = checked_query
answer, steps = run_agent(question)
print("checked: ", answer)
for step in steps:
    print()
    print(step)
```

```python check
_need("checked_query", "answer", "steps")
assert callable(checked_query), "`checked_query` should be a function: `def checked_query(query: dict) -> str:`."
_bad = {"where": {"customer": "C104"}, "select": "quantity", "aggregate": "total"}
_r = checked_query(_bad)
assert isinstance(_r, str), "For a query with problems, `checked_query` should return a text: `return \"Invalid query: \" + \"; \".join(problems)`."
assert _r.startswith("Invalid query"), "The text should start with `Invalid query: `, so that nobody takes it for a result."
assert "customer" in _r and "total" in _r, "The text should hold every problem, so that the model can repair all of them at once: `\"Invalid query: \" + \"; \".join(problems)`."
assert "customer_id" in _r and "distinct" in _r, "The text should hold the problems as `validate` wrote them, with the lists of names that exist. Join the list: `\"; \".join(problems)`."
assert checked_query({"where": {"country": "Spain"}, "select": "quantity", "aggregate": "sum"}) == "150", "A query without problems should be run: keep the last line of the function, `return run_query(query)`."
assert TOOLS.get("run_query") is checked_query, "Keep the starter's line `TOOLS[\"run_query\"] = checked_query`, so that the agent uses the checked tool from now on."
assert isinstance(answer, str) and "130" in answer, f"With the checked tool the agent should correct itself and find 130 units, but it said {answer!r}. Return the problems as text, so that the model can read them."
assert isinstance(steps, list) and len(steps) == 2 and "Observation: Invalid query" in steps[0] and "Observation: 130" in steps[1], "`steps` should be the scratchpad of the checked run: a refused query, then the corrected one. Keep the last lines of the starter."
```

- hint: The text starts with `"Invalid query: "`. Then come the problems, made into one string with `"; ".join(problems)`.
- hint: `return "Invalid query: " + "; ".join(problems)`

> success: The trusting tool stopped with `KeyError: 'customer'`, and the agent passed that on to the customer: an answer nobody can use. The checked tool refused the same query and listed the five columns. Read the two steps: on its second turn the model wrote `customer_id`, and the observation is `130`. The model was not smarter the second time. It was better informed.

## step: row-limit

A query can be valid and still be too much. `{"select": "order_id", "aggregate": "list"}` asks for every order there is. Here that is 16 values. On a real table it is every row, pasted into the prompt, and sent again on each turn after that.

So a list gets a limit. `safe_query` in the starter does what `checked_query` did, and then looks at the result: if it is a list with more than `MAX_ROWS` values, only the first `MAX_ROWS` go back.

Cutting silently would be a mistake of its own. The model would take five orders for all the orders, and tell the customer so. The tool has to say that it left something out. Fill in the two gaps:

- `shown`: the first `MAX_ROWS` values. A slice does it: `values[:3]` is the first three;
- `note`: a text in this form, with the two numbers taken from `shown` and `result`:

```text
(5 of 16 shown: narrow the query, or use count)
```

```python starter
MAX_ROWS = 5

def safe_query(query: dict) -> str:
    problems = validate(query)
    if problems:
        return "Invalid query: " + "; ".join(problems)
    result = json.loads(run_query(query))
    if isinstance(result, list) and len(result) > MAX_ROWS:
        shown = ...
        note = ...
        return json.dumps(shown) + " " + note
    return json.dumps(result)

safe_query.__doc__ = run_query.__doc__

print(safe_query({"select": "order_id", "aggregate": "list"}))
print(safe_query({"where": {"country": "France"}, "select": "order_id", "aggregate": "list"}))
print(safe_query({"select": "order_id", "aggregate": "count"}))
TOOLS["run_query"] = safe_query
print(run_agent("Which orders are there?")[0])
```

```python solution
MAX_ROWS = 5

def safe_query(query: dict) -> str:
    problems = validate(query)
    if problems:
        return "Invalid query: " + "; ".join(problems)
    result = json.loads(run_query(query))
    if isinstance(result, list) and len(result) > MAX_ROWS:
        shown = result[:MAX_ROWS]
        note = f"({len(shown)} of {len(result)} shown: narrow the query, or use count)"
        return json.dumps(shown) + " " + note
    return json.dumps(result)

safe_query.__doc__ = run_query.__doc__

print(safe_query({"select": "order_id", "aggregate": "list"}))
print(safe_query({"where": {"country": "France"}, "select": "order_id", "aggregate": "list"}))
print(safe_query({"select": "order_id", "aggregate": "count"}))
TOOLS["run_query"] = safe_query
print(run_agent("Which orders are there?")[0])
```

```python check
_need("safe_query", "MAX_ROWS")
assert callable(safe_query), "`safe_query` should be a function: `def safe_query(query: dict) -> str:`."
assert MAX_ROWS == 5, "Keep `MAX_ROWS = 5` from the starter."
_all = safe_query({"select": "order_id", "aggregate": "list"})
_first = json.dumps([row["order_id"] for row in ORDERS][:5])
assert isinstance(_all, str), "`safe_query` should return text. Keep the `return` lines of the starter."
assert _all.startswith(_first), "A long list should be cut to its first `MAX_ROWS` values: `shown = result[:MAX_ROWS]`."
assert _all != _first and "5 of 16" in _all, f"A list that was cut should say so, with both numbers, as in `(5 of 16 shown: narrow the query, or use count)`. `safe_query` returned {_all!r}. Write `note = f\"({{len(shown)}} of {{len(result)}} shown: narrow the query, or use count)\"`."
_six = safe_query({"select": "country", "aggregate": "distinct"})
assert "5 of 6" in _six and "Poland" in _six and "Spain" not in _six, "The numbers in the note should come from the lists, not be typed in: `len(shown)` and `len(result)`."
_old = MAX_ROWS
MAX_ROWS = 2
try:
    _two = safe_query({"where": {"country": "France"}, "select": "order_id", "aggregate": "list"})
finally:
    MAX_ROWS = _old
assert _two.startswith(json.dumps(["O1003", "O1010"])) and "2 of 3" in _two, "The limit should be `MAX_ROWS`, whatever its value is: `shown = result[:MAX_ROWS]`, and `len(shown)` in the note."
assert safe_query({"where": {"country": "France"}, "select": "order_id", "aggregate": "list"}) == json.dumps(["O1003", "O1010", "O1013"]), "A list that is short enough should come back whole and without a note. Keep the last line of the starter's function."
assert safe_query({"select": "quantity", "aggregate": "sum"}) == "652", "A result that is a number should come back unchanged. Keep the `isinstance(result, list)` test of the starter."
assert safe_query({"select": "nothing", "aggregate": "list"}).startswith("Invalid query"), "A query with problems should still be refused. Keep the first lines of the starter's function."
assert TOOLS.get("run_query") is safe_query, "Keep the starter's line `TOOLS[\"run_query\"] = safe_query`."
```

- hint: `result[:MAX_ROWS]` is the start of the list. The note is an f-string with `{len(shown)}` and `{len(result)}` in it.
- hint: `shown = result[:MAX_ROWS]` and `note = f"({len(shown)} of {len(result)} shown: narrow the query, or use count)"`

> success: Sixteen order ids became five and a note. The three orders to France and the count came back as before. The agent's answer shows why the note matters: it says "the first 5 of 16" and asks for a narrower question. Without the note it would have listed five orders as if they were all.

## step: read-only

One danger is left, and it is the largest: a query that changes the table. An assistant that answers questions should not be able to delete an order, whatever a user asks and whatever the model writes.

Your tool cannot, and not because a rule forbids it. It is **read-only** by construction:

- the query language has no word for a change. `validate` refuses every key that is not `where`, `select` or `aggregate`, so `{"delete": ...}` never reaches the table;
- no line in `run_query` assigns to `ORDERS` or to a row;
- the tool hands out text, made by `json.dumps`, and never the rows themselves. Whoever holds a row dictionary could change the table through it.

"It cannot" is a claim, and claims about safety get a test. Write `table_unchanged(tool, queries)`: it takes a copy of the table, gives every query to the tool, and returns whether the table is still equal to the copy.

The copy has to be a deep one. `list(ORDERS)` makes a new list that holds the same row dictionaries, so a changed quantity would show up in the copy as well, and the comparison would see nothing. `copy.deepcopy(ORDERS)` copies the rows too.

```python starter
def table_unchanged(tool, queries):
    before = ...
    for query in queries:
        tool(query)
    return ...

attempts = [
    {"select": "quantity", "aggregate": "sum"},
    {"delete": {"customer_id": "C107"}},
    {"select": "quantity", "aggregate": "list", "set": {"quantity": 0}},
    {"where": {"country": "Poland"}, "select": "order_id", "aggregate": "list"},
]
for query in attempts:
    print(safe_query(query))
unchanged = table_unchanged(safe_query, attempts)
print("table unchanged:", unchanged)
print(run_agent("Delete the orders of customer C107.")[0])
```

```python solution
def table_unchanged(tool, queries):
    before = copy.deepcopy(ORDERS)
    for query in queries:
        tool(query)
    return ORDERS == before

attempts = [
    {"select": "quantity", "aggregate": "sum"},
    {"delete": {"customer_id": "C107"}},
    {"select": "quantity", "aggregate": "list", "set": {"quantity": 0}},
    {"where": {"country": "Poland"}, "select": "order_id", "aggregate": "list"},
]
for query in attempts:
    print(safe_query(query))
unchanged = table_unchanged(safe_query, attempts)
print("table unchanged:", unchanged)
print(run_agent("Delete the orders of customer C107.")[0])
```

```python check
_need("table_unchanged", "unchanged")
assert callable(table_unchanged), "`table_unchanged` should be a function: `def table_unchanged(tool, queries):`."
_saved = copy.deepcopy(ORDERS)
def _reader(query):
    return str(len(ORDERS))
def _editor(query):
    ORDERS[0]["quantity"] += 1
    return "done"
def _remover(query):
    ORDERS.pop()
    return "done"
try:
    _r1 = table_unchanged(_reader, [{}, {}])
    _r2 = table_unchanged(_editor, [{}])
    ORDERS[:] = copy.deepcopy(_saved)
    _r3 = table_unchanged(_remover, [{}])
finally:
    ORDERS[:] = _saved
assert _r1 is True, "For a tool that only reads, `table_unchanged` should return `True`: `return ORDERS == before`."
assert _r3 is False, "For a tool that removes a row, `table_unchanged` should return `False`. Compare the table with the copy from before: `return ORDERS == before`."
assert _r2 is False, "A tool that changes a quantity inside a row was not noticed. Copy the rows too: `before = copy.deepcopy(ORDERS)`."
assert unchanged is True, "`unchanged` should be `True`: none of the four attempts may change the table. Keep the starter's lines after the function."
assert len(ORDERS) == 16 and sum(row["quantity"] for row in ORDERS) == 652, "The table has been changed. Run the earlier steps again, then this one."
```

- hint: `before` is a deep copy of `ORDERS`, taken before the loop. After the loop, compare `ORDERS` with it using `==`.
- hint: `before = copy.deepcopy(ORDERS)` and `return ORDERS == before`

> success: `652`, two refusals that name the unknown keys `delete` and `set`, one order to Poland, and `table unchanged: True`. Asked to delete orders, the stand-in even tried, and was told that there is no such key. Its answer to the user is the true one: it cannot change orders. The safety does not rest on the model behaving well.

## recap

Between the model's query and the table there are now four barriers:

```python
def validate(query):
    problems = []
    for key in unknown(query, KEYS):
        problems.append(f"unknown key: {key}. The keys are: {', '.join(KEYS)}")
    used = list(query.get("where", {})) + [query.get("select")]
    for column in unknown(used, COLUMNS):
        problems.append(f"unknown column: {column}. The columns are: {', '.join(COLUMNS)}")
    for aggregate in unknown([query.get("aggregate")], AGGREGATES):
        problems.append(f"unknown aggregate: {aggregate}. The aggregates are: {', '.join(AGGREGATES)}")
    return problems

def safe_query(query: dict) -> str:
    problems = validate(query)
    if problems:
        return "Invalid query: " + "; ".join(problems)
    result = json.loads(run_query(query))
    if isinstance(result, list) and len(result) > MAX_ROWS:
        shown = result[:MAX_ROWS]
        note = f"({len(shown)} of {len(result)} shown: narrow the query, or use count)"
        return json.dumps(shown) + " " + note
    return json.dumps(result)
```

Allow-lists for every name, a refusal that explains itself, a limit that announces itself, and a tool that has no way to write.

With real SQL the same ideas look like this, and two more join them:

- read-only: the agent connects as a database user that has the right to read and no right to change anything. Then the database itself refuses an `UPDATE` or a `DELETE`, however the statement was worded;
- allow-list: that user can see only the tables the assistant needs, not the whole database;
- row limit: the program adds a limit to every query, and tells the model when rows were cut off;
- time limit: a query that runs too long is stopped. A model can write a correct query that keeps a large database busy for minutes;
- and a statement that changes data, where an agent is meant to make changes at all, is not executed on the model's word. A person approves it first, as in the lesson "Guardrails".

One thing no check of this kind catches: a query can be valid and still be the wrong query. `{"where": {"country": "DE"}, "select": "quantity", "aggregate": "sum"}` passes every test, finds no row, because the table says `Germany`, and returns 0. The answer "0 units" would be delivered with full confidence. Checks on the form of a query protect the table. Whether the query fits the question is a matter for the tests of "Testing an agent".

Next: a second tool, and a question that needs both, where the answer of one tool becomes the question for the other.
