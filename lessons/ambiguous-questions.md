---
title: When the question is unclear
summary: A request can be read in two ways. Let the agent ask the user, or state what it assumed, and test that it asks only when it must.
minutes: 12
level: Advanced
concepts: ambiguity, clarifying question, assumptions, asking the user, test cases
---

"Check the weather for our biggest order."

A colleague would ask back. Biggest by what: the order with the most units in it, or the customer who orders most often? And the orders table gives a country, not a city: the weather where, exactly?

An agent does not ask back unless you build it to. It picks one reading, runs its tools, and returns a tidy answer. The answer is correct for the reading it picked. If that was not the reading the user had in mind, the user gets a confident answer to a question nobody asked, and nothing in the answer shows it.

A request that can be read in more than one way is **ambiguous**. There are three things an agent can do with one:

- guess silently, which is what happens by default;
- guess, and say in the answer what it assumed;
- ask the user before it acts.

In this lesson you see the silent guess, build the other two, limit how often the agent may ask, and write a small test that checks that it asks when it should and only then.

The agent is the assistant of Fernhill Garden Supply, with the loop of the earlier lessons in the setup. It has the weather tool of the last lesson and, to keep the scratchpad short, two small tools in place of the query tool: `largest_order()` and `busiest_customer()`, one for each reading of "biggest". `user(question)` is a stand-in for the person who typed the request: Dana, from customer service, who answers when she is asked.

`model` is a stand-in too: a short Python function with fixed rules, written for this lesson so that it runs in your browser. It notices the two open points of this request because its rules were written for them. It asks about one when the prompt offers a tool called `ask_user`, and it lists its assumptions when the tool `finish` has a place for them. A real agent calls a model's API at that one line, and nothing else in your code changes.

```python setup
import json
import re
from collections import Counter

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

def weather(city: str) -> str:
    """The weather forecast for tomorrow in one city, for example "Oslo"."""
    if city not in FORECASTS:
        return f"No forecast for {city}."
    return f"{city}: {FORECASTS[city]}."

def country_of(customer_id):
    """The country a customer's orders go to. A helper for the first step, not a tool of the agent."""
    found = [row["country"] for row in ORDERS if row["customer_id"] == customer_id]
    return found[0] if found else "no such customer"

def capital_weather(country):
    """The forecast for the capital of a country. A helper for the first step, not a tool of the agent."""
    return weather(CAPITALS[country]) if country in CAPITALS else "no forecast"

def largest_order() -> str:
    """Find the order with the largest quantity: its id, units, customer and country."""
    row = max(ORDERS, key=lambda row: row["quantity"])
    return f"Order {row['order_id']} is the largest: {row['quantity']} units for customer {row['customer_id']}, to {row['country']}."

def busiest_customer() -> str:
    """Find the customer with the most orders: the id, the number of orders and the country."""
    customer, count = Counter(row["customer_id"] for row in ORDERS).most_common(1)[0]
    country = [row["country"] for row in ORDERS if row["customer_id"] == customer][0]
    return f"Customer {customer} has the most orders: {count}, all to {country}."

def finish(answer: str) -> str:
    """Give the final answer to the user. Use it as soon as you know the answer."""
    return answer

TOOLS = {"largest_order": largest_order, "busiest_customer": busiest_customer, "weather": weather, "finish": finish}

ASKED = []   # the questions the agent has put to the user in the current run

def user(question):
    """A stand-in for the person who typed the request: Dana, from customer service."""
    low = question.lower()
    if "quantity" in low or "most orders" in low:
        return "The customer with the most orders."
    if "city" in low:
        return "Bergen." if "Norway" in question else "Hamburg." if "Germany" in question else "The capital."
    return "I am not sure what you are asking."

def describe(name, func):
    """The text about one tool, read off its function. A docstring of several lines becomes one line."""
    schema = {key: kind.__name__ for key, kind in func.__annotations__.items() if key != "return"}
    purpose = " ".join((func.__doc__ or "").split())
    return f"Tool: {name}\nWhat it does: {purpose}\nArguments: {json.dumps(schema)}"

FENCE = "`" * 3   # three backticks: the line above and below a fenced block

PROMPT = """You are the customer-service assistant of Fernhill Garden Supply.
Carry out the request at the end. You cannot see the orders or the weather yourself: use the tools.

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

Request: {request}

Steps so far:
{scratchpad}""".replace("~~~", FENCE)

def say(thought, name, tool_input):
    """A reply in the form the prompt asks for: a thought, then one action in a fenced block."""
    blob = json.dumps({"name": name, "input": tool_input})
    return f"Thought: {thought}\nAction:\n{FENCE}\n{blob}\n{FENCE}"

def judge(forecast):
    """The stand-in's sentence about a forecast such as "Oslo: heavy snow, -6 degrees."."""
    found = re.match(r"([A-Za-z ]+): (.+)\.$", forecast)
    if not found:
        return f"I cannot judge the weather. {forecast}"
    city, text = found.groups()
    risky = re.search(r"\b(storm|heavy snow|ice|flood)", text)
    return f"The forecast for {city} is {text}. " + ("Expect delays." if risky else "No delay is expected.")

def model(prompt):
    """A stand-in for a language model. It reads the prompt it is given, and nothing else.
    It sees two open points in "the weather for our biggest order": which order, and which city.
    For each it asks the user if the prompt lists a tool ask_user. If not, or if it gets no usable
    reply, it assumes something. It reports its assumptions only if finish has a place for them."""
    asked = re.search(r"^Request: (.+)$", prompt, re.MULTILINE)
    listed = re.search(r"one of \[(.*?)\]", prompt)
    names = listed.group(1).split(", ") if listed else []
    if not asked or "finish" not in names:
        return "I cannot work with this prompt: I find no request in it, or no list of tools."
    request = asked.group(1)
    low = request.lower()
    pad = prompt.split("Steps so far:")[-1]
    # Its own earlier steps, read from the scratchpad: (tool, input, observation).
    blocks = re.findall(FENCE + r"\s*(.*?)\s*" + FENCE + r"\nObservation: ([^\n]*)", pad, re.DOTALL)
    history = [(json.loads(blob)["name"], json.loads(blob)["input"], observation) for blob, observation in blocks]
    results = lambda tool: [observation for name, _, observation in history if name == tool]
    replies = lambda topic: [observation for name, given, observation in history if name == "ask_user" and topic in given.get("question", "")]
    finish_schema = re.search(r"Tool: finish\n.*\nArguments: (\{.*\})", prompt)
    assumptions = []

    def done(thought, text):
        tool_input = {"answer": text}
        if finish_schema and "assumptions" in finish_schema.group(1):
            tool_input["assumptions"] = assumptions
        return say(thought, "finish", tool_input)

    place = re.search(r"\bin ([A-Z][a-z]+)\b", request)
    if "weather" not in low:
        tool = "busiest_customer" if "most orders" in low else "largest_order" if "quantity" in low else None
        if tool is None or tool not in names:
            return done("No tool is needed for this.", "Ask me about an order, a customer or the weather for a delivery.")
        if not results(tool):
            return say("One tool answers this.", tool, {})
        return done("The tool has answered.", results(tool)[0])
    if "order" not in low:
        if not place:
            return done("The request names no place.", "Tell me a city, or an order, to check the weather for.")
        if not results("weather"):
            return say(f"The request names the place: {place.group(1)}.", "weather", {"city": place.group(1)})
        return done("I have the forecast.", judge(results("weather")[0]))
    # Open point 1: which order is meant?
    if "quantity" in low:
        reading = "quantity"
    elif "most orders" in low:
        reading = "customer"
    else:
        if not replies("quantity") and "ask_user" in names:
            return say("Biggest can mean two things here, and they lead to different orders. I will ask.", "ask_user", {"question": "Do you mean the order with the largest quantity, or the customer with the most orders?"})
        reply = (replies("quantity") or [""])[0].lower()
        reading = "customer" if "most orders" in reply else "quantity"
        if "most orders" not in reply and "quantity" not in reply:
            assumptions.append("biggest means the order with the largest quantity")
    tool = "largest_order" if reading == "quantity" else "busiest_customer"
    if not results(tool):
        meant = "the order with the largest quantity" if reading == "quantity" else "the customer with the most orders"
        return say(f"Biggest is to be read as {meant}. I will look that up.", tool, {})
    country = re.search(r"to ([A-Z][a-z]+)\.$", results(tool)[0]).group(1)
    # Open point 2: the table has a country, and the weather tool wants a city.
    if place:
        city = place.group(1)
    elif "capital" in low:
        city = CAPITALS[country]
    else:
        if not replies("city") and "ask_user" in names:
            return say(f"The table gives a country, {country}, and no city. I will ask.", "ask_user", {"question": f"The orders go to {country}, and the table has no city. Which city should I check?"})
        reply = (replies("city") or [""])[0]
        named = re.match(r"([A-Z][a-z]+)\.?$", reply)
        if named:
            city = named.group(1)
        else:
            city = CAPITALS[country]
            if "capital" not in reply.lower():
                assumptions.append(f"the city is {city}, the capital, because the table has only the country")
    if not results("weather"):
        return say(f"Now I can ask for the forecast for {city}.", "weather", {"city": city})
    return done("I have the forecast.", judge(results("weather")[0]))

# The loop of the earlier lessons, with two small changes that are marked.
def build_prompt(request, scratchpad):
    tools = "\n\n".join(describe(name, func) for name, func in TOOLS.items())
    return PROMPT.format(tools=tools, tool_names=", ".join(TOOLS), request=request, scratchpad="\n".join(scratchpad))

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

def run_agent(request, max_turns=8):
    ASKED.clear()                                   # change 1: a new run starts with no questions asked
    scratchpad = []
    for turn in range(max_turns):
        reply = model(build_prompt(request, scratchpad))
        action = read_action(reply)
        result = observe(action)
        if action is not None and action["name"] == "finish":
            return result, scratchpad               # change 2: finish is run like any tool, and its result is the answer
        scratchpad.append(reply + "\nObservation: " + result)
    return None, scratchpad
```

## step: two-readings

Before any agent runs, work out by hand what the request could mean. Each reading of "biggest" leads to a different row of the table.

Reading A is the order with the largest quantity. `max` finds the largest item of a list, and with `key=` you say by what to compare. The key is a function that is given a row and returns the number to compare: `lambda row: row["quantity"]` is such a function, written in one line.

Reading B is the customer with the most orders. `counts` in the starter is a `Counter` of the customer ids, and `counts.most_common(1)` is a list with one pair in it, the most frequent id and its count, such as `[("C999", 7)]`. Add `[0][0]` to take the id out.

The last lines of the starter follow each reading to a country and, by way of the capital, to a forecast. They use two small helpers from the setup, `country_of` and `capital_weather`.

```python starter
by_quantity = max(ORDERS, key=...)
counts = Counter(row["customer_id"] for row in ORDERS)
top_customer = ...

country_a = by_quantity["country"]
country_b = country_of(top_customer)
print("A:", by_quantity["order_id"], "->", country_a, "->", capital_weather(country_a))
print("B:", top_customer, "->", country_b, "->", capital_weather(country_b))
```

```python solution
by_quantity = max(ORDERS, key=lambda row: row["quantity"])
counts = Counter(row["customer_id"] for row in ORDERS)
top_customer = counts.most_common(1)[0][0]

country_a = by_quantity["country"]
country_b = country_of(top_customer)
print("A:", by_quantity["order_id"], "->", country_a, "->", capital_weather(country_a))
print("B:", top_customer, "->", country_b, "->", capital_weather(country_b))
```

```python check
_need("by_quantity", "top_customer")
_big = sorted(ORDERS, key=lambda row: row["quantity"])[-1]
_top = Counter(row["customer_id"] for row in ORDERS).most_common(1)[0][0]
assert isinstance(by_quantity, dict), "`by_quantity` should be one row of the table, a dictionary: `max(ORDERS, key=lambda row: row[\"quantity\"])`."
assert by_quantity.get("order_id") != "O1016", "`max` compared the rows by something else than the quantity. Give it the key `lambda row: row[\"quantity\"]`."
assert by_quantity == _big, f"`by_quantity` should be the order with the largest quantity, {_big['order_id']} with {_big['quantity']} units. Write `max(ORDERS, key=lambda row: row[\"quantity\"])`."
assert not isinstance(top_customer, (list, tuple)), "`top_customer` should be the id alone. Take it out of the list and the pair: `counts.most_common(1)[0][0]`."
assert top_customer == _top, f"`top_customer` should be the customer id that appears in the most rows, which is {_top}. Write `counts.most_common(1)[0][0]`."
```

- hint: The key is a small function from a row to its quantity. The most common id sits inside a pair inside a list, so it takes two `[0]` to reach it.
- hint: `by_quantity = max(ORDERS, key=lambda row: row["quantity"])` and `top_customer = counts.most_common(1)[0][0]`

> success: Reading A leads to order O1009, Germany, and light rain in Berlin. Reading B leads to customer C104, Norway, and heavy snow in Oslo. One request, two honest readings, two opposite answers. And both lines made a second choice without a word: the capital, for a customer who may be somewhere else in the country.

## step: say-what-you-assumed

Give the request to the agent as it is. The first lines of the starter do that, with the four tools of the setup, and you will see reading A come back as if there had been no choice: a forecast for Berlin.

The cheapest repair is to make the agent say what it assumed. You do that with the tool you have for the answer. So far `finish` takes one argument, `answer`. Write `finish_openly`, which takes a second one: `assumptions`, a list of short texts. If the list is not empty, the tool returns the answer followed by `Assumed:` and the assumptions, joined with `"; "` and closed with a full stop:

```text
All good. Assumed: the first thing; the second thing.
```

Then register it under the name `finish`. The loop in the setup runs `finish` like any other tool, and what it returns is what the user reads.

Why this works: the description of the tool is made from the function, as in the first lesson of this track, so the model now reads that `finish` has an argument called `assumptions` and a docstring that says what belongs in it. A place to fill in is a strong hint. The stand-in fills it whenever it is there.

```python starter
request = "Check the weather for our biggest order."
TOOLS = {"largest_order": largest_order, "busiest_customer": busiest_customer, "weather": weather, "finish": finish}
print("silent:", run_agent(request)[0])

def finish_openly(answer: str, assumptions: list) -> str:
    """Give the final answer to the user. In assumptions, list everything that the
    request left open and that you decided yourself. Use an empty list if there was nothing."""
    if assumptions:
        return ...
    return answer

TOOLS["finish"] = finish_openly
stated, steps = run_agent(request)
print("stated:", stated)
```

```python solution
request = "Check the weather for our biggest order."
TOOLS = {"largest_order": largest_order, "busiest_customer": busiest_customer, "weather": weather, "finish": finish}
print("silent:", run_agent(request)[0])

def finish_openly(answer: str, assumptions: list) -> str:
    """Give the final answer to the user. In assumptions, list everything that the
    request left open and that you decided yourself. Use an empty list if there was nothing."""
    if assumptions:
        return answer + " Assumed: " + "; ".join(assumptions) + "."
    return answer

TOOLS["finish"] = finish_openly
stated, steps = run_agent(request)
print("stated:", stated)
```

```python check
_need("finish_openly", "stated")
assert callable(finish_openly), "`finish_openly` should be a function: `def finish_openly(answer: str, assumptions: list) -> str:`."
_f = finish_openly("All good.", ["the first thing", "the second thing"])
assert isinstance(_f, str), "With assumptions, `finish_openly` should return a text: `return answer + \" Assumed: \" + \"; \".join(assumptions) + \".\"`."
assert _f.startswith("All good."), "The text should start with the answer. Write `answer + \" Assumed: \" + \"; \".join(assumptions) + \".\"`."
assert "the first thing" in _f and "the second thing" in _f, "The text should hold every assumption: `\"; \".join(assumptions)`."
assert _f == "All good. Assumed: the first thing; the second thing.", f"`finish_openly(\"All good.\", [\"the first thing\", \"the second thing\"])` should be `All good. Assumed: the first thing; the second thing.`, not `{_f}`. Write `answer + \" Assumed: \" + \"; \".join(assumptions) + \".\"`."
assert finish_openly("All good.", []) == "All good.", "With an empty list, `finish_openly` should return the answer alone. Keep the last line of the starter's function."
assert finish_openly.__annotations__.get("assumptions") is list and finish_openly.__doc__, "Keep the annotation `assumptions: list` and the docstring of the starter. They are how the model learns that it may list assumptions."
assert TOOLS.get("finish") is finish_openly, "Register the new tool under the old name. Keep the starter's line `TOOLS[\"finish\"] = finish_openly`."
assert isinstance(stated, str) and "Assumed:" in stated and "largest quantity" in stated and "Berlin, the capital" in stated, f"`stated` should be the agent's answer with its two assumptions in it, but it is {stated!r}. Keep the last lines of the starter."
```

- hint: Four strings joined with `+`: the answer, `" Assumed: "`, the assumptions joined with `"; "`, and `"."`.
- hint: `return answer + " Assumed: " + "; ".join(assumptions) + "."`

> success: The forecast is the same, light rain in Berlin. The answer is not: it now ends with "Assumed: biggest means the order with the largest quantity; the city is Berlin, the capital, because the table has only the country." Dana can read that and say "no, I meant the other one". With the silent answer she had no reason to doubt.

## step: ask-user

Saying what you assumed is honest, and the answer may still be useless: Dana has to read it, object, and ask again. When the readings lead to different answers, it is better to ask first.

Asking is a tool like any other. `ask_user(question)` takes the model's question, notes it in the list `ASKED`, hands it to the person, and returns the reply. The reply lands on the scratchpad as an observation, and the model goes on from there. Here the person is the stand-in `user(question)`.

Complete the tool and register it under its name. The docstring matters more than usual: it is where the model learns when asking is appropriate.

```python starter
def ask_user(question: str) -> str:
    """Ask the user one short question. Use it when the request can be read in more than
    one way and the readings would lead to different answers. Returns the user's reply."""
    ASKED.append(question)
    return ...

TOOLS["ask_user"] = ...
asked_answer, steps = run_agent(request)
print(asked_answer)
for number, step in enumerate(steps, start=1):
    print(f"--- step {number} ---")
    print(step)
```

```python solution
def ask_user(question: str) -> str:
    """Ask the user one short question. Use it when the request can be read in more than
    one way and the readings would lead to different answers. Returns the user's reply."""
    ASKED.append(question)
    return user(question)

TOOLS["ask_user"] = ask_user
asked_answer, steps = run_agent(request)
print(asked_answer)
for number, step in enumerate(steps, start=1):
    print(f"--- step {number} ---")
    print(step)
```

```python check
_need("ask_user", "asked_answer", "steps")
assert callable(ask_user), "`ask_user` should be a function: `def ask_user(question: str) -> str:`."
_n = len(ASKED)
_q = "The orders go to Norway, and the table has no city. Which city should I check?"
try:
    _r = ask_user(_q)
    _noted = ASKED[_n:]
finally:
    del ASKED[_n:]
assert _r is not None and _r is not Ellipsis, "`ask_user` returns nothing yet. Hand the question to the person and return the reply: `return user(question)`."
assert _r == user(_q), f"`ask_user` should return the user's reply to the question, here {user(_q)!r}, not {_r!r}. Write `return user(question)`."
assert _noted == [_q], "`ask_user` should note each question in `ASKED`, once. Keep the line `ASKED.append(question)` of the starter."
assert TOOLS.get("ask_user") is ask_user, "Register the tool under its name, without parentheses: `TOOLS[\"ask_user\"] = ask_user`."
assert isinstance(asked_answer, str) and "Bergen" in asked_answer, f"With the tool registered, the agent should ask twice and end up with the forecast for Bergen, but it said {asked_answer!r}. Keep the line `asked_answer, steps = run_agent(request)`."
assert isinstance(steps, list) and len(steps) == 4 and len(ASKED) == 2, "`steps` should be the scratchpad of that run: two questions to the user and two other tool calls. Keep the last lines of the starter."
assert "Assumed" not in asked_answer, "After two answers from the user nothing is left to assume. Check that `ask_user` returns the reply of `user(question)` unchanged."
```

- hint: The person is reached through `user(question)`. Its reply is what the tool returns. The registry gets one more entry.
- hint: `return user(question)` and `TOOLS["ask_user"] = ask_user`

> success: Four steps. The agent asked which order was meant, and Dana said: the customer with the most orders. It looked that customer up, saw Norway, asked for the city, and was told Bergen. The forecast is rain and 4 degrees, with no delay expected and nothing assumed. Without the questions the agent would have reported on Berlin, about the wrong order in the wrong country.

## step: question-budget

Two questions for one short request. That is the price of asking, and a person who is asked too often stops answering, or stops using the assistant. Questions need a limit like turns do.

Give `ask_user` a budget. When `ASKED` already holds `MAX_QUESTIONS` questions, the tool does not bother the person. It returns a text that tells the model to go on without an answer. `run_agent` in the setup empties `ASKED` at the start of every run, so the budget counts for one request.

Fill in the test. Then run the request again with a budget of one question, and read what the agent does with its second open point.

```python starter
MAX_QUESTIONS = 1

def ask_user(question: str) -> str:
    """Ask the user one short question. Use it when the request can be read in more than
    one way and the readings would lead to different answers. Returns the user's reply."""
    if ...:
        return "No more questions. Decide yourself, and say what you assumed."
    ASKED.append(question)
    return user(question)

TOOLS["ask_user"] = ask_user
limited, steps = run_agent(request)
print(limited)
print("asked:", ASKED)
```

```python solution
MAX_QUESTIONS = 1

def ask_user(question: str) -> str:
    """Ask the user one short question. Use it when the request can be read in more than
    one way and the readings would lead to different answers. Returns the user's reply."""
    if len(ASKED) >= MAX_QUESTIONS:
        return "No more questions. Decide yourself, and say what you assumed."
    ASKED.append(question)
    return user(question)

TOOLS["ask_user"] = ask_user
limited, steps = run_agent(request)
print(limited)
print("asked:", ASKED)
```

```python check
_need("ask_user", "MAX_QUESTIONS", "limited")
assert MAX_QUESTIONS == 1, "Keep `MAX_QUESTIONS = 1` from the starter."
_kept, _old = list(ASKED), MAX_QUESTIONS
_q = "Do you mean the order with the largest quantity, or the customer with the most orders?"
try:
    ASKED.clear()
    _first = ask_user(_q)
    _second = ask_user(_q)
    _count = len(ASKED)
    ASKED.clear()
    MAX_QUESTIONS = 2
    _three = [ask_user(_q), ask_user(_q), ask_user(_q)]
finally:
    MAX_QUESTIONS = _old
    ASKED[:] = _kept
assert _first == user(_q), "While the budget is not used up, `ask_user` should pass the question on and return the reply. The test is `len(ASKED) >= MAX_QUESTIONS`, which is false for the first question."
assert isinstance(_second, str) and _second.startswith("No more questions"), "With a budget of 1, the second question should get the text of the starter, `No more questions. ...`, not a reply. The test is `if len(ASKED) >= MAX_QUESTIONS:`."
assert _count == 1, "A question that is refused should not be noted in `ASKED`. Test the budget before the line `ASKED.append(question)`, as in the starter."
assert _three[1] == user(_q) and _three[2].startswith("No more questions"), "The limit should be `MAX_QUESTIONS`, whatever its value is: `if len(ASKED) >= MAX_QUESTIONS:`."
assert TOOLS.get("ask_user") is ask_user, "Keep the starter's line `TOOLS[\"ask_user\"] = ask_user`, so that the agent uses the new tool."
assert isinstance(limited, str) and "Oslo" in limited and "Assumed: the city is Oslo" in limited, f"`limited` should be the agent's answer with one question asked and one assumption stated, but it is {limited!r}. Keep the last lines of the starter."
```

- hint: `len(ASKED)` is the number of questions asked so far in this run. Asking is over when that number has reached `MAX_QUESTIONS`.
- hint: `if len(ASKED) >= MAX_QUESTIONS:`

> success: One question was asked, the one about which order was meant. The second was turned down, so the agent took the capital and said so: "Assumed: the city is Oslo, the capital, because the table has only the country." Look at what that assumption did: heavy snow in Oslo, "Expect delays", where Bergen had rain and no delay. The answer may be wrong, and it shows exactly where to look. That is the difference to a silent guess.

## step: test-it

An agent that never asks guesses silently. An agent that always asks is a nuisance. The behaviour you want lies between the two, and it is easy to lose: one changed sentence in a docstring, and the agent stops asking or asks about everything. So it gets a test, as in "Testing an agent".

`CASES` pairs requests with whether the agent should ask. The first is the request of this lesson. The second names a city. The third says by what to compare and which city to take, so nothing is open. The fourth settles "biggest" and leaves the city open. The fifth is not about weather at all.

Write the two missing pieces:

- `asks(request)` runs the agent and returns `True` if it put a question to the user. `ASKED` holds the questions of the last run, so the run asked if that list is not empty;
- `run_cases()` returns a list with one entry for each case: `True` if `asks(request)` is equal to what was expected.

The end of the starter takes the tool away, runs the cases again, and puts it back.

```python starter
CASES = [
    ("Check the weather for our biggest order.", True),
    ("Check the weather in Madrid.", False),
    ("Check the weather for the order with the largest quantity. Take the capital of its country.", False),
    ("Check the weather for the order with the largest quantity.", True),
    ("Which customer has the most orders?", False),
]

def asks(request):
    run_agent(request)
    return ...

def run_cases():
    return [... for request, expected in CASES]

results = run_cases()
for (request, expected), passed in zip(CASES, results):
    print("pass" if passed else "FAIL", "|", request)

TOOLS.pop("ask_user", None)
print("without the tool:", run_cases())
TOOLS["ask_user"] = ask_user
```

```python solution
CASES = [
    ("Check the weather for our biggest order.", True),
    ("Check the weather in Madrid.", False),
    ("Check the weather for the order with the largest quantity. Take the capital of its country.", False),
    ("Check the weather for the order with the largest quantity.", True),
    ("Which customer has the most orders?", False),
]

def asks(request):
    run_agent(request)
    return len(ASKED) > 0

def run_cases():
    return [asks(request) == expected for request, expected in CASES]

results = run_cases()
for (request, expected), passed in zip(CASES, results):
    print("pass" if passed else "FAIL", "|", request)

TOOLS.pop("ask_user", None)
print("without the tool:", run_cases())
TOOLS["ask_user"] = ask_user
```

```python check
_need("asks", "run_cases", "results")
assert callable(asks) and callable(run_cases), "`asks` and `run_cases` should be functions, as in the starter."
assert "ask_user" in TOOLS, "The tool `ask_user` is missing from `TOOLS`. Keep the last line of the starter, which puts it back: `TOOLS[\"ask_user\"] = ask_user`."
_yes = asks("Check the weather for our biggest order.")
_no = asks("Check the weather in Madrid.")
assert isinstance(_yes, bool) and isinstance(_no, bool), "`asks` should return `True` or `False`: `return len(ASKED) > 0`."
assert _yes is True, "For \"Check the weather for our biggest order.\" the agent asks the user, so `asks` should return `True`: `return len(ASKED) > 0`."
assert _no is False, "For \"Check the weather in Madrid.\" the agent asks nothing, so `asks` should return `False`. Look at `ASKED` after the run: `return len(ASKED) > 0`."
_saved = list(CASES)
try:
    CASES[:] = [("Check the weather in Madrid.", True), ("Check the weather for our biggest order.", False), ("Check the weather in Rome.", False)]
    _mixed = run_cases()
finally:
    CASES[:] = _saved
assert _mixed == [False, False, True], "`run_cases` should compare what the agent did with what the case expects: `[asks(request) == expected for request, expected in CASES]`."
assert results == [True, True, True, True, True], f"`results` should be the outcome of the five cases, all passed, but it is {results}. Keep the line `results = run_cases()`."
```

- hint: After `run_agent(request)`, the list `ASKED` holds the questions of that run. In `run_cases`, each entry is a comparison of `asks(request)` with `expected`.
- hint: `return len(ASKED) > 0` and `return [asks(request) == expected for request, expected in CASES]`

> success: Five cases, five passes: the agent asks in the two cases where something is open, and keeps quiet in the three where nothing is. Then the tool is taken away, and the list reads `[False, True, True, False, True]`. The two cases that need a question fail. That is what the test is for: the day somebody removes the tool or rewrites its docstring, these two cases say so before a customer does.

## recap

An agent that meets an ambiguous request has three ways to go, and you built the two good ones:

```python
def finish_openly(answer: str, assumptions: list) -> str:
    if assumptions:
        return answer + " Assumed: " + "; ".join(assumptions) + "."
    return answer

def ask_user(question: str) -> str:
    if len(ASKED) >= MAX_QUESTIONS:
        return "No more questions. Decide yourself, and say what you assumed."
    ASKED.append(question)
    return user(question)
```

Both are tools. Nothing in the loop changed for them: the model reads their descriptions, and the scratchpad carries the user's reply like any other observation.

When to ask, and when to assume and say so:

- **Ask** when the readings lead to different answers and a wrong answer costs something: a delivery planned around the wrong forecast, a message to the wrong customer. Ask before any step that cannot be undone.
- **Assume and say so** when one reading is much more likely than the others, when a wrong guess is cheap to correct, or when nobody is there to answer: an agent that works through a list at night has no Dana to ask.
- **Never guess silently.** One sentence that starts with "Assumed:" is all it takes.

The request of this lesson came out in three ways: light rain in Berlin, rain in Bergen, heavy snow in Oslo. The table and the tools were the same each time. The difference was in what the agent did with what it had not been told.

In a real system the stand-ins become real. `ask_user` shows the question in the chat window, and the run waits until the person replies, which can take a minute or a day, so the scratchpad has to be stored in the meantime. A real model notices far more kinds of ambiguity than the two built into this stand-in, and it misses some. How often it asks depends on the wording of the prompt and of the docstring of `ask_user`, so the test cases are worth more with a real model, not less.

That closes this track. You have an agent whose tools describe themselves, which keeps its state in one prompt, asks a table and does not guess numbers, checks queries before it runs them, chains tools, and knows what to do when the request is unclear.

Next: the track "Agents that talk to each other", where several agents work together over a network.
