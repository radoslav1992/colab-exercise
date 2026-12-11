---
title: A team of agents
summary: An orchestrator splits the task and asks specialists, each the same loop with its own prompt and tools, then combines the reports.
minutes: 10
level: Advanced
concepts: orchestrator, specialists, agents as tools, separate conversations
---

One agent with a long system message and many tools can do a lot. But every tool it has is one more it can pick wrongly, and everything it reads stays in its conversation. Another way to build a larger agent is a team: an **orchestrator** that splits the task, and several **specialists** that each do one kind of job.

A specialist is nothing new. It is the loop you know, with its own system message and its own tools. The orchestrator is the same loop too, and its tools are the specialists: to the orchestrator, asking the researcher looks exactly like calling a tool, a function that takes a question and returns a string. Each specialist starts a new conversation for every question, so it sees only what the orchestrator passes on, and the orchestrator sees only the answer that comes back.

In this lesson Juniper Tea gets a team of two: a researcher that can search a small dictionary of facts, and a calculator agent. A customer asks what an order costs with shipping. You build the team, run it, count what it costs, and compare it with one agent that has both tools.

The setup has the loop as `run_agent(messages, tools)`, which now takes the tools as an argument, because each agent has its own. `model` is a stand-in: fixed rules, written for this lesson so that it runs in your browser. It plays every part, and the system message tells it which one. It also notes in `CALLS` which part it played on each call. A real team calls a real language model at that line, the same model or a different one for each part, and nothing else in your code changes.

```python setup
import json
import re
from collections import Counter

# Juniper Tea, a small tea shop. The facts the researcher can search.
FACTS = {
    "green tea": "A tin of green tea costs 8.50.",
    "oolong": "A tin of oolong costs 11.00.",
    "teapot": "The cast-iron teapot costs 34.00.",
    "norway": "Shipping to Norway costs 6.00 and takes five days.",
    "france": "Shipping to France costs 7.50 and takes three days.",
}

def search_facts(query):
    """Facts whose subject appears in the query. Argument: query."""
    found = [fact for subject, fact in FACTS.items() if subject in query.lower()]
    return " ".join(found) or "No facts found."

def calculator(expression):
    """Result of a sum. Argument: expression, for example "3 * 8.50"."""
    if "**" in expression or not re.fullmatch(r"[0-9+\-*/(). ]+", expression):
        raise ValueError("only numbers and + - * / ( ) are allowed")
    return f"{eval(expression):.2f}"

RESEARCHER_TOOLS = {"search_facts": search_facts}
CALCULATOR_TOOLS = {"calculator": calculator}
RESEARCHER = "You are the researcher of Juniper Tea. Look facts up with search_facts(query) and report them."
CALCULATOR = "You are the calculator of Juniper Tea. Work sums out with calculator(expression) and report the result."
ORCHESTRATOR = ("You are the orchestrator of Juniper Tea. Split the customer's request into jobs for your team: "
                "ask_researcher(question) finds facts, ask_calculator(question) works out sums. "
                "Combine what they report into one reply.")
SOLO = ("You are the helper of Juniper Tea. Look facts up with search_facts(query) "
        "and work sums out with calculator(expression).")
TASK = "What do 3 tins of green tea cost, with shipping to Norway?"

def parse_reply(text):
    """("tool", name, args) for a tool request, ("answer", text) for anything else."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = None
    if isinstance(data, dict) and "tool" in data:
        return ("tool", data["tool"], data.get("args", {}))
    return ("answer", text)

def run_agent(messages, tools, max_steps=5):
    """The loop: call the model, run the tool it asks for from `tools`, repeat."""
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return reply
        name, args = parsed[1], parsed[2]
        if name not in tools:
            result = f"Error: unknown tool {name}"
        else:
            try:
                result = tools[name](**args)
            except Exception as error:
                result = f"Error: {error}"
        messages.append({"role": "tool", "content": result})
    return "Stopped: too many steps."

CALLS = []  # which part the model played, one entry per call

def request(tool, args):
    return json.dumps({"tool": tool, "args": args})

def model(messages):
    """A stand-in for a language model. The system message tells it which part it plays."""
    part = re.search(r"You are the (\w+)", messages[0]["content"])
    part = part.group(1) if part else "helper"
    CALLS.append(part)
    question = messages[1]["content"]
    results = [m["content"] for m in messages if m["role"] == "tool"]
    if results and results[-1].startswith("Error"):
        return "Sorry, that did not work. " + results[-1]
    if part == "researcher":
        return results[0] if results else request("search_facts", {"query": question})
    if part == "calculator":
        found = re.search(r"\d[\d.]*(?: *[-+*/] *\d[\d.]*)+", question)
        if not found:
            return "I can only work out sums, such as 3 * 8.50."
        return f"{found.group()} = {results[0]}" if results else request("calculator", {"expression": found.group()})
    # The orchestrator and the helper work alike: facts first, then the sum, then the reply.
    team = part == "orchestrator"
    if not results:
        if team:
            return request("ask_researcher", {"question": "Find the prices for: " + question})
        return request("search_facts", {"query": question})
    prices = re.findall(r"\d+\.\d\d", results[0])
    if not prices:
        return "Sorry, I could not find the prices for that."
    if len(results) == 1:
        count = re.search(r"\d+", question)
        expression = " + ".join([f"{count.group() if count else 1} * {prices[0]}"] + prices[1:])
        if team:
            return request("ask_calculator", {"question": "Work out " + expression})
        return request("calculator", {"expression": expression})
    totals = re.findall(r"\d+\.\d\d", results[1])
    days = re.search(r"takes (\w+ days)", results[0])
    if not totals:
        return "Sorry, I could not work out the total."
    return f"That comes to {totals[-1]} in all." + (f" Delivery takes {days.group(1)}." if days else "")
```

## step: specialist

A specialist is a system message, a dictionary of tools, and the loop. Write `ask_specialist(system, tools, question)`. It starts a **new** conversation of two messages, the system message `system` and the user's message `question`, runs `run_agent(messages, tools)` on it, and returns the answer.

Build the list inside the function. Then every question starts from nothing, and a specialist never sees anything but the question it is given.

```python starter
def ask_specialist(system, tools, question):
    messages = [
        {"role": "system", "content": system},
        ...,
    ]
    return ...

print(ask_specialist(RESEARCHER, RESEARCHER_TOOLS, "What does shipping to Norway cost?"))
print(ask_specialist(CALCULATOR, CALCULATOR_TOOLS, "Work out 4 * 11.00"))
```

```python solution
def ask_specialist(system, tools, question):
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": question},
    ]
    return run_agent(messages, tools)

print(ask_specialist(RESEARCHER, RESEARCHER_TOOLS, "What does shipping to Norway cost?"))
print(ask_specialist(CALCULATOR, CALCULATOR_TOOLS, "Work out 4 * 11.00"))
```

```python check
_need("ask_specialist")
assert callable(ask_specialist), "`ask_specialist` should be a function: `def ask_specialist(system, tools, question):`."
_seen = []
_real = model
def model(messages):
    _seen.append([dict(m) for m in messages])
    return _real(messages)
try:
    _a = ask_specialist(CALCULATOR, CALCULATOR_TOOLS, "Work out 2 * 34.00")
    _n = len(_seen)
    _b = ask_specialist(CALCULATOR, CALCULATOR_TOOLS, "Work out 2 * 34.00")
except Exception as _e:
    _a = _b = _e
finally:
    model = _real
assert not isinstance(_a, Exception), f"`ask_specialist` stopped with an error: {_a!r}."
assert isinstance(_a, str), "`ask_specialist` should return the specialist's answer, a string: `return run_agent(messages, tools)`."
assert _seen and _seen[0][0] == {"role": "system", "content": CALCULATOR}, "The specialist's conversation should start with its own system message: keep `{\"role\": \"system\", \"content\": system}` from the starter."
assert len(_seen[0]) == 2 and _seen[0][1] == {"role": "user", "content": "Work out 2 * 34.00"}, "The conversation should start with two messages: the system message and `{\"role\": \"user\", \"content\": question}`."
assert _a == "2 * 34.00 = 68.00", "`ask_specialist` should run the loop with the specialist's tools and return its answer: `return run_agent(messages, tools)`."
assert len(_seen) > _n and len(_seen[_n]) == 2, "Every question should start a new conversation, so that a specialist sees nothing but the question it is given. Build `messages` inside the function."
assert ask_specialist(RESEARCHER, {}, "What does a teapot cost?").startswith("Sorry"), "Hand the loop the `tools` that were passed in, so that each specialist has its own: `run_agent(messages, tools)`."
```

- hint: The second message has the role `"user"` and `question` as its content. The loop is `run_agent`, with the conversation and the tools.
- hint: `{"role": "user", "content": question},` and `return run_agent(messages, tools)`

> success: The same function made two different agents. The researcher looked the fact up with `search_facts`, and the calculator agent worked the sum out: "4 * 11.00 = 44.00". Only the system message and the tools differ.

## step: as-tools

To the orchestrator, a specialist is a tool: a function that takes keyword arguments and returns a string. Write one such function for each specialist, then put both in `TEAM`, the orchestrator's dictionary of tools. The researcher's function is done.

```python starter
def ask_researcher(question):
    """Ask the researcher, who looks facts up. Argument: question."""
    return ask_specialist(RESEARCHER, RESEARCHER_TOOLS, question)

def ask_calculator(question):
    """Ask the calculator agent, who works sums out. Argument: question."""
    return ...

TEAM = {"ask_researcher": ask_researcher, "ask_calculator": ...}

print(ask_researcher("What does shipping to France cost?"))
print(ask_calculator("Work out 2 * 11.00 + 7.50"))
```

```python solution
def ask_researcher(question):
    """Ask the researcher, who looks facts up. Argument: question."""
    return ask_specialist(RESEARCHER, RESEARCHER_TOOLS, question)

def ask_calculator(question):
    """Ask the calculator agent, who works sums out. Argument: question."""
    return ask_specialist(CALCULATOR, CALCULATOR_TOOLS, question)

TEAM = {"ask_researcher": ask_researcher, "ask_calculator": ask_calculator}

print(ask_researcher("What does shipping to France cost?"))
print(ask_calculator("Work out 2 * 11.00 + 7.50"))
```

```python check
_need("ask_researcher", "ask_calculator", "TEAM")
assert callable(ask_researcher) and callable(ask_calculator), "`ask_researcher` and `ask_calculator` should both be functions."
try:
    _r = ask_researcher(question="What does a tin of oolong cost?")
    _c = ask_calculator(question="Work out 4 * 34.00")
except Exception as _e:
    _r = _c = _e
assert _r == "A tin of oolong costs 11.00.", "Keep `ask_researcher` as it is in the starter."
assert _c == "4 * 34.00 = 136.00", "`ask_calculator(question)` should ask the calculator agent, for any question: `return ask_specialist(CALCULATOR, CALCULATOR_TOOLS, question)`."
assert isinstance(TEAM, dict) and TEAM.get("ask_researcher") is ask_researcher, "`TEAM` should be a dictionary with the researcher under `\"ask_researcher\"`, as in the starter."
assert TEAM.get("ask_calculator") is ask_calculator, "Register the second specialist under its name, the function itself without brackets: `\"ask_calculator\": ask_calculator`."
```

- hint: `ask_calculator` is `ask_researcher` with the calculator's system message and tools.
- hint: `return ask_specialist(CALCULATOR, CALCULATOR_TOOLS, question)` and `"ask_calculator": ask_calculator`

> success: Two tools that are agents. Each call starts a conversation, runs a loop of two model calls and returns one line. Whoever calls them sees only that line.

## step: orchestrator

The orchestrator is the loop once more: its own system message, `ORCHESTRATOR`, the customer's request, and `TEAM` as its tools. Write `orchestrate(task)`, which runs it and returns the answer and the orchestrator's conversation. The starter prints that conversation.

```python starter
def orchestrate(task):
    messages = [
        {"role": "system", "content": ORCHESTRATOR},
        {"role": "user", "content": task},
    ]
    answer = ...
    return answer, messages

answer, conversation = orchestrate(TASK)
for m in conversation[1:]:
    print(m["role"], "|", m["content"])
```

```python solution
def orchestrate(task):
    messages = [
        {"role": "system", "content": ORCHESTRATOR},
        {"role": "user", "content": task},
    ]
    answer = run_agent(messages, TEAM)
    return answer, messages

answer, conversation = orchestrate(TASK)
for m in conversation[1:]:
    print(m["role"], "|", m["content"])
```

```python check
_need("orchestrate")
assert callable(orchestrate), "`orchestrate` should be a function: `def orchestrate(task):`."
try:
    _out = orchestrate("What do 2 tins of oolong cost, with shipping to France?")
except Exception as _e:
    _out = _e
assert not isinstance(_out, Exception), f"`orchestrate` stopped with an error: {_out!r}."
assert isinstance(_out, tuple) and len(_out) == 2, "`orchestrate` should return two things. Keep `return answer, messages` from the starter."
_a, _m = _out
assert isinstance(_a, str), "`answer` should be what the loop returns: `answer = run_agent(messages, TEAM)`."
assert _a == "That comes to 29.50 in all. Delivery takes three days.", "Run the loop on the orchestrator's conversation with the team as its tools: `answer = run_agent(messages, TEAM)`."
assert isinstance(_m, list) and [m.get("role") for m in _m] == ["system", "user", "assistant", "tool", "assistant", "tool", "assistant"], "The orchestrator's conversation should hold two requests to the team, their two results, and the answer. Run the loop on `messages`."
assert answer == "That comes to 31.50 in all. Delivery takes five days.", "Run `answer, conversation = orchestrate(TASK)` as in the starter."
```

- hint: The same loop as for a specialist. The orchestrator's tools are the team.
- hint: `answer = run_agent(messages, TEAM)`

> success: The orchestrator split the job in two: it asked the researcher for the prices, then the calculator agent for "3 * 8.50 + 6.00", and combined both reports into "That comes to 31.50 in all. Delivery takes five days." Look at what is not there: no `search_facts` call, because that happened in the researcher's own conversation. And the calculator agent never saw the customer or the word Norway, only the sum it was given.

## step: count-calls

A team is not free. Every specialist runs its own loop, and every round of a loop is a call to a model. The stand-in notes each call in `CALLS`, so you can count them.

`Counter` from `collections` counts how often each item occurs in a list: `Counter(["tea", "pot", "tea"])` gives `Counter({'tea': 2, 'pot': 1})`, and `dict(...)` turns it into a plain dictionary.

Write `calls_for(run, task)`. It empties `CALLS`, calls the function `run` with `task`, and returns how often each part was played, as a dictionary.

```python starter
def calls_for(run, task):
    CALLS.clear()
    ...
    return ...

team_calls = calls_for(orchestrate, TASK)
print(team_calls, "->", sum(team_calls.values()), "calls")
```

```python solution
def calls_for(run, task):
    CALLS.clear()
    run(task)
    return dict(Counter(CALLS))

team_calls = calls_for(orchestrate, TASK)
print(team_calls, "->", sum(team_calls.values()), "calls")
```

```python check
_need("calls_for", "team_calls")
assert callable(calls_for), "`calls_for` should be a function: `def calls_for(run, task):`."
try:
    _c = calls_for(ask_calculator, "Work out 1 + 2")
except Exception as _e:
    _c = _e
assert isinstance(_c, dict), "`calls_for` should return a dictionary of counts: `return dict(Counter(CALLS))`."
assert _c == {"calculator": 2}, f"`calls_for(ask_calculator, \"Work out 1 + 2\")` should give `{{'calculator': 2}}`, not {_c}. Call the function you were given, `run(task)`, then count `CALLS`."
assert team_calls == {"orchestrator": 3, "researcher": 2, "calculator": 2}, "`team_calls` should be `calls_for(orchestrate, TASK)`."
```

- hint: The function to run is the argument `run`. Counting is `Counter(CALLS)`.
- hint: `run(task)` and `return dict(Counter(CALLS))`

> success: 7 calls for one question: 3 for the orchestrator and 2 for each specialist. And every call to a specialist means reading its system message again.

## step: one-agent

Now the same job without a team: one agent with both tools and one system message, `SOLO`, that names them. That needs no new code. It is `ask_specialist` with all the tools.

`{**a, **b}` makes one dictionary from two: `{**{"x": 1}, **{"y": 2}}` is `{"x": 1, "y": 2}`. Put both tool dictionaries into `ALL_TOOLS`, and write `solo(task)`.

```python starter
ALL_TOOLS = ...

def solo(task):
    return ...

print(solo(TASK))
print(calls_for(solo, TASK))
```

```python solution
ALL_TOOLS = {**RESEARCHER_TOOLS, **CALCULATOR_TOOLS}

def solo(task):
    return ask_specialist(SOLO, ALL_TOOLS, task)

print(solo(TASK))
print(calls_for(solo, TASK))
```

```python check
_need("ALL_TOOLS", "solo")
assert isinstance(ALL_TOOLS, dict) and set(ALL_TOOLS) == {"search_facts", "calculator"}, "`ALL_TOOLS` should hold both tools: `{**RESEARCHER_TOOLS, **CALCULATOR_TOOLS}`."
assert callable(solo), "`solo` should be a function: `def solo(task):`."
try:
    _a = solo("What do 2 tins of oolong cost, with shipping to France?")
except Exception as _e:
    _a = _e
assert _a == "That comes to 29.50 in all. Delivery takes three days.", "`solo(task)` should ask one agent with the system message `SOLO` and both tools, for any task: `return ask_specialist(SOLO, ALL_TOOLS, task)`."
assert calls_for(solo, TASK) == {"helper": 3}, "One agent with both tools should answer in 3 calls. Use the system message `SOLO`."
```

- hint: `ALL_TOOLS` merges the two dictionaries of the setup. `solo` is one call to `ask_specialist`.
- hint: `ALL_TOOLS = {**RESEARCHER_TOOLS, **CALCULATOR_TOOLS}` and `return ask_specialist(SOLO, ALL_TOOLS, task)`

> success: The same answer, "That comes to 31.50 in all. Delivery takes five days.", in 3 calls instead of 7. For a job this small, one agent with two tools is the better choice.

## recap

You built a team of agents out of one loop:

- `ask_specialist`, the loop with its own system message, its own tools and a new conversation for every question;
- `ask_researcher` and `ask_calculator`, specialists the orchestrator calls as tools;
- `orchestrate`, which splits the request, asks the team and combines the reports;
- `calls_for`, which shows what the team costs, and `solo`, one agent that did the same job in fewer calls.

Several agents help when each part is large: a specialist with many tools of its own, a long system message, or a lot of reading (a long document, many search results) that it can boil down to a few lines, so that the orchestrator's conversation stays short. Parts that do not depend on each other can run at the same time, and each part can use the model that suits it, a small one for easy jobs. One agent with more tools is better when the task is small, the tools are few, or the steps depend closely on each other: every hand-over costs calls and loses whatever the orchestrator does not pass on, and a mistake is harder to find when it is spread over several conversations.

A real orchestrator is a language model that writes its own questions to the team, and it can pass on too little or ask the wrong specialist. The more agents talk to each other, the more it matters that you can check what they send, limit what they spend, and see what they did.

You can now build agents that remember, plan, check their own work and share a job out. Next: the track "Agents you can trust", with schemas, guardrails, prompt injection, budgets, tracing and tests.
