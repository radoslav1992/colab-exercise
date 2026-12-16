---
title: Plan first, then act
summary: For a task with several parts, ask for a plan first, work through it step by step, track each step's status, and report.
minutes: 9
level: Intermediate
concepts: planning, task list, status, failure policy
---

The agents so far decide one step at a time. After each tool result the model picks the next action. That works for a question, and it gets shaky for a task with several parts: the model can lose track of what is done, skip a part, or do one twice.

A second way is to **plan first**. One call to the model returns the whole plan as a list of steps. Your code then works through the list, keeps a **status** for every step (`todo`, `done` or `failed`), and reports at the end. You can read the plan before anything happens, and afterwards you know exactly which steps ran.

In this lesson a customer of Juniper Tea asks to add a teapot to an order. The plan has four steps, and the tools change the shop's orders and stock, so one question matters most: what should happen when a step in the middle fails? `planner` is a stand-in: fixed rules, written for this lesson so that it runs in your browser, which read the task and return a plan as JSON. A real agent calls a real language model at that line, and nothing else in your code changes. `run_tool` is finished, as in the earlier lessons: it turns any failure of a tool into a string that starts with `Error`.

```python setup
import json
import re

# Juniper Tea, a small tea shop.
ORDERS = {}
STOCK = {}

def reset_shop():
    """Put the orders and the stock back as they were this morning."""
    ORDERS.clear()
    ORDERS.update({
        "A102": {"items": ["three tins of green tea"], "arrives": "Thursday"},
        "A215": {"items": ["a cast-iron teapot"], "arrives": "Monday"},
    })
    STOCK.clear()
    STOCK.update({"glass teapot": 4, "cast-iron teapot": 0, "tin of oolong": 9})

reset_shop()

def find_order(number):
    if number not in ORDERS:
        raise ValueError(f"there is no order {number}")
    order = ORDERS[number]
    return f"Order {number}: {', '.join(order['items'])}. Arrives {order['arrives']}."

def reserve(item):
    if STOCK.get(item, 0) == 0:
        raise ValueError(f"the {item} is sold out")
    STOCK[item] -= 1
    return f"Reserved one {item}. {STOCK[item]} left."

def add_to_order(number, item):
    find_order(number)  # fails for an unknown order
    ORDERS[number]["items"].append(f"a {item}")
    return f"Added a {item} to order {number}."

def send_update(number):
    # A real tool would send an email. This one returns the text.
    return "Sent: " + find_order(number)

TOOLS = {"find_order": find_order, "reserve": reserve, "add_to_order": add_to_order, "send_update": send_update}

def run_tool(name, args):
    if name not in TOOLS:
        return f"Error: unknown tool {name}"
    try:
        return str(TOOLS[name](**args))
    except Exception as error:
        return f"Error: {error}"

PLAN_SYSTEM = """You plan the work of the support helper of Juniper Tea.
Reply with a JSON list of steps and nothing else. Each step is a dictionary such as
{"step": "Look up order A102", "tool": "find_order", "args": {"number": "A102"}}
Tools: find_order(number), reserve(item), add_to_order(number, item), send_update(number)."""

def planner(messages):
    """A stand-in for a language model that is asked for a plan."""
    task = messages[-1]["content"]
    found = re.search(r"\b[A-Z]\d{3}\b", task)
    item = re.search(r"glass teapot|cast-iron teapot|tin of oolong", task)
    if found and item and "add" in task.lower():
        number, item = found.group(), item.group()
        steps = [
            {"step": f"Look up order {number}", "tool": "find_order", "args": {"number": number}},
            {"step": f"Reserve a {item}", "tool": "reserve", "args": {"item": item}},
            {"step": f"Add the {item} to order {number}", "tool": "add_to_order", "args": {"number": number, "item": item}},
            {"step": "Tell the customer", "tool": "send_update", "args": {"number": number}},
        ]
    elif found and "arrive" in task:
        steps = [{"step": f"Look up order {found.group()}", "tool": "find_order", "args": {"number": found.group()}}]
    else:
        return "I cannot make a plan for that. Which order is it about?"
    return json.dumps(steps)
```

## step: ask-for-a-plan

The plan comes from one call to the planner, with the usual two messages: the system message `PLAN_SYSTEM`, which asks for a JSON list of steps, and the task.

Write the two missing lines of `get_plan(task)`: call `planner` with the messages, and read its reply with `json.loads`. The rest of the starter checks what came back. A model does not always do as it is told: when the reply is not JSON, or not a list, `get_plan` returns an empty list, and it keeps only the steps that are dictionaries with a `"tool"`.

```python starter
def get_plan(task):
    messages = [
        {"role": "system", "content": PLAN_SYSTEM},
        {"role": "user", "content": task},
    ]
    reply = ...
    try:
        plan = ...
    except json.JSONDecodeError:
        return []
    if not isinstance(plan, list):
        return []
    return [step for step in plan if isinstance(step, dict) and "tool" in step]

plan = get_plan("Please add a glass teapot to my order A102.")
for step in plan:
    print(step)
print(get_plan("Can you help me?"))
```

```python solution
def get_plan(task):
    messages = [
        {"role": "system", "content": PLAN_SYSTEM},
        {"role": "user", "content": task},
    ]
    reply = planner(messages)
    try:
        plan = json.loads(reply)
    except json.JSONDecodeError:
        return []
    if not isinstance(plan, list):
        return []
    return [step for step in plan if isinstance(step, dict) and "tool" in step]

plan = get_plan("Please add a glass teapot to my order A102.")
for step in plan:
    print(step)
print(get_plan("Can you help me?"))
```

```python check
_need("get_plan", "plan")
assert callable(get_plan), "`get_plan` should be a function: `def get_plan(task):`."
_seen = []
_real = planner
def planner(messages):
    _seen.append(messages)
    return _real(messages)
try:
    _p = get_plan("When does order A215 arrive?")
finally:
    planner = _real
assert len(_seen) == 1, "`get_plan` should call the planner once, with the list `messages`: `reply = planner(messages)`."
assert isinstance(_seen[0], list) and _seen[0][-1] == {"role": "user", "content": "When does order A215 arrive?"}, "Hand the planner the list `messages` of the starter: `reply = planner(messages)`."
assert isinstance(_p, list) and len(_p) == 1, "For \"When does order A215 arrive?\" the plan should be a list with one step. Read the reply as JSON: `plan = json.loads(reply)`."
assert _p[0] == {"step": "Look up order A215", "tool": "find_order", "args": {"number": "A215"}}, "The step should be the dictionary from the planner's JSON, as it came: `plan = json.loads(reply)`."
assert get_plan("Can you help me?") == [], "When the planner answers with a sentence instead of JSON, `get_plan` should return an empty list. Keep the `try` of the starter."
assert isinstance(plan, list) and len(plan) == 4, "`plan` should be the plan for the glass teapot, with 4 steps. Keep the lines of the starter."
```

- hint: The planner is called like `model` in the other lessons: with the list of messages. Its reply is JSON text.
- hint: `reply = planner(messages)` and `plan = json.loads(reply)`

> success: Four steps, in an order that makes sense: look the order up, take a teapot out of stock, add it to the order, tell the customer. Nothing has happened yet. You can read the plan, or show it to a person, before a single tool runs.

## step: task-list

To work through the plan you need to know, at any moment, which steps are done. Turn the plan into a **task list**: one dictionary per step, with everything the step had, plus two new entries:

- `"status"`: `"todo"` at first, later `"done"` or `"failed"`;
- `"result"`: `None` at first, later what the tool returned.

`dict(step)` makes a copy of a dictionary. Change the copy, so that the plan stays as the planner wrote it.

```python starter
def make_tasks(plan):
    tasks = []
    for step in plan:
        task = dict(step)
        ...
        tasks.append(task)
    return tasks

tasks = make_tasks(plan)
for task in tasks:
    print(task.get("status"), "|", task["step"])
```

```python solution
def make_tasks(plan):
    tasks = []
    for step in plan:
        task = dict(step)
        task["status"] = "todo"
        task["result"] = None
        tasks.append(task)
    return tasks

tasks = make_tasks(plan)
for task in tasks:
    print(task.get("status"), "|", task["step"])
```

```python check
_need("make_tasks", "tasks")
assert callable(make_tasks), "`make_tasks` should be a function: `def make_tasks(plan):`."
_plan = [
    {"step": "A", "tool": "find_order", "args": {"number": "A102"}},
    {"step": "B", "tool": "reserve", "args": {"item": "tin of oolong"}},
]
_t = make_tasks(_plan)
assert isinstance(_t, list) and len(_t) == 2, "`make_tasks` should return one task per step of the plan. Keep `tasks.append(task)` and `return tasks` from the starter."
assert all(isinstance(_x, dict) for _x in _t) and [_x.get("status") for _x in _t] == ["todo", "todo"], "Every task should start with the status `\"todo\"`: `task[\"status\"] = \"todo\"`."
assert "result" in _t[0] and _t[0]["result"] is None, "Every task should have a `\"result\"`, which is `None` until the step has run: `task[\"result\"] = None`."
assert _t[0].get("step") == "A" and _t[0].get("tool") == "find_order" and _t[0].get("args") == {"number": "A102"}, "A task should keep everything its step had. Start from the copy: `task = dict(step)`."
assert "status" not in _plan[0], "The plan itself should stay as it was. Change the copy `task`, not `step`."
assert isinstance(tasks, list) and len(tasks) == 4 and tasks[0].get("status") == "todo", "`tasks` should be `make_tasks(plan)`. Keep the last lines of the starter."
```

- hint: Two assignments on `task`: one for the key `"status"`, one for the key `"result"`.
- hint: `task["status"] = "todo"` and `task["result"] = None`

> success: Four tasks, all `todo`. This list is the agent's state. It says what is done and what is left, at any moment, without asking a model.

## step: run-one-task

Write `run_task(task)`, which carries out one task. The starter runs the tool. You store its result in the task, and set the status: `"failed"` when the result starts with `Error`, `"done"` otherwise. `"Error: sold out".startswith("Error")` is `True`.

`reset_shop()` puts the orders and the stock back as they were this morning. The starters from here on call it first, so that you can run them as often as you like.

```python starter
def run_task(task):
    result = run_tool(task["tool"], task["args"])
    task["result"] = ...
    if ...:
        task["status"] = "failed"
    else:
        task["status"] = "done"
    return task["status"]

reset_shop()
print(run_task(tasks[0]))
print(tasks[0])
```

```python solution
def run_task(task):
    result = run_tool(task["tool"], task["args"])
    task["result"] = result
    if result.startswith("Error"):
        task["status"] = "failed"
    else:
        task["status"] = "done"
    return task["status"]

reset_shop()
print(run_task(tasks[0]))
print(tasks[0])
```

```python check
_need("run_task")
assert callable(run_task), "`run_task` should be a function: `def run_task(task):`."
reset_shop()
_ok = {"step": "Look up order A215", "tool": "find_order", "args": {"number": "A215"}, "status": "todo", "result": None}
_s = run_task(_ok)
assert _ok.get("result") == "Order A215: a cast-iron teapot. Arrives Monday.", "`run_task` should store what the tool returned in the task: `task[\"result\"] = result`."
assert _ok.get("status") == "done", "A step whose result is not an error should get the status `\"done\"`. The test is `if result.startswith(\"Error\"):`."
assert _s == "done", "`run_task` should return the new status. Keep `return task[\"status\"]` from the starter."
_bad = {"step": "Reserve a cast-iron teapot", "tool": "reserve", "args": {"item": "cast-iron teapot"}, "status": "todo", "result": None}
run_task(_bad)
assert _bad.get("status") == "failed", "A step whose result starts with `Error` should get the status `\"failed\"`: `if result.startswith(\"Error\"):`."
assert _bad.get("result") == "Error: the cast-iron teapot is sold out", "A failed step should keep its error as the result, so that the report can say why it failed."
reset_shop()
```

- hint: The result is in the variable `result`. Whether it is an error you can tell from how it starts.
- hint: `task["result"] = result` and `if result.startswith("Error"):`

> success: The first task is `done`, and its result is the order as it stands this morning. The other three tasks are still `todo`.

## step: when-a-step-fails

Now run the whole list, one task after the other. The interesting part is a failure. There are two sensible rules:

- **stop**: at the first failed step, stop. The steps after it stay `todo`.
- **mark and continue**: note the failure and go on with the next step.

Here the steps build on each other. If the shop has no teapot to reserve, adding one to the order sells something that is not there, and the message to the customer says it is coming. Both steps change something that is hard to take back. So stop. Mark and continue fits steps that do not depend on each other, such as checking the stock of five teas: one failed check says nothing about the other four.

Finish `run_plan(tasks)`: after each task, leave the loop with `break` when its status is `"failed"`. Then run two tasks: one with the glass teapot, and one with the cast-iron teapot, which is sold out.

```python starter
def run_plan(tasks):
    for task in tasks:
        status = run_task(task)
        ...
    return tasks

reset_shop()
good = run_plan(make_tasks(get_plan("Please add a glass teapot to my order A102.")))
print([task["status"] for task in good])
reset_shop()
bad = run_plan(make_tasks(get_plan("Please add a cast-iron teapot to my order A102.")))
print([task["status"] for task in bad])
print(ORDERS["A102"]["items"])
```

```python solution
def run_plan(tasks):
    for task in tasks:
        status = run_task(task)
        if status == "failed":
            break
    return tasks

reset_shop()
good = run_plan(make_tasks(get_plan("Please add a glass teapot to my order A102.")))
print([task["status"] for task in good])
reset_shop()
bad = run_plan(make_tasks(get_plan("Please add a cast-iron teapot to my order A102.")))
print([task["status"] for task in bad])
print(ORDERS["A102"]["items"])
```

```python check
_need("run_plan", "bad")
assert callable(run_plan), "`run_plan` should be a function: `def run_plan(tasks):`."
reset_shop()
_t = make_tasks(get_plan("Please add a cast-iron teapot to my order A215."))
_r = run_plan(_t)
assert _r is _t, "`run_plan` should return the list it was given. Keep `return tasks` from the starter."
_st = [_x["status"] for _x in _t]
assert _st[:2] == ["done", "failed"], f"The second step, reserving a cast-iron teapot, should fail. The statuses are {_st}. Keep `run_task(task)` in the loop."
assert _st == ["done", "failed", "todo", "todo"], f"After a failed step the plan should stop, and the steps after it should stay `todo`. The statuses are {_st}. After `run_task`, add `if status == \"failed\":` and `break`."
assert ORDERS["A215"]["items"] == ["a cast-iron teapot"], "After the failure nothing should be added to the order. Stop at the failed step with `break`."
reset_shop()
_u = make_tasks(get_plan("Please add a glass teapot to my order A215."))
run_plan(_u)
assert [_x["status"] for _x in _u] == ["done"] * 4, "When no step fails, every step should run and be `done`. Leave the loop only when `status == \"failed\"`."
reset_shop()
_v = make_tasks(get_plan("Please add a glass teapot to my order A999."))
run_plan(_v)
assert [_x["status"] for _x in _v] == ["failed", "todo", "todo", "todo"], "A plan that fails at its first step should stop there too."
reset_shop()
assert isinstance(bad, list) and [_x.get("status") for _x in bad] == ["done", "failed", "todo", "todo"], "`bad` should be the plan for the cast-iron teapot, run with `run_plan`. Keep the lines of the starter."
```

- hint: Inside the loop, after `run_task`: if the status is `"failed"`, leave the loop.
- hint: `if status == "failed":` and, indented below it, `break`

> success: The glass teapot: four times `done`. The cast-iron teapot: `done`, `failed`, `todo`, `todo`, and order A102 still holds only the green tea. Without the `break`, the sold-out teapot would be in the order and the customer would have a message saying so.

## step: report

Last, tell a person what happened. Write `report(tasks)`. It returns one line per task: the status in brackets, the step, and, for a step that has run, a colon and its result. The last line counts the steps that are done:

```text
[done] Look up order A102: Order A102: three tins of green tea. Arrives Thursday.
[failed] Reserve a cast-iron teapot: Error: the cast-iron teapot is sold out
[todo] Add the cast-iron teapot to order A102
[todo] Tell the customer
1 of 4 steps done.
```

To count, make a list of the tasks that are done and take its length: `len([n for n in [3, 8, 5] if n > 4])` is `2`.

```python starter
def report(tasks):
    lines = []
    for task in tasks:
        line = f"[{task['status']}] {task['step']}"
        if task["result"] is not None:
            ...
        lines.append(line)
    done = ...
    lines.append(f"{done} of {len(tasks)} steps done.")
    return "\n".join(lines)

print(report(bad))
print()
reset_shop()
print(report(run_plan(make_tasks(get_plan("Please add a glass teapot to my order A102.")))))
```

```python solution
def report(tasks):
    lines = []
    for task in tasks:
        line = f"[{task['status']}] {task['step']}"
        if task["result"] is not None:
            line += ": " + task["result"]
        lines.append(line)
    done = len([task for task in tasks if task["status"] == "done"])
    lines.append(f"{done} of {len(tasks)} steps done.")
    return "\n".join(lines)

print(report(bad))
print()
reset_shop()
print(report(run_plan(make_tasks(get_plan("Please add a glass teapot to my order A102.")))))
```

```python check
_need("report")
assert callable(report), "`report` should be a function: `def report(tasks):`."
_t = [
    {"step": "Look up order A215", "tool": "find_order", "args": {}, "status": "done", "result": "Order A215: a cast-iron teapot. Arrives Monday."},
    {"step": "Reserve a glass teapot", "tool": "reserve", "args": {}, "status": "failed", "result": "Error: the glass teapot is sold out"},
    {"step": "Tell the customer", "tool": "send_update", "args": {}, "status": "todo", "result": None},
]
_r = report(_t)
assert isinstance(_r, str), "`report` should return one string. Keep `return \"\\n\".join(lines)` from the starter."
_lines = _r.splitlines()
assert len(_lines) == 4, f"Three tasks should give 4 lines, one per task and the count, not {len(_lines)}."
assert _lines[0] == "[done] Look up order A215: Order A215: a cast-iron teapot. Arrives Monday.", "A step that has run should show its result after a colon. Inside the `if`: `line += \": \" + task[\"result\"]`."
assert _lines[2] == "[todo] Tell the customer", "A step that has not run has no result: its line is only the status and the step."
assert _lines[3] == "1 of 3 steps done.", f"The last line should count the tasks that are `done`: here `1 of 3 steps done.`, not `{_lines[3]}`. Use `done = len([task for task in tasks if task[\"status\"] == \"done\"])`."
assert report(_t[:1] * 2).splitlines()[-1] == "2 of 2 steps done.", "The count should work for any list of tasks, not only for this one: count the tasks whose status is `\"done\"`."
```

- hint: In the `if`, add `": "` and the result to `line`. For the count, keep the tasks whose status is `"done"` and take `len` of that list.
- hint: `line += ": " + task["result"]` and `done = len([task for task in tasks if task["status"] == "done"])`

> success: The first report says where the work stopped and why, and what was never done. The second ends with "4 of 4 steps done.", and the line above it holds the message the customer got.

## recap

You built an agent that plans before it acts:

- `get_plan`, one call to a planner that returns the steps as JSON, read with care;
- a **task list** with a status for every step: `todo`, `done`, `failed`;
- `run_task` and `run_plan`, which work through the list and **stop** at the first failure, because the steps build on each other;
- `report`, which says what was done, what failed and why, and what is left.

In real agents a step is often a sentence, such as "find out whether the teapot is in stock", and each one is handed to the agent loop of the earlier lessons, tools and all. A plan can also go stale: when a step fails, a good agent asks the planner again, with the report in the messages, instead of giving up. And because a plan can be read before it runs, it is a good place to ask a person for approval of steps that change things.

The agent still trusts its own work. It reports "done" when the tools say so, and never asks whether the answer is any good. Next: reflection, where the agent checks its own work before it hands it over.
