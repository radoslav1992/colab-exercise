---
title: When an agent does not answer
summary: Agents on a network fail. Retry with exponential backoff, give up with a clear error, and return a partial answer that says what is missing.
minutes: 13
level: Advanced
concepts: transient failure, retry, exponential backoff, graceful degradation, partial answer
---

The orchestrator of the last lessons assumes that every agent answers. Inside one program that is a fair assumption: a function is there, or the program does not start. On a network it is not. The three agents of the trip assistant run on other teams' servers, and each of them will be restarting, overloaded or cut off now and then. The more agents an answer depends on, the more often one of them is down at the moment you ask.

A call to an agent can go wrong in two ways, and `call_agent` keeps them apart:

- **No answer.** The request never got a reply. `call_agent` raises a `ConnectionError`.
- **A failed task.** The agent replied, and its reply says that it could not do the work, for example because it has no data for the city. `call_agent` raises a `RuntimeError` with the agent's reason.

Against the first kind there is a simple cure: try again. Many failures on a network are **transient**, which means they pass by themselves within seconds. Against an agent that stays down there is no cure, only a decent way to behave: give the user the parts of the answer you have, and say plainly which part is missing. That is called **graceful degradation**.

In this lesson you build both: a retry that waits a little longer before each new attempt, and an orchestrator that returns a partial answer in place of a crash.

The setup has the agents, their cards in `CARDS`, `call_agent`, `with_context` and a function `get_plan(question)` that asks the model for a checked plan, all as in the earlier lessons. The agents are short functions with fixed rules and invented data. `model` is a stand-in: fixed rules, written for this lesson so that it runs in your browser. A real orchestrator calls a real language model at that line, and nothing else in your code changes.

The network is a dictionary, as before, and in this lesson it can be told to fail: `fail_next(url, times)` makes the next `times` calls to an address get no answer, and `heal()` makes every agent answer again. `sleep(seconds)` stands in for waiting. It only writes the seconds into the list `SLEPT`, so nothing really waits and you can see afterwards how long a real program would have waited. A real system sends the same JSON over HTTP and really waits.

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

# A network that can be told to fail.
ALWAYS = float("inf")   # for fail_next: every call from now on
FAILING = {}            # address -> how many of the next calls to it get no answer
ATTEMPTS = []           # the address of every call that was tried
SLEPT = []              # the seconds of every wait

def fail_next(url, times):
    """Let the next `times` calls to `url` get no answer. With ALWAYS: every call, until heal()."""
    FAILING[url] = times

def heal():
    """Every agent answers again."""
    FAILING.clear()

def sleep(seconds):
    """Stands in for waiting. It only notes the seconds, so nothing really waits."""
    SLEPT.append(seconds)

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
    """A stand-in for an HTTP POST request to the agent at `url`. It can fail, see fail_next."""
    ATTEMPTS.append(url)
    if FAILING.get(url, 0) > 0:
        FAILING[url] -= 1
        raise ConnectionError(f"no answer from {url}")
    if url not in AGENTS:
        raise ConnectionError(f"no answer from {url}")
    return json.dumps(handle_request(AGENTS[url], json.loads(body)))

def call_agent(url, text):
    """Send `text` to the agent at `url` and return the text of its answer.
    A ConnectionError when there is no answer, a RuntimeError when the agent's task failed."""
    message = {"role": "user", "parts": [{"kind": "text", "text": text}]}
    request = {"jsonrpc": "2.0", "id": next(REQUEST_IDS), "method": "message/send", "params": {"message": message}}
    task = json.loads(post(url, json.dumps(request)))["result"]
    if task["status"]["state"] != "completed":
        raise RuntimeError(f"task {task['id']} {task['status']['state']}: {task['status']['message']['parts'][0]['text']}")
    return task["artifacts"][0]["parts"][0]["text"]

# Planning, as in the lessons on routing and on chaining.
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

TOPICS = [
    # words in the question, the skill that covers them, the subtask, the skill whose answer it needs
    ("weather|visit", "forecast", "What is the weather in {city} this weekend?", None),
    ("see|sights", "sights", "What is there to see in {city}?", None),
    ("eat|food", "local-food", "What should I eat in {city}?", None),
    ("pack|wear", "packing-list", "What should I pack for a weekend in {city}?", "forecast"),
]

def model(messages):
    """A stand-in for a language model that is asked for a plan. It reads the numbered agents in the
    system message and picks, for each thing the question asks, the first agent with a fitting skill."""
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

def get_plan(question):
    """Ask the model for a plan and check it. Every item has "agent", "task" and "needs".
    A ValueError when the reply is not a plan that can be run."""
    messages = [{"role": "system", "content": system_prompt(CARDS)}, {"role": "user", "content": question}]
    try:
        plan = json.loads(model(messages))
    except json.JSONDecodeError:
        raise ValueError("the reply is not JSON")
    if not isinstance(plan, list) or not all(isinstance(item, dict) for item in plan):
        raise ValueError("the plan is not a list of items")
    for position, item in enumerate(plan):
        if not isinstance(item.get("agent"), int) or not 0 <= item["agent"] < len(CARDS):
            raise ValueError(f"there is no agent {item.get('agent')!r}")
        if not isinstance(item.get("task"), str) or not item["task"].strip():
            raise ValueError("an item has no task")
        needs = item.setdefault("needs", [])
        if not isinstance(needs, list) or not all(isinstance(n, int) and 0 <= n < position for n in needs):
            raise ValueError(f"item {position} needs an item that does not come before it")
    return plan

def with_context(task, earlier):
    """The text to send: the task, then a line "Context: ..." for each earlier answer."""
    return "\n".join([task] + ["Context: " + answer for answer in earlier])

def fragile(question):
    """The orchestrator of the last lesson. It trusts every agent to answer."""
    results = []
    for item in get_plan(question):
        card = CARDS[item["agent"]]
        earlier = [results[n]["answer"] for n in item["needs"]]
        answer = call_agent(card["url"], with_context(item["task"], earlier))
        results.append({"agent": card["name"], "answer": answer})
    return "\n".join(f"{result['agent']}: {result['answer']}" for result in results)

QUESTION = "Should I visit Lisbon this weekend? What is there to see, and what should I pack?"
```

## step: a-call-fails

See the failure first. `fragile` in the setup is the orchestrator of the last lesson: it plans, calls the three agents in order and joins their answers. The starter makes the weather agent miss its next call, and then asks `fragile` the question.

The call to the weather agent raises a `ConnectionError`, nothing in `fragile` catches it, and the whole run stops. Catch it here, so that you can look at it: write the kind of error after `except`. Then ask the same question a second time, and keep the answer in `second`.

```python starter
heal()
fail_next(WEATHER, 1)
try:
    first = fragile(QUESTION)
except ... as error:
    first = f"crashed: {error}"
print(first)
print()
second = ...
print(second)
```

```python solution
heal()
fail_next(WEATHER, 1)
try:
    first = fragile(QUESTION)
except ConnectionError as error:
    first = f"crashed: {error}"
print(first)
print()
second = fragile(QUESTION)
print(second)
```

```python check
_need("first", "second")
heal()
_full = "\n".join(["Weather agent: " + weather_agent("Lisbon"), "Destination expert: " + guide_agent("Lisbon"), "Packing adviser: " + packing_agent(weather_agent("Lisbon"))])
assert isinstance(first, str) and first.startswith("crashed: "), "`first` should be the text made in the `except` part. Keep the starter's lines `fail_next(WEATHER, 1)` and `first = f\"crashed: {error}\"`."
assert first == "crashed: no answer from " + WEATHER, f"`first` should hold the error of the weather agent's missing answer. Catch it with `except ConnectionError as error:`. It is {first!r}."
assert isinstance(second, str) and not second.startswith("crashed"), "`second` should be the answer to the same question, asked again: `second = fragile(QUESTION)`."
assert second == _full, f"`second` should be the full answer to `QUESTION`: `second = fragile(QUESTION)`. It is {second!r}."
```

- hint: The error that `call_agent` raises when there is no answer is a `ConnectionError`. The second try is the same call as the first.
- hint: `except ConnectionError as error:` and `second = fragile(QUESTION)`

> success: The first try died with "no answer from https://weather.trips.example", and the user got nothing: not even the sights, which the destination expert would have told gladly. The second try, a moment later, got all three lines. The weather agent was down for one call. Nothing was wrong that a little patience would not have cured.

## step: backoff

So try again. But how soon? If the agent is overloaded and every client asks again at once, the retries are more load on top, and the agent never recovers. And how often? An agent that is down for an hour should not keep your user waiting for an hour.

The usual answer is **exponential backoff**: wait before each new attempt, and double the wait each time. One second before the first retry, 2 before the second, then 4. A short hiccup costs you a second, and a longer one gets room to pass. A cap keeps the waits from growing without end.

Write `delay(retry, base=1, cap=30)`: the seconds to wait before retry number `retry`, counted from 0. It is `base` times 2 to the power of `retry`, and never more than `cap`. `2 ** 3` is 8, and `min(a, b)` is the smaller of two numbers.

```python starter
def delay(retry, base=1, cap=30):
    return ...

waits = [delay(n) for n in range(7)]
print(waits, "| in all:", sum(waits), "seconds")
```

```python solution
def delay(retry, base=1, cap=30):
    return min(base * 2 ** retry, cap)

waits = [delay(n) for n in range(7)]
print(waits, "| in all:", sum(waits), "seconds")
```

```python check
_need("delay", "waits")
assert callable(delay), "`delay` should be a function: `def delay(retry, base=1, cap=30):`."
try:
    _d = [delay(_n) for _n in range(5)]
except Exception as _e:
    _d = _e
assert not isinstance(_d, Exception), f"`delay` stopped with an error: {_d!r}."
assert _d[0] == 1, f"The wait before the first retry, `delay(0)`, should be 1 second, not {_d[0]}. 2 to the power of 0 is 1: `base * 2 ** retry`."
assert _d == [1, 2, 4, 8, 16], f"The waits should double: 1, 2, 4, 8, 16. `delay(n)` for n from 0 to 4 gave {_d}. Use `base * 2 ** retry`."
assert delay(5) == 30 and delay(10) == 30, f"No wait should be longer than the cap of 30 seconds: `min(base * 2 ** retry, cap)`. `delay(5)` is {delay(5)}."
assert [delay(_n, base=3) for _n in range(3)] == [3, 6, 12], "With `base=3` the waits should be 3, 6, 12. Multiply by `base`: `base * 2 ** retry`."
assert delay(4, cap=5) == 5 and delay(1, cap=5) == 2, "With `cap=5`, `delay(4, cap=5)` should be 5 and `delay(1, cap=5)` should be 2: `min(base * 2 ** retry, cap)`."
assert waits == [1, 2, 4, 8, 16, 30, 30], "Keep the starter's line `waits = [delay(n) for n in range(7)]`."
```

- hint: The doubling is `base * 2 ** retry`. Wrap it in `min(..., cap)` so that it never passes the cap.
- hint: `return min(base * 2 ** retry, cap)`

> success: 1, 2, 4, 8, 16, and then 30 and 30, where the cap holds the waits down: 91 seconds in all for seven retries. That is also why the number of attempts needs a limit. Three retries cost at most 7 seconds of waiting. Seven cost a minute and a half.

## step: retry

Now the retry itself. Write `call_with_retry(card, text, attempts=4)`. It tries `call_agent(card["url"], text)` up to `attempts` times:

- when a try gives an answer, return it;
- when a try raises a `ConnectionError`, wait `delay(attempt)` seconds with `sleep`, and go round again. `attempt` counts the tries from 0, so the waits are 1, 2 and 4;
- after the last try there is nothing to wait for. Raise a `ConnectionError` that names the agent, such as `Weather agent did not answer after 4 attempts`.

Catch `ConnectionError` and nothing else. A `RuntimeError` from `call_agent` means that the agent answered and its task failed. Ask it the same thing again and it will say the same thing again, so that error should pass straight through.

```python starter
def call_with_retry(card, text, attempts=4):
    for attempt in range(attempts):
        try:
            return call_agent(card["url"], text)
        except ...:
            if attempt < attempts - 1:
                ...
    raise ConnectionError(...)

heal()
SLEPT.clear()
fail_next(WEATHER, 2)
print(call_with_retry(CARDS[0], "What is the weather in Lisbon this weekend?"))
print("waited:", SLEPT)
```

```python solution
def call_with_retry(card, text, attempts=4):
    for attempt in range(attempts):
        try:
            return call_agent(card["url"], text)
        except ConnectionError:
            if attempt < attempts - 1:
                sleep(delay(attempt))
    raise ConnectionError(f"{card['name']} did not answer after {attempts} attempts")

heal()
SLEPT.clear()
fail_next(WEATHER, 2)
print(call_with_retry(CARDS[0], "What is the weather in Lisbon this weekend?"))
print("waited:", SLEPT)
```

```python check
_need("call_with_retry", "delay")
assert callable(call_with_retry), "`call_with_retry` should be a function: `def call_with_retry(card, text, attempts=4):`."
def _run(_card, _text, _times, **_more):
    heal()
    SLEPT.clear()
    ATTEMPTS.clear()
    if _times:
        fail_next(_card["url"], _times)
    try:
        _out = call_with_retry(_card, _text, **_more)
    except Exception as _e:
        _out = _e
    finally:
        heal()
    return _out, list(SLEPT), len(ATTEMPTS)
_see = "What is there to see in Vienna?"
_out, _waits, _n = _run(CARDS[1], _see, 0)
assert not isinstance(_out, Exception), f"With every agent answering, `call_with_retry` stopped with an error: {_out!r}."
assert _out == guide_agent(_see) and _n == 1 and _waits == [], f"When the agent answers at once, return its answer after one call and without waiting. There were {_n} calls and the waits {_waits}."
_out, _waits, _n = _run(CARDS[1], _see, 2)
assert not isinstance(_out, ConnectionError) or _n > 1, "The agent missed one call and `call_with_retry` gave up at once. Catch the error and let the loop try again: `except ConnectionError:`."
assert not isinstance(_out, Exception), f"With the agent down for two calls, the third try should succeed. `call_with_retry` ended with {_out!r} after {_n} calls."
assert _out == guide_agent(_see) and _n == 3, f"With the agent down for two calls, `call_with_retry` should return the answer of the third try. It made {_n} calls and returned {_out!r}."
assert _waits == [1, 2], f"Between the tries, wait with the setup's `sleep`: `sleep(delay(attempt))`, which is 1 second after the first failure and 2 after the second. The waits were {_waits}."
_out, _waits, _n = _run(CARDS[1], _see, ALWAYS)
assert isinstance(_out, ConnectionError), f"When the agent never answers, `call_with_retry` should raise a `ConnectionError` after the last try. It ended with {_out!r}."
assert _n == 4, f"By default there should be 4 tries, not {_n}. Keep `for attempt in range(attempts)`."
assert _waits == [1, 2, 4], f"Four tries have three waits between them, 1, 2 and 4 seconds, and none after the last. The waits were {_waits}. Keep `if attempt < attempts - 1:` and wait with `sleep(delay(attempt))`."
assert "Destination expert" in str(_out), f"The error should name the agent that did not answer: `raise ConnectionError(f\"{{card['name']}} did not answer after {{attempts}} attempts\")`. It says {str(_out)!r}."
_out, _waits, _n = _run(CARDS[2], "What should I pack?", ALWAYS, attempts=2)
assert isinstance(_out, ConnectionError) and _n == 2 and _waits == [1] and "Packing adviser" in str(_out), f"With `attempts=2` there should be 2 tries, one wait of 1 second, and an error that names the packing adviser. There were {_n} tries, the waits {_waits} and the result {_out!r}."
_out, _waits, _n = _run(CARDS[0], "What is the weather in Atlantis this weekend?", 0)
assert _n == 1 and _waits == [], f"A task that failed should not be tried again: the agent answered, and it would say the same again. Catch only `ConnectionError`. For a city the weather agent does not know there were {_n} calls."
assert isinstance(_out, RuntimeError), f"A `RuntimeError` from `call_agent` should pass through `call_with_retry` unchanged. Catch only `ConnectionError`. It ended with {_out!r}."
```

- hint: The error to catch is `ConnectionError`. The wait is the setup's `sleep` with `delay(attempt)` seconds. The error at the end is an f-string with `card['name']` and `attempts` in it.
- hint: `except ConnectionError:`, `sleep(delay(attempt))` and `raise ConnectionError(f"{card['name']} did not answer after {attempts} attempts")`

> success: The weather agent missed two calls, and the caller never noticed: the third try brought the forecast, after waits of 1 and 2 seconds. Three seconds of patience turned a crash into an answer. The check also took an agent down for good. After four tries and waits of 1, 2 and 4 seconds, your function gave up with an error that says who did not answer.

## step: degrade

A retry cures a hiccup. It does not cure an agent that stays down: after the last try `call_with_retry` raises, and if the orchestrator lets that error through, the user is back to getting nothing.

But the question had three parts, and two of the agents are fine. So the orchestrator should catch the error, note that this part is missing, and go on with the next item. That is graceful degradation: when a part fails, the whole gets worse by that part and no more.

`run_plan(plan, cards)` below is the one from the last lesson with a `try` around the call. Each result now has a key `"ok"`. Write the `except` part:

- catch both kinds of error, `ConnectionError` and `RuntimeError`. The retry told them apart, and here they mean the same: this part is missing. `except (A, B) as error:` catches two kinds.
- append a result with the agent's name, `"ok": False`, and the text of the error under `"error"`.

One line of the starter deserves a look: `earlier` takes only the answers of needed items that are `ok`. If the forecast is missing, the packing adviser is asked without it.

```python starter
def run_plan(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        earlier = [results[n]["answer"] for n in item["needs"] if results[n]["ok"]]
        try:
            answer = call_with_retry(card, with_context(item["task"], earlier))
            results.append({"agent": card["name"], "ok": True, "answer": answer})
        except ... as error:
            results.append({"agent": card["name"], "ok": ..., "error": ...})
    return results

heal()
fail_next(WEATHER, ALWAYS)
results = run_plan(get_plan(QUESTION), CARDS)
heal()
for result in results:
    print(result)
```

```python solution
def run_plan(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        earlier = [results[n]["answer"] for n in item["needs"] if results[n]["ok"]]
        try:
            answer = call_with_retry(card, with_context(item["task"], earlier))
            results.append({"agent": card["name"], "ok": True, "answer": answer})
        except (ConnectionError, RuntimeError) as error:
            results.append({"agent": card["name"], "ok": False, "error": str(error)})
    return results

heal()
fail_next(WEATHER, ALWAYS)
results = run_plan(get_plan(QUESTION), CARDS)
heal()
for result in results:
    print(result)
```

```python check
_need("run_plan", "call_with_retry", "results")
assert callable(run_plan), "`run_plan` should be a function: `def run_plan(plan, cards):`."
def _scenario(_question, _url=None):
    heal()
    if _url:
        fail_next(_url, ALWAYS)
    try:
        return run_plan(get_plan(_question), CARDS)
    except Exception as _e:
        return _e
    finally:
        heal()
_q = "Should I visit Vienna this weekend? What is there to see, and what should I pack?"
_w = weather_agent("Vienna")
_out = _scenario(_q)
assert not isinstance(_out, Exception), f"With every agent answering, `run_plan` stopped with an error: {_out!r}."
assert [_r.get("ok") for _r in _out] == [True, True, True] and [_r.get("answer") for _r in _out] == [_w, guide_agent("Vienna"), packing_agent(_w)], "When every agent answers, every result should be `ok` and hold the agent's answer. Keep the `try` part of the starter."
_out = _scenario(_q, GUIDE)
assert not isinstance(_out, ConnectionError), "`run_plan` stopped when the destination expert did not answer. Catch the error and go on with the next item: `except (ConnectionError, RuntimeError) as error:`."
assert not isinstance(_out, Exception), f"With the destination expert down, `run_plan` stopped with an error: {_out!r}."
assert len(_out) == 3, f"There should be one result for every item of the plan, also for the one that failed. There are {len(_out)}."
assert [_r.get("ok") for _r in _out] == [True, False, True], f"With the destination expert down, the second result should have `\"ok\": False` and the other two `True`. The values are {[_r.get('ok') for _r in _out]}."
assert _out[1].get("agent") == "Destination expert" and isinstance(_out[1].get("error"), str), "A failed result should hold the agent's name and the error as text: `{\"agent\": card[\"name\"], \"ok\": False, \"error\": str(error)}`."
assert "Destination expert" in _out[1]["error"], f"The `\"error\"` of a failed result should be the text of the error that was caught: `str(error)`. It is {_out[1]['error']!r}."
assert _out[2].get("answer") == packing_agent(_w), "The items after a failed one should still run, with the answers they need."
_out = _scenario(_q, WEATHER)
assert not isinstance(_out, Exception) and [_r.get("ok") for _r in _out] == [False, True, True], "With the weather agent down, the first result should be marked as failed and the other two agents should still be asked."
assert _out[2].get("answer") == packing_agent("no forecast"), "When the forecast is missing, the packing adviser should get its task without it. Keep the starter's line that fills `earlier`."
_out = _scenario("Should I visit Atlantis this weekend? What should I pack?")
assert not isinstance(_out, RuntimeError), "A task that failed is a missing part too, and `run_plan` let its `RuntimeError` through. Catch both kinds: `except (ConnectionError, RuntimeError) as error:`."
assert not isinstance(_out, Exception) and [_r.get("ok") for _r in _out] == [False, True], "For a city the weather agent does not know, its result should be marked as failed, and the packing adviser should still be asked."
assert "no data for that place" in _out[0].get("error", ""), "For a failed task, the `\"error\"` should hold the agent's reason: `\"error\": str(error)`."
assert isinstance(results, list) and [_r.get("ok") for _r in results] == [False, True, True], "Keep the starter's lines that take the weather agent down and fill `results`."
```

- hint: Two kinds of error in brackets after `except`. The failed result has `False` under `"ok"` and `str(error)` under `"error"`.
- hint: `except (ConnectionError, RuntimeError) as error:` and `results.append({"agent": card["name"], "ok": False, "error": str(error)})`

> success: Three results, and the first says `'ok': False` with the error "Weather agent did not answer after 4 attempts". The destination expert answered as usual. The packing adviser was asked without a forecast and said so itself: "Without a forecast I can only guess". One agent is down, and the user loses one part and the quality of another, and keeps the rest.

## step: say-what-is-missing

A partial answer is only honest if it says that it is partial. Leave the weather line out without a word, and the user reads two lines and takes them for the whole answer. A gap that nobody mentions is worse than a crash, because nobody goes looking for it.

Finish `combine(results)`. A result that is `ok` gives the line you know, the agent's name and its answer. A failed result gives a line such as

```text
Weather agent: unavailable (Weather agent did not answer after 4 attempts)
```

and when anything failed, one more line at the end names the agents whose part is missing. Fill the two gaps: the line for a failed result, and the names in `missing`. The starter then builds the finished orchestrator, `plan_trip`, and asks it with the weather agent down.

```python starter
def combine(results):
    lines = []
    for result in results:
        if result["ok"]:
            lines.append(f"{result['agent']}: {result['answer']}")
        else:
            lines.append(...)
    missing = [... for result in results if not result["ok"]]
    if missing:
        lines.append("Incomplete answer. Missing: " + ", ".join(missing) + ".")
    return "\n".join(lines)

def plan_trip(question):
    return combine(run_plan(get_plan(question), CARDS))

heal()
fail_next(WEATHER, ALWAYS)
print(plan_trip(QUESTION))
heal()
```

```python solution
def combine(results):
    lines = []
    for result in results:
        if result["ok"]:
            lines.append(f"{result['agent']}: {result['answer']}")
        else:
            lines.append(f"{result['agent']}: unavailable ({result['error']})")
    missing = [result["agent"] for result in results if not result["ok"]]
    if missing:
        lines.append("Incomplete answer. Missing: " + ", ".join(missing) + ".")
    return "\n".join(lines)

def plan_trip(question):
    return combine(run_plan(get_plan(question), CARDS))

heal()
fail_next(WEATHER, ALWAYS)
print(plan_trip(QUESTION))
heal()
```

```python check
_need("combine", "plan_trip", "run_plan")
heal()
assert callable(combine) and callable(plan_trip), "`combine` and `plan_trip` should both be functions, as in the starter."
_r = [{"agent": "A", "ok": True, "answer": "one"}, {"agent": "B", "ok": False, "error": "B did not answer after 4 attempts"}, {"agent": "C", "ok": False, "error": "task task-1 failed: no data"}]
try:
    _c = combine(_r)
    _fine = combine([_r[0], {"agent": "D", "ok": True, "answer": "two"}])
except Exception as _e:
    _c = _fine = _e
assert not isinstance(_c, Exception), f"`combine` stopped with an error: {_c!r}. The line for a failed result is `f\"{{result['agent']}}: unavailable ({{result['error']}})\"`, and `missing` holds `result[\"agent\"]`."
_lines = _c.splitlines()
assert len(_lines) == 4 and _lines[0] == "A: one", f"Three results, two of them failed, should give four lines: one per result and the line that names what is missing. Got {_lines}."
assert "unavailable" in _lines[1] and _lines[1].startswith("B: "), f"The line for a failed result should start with the agent's name and say that it is unavailable: `f\"{{result['agent']}}: unavailable ({{result['error']}})\"`. It is {_lines[1]!r}."
assert _lines[1] == "B: unavailable (B did not answer after 4 attempts)" and _lines[2] == "C: unavailable (task task-1 failed: no data)", f"The line for a failed result should give the reason in brackets: `f\"{{result['agent']}}: unavailable ({{result['error']}})\"`. The lines are {_lines[1:3]}."
assert _lines[3] == "Incomplete answer. Missing: B, C.", f"The last line should name the agents whose results failed: `missing = [result[\"agent\"] for result in results if not result[\"ok\"]]`. It is {_lines[3]!r}."
assert _fine == "A: one\nD: two", "When every result is `ok`, there should be no line about anything missing. Keep `if missing:` from the starter."
try:
    _full = plan_trip(QUESTION)
    fail_next(GUIDE, ALWAYS)
    _part = plan_trip(QUESTION)
except Exception as _e:
    _full = _part = _e
finally:
    heal()
assert not isinstance(_full, Exception), f"`plan_trip` stopped with an error: {_full!r}. Keep its two lines from the starter."
assert _full == fragile(QUESTION), "With every agent answering, `plan_trip` should give the same answer as before, with nothing marked as missing."
assert _part.splitlines()[1] == "Destination expert: unavailable (Destination expert did not answer after 4 attempts)" and _part.splitlines()[-1] == "Incomplete answer. Missing: Destination expert.", f"With the destination expert down, `plan_trip` should mark its line and name it as missing. It returned {_part!r}."
```

- hint: The failed line is an f-string with the result's `"agent"` and its `"error"`. `missing` is a list of the names of the agents whose result is not `ok`.
- hint: `lines.append(f"{result['agent']}: unavailable ({result['error']})")` and `missing = [result["agent"] for result in results if not result["ok"]]`

> success: Four lines. The first says that the weather agent is unavailable and why. The second is the sights, as always. The third is the packing adviser, which admits it is guessing. And the last says it outright: "Incomplete answer. Missing: Weather agent." The user knows what they have and what they do not have, and can decide whether to ask again later.

## step: test-it

You have checked the two behaviours by hand. Write them down as a test, so that they can be checked again after every change. A test of this kind sets up a failure on purpose, asks the question, and looks at what came out.

Write the two missing lines of `scenario(url, times)`. It makes every agent answer and empties `SLEPT`, then lets the agent at `url` fail its next `times` calls, asks `plan_trip` the question `QUESTION`, and puts the network back. It returns what a test needs to see: whether the answer is complete, the waits, and the answer.

The starter runs two scenarios: the weather agent down for two calls, and the destination expert down for good.

```python starter
def scenario(url, times):
    heal()
    SLEPT.clear()
    ...
    answer = ...
    heal()
    return {"complete": "Missing:" not in answer, "waited": list(SLEPT), "answer": answer}

recovered = scenario(WEATHER, 2)
print("down for two calls: complete", recovered["complete"], "| waited", recovered["waited"])
print(recovered["answer"])
print()
down = scenario(GUIDE, ALWAYS)
print("down for good: complete", down["complete"], "| waited", down["waited"])
print(down["answer"])
```

```python solution
def scenario(url, times):
    heal()
    SLEPT.clear()
    fail_next(url, times)
    answer = plan_trip(QUESTION)
    heal()
    return {"complete": "Missing:" not in answer, "waited": list(SLEPT), "answer": answer}

recovered = scenario(WEATHER, 2)
print("down for two calls: complete", recovered["complete"], "| waited", recovered["waited"])
print(recovered["answer"])
print()
down = scenario(GUIDE, ALWAYS)
print("down for good: complete", down["complete"], "| waited", down["waited"])
print(down["answer"])
```

```python check
_need("scenario", "plan_trip", "recovered", "down")
assert callable(scenario), "`scenario` should be a function: `def scenario(url, times):`."
def _sc(_url, _times):
    try:
        _out = scenario(_url, _times)
    except Exception as _e:
        _out = _e
    _left = dict(FAILING)
    heal()
    return _out, _left
_a, _left = _sc(PACKING, 1)
assert not isinstance(_a, Exception), f"`scenario` stopped with an error: {_a!r}."
assert isinstance(_a, dict) and set(_a) == {"complete", "waited", "answer"}, "Keep the starter's `return`: a dictionary with `\"complete\"`, `\"waited\"` and `\"answer\"`."
assert not _left, "`scenario` should put the network back when it is done. Keep the second `heal()` of the starter."
_full = fragile(QUESTION)
assert _a["answer"] == _full, "With the packing adviser down for one call, the answer of the scenario should be the full answer to `QUESTION`: `answer = plan_trip(QUESTION)`."
assert _a["waited"] != [], "Nothing failed in the scenario. Let the agent at `url` miss its next calls before you ask: `fail_next(url, times)`."
assert _a["waited"] == [1] and _a["complete"] is True, f"With the packing adviser down for one call, the answer should be complete after one wait of 1 second. `scenario(PACKING, 1)` gave complete {_a['complete']} and the waits {_a['waited']}. The two lines are `fail_next(url, times)` and `answer = plan_trip(QUESTION)`."
_b, _left = _sc(WEATHER, ALWAYS)
assert not isinstance(_b, Exception) and _b["complete"] is False and _b["waited"] == [1, 2, 4], f"With the weather agent down for good, the answer should be incomplete after waits of 1, 2 and 4 seconds. `scenario(WEATHER, ALWAYS)` gave {_b!r}."
assert "Missing: Weather agent." in _b["answer"], "With the weather agent down for good, the answer should name it as missing. Ask the finished orchestrator: `answer = plan_trip(QUESTION)`."
_c, _left = _sc(GUIDE, 3)
assert not isinstance(_c, Exception) and _c["complete"] is True and _c["waited"] == [1, 2, 4], "An agent that misses three calls answers the fourth try, so the answer should be complete after waits of 1, 2 and 4 seconds. Use the `times` that `scenario` is given: `fail_next(url, times)`."
assert isinstance(recovered, dict) and recovered.get("complete") is True and recovered.get("waited") == [1, 2] and recovered.get("answer") == _full, "Keep the starter's line `recovered = scenario(WEATHER, 2)`."
assert isinstance(down, dict) and down.get("complete") is False and down.get("waited") == [1, 2, 4] and "Missing: Destination expert." in down.get("answer", ""), "Keep the starter's line `down = scenario(GUIDE, ALWAYS)`."
```

- hint: The first missing line makes the agent fail, with the setup's `fail_next` and the two arguments of `scenario`. The second asks the orchestrator of the last step.
- hint: `fail_next(url, times)` and `answer = plan_trip(QUESTION)`

> success: Down for two calls: the answer is complete, all three lines, after waits of 1 and 2 seconds. The user never learns that anything was wrong. Down for good: after waits of 1, 2 and 4 seconds the answer comes back incomplete, with the weather and the packing list in place and the destination expert named as missing. Both are the behaviour you want, and now a test says so.

## recap

Three functions stand between your users and a network that fails:

```python
def delay(retry, base=1, cap=30):
    return min(base * 2 ** retry, cap)

def call_with_retry(card, text, attempts=4):
    for attempt in range(attempts):
        try:
            return call_agent(card["url"], text)
        except ConnectionError:
            if attempt < attempts - 1:
                sleep(delay(attempt))
    raise ConnectionError(f"{card['name']} did not answer after {attempts} attempts")

def run_plan(plan, cards):
    results = []
    for item in plan:
        card = cards[item["agent"]]
        earlier = [results[n]["answer"] for n in item["needs"] if results[n]["ok"]]
        try:
            answer = call_with_retry(card, with_context(item["task"], earlier))
            results.append({"agent": card["name"], "ok": True, "answer": answer})
        except (ConnectionError, RuntimeError) as error:
            results.append({"agent": card["name"], "ok": False, "error": str(error)})
    return results
```

A **retry** with **exponential backoff** tries again after 1, 2 and 4 seconds and then gives up with an error that names the agent. **Graceful degradation** catches that error, marks the part as unavailable and carries on, and `combine` ends the answer with a line that says what is missing.

Three things are different in a real system.

Timeouts. The stand-in network fails at once. A real one often does not fail at all: the request goes out and nothing comes back. Every real call needs a **timeout**, a limit on how long you wait for the reply, so that silence becomes an error you can handle. Without one, the retry never gets its turn.

Which errors to retry. Retry what may pass by itself: no connection, a timeout, a reply that says "busy, try later". Do not retry what will be the same next time: a failed task, or a request the agent cannot read. And take care with requests that change something. Asking for a forecast twice does no harm. Booking a room twice does, so such a request needs a way for the agent to recognize a repeat. Real clients also add a little randomness to each wait, so that a thousand of them do not all come back at the same second.

Saying what is missing. A partial answer is useful only when it is labelled. The user of this trip assistant can pack for Lisbon without the sights, but should not pack on a guess while believing it is a forecast. An orchestrator that drops a failed part without a word has turned an error that somebody would have noticed into a wrong answer that nobody will.

You have built the ideas of the A2A protocol in small: cards to find agents, messages and tasks to give them work, an orchestrator that plans from the cards and chains the answers, and a way to live with agents that do not answer. That is also the end of the course. From a first line of Python you have come to agents that find each other on a network and share out a job, and you wrote every part yourself. To go on, take one of these agents to your own computer, put a real language model where `model` is, and give it a job you care about.
