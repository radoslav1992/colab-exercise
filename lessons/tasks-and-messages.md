---
title: Tasks and messages
summary: Send an agent work as a message in a JSON-RPC request, follow it as a task from submitted to completed or failed, and read the artifact.
minutes: 12
level: Intermediate
concepts: message, parts, JSON-RPC, task, task state, artifact
---

In the last lesson you found three agents and read their cards. A card says where an agent is and what it can do. It does not say how to hand it a question, or in what form the answer comes back. If every team invented its own form, your program would need special code for every agent it talks to.

A2A fixes the form, and it has four parts:

- Work is sent as a **message**: a role, `"user"` or `"agent"`, and a list of **parts**. A text part has the kind `"text"` and a field `"text"`.
- The message travels inside a **JSON-RPC 2.0** request. JSON-RPC is a small standard for calling a function on another computer with JSON: the request names a `"method"` and gives its `"params"`, and the reply carries the same `"id"` as the request.
- On the agent's side, the work becomes a **task**: a unit of work with an id and a **state**. The states include `submitted`, `working`, `input-required`, `completed`, `failed` and `canceled`.
- The results of a completed task are its **artifacts**.

In this lesson you build both ends: the server, which turns a request into a task and runs the agent, and the client, which sends the request and reads the result. The version here is simplified. The real protocol has more fields, and a real task can stay in `working` for a long time, while every task here is finished before the reply is sent.

Two things stand in for the real world. The three agents are short functions with fixed rules, and their data is invented for this lesson. A real agent would be the agent loop you know, with a language model and tools of its own, behind its address. And `post(url, body)` stands in for the network: it looks the address up and hands the text of the request to the server there. A real client sends the same JSON text in an HTTP request at that line, and nothing else in your code changes.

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

# The three agents. Each takes the text of a request and returns the text of its answer.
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

STATES = ["submitted", "working", "input-required", "completed", "failed", "canceled"]
TASK_IDS = count(1)      # next(TASK_IDS) is 1, then 2, then 3
REQUEST_IDS = count(1)

def new_task():
    """A new task: an id from the counter, the state "submitted", no artifacts yet."""
    return {"id": f"task-{next(TASK_IDS)}", "status": {"state": "submitted"}, "artifacts": [], "states": ["submitted"]}

def move(task, state):
    """Move a task to a new state, and note the state in the task's list "states"."""
    if state not in STATES:
        raise ValueError(f"{state!r} is not a state. The states are: {', '.join(STATES)}.")
    task["status"]["state"] = state
    task["states"].append(state)

def post(url, body):
    """A stand-in for an HTTP POST request: the text `body` goes to the server at `url`,
    and the text of its reply comes back. The server is handle_request, which you write."""
    if url not in AGENTS:
        raise ConnectionError(f"no answer from {url}")
    if not isinstance(body, str):
        raise TypeError("the body of a request is text: use json.dumps(request)")
    return json.dumps(handle_request(AGENTS[url], json.loads(body)))
```

## step: message

A message is a dictionary with two keys. `"role"` says who is speaking: `"user"` for the side that asks, `"agent"` for the agent that answers. `"parts"` is a list, because one message can carry several pieces. This lesson uses text parts only:

```text
{"role": "user", "parts": [{"kind": "text", "text": "What is the weather in Lisbon this weekend?"}]}
```

Write `make_message(role, text)`, which builds a message with one text part. Then finish `text_of(message)`, which goes the other way: it returns the text of a message's text parts, one per line. The real protocol also has parts of other kinds, for files and for data, and those have no `"text"`. So `text_of` keeps only the parts whose `"kind"` is `"text"`.

```python starter
def make_message(role, text):
    return {"role": ..., "parts": [...]}

def text_of(message):
    return "\n".join(part["text"] for part in message["parts"] if ...)

question = make_message("user", "What is the weather in Lisbon this weekend?")
print(question)
print(text_of(question))
```

```python solution
def make_message(role, text):
    return {"role": role, "parts": [{"kind": "text", "text": text}]}

def text_of(message):
    return "\n".join(part["text"] for part in message["parts"] if part["kind"] == "text")

question = make_message("user", "What is the weather in Lisbon this weekend?")
print(question)
print(text_of(question))
```

```python check
_need("make_message", "text_of")
assert callable(make_message) and callable(text_of), "`make_message` and `text_of` should both be functions, as in the starter."
try:
    _m = make_message("agent", "Sunny, 24 degrees.")
except Exception as _e:
    _m = _e
assert not isinstance(_m, Exception), f"`make_message` stopped with an error: {_m!r}."
assert isinstance(_m, dict) and set(_m) == {"role", "parts"}, "A message is a dictionary with the two keys `\"role\"` and `\"parts\"`, as in the starter."
assert _m["role"] == "agent", "The role should be the `role` that was passed in: `\"role\": role`. `make_message(\"agent\", ...)` is a message from the agent."
assert isinstance(_m["parts"], list) and len(_m["parts"]) == 1, "`\"parts\"` should be a list with one part: `[{\"kind\": \"text\", \"text\": text}]`."
assert _m["parts"][0] == {"kind": "text", "text": "Sunny, 24 degrees."}, "The part should be a text part that holds the text: `{\"kind\": \"text\", \"text\": text}`."
_mixed = {"role": "agent", "parts": [{"kind": "text", "text": "Lisbon:"}, {"kind": "data", "data": {"high": 24}}, {"kind": "file", "file": {"name": "map.png"}}, {"kind": "text", "text": "sunny"}]}
try:
    _t = text_of(_mixed)
except Exception as _e:
    _t = _e
assert not isinstance(_t, Exception), f"`text_of` should skip a part that is not text. With a data part and a file part in the message it stopped with {_t!r}. The test is `if part[\"kind\"] == \"text\"`."
assert _t == "Lisbon:\nsunny", f"`text_of` should join the text of the text parts with a line break, as in the starter. For two text parts, a data part and a file part it gave {_t!r}."
assert text_of(make_message("user", "Hello")) == "Hello", "`text_of(make_message(\"user\", \"Hello\"))` should give back `\"Hello\"`."
```

- hint: The role is the argument `role`. The list holds one dictionary with the keys `"kind"` and `"text"`. In `text_of`, compare the part's `"kind"` with `"text"`.
- hint: `{"role": role, "parts": [{"kind": "text", "text": text}]}` and `if part["kind"] == "text"`

> success: A question in the form every A2A agent understands, and a way to get the text out again. `text_of` reads the `"parts"` of whatever it is given, so it will read an agent's answer just as well.

## step: request

A message does not travel alone. It is wrapped in a JSON-RPC request, which says what the receiver should do with it:

```text
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "message/send",
  "params": {"message": {"role": "user", "parts": [...]}}
}
```

`"jsonrpc"` names the version of JSON-RPC and is always `"2.0"`. `"id"` is chosen by the sender. `"method"` is what is asked for: sending a message is `"message/send"`. `"params"` holds what the method needs, here the message.

Write `make_request(request_id, text)`. Its message comes from the user and carries `text`.

```python starter
def make_request(request_id, text):
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "method": ...,
        "params": {"message": ...},
    }

request = make_request(1, "What is the weather in Lisbon this weekend?")
print(json.dumps(request, indent=2))
```

```python solution
def make_request(request_id, text):
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "method": "message/send",
        "params": {"message": make_message("user", text)},
    }

request = make_request(1, "What is the weather in Lisbon this weekend?")
print(json.dumps(request, indent=2))
```

```python check
_need("make_request", "request", "make_message")
assert callable(make_request), "`make_request` should be a function: `def make_request(request_id, text):`."
try:
    _r = make_request(7, "What is there to see in Vienna?")
    _j = json.dumps(_r)
except Exception as _e:
    _r = _e
assert not isinstance(_r, Exception), f"`make_request` should return a dictionary that can be written as JSON. It stopped with {_r!r}."
assert isinstance(_r, dict) and set(_r) == {"jsonrpc", "id", "method", "params"}, "A request has the four keys `\"jsonrpc\"`, `\"id\"`, `\"method\"` and `\"params\"`, as in the starter."
assert _r["jsonrpc"] == "2.0" and _r["id"] == 7, "Keep `\"jsonrpc\": \"2.0\"` and `\"id\": request_id` from the starter."
assert _r["method"] == "message/send", "The method for sending a message is the text `\"message/send\"`."
assert isinstance(_r["params"], dict) and isinstance(_r["params"].get("message"), dict), "`\"params\"` should hold the message, a dictionary: `{\"message\": make_message(\"user\", text)}`."
assert _r["params"]["message"].get("role") == "user", "The message in a request comes from the side that asks, so its role is `\"user\"`: `make_message(\"user\", text)`."
assert _r["params"]["message"] == {"role": "user", "parts": [{"kind": "text", "text": "What is there to see in Vienna?"}]}, "The message should carry the `text` that was passed in: `make_message(\"user\", text)`."
assert request == {"jsonrpc": "2.0", "id": 1, "method": "message/send", "params": {"message": {"role": "user", "parts": [{"kind": "text", "text": "What is the weather in Lisbon this weekend?"}]}}}, "Keep the starter's line `request = make_request(1, \"What is the weather in Lisbon this weekend?\")`."
```

- hint: The method is a fixed text. The message is built by the function of the last step, with the role `"user"`.
- hint: `"method": "message/send"` and `"params": {"message": make_message("user", text)}`

> success: This text is what goes over the wire. Nothing in it is special to the weather agent: the same request, with another text, goes to any agent that speaks the protocol.

## step: task

Now the other end. An agent's server receives the request and makes a task of it. A task here is a dictionary:

```text
{"id": "task-1", "status": {"state": "submitted"}, "artifacts": [], "states": ["submitted"]}
```

The setup makes one with `new_task()`, and `move(task, state)` puts it into a new state. The list `"states"` is an extra of this lesson and not part of the protocol: `move` notes every state there, so that you can print the path a task took.

Write `handle_request(agent, request)`, where `agent` is one of the agent functions of the setup. It does five things:

1. make a new task, which starts as `submitted`;
2. take the text out of the request's message, with `text_of`;
3. move the task to `"working"` and call `agent` with the text;
4. append the answer to the task's artifacts, as an artifact with one text part, and move the task to `"completed"`;
5. return the reply: a JSON-RPC dictionary with the same `"id"` as the request and the task as its `"result"`.

```python starter
def handle_request(agent, request):
    task = new_task()
    question = text_of(...)
    move(task, ...)
    answer = agent(question)
    task["artifacts"].append({"parts": [{"kind": "text", "text": ...}]})
    move(task, ...)
    return {"jsonrpc": "2.0", "id": ..., "result": task}

reply = handle_request(weather_agent, request)
print(json.dumps(reply, indent=2))
print(reply["result"]["states"])
```

```python solution
def handle_request(agent, request):
    task = new_task()
    question = text_of(request["params"]["message"])
    move(task, "working")
    answer = agent(question)
    task["artifacts"].append({"parts": [{"kind": "text", "text": answer}]})
    move(task, "completed")
    return {"jsonrpc": "2.0", "id": request["id"], "result": task}

reply = handle_request(weather_agent, request)
print(json.dumps(reply, indent=2))
print(reply["result"]["states"])
```

```python check
_need("handle_request", "reply", "text_of", "request")
assert callable(handle_request), "`handle_request` should be a function: `def handle_request(agent, request):`."
def _req(_n, _text):
    return {"jsonrpc": "2.0", "id": _n, "method": "message/send", "params": {"message": {"role": "user", "parts": [{"kind": "text", "text": _text}]}}}
_heard = []
def _echo(_text):
    _heard.append(_text)
    return "You asked: " + str(_text)
try:
    _a = handle_request(_echo, _req(41, "What is there to see in Vienna?"))
    _b = handle_request(guide_agent, _req(42, "What should I eat in Vienna?"))
except Exception as _e:
    _a = _b = _e
assert not isinstance(_a, Exception), f"`handle_request` stopped with an error: {_a!r}."
assert _heard == ["What is there to see in Vienna?"], "The agent should be called once, with the text of the request's message: `question = text_of(request[\"params\"][\"message\"])`."
assert isinstance(_a, dict) and _a.get("jsonrpc") == "2.0" and isinstance(_a.get("result"), dict), "Keep the starter's `return`: a dictionary with `\"jsonrpc\"`, `\"id\"` and the task as `\"result\"`."
assert _a.get("id") == 41, "The reply should carry the id of the request it answers: `\"id\": request[\"id\"]`."
_t = _a["result"]
assert str(_t.get("id", "")).startswith("task-") and "states" in _t, "The task should be the one made by `new_task()`. Keep the first line of the starter."
assert _t["status"]["state"] == "completed", f"When the agent has answered, the task should end in the state `\"completed\"`, not {_t['status']['state']!r}: `move(task, \"completed\")`."
assert _t["states"] == ["submitted", "working", "completed"], f"The task should go from `submitted` to `working` to `completed`: `move(task, \"working\")` before the agent runs, `move(task, \"completed\")` after. It went through {_t['states']}."
assert _t["artifacts"] == [{"parts": [{"kind": "text", "text": "You asked: What is there to see in Vienna?"}]}], "The task should have one artifact, with the agent's answer as its text part: `{\"kind\": \"text\", \"text\": answer}`."
assert _b["result"]["id"] != _t["id"], "Every request should get a task of its own, with a new id. Keep `task = new_task()` inside the function."
assert _b["result"]["artifacts"][0]["parts"][0]["text"] == "In Vienna, try schnitzel and apple strudel.", "`handle_request` should run the `agent` it is given, whichever it is: `answer = agent(question)`."
assert isinstance(reply, dict) and reply.get("id") == request["id"] and reply["result"]["status"]["state"] == "completed", "Keep the starter's line `reply = handle_request(weather_agent, request)`."
```

- hint: The message is inside the request, under `"params"` and then `"message"`. The two states are `"working"` and `"completed"`, the artifact's text is `answer`, and the reply's id is the request's id.
- hint: `text_of(request["params"]["message"])`, `move(task, "working")`, `"text": answer`, `move(task, "completed")` and `"id": request["id"]`

> success: The task went through `['submitted', 'working', 'completed']`, and its artifact holds the forecast: "Lisbon this weekend: sunny, 15 to 24 degrees, 10% chance of rain." The reply has the id 1, the same as the request, so the sender can tell which request it answers.

## step: failed

Ask the weather agent about a city it has no forecast for, and its function raises a `ValueError`. In your `handle_request` nothing catches it. On a real server that means the caller gets no proper reply at all.

A task that cannot be done is a result too, and the protocol has a state for it: `failed`. The reason goes into the task's status as a message from the agent, the same kind of message as in the first step, with the role `"agent"`.

Finish the `except` part: store a message with the error's text under `task["status"]["message"]`, and move the task to `"failed"`. `str(error)` is the text of an error.

```python starter
def handle_request(agent, request):
    task = new_task()
    question = text_of(request["params"]["message"])
    move(task, "working")
    try:
        answer = agent(question)
        task["artifacts"].append({"parts": [{"kind": "text", "text": answer}]})
        move(task, "completed")
    except Exception as error:
        task["status"]["message"] = ...
        move(task, ...)
    return {"jsonrpc": "2.0", "id": request["id"], "result": task}

bad = handle_request(weather_agent, make_request(2, "What is the weather in Atlantis this weekend?"))
print(bad["result"]["states"])
print(text_of(bad["result"]["status"]["message"]))
```

```python solution
def handle_request(agent, request):
    task = new_task()
    question = text_of(request["params"]["message"])
    move(task, "working")
    try:
        answer = agent(question)
        task["artifacts"].append({"parts": [{"kind": "text", "text": answer}]})
        move(task, "completed")
    except Exception as error:
        task["status"]["message"] = make_message("agent", str(error))
        move(task, "failed")
    return {"jsonrpc": "2.0", "id": request["id"], "result": task}

bad = handle_request(weather_agent, make_request(2, "What is the weather in Atlantis this weekend?"))
print(bad["result"]["states"])
print(text_of(bad["result"]["status"]["message"]))
```

```python check
_need("handle_request", "bad", "make_message", "text_of")
def _req(_n, _text):
    return {"jsonrpc": "2.0", "id": _n, "method": "message/send", "params": {"message": {"role": "user", "parts": [{"kind": "text", "text": _text}]}}}
def _closed(_text):
    raise RuntimeError("the office is closed")
try:
    _f = handle_request(_closed, _req(5, "Anything"))
    _ok = handle_request(guide_agent, _req(6, "What should I eat in Bergen?"))
except Exception as _e:
    _f = _ok = _e
assert not isinstance(_f, Exception), f"`handle_request` should not raise when the agent fails. It stopped with {_f!r}. Keep the `try` and `except` of the starter."
_t = _f["result"]
assert _t["status"]["state"] == "failed", f"When the agent raises, the task should end in the state `\"failed\"`, not {_t['status']['state']!r}: `move(task, \"failed\")`."
assert _t["states"] == ["submitted", "working", "failed"], f"A task that fails goes from `submitted` to `working` to `failed`. This one went through {_t['states']}."
assert _t["artifacts"] == [], "A failed task has no artifact. Append one only when the agent has answered."
_m = _t["status"].get("message")
assert isinstance(_m, dict) and isinstance(_m.get("parts"), list), "The reason should be stored as a message: `task[\"status\"][\"message\"] = make_message(\"agent\", str(error))`."
assert _m.get("role") == "agent", "The reason comes from the agent, so the role of the message is `\"agent\"`: `make_message(\"agent\", str(error))`."
assert _m["parts"] and isinstance(_m["parts"][0].get("text"), str), "The message should hold the error as text, not the error itself: `str(error)`."
assert _m["parts"][0]["text"] == "the office is closed", "The message should hold the text of the error that the agent raised: `make_message(\"agent\", str(error))`."
assert _f.get("id") == 5, "A failed task is still sent back in a proper reply, with the id of the request. Keep the starter's `return`."
assert _ok["result"]["states"] == ["submitted", "working", "completed"] and _ok["result"]["artifacts"][0]["parts"][0]["text"] == "In Bergen, try fish soup and cinnamon buns.", "A request that the agent can answer should still end `completed`, with the answer as its artifact. Keep the `try` part of the starter."
assert isinstance(bad, dict) and bad["result"]["status"]["state"] == "failed", "Keep the starter's line `bad = handle_request(weather_agent, make_request(2, ...))`."
```

- hint: The message is built with `make_message`, from the agent, and its text is `str(error)`. The state is `"failed"`.
- hint: `task["status"]["message"] = make_message("agent", str(error))` and `move(task, "failed")`

> success: `['submitted', 'working', 'failed']`, and the reason in the agent's own words: "I have no data for that place. I know Lisbon, Bergen and Vienna." The caller gets a proper reply either way, and can read from the state what happened.

## step: send

The server is done. Now the client: the code that runs in your orchestrator. Write `send(url, text)`, which sends `text` to the agent at `url` and returns the task that comes back.

Only text travels over a network. So `send` turns the request into JSON text with `json.dumps` before it posts it, and turns the text of the reply back into a dictionary with `json.loads`. `post(url, body)` from the setup takes the text and returns the text. The request's id comes from a counter in the setup: `next(REQUEST_IDS)` is 1, then 2, and so on.

```python starter
def send(url, text):
    request = make_request(next(REQUEST_IDS), text)
    reply = post(url, ...)
    response = ...
    return response["result"]

task = send(WEATHER, "What is the weather in Bergen this weekend?")
print(task["id"], task["states"])
print(text_of(task["artifacts"][0]))
```

```python solution
def send(url, text):
    request = make_request(next(REQUEST_IDS), text)
    reply = post(url, json.dumps(request))
    response = json.loads(reply)
    return response["result"]

task = send(WEATHER, "What is the weather in Bergen this weekend?")
print(task["id"], task["states"])
print(text_of(task["artifacts"][0]))
```

```python check
_need("send", "task", "handle_request", "make_request")
assert callable(send), "`send` should be a function: `def send(url, text):`."
_bodies = []
_real = post
def post(url, body):
    _bodies.append((url, body))
    return _real(url, body)
try:
    _t = send(GUIDE, "What should I eat in Lisbon?")
except Exception as _e:
    _t = _e
try:
    send("https://nobody.trips.example", "Hello")
    _down = "nothing"
except ConnectionError:
    _down = "ConnectionError"
except Exception as _e:
    _down = repr(_e)
finally:
    post = _real
assert not isinstance(_t, Exception), f"`send` stopped with an error: {_t!r}."
assert _bodies and _bodies[0][0] == GUIDE, "`send` should post the request to the address it was given: `reply = post(url, json.dumps(request))`."
assert isinstance(_bodies[0][1], str), "The body of the request should be JSON text: `post(url, json.dumps(request))`."
_sent = json.loads(_bodies[0][1])
assert _sent.get("method") == "message/send" and _sent["params"]["message"]["parts"][0]["text"] == "What should I eat in Lisbon?", "The body should be the request that the starter's first line builds: `json.dumps(request)`."
assert not isinstance(_t, str), "`send` returned text. Turn the reply into a dictionary first: `response = json.loads(reply)`."
assert isinstance(_t, dict) and "status" in _t and "artifacts" in _t, "`send` should return the task from the reply: `response = json.loads(reply)`, then the starter's `return response[\"result\"]`."
assert _t["status"]["state"] == "completed" and _t["artifacts"][0]["parts"][0]["text"] == "In Lisbon, try grilled sardines and custard tarts.", "The task that comes back should hold the agent's answer. Post the request as it is: `post(url, json.dumps(request))`."
assert _down == "ConnectionError", f"For an address where nothing answers, let the `ConnectionError` of `post` pass. Do not catch it in `send`. Got: {_down}."
assert isinstance(task, dict) and task.get("status", {}).get("state") == "completed" and "Bergen" in task["artifacts"][0]["parts"][0]["text"], "Keep the starter's line `task = send(WEATHER, \"What is the weather in Bergen this weekend?\")`."
```

- hint: `json.dumps` turns the request into text for `post`. `json.loads` turns the reply back into a dictionary.
- hint: `reply = post(url, json.dumps(request))` and `response = json.loads(reply)`

> success: A full round trip: a request as text to the weather agent's address, a task back, and in its artifact "Bergen this weekend: rainy, 6 to 11 degrees, 90% chance of rain." Your client never called `weather_agent`. It knows an address and the protocol, and that is all.

## step: call-agent

The rest of this track wants one simple thing from all of this: send an agent a text, get its answer as text. Write that function, `call_agent(url, text)`:

- when the task that comes back is `"completed"`, return the text of its first artifact;
- otherwise raise a `RuntimeError` that says what happened, such as

```text
task task-9 failed: I have no data for that place. I know Lisbon, Bergen and Vienna.
```

`raise RuntimeError("some text")` stops the function with an error that carries the text. Raising is the right thing here: an answer that could not be given must not be mistaken for an answer.

```python starter
def call_agent(url, text):
    task = send(url, text)
    state = task["status"]["state"]
    if state == ...:
        return ...
    raise RuntimeError(...)

print(call_agent(GUIDE, "What is there to see in Lisbon?"))
try:
    call_agent(WEATHER, "What is the weather in Atlantis this weekend?")
except RuntimeError as error:
    print("RuntimeError:", error)
```

```python solution
def call_agent(url, text):
    task = send(url, text)
    state = task["status"]["state"]
    if state == "completed":
        return text_of(task["artifacts"][0])
    raise RuntimeError(f"task {task['id']} {state}: {text_of(task['status']['message'])}")

print(call_agent(GUIDE, "What is there to see in Lisbon?"))
try:
    call_agent(WEATHER, "What is the weather in Atlantis this weekend?")
except RuntimeError as error:
    print("RuntimeError:", error)
```

```python check
_need("call_agent", "send", "text_of")
assert callable(call_agent), "`call_agent` should be a function: `def call_agent(url, text):`."
try:
    _a = call_agent(GUIDE, "What is there to see in Bergen?")
except Exception as _e:
    _a = _e
assert not isinstance(_a, Exception), f"For a task that is completed, `call_agent` should return the answer. It stopped with {_a!r}. The test is `if state == \"completed\":`."
assert _a == "In Bergen, see the old wharf, the fish market and the mountain railway.", f"`call_agent` should return the text of the task's first artifact: `return text_of(task[\"artifacts\"][0])`. It returned {_a!r}."
try:
    _f = call_agent(WEATHER, "What is the weather in Atlantis this weekend?")
except RuntimeError as _e:
    _f = _e
except Exception as _e:
    _f = ("other", _e)
assert not isinstance(_f, tuple), f"For a task that failed, `call_agent` should raise a `RuntimeError` with the reason in it. It raised {_f[1]!r}."
assert isinstance(_f, RuntimeError), f"For a task that failed, `call_agent` should raise an error, not return {_f!r}: `raise RuntimeError(...)`."
assert "I have no data for that place" in str(_f), f"The error should say why the task failed: put `text_of(task['status']['message'])` into its text. It says {str(_f)!r}."
assert "failed" in str(_f), f"The error should name the state the task ended in: put `{{state}}` into its text. It says {str(_f)!r}."
assert "'parts'" not in str(_f), f"The error shows the whole message, a dictionary. Take the text out of it: `text_of(task['status']['message'])`. It says {str(_f)!r}."
```

- hint: The state to test for is `"completed"`. The answer is `text_of` of the first artifact. The reason for a failure is `text_of(task["status"]["message"])`.
- hint: `if state == "completed":`, `return text_of(task["artifacts"][0])` and `raise RuntimeError(f"task {task['id']} {state}: {text_of(task['status']['message'])}")`

> success: "In Lisbon, see the Alfama quarter, tram 28 and the tile museum." for the question that can be answered, and a `RuntimeError` with the agent's own reason for the one that cannot. From now on, talking to an agent is one line: `call_agent(url, text)`.

## recap

You built both ends of a conversation between agents. The client:

```python
def make_message(role, text):
    return {"role": role, "parts": [{"kind": "text", "text": text}]}

def text_of(message):
    return "\n".join(part["text"] for part in message["parts"] if part["kind"] == "text")

def make_request(request_id, text):
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "method": "message/send",
        "params": {"message": make_message("user", text)},
    }

def send(url, text):
    request = make_request(next(REQUEST_IDS), text)
    reply = post(url, json.dumps(request))
    response = json.loads(reply)
    return response["result"]

def call_agent(url, text):
    task = send(url, text)
    state = task["status"]["state"]
    if state == "completed":
        return text_of(task["artifacts"][0])
    raise RuntimeError(f"task {task['id']} {state}: {text_of(task['status']['message'])}")
```

And the server:

```python
def handle_request(agent, request):
    task = new_task()
    question = text_of(request["params"]["message"])
    move(task, "working")
    try:
        answer = agent(question)
        task["artifacts"].append({"parts": [{"kind": "text", "text": answer}]})
        move(task, "completed")
    except Exception as error:
        task["status"]["message"] = make_message("agent", str(error))
        move(task, "failed")
    return {"jsonrpc": "2.0", "id": request["id"], "result": task}
```

Work goes out as a **message** inside a JSON-RPC request with the method `"message/send"`. The agent's side makes a **task** of it, which moves from `submitted` to `working` and ends `completed`, with the answer as an **artifact**, or `failed`, with the reason as a message from the agent.

In a real system `post` is an HTTP request and `agent(question)` is an agent loop that may run for minutes. That is why tasks have ids and states: the reply can come back while the task is still `working`, and the client asks for the task again later, or gets updates as they happen. `input-required` is the agent's way to ask a question back before it goes on, and a task that is no longer wanted can be `canceled`. Real messages and artifacts have ids of their own and can carry files and data as well as text. A request that the server cannot read at all is answered with an `"error"` in place of a `"result"`: that is JSON-RPC's own kind of failure, and it is not the same as a task that failed.

You can now find agents and talk to them. What is still missing is the part that decides which agent gets which question. Next: an orchestrator that reads the cards and lets a model make that choice.
