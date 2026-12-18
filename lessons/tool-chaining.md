---
title: One answer, the next question
summary: Some questions need two tools in a row. Chain them by hand, then watch the agent do it, with the first result feeding the second call.
minutes: 11
level: Advanced
concepts: tool chaining, multi-step, scratchpad, model calls, tool choice
---

Somebody in customer service at Fernhill Garden Supply asks the assistant: "Customer C104 has an order. Is the weather a risk for the delivery?"

No single tool answers that. The orders table knows where the orders of C104 go, and nothing about weather. A weather tool knows the forecast for a city, and nothing about customers. The answer needs both, in the right order, and the second tool cannot even be asked before the first has answered: which city to check is in the first tool's result.

This is **tool chaining**: the output of one tool call becomes the input of the next. Nobody writes the chain into the program. The model works it out, one step at a time, because after each step it reads the scratchpad and sees what it knows now.

In this lesson you write the weather tool, do the chain once by hand, and then give both tools to the agent. You count what the chain costs in model calls, and you check that the agent leaves a tool alone when the question does not need it.

The setup holds the loop and the checked query tool of the last lessons, finished. The weather comes from `FORECASTS`, a small table of invented forecasts. A real weather tool would call a weather service over the network at that point. Its shape would be the same: a city goes in, a forecast comes out as text.

`model` is a stand-in: a short Python function with fixed rules, written for this lesson so that it runs in your browser. It does not have the chain built in as a fixed script. At every call it reads the observations in the prompt, and it takes the country for the weather question out of the first one. What a real model knows about the world, the stand-in has in `CAPITALS`: the capital of each country in the table. A real agent calls a model's API at that one line, and nothing else in your code changes.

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

# Invented forecasts for tomorrow. A real weather tool would ask a weather service.
FORECASTS = {
    "Berlin": "light rain, 9 degrees",
    "Hamburg": "storm, gusts of 100 km/h",
    "Paris": "sunny, 14 degrees",
    "Madrid": "sunny, 19 degrees",
    "Rome": "cloudy, 16 degrees",
    "Oslo": "heavy snow, -6 degrees",
    "Bergen": "rain, 4 degrees",
    "Warsaw": "fog, 2 degrees",
}

# What the stand-in knows about the world. A real model knows this, and far more, from its training.
CAPITALS = {"Germany": "Berlin", "France": "Paris", "Spain": "Madrid", "Italy": "Rome", "Norway": "Oslo", "Poland": "Warsaw"}

# The checked query tool of the last lesson, in short.
COLUMNS = list(ORDERS[0])
AGGREGATES = {"list": list, "count": len, "sum": sum, "distinct": lambda values: sorted(set(values))}
MAX_ROWS = 5

def run_query(query: dict) -> str:
    """Ask the orders table a question. The query is a JSON object with three keys:
    "where", an object from column to value that picks the rows (leave it out for all rows);
    "select", the column to read; "aggregate", one of "list", "count", "sum", "distinct".
    The columns are order_id, quantity, product_id, customer_id, country."""
    names = list(query.get("where", {})) + [query.get("select")]
    if set(query) - {"where", "select", "aggregate"} or set(names) - set(COLUMNS) or query.get("aggregate") not in AGGREGATES:
        return f"Invalid query. Keys: where, select, aggregate. Columns: {', '.join(COLUMNS)}. Aggregates: {', '.join(AGGREGATES)}."
    rows = [row for row in ORDERS if all(row[column] == value for column, value in query.get("where", {}).items())]
    result = AGGREGATES[query["aggregate"]]([row[query["select"]] for row in rows])
    if isinstance(result, list) and len(result) > MAX_ROWS:
        return f"{json.dumps(result[:MAX_ROWS])} ({MAX_ROWS} of {len(result)} shown: narrow the query, or use count)"
    return json.dumps(result)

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
Answer the question at the end. You cannot see the orders or the weather yourself: use the tools.
Use a tool only when the question needs it.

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

def say(thought, name, tool_input):
    """A reply in the form the prompt asks for: a thought, then one action in a fenced block."""
    blob = json.dumps({"name": name, "input": tool_input})
    return f"Thought: {thought}\nAction:\n{FENCE}\n{blob}\n{FENCE}"

def verdict(forecast, lead=""):
    """The stand-in's final answer about a forecast such as "Oslo: heavy snow, -6 degrees."."""
    found = re.match(r"([A-Za-z ]+): (.+)\.$", forecast)
    if not found:
        return say("There is no forecast to judge.", "finish", {"answer": f"{lead}I cannot judge the weather. {forecast}"})
    city, text = found.groups()
    if re.search(r"\b(storm|heavy snow|ice|flood)", text):
        return say(f"The forecast for {city} is bad enough to slow a lorry down.", "finish", {"answer": f"Yes. {lead}The forecast for {city} is {text}. Expect delays."})
    return say(f"The forecast for {city} is harmless.", "finish", {"answer": f"No. {lead}The forecast for {city} is {text}. No delay is expected."})

def model(prompt):
    """A stand-in for a language model. It reads the prompt it is given, and nothing else.
    It has no fixed script for the chain: it reads the observations so far, takes the country out of
    the first one, and only then knows which city to ask the weather tool about."""
    asked = re.search(r"^Question: (.+)$", prompt, re.MULTILINE)
    listed = re.search(r"one of \[(.*?)\]", prompt)
    names = listed.group(1).split(", ") if listed else []
    if not asked or "finish" not in names:
        return "I cannot work with this prompt: I find no question in it, or no list of tools."
    question = asked.group(1)
    seen = re.findall(r"^Observation: (.*)$", prompt.split("Steps so far:")[-1], re.MULTILINE)
    customer = re.search(r"\bC\d{3}\b", question)
    place = re.search(r"\b(?:in|to|for) ([A-Z][a-z]+)\b", question)
    if "weather" in question.lower() and customer and "run_query" in names:
        number = customer.group()
        if not seen:
            query = {"where": {"customer_id": number}, "select": "country", "aggregate": "distinct"}
            return say(f"The weather where? First I need to know where the orders of customer {number} go.", "run_query", {"query": query})
        countries = re.findall(r'"([^"]+)"', seen[0])
        if not countries:
            return say("The table has no orders for this customer.", "finish", {"answer": f"I found no orders for customer {number}."})
        country = countries[0]
        city = CAPITALS.get(country)
        lead = f"The orders of customer {number} go to {country}. "
        if "weather" not in names or city is None:
            return say("I know the country, and I have no way to check the weather there.", "finish", {"answer": lead + "I cannot check the weather there."})
        if len(seen) == 1:
            return say(f"The orders go to {country}. The table has no city, so I take the capital, {city}.", "weather", {"city": city})
        return verdict(seen[1], lead)
    if "weather" in question.lower() and place:
        city = CAPITALS.get(place.group(1), place.group(1))
        if "weather" not in names:
            return say("I have no tool for the weather.", "finish", {"answer": "I cannot check the weather: I have no tool for it."})
        if not seen:
            return say(f"The question names the place. I need the forecast for {city}, and nothing from the orders table.", "weather", {"city": city})
        return verdict(seen[0])
    plans = [("units", "quantity", "sum", "units on order"), ("how many orders", "order_id", "count", "orders")]
    plan = [rest for words, *rest in plans if words in question.lower()]
    if not plan or "run_query" not in names:
        return say("No tool is needed for this.", "finish", {"answer": "Ask me about orders, or about the weather for a delivery."})
    select, aggregate, what = plan[0]
    where = {"customer_id": customer.group()} if customer else {"country": place.group(1)} if place else {}
    if not seen:
        return say(f"This is a question for the orders table alone: the {aggregate} of {select}.", "run_query", {"query": {"where": where, "select": select, "aggregate": aggregate}})
    subject = " and ".join(where.values()) or "all customers"
    return say("The table has answered.", "finish", {"answer": f"There are {seen[0]} {what} for {subject}."})

# The loop of the lesson on the scratchpad. It builds the prompt from whatever is in TOOLS.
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

def run_agent(question, model=model, max_turns=6):
    scratchpad = []
    for turn in range(max_turns):
        reply = model(build_prompt(question, scratchpad))
        action = read_action(reply)
        if action is not None and action["name"] == "finish":
            return action["input"]["answer"], scratchpad
        scratchpad.append(reply + "\nObservation: " + observe(action))
    return None, scratchpad
```

## step: each-tool-alone

Start with the second tool. `weather(city)` looks the city up in `FORECASTS` and returns one line of text:

```text
Oslo: heavy snow, -6 degrees.
```

That is the city, a colon, the forecast from the table, and a full stop. For a city that is not in the table it returns `No forecast for Atlantis.`, with the name it was given. A tool that says plainly what it does not know is one the model can work with.

The annotation and the docstring are in the starter. You know from the first lesson of this track what they are for.

The last line of the starter calls the other tool on its own: where do the orders of customer C104 go?

```python starter
def weather(city: str) -> str:
    """The weather forecast for tomorrow in one city, for example "Oslo"."""
    if city not in FORECASTS:
        return ...
    return ...

print(weather("Oslo"))
print(weather("Madrid"))
print(weather("Atlantis"))
print(run_query({"where": {"customer_id": "C104"}, "select": "country", "aggregate": "distinct"}))
```

```python solution
def weather(city: str) -> str:
    """The weather forecast for tomorrow in one city, for example "Oslo"."""
    if city not in FORECASTS:
        return f"No forecast for {city}."
    return f"{city}: {FORECASTS[city]}."

print(weather("Oslo"))
print(weather("Madrid"))
print(weather("Atlantis"))
print(run_query({"where": {"customer_id": "C104"}, "select": "country", "aggregate": "distinct"}))
```

```python check
_need("weather")
assert callable(weather), "`weather` should be a function: `def weather(city: str) -> str:`."
_w = weather("Oslo")
assert isinstance(_w, str), "`weather` should return text: `return f\"{city}: {FORECASTS[city]}.\"`."
assert "heavy snow" in _w, "For a city in the table, the text should hold its forecast: `FORECASTS[city]`."
assert _w == "Oslo: heavy snow, -6 degrees.", f"`weather(\"Oslo\")` should be `Oslo: heavy snow, -6 degrees.`, not `{_w}`. Write `return f\"{{city}}: {{FORECASTS[city]}}.\"`, with the full stop."
assert all(weather(c) == f"{c}: {f}." for c, f in FORECASTS.items()), "`weather` should work for every city in `FORECASTS`: `return f\"{city}: {FORECASTS[city]}.\"`."
_n = weather("Atlantis")
assert isinstance(_n, str) and "Atlantis" in _n, "For a city without a forecast, the text should name the city: `return f\"No forecast for {city}.\"`."
assert _n == "No forecast for Atlantis." and weather("Lyon") == "No forecast for Lyon.", "For a city that is not in the table, return `No forecast for` and the city, with a full stop: `f\"No forecast for {city}.\"`."
assert weather.__doc__ and weather.__annotations__.get("city") is str, "Keep the docstring and the annotation `city: str` of the starter: the model's description of the tool is made from them."
```

- hint: Both lines are f-strings with `{city}` in them. The second also needs `{FORECASTS[city]}`.
- hint: `return f"No forecast for {city}."` and `return f"{city}: {FORECASTS[city]}."`

> success: Each tool does its own job: the weather tool gives a forecast for a city, and the query tool says `["Norway"]`. Look at the gap between them. One speaks of a country, the other wants a city. Something has to get from the first to the second.

## step: chain-by-hand

Do the chain yourself, in code. `delivery_weather(customer_id)` asks the table for the customer's country and then the weather tool for a city. Three moves connect the two calls:

- the first result is text, `["Norway"]`. `json.loads` turns it into a list, and `[0]` takes its first entry: the country;
- the table has no city, only a country. Take the capital of that country from `CAPITALS`;
- ask `weather` about that city, and return what it says.

The middle move is an assumption. The customer could be in Bergen or Trondheim, and the forecast for Oslo would say little about that. Keep it in mind. It comes back in the next lesson.

```python starter
def delivery_weather(customer_id):
    first = run_query({"where": {"customer_id": customer_id}, "select": "country", "aggregate": "distinct"})
    country = ...
    city = ...
    return ...

print(delivery_weather("C104"))
print(delivery_weather("C102"))
```

```python solution
def delivery_weather(customer_id):
    first = run_query({"where": {"customer_id": customer_id}, "select": "country", "aggregate": "distinct"})
    country = json.loads(first)[0]
    city = CAPITALS[country]
    return weather(city)

print(delivery_weather("C104"))
print(delivery_weather("C102"))
```

```python check
_need("delivery_weather")
assert callable(delivery_weather), "`delivery_weather` should be a function: `def delivery_weather(customer_id):`."
_d = delivery_weather("C104")
assert _d is not None and _d is not Ellipsis, "`delivery_weather` returns nothing yet. End it with `return weather(city)`."
assert _d != "No forecast for Norway.", "The weather tool was asked about the country. It wants a city: `city = CAPITALS[country]`, then `weather(city)`."
assert isinstance(_d, str) and "No forecast" not in _d, f"`delivery_weather(\"C104\")` should be a forecast, not {_d!r}. Read the country out of the JSON text with `json.loads(first)[0]`."
assert _d == "Oslo: heavy snow, -6 degrees.", f"The orders of C104 go to Norway, so `delivery_weather(\"C104\")` should be the forecast for Oslo, not {_d!r}. The three lines are `country = json.loads(first)[0]`, `city = CAPITALS[country]` and `return weather(city)`."
_others = {"C102": "Paris", "C103": "Madrid", "C107": "Warsaw"}
assert all(delivery_weather(c) == f"{city}: {FORECASTS[city]}." for c, city in _others.items()), "`delivery_weather` should follow the chain for any customer: the country from the query, the city from `CAPITALS[country]`, the forecast from `weather(city)`."
```

- hint: `json.loads(first)` is a list such as `["Norway"]`. Its first entry is the country, and `CAPITALS[country]` is a city you can give to `weather`.
- hint: `country = json.loads(first)[0]`, then `city = CAPITALS[country]`, then `return weather(city)`

> success: Heavy snow for the orders of C104, sunshine for C102. The output of the first call became the input of the second. This function is a fixed chain: it can do this one thing, in this one order. That is the right tool when the steps are always the same. An agent is for the case where they are not known in advance.

## step: agent-chain

Now let the model find the chain. Register the weather tool, ask the question from the top of the lesson, and keep the answer and the scratchpad in `answer` and `steps`.

Nothing in your code says "first the table, then the weather". Read the scratchpad to see where the sequence comes from. In step 1 the model cannot ask for the weather yet, because it does not know a place. In step 2 it knows one, because the observation of step 1 is in its prompt. The city in the second action appears nowhere in the question.

```python starter
TOOLS["weather"] = ...
question = "Customer C104 has an order. Is the weather a risk for the delivery?"
answer, steps = ...
print(answer)
for number, step in enumerate(steps, start=1):
    print(f"--- step {number} ---")
    print(step)
```

```python solution
TOOLS["weather"] = weather
question = "Customer C104 has an order. Is the weather a risk for the delivery?"
answer, steps = run_agent(question)
print(answer)
for number, step in enumerate(steps, start=1):
    print(f"--- step {number} ---")
    print(step)
```

```python check
_need("answer", "steps")
assert callable(TOOLS.get("weather")), "Register the weather tool under its name, without parentheses: `TOOLS[\"weather\"] = weather`."
assert TOOLS["weather"]("Rome") == "Rome: cloudy, 16 degrees.", "The tool in `TOOLS` should be your `weather` from the first step: `TOOLS[\"weather\"] = weather`."
assert "run_query" in TOOLS and "finish" in TOOLS, "Keep the other two tools in `TOOLS`. Add the new one with `TOOLS[\"weather\"] = weather`."
assert isinstance(answer, str), "`answer` should be the agent's answer, a string: `answer, steps = run_agent(question)`."
assert isinstance(steps, list) and len(steps) == 2, "`steps` should be the scratchpad of the run, with two steps: one for each tool. Write `answer, steps = run_agent(question)`."
assert "run_query" in steps[0] and "Norway" in steps[0], "The first step should be the query for the country of customer C104. Ask the starter's question."
assert "\"weather\"" in steps[1] and "Oslo" in steps[1], "The second step should ask the weather tool about Oslo. Check that the tool is registered: `TOOLS[\"weather\"] = weather`."
assert answer.startswith("Yes") and "heavy snow" in answer, f"The agent should find heavy snow in Oslo and call it a risk, but it said {answer!r}."
_a, _s = run_agent("Customer C102 has an order. Is the weather a risk for the delivery?")
assert len(_s) == 2 and "Paris" in _s[1] and _a.startswith("No"), "For customer C102 the chain should lead to Paris and to the answer no. Check that `weather` returns its forecasts in the form of the first step."
```

- hint: The registry gets a third entry, the function without parentheses. `run_agent(question)` returns the answer and the scratchpad.
- hint: `TOOLS["weather"] = weather` and `answer, steps = run_agent(question)`

> success: "Yes": heavy snow in Oslo. Two steps, and the second was built on the first: the query returned `["Norway"]`, and the next thought says "The orders go to Norway. The table has no city, so I take the capital, Oslo." The model chained the tools, and it also made the same assumption you made by hand. It said so in its thought, and not in its answer.

## step: count-the-calls

A chain has a price. Count it.

`run_agent` takes the model as a parameter. Write `counting_model(prompt)`: a function that behaves like `model`, and on the way appends every prompt it is given to the list `sent`. Then the length of `sent` is the number of model calls, and its entries show how much text each call carried.

Fill in the two lines of the function, and `calls`.

```python starter
sent = []

def counting_model(prompt):
    ...            # remember the prompt
    return ...     # and answer as the model does

answer, steps = run_agent(question, model=counting_model)
calls = ...
print("tool calls:", len(steps), "| model calls:", calls)
for number, prompt in enumerate(sent, start=1):
    print("call", number, "sent", len(prompt), "characters")
```

```python solution
sent = []

def counting_model(prompt):
    sent.append(prompt)
    return model(prompt)

answer, steps = run_agent(question, model=counting_model)
calls = len(sent)
print("tool calls:", len(steps), "| model calls:", calls)
for number, prompt in enumerate(sent, start=1):
    print("call", number, "sent", len(prompt), "characters")
```

```python check
_need("sent", "counting_model", "calls")
assert callable(counting_model), "`counting_model` should be a function: `def counting_model(prompt):`."
assert isinstance(sent, list), "`sent` should be a list. Keep `sent = []` from the starter."
_before = list(sent)
_p = build_prompt("How many orders go to Spain?", [])
_r = counting_model(_p)
_grew = sent[len(_before):]
sent[:] = _before
assert _r is not None, "`counting_model` returns nothing. It should answer as the model does: `return model(prompt)`."
assert _r == model(_p), "`counting_model` should return the model's reply to the prompt it was given: `return model(prompt)`."
assert _grew == [_p], "`counting_model` should append each prompt it is given to `sent`, once: `sent.append(prompt)`."
assert len(sent) == 3, f"`sent` should hold the 3 prompts of one run, but it holds {len(sent)}. Keep `sent = []` at the top and the line `answer, steps = run_agent(question, model=counting_model)`."
assert calls == 3, "`calls` should be the number of prompts that were sent: `calls = len(sent)`."
```

- hint: The first line of the function appends `prompt` to `sent`. The second hands the prompt to `model` and returns what comes back.
- hint: `sent.append(prompt)`, then `return model(prompt)`, and below the function `calls = len(sent)`

> success: Two tool calls, three model calls: one to decide on each tool, and one to give the answer. A chain of n tools costs n + 1 calls of the model. And look at the sizes: 1281, 1531 and 1723 characters. Each call carries the whole scratchpad again, so every link of a chain is paid for in all the calls after it.

## step: one-tool-is-enough

An agent with two tools must not use two tools every time. "Is the weather in Madrid a risk for deliveries?" names its city: the orders table has nothing to add. "How many orders go to Spain?" has nothing to do with weather.

To see what the agent did, read it off the scratchpad. Every step holds the action the model wrote, and `read_action` from the setup takes it out: `read_action(step)` is a dictionary such as `{"name": "weather", "input": {"city": "Madrid"}}`.

Write `tools_used(steps)`: the list of the names of the tools in a scratchpad, in order. The starter runs three questions and prints the tools each one used.

```python starter
def tools_used(steps):
    return [... for step in steps]

questions = [
    "Customer C104 has an order. Is the weather a risk for the delivery?",
    "Is the weather in Madrid a risk for deliveries?",
    "How many orders go to Spain?",
]
used = []
for q in questions:
    answer, steps = run_agent(q)
    used.append(tools_used(steps))
    print(q)
    print("  ", answer)
    print("   tools:", tools_used(steps))
```

```python solution
def tools_used(steps):
    return [read_action(step)["name"] for step in steps]

questions = [
    "Customer C104 has an order. Is the weather a risk for the delivery?",
    "Is the weather in Madrid a risk for deliveries?",
    "How many orders go to Spain?",
]
used = []
for q in questions:
    answer, steps = run_agent(q)
    used.append(tools_used(steps))
    print(q)
    print("  ", answer)
    print("   tools:", tools_used(steps))
```

```python check
_need("tools_used", "used")
assert callable(tools_used), "`tools_used` should be a function: `def tools_used(steps):`."
_steps = [say("First.", "weather", {"city": "Rome"}) + "\nObservation: Rome: cloudy, 16 degrees.", say("Then.", "run_query", {"query": {}}) + "\nObservation: Invalid query."]
_t = tools_used(_steps)
assert isinstance(_t, list) and len(_t) == 2, "`tools_used` should return a list with one entry for each step. Keep the list comprehension of the starter."
assert not isinstance(_t[0], dict), "Each entry should be the tool's name, not the whole action: `read_action(step)[\"name\"]`."
assert _t == ["weather", "run_query"], f"For a scratchpad with a weather step and a query step, `tools_used` should be `[\"weather\", \"run_query\"]`, not `{_t}`. Write `read_action(step)[\"name\"]`."
assert tools_used([]) == [], "For an empty scratchpad, `tools_used` should be an empty list."
assert used == [["run_query", "weather"], ["weather"], ["run_query"]], f"`used` should hold the tools of the three questions of the starter, `[[\"run_query\", \"weather\"], [\"weather\"], [\"run_query\"]]`, not `{used}`. Keep the loop of the starter."
```

- hint: `read_action(step)` gives the action of one step as a dictionary. Its entry `"name"` is the tool.
- hint: `return [read_action(step)["name"] for step in steps]`

> success: Three questions, three different paths: both tools in a chain, the weather tool alone, the query tool alone. For Madrid the answer is "No", for Spain it is 2 orders. The agent did not decide by a rule in your loop. Each time, the model read the question and the descriptions of its tools, and asked for what the question needed.

## recap

Two tools and one loop answer questions that neither tool could answer alone:

```python
def weather(city: str) -> str:
    """The weather forecast for tomorrow in one city, for example "Oslo"."""
    if city not in FORECASTS:
        return f"No forecast for {city}."
    return f"{city}: {FORECASTS[city]}."

TOOLS["weather"] = weather
answer, steps = run_agent("Customer C104 has an order. Is the weather a risk for the delivery?")
```

The chain itself is nowhere in the code. It comes from the loop of the scratchpad lesson: after every tool call the model gets the whole prompt again, with one more observation in it, and decides what is missing now. A longer chain needs no new code either, only more turns.

You also wrote the same chain as a plain function, `delivery_weather`. That version is cheaper and more predictable: no model call at all, and always the same steps. Choose it when the steps are known in advance. The agent earns its cost when they are not: when one question needs the table, the next the weather, and a third both.

What to watch in a real system:

- the cost. A chain of n tools is n + 1 model calls, each longer than the one before, and a real weather service adds its own waiting time to every link;
- errors travel down the chain. If the first tool returns the wrong country, the second tool gives a correct forecast for the wrong place, and the answer sounds as sure as ever. Read the scratchpad from the top when an answer looks odd;
- the format between the links. Here the model read a country out of `["Norway"]`. Tool results that are short and regular make that easy. A result buried in three paragraphs invites mistakes.

One link of the chain was a guess. The table gave a country, the weather tool wanted a city, and the model took the capital without telling the user.

Next: what an agent should do when a question leaves something open: guess, ask, or say what it assumed.
