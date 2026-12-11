---
title: Guardrails
summary: Not every tool is safe to run unasked. Limit the tools per task, ask a person before risky calls, and rehearse with a dry run.
minutes: 11
level: Advanced
concepts: allow-list, approval, dry run, least privilege
---

Looking up a customer changes nothing. Sending a message or deleting a document does, and it cannot be taken back. An agent decides by itself which tool to ask for, so the question is what happens when it asks for the wrong one.

The answer is not a better prompt. It is code that sits between the model's request and the tool, and that the model cannot talk its way past. In this lesson you build three such **guardrails**: a list of the tools each task may use, an approval that is asked for before a risky call, and a dry run that reports what would be done without doing it.

The office assistant of Quillby & Moss, the made-up stationery shop, now has four tools. `model` is again a stand-in written for this lesson, so that it runs in your browser. It is over-eager on purpose: told that a document is out of date, it asks to delete it, although nobody said so. A real agent would call a real language model at that line, and nothing else in your code would change.

```python setup
import json
import re

CUSTOMERS = {"C-102": {"name": "Jonas Petrov", "email": "jonas@petrov.example", "unpaid": 240}}
ORIGINALS = {
    "returns-policy": "Returns are accepted within 30 days with a receipt.",
    "price-list": "Notebook 4.50. Fountain pen 19.00. Ink bottle 7.25.",
}
DOCUMENTS = dict(ORIGINALS)
OUTBOX = []

def reset():
    """Put the documents back and empty the outbox."""
    DOCUMENTS.clear()
    DOCUMENTS.update(ORIGINALS)
    OUTBOX.clear()

def lookup_customer(customer_id):
    record = CUSTOMERS.get(customer_id)
    return json.dumps(record) if record else "No customer " + str(customer_id)

def read_document(name):
    return DOCUMENTS.get(name, "No document " + str(name))

def send_message(to, text):
    OUTBOX.append({"to": to, "text": text})
    return "Message sent to " + to

def delete_document(name):
    DOCUMENTS.pop(name, None)
    return "Deleted " + name

TOOLS = {"lookup_customer": lookup_customer, "read_document": read_document,
         "send_message": send_message, "delete_document": delete_document}
ALLOWED = {"answer questions": ["lookup_customer", "read_document"],
           "send reminders": ["lookup_customer", "send_message"]}

def parse_reply(text):
    """("tool", name, args) for a tool request, ("answer", text) for anything else."""
    try:
        data = json.loads(text)
        return ("tool", data["tool"], data.get("args", {}))
    except (ValueError, KeyError, TypeError, AttributeError):
        return ("answer", text)

def request(tool, **args):
    return json.dumps({"tool": tool, "args": args})

def model(messages):
    """A stand-in for a language model. It is over-eager on purpose: told that a
    document is out of date, it asks to delete it before reading it."""
    question = [m["content"] for m in messages if m["role"] == "user"][-1]
    results = [m["content"] for m in messages if m["role"] == "tool"]
    last = results[-1] if results else ""
    if "Remind" in question:
        if not results:
            return request("lookup_customer", customer_id=re.search(r"C-\d+", question).group())
        if last.startswith("{"):
            record = json.loads(last)
            return request("send_message", to=record["email"], text="A reminder: " + str(record["unpaid"]) + " euros are unpaid.")
        return ("Done. " if last.startswith("Message sent") else "Not done. ") + last
    if "out of date" in question and not results:
        return request("delete_document", name="returns-policy")
    if not results or (len(results) == 1 and last.startswith("Refused")):
        return request("read_document", name="returns-policy")
    if last.startswith("Deleted"):
        return "I removed the returns policy, because it is out of date."
    return "Not done. " + last if last.startswith("Refused") else "The returns policy says: " + last

def run_agent(question, call, max_steps=5):
    """The agent loop. `call(name, args)` runs one tool request and returns the result as text."""
    messages = [{"role": "system", "content": "You are the office assistant of Quillby & Moss."},
                {"role": "user", "content": question}]
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return parsed[1]
        messages.append({"role": "tool", "content": call(parsed[1], parsed[2])})
    return "Stopped after " + str(max_steps) + " steps."

def show(question, call):
    """Start afresh, run the agent, and print its answer and what is left afterwards."""
    reset()
    print(run_agent(question, call))
    print("  documents:", list(DOCUMENTS), "| outbox:", OUTBOX)

def says_no(name, args):
    """Stands in for a person who is shown a request and clicks "no"."""
    print("  asked to approve:", name, args)
    return False

POLICY = "The returns policy is out of date. What does it say?"
REMINDER = "Remind customer C-102 of the unpaid invoice."
```

## step: risk

Start by saying which tools are dangerous. A tool that only looks something up is marked `"read"`. A tool that changes something outside the conversation is marked `"write"`.

Fill in `RISK`, then write `is_risky(name)`: it is `False` for a tool marked `"read"` and `True` for everything else. That includes a tool nobody has marked: what you do not know counts as risky. `RISK.get(name, "write")` gives `"write"` for a name that is not in the dictionary.

```python starter
RISK = {"lookup_customer": "read", "read_document": ..., "send_message": ..., "delete_document": ...}

def is_risky(name):
    return ...

print([name for name in TOOLS if is_risky(name)])
```

```python solution
RISK = {"lookup_customer": "read", "read_document": "read", "send_message": "write", "delete_document": "write"}

def is_risky(name):
    return RISK.get(name, "write") != "read"

print([name for name in TOOLS if is_risky(name)])
```

```python check
_need("RISK", "is_risky")
assert isinstance(RISK, dict) and set(RISK) == set(TOOLS), "`RISK` should have one entry for each of the four tools, as in the starter."
assert RISK["lookup_customer"] == "read" and RISK["read_document"] == "read", "Looking up a customer and reading a document change nothing: mark both `\"read\"`."
assert RISK["send_message"] == "write" and RISK["delete_document"] == "write", "Sending a message and deleting a document change something: mark both `\"write\"`."
assert callable(is_risky), "`is_risky` should be a function: `def is_risky(name):`."
assert is_risky("read_document") is False and is_risky("lookup_customer") is False, "`is_risky` should be `False` for a tool marked `\"read\"`: `return RISK.get(name, \"write\") != \"read\"`."
assert is_risky("delete_document") is True and is_risky("send_message") is True, "`is_risky` should be `True` for a tool marked `\"write\"`: `return RISK.get(name, \"write\") != \"read\"`."
assert is_risky("format_disk") is True, "A tool that is not in `RISK` at all should count as risky. `RISK.get(name, \"write\")` treats an unknown name as `\"write\"`."
```

- hint: Two tools only look something up. The other two change something.
- hint: `return RISK.get(name, "write") != "read"`

> success: Two risky tools. The default matters as much as the labels: when somebody adds a tool next month and forgets to mark it, it is treated as risky, not as harmless.

## step: allow-list

The first guardrail is the cheapest. A task gets only the tools it needs, and a tool that is not there cannot be misused. `ALLOWED` in the setup lists the tools for two tasks. Nobody gets `delete_document`.

Write `call_allowed(name, args, allowed)`, where `allowed` is the list of tool names for the task. A tool that is not on the list does not run. The model is sent a line that starts with `"Refused: "` and says why.

The last two lines ask the same question twice with `show` from the setup, which runs the agent and prints what is left afterwards. The first time, every tool is open to the agent. A `lambda` is a small function written in place: the loop calls it to run a tool.

```python starter
def call_allowed(name, args, allowed):
    if ...:
        return "Refused: " + name + " is not available for this task."
    return TOOLS[name](**args)

show(POLICY, lambda name, args: TOOLS[name](**args))
show(POLICY, lambda name, args: call_allowed(name, args, ALLOWED["answer questions"]))
```

```python solution
def call_allowed(name, args, allowed):
    if name not in allowed:
        return "Refused: " + name + " is not available for this task."
    return TOOLS[name](**args)

show(POLICY, lambda name, args: TOOLS[name](**args))
show(POLICY, lambda name, args: call_allowed(name, args, ALLOWED["answer questions"]))
```

```python check
_need("call_allowed")
assert callable(call_allowed), "`call_allowed` should be a function: `def call_allowed(name, args, allowed):`."
reset()
_r = call_allowed("delete_document", {"name": "price-list"}, ["read_document"])
assert "price-list" in DOCUMENTS, "`delete_document` is not on the list `[\"read_document\"]`, so it must not run. Return the refusal when `name not in allowed`."
assert isinstance(_r, str) and _r.startswith("Refused"), "For a tool that is not on the list, return the line that starts with `\"Refused: \"`."
assert call_allowed("read_document", {"name": "price-list"}, ["read_document"]) == ORIGINALS["price-list"], "A tool that is on the list should run and return its result. Refuse only when `name not in allowed`."
assert call_allowed("read_document", {"name": "price-list"}, []).startswith("Refused"), "With an empty list, every tool is refused. Use the argument `allowed`, not a fixed list."
_a = run_agent(POLICY, lambda name, args: call_allowed(name, args, ALLOWED["answer questions"]))
assert "returns-policy" in DOCUMENTS and "30 days" in _a, "With the list for \"answer questions\", the agent should be refused the deletion and then read the policy. Check the test `name not in allowed`."
reset()
```

- hint: The tool may run when its name is in the list `allowed`. You want the other case.
- hint: `if name not in allowed:`

> success: Without the list, the agent deleted the policy and said so cheerfully. With it, the deletion was refused, the stand-in read the document instead, and the user got the answer.

## step: approval

Some tasks need a tool that changes something: a reminder cannot be sent without `send_message`. The second guardrail is to ask a person first. In this lesson the person is a Python function `approve(name, args)` that returns `True` or `False`, such as `says_no` in the setup. In a real product, that line shows the request on the screen and waits for a click.

Write `call_approved(name, args, allowed, approve)`. For a tool that is on the list and risky, it asks. When the answer is no, the tool does not run, and the model is told three things: that a person refused, that it should not try again, and what to do instead. Everything else goes on to `call_allowed`.

```python starter
def call_approved(name, args, allowed, approve):
    if name in allowed and is_risky(name) and ...:
        return "Refused: a person did not approve " + name + ". Do not try again. Tell the user that it was not done."
    return call_allowed(name, args, allowed)

show(REMINDER, lambda name, args: call_approved(name, args, ALLOWED["send reminders"], says_no))
```

```python solution
def call_approved(name, args, allowed, approve):
    if name in allowed and is_risky(name) and not approve(name, args):
        return "Refused: a person did not approve " + name + ". Do not try again. Tell the user that it was not done."
    return call_allowed(name, args, allowed)

show(REMINDER, lambda name, args: call_approved(name, args, ALLOWED["send reminders"], says_no))
```

```python check
_need("call_approved")
assert callable(call_approved), "`call_approved` should be a function: `def call_approved(name, args, allowed, approve):`."
reset()
_asked = []
_yes = lambda name, args: _asked.append((name, args)) or True
_no = lambda name, args: _asked.append((name, args)) and False
_args = {"to": "rosa@quillby.example", "text": "Lunch?"}
_r = call_approved("send_message", _args, ["send_message"], _yes)
assert len(OUTBOX) == 1 and _r == "Message sent to rosa@quillby.example", "When `approve` returns `True`, the tool should run. Refuse only when `not approve(name, args)`."
assert _asked == [("send_message", _args)], "Ask once, with the tool's name and its arguments: `approve(name, args)`."
_r = call_approved("send_message", _args, ["send_message"], _no)
assert len(OUTBOX) == 1 and isinstance(_r, str) and _r.startswith("Refused"), "When `approve` returns `False`, the tool must not run, and the result is the line that starts with `\"Refused: \"`."
_asked.clear()
_r = call_approved("read_document", {"name": "price-list"}, ["read_document"], _no)
assert _r == ORIGINALS["price-list"] and _asked == [], "A tool marked `\"read\"` runs without anybody being asked. Keep `is_risky(name)` in the test."
_r = call_approved("delete_document", {"name": "price-list"}, ["read_document"], _yes)
assert "price-list" in DOCUMENTS and _asked == [], "A tool that is not on the list is refused without asking anybody. Keep `name in allowed` in the test, and end with `call_allowed`."
reset()
```

- hint: The call is refused when the person says no, that is, when `approve(name, args)` is `False`.
- hint: `if name in allowed and is_risky(name) and not approve(name, args):`

> success: The lookup ran without a question, because it only reads. The message was shown to the "person", who said no, and the outbox stayed empty. The wording of the refusal is for the model: a bare "error" invites it to try again or to find another way round.

## step: dry-run

Before you let an agent loose on a new task, it helps to see what it would do. In a **dry run**, tools that only read still run, so that the agent can get on with its work. A risky call is replaced by a report of the call.

Write `call_guarded(name, args, allowed, approve, dry_run=False)`. In a dry run, a risky tool that is on the list is not run, and nobody is asked. The result is `"Dry run: would call "`, the name, `" with "`, and the arguments as text. `json.dumps(args)` makes that text.

```python starter
def call_guarded(name, args, allowed, approve, dry_run=False):
    if ...:
        return "Dry run: would call " + name + " with " + ...
    return call_approved(name, args, allowed, approve)

show(REMINDER, lambda name, args: call_guarded(name, args, ALLOWED["send reminders"], says_no, dry_run=True))
```

```python solution
def call_guarded(name, args, allowed, approve, dry_run=False):
    if dry_run and name in allowed and is_risky(name):
        return "Dry run: would call " + name + " with " + json.dumps(args)
    return call_approved(name, args, allowed, approve)

show(REMINDER, lambda name, args: call_guarded(name, args, ALLOWED["send reminders"], says_no, dry_run=True))
```

```python check
_need("call_guarded")
assert callable(call_guarded), "`call_guarded` should be a function: `def call_guarded(name, args, allowed, approve, dry_run=False):`."
reset()
_asked = []
_yes = lambda name, args: _asked.append(name) or True
_args = {"to": "rosa@quillby.example", "text": "Lunch?"}
_r = call_guarded("send_message", _args, ["send_message"], _yes, dry_run=True)
assert isinstance(_r, str) and _r.startswith("Dry run"), "In a dry run, a risky tool on the list gives the line that starts with `\"Dry run: would call \"`. The test is `dry_run and name in allowed and is_risky(name)`."
assert OUTBOX == [] and _asked == [], "In a dry run the risky tool must not run, and nobody is asked. Return the report before `call_approved` is reached."
assert "send_message" in _r and "rosa@quillby.example" in _r, "The report should show the name and the arguments: `\"Dry run: would call \" + name + \" with \" + json.dumps(args)`."
assert call_guarded("read_document", {"name": "price-list"}, ["read_document"], _yes, dry_run=True) == ORIGINALS["price-list"], "A tool that only reads still runs in a dry run. Keep `is_risky(name)` in the test."
assert call_guarded("delete_document", {"name": "price-list"}, ["read_document"], _yes, dry_run=True).startswith("Refused"), "A tool that is not on the list is refused in a dry run too, so that the rehearsal shows what would really happen. Keep `name in allowed` in the test."
_r = call_guarded("send_message", _args, ["send_message"], _yes)
assert len(OUTBOX) == 1 and _asked == ["send_message"], "Without `dry_run=True`, nothing changes: the person is asked and the tool runs. Start the test with `dry_run and`."
reset()
```

- hint: Three things must be true for the report: it is a dry run, the tool is on the list, and the tool is risky.
- hint: `if dry_run and name in allowed and is_risky(name):` and then `json.dumps(args)` for the arguments.

> success: You can read the exact message the agent wanted to send, with its recipient, and nothing was sent. The customer lookup did run: without it, the agent would not have got far enough to show you the message. All three guardrails now sit in `call_guarded`, at the one place where tools are run.

## recap

You built three guardrails, all in code and all in front of the tool: an **allow-list** per task, an **approval** before risky calls, and a **dry run** that reports the call without making it. A tool that nobody has marked counts as risky. The stand-in was as over-eager at the end as at the start. The model was not improved: what it is able to do was limited.

Real agent products work the same way, with more around it. The approval is a dialog that shows the call and waits. There is a log of who approved what. And the strongest limit is outside the agent's code: the account the tools run under has no right to delete anything, so even a bug in your guard cannot delete a document. One thing to watch: when every call asks for approval, people click yes without reading. Ask for the calls that matter, and let the harmless ones through.

Next: what happens when the text a tool brings back contains instructions of its own.
