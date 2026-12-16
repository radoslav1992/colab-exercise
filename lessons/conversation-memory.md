---
title: A conversation that remembers
summary: A model forgets everything between calls. Keep the history, trim it when it grows, and summarize what you drop.
minutes: 9
level: Intermediate
concepts: history, context window, trimming, summary
---

A language model has no memory. Every call stands alone: the model reads the list of messages you send, writes one reply, and keeps nothing. When a chat seems to remember what you said a minute ago, the program around the model has sent the whole conversation again.

In this lesson you build that memory for the support desk of Juniper Tea, a small tea shop: a history that grows with every turn, a way to cut it when it gets long, and a summary that keeps the facts a cut would lose.

As in the first track, a conversation is a list of `{"role": ..., "content": ...}` dictionaries, and `model(messages)` returns the reply as a string. The `model` below is a stand-in: a short function with fixed rules, written for this lesson so that it runs in your browser. A real agent calls a real language model at that line, and nothing else in your code changes. Like a real model, the stand-in knows only what is in the messages it is given. To keep the lesson about memory, it knows the shop's orders without a tool. `summarize` is a stand-in too, for a second model call that sums up old messages.

```python setup
import re

# Juniper Tea, a small tea shop.
ORDERS = {
    "A102": {"item": "three tins of green tea", "arrives": "Thursday"},
    "A215": {"item": "a cast-iron teapot", "arrives": "Monday"},
}
FAQ = {
    "teapot": "Yes, we sell two teapots: one of cast iron and one of glass.",
    "sunday": "The shop is closed on Sunday.",
    "norway": "Yes, we ship to Norway. It takes five days.",
}
SYSTEM = "You are the support helper of Juniper Tea, a small tea shop. Answer in one sentence."

def model(messages):
    """A stand-in for a language model. It knows only what is in `messages`."""
    everything = " ".join(m["content"] for m in messages)
    question = messages[-1]["content"].lower()
    numbers = re.findall(r"A\d{3}", everything)
    name = re.search(r"name is (\w+)", everything)
    if "what is my name" in question:
        if name:
            return f"Your name is {name.group(1)}."
        return "I do not know your name."
    if "arrive" in question or "what is in" in question:
        if not numbers:
            return "Which order do you mean? Please give me the order number."
        number = numbers[-1]
        if number not in ORDERS:
            return f"I cannot find order {number}."
        if "arrive" in question:
            return f"Order {number} arrives on {ORDERS[number]['arrives']}."
        return f"Order {number} is {ORDERS[number]['item']}."
    for word, answer in FAQ.items():
        if word in question:
            return answer
    return "Thank you. Is there anything else I can help with?"

def summarize(messages):
    """A stand-in for a second model call that sums up old messages in one line."""
    text = " ".join(m["content"] for m in messages)
    facts = []
    name = re.search(r"name is (\w+)", text)
    if name:
        facts.append(f"the customer's name is {name.group(1)}")
    numbers = list(dict.fromkeys(re.findall(r"A\d{3}", text)))
    if numbers:
        facts.append("they asked about order " + " and ".join(numbers))
    return "Summary of the earlier conversation: " + ("; ".join(facts) or "nothing to keep") + "."

# A conversation with a customer from this morning.
earlier = [
    {"role": "system", "content": SYSTEM},
    {"role": "user", "content": "Hello, my name is Dana. When does order A102 arrive?"},
    {"role": "assistant", "content": "Order A102 arrives on Thursday."},
    {"role": "user", "content": "Do you sell teapots as well?"},
    {"role": "assistant", "content": "Yes, we sell two teapots: one of cast iron and one of glass."},
    {"role": "user", "content": "Do you ship to Norway?"},
    {"role": "assistant", "content": "Yes, we ship to Norway. It takes five days."},
    {"role": "user", "content": "Are you open on Sunday?"},
    {"role": "assistant", "content": "The shop is closed on Sunday."},
]
```

## step: forgetful

Start with the problem. Write `ask_alone(text)`: it sends the model a new conversation of two messages, the system message with the content `SYSTEM` and the user's message with the content `text`, and returns the reply.

The starter then asks two questions, one after the other.

```python starter
def ask_alone(text):
    messages = [
        {"role": "system", "content": SYSTEM},
        ...,
    ]
    return ...

print(ask_alone("When does order A102 arrive?"))
print(ask_alone("And what is in it?"))
```

```python solution
def ask_alone(text):
    messages = [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": text},
    ]
    return model(messages)

print(ask_alone("When does order A102 arrive?"))
print(ask_alone("And what is in it?"))
```

```python check
_need("ask_alone")
assert callable(ask_alone), "`ask_alone` should be a function: `def ask_alone(text):`."
_seen = []
_real = model
def model(messages):
    _seen.append(messages)
    return _real(messages)
try:
    _r = ask_alone("When does order A215 arrive?")
finally:
    model = _real
assert isinstance(_r, str), "`ask_alone` should return the model's reply, a string: `return model(messages)`."
assert len(_seen) == 1, "`ask_alone` should call `model` once, with the list `messages`."
_m = _seen[0]
assert isinstance(_m, list) and len(_m) == 2 and all(isinstance(m, dict) for m in _m), "Send the model a list of two dictionaries: the system message and the user's message."
assert _m[0] == {"role": "system", "content": SYSTEM}, "The first message should stay as in the starter: `{\"role\": \"system\", \"content\": SYSTEM}`."
assert _m[1] == {"role": "user", "content": "When does order A215 arrive?"}, "The second message should be `{\"role\": \"user\", \"content\": text}`. It should work for any text, not for one question only."
assert _r == "Order A215 arrives on Monday.", "`ask_alone` should return what the model replies to these two messages: `return model(messages)`."
```

- hint: The second message is a dictionary with the role `"user"` and `text` as its content.
- hint: `{"role": "user", "content": text},` and then `return model(messages)`

> success: The first answer is right. The second question only makes sense after the first, and the model never saw the first, so it asks which order you mean.

## step: history

The cure is to keep the conversation in one list and to send all of it every time.

Write `chat(history, text)`. It adds the user's message to `history`, calls the model with the whole list, adds the reply as an `assistant` message, and returns the reply. `history.append(...)` changes the list itself, so the next call finds everything in it.

```python starter
history = [{"role": "system", "content": SYSTEM}]

def chat(history, text):
    ...
    reply = model(history)
    ...
    return reply

print(chat(history, "When does order A102 arrive?"))
print(chat(history, "And what is in it?"))
print(len(history), "messages")
```

```python solution
history = [{"role": "system", "content": SYSTEM}]

def chat(history, text):
    history.append({"role": "user", "content": text})
    reply = model(history)
    history.append({"role": "assistant", "content": reply})
    return reply

print(chat(history, "When does order A102 arrive?"))
print(chat(history, "And what is in it?"))
print(len(history), "messages")
```

```python check
_need("chat", "history")
assert callable(chat), "`chat` should be a function: `def chat(history, text):`."
_h = [{"role": "system", "content": "Be brief."}]
_r1 = chat(_h, "When does order A215 arrive?")
assert isinstance(_r1, str), "`chat` should return the model's reply. Keep `return reply` from the starter."
assert len(_h) == 3, "After one call the list should hold three messages: system, user, assistant. Append the user's message before the call to `model` and the reply after it."
assert _h[1] == {"role": "user", "content": "When does order A215 arrive?"}, "Before calling the model, append the user's message: `history.append({\"role\": \"user\", \"content\": text})`."
assert _r1 == "Order A215 arrives on Monday.", "The model should see the user's message. Append it BEFORE the line `reply = model(history)`."
assert _h[2] == {"role": "assistant", "content": _r1}, "After calling the model, append its reply: `history.append({\"role\": \"assistant\", \"content\": reply})`."
_r2 = chat(_h, "And what is in it?")
assert len(_h) == 5 and "teapot" in _r2, "A second call should add two more messages to the same list, and the model should find the order number from the first turn in it."
assert isinstance(history, list) and history and history[0] == {"role": "system", "content": SYSTEM}, "Keep the first line of the starter: `history` starts with the system message."
```

- hint: Two appends: the user's message before the model is called, the model's reply after.
- hint: `history.append({"role": "user", "content": text})` and `history.append({"role": "assistant", "content": reply})`

> success: "Order A102 is three tins of green tea." The model still has no memory. Your list has, and the model reads all five messages of it again on every call.

## step: trim

The list grows by two messages per turn, and all of it is sent on every call. That cannot go on. A model reads only a limited amount of text per call, its **context window**, and a longer conversation costs more and takes longer.

The cheapest cure is to send only the newest messages. Write `trim(messages, keep)`: it returns a new list with the system message, `messages[0]`, followed by the last `keep` of the other messages. A slice with a negative start counts from the end: `[1, 2, 3, 4, 5][-2:]` is `[4, 5]`.

`earlier` is this morning's conversation with a customer: 9 messages.

```python starter
def trim(messages, keep):
    rest = messages[1:]
    return ...

short = trim(earlier, 4)
print(len(earlier), "messages before,", len(short), "after")
question = {"role": "user", "content": "Remind me: when does my order arrive?"}
print(model(short + [question]))
```

```python solution
def trim(messages, keep):
    rest = messages[1:]
    return [messages[0]] + rest[-keep:]

short = trim(earlier, 4)
print(len(earlier), "messages before,", len(short), "after")
question = {"role": "user", "content": "Remind me: when does my order arrive?"}
print(model(short + [question]))
```

```python check
_need("trim", "short", "question")
assert callable(trim), "`trim` should be a function: `def trim(messages, keep):`."
_m = [{"role": "system", "content": "S"}] + [{"role": "user" if i % 2 == 0 else "assistant", "content": "m" + str(i)} for i in range(6)]
_t = trim(_m, 2)
assert isinstance(_t, list), "`trim` should return a list: `[messages[0]] + rest[-keep:]`."
assert _t and _t[0] == _m[0], "The first message of the result should be the system message, `messages[0]`."
assert len(_t) == 3, "`trim(messages, 2)` should return 3 messages: the system message and the last 2 of the others. Use `[messages[0]] + rest[-keep:]`."
assert _t[1:] == _m[-2:], "After the system message come the LAST `keep` messages, in their order: `rest[-keep:]`."
assert trim(_m[:3], 4) == _m[:3], "When there are fewer than `keep` other messages, return them all, with the system message once. Slice `rest`, not `messages`."
assert len(_m) == 7, "`trim` should return a new list and leave the list it was given as it is."
assert short == [earlier[0]] + earlier[-4:], "`short` should be `trim(earlier, 4)`: the system message and the last four messages of `earlier`."
```

- hint: `rest[-keep:]` is the last `keep` messages of `rest`. Put the system message in front of them.
- hint: `return [messages[0]] + rest[-keep:]`

> success: Five messages go to the model now. But the order number was in one of the four that were cut, so the model has to ask again. Trimming is cheap, and it forgets.

## step: compact

To keep what matters, replace the old messages with a short **summary** before you drop them. `summarize(old)` returns one line about a list of messages. In a real agent that is a second call to the model, with a prompt such as "Sum up this conversation. Keep names, numbers and decisions."

Write `compact(messages, keep)`. When there is nothing to drop, it returns the messages as they are. Otherwise it returns the system message, then one new message with the role `"system"` whose content is the summary of the dropped messages, then the last `keep` messages. The dropped messages are `messages[1:-keep]`: everything between the first message and the last `keep`.

```python starter
def compact(messages, keep):
    if len(messages) <= keep + 1:
        return list(messages)
    old = ...
    summary = {"role": "system", "content": ...}
    return [messages[0], summary] + messages[-keep:]

compacted = compact(earlier, 4)
print(compacted[1]["content"])
print(len(compacted), "messages")
print(model(compacted + [question]))
```

```python solution
def compact(messages, keep):
    if len(messages) <= keep + 1:
        return list(messages)
    old = messages[1:-keep]
    summary = {"role": "system", "content": summarize(old)}
    return [messages[0], summary] + messages[-keep:]

compacted = compact(earlier, 4)
print(compacted[1]["content"])
print(len(compacted), "messages")
print(model(compacted + [question]))
```

```python check
_need("compact", "compacted")
assert callable(compact), "`compact` should be a function: `def compact(messages, keep):`."
_m = [
    {"role": "system", "content": "You help the customers of a shop. Your name is Juno."},
    {"role": "user", "content": "My name is Omar. I ask about order A215."},
    {"role": "assistant", "content": "Thank you."},
    {"role": "user", "content": "Do you ship to Norway?"},
    {"role": "assistant", "content": "Yes."},
    {"role": "user", "content": "Good."},
    {"role": "assistant", "content": "Anything else?"},
]
_c = compact(_m, 2)
assert isinstance(_c, list) and len(_c) == 4, "`compact(messages, 2)` on 7 messages should return 4: the system message, the summary, and the last 2. Keep the `return` line of the starter."
assert _c[0] == _m[0] and _c[2:] == _m[-2:], "The result should start with the system message and end with the last `keep` messages, unchanged."
assert isinstance(_c[1], dict) and _c[1].get("role") == "system" and isinstance(_c[1].get("content"), str), "The second message should be the summary: `{\"role\": \"system\", \"content\": summarize(old)}`."
assert _c[1]["content"] == summarize(_m[1:-2]), "The summary should cover exactly the dropped messages, without the system message and without the last `keep`: `old = messages[1:-keep]`, then `summarize(old)`."
assert compact(_m[:3], 2) == _m[:3], "When at most `keep` messages follow the system message, nothing is dropped. Keep the first two lines of the function from the starter."
assert len(_m) == 7, "`compact` should return a new list and leave the list it was given as it is."
assert compacted == compact(earlier, 4), "`compacted` should be `compact(earlier, 4)`."
```

- hint: The messages to sum up are `messages[1:-keep]`. Hand them to `summarize`.
- hint: `old = messages[1:-keep]` and `summary = {"role": "system", "content": summarize(old)}`

> success: Six messages: one more than after trimming, and that one line holds the name and the order number. The model answers "Thursday" again.

## step: session

Put the pieces into one object, so that every customer gets a memory of their own. A `Session` holds the messages of one conversation. Its method `send(text)` does what `chat` did, with one addition: before the model is called, a list that has grown past `limit` messages is replaced by `compact(self.messages, self.keep)`.

Compact only past the limit, not on every turn: each summary is one more call to a model.

```python starter
class Session:
    def __init__(self, system, keep=4, limit=8):
        self.messages = [{"role": "system", "content": system}]
        self.keep = keep
        self.limit = limit

    def send(self, text):
        self.messages.append({"role": "user", "content": text})
        if ...:
            self.messages = ...
        reply = model(self.messages)
        self.messages.append({"role": "assistant", "content": reply})
        return reply

session = Session(SYSTEM)
texts = [
    "Hello, my name is Dana. When does order A102 arrive?",
    "Do you sell teapots as well?",
    "Do you ship to Norway?",
    "Are you open on Sunday?",
    "And what is in my order?",
    "What is my name?",
]
for text in texts:
    reply = session.send(text)
    print(len(session.messages), "|", reply)
```

```python solution
class Session:
    def __init__(self, system, keep=4, limit=8):
        self.messages = [{"role": "system", "content": system}]
        self.keep = keep
        self.limit = limit

    def send(self, text):
        self.messages.append({"role": "user", "content": text})
        if len(self.messages) > self.limit:
            self.messages = compact(self.messages, self.keep)
        reply = model(self.messages)
        self.messages.append({"role": "assistant", "content": reply})
        return reply

session = Session(SYSTEM)
texts = [
    "Hello, my name is Dana. When does order A102 arrive?",
    "Do you sell teapots as well?",
    "Do you ship to Norway?",
    "Are you open on Sunday?",
    "And what is in my order?",
    "What is my name?",
]
for text in texts:
    reply = session.send(text)
    print(len(session.messages), "|", reply)
```

```python check
_need("Session", "session")
assert isinstance(Session, type), "`Session` should be a class: keep `class Session:` from the starter."
_s = Session("Be brief.", keep=2, limit=4)
_s.send("My name is Omar. I ask about order A215.")
for _text in ["Do you ship to Norway?", "Are you open on Sunday?", "Do you sell teapots?"]:
    _s.send(_text)
_r = _s.send("When does it arrive?")
assert isinstance(_s.messages, list) and len(_s.messages) <= 5, "With `limit=4` the list should never stay longer than 5 messages. When `len(self.messages) > self.limit`, replace it: `self.messages = compact(self.messages, self.keep)`."
assert _s.messages[0] == {"role": "system", "content": "Be brief."}, "The first message of a session should stay its system message. Use `compact`, which keeps it."
assert _r == "Order A215 arrives on Monday.", "After five turns the session should still know the order number from the first turn. Shorten the list with `compact`, not with `trim`."
assert _s.messages[-1] == {"role": "assistant", "content": _r}, "Keep the last lines of `send` from the starter: the reply is appended and returned."
_t = Session("Be brief.", keep=2, limit=100)
for _text in ["Do you ship to Norway?", "Are you open on Sunday?", "Do you sell teapots?"]:
    _t.send(_text)
assert len(_t.messages) == 7, "Below the limit nothing should be compacted: three turns with `limit=100` leave 7 messages. Test `len(self.messages) > self.limit` first."
assert "Which order" in _t.send("When does it arrive?"), "Two sessions should not share their messages. Keep `__init__` from the starter."
assert isinstance(session, Session) and len(session.messages) <= 9, "`session` should be a `Session` that has compacted its messages along the way. Run the loop of the starter with your class."
```

- hint: The test is whether the list is longer than `self.limit`. If it is, `compact` returns the shorter list.
- hint: `if len(self.messages) > self.limit:` and `self.messages = compact(self.messages, self.keep)`

> success: The count climbs to 9, falls to 7 when the old messages become a summary, and the last two answers are still right: the order number and the name are in the summary.

## recap

You gave a model the memory it does not have:

- a **history**: one list that grows with every turn and is sent again on every call;
- `trim`, which keeps the system message and the newest messages, and forgets the rest;
- `compact`, which puts a **summary** where the old messages were;
- a `Session`, one per conversation, which compacts when the list passes a limit.

Real systems differ in three ways. They count tokens, not messages, because one long message can fill the context window alone. The summary is written by a model, and it can leave out or bend a fact: whatever is not in the summary is gone. And when tools are involved, a cut must never separate a tool request from its result.

All of this memory ends with the conversation. Next: notes that outlast it, which the agent writes and reads with tools.
