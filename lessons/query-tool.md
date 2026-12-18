---
title: Ask the table, not the model
summary: Give the agent one tool that runs a small query on the orders table: filter, pick a column, aggregate. The tool adds up, not the model.
minutes: 12
level: Intermediate
concepts: query tool, filter, aggregate, division of work, SQL
---

"How many units does customer C104 have on order?" A language model cannot know. The orders of Fernhill Garden Supply were never part of its training, and they change every day. If it answers anyway, the number is made up.

You could paste the whole table into the prompt. For sixteen rows that works. A real table with millions of rows does not fit, and even when a table fits, the model would have to find the right rows and add up their quantities by reading. Language models are unreliable at exactly that: counting the items of a long list, and adding many numbers. A wrong total looks as confident as a right one.

So the division of work is this. **The model says what it wants to know. A tool looks it up and does the arithmetic.** The model must not answer from memory, and it must not count rows itself.

One tool for each kind of question (units of a customer, orders to a country, products of a customer) would never be finished. One tool that takes a small **query** covers them all. A query here is a JSON object with three parts:

```text
{"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}
```

`where` picks rows, `select` picks a column, and `aggregate` says what to do with the values: `list` them, `count` them, `sum` them, or give the `distinct` ones. In this lesson you build the three parts, make them a tool, and let the agent of the last lesson use it. The loop from that lesson is in the setup, finished: `run_agent(question)` returns the answer and the scratchpad. It builds the prompt from whatever is in `TOOLS`, and at the start that is only `finish`.

`model` is a stand-in: a short Python function with fixed rules, written for this lesson so that it runs in your browser. It reads the prompt, and when the prompt names a tool `run_query`, it writes a query for it. A real agent calls a model's API at that one line, and nothing else in your code changes.

```python setup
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

def finish(answer: str) -> str:
    """Give the final answer to the user. Use it as soon as you know the answer."""
    return answer

TOOLS = {"finish": finish}

def describe(func):
    """The text about one tool, read off its function. A docstring of several lines becomes one line."""
    schema = {name: kind.__name__ for name, kind in func.__annotations__.items() if name != "return"}
    purpose = " ".join((func.__doc__ or "").split())
    return f"Tool: {func.__name__}\nWhat it does: {purpose}\nArguments: {json.dumps(schema)}"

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

# The loop of the last lesson.
def build_prompt(question, scratchpad):
    tools = "\n\n".join(describe(func) for func in TOOLS.values())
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
    It never answers a question about the orders from memory: it writes a query for run_query."""
    asked = re.search(r"^Question: (.+)$", prompt, re.MULTILINE)
    listed = re.search(r"one of \[(.*?)\]", prompt)
    names = listed.group(1).split(", ") if listed else []
    if not asked or "finish" not in names:
        return "I cannot work with this prompt: I find no question in it, or no list of tools."
    question = asked.group(1)
    seen = re.findall(r"^Observation: (.*)$", prompt.split("Steps so far:")[-1], re.MULTILINE)
    if "run_query" not in names:
        return say("I have no tool that reads the orders, and I must not guess.", "finish", {"answer": "I cannot look that up: I have no tool that reads the orders table."})
    where, about = {}, []
    patterns = [(r"\b(C\d{3})\b", "customer_id", "customer "), (r"\b(P\d{2})\b", "product_id", "product "), (r"\b(?:to|in|for|from) ([A-Z][a-z]+)\b", "country", "")]
    for pattern, column, word in patterns:
        found = re.search(pattern, question)
        if found:
            where[column] = found.group(1)
            about.append(word + found.group(1))
    subject = " and ".join(about) or "all customers"
    plans = [("units", "quantity", "sum"), ("how many orders", "order_id", "count"), ("which orders", "order_id", "list"),
             ("which products", "product_id", "distinct"), ("which customers", "customer_id", "distinct"), ("which countries", "country", "distinct")]
    plan = [(select, aggregate) for words, select, aggregate in plans if words in question.lower()]
    if not plan:
        return say("This is not a question I can turn into a query.", "finish", {"answer": "Ask me about the orders: units, orders, products, customers or countries."})
    select, aggregate = plan[0]
    if not seen:
        query = {"where": where, "select": select, "aggregate": aggregate}
        return say(f"I must not guess. I will ask the table for the {aggregate} of {select}.", "run_query", {"query": query})
    result = seen[-1]
    if result.startswith("Error"):
        return say("The query failed.", "finish", {"answer": "I could not look that up. " + result})
    if aggregate == "sum":
        answer = f"There are {result} units on order for {subject}."
    elif aggregate == "count":
        answer = f"There are {result} orders for {subject}."
    else:
        answer = f"For {subject}: {', '.join(re.findall(r'[A-Za-z0-9]+', result))}."
    return say("The table has answered.", "finish", {"answer": answer})
```

## step: where

The first part of a query picks rows. `{"country": "Germany"}` means: the rows whose `country` is `"Germany"`. With two entries, such as `{"country": "Germany", "product_id": "P13"}`, a row has to pass both.

Write `filter_rows(rows, where)`. The starter has the list comprehension and a call of `all(...)`, which is `True` when every test inside it is true. Fill in the test for one pair of column and value: the row's entry for that column is equal to the value.

`all` of no tests at all is `True`. So an empty `where` keeps every row, which is what you want when a question is about the whole table.

```python starter
def filter_rows(rows, where):
    return [row for row in rows if all(... for column, value in where.items())]

for row in filter_rows(ORDERS, {"country": "Germany"}):
    print(row)
print(len(filter_rows(ORDERS, {"country": "Germany", "product_id": "P13"})), "of them for product P13")
print(len(filter_rows(ORDERS, {})), "rows for an empty where")
```

```python solution
def filter_rows(rows, where):
    return [row for row in rows if all(row[column] == value for column, value in where.items())]

for row in filter_rows(ORDERS, {"country": "Germany"}):
    print(row)
print(len(filter_rows(ORDERS, {"country": "Germany", "product_id": "P13"})), "of them for product P13")
print(len(filter_rows(ORDERS, {})), "rows for an empty where")
```

```python check
_need("filter_rows")
assert callable(filter_rows), "`filter_rows` should be a function: `def filter_rows(rows, where):`."
_g = filter_rows(ORDERS, {"country": "Germany"})
assert isinstance(_g, list), "`filter_rows` should return a list of rows. Keep the square brackets of the starter."
assert len(_g) != len(ORDERS), "Every row came back for `{\"country\": \"Germany\"}`. The test compares the row with the value: `row[column] == value`."
assert _g == [row for row in ORDERS if row["country"] == "Germany"], "`filter_rows(ORDERS, {\"country\": \"Germany\"})` should give the four orders that go to Germany. The test is `row[column] == value`."
_two = filter_rows(ORDERS, {"country": "Germany", "product_id": "P13"})
assert _two == [row for row in ORDERS if row["country"] == "Germany" and row["product_id"] == "P13"], "With two entries in `where`, a row has to pass both. Keep `all(...)` from the starter, with `row[column] == value` inside."
assert filter_rows(ORDERS, {}) == ORDERS, "An empty `where` should keep every row. Keep `all(...)` from the starter: `all` of no tests is `True`."
_rows = [{"size": 1, "colour": "red"}, {"size": 2, "colour": "red"}, {"size": 2, "colour": "blue"}]
try:
    _other = filter_rows(_rows, {"size": 2})
except Exception:
    _other = None
assert _other == _rows[1:], "`filter_rows` should filter the rows it is given, whatever their columns are. Use the parameters `rows` and `where`, not `ORDERS`."
```

- hint: `row[column]` is what this row has in that column. Compare it with `value`, using `==`.
- hint: `return [row for row in rows if all(row[column] == value for column, value in where.items())]`

> success: Four orders go to Germany, one of them for product P13, and an empty `where` keeps all 16 rows. Notice what did the finding: a comparison, run by Python, on every row. Nothing was read and judged.

## step: select

The second part picks one column. A question about units needs the `quantity` of each row, a question about products needs the `product_id`.

Write `pick(rows, column)`: the list of each row's value in that column, in the order of the rows.

```python starter
def pick(rows, column):
    return ...

rows = filter_rows(ORDERS, {"customer_id": "C104"})
print(pick(rows, "quantity"))
print(pick(rows, "product_id"))
```

```python solution
def pick(rows, column):
    return [row[column] for row in rows]

rows = filter_rows(ORDERS, {"customer_id": "C104"})
print(pick(rows, "quantity"))
print(pick(rows, "product_id"))
```

```python check
_need("pick")
assert callable(pick), "`pick` should be a function: `def pick(rows, column):`."
_r = [row for row in ORDERS if row["customer_id"] == "C104"]
_p = pick(_r, "quantity")
assert isinstance(_p, list), "`pick` should return a list, one value for each row: `[row[column] for row in rows]`."
assert _p == [25, 60, 10, 35], f"`pick` of the quantities of customer C104 should be `[25, 60, 10, 35]`, not `{_p}`. Write `[row[column] for row in rows]`."
assert pick(_r, "product_id") == ["P14", "P13", "P11", "P12"], "`pick` should read whichever column it is asked for: `row[column]`, not `row[\"quantity\"]`."
assert pick(ORDERS[:2], "country") == ["Germany", "Norway"], "`pick` should use the rows it is given: `for row in rows`."
assert pick([], "quantity") == [], "For no rows, `pick` should give an empty list."
```

- hint: A list comprehension over `rows`. For each row, take the entry under `column`.
- hint: `return [row[column] for row in rows]`

> success: `[25, 60, 10, 35]`: the four quantities of customer C104, and nothing else. The answer to the question from the top of the lesson is the sum of these four numbers. The next part of the query says who adds them.

## step: aggregate

The third part turns the list of values into the answer. To **aggregate** is to make one result out of many values. The query names one of four ways:

- `"list"`: the values as they are;
- `"count"`: how many there are;
- `"sum"`: their total;
- `"distinct"`: each different value once, in sorted order.

Python has a function for the first three: `list`, `len` and `sum`. For the last, write `distinct(values)`. `set(values)` drops the repeats, and `sorted(...)` makes a sorted list of what is left.

Then complete `AGGREGATES`, a dictionary from each name to its function. It is the same idea as a registry of tools: the name comes from the model, and the dictionary leads to code you wrote.

```python starter
def distinct(values):
    return ...

AGGREGATES = {
    "list": list,
    "count": ...,
    "sum": ...,
    "distinct": distinct,
}

quantities = pick(filter_rows(ORDERS, {"customer_id": "C104"}), "quantity")
print("count:", AGGREGATES["count"](quantities))
print("sum:", AGGREGATES["sum"](quantities))
print("distinct:", AGGREGATES["distinct"](pick(ORDERS, "country")))
```

```python solution
def distinct(values):
    return sorted(set(values))

AGGREGATES = {
    "list": list,
    "count": len,
    "sum": sum,
    "distinct": distinct,
}

quantities = pick(filter_rows(ORDERS, {"customer_id": "C104"}), "quantity")
print("count:", AGGREGATES["count"](quantities))
print("sum:", AGGREGATES["sum"](quantities))
print("distinct:", AGGREGATES["distinct"](pick(ORDERS, "country")))
```

```python check
_need("distinct", "AGGREGATES")
assert callable(distinct), "`distinct` should be a function: `def distinct(values):`."
_d = distinct(["b", "a", "b", "c", "a"])
assert not isinstance(_d, set), "`distinct` returns a set. Make a sorted list of it: `sorted(set(values))`."
assert isinstance(_d, list) and sorted(_d) == ["a", "b", "c"], "`distinct([\"b\", \"a\", \"b\", \"c\", \"a\"])` should hold each value once: `sorted(set(values))`."
assert _d == ["a", "b", "c"], "Sort the values, so that the same query gives the same answer every time: `sorted(set(values))`."
assert distinct([3, 1, 3]) == [1, 3], "`distinct` should work for numbers as well: `sorted(set(values))`."
assert isinstance(AGGREGATES, dict) and set(AGGREGATES) == {"list", "count", "sum", "distinct"}, "`AGGREGATES` should have the four keys of the starter: \"list\", \"count\", \"sum\" and \"distinct\"."
assert all(callable(f) for f in AGGREGATES.values()), "Every value in `AGGREGATES` should be a function, written without parentheses: `\"count\": len` and `\"sum\": sum`."
assert AGGREGATES["count"]([5, 5, 7]) == 3 and AGGREGATES["count"]([]) == 0, "`\"count\"` should lead to a function that says how many values there are: `\"count\": len`."
assert AGGREGATES["sum"]([5, 5, 7]) == 17 and AGGREGATES["sum"]([]) == 0, "`\"sum\"` should lead to a function that adds the values up: `\"sum\": sum`."
assert AGGREGATES["list"]([2, 1]) == [2, 1] and AGGREGATES["distinct"]([2, 1, 2]) == [1, 2], "Keep `\"list\": list` and `\"distinct\": distinct` from the starter."
```

- hint: The two missing entries are functions that Python already has. Write their names without parentheses, as `list` is written in the first entry.
- hint: `return sorted(set(values))`, then `"count": len,` and `"sum": sum,`

> success: `count: 4`, `sum: 130`, and six countries. The addition 25 + 60 + 10 + 35 was done by `sum`, which is as exact on the four hundredth number as on the first.

## step: run-query

Put the three parts together in one function, and that function is the tool.

`run_query(query)` takes a query as a dictionary. The starter has the first line of the body: the rows that pass `where`, or all rows when the query has no `where`. Add the other two:

- `values`: the column named by `query["select"]`, picked from those rows;
- `result`: the function that `AGGREGATES` has for `query["aggregate"]`, called with the values.

The tool returns text, as every tool does. `json.dumps` writes a number as `130` and a list as `[25, 60, 10, 35]`.

Read the docstring before you go on. From the first lesson of this track you know where it ends up: it is the model's whole manual for the query language, so it names the three keys, the four aggregates and the columns.

```python starter
def run_query(query: dict) -> str:
    """Ask the orders table a question. The query is a JSON object with three keys:
    "where", an object from column to value that picks the rows (leave it out for all rows);
    "select", the column to read; "aggregate", one of "list", "count", "sum", "distinct".
    The columns are order_id, quantity, product_id, customer_id, country."""
    rows = filter_rows(ORDERS, query.get("where", {}))
    values = ...
    result = ...
    return json.dumps(result)

print(run_query({"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}))
print(run_query({"where": {"country": "France"}, "select": "order_id", "aggregate": "list"}))
print(run_query({"select": "product_id", "aggregate": "distinct"}))
```

```python solution
def run_query(query: dict) -> str:
    """Ask the orders table a question. The query is a JSON object with three keys:
    "where", an object from column to value that picks the rows (leave it out for all rows);
    "select", the column to read; "aggregate", one of "list", "count", "sum", "distinct".
    The columns are order_id, quantity, product_id, customer_id, country."""
    rows = filter_rows(ORDERS, query.get("where", {}))
    values = pick(rows, query["select"])
    result = AGGREGATES[query["aggregate"]](values)
    return json.dumps(result)

print(run_query({"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}))
print(run_query({"where": {"country": "France"}, "select": "order_id", "aggregate": "list"}))
print(run_query({"select": "product_id", "aggregate": "distinct"}))
```

```python check
_need("run_query")
assert callable(run_query), "`run_query` should be a function: `def run_query(query: dict) -> str:`."
def _ref(q):
    _v = [row[q["select"]] for row in ORDERS if all(row[c] == v for c, v in q.get("where", {}).items())]
    return {"list": list, "count": len, "sum": sum, "distinct": lambda x: sorted(set(x))}[q["aggregate"]](_v)
def _same(q):
    try:
        return json.loads(run_query(q)) == _ref(q)
    except Exception:
        return False
_q = {"where": {"customer_id": "C102"}, "select": "quantity", "aggregate": "sum"}
_out = run_query(_q)
assert _out != "null", "`run_query` has no result yet. Fill in `values` and `result`."
assert isinstance(_out, str), "`run_query` should return text. Keep `return json.dumps(result)` from the starter."
assert _out != json.dumps([12, 45]), "The values are picked, but not aggregated. Look the function up and call it: `result = AGGREGATES[query[\"aggregate\"]](values)`."
assert _out == "57", f"The sum of the quantities of customer C102 should be `57`, not `{_out}`. Write `values = pick(rows, query[\"select\"])` and `result = AGGREGATES[query[\"aggregate\"]](values)`."
assert _same({"where": {"country": "Spain"}, "select": "order_id", "aggregate": "list"}), "A `list` query should return the picked values as they are. Pick the column the query names: `pick(rows, query[\"select\"])`."
assert _same({"where": {"country": "Germany"}, "select": "customer_id", "aggregate": "distinct"}) and _same({"where": {"product_id": "P11"}, "select": "order_id", "aggregate": "count"}), "`run_query` should use the aggregate the query names, whichever it is: `AGGREGATES[query[\"aggregate\"]](values)`."
assert _same({"select": "quantity", "aggregate": "sum"}), "A query without `where` should use all rows. Keep the first line of the body from the starter."
assert run_query.__doc__ and run_query.__annotations__.get("query") is dict, "Keep the docstring and the annotation `query: dict` of the starter. The model's description of the tool is made from them."
```

- hint: `pick` needs the rows and a column name, and the column name is in the query. `AGGREGATES[...]` gives a function, and a function is called with parentheses.
- hint: `values = pick(rows, query["select"])` and `result = AGGREGATES[query["aggregate"]](values)`

> success: `130`, then the three orders that go to France, then the five products. Filter, pick, aggregate: three short functions answer every question of this shape, and the table can grow to any size without the prompt growing with it.

## step: the-tool-adds

Before the agent gets the tool, sit in the model's seat and write three queries yourself. One rule decides how: **ask for the answer, not for the raw material.**

The question "How many units are on order in all?" can be put to the tool in two ways. With `"aggregate": "list"` the tool sends back sixteen numbers, and the model has to add them. With `"aggregate": "sum"` the tool sends back one number, and the model only has to repeat it. A model may well add sixteen numbers correctly. The longer the list, the more often it slips, and nothing in its answer tells you so. Code adds correctly every time.

The same holds for counting. Do not ask for the list of orders and count them: ask for the count.

Complete the three queries. The last lines of the starter run them, and then run the list version of the first one for comparison.

```python starter
# How many units are on order in all?
total_query = {"select": "quantity", "aggregate": ...}
# How many orders go to France?
france_query = {"where": ..., "select": "order_id", "aggregate": ...}
# Which customers have orders that go to Germany? Each one once.
german_query = ...

for query in [total_query, france_query, german_query]:
    print(run_query(query))
print("as a list:", run_query({"select": "quantity", "aggregate": "list"}))
```

```python solution
# How many units are on order in all?
total_query = {"select": "quantity", "aggregate": "sum"}
# How many orders go to France?
france_query = {"where": {"country": "France"}, "select": "order_id", "aggregate": "count"}
# Which customers have orders that go to Germany? Each one once.
german_query = {"where": {"country": "Germany"}, "select": "customer_id", "aggregate": "distinct"}

for query in [total_query, france_query, german_query]:
    print(run_query(query))
print("as a list:", run_query({"select": "quantity", "aggregate": "list"}))
```

```python check
_need("total_query", "france_query", "german_query")
def _ref(q):
    try:
        _v = [row[q["select"]] for row in ORDERS if all(row[c] == v for c, v in q.get("where", {}).items())]
        return {"list": list, "count": len, "sum": sum, "distinct": lambda x: sorted(set(x))}[q["aggregate"]](_v)
    except Exception as _err:
        return _err
assert all(isinstance(q, dict) for q in [total_query, france_query, german_query]), "Each query should be a dictionary such as `{\"where\": {\"country\": \"France\"}, \"select\": \"order_id\", \"aggregate\": \"count\"}`."
_t = _ref(total_query)
assert not isinstance(_t, Exception), "`total_query` cannot be run. It needs a column in `\"select\"` and one of \"list\", \"count\", \"sum\", \"distinct\" in `\"aggregate\"`."
assert not isinstance(_t, list), "`total_query` returns a list, and the model would have to add it up. Let the tool add: `\"aggregate\": \"sum\"`."
assert _t == sum(row["quantity"] for row in ORDERS), f"`total_query` should give the total of all quantities, {sum(row['quantity'] for row in ORDERS)}, not {_t}. Select `\"quantity\"` and aggregate with `\"sum\"`."
_f = _ref(france_query)
assert not isinstance(_f, Exception), "`france_query` cannot be run. Its `\"where\"` should be a dictionary from a column to a value: `{\"country\": \"France\"}`."
assert not isinstance(_f, list), "`france_query` returns a list, and the model would have to count it. Let the tool count: `\"aggregate\": \"count\"`."
assert _f == 3, f"`france_query` should count the orders that go to France, which is 3, not {_f}. Use `\"where\": {{\"country\": \"France\"}}` and `\"aggregate\": \"count\"`."
_g = _ref(german_query)
assert not isinstance(_g, Exception), "`german_query` cannot be run. Write it like the others: `{\"where\": {\"country\": \"Germany\"}, \"select\": \"customer_id\", \"aggregate\": \"distinct\"}`."
assert isinstance(_g, list) and set(_g) == {"C101", "C106"}, "`german_query` should give the customers with orders to Germany: select `\"customer_id\"` where the `country` is `\"Germany\"`."
assert _g == ["C101", "C106"], "Each customer should appear once. Use `\"aggregate\": \"distinct\"`, not `\"list\"`."
```

- hint: The three aggregates are `"sum"`, `"count"` and `"distinct"`. A `where` is a dictionary from a column to the value it must have.
- hint: `"aggregate": "sum"`, then `"where": {"country": "France"}` with `"aggregate": "count"`, then `german_query = {"where": {"country": "Germany"}, "select": "customer_id", "aggregate": "distinct"}`

> success: `652`, `3` and `["C101", "C106"]`. Compare the first with the last line of the output, the same question asked for as a list: sixteen numbers for the model to add, against one number to repeat. On a real table it would be thousands of numbers against one.

## step: ask-the-agent

Give the tool to the agent. Two lines do it.

Register `run_query` in `TOOLS`. The loop in the setup builds its prompt from that dictionary, so the docstring you read two steps ago now reaches the model. Then ask the question from the top of the lesson and keep the two values `run_agent` returns in `answer` and `steps`.

The starter asks once before the tool is there, so that you see both.

```python starter
question = "How many units does customer C104 have on order?"
TOOLS = {"finish": finish}
print("before:", run_agent(question)[0])

TOOLS["run_query"] = ...
answer, steps = ...
print("after: ", answer)
for step in steps:
    print()
    print(step)
```

```python solution
question = "How many units does customer C104 have on order?"
TOOLS = {"finish": finish}
print("before:", run_agent(question)[0])

TOOLS["run_query"] = run_query
answer, steps = run_agent(question)
print("after: ", answer)
for step in steps:
    print()
    print(step)
```

```python check
_need("answer", "steps")
assert callable(TOOLS.get("run_query")), "Register the tool under its name, without parentheses: `TOOLS[\"run_query\"] = run_query`."
assert "finish" in TOOLS, "Keep `finish` in `TOOLS`: the model needs it to hand over its answer. Keep the starter's line `TOOLS = {\"finish\": finish}`."
assert TOOLS["run_query"]({"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}) == "130", "The tool in `TOOLS` should be your `run_query` from the step before: `TOOLS[\"run_query\"] = run_query`."
assert isinstance(answer, str), "`answer` should be the agent's answer, a string: `answer, steps = run_agent(question)`."
assert "130" in answer, f"The agent should find 130 units for customer C104, but it said {answer!r}. Ask the starter's question: `answer, steps = run_agent(question)`."
assert isinstance(steps, list) and len(steps) == 1 and "Observation: 130" in steps[0], "`steps` should be the scratchpad of that run: one step, with the query and the observation `130`."
_a = run_agent("How many orders go to France?")[0]
assert _a == "There are 3 orders for France.", f"With the tool registered, the agent should also answer \"How many orders go to France?\" with \"There are 3 orders for France.\", not {_a!r}."
```

- hint: The registry gets one more entry: the name as a string on the left, the function without parentheses on the right. `run_agent(question)` returns two values.
- hint: `TOOLS["run_query"] = run_query` and `answer, steps = run_agent(question)`

> success: Before: "I cannot look that up", which is the honest answer of an agent without a tool. After: "There are 130 units on order for customer C104." Read the step: the model wrote `{"where": {"customer_id": "C104"}, "select": "quantity", "aggregate": "sum"}`, and the observation is `130`. The model never saw a single row of the table.

## recap

The tool is three short functions and a dictionary:

```python
def filter_rows(rows, where):
    return [row for row in rows if all(row[column] == value for column, value in where.items())]

def pick(rows, column):
    return [row[column] for row in rows]

def distinct(values):
    return sorted(set(values))

AGGREGATES = {"list": list, "count": len, "sum": sum, "distinct": distinct}

def run_query(query: dict) -> str:
    rows = filter_rows(ORDERS, query.get("where", {}))
    values = pick(rows, query["select"])
    result = AGGREGATES[query["aggregate"]](values)
    return json.dumps(result)
```

The model's part is to turn a question in everyday words into a query. The tool's part is to find, count and add. Each does what it is good at, and the answer rests on the table, not on the model's memory. The scratchpad shows the query, so you can check how every number was made.

Your query language is a small cut of a real one. In SQL, the query language of relational databases, the query the agent wrote reads:

```sql
SELECT SUM(quantity) FROM orders WHERE customer_id = 'C104';
```

Real systems of this kind let the model write SQL, and run it on a real database. The design is common enough to have a name, text-to-SQL. SQL can do far more than three keys: compare with "greater than", join several tables, group, sort. The division of work is the one you built here.

More power needs more care. A query written by a model can name a column that does not exist, ask for more rows than anyone should get, or, in SQL, change data. `run_query` runs whatever it is given.

Next: check a query before you run it, and tell the model what was wrong with it.
