---
title: One agent's answer, the next agent's task
summary: The packing adviser needs the forecast. Let plan items name the earlier items they need, check the order, and pass the answers on as text.
minutes: 11
level: Advanced
concepts: output chaining, dependencies, order of a plan, context
---

The orchestrator of the last lesson treats every subtask as if it stood alone. It asks the weather agent, the destination expert and the packing adviser, and joins what they say. Read its answer for Lisbon again:

```text
Weather agent: Lisbon this weekend: sunny, 15 to 24 degrees, 10% chance of rain.
Destination expert: In Lisbon, see the Alfama quarter, tram 28 and the tile museum.
Packing adviser: Without a forecast I can only guess: pack layers, a rain jacket and sunglasses.
```

The first line holds exactly what the third line is missing. The packing adviser cannot advise without the weather, and it has no way to get it: it does not know that a weather agent exists. Each agent sees the request it is sent and nothing else.

The orchestrator is the only one that sees everything. So the repair belongs there. **Output chaining** means that the output of one agent becomes part of the input of another: the orchestrator takes the weather agent's answer and writes it into the packing adviser's task. For that, the plan has to say which item depends on which, and the items have to run in an order that fits.

In this lesson each item of the plan gets a list, `"needs"`, of the earlier items whose answers it needs. You run such a plan in order, pass the answers on, and refuse a plan whose order cannot work.

The setup has the three agents and their cards in `CARDS`, as `discover` would return them, and `call_agent`, `system_prompt` and `read_plan` from the earlier lessons. The agents are short functions with fixed rules and invented data, and the network is a dictionary: a real system sends the same JSON over HTTP. `model` is a stand-in: fixed rules, written for this lesson so that it runs in your browser. It plans from the cards in its prompt, as before, and it now fills in `"needs"`. That a packing list depends on the forecast is one of its rules. A real model reads it on the packing adviser's card, which says "Works best with the weather forecast in the request." A real orchestrator calls a real language model at that line, and nothing else in your code changes.

```python setup
import json
import re
from itertools import count

# Invented for this lesson: forecasts for the coming weekend, and a little about each city.
FORECASTS = {
    "lisbon": {"sky": "sunny", "low": 15, "high": 24, "rain": 10},
    "bergen": {"sky": "rainy", "low": 6, "high": 11, "rain": 90},
    "vienna": {"sky": "cloudy", "low": 9, "high": 17, "rain": 30},
}
SIGHTS = {
    "lisbon": "the Alfama quarter, tram 28 and the tile museum",
    "bergen": "the old wharf, the fish market and the mountain railway",
    "vienna": "the giant wheel, the opera house and a coffee house",
}
FOOD = {
    "lisbon": "grilled sardines and custard tarts",
    "bergen": "fish soup and cinnamon buns",
    "vienna": "schnitzel and apple strudel",
}

def city_in(text):
    """The city a request is about. A ValueError for a place the agents have no data for."""
    for city in FORECASTS:
        if city in text.lower():
            return city
    raise ValueError("I have no data for that place. I know Lisbon, Bergen and Vienna.")

# The agents. Each takes the text of a request and returns the text of its answer.
def weather_agent(text):
    city = city_in(text)
    f = FORECASTS[city]
    return f"{city.title()} this weekend: {f['sky']}, {f['low']} to {f['high']} degrees, {f['rain']}% chance of rain."

def guide_agent(text):
    city = city_in(text)
    if re.search(r"\b(eat|food)\b", text.lower()):
        return f"In {city.title()}, try {FOOD[city]}."
    return f"In {city.title()}, see {SIGHTS[city]}."

def packing_agent(text):
    temps = re.search(r"(\d+) to (\d+) degrees", text)
    rain = re.search(r"(\d+)% chance of rain", text)
    if not temps or not rain:
        return "Without a forecast I can only guess: pack layers, a rain jacket and sunglasses."
    low, high, wet = int(temps.group(1)), int(temps.group(2)), int(rain.group(1))
    items = ["T-shirts", "sunglasses"] if high >= 20 else ["long sleeves"]
    items.append("a warm jumper" if low <= 10 else "a light jumper for the evenings")
    if wet >= 50:
        items += ["a rain jacket", "waterproof shoes"]
    elif wet >= 30:
        items.append("a small umbrella")
    return f"For {low} to {high} degrees and a {wet}% chance of rain, pack: " + ", ".join(items) + "."

WEATHER = "https://weather.trips.example"
GUIDE = "https://guide.trips.example"
PACKING = "https://packing.trips.example"
AGENTS = {WEATHER: weather_agent, GUIDE: guide_agent, PACKING: packing_agent}

# The cards, as discover() returned them in the earlier lessons (shortened: a real card has more fields).
CARDS = [
    {"name": "Weather agent", "url": WEATHER, "description": "Gives the weather forecast for a city.",
     "skills": [{"id": "forecast", "tags": ["weather", "forecast"]}]},
    {"name": "Destination expert", "url": GUIDE, "description": "Knows what to see and what to eat in a city.",
     "skills": [{"id": "sights", "tags": ["sights", "city"]}, {"id": "local-food", "tags": ["food", "city"]}]},
    {"name": "Packing adviser", "url": PACKING,
     "description": "Advises what to pack for a trip. Works best with the weather forecast in the request.",
     "skills": [{"id": "packing-list", "tags": ["packing", "clothes"]}]},
]

# Messages and tasks, as in the lesson on tasks.
TASK_IDS = count(1)
REQUEST_IDS = count(1)

def handle_request(agent, request):
    """The server side of an agent: a task that ends "completed" or "failed"."""
    task = {"id": f"task-{next(TASK_IDS)}", "status": {"state": "working"}, "artifacts": []}
    try:
        answer = agent(request["params"]["message"]["parts"][0]["text"])
        task["artifacts"].append({"parts": [{"kind": "text", "text": answer}]})
        task["status"]["state"] = "completed"
    except Exception as error:
        reason = {"role": "agent", "parts": [{"kind": "text", "text": str(error)}]}
        task["status"] = {"state": "failed", "message": reason}
    return {"jsonrpc": "2.0", "id": request["id"], "result": task}

def post(url, body):
    """A stand-in for an HTTP POST request to the agent at `url`."""
    if url not in AGENTS:
        raise ConnectionError(f"no answer from {url}")
    return json.dumps(handle_request(AGENTS[url], json.loads(body)))

def call_agent(url, text):
    """Send `text` to the agent at `url`. Returns the text of its answer, or raises a RuntimeError."""
    message = {"role": "user", "parts": [{"kind": "text", "text": text}]}
    request = {"jsonrpc": "2.0", "id": next(REQUEST_IDS), "method": "message/send", "params": {"message": message}}
    task = json.loads(post(url, json.dumps(request)))["result"]
    if task["status"]["state"] != "completed":
        raise RuntimeError(f"task {task['id']} {task['status']['state']}: {task['status']['message']['parts'][0]['text']}")
    return task["artifacts"][0]["parts"][0]["text"]

# The planning call, as in the lesson on routing.
REPLY_FORMAT = ('Reply with a JSON list and nothing else. Each item gives one agent a subtask. Under "needs", list the positions '
                'of the earlier items whose answers that agent needs, such as '
                '{"agent": 0, "task": "What is the weather in Lisbon this weekend?", "needs": []}.')

def system_prompt(cards):
    """The system message of the planning call: one numbered line for each agent."""
    lines = ["You plan the work of a trip assistant. You can send subtasks to these agents:"]
    for number, card in enumerate(cards):
        skills = ", ".join(skill["id"] for skill in card["skills"])
        lines.append(f"{number}. {card['name']}: {card['description']} [skills: {skills}]")
    lines.append(REPLY_FORMAT)
    return "\n".join(lines)

def read_plan(reply, count):
    """The plan in a model's reply, as a list. A ValueError when it is not a plan for `count` agents."""
    try:
        plan = json.loads(reply)
    except json.JSONDecodeError:
        raise ValueError("the reply is not JSON")
    if not isinstance(plan, list) or not all(isinstance(item, dict) for item in plan):
        raise ValueError("the plan is not a list of items")
    for item in plan:
        if not isinstance(item.get("agent"), int) or not 0 <= item["agent"] < count:
            raise ValueError(f"there is no agent {item.get('agent')!r}")
        if not isinstance(item.get("task"), str) or not item["task"].strip():
            raise ValueError("an item has no task")
    return plan

# What the stand-in can plan: words in the question, the skill that covers them, the subtask to send,
# and the skill whose answer that subtask needs.
TOPICS = [
    ("weather|visit", "forecast", "What is the weather in {city} this weekend?", None),
    ("see|sights", "sights", "What is there to see in {city}?", None),
    ("eat|food", "local-food", "What should I eat in {city}?", None),
    ("pack|wear", "packing-list", "What should I pack for a weekend in {city}?", "forecast"),
]

def model(messages):
    """A stand-in for a language model that is asked for a plan. It reads the numbered agents in the
    system message and picks, for each thing the question asks, the first agent with a fitting skill.
    When a subtask needs the answer of another, it plans that one first and names it under "needs"."""
    agents = re.findall(r"^(\d+)\. .*\[skills: (.*)\]$", messages[0]["content"], flags=re.MULTILINE)
    question = messages[-1]["content"]
    city = re.search(r"\b(?:visit|in|to|of|for) ([A-Z][a-z]+)", question)
    if not city:
        return "Which city is your question about?"
    wanted = []
    for words, skill, task, needed in TOPICS:
        if re.search(rf"\b({words})\b", question.lower()):
            wanted += [s for s in (needed, skill) if s and s not in wanted]
    plan, position = [], {}
    for words, skill, task, needed in TOPICS:
        if skill not in wanted:
            continue
        for number, skills in agents:
            if skill in skills.split(", "):
                position[skill] = len(plan)
                needs = [position[needed]] if needed in position else []
                plan.append({"agent": int(number), "task": task.format(city=city.group(1)), "needs": needs})
                break
    return json.dumps(plan)

QUESTION = "Should I visit Lisbon this weekend? What is there to see, and what should I pack?"

def plan_with(*needs):
    """The plan for QUESTION with these lists as the "needs" of its three items. For trying things out."""
    tasks = [(0, "What is the weather in Lisbon this weekend?"), (1, "What is there to see in Lisbon?"),
             (2, "What should I pack for a weekend in Lisbon?")]
    return [{"agent": agent, "task": task, "needs": need} for (agent, task), need in zip(tasks, needs)]

# Plans whose "needs" cannot work.
BAD_PLANS = [
    plan_with([2], [], []),      # the first item needs the last
    plan_with([], [1], []),      # the second item needs itself
    plan_with([], [], [5]),      # there is no item 5
    plan_with([], [], [-1]),     # a negative position
    plan_with([], [], ["0"]),    # a position as text
]
```

## step: asked-alone

See the problem first, and repair it once by hand.

The starter asks the packing adviser what to pack for a weekend in Bergen, where the forecast is rain and 11 degrees. Then do what a person would do: ask the weather agent, at the address `WEATHER`, and send the packing adviser its task again with the forecast on a second line. `"\n"` is a line break.

```python starter
task = "What should I pack for a weekend in Bergen?"
alone = call_agent(PACKING, task)
print("alone:   ", alone)

forecast = call_agent(..., "What is the weather in Bergen this weekend?")
informed = call_agent(PACKING, task + "\n" + ...)
print("forecast:", forecast)
print("informed:", informed)
```

```python solution
task = "What should I pack for a weekend in Bergen?"
alone = call_agent(PACKING, task)
print("alone:   ", alone)

forecast = call_agent(WEATHER, "What is the weather in Bergen this weekend?")
informed = call_agent(PACKING, task + "\n" + forecast)
print("forecast:", forecast)
print("informed:", informed)
```

```python check
_need("alone", "forecast", "informed")
_f = weather_agent("Bergen")
assert alone == packing_agent("Bergen"), "Keep the starter's line `alone = call_agent(PACKING, task)`."
assert forecast == _f, f"`forecast` should be the weather agent's answer for Bergen: `call_agent(WEATHER, \"What is the weather in Bergen this weekend?\")`. It is {forecast!r}."
assert isinstance(informed, str) and informed != alone, "`informed` is the same guess as `alone`. Put the forecast into the request: `call_agent(PACKING, task + \"\\n\" + forecast)`."
assert informed == packing_agent(_f), f"`informed` should be the packing adviser's answer to the task with the forecast for Bergen in it: `call_agent(PACKING, task + \"\\n\" + forecast)`. It is {informed!r}."
```

- hint: The weather agent lives at `WEATHER`. What it returns is the text to add after the line break.
- hint: `forecast = call_agent(WEATHER, "What is the weather in Bergen this weekend?")` and `informed = call_agent(PACKING, task + "\n" + forecast)`

> success: Asked alone, the adviser guesses: layers, a rain jacket and sunglasses, for a city with a 90% chance of rain. With the forecast in its request it advises long sleeves, a warm jumper, a rain jacket and waterproof shoes. The agent is the same. The second request told it more.

## step: with-context

What you sent by hand had two parts: the task, and something the agent needs to know to do it. Give the second part a fixed form, so that code can write it: after the task, one line for each earlier answer, and each of these lines starts with `Context: `.

```text
What should I pack for a weekend in Bergen?
Context: Bergen this weekend: rainy, 6 to 11 degrees, 90% chance of rain.
```

Write the missing line of `with_context(task, earlier)`, where `earlier` is a list of answers. With an empty list the result is the task alone.

```python starter
def with_context(task, earlier):
    lines = [task]
    for answer in earlier:
        lines.append(...)
    return "\n".join(lines)

print(with_context(task, [forecast]))
print()
print(with_context(task, []))
```

```python solution
def with_context(task, earlier):
    lines = [task]
    for answer in earlier:
        lines.append("Context: " + answer)
    return "\n".join(lines)

print(with_context(task, [forecast]))
print()
print(with_context(task, []))
```

```python check
_need("with_context")
assert callable(with_context), "`with_context` should be a function: `def with_context(task, earlier):`."
try:
    _two = with_context("Pack for Vienna.", ["It is cloudy.", "There is an opera."])
    _none = with_context("Pack for Vienna.", [])
except Exception as _e:
    _two = _none = _e
assert not isinstance(_two, Exception), f"`with_context` stopped with an error: {_two!r}. Each line you append should be text: `\"Context: \" + answer`."
assert isinstance(_two, str) and _two.splitlines()[:1] == ["Pack for Vienna."], "The first line should be the task itself. Keep `lines = [task]` from the starter."
assert len(_two.splitlines()) == 3, f"With two earlier answers the text should have three lines: the task and one line per answer. It has {len(_two.splitlines())}."
assert _two.splitlines()[1].startswith("Context: "), f"Each line for an earlier answer should start with `Context: `, with a space after the colon. The second line is {_two.splitlines()[1]!r}."
assert _two == "Pack for Vienna.\nContext: It is cloudy.\nContext: There is an opera.", f"Each earlier answer should be on a line of its own, after `Context: `: `lines.append(\"Context: \" + answer)`. Got {_two!r}."
assert _none == "Pack for Vienna.", "With no earlier answers, `with_context` should return the task alone."
```

- hint: One line per answer: the text `"Context: "` followed by the answer.
- hint: `lines.append("Context: " + answer)`

> success: A task with what the agent needs to know underneath it. With an empty list nothing is added, so a task that needs nothing is sent exactly as the plan wrote it.

## step: run-in-order

Now the plan has to say who needs what. Each item gets a third key, `"needs"`: a list of the positions of **earlier items of the plan** whose answers this item's agent needs. The model's plan for the question about Lisbon:

```text
{"agent": 0, "task": "What is the weather in Lisbon this weekend?", "needs": []}
{"agent": 1, "task": "What is there to see in Lisbon?", "needs": []}
{"agent": 2, "task": "What should I pack for a weekend in Lisbon?", "needs": [0]}
```

Mind the two kinds of numbers. `"agent"` is a position in the list of cards. The numbers in `"needs"` are positions in the plan: `[0]` means "the answer to the first item of this plan", whichever agent gave it.

`run_plan(plan, cards)` goes through the items in order and keeps a result for each. Because it runs in order, the results of the earlier items are there when a later item asks for them: `results[n]["answer"]` is the answer to item `n`. Write the missing piece, the list of the answers that an item needs.

```python starter
def run_plan(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        earlier = [... for n in item.get("needs", [])]
        sent = with_context(item["task"], earlier)
        answer = call_agent(card["url"], sent)
        results.append({"agent": card["name"], "sent": sent, "answer": answer})
    return results

messages = [{"role": "system", "content": system_prompt(CARDS)}, {"role": "user", "content": QUESTION}]
plan = read_plan(model(messages), len(CARDS))
results = run_plan(plan, CARDS)
for result in results:
    print(result["agent"], "<-", result["sent"])
    print("   ", result["answer"])
```

```python solution
def run_plan(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        earlier = [results[n]["answer"] for n in item.get("needs", [])]
        sent = with_context(item["task"], earlier)
        answer = call_agent(card["url"], sent)
        results.append({"agent": card["name"], "sent": sent, "answer": answer})
    return results

messages = [{"role": "system", "content": system_prompt(CARDS)}, {"role": "user", "content": QUESTION}]
plan = read_plan(model(messages), len(CARDS))
results = run_plan(plan, CARDS)
for result in results:
    print(result["agent"], "<-", result["sent"])
    print("   ", result["answer"])
```

```python check
_need("run_plan", "results", "with_context")
assert callable(run_plan), "`run_plan` should be a function: `def run_plan(plan, cards):`."
_plan = [
    {"agent": 1, "task": "What is there to see in Vienna?", "needs": []},
    {"agent": 0, "task": "What is the weather in Vienna this weekend?"},
    {"agent": 2, "task": "What should I pack for a weekend in Vienna?", "needs": [1]},
    {"agent": 2, "task": "What should I pack for a day of sights in Vienna?", "needs": [0, 1]},
]
_w, _s = weather_agent("Vienna"), guide_agent("Vienna")
_calls = []
_real = call_agent
def call_agent(url, text):
    _calls.append((url, text))
    return _real(url, text)
try:
    _r = run_plan(_plan, CARDS)
except Exception as _e:
    _r = _e
finally:
    call_agent = _real
assert not isinstance(_r, Exception), f"`run_plan` stopped with an error: {_r!r}. The answers an item needs are `[results[n][\"answer\"] for n in item.get(\"needs\", [])]`."
assert [_u for _u, _t in _calls] == [GUIDE, WEATHER, PACKING, PACKING], "Each item should be sent once, in the order of the plan, to the agent it names. Keep the starter's lines around the gap."
assert _calls[0][1] == _plan[0]["task"] and _calls[1][1] == _plan[1]["task"], "An item that needs nothing should be sent as the plan wrote it, with no context lines."
assert "Context: " in _calls[2][1], "The third item needs the answer to item 1, and nothing was added to its task. Fill `earlier` with the answers it needs: `results[n][\"answer\"]`."
assert _calls[2][1] == _plan[2]["task"] + "\nContext: " + _w, f"The numbers in `\"needs\"` are positions in the plan, so `needs: [1]` means the answer to the plan's second item, here the forecast: `results[n][\"answer\"]`. The third item was sent as {_calls[2][1]!r}."
assert _calls[3][1] == _plan[3]["task"] + "\nContext: " + _s + "\nContext: " + _w, "An item that needs two earlier items should get both answers, in the order of its `\"needs\"`: `[results[n][\"answer\"] for n in item.get(\"needs\", [])]`."
assert isinstance(_r, list) and [_x.get("answer") for _x in _r] == [_s, _w, packing_agent(_w), packing_agent(_w)], "`run_plan` should return one result per item, each with the answer its agent gave. Keep the starter's `results.append(...)`."
assert isinstance(results, list) and len(results) == 3 and results[2].get("answer") == packing_agent(weather_agent("Lisbon")), "Keep the starter's lines that ask the model for a plan and fill `results`."
```

- hint: `n` is the position of an earlier item, and its result is already in `results`. Take the `"answer"` of that result.
- hint: `earlier = [results[n]["answer"] for n in item.get("needs", [])]`

> success: The packing adviser's request now has a second line, "Context: Lisbon this weekend: sunny, 15 to 24 degrees, 10% chance of rain.", and its answer is a list for that weather: T-shirts, sunglasses and a light jumper for the evenings. The orchestrator passed text from one agent to another. Neither of the two knows that the other exists.

## step: check-needs

`run_plan` trusts the plan's `"needs"`, and the plan was written by a model. Three things can be wrong with a position in that list:

- it points to a **later** item, whose answer does not exist yet when it is needed;
- it points to the item **itself**;
- it is no position at all: a number of an item that is not there, a negative number, or text.

Most of these stop `run_plan` with an error, in the middle of the work. A negative number is worse, because nothing stops: Python reads `results[-1]` as the last result so far, and the agent gets the wrong context without a sound.

One rule covers all of it. For the item at position `position`, every number in `"needs"` must be a whole number, at least 0 and less than `position`. Write that condition in `check_needs(plan)`, which returns the plan or raises a `ValueError`. As in `read_plan`, test the kind first and the value after it.

`BAD_PLANS` in the setup holds five plans that break the rule. The starter tries them.

```python starter
def check_needs(plan):
    for position, item in enumerate(plan):
        needs = item.get("needs", [])
        if not isinstance(needs, list):
            raise ValueError(f"item {position}: \"needs\" is not a list")
        for n in needs:
            if ...:
                raise ValueError(f"item {position} needs item {n!r}, which does not come before it")
    return plan

print("the model's plan passes:", check_needs(plan) is plan)
for bad in BAD_PLANS:
    try:
        check_needs(bad)
        print("accepted:", [item["needs"] for item in bad])
    except ValueError as error:
        print("refused:", error)
```

```python solution
def check_needs(plan):
    for position, item in enumerate(plan):
        needs = item.get("needs", [])
        if not isinstance(needs, list):
            raise ValueError(f"item {position}: \"needs\" is not a list")
        for n in needs:
            if not isinstance(n, int) or not 0 <= n < position:
                raise ValueError(f"item {position} needs item {n!r}, which does not come before it")
    return plan

print("the model's plan passes:", check_needs(plan) is plan)
for bad in BAD_PLANS:
    try:
        check_needs(bad)
        print("accepted:", [item["needs"] for item in bad])
    except ValueError as error:
        print("refused:", error)
```

```python check
_need("check_needs")
assert callable(check_needs), "`check_needs` should be a function: `def check_needs(plan):`."
def _try(*_needs):
    _p = plan_with(*_needs)
    try:
        return "accepted" if check_needs(_p) is _p else "not returned"
    except ValueError:
        return "refused"
    except Exception as _e:
        return _e
_fix = "The condition is `not isinstance(n, int) or not 0 <= n < position`."
_ok = _try([], [], [0])
assert not isinstance(_ok, Exception), f"`check_needs` stopped with {_ok!r} on a good plan. {_fix}"
assert _ok != "refused", f"`check_needs` refused a good plan, in which the third item needs the first. {_fix}"
assert _ok == "accepted", "For a good plan, `check_needs` should return the plan it was given. Keep `return plan` from the starter."
assert _try([], [0], [0, 1]) == "accepted", f"A plan in which the third item needs the first two is fine: both come before it. {_fix}"
_cases = [
    (([2], [], []), "a first item that needs the last one"),
    (([], [2], []), "a second item that needs the third, which comes after it"),
    (([], [1], []), "an item that needs itself"),
    (([], [], [2]), "a last item that needs itself"),
    (([], [], [5]), "an item that needs item 5, which does not exist"),
    (([], [], [-1]), "the position -1, which Python would quietly read as the last result so far"),
    (([], [], ["0"]), "a position given as the text \"0\""),
    (([], [], [0, 2]), "an item whose first need is fine and whose second is the item itself"),
]
for _needs, _what in _cases:
    _r = _try(*_needs)
    assert not isinstance(_r, Exception), f"For {_what}, `check_needs` should raise a `ValueError`, but it stopped with {_r!r}. {_fix}"
    assert _r == "refused", f"`check_needs` accepted a plan with {_what}. {_fix}"
```

- hint: Two halves joined with `or`: `n` is not an `int`, or `n` is not in the range from 0 up to, but not including, `position`.
- hint: `if not isinstance(n, int) or not 0 <= n < position:`

> success: The model's plan passes, and all five bad plans are refused before a single agent is called. The rule does one more thing: when every item may only need items before it, no plan can go round in a circle, with one item waiting for another that waits for the first.

## step: compare

Put the chain into the orchestrator and measure what it is worth. `orchestrate(question, chain=True)` asks the model for a plan, checks it with `read_plan` and `check_needs`, runs it and joins the answers. With `chain=False` it empties every `"needs"` first, so the same subtasks go out with nothing passed on, as in the last lesson. `{**item, "needs": []}` is a copy of the dictionary `item` with another value under `"needs"`.

Fill the two gaps: the call that runs the plan, and the chained answer in the loop. The starter then prints the packing adviser's line for two cities, without the chain and with it.

```python starter
def orchestrate(question, chain=True):
    messages = [
        {"role": "system", "content": system_prompt(CARDS)},
        {"role": "user", "content": question},
    ]
    try:
        plan = check_needs(read_plan(model(messages), len(CARDS)))
    except ValueError as error:
        return f"Sorry, I could not plan that: {error}."
    if not chain:
        plan = [{**item, "needs": []} for item in plan]
    results = ...
    return "\n".join(f"{result['agent']}: {result['answer']}" for result in results)

for city in ["Lisbon", "Bergen"]:
    question = f"Should I visit {city} this weekend? What is there to see, and what should I pack?"
    unchained = orchestrate(question, chain=False)
    chained = ...
    print(city)
    print("  without:", unchained.splitlines()[-1])
    print("  chained:", chained.splitlines()[-1])
```

```python solution
def orchestrate(question, chain=True):
    messages = [
        {"role": "system", "content": system_prompt(CARDS)},
        {"role": "user", "content": question},
    ]
    try:
        plan = check_needs(read_plan(model(messages), len(CARDS)))
    except ValueError as error:
        return f"Sorry, I could not plan that: {error}."
    if not chain:
        plan = [{**item, "needs": []} for item in plan]
    results = run_plan(plan, CARDS)
    return "\n".join(f"{result['agent']}: {result['answer']}" for result in results)

for city in ["Lisbon", "Bergen"]:
    question = f"Should I visit {city} this weekend? What is there to see, and what should I pack?"
    unchained = orchestrate(question, chain=False)
    chained = orchestrate(question)
    print(city)
    print("  without:", unchained.splitlines()[-1])
    print("  chained:", chained.splitlines()[-1])
```

```python check
_need("orchestrate", "chained", "unchained", "run_plan", "check_needs")
assert callable(orchestrate), "`orchestrate` should be a function: `def orchestrate(question, chain=True):`."
def _ask(*_args, **_more):
    try:
        return orchestrate(*_args, **_more)
    except Exception as _e:
        return _e
_q = "Should I visit Vienna this weekend? What should I eat, and what should I pack?"
_w = weather_agent("Vienna")
_a = _ask(_q)
assert not isinstance(_a, Exception), f"`orchestrate` stopped with an error: {_a!r}. Run the checked plan with `results = run_plan(plan, CARDS)`."
assert _a == "\n".join(["Weather agent: " + _w, "Destination expert: " + guide_agent("eat in Vienna"), "Packing adviser: " + packing_agent(_w)]), f"`orchestrate` should run the plan and join the answers: `results = run_plan(plan, CARDS)`. For a question about Vienna it returned {_a!r}."
assert _ask(_q, chain=False).splitlines()[-1] == "Packing adviser: " + packing_agent("Vienna"), "With `chain=False` nothing is passed on, and the packing adviser can only guess. Keep the starter's lines that empty every `\"needs\"`, and run the plan after them."
assert _ask("What should I pack for a weekend in Vienna?") == "Weather agent: " + _w + "\nPacking adviser: " + packing_agent(_w), "For a question about packing alone, the plan has two items, the forecast and then the packing list that needs it. `orchestrate` should run both: `results = run_plan(plan, CARDS)`."
assert str(_ask("What should I pack?")).startswith("Sorry, I could not plan that"), "When the model's reply is not a plan, `orchestrate` should say sorry. Keep the `try` and `except` of the starter."
_b = weather_agent("Bergen")
assert isinstance(unchained, str) and unchained.splitlines()[-1] == "Packing adviser: " + packing_agent("Bergen"), "Keep the starter's line `unchained = orchestrate(question, chain=False)`."
assert isinstance(chained, str) and chained.splitlines()[-1] == "Packing adviser: " + packing_agent(_b), "`chained` should be the answer to the loop's `question` with the chain in place: `chained = orchestrate(question)`."
```

- hint: The plan is run by the function of the third step, with the plan and `CARDS`. The chained answer is `orchestrate` with its default, `chain=True`.
- hint: `results = run_plan(plan, CARDS)` and `chained = orchestrate(question)`

> success: Without the chain, sunny Lisbon and rainy Bergen get the same packing list, word for word. With it, Lisbon gets T-shirts, sunglasses and a light jumper for the evenings, and Bergen gets long sleeves, a warm jumper, a rain jacket and waterproof shoes. The agents, their cards and the question did not change. The orchestrator passed on one line of text.

## recap

Three small functions turned a list of separate subtasks into a chain:

```python
def with_context(task, earlier):
    lines = [task]
    for answer in earlier:
        lines.append("Context: " + answer)
    return "\n".join(lines)

def check_needs(plan):
    for position, item in enumerate(plan):
        needs = item.get("needs", [])
        if not isinstance(needs, list):
            raise ValueError(f"item {position}: \"needs\" is not a list")
        for n in needs:
            if not isinstance(n, int) or not 0 <= n < position:
                raise ValueError(f"item {position} needs item {n!r}, which does not come before it")
    return plan

def run_plan(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        earlier = [results[n]["answer"] for n in item.get("needs", [])]
        sent = with_context(item["task"], earlier)
        answer = call_agent(card["url"], sent)
        results.append({"agent": card["name"], "sent": sent, "answer": answer})
    return results
```

**Output chaining** is passing the output of one agent into the input of another. The plan says which items need which, the orchestrator runs them in order and writes the earlier answers into the later tasks, and a plan in which an item needs itself or a later item is refused before anything runs. The agents stay as they were. None of them knows that the others exist: each one gets a text and returns a text, and only the orchestrator sees the whole.

In a real system the same idea carries more weight. The plan comes from a real model, which sometimes forgets a `"needs"` or invents one, so the check is not optional. What is passed on can be more than a line of text, since artifacts can hold files and data. Items that do not need each other can run at the same time, and `"needs"` says which ones have to wait. And passing an answer on means giving one team's output to another team's service. A plan that names what each item needs lets you send exactly that much, and not everything to everybody.

All of this works as long as every agent answers. On a network, one day one of them will not. Next: retries, and an answer that is honest about what is missing.
