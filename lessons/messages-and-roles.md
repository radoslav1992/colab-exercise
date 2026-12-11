---
title: Messages and roles
summary: A chat model reads the whole conversation every time. Build the list of messages, and send it again with every question.
minutes: 8
level: Beginner
concepts: messages, roles, system message, history
---

A language model continues a text, one token at a time. A **chat model** is a language model that continues a conversation: a program sends it the conversation so far, and the model returns the next message.

The conversation is a list of **messages**. Each message is a dictionary with a `"role"`, which says who is speaking, and a `"content"`, which is what they say. There are three roles: `system` for the instructions of the programmer, `user` for the person who asks, and `assistant` for the replies of the model.

In this track you work at the help desk of Larkspur Tea, a small online tea shop made up for these lessons. No real model can be called from this page, so the setup defines a **stand-in**: `model(messages)` is an ordinary Python function, written for this lesson, that follows a few fixed rules and returns a string the way a chat model would. A real program calls a real language model at that line, and nothing else in your code changes.

```python setup
import re

rules = 'You are the help desk of Larkspur Tea, an online tea shop. End every reply with "Kind regards, Larkspur Tea."'
question = "Hi, my name is Dana. My order A1042 has not arrived."


def model(messages):
    """A stand-in for a chat model, written for this lesson. It follows fixed rules.
    Like a real model, it knows nothing but the messages it is given."""
    system = " ".join(m["content"] for m in messages if m["role"] == "system")
    asked = [m["content"] for m in messages if m["role"] == "user"]
    said = " ".join(asked)  # everything the user has written so far
    name = re.search(r"my name is (\w+)", said, re.IGNORECASE)
    order = re.search(r"\b[A-Z]\d{4}\b", said)
    last = asked[-1].lower() if asked else ""
    if "what is my name" in last:
        answer = f"Your name is {name.group(1)}." if name else "I do not know your name."
    elif "which order" in last:
        answer = f"You asked about order {order.group(0)}." if order else "I do not know which order you mean."
    elif order and order.group(0).lower() in last:
        answer = f"I am sorry to hear that. I have asked the warehouse to check order {order.group(0)}."
    else:
        answer = "How can I help you?"
    sign = re.search(r'End every reply with "(.*?)"', system)
    return answer + (" " + sign.group(1) if sign else "")
```

## step: messages

A conversation is a Python list of messages, the oldest first.

The first message is usually the **system message**. It holds instructions from you, the programmer, and the person who uses your program never sees it. It is in the starter already, with the text of `rules`.

Add the second message: a dictionary with the role `"user"` and the content `question`.

```python starter
messages = [
    {"role": "system", "content": rules},
    ...,
]
for m in messages:
    print(m)
```

```python solution
messages = [
    {"role": "system", "content": rules},
    {"role": "user", "content": question},
]
for m in messages:
    print(m)
```

```python check
_need("messages")
assert isinstance(messages, list), "`messages` should be a list of dictionaries: `[{...}, {...}]`."
assert len(messages) == 2, "`messages` should hold two messages: the system message, then one user message."
assert all(isinstance(m, dict) for m in messages), "Each message should be a dictionary. Replace the `...` with `{\"role\": \"user\", \"content\": question}`."
assert all(set(m) == {"role", "content"} for m in messages), "Each message should have exactly two keys, `\"role\"` and `\"content\"`."
assert messages[0] == {"role": "system", "content": rules}, "Keep the first message as it is: the role `\"system\"` and the content `rules`."
assert messages[1]["role"] == "user", "The second message should have the role `\"user\"`: `{\"role\": \"user\", \"content\": question}`."
assert messages[1]["content"] == question, "The content of the user message should be `question`, the variable, without quotes around it."
```

- hint: The new message looks like the first one, with a different role and a different content.
- hint: `{"role": "user", "content": question},`

> success: Two dictionaries in a list. That list is everything the model will know.

## step: first-reply

Send the conversation to the model. `model(messages)` takes the whole list and returns the text of the next message, as a string.

Store that string in `reply`.

```python starter
reply = ...
print(reply)
```

```python solution
reply = model(messages)
print(reply)
```

```python check
_need("reply")
assert isinstance(reply, str), "`reply` should be the string that the model returns: `reply = model(messages)`."
assert reply == model(messages[:2]), "`reply` should be the model's answer to the two messages: `reply = model(messages)`."
```

- hint: Call the function `model` with the list as its only argument.
- hint: `reply = model(messages)`

> success: The customer never asked for the last sentence. It comes from the system message: this is how a program sets the behaviour of the model for every reply.

## step: keep-the-reply

The model returned a string, and that is all it did. It did not store the question or its own answer anywhere.

If the conversation is to go on, your program has to write the reply down, as a message with the role `"assistant"`.

`history` starts as a copy of `messages`. Append the reply of the model to it.

```python starter
history = list(messages)
history.append(...)
for m in history:
    print(m["role"], "|", m["content"])
```

```python solution
history = list(messages)
history.append({"role": "assistant", "content": reply})
for m in history:
    print(m["role"], "|", m["content"])
```

```python check
_need("history")
assert isinstance(history, list), "`history` should be a list. Keep the line `history = list(messages)`."
assert len(history) == 3, "`history` should have three messages now: system, user, assistant. Append one dictionary to it."
assert isinstance(history[2], dict), "The new message should be a dictionary: `{\"role\": \"assistant\", \"content\": reply}`."
assert history[2].get("role") == "assistant", "The new message should have the role `\"assistant\"`: that is the role for what the model said."
assert history[2].get("content") == reply, "The content of the new message should be `reply`, the string the model returned."
assert history[:2] == messages[:2], "The first two messages of `history` should be the ones in `messages`. Keep `history = list(messages)`."
```

- hint: The message has the same two keys as the others. Its role is `"assistant"`.
- hint: `history.append({"role": "assistant", "content": reply})`

> success: Three messages: the instructions, the question and the answer. The list is now a record of the conversation so far.

## step: follow-up

The customer writes again: "Which order did I ask about?" That question only makes sense to someone who knows how the conversation began.

Send it to the model twice. Once with nothing but the system message before it: that is done for you, as `alone`. And once at the end of the history, as `with_history`.

`history + [follow_up]` is a new list: everything in `history`, then `follow_up`. In the same way, `[1, 2] + [3]` is `[1, 2, 3]`.

```python starter
follow_up = {"role": "user", "content": "Which order did I ask about?"}
alone = model([messages[0], follow_up])
with_history = model(...)
print("alone:       ", alone)
print("with history:", with_history)
```

```python solution
follow_up = {"role": "user", "content": "Which order did I ask about?"}
alone = model([messages[0], follow_up])
with_history = model(history + [follow_up])
print("alone:       ", alone)
print("with history:", with_history)
```

```python check
_need("follow_up", "alone", "with_history")
assert isinstance(with_history, str), "`with_history` should be the string that the model returns: `model(history + [follow_up])`."
assert "A1042" in with_history, "The model did not see the first question. Send the whole conversation: `model(history + [follow_up])`."
assert with_history == model(history[:3] + [follow_up]), "`with_history` should be the model's answer to the three earlier messages and the new one: `model(history + [follow_up])`."
```

- hint: The model needs one list: the three messages in `history`, and after them the new question.
- hint: `with_history = model(history + [follow_up])`

> success: The same question, two answers. The model has no memory: it knew the order number only because your program sent the first question again.

## step: chat

Every turn of a conversation is the same three moves: add the user's message to the history, send the whole history to the model, add the reply to the history.

Write them as a function `chat(history, text)`. The first move is done. Call the model, append its reply as an assistant message, and return the reply.

```python starter
def chat(history, text):
    history.append({"role": "user", "content": text})
    reply = ...
    ...
    return reply

talk = [{"role": "system", "content": rules}]
print(chat(talk, "Hi, my name is Dana."))
print(chat(talk, "What is my name?"))
print(len(talk), "messages in the history")
```

```python solution
def chat(history, text):
    history.append({"role": "user", "content": text})
    reply = model(history)
    history.append({"role": "assistant", "content": reply})
    return reply

talk = [{"role": "system", "content": rules}]
print(chat(talk, "Hi, my name is Dana."))
print(chat(talk, "What is my name?"))
print(len(talk), "messages in the history")
```

```python check
_need("chat")
assert callable(chat), "`chat` should be a function: `def chat(history, text):`."
_h = [{"role": "system", "content": "You are a help desk."}]
_r = chat(_h, "Hello, my name is Ravi.")
assert isinstance(_r, str), "`chat` should return the reply of the model, a string. Write `reply = model(history)`."
assert len(_h) == 3, "After one call the history should be two messages longer: the user's and the assistant's. After calling the model: `history.append({\"role\": \"assistant\", \"content\": reply})`."
assert all(isinstance(m, dict) for m in _h), "Every entry of the history should be a dictionary with a role and a content."
assert [m.get("role") for m in _h] == ["system", "user", "assistant"], "After one call the roles in the history should be system, user, assistant, in that order."
assert _h[1].get("content") == "Hello, my name is Ravi.", "The user message should hold `text`. Keep the first line of the function as it is."
assert _r == model(_h[:2]), "`chat` should return what the model says about the history with the new user message: `reply = model(history)`."
assert _h[2].get("content") == _r, "The assistant message should hold the same string that `chat` returns: `{\"role\": \"assistant\", \"content\": reply}`."
_r2 = chat(_h, "What is my name?")
assert isinstance(_r2, str) and "Ravi" in _r2, "On a second call with the same history, the model should see the first turn. Send the whole list: `model(history)`."
assert len(_h) == 5, "Each call should add two messages to the history, so two calls make five with the system message."
```

- hint: Two lines are missing: one calls the model with the whole history, one appends its reply with the role `"assistant"`.
- hint: `reply = model(history)` and then `history.append({"role": "assistant", "content": reply})`

> success: The second answer uses the first message, because `chat` sent all of it again. Five messages after two turns: the list grows with every question.

## recap

You built the loop that every chat program runs:

```python
def chat(history, text):
    history.append({"role": "user", "content": text})
    reply = model(history)
    history.append({"role": "assistant", "content": reply})
    return reply
```

The model has **no memory**. Each call starts from nothing, and what looks like memory is your program sending the history again: the **system** message with your instructions, then the **user** and **assistant** messages in turn.

The stand-in only searches the user messages for a name and an order number. A real model reads every message, its own earlier replies included, and writes a new text each time. Calling one also goes over a network, so it takes time, costs money for every token sent, and can fail.

Next: building the text of a message from data, with prompt templates.
