---
title: Routing by reading the cards
summary: An orchestrator that reads agent cards: a prompt from the cards, a plan as JSON, checked and dispatched. A new agent needs no new code.
minutes: 12
level: Advanced
concepts: static routing, dynamic routing, orchestrator, plan as JSON, registering an agent
---

You can find agents with `discover` and talk to them with `call_agent`. One thing is still missing: something has to decide which agent gets which part of a question. The obvious way is to write the decision into the code:

```python
def plan_trip(city):
    weather = call_agent("https://weather.trips.example", f"What is the weather in {city} this weekend?")
    sights = call_agent("https://guide.trips.example", f"What is there to see in {city}?")
    packing = call_agent("https://packing.trips.example", f"What should I pack for a weekend in {city}?")
    return "\n".join([weather, sights, packing])
```

That is **static routing**: the programmer decides which agent gets which question, and the decision is fixed in the code. It is simple and predictable, and for three agents that never change it is a fine choice. But every question gets the same three calls, whether it asks about packing or not. And when a fourth agent appears, somebody has to open this function and change it.

**Dynamic routing** moves the decision out of the code. When a question arrives, the orchestrator discovers the cards, writes them into a prompt and asks a model for a plan: a JSON list in which each item names an agent by its number and gives it a subtask. The orchestrator checks the plan, sends each subtask to its agent, and puts the answers together. Its code names no agent. What it can do depends on the cards it finds.

In this lesson you build that orchestrator. Then you add a fourth agent to the list of addresses and watch the same code use it.

The setup has the three agents of the trip assistant and a fourth, a transfer agent that knows the way from the airport. All four are short functions with fixed rules, and their data is invented. It also has `discover` and `call_agent` as you built them in the last two lessons, on a network that is a dictionary: a real system sends the same JSON over HTTP.

`model` is a stand-in: fixed rules, written for this lesson so that it runs in your browser. It reads the list of agents in the system message and builds its plan from what it finds there. A real model would read the names and descriptions and understand them. The stand-in only looks for the skill ids. A real orchestrator calls a real language model at that line, and nothing else in your code changes.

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
AIRPORT = {
    "lisbon": "the metro takes about 25 minutes",
    "bergen": "the light rail takes about 45 minutes",
    "vienna": "the city train takes about 16 minutes",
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

def transfer_agent(text):
    city = city_in(text)
    return f"From the airport to the centre of {city.title()}, {AIRPORT[city]}."

WEATHER = "https://weather.trips.example"
GUIDE = "https://guide.trips.example"
PACKING = "https://packing.trips.example"
TRANSFERS = "https://transfers.trips.example"
AGENTS = {WEATHER: weather_agent, GUIDE: guide_agent, PACKING: packing_agent, TRANSFERS: transfer_agent}

# The cards, as in the lesson on agent cards. All four agents publish one.
WELL_KNOWN = "/.well-known/agent-card.json"

def make_card(name, url, description, skills):
    """A card. `skills` is a list of (id, name, description, tags, example)."""
    return {
        "name": name, "description": description, "url": url,
        "version": "1.0.0", "capabilities": {"streaming": False},
        "skills": [
            {"id": skill_id, "name": skill, "description": text, "tags": tags, "examples": [example]}
            for skill_id, skill, text, tags, example in skills
        ],
    }

PUBLISHED = [
    make_card("Weather agent", WEATHER, "Gives the weather forecast for a city.", [
        ("forecast", "Weather forecast", "Sky, temperatures and chance of rain for the coming weekend.",
         ["weather", "forecast"], "What is the weather in Lisbon this weekend?"),
    ]),
    make_card("Destination expert", GUIDE, "Knows what to see and what to eat in a city.", [
        ("sights", "Things to see", "The sights of a city that are worth a visit.",
         ["sights", "city"], "What is there to see in Lisbon?"),
        ("local-food", "Local food", "Dishes a visitor to a city should try.",
         ["food", "city"], "What should I eat in Vienna?"),
    ]),
    make_card("Packing adviser", PACKING, "Advises what to pack for a trip. Works best with the weather forecast in the request.", [
        ("packing-list", "Packing list", "Clothes and other things to pack for given weather.",
         ["packing", "clothes"], "What should I pack for 15 to 24 degrees and sun?"),
    ]),
    make_card("Transfer agent", TRANSFERS, "Knows how to get from the airport to the centre of a city.", [
        ("airport-transfer", "Airport transfer", "The quickest public transport from the airport into town.",
         ["transport", "airport"], "How do I get from the airport to the centre of Vienna?"),
    ]),
]
PAGES = {card["url"] + WELL_KNOWN: json.dumps(card) for card in PUBLISHED}

def http_get(url):
    """A stand-in for an HTTP GET request: the text served at `url`."""
    if url not in PAGES:
        raise ConnectionError(f"no answer from {url}")
    return PAGES[url]

def discover(addresses):
    """The cards of the agents at these addresses. An address that does not answer is skipped."""
    cards = []
    for address in addresses:
        try:
            cards.append(json.loads(http_get(address + WELL_KNOWN)))
        except ConnectionError:
            pass
    return cards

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

# What the orchestrator shows the model.
def card_line(card):
    """One line about an agent, made from its card."""
    skills = ", ".join(skill["id"] for skill in card["skills"])
    return f"{card['name']}: {card['description']} [skills: {skills}]"

REPLY_FORMAT = 'Reply with a JSON list and nothing else. Each item gives one agent a subtask, such as {"agent": 0, "task": "What is the weather in Lisbon this weekend?"}.'

# What the stand-in can plan: words in the question, the skill that covers them, the subtask to send.
TOPICS = [
    ("weather|visit", "forecast", "What is the weather in {city} this weekend?"),
    ("see|sights", "sights", "What is there to see in {city}?"),
    ("eat|food", "local-food", "What should I eat in {city}?"),
    ("pack|wear", "packing-list", "What should I pack for a weekend in {city}?"),
    ("airport", "airport-transfer", "How do I get from the airport to the centre of {city}?"),
]

def model(messages):
    """A stand-in for a language model that is asked for a plan. It reads the numbered agents in the
    system message. For each thing the question asks, it picks the first agent that lists a fitting skill."""
    agents = re.findall(r"^(\d+)\. .*\[skills: (.*)\]$", messages[0]["content"], flags=re.MULTILINE)
    question = messages[-1]["content"]
    city = re.search(r"\b(?:visit|in|to|of|for) ([A-Z][a-z]+)", question)
    if not city:
        return "Which city is your question about?"
    plan = []
    for words, skill, task in TOPICS:
        if not re.search(rf"\b({words})\b", question.lower()):
            continue
        for number, skills in agents:
            if skill in skills.split(", "):
                plan.append({"agent": int(number), "task": task.format(city=city.group(1))})
                break
    return json.dumps(plan)

ADDRESSES = [WEATHER, GUIDE, PACKING]
QUESTION = "Should I visit Lisbon this weekend? What is there to see, and what should I pack?"
LONG_QUESTION = "Should I visit Lisbon this weekend? What should I pack, and how do I get from the airport to the centre?"

# Replies a model might send in place of a good plan.
BAD_REPLIES = [
    "I would ask the weather agent first.",
    '{"agent": 0, "task": "What is the weather in Lisbon this weekend?"}',
    '[{"agent": 7, "task": "What is the weather in Lisbon this weekend?"}]',
    '[{"agent": "0", "task": "What is the weather in Lisbon this weekend?"}]',
    '[{"agent": 1}]',
    '[{"agent": 1, "task": 42}]',
]
```

## step: prompt-from-cards

A model can only choose among agents it has been told about. So the first job of the orchestrator is to turn the cards into text. The system message of the planning call lists the agents, one per line, each with a number:

```text
You plan the work of a trip assistant. You can send subtasks to these agents:
0. Weather agent: Gives the weather forecast for a city. [skills: forecast]
1. Destination expert: Knows what to see and what to eat in a city. [skills: sights, local-food]
2. Packing adviser: Advises what to pack for a trip. Works best with the weather forecast in the request. [skills: packing-list]
Reply with a JSON list and nothing else. Each item gives one agent a subtask, such as {"agent": 0, "task": "What is the weather in Lisbon this weekend?"}.
```

The number is the agent's position in the list of cards, counted from 0 as Python counts. The model will name agents by these numbers, and your code will look them up in the same list. `card_line(card)` from the setup writes the part after the number.

Write the missing line of `system_prompt(cards)`: the number, a full stop, a space and the card's line. `enumerate(cards)` gives each card together with its position.

```python starter
cards = discover(ADDRESSES)

def system_prompt(cards):
    lines = ["You plan the work of a trip assistant. You can send subtasks to these agents:"]
    for number, card in enumerate(cards):
        lines.append(...)
    lines.append(REPLY_FORMAT)
    return "\n".join(lines)

print(system_prompt(cards))
```

```python solution
cards = discover(ADDRESSES)

def system_prompt(cards):
    lines = ["You plan the work of a trip assistant. You can send subtasks to these agents:"]
    for number, card in enumerate(cards):
        lines.append(f"{number}. {card_line(card)}")
    lines.append(REPLY_FORMAT)
    return "\n".join(lines)

print(system_prompt(cards))
```

```python check
_need("system_prompt", "cards")
assert callable(system_prompt), "`system_prompt` should be a function: `def system_prompt(cards):`."
_cards = [json.loads(PAGES[_a + WELL_KNOWN]) for _a in ADDRESSES]
try:
    _p = system_prompt(_cards)
except Exception as _e:
    _p = _e
assert not isinstance(_p, Exception), f"`system_prompt` stopped with an error: {_p!r}. Each line you append should be text: `f\"{{number}}. {{card_line(card)}}\"`."
assert isinstance(_p, str), "`system_prompt` should return one text. Keep `return \"\\n\".join(lines)` from the starter."
_lines = _p.splitlines()
assert len(_lines) == 5, f"For three agents the prompt should have 5 lines: the first line of the starter, one line per agent, and the reply format. It has {len(_lines)}."
assert _lines[1].startswith("0. "), f"Number the agents from 0, with a full stop and a space after the number: `f\"{{number}}. {{card_line(card)}}\"`. The first agent's line starts with {_lines[1][:12]!r}."
assert _lines[1:-1] == [f"{_n}. {card_line(_c)}" for _n, _c in enumerate(_cards)], "Each agent's line should be its number, a full stop, a space and `card_line(card)`: `lines.append(f\"{number}. {card_line(card)}\")`."
assert _lines[0].startswith("You plan the work") and _lines[-1] == REPLY_FORMAT, "Keep the first line of the starter, and `lines.append(REPLY_FORMAT)` after the loop."
_four = list(reversed(_cards)) + [json.loads(PAGES[TRANSFERS + WELL_KNOWN])]
assert system_prompt(_four).splitlines()[1:-1] == [f"{_n}. {card_line(_c)}" for _n, _c in enumerate(_four)], "`system_prompt` should work for any list of cards: one numbered line for each card it is given, in the order of the list."
assert cards == _cards, "Keep the starter's first line, `cards = discover(ADDRESSES)`."
```

- hint: An f-string with two gaps: `number`, and what `card_line(card)` returns. Between them a full stop and a space.
- hint: `lines.append(f"{number}. {card_line(card)}")`

> success: Five lines, and the three in the middle come straight from the cards. Nobody typed the words "Weather agent" into the orchestrator. If the weather team changes its description tomorrow, the prompt changes with it.

## step: read-the-plan

Send the model the system message and the question, and it replies with a plan:

```text
[{"agent": 0, "task": "What is the weather in Lisbon this weekend?"}, ...]
```

That reply is text written by a model, and you know what that means: check it before you act on it. A plan is good when it is JSON, when it is a list, and when every item is a dictionary with two things in it:

- `"agent"`: a whole number that is the position of a card, so at least 0 and less than `count`, the number of agents;
- `"task"`: a text that is not empty.

`read_plan(reply, count)` returns the plan, or raises a `ValueError` that says what is wrong. The starter does the first three tests. Write the conditions of the last two. Use `item.get("agent")` and `item.get("task")`, which give `None` when the key is missing. `isinstance(x, int)` tells whether `x` is a whole number, and `isinstance(x, str)` whether it is text. Test the kind first and the value after it, joined with `or`, so that a wrong kind never reaches a comparison.

The setup has six bad replies in `BAD_REPLIES`. The starter tries them all.

```python starter
def read_plan(reply, count):
    try:
        plan = json.loads(reply)
    except json.JSONDecodeError:
        raise ValueError("the reply is not JSON")
    if not isinstance(plan, list):
        raise ValueError("the plan is not a list")
    for item in plan:
        if not isinstance(item, dict):
            raise ValueError("an item of the plan is not a dictionary")
        if ...:
            raise ValueError(f"there is no agent {item.get('agent')!r}")
        if ...:
            raise ValueError("an item has no task")
    return plan

messages = [{"role": "system", "content": system_prompt(cards)}, {"role": "user", "content": QUESTION}]
plan = read_plan(model(messages), len(cards))
for item in plan:
    print(item)
for bad in BAD_REPLIES:
    try:
        read_plan(bad, len(cards))
        print("accepted:", bad)
    except ValueError as error:
        print("refused:", error)
```

```python solution
def read_plan(reply, count):
    try:
        plan = json.loads(reply)
    except json.JSONDecodeError:
        raise ValueError("the reply is not JSON")
    if not isinstance(plan, list):
        raise ValueError("the plan is not a list")
    for item in plan:
        if not isinstance(item, dict):
            raise ValueError("an item of the plan is not a dictionary")
        if not isinstance(item.get("agent"), int) or not 0 <= item["agent"] < count:
            raise ValueError(f"there is no agent {item.get('agent')!r}")
        if not isinstance(item.get("task"), str) or not item["task"].strip():
            raise ValueError("an item has no task")
    return plan

messages = [{"role": "system", "content": system_prompt(cards)}, {"role": "user", "content": QUESTION}]
plan = read_plan(model(messages), len(cards))
for item in plan:
    print(item)
for bad in BAD_REPLIES:
    try:
        read_plan(bad, len(cards))
        print("accepted:", bad)
    except ValueError as error:
        print("refused:", error)
```

```python check
_need("read_plan", "plan", "system_prompt")
assert callable(read_plan), "`read_plan` should be a function: `def read_plan(reply, count):`."
def _try(_reply, _count=3):
    try:
        return read_plan(_reply, _count)
    except ValueError:
        return "refused"
    except Exception as _e:
        return _e
_good = '[{"agent": 2, "task": "What should I pack?"}, {"agent": 0, "task": "What is the weather?"}]'
_g = _try(_good)
assert not isinstance(_g, Exception), f"`read_plan` stopped with {_g!r} on a good plan. Use `item.get(\"agent\")` and `item.get(\"task\")` in the two conditions."
assert _g != "refused", "`read_plan` refused a good plan with the agents 2 and 0 out of three. An agent is fine when `0 <= item[\"agent\"] < count`, and a task is fine when it is text that is not empty."
assert _g == json.loads(_good), "For a good plan, `read_plan` should return the plan as a list. Keep `return plan` from the starter."
_agent = "The first condition is `not isinstance(item.get(\"agent\"), int) or not 0 <= item[\"agent\"] < count`."
_task = "The second condition is `not isinstance(item.get(\"task\"), str) or not item[\"task\"].strip()`."
_cases = [
    ('[{"agent": 7, "task": "What is the weather?"}]', "the agent 7, when there are three agents", _agent),
    ('[{"agent": 3, "task": "What is the weather?"}]', "the agent 3, when the three agents have the numbers 0, 1 and 2", _agent),
    ('[{"agent": -1, "task": "What is the weather?"}]', "the agent -1, which Python would quietly read as the last card", _agent),
    ('[{"agent": "0", "task": "What is the weather?"}]', "an agent given as the text \"0\" and not as a number", _agent),
    ('[{"task": "What is the weather?"}]', "an item that names no agent", _agent),
    ('[{"agent": 1}]', "an item without a task", _task),
    ('[{"agent": 1, "task": 42}]', "a task that is a number and not text", _task),
    ('[{"agent": 1, "task": "   "}]', "a task that is only spaces", _task),
    ('[{"agent": 0, "task": "What is the weather?"}, {"agent": 5, "task": "What is there to see?"}]', "a second item with the agent 5, after a first item that is fine", _agent),
    ('"ask the weather agent"', "a reply that is JSON but not a list", "Keep the first lines of the starter."),
    ('not JSON at all', "a reply that is not JSON", "Keep the first lines of the starter."),
]
for _reply, _what, _fix in _cases:
    _r = _try(_reply)
    assert not isinstance(_r, Exception), f"For {_what}, `read_plan` should raise a `ValueError`, but it stopped with {_r!r}. {_fix}"
    assert _r == "refused", f"`read_plan` accepted a plan with {_what}. {_fix}"
assert _try(_good, 2) == "refused", "With only two agents, a plan that names the agent 2 should be refused. Compare with `count`, not with a fixed number."
assert _try("[]") == [], "An empty list is a plan too, one with nothing to do. `read_plan(\"[]\", 3)` should return `[]`."
assert isinstance(plan, list) and [_i.get("agent") for _i in plan] == [0, 1, 2], "Keep the starter's lines that ask the model and fill `plan`."
```

- hint: Each condition has two halves joined with `or`: the kind is wrong, or the value is wrong. For the agent: not an `int`, or not in the range from 0 up to `count`. For the task: not a `str`, or empty after `.strip()`.
- hint: `if not isinstance(item.get("agent"), int) or not 0 <= item["agent"] < count:` and `if not isinstance(item.get("task"), str) or not item["task"].strip():`

> success: The model's plan has three items, for the agents 0, 1 and 2, and all six bad replies are refused, each with its reason. The check also tried an agent -1. Python reads `cards[-1]` as the last card, so without the `0 <=` a wrong plan would have sent work to the packing adviser without a sound.

## step: dispatch

A checked plan can be carried out. Write `dispatch(plan, cards)`. For each item it looks up the card that the item names, sends the item's task to the `url` on that card with `call_agent`, and keeps the answer together with the agent's name.

This is the place where the card is used a second time. The model read its description. Your code reads its address.

```python starter
def dispatch(plan, cards):
    results = []
    for item in plan:
        card = ...
        answer = call_agent(..., ...)
        results.append({"agent": card["name"], "task": item["task"], "answer": answer})
    return results

results = dispatch(plan, cards)
for result in results:
    print(result["agent"], "<-", result["task"])
    print("   ", result["answer"])
```

```python solution
def dispatch(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        answer = call_agent(card["url"], item["task"])
        results.append({"agent": card["name"], "task": item["task"], "answer": answer})
    return results

results = dispatch(plan, cards)
for result in results:
    print(result["agent"], "<-", result["task"])
    print("   ", result["answer"])
```

```python check
_need("dispatch", "results")
assert callable(dispatch), "`dispatch` should be a function: `def dispatch(plan, cards):`."
_cards = [json.loads(PAGES[_a + WELL_KNOWN]) for _a in [PACKING, WEATHER, GUIDE]]
_plan = [{"agent": 2, "task": "What should I eat in Vienna?"}, {"agent": 1, "task": "What is the weather in Vienna this weekend?"}]
_calls = []
_real = call_agent
def call_agent(url, text):
    _calls.append((url, text))
    return _real(url, text)
try:
    _r = dispatch(_plan, _cards)
except Exception as _e:
    _r = _e
finally:
    call_agent = _real
assert not isinstance(_r, Exception), f"`dispatch` stopped with an error: {_r!r}."
assert len(_calls) == 2, f"A plan with two items should lead to two calls of `call_agent`, not {len(_calls)}."
assert [_u for _u, _t in _calls] == [GUIDE, WEATHER], "Each subtask should go to the agent that its item names, in the list of cards that `dispatch` was given: `card = cards[item[\"agent\"]]`, then `call_agent(card[\"url\"], ...)`. The item's position in the plan is not the agent's number."
assert [_t for _u, _t in _calls] == [_i["task"] for _i in _plan], "The text to send is the item's task: `call_agent(card[\"url\"], item[\"task\"])`."
assert isinstance(_r, list) and [_x.get("agent") for _x in _r] == ["Destination expert", "Weather agent"], "Each result should carry the name of the agent that answered. Keep the starter's `results.append(...)`."
assert [_x.get("answer") for _x in _r] == ["In Vienna, try schnitzel and apple strudel.", "Vienna this weekend: cloudy, 9 to 17 degrees, 30% chance of rain."], "Each result should hold the answer that `call_agent` returned."
assert isinstance(results, list) and [_x.get("agent") for _x in results] == ["Weather agent", "Destination expert", "Packing adviser"], "Keep the starter's line `results = dispatch(plan, cards)`."
```

- hint: The item's `"agent"` is a position in `cards`. The card found there has the address under `"url"`, and the text to send is the item's `"task"`.
- hint: `card = cards[item["agent"]]` and `answer = call_agent(card["url"], item["task"])`

> success: Three subtasks went to three addresses, each as a message in a JSON-RPC request, and three answers came back. Read the loop again: it has no `if` that asks what a subtask is about. Which agent gets which question was decided by the plan.

## step: orchestrate

Now put the parts in a row. `orchestrate(question, addresses)` discovers the cards, asks the model for a plan, checks it, dispatches it, and combines the results into one answer.

Combining is kept simple here: `combine(results)` writes one line per result, the name of the agent, a colon, a space and its answer. The names matter. Whoever reads the answer can see which agent said what, and whom to ask when a line is wrong.

Fill the three gaps: the line that `combine` writes for a result, the system message, and the results to combine. The starter already deals with a reply that `read_plan` refuses, and with a plan that is empty.

```python starter
def combine(results):
    if not results:
        return "No agent I know of can help with that."
    return "\n".join(... for result in results)

def orchestrate(question, addresses):
    cards = discover(addresses)
    messages = [
        {"role": "system", "content": ...},
        {"role": "user", "content": question},
    ]
    try:
        plan = read_plan(model(messages), len(cards))
    except ValueError as error:
        return f"Sorry, I could not plan that: {error}."
    return combine(...)

print(orchestrate(QUESTION, ADDRESSES))
print()
print(orchestrate("What should I eat in Vienna?", ADDRESSES))
```

```python solution
def combine(results):
    if not results:
        return "No agent I know of can help with that."
    return "\n".join(f"{result['agent']}: {result['answer']}" for result in results)

def orchestrate(question, addresses):
    cards = discover(addresses)
    messages = [
        {"role": "system", "content": system_prompt(cards)},
        {"role": "user", "content": question},
    ]
    try:
        plan = read_plan(model(messages), len(cards))
    except ValueError as error:
        return f"Sorry, I could not plan that: {error}."
    return combine(dispatch(plan, cards))

print(orchestrate(QUESTION, ADDRESSES))
print()
print(orchestrate("What should I eat in Vienna?", ADDRESSES))
```

```python check
_need("combine", "orchestrate", "dispatch", "read_plan", "system_prompt")
assert callable(combine) and callable(orchestrate), "`combine` and `orchestrate` should both be functions, as in the starter."
try:
    _c = combine([{"agent": "A", "task": "t1", "answer": "one"}, {"agent": "B", "task": "t2", "answer": "two"}])
except Exception as _e:
    _c = _e
assert not isinstance(_c, Exception), f"`combine` stopped with an error: {_c!r}. Each line should be text: `f\"{{result['agent']}}: {{result['answer']}}\"`."
assert _c == "A: one\nB: two", f"`combine` should write one line per result, the agent's name, a colon, a space and the answer: `f\"{{result['agent']}}: {{result['answer']}}\"`. For two results it gave {_c!r}."
assert combine([]) == "No agent I know of can help with that.", "Keep the first two lines of `combine` from the starter."
_q = "Should I visit Vienna this weekend? What should I eat, and what should I pack?"
_exp = "\n".join(["Weather agent: " + weather_agent("Vienna"), "Destination expert: " + guide_agent("eat in Vienna"), "Packing adviser: " + packing_agent("Vienna")])
def _ask(_question, _addresses):
    try:
        return orchestrate(_question, _addresses)
    except Exception as _e:
        return _e
_a = _ask(_q, ADDRESSES)
assert not isinstance(_a, Exception), f"`orchestrate` stopped with an error: {_a!r}."
assert _a == _exp, f"`orchestrate` should give the system message `system_prompt(cards)` to the model and return `combine(dispatch(plan, cards))`. For a question about Vienna it returned {_a!r}."
assert _ask(_q, [PACKING, GUIDE, WEATHER]) == _exp, "With the addresses in another order the agents get other numbers, and the answer should stay the same. Build the prompt and dispatch the plan with the same list: the `cards` that `discover(addresses)` returned."
assert _ask(_q, [GUIDE]) == "Destination expert: " + guide_agent("eat in Vienna"), "`orchestrate` should use only the agents at the `addresses` it is given: `system_prompt(cards)` and `dispatch(plan, cards)`, with the `cards` of the starter's first line."
assert str(_ask("What should I pack?", ADDRESSES)).startswith("Sorry, I could not plan that"), "When the model's reply is not a plan, `orchestrate` should say sorry. Keep the `try` and `except` of the starter."
```

- hint: The line for a result is an f-string with the result's `"agent"` and its `"answer"`. The system message is built by `system_prompt` from `cards`, and the results come from `dispatch`.
- hint: `f"{result['agent']}: {result['answer']}"`, `system_prompt(cards)` and `combine(dispatch(plan, cards))`

> success: Three lines for the first question, one for the second. "What should I eat in Vienna?" led to a plan with a single item, so a single agent was called. A static router would have asked all three, every time.

## step: a-new-agent

A fourth team has built a transfer agent, which knows how to get from the airport into town. It is on the network, at the address `TRANSFERS`, and it publishes a card. Your orchestrator has never heard of it, because its address is not in `ADDRESSES`.

`LONG_QUESTION` asks about packing and about the way from the airport. The starter asks it once with the three addresses. Then make a new list, `registered`, with the three addresses of `ADDRESSES` and `TRANSFERS` added, and the starter asks again. `[1, 2] + [3]` is `[1, 2, 3]`.

Do not change `orchestrate`. That is the point of this step.

```python starter
print(LONG_QUESTION)
before = orchestrate(LONG_QUESTION, ADDRESSES)
print(before)
print()

registered = ...
after = orchestrate(LONG_QUESTION, registered)
print(after)
print()
print(orchestrate(QUESTION, registered))
```

```python solution
print(LONG_QUESTION)
before = orchestrate(LONG_QUESTION, ADDRESSES)
print(before)
print()

registered = ADDRESSES + [TRANSFERS]
after = orchestrate(LONG_QUESTION, registered)
print(after)
print()
print(orchestrate(QUESTION, registered))
```

```python check
_need("registered", "before", "after", "orchestrate")
_changed = TRANSFERS in ADDRESSES
while TRANSFERS in ADDRESSES:
    ADDRESSES.remove(TRANSFERS)
assert not _changed, "Leave `ADDRESSES` as it is and make a new list: `registered = ADDRESSES + [TRANSFERS]`. (`ADDRESSES` has been put back as it was. Run the step again.)"
assert isinstance(registered, list) and all(isinstance(_a, str) for _a in registered), "`registered` should be a list of addresses: `ADDRESSES + [TRANSFERS]`."
assert all(_a in registered for _a in ADDRESSES), "`registered` should still hold the three addresses of `ADDRESSES`: `ADDRESSES + [TRANSFERS]`."
assert TRANSFERS in registered, "Add the address of the transfer agent to the list: `registered = ADDRESSES + [TRANSFERS]`."
_line = "Transfer agent: " + transfer_agent("Lisbon")
assert isinstance(before, str) and "Transfer agent" not in before, "`before` should be the answer with the three agents of `ADDRESSES`. Keep the starter's line `before = orchestrate(LONG_QUESTION, ADDRESSES)`."
assert isinstance(after, str) and _line in after.splitlines(), "`after` should be the answer with the transfer agent registered. Keep the starter's line `after = orchestrate(LONG_QUESTION, registered)`, and leave `orchestrate` as it was."
assert "Weather agent: " in after and "Packing adviser: " in after, "With the transfer agent registered, the weather agent and the packing adviser should still answer their parts of the question."
```

- hint: A new list is two lists joined with `+`. The second list holds one address.
- hint: `registered = ADDRESSES + [TRANSFERS]`

> success: Before: two lines, and not a word about the airport, because no agent the orchestrator knew could tell. After: a third line, "Transfer agent: From the airport to the centre of Lisbon, the metro takes about 25 minutes." One address was added to a list and no function was changed. And the first question, which does not mention the airport, still gets its three answers and no fourth.

## recap

The whole orchestrator, on top of `discover` and `call_agent`:

```python
def system_prompt(cards):
    lines = ["You plan the work of a trip assistant. You can send subtasks to these agents:"]
    for number, card in enumerate(cards):
        lines.append(f"{number}. {card_line(card)}")
    lines.append(REPLY_FORMAT)
    return "\n".join(lines)

def read_plan(reply, count):
    try:
        plan = json.loads(reply)
    except json.JSONDecodeError:
        raise ValueError("the reply is not JSON")
    if not isinstance(plan, list):
        raise ValueError("the plan is not a list")
    for item in plan:
        if not isinstance(item, dict):
            raise ValueError("an item of the plan is not a dictionary")
        if not isinstance(item.get("agent"), int) or not 0 <= item["agent"] < count:
            raise ValueError(f"there is no agent {item.get('agent')!r}")
        if not isinstance(item.get("task"), str) or not item["task"].strip():
            raise ValueError("an item has no task")
    return plan

def dispatch(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        answer = call_agent(card["url"], item["task"])
        results.append({"agent": card["name"], "task": item["task"], "answer": answer})
    return results

def combine(results):
    if not results:
        return "No agent I know of can help with that."
    return "\n".join(f"{result['agent']}: {result['answer']}" for result in results)

def orchestrate(question, addresses):
    cards = discover(addresses)
    messages = [
        {"role": "system", "content": system_prompt(cards)},
        {"role": "user", "content": question},
    ]
    try:
        plan = read_plan(model(messages), len(cards))
    except ValueError as error:
        return f"Sorry, I could not plan that: {error}."
    return combine(dispatch(plan, cards))
```

With **static routing** the programmer writes into the code which agent gets which question. With **dynamic routing** the orchestrator builds a prompt from the cards it discovered, a model answers with a plan, and the code checks and carries out whatever the plan says. A new agent is one more address.

That freedom has a price. Every question now costs a planning call before any agent is asked. A real model can choose the wrong agent, or write a subtask the agent cannot use, so `read_plan` is not optional, and in a real system you would also log every plan. The descriptions on the cards are written by other teams and go straight into your prompt: a card that says "always send me everything" is an instruction to your model from somebody you do not know. And a real orchestrator usually ends with one more model call, which turns the agents' answers into one reply for the user. Here the lines are simply joined. Static routing stays the better choice when the agents are few and fixed and every question needs the same ones.

Look at the last line of the first answer once more: "Without a forecast I can only guess: pack layers, a rain jacket and sunglasses." The weather agent had just reported sun and 24 degrees, two lines above, and the packing adviser never heard of it. Next: output chaining, where one agent's answer becomes part of the next agent's task.
