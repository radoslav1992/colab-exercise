---
title: Notes that outlast the conversation
summary: Give the agent two tools for writing and reading notes, so that a fact from one conversation is there in the next.
minutes: 9
level: Intermediate
concepts: long-term memory, note tools, state, system message
---

The history from the last lesson lives as long as one conversation. When the customer writes again next week, the support helper starts with a new, empty list of messages, and everything she said is gone.

For memory that lasts, the agent needs a place outside the conversation and a way to use it. You give it both: a dictionary of **notes**, and two tools, `save_note` and `read_note`. The agent decides when to write a note and when to look one up. Then you put the notes into the system message, so that a new conversation starts with them, and you save them as text, so that they survive when the program stops.

The setup has what the first track built: `parse_reply`, and the loop `run_agent(messages)`, which calls the model, runs the tool it asks for from the dictionary `TOOLS`, appends the result, and repeats until the model answers in plain text. The shop is Juniper Tea again. `model` is a stand-in: fixed rules that react to the messages, written for this lesson so that it runs in your browser. A real agent calls a real language model at that line, and nothing else in your code changes.

```python setup
import json
import re

SYSTEM = ("You are the support helper of Juniper Tea, a small tea shop. Your tools: "
          "save_note(key, value) keeps a fact about the customer, read_note(key) reads it back.")
NOTES = {}
TOOLS = {}

def parse_reply(text):
    """("tool", name, args) for a tool request, ("answer", text) for anything else."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = None
    if isinstance(data, dict) and "tool" in data:
        return ("tool", data["tool"], data.get("args", {}))
    return ("answer", text)

def run_agent(messages, max_steps=5):
    """The loop from the first track: call the model, run the tool it asks for, repeat."""
    for _ in range(max_steps):
        reply = model(messages)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return reply
        name, args = parsed[1], parsed[2]
        if name not in TOOLS:
            result = f"Error: unknown tool {name}"
        else:
            try:
                result = TOOLS[name](**args)
            except Exception as error:
                result = f"Error: {error}"
        messages.append({"role": "tool", "content": result})
    return "Stopped: too many steps."

def model(messages):
    """A stand-in for a language model that has been told about the two note tools."""
    last = messages[-1]
    if last["role"] == "tool":
        request = json.loads(messages[-2]["content"])
        key = request["args"]["key"]
        if last["content"].startswith("Error"):
            return "Sorry, that did not work. " + last["content"]
        if request["tool"] == "save_note":
            return f"I will remember that your {key} is {request['args']['value']}."
        if last["content"].startswith("No note"):
            return f"I do not know your {key} yet."
        return f"Your {key} is {last['content']}."
    asked = re.search(r"[Ww]hat is my ([\w ]+)\?", last["content"])
    told = re.search(r"[Mm]y ([\w ]+?) is ([\w ]+)", last["content"])
    if asked:
        key = asked.group(1)
        listed = re.search(f"^- {key}: (.+)$", messages[0]["content"], re.MULTILINE)
        if listed:
            return f"Your {key} is {listed.group(1)}."
        return json.dumps({"tool": "read_note", "args": {"key": key}})
    if told:
        return json.dumps({"tool": "save_note", "args": {"key": told.group(1), "value": told.group(2)}})
    return "How can I help you?"
```

## step: note-tools

A tool is a function that takes keyword arguments and returns a string. Write the two note tools on top of the dictionary `NOTES`:

- `save_note(key, value)` stores `value` under `key` and returns a short confirmation.
- `read_note(key)` returns the stored value. For a key that is not there, it does not fail. It returns the sentence `"No note called <key>."`, because the model has to read the result either way.

Then register both in `TOOLS` under their names, so that the loop can find them.

```python starter
def save_note(key, value):
    ...
    return f"Saved {key}."

def read_note(key):
    if key not in NOTES:
        return ...
    return NOTES[key]

TOOLS["save_note"] = save_note
TOOLS["read_note"] = ...

print(save_note("city", "Bergen"))
print(read_note("city"))
print(read_note("cup size"))
NOTES.clear()  # the agent starts with no notes
```

```python solution
def save_note(key, value):
    NOTES[key] = value
    return f"Saved {key}."

def read_note(key):
    if key not in NOTES:
        return f"No note called {key}."
    return NOTES[key]

TOOLS["save_note"] = save_note
TOOLS["read_note"] = read_note

print(save_note("city", "Bergen"))
print(read_note("city"))
print(read_note("cup size"))
NOTES.clear()  # the agent starts with no notes
```

```python check
_need("save_note", "read_note")
assert callable(save_note) and callable(read_note), "`save_note` and `read_note` should both be functions."
_backup = dict(NOTES)
try:
    _r = save_note(key="pet", value="a cat")
    assert NOTES.get("pet") == "a cat", "`save_note` should store the value in the dictionary: `NOTES[key] = value`."
    assert isinstance(_r, str), "`save_note` should return a string, as every tool does. Keep the `return` line of the starter."
    assert read_note(key="pet") == "a cat", "`read_note(key)` should return the stored value: `return NOTES[key]`."
    try:
        _missing = read_note(key="shoe size")
    except KeyError:
        _missing = None
    assert isinstance(_missing, str) and _missing.startswith("No note"), "For a key that is not in `NOTES`, `read_note` should return a sentence, not fail: `return f\"No note called {key}.\"`"
    assert "shoe size" in _missing, "The sentence should name the key that was asked for: `f\"No note called {key}.\"`"
finally:
    NOTES.clear()
    NOTES.update(_backup)
assert TOOLS.get("save_note") is save_note, "Register the first tool under its name: `TOOLS[\"save_note\"] = save_note`."
assert TOOLS.get("read_note") is read_note, "Register the second tool under its name: `TOOLS[\"read_note\"] = read_note`."
```

- hint: Storing is `NOTES[key] = value`. The sentence for a missing key is `f"No note called {key}."`
- hint: The last gap is the function itself, without brackets: `TOOLS["read_note"] = read_note`

> success: Two ordinary functions and a dictionary. Nothing about them is special, except that the model can now ask for them by name.

## step: remember

Now let the agent use the tools. One conversation is a new list with the system message and the user's message, handed to `run_agent`.

Write `new_conversation(text, system=SYSTEM)`. It returns two things: the agent's answer, and the list of messages, so that you can look at what happened. Then the customer tells the helper something worth keeping.

```python starter
def new_conversation(text, system=SYSTEM):
    messages = [
        {"role": "system", "content": system},
        ...,
    ]
    answer = ...
    return answer, messages

answer, first = new_conversation("My favorite tea is oolong.")
print(answer)
print(NOTES)
```

```python solution
def new_conversation(text, system=SYSTEM):
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": text},
    ]
    answer = run_agent(messages)
    return answer, messages

answer, first = new_conversation("My favorite tea is oolong.")
print(answer)
print(NOTES)
```

```python check
_need("new_conversation", "first")
assert callable(new_conversation), "`new_conversation` should be a function."
_backup = dict(NOTES)
try:
    _out = new_conversation("My city is Bergen.")
    assert isinstance(_out, tuple) and len(_out) == 2, "`new_conversation` should return two things. Keep `return answer, messages` from the starter."
    _a, _m = _out
    assert isinstance(_m, list) and len(_m) >= 2 and _m[0] == {"role": "system", "content": SYSTEM}, "The conversation should start with the system message, as in the starter."
    assert _m[1] == {"role": "user", "content": "My city is Bergen."}, "The second message should be the user's: `{\"role\": \"user\", \"content\": text}`."
    assert isinstance(_a, str), "`answer` should be what the loop returns: `answer = run_agent(messages)`."
    assert NOTES.get("city") == "Bergen", "After `new_conversation(\"My city is Bergen.\")` there should be a note `city`. Run the loop on the messages: `answer = run_agent(messages)`."
    assert _a == "I will remember that your city is Bergen.", "`answer` should be the agent's final answer: `answer = run_agent(messages)`."
    assert new_conversation("Hello", "Be brief.")[1][0]["content"] == "Be brief.", "Use the argument `system` for the system message, as in the starter."
finally:
    NOTES.clear()
    NOTES.update(_backup)
assert NOTES.get("favorite tea") == "oolong", "Run the conversation of the starter: `new_conversation(\"My favorite tea is oolong.\")`. Afterwards `NOTES` should hold the note `favorite tea`."
assert isinstance(first, list) and any(isinstance(m, dict) and m.get("role") == "tool" for m in first), "`first` should be the messages of that conversation, with the tool result in them."
```

- hint: The second message has the role `"user"` and `text` as its content. The loop is `run_agent(messages)`.
- hint: `{"role": "user", "content": text},` and `answer = run_agent(messages)`

> success: You never called `save_note`. The model asked for it, the loop ran it, and the fact is now in `NOTES`, outside any conversation.

## step: fresh-conversation

A week later the customer writes again. That is a new conversation: a new list of messages, in which the word "oolong" does not appear. The notes are still there.

To see what the agent does, write `tool_calls(messages)`: it returns the names of the tools that were requested in a conversation, in order. Go through the `assistant` messages with `parse_reply`, which returns `("tool", name, args)` for a tool request and `("answer", text)` for anything else.

```python starter
def tool_calls(messages):
    names = []
    for message in messages:
        if message["role"] == "assistant":
            parsed = parse_reply(message["content"])
            if ...:
                names.append(...)
    return names

answer, second = new_conversation("What is my favorite tea?")
print(answer)
print(tool_calls(second))
print(len(second), "messages")
```

```python solution
def tool_calls(messages):
    names = []
    for message in messages:
        if message["role"] == "assistant":
            parsed = parse_reply(message["content"])
            if parsed[0] == "tool":
                names.append(parsed[1])
    return names

answer, second = new_conversation("What is my favorite tea?")
print(answer)
print(tool_calls(second))
print(len(second), "messages")
```

```python check
_need("tool_calls", "second")
assert callable(tool_calls), "`tool_calls` should be a function."
_m = [
    {"role": "system", "content": "S"},
    {"role": "user", "content": json.dumps({"tool": "not_a_request", "args": {}})},
    {"role": "assistant", "content": json.dumps({"tool": "save_note", "args": {"key": "a", "value": "b"}})},
    {"role": "tool", "content": "Saved a."},
    {"role": "assistant", "content": json.dumps({"tool": "read_note", "args": {"key": "a"}})},
    {"role": "tool", "content": "b"},
    {"role": "assistant", "content": "Done."},
]
_names = tool_calls(_m)
assert isinstance(_names, list), "`tool_calls` should return the list `names`."
assert _names == ["save_note", "read_note"], "For a conversation with a `save_note` request and then a `read_note` request, the result should be `[\"save_note\", \"read_note\"]`. A reply is a request when `parsed[0] == \"tool\"`, and its name is `parsed[1]`."
assert tool_calls(_m[:2]) == [], "A conversation without tool requests should give an empty list."
assert isinstance(second, list) and len(second) >= 2 and all(isinstance(m, dict) for m in second), "`second` should be the messages of the second conversation. Keep the lines of the starter."
assert "oolong" not in second[0].get("content", "") + second[1].get("content", ""), "The second conversation should start fresh: `new_conversation(\"What is my favorite tea?\")`."
assert tool_calls(second) == ["read_note"], "In the second conversation the agent should ask for `read_note` once. Run `new_conversation(\"What is my favorite tea?\")` as in the starter."
```

- hint: `parsed[0]` is `"tool"` or `"answer"`. For a tool request, `parsed[1]` is the name of the tool.
- hint: `if parsed[0] == "tool":` and `names.append(parsed[1])`

> success: Five messages: the system message, the question, a `read_note` request, its result, and the answer. The fact came from `NOTES`. It was never in this conversation.

## step: notes-in-system

Looking a note up costs one more round with the model. The model also has to guess that a note exists, and under which key. When there are only a few notes, it is easier to hand them all over at the start.

Write `system_with_notes()`: it returns `SYSTEM`, then a heading, then one line for each note in the form `- key: value`.

```python starter
def system_with_notes():
    lines = [SYSTEM, "Notes from earlier conversations:"]
    for key, value in NOTES.items():
        ...
    return "\n".join(lines)

print(system_with_notes())
answer, third = new_conversation("What is my favorite tea?", system_with_notes())
print(answer)
print(tool_calls(third), len(third), "messages")
```

```python solution
def system_with_notes():
    lines = [SYSTEM, "Notes from earlier conversations:"]
    for key, value in NOTES.items():
        lines.append(f"- {key}: {value}")
    return "\n".join(lines)

print(system_with_notes())
answer, third = new_conversation("What is my favorite tea?", system_with_notes())
print(answer)
print(tool_calls(third), len(third), "messages")
```

```python check
_need("system_with_notes", "third")
assert callable(system_with_notes), "`system_with_notes` should be a function."
_backup = dict(NOTES)
try:
    NOTES.clear()
    NOTES.update({"city": "Bergen", "cup size": "large"})
    _s = system_with_notes()
    assert isinstance(_s, str) and _s.startswith(SYSTEM), "`system_with_notes()` should return one string that starts with `SYSTEM`. Keep the first and the last line of the function."
    _lines = _s.splitlines()
    assert "- city: Bergen" in _lines and "- cup size: large" in _lines, "Every note should get a line of its own, such as `- city: Bergen`. Inside the loop: `lines.append(f\"- {key}: {value}\")`."
    assert len(_lines) == 4, "With two notes the text should have four lines: `SYSTEM`, the heading, and one line per note."
finally:
    NOTES.clear()
    NOTES.update(_backup)
assert isinstance(third, list) and third and isinstance(third[0], dict) and "- favorite tea: oolong" in str(third[0].get("content")).splitlines(), "Start the third conversation with the notes in its system message: `new_conversation(\"What is my favorite tea?\", system_with_notes())`."
assert tool_calls(third) == [], "With the note in the system message, the agent should need no tool in the third conversation."
```

- hint: Inside the loop, add one string to `lines`, made from `key` and `value`.
- hint: `lines.append(f"- {key}: {value}")`

> success: Three messages and no tool call: the model read the note in its system message. The price is that every note is sent on every call. That works for a handful of notes, not for thousands.

## step: persist

`NOTES` is a dictionary in the memory of a running program. When the program stops, it is gone, like the conversation. Memory that lasts has to be written somewhere that lasts: a file or a database.

What gets written is text. `json.dumps(NOTES)` turns the dictionary into text, and `json.loads(text)` turns the text back. A lesson in the browser has no files, so here a string stands in for the file.

Write `export_notes()`, which returns the notes as JSON text, and finish `import_notes(text)`, which puts them back. It changes the dictionary in place, with `clear` and `update`, because the tools use that same dictionary.

```python starter
def export_notes():
    return ...

def import_notes(text):
    NOTES.clear()
    NOTES.update(...)

save_note("favorite tea", "oolong")  # as the agent did in the first conversation
saved = export_notes()
print("saved:", saved)
NOTES.clear()  # the program stops, and its memory is empty
print(new_conversation("What is my favorite tea?")[0])
import_notes(saved)  # the program starts again and reads the text
print(new_conversation("What is my favorite tea?")[0])
```

```python solution
def export_notes():
    return json.dumps(NOTES)

def import_notes(text):
    NOTES.clear()
    NOTES.update(json.loads(text))

save_note("favorite tea", "oolong")  # as the agent did in the first conversation
saved = export_notes()
print("saved:", saved)
NOTES.clear()  # the program stops, and its memory is empty
print(new_conversation("What is my favorite tea?")[0])
import_notes(saved)  # the program starts again and reads the text
print(new_conversation("What is my favorite tea?")[0])
```

```python check
_need("export_notes", "import_notes", "saved")
assert callable(export_notes) and callable(import_notes), "`export_notes` and `import_notes` should both be functions."
_backup = dict(NOTES)
try:
    NOTES.clear()
    NOTES.update({"city": "Bergen"})
    _t = export_notes()
    assert isinstance(_t, str), "`export_notes` should return text: `return json.dumps(NOTES)`."
    try:
        _d = json.loads(_t)
    except ValueError:
        _d = None
    assert _d == {"city": "Bergen"}, "The text should be the notes as JSON, so that `json.loads` gives the dictionary back: `return json.dumps(NOTES)`."
    import_notes(json.dumps({"pet": "a cat", "cup size": "large"}))
    assert NOTES == {"pet": "a cat", "cup size": "large"}, "After `import_notes(text)`, `NOTES` should hold exactly the notes in the text: `NOTES.update(json.loads(text))`, after the `NOTES.clear()` of the starter."
    assert read_note("pet") == "a cat", "The tools should see the notes that were read. Change `NOTES` in place: `NOTES.clear()`, then `NOTES.update(json.loads(text))`."
finally:
    NOTES.clear()
    NOTES.update(_backup)
assert isinstance(saved, str) and "oolong" in saved, "`saved` should be the text from `export_notes()`, with the note about oolong in it. Keep the lines of the starter."
assert NOTES.get("favorite tea") == "oolong", "At the end the notes should be back in `NOTES`. Keep the line `import_notes(saved)` of the starter."
```

- hint: `json.dumps(NOTES)` is the way out, and `json.loads(text)` is the way back.
- hint: `return json.dumps(NOTES)` and `NOTES.update(json.loads(text))`

> success: With empty notes the agent does not know the tea. After reading one line of text it does. Write that line to a file and the memory survives a restart.

## recap

You gave an agent a memory that outlasts its conversations:

- two tools, `save_note` and `read_note`, on top of a dictionary, and the agent decides when to use them;
- a fresh conversation that finds a fact from an old one;
- the notes in the system message, when there are few of them;
- the notes as JSON text, ready for a file or a database.

A real system keeps the notes of every customer apart, in a database. With many notes it does not list them all: it searches for the few that fit the question, which is what the retrieval lessons are about. And it is careful about what gets written. A wrong note is repeated in every later conversation, and a note can carry text that somebody planted there on purpose.

Next: an agent that writes down what it thinks before it acts, so that you can read why it did what it did.
