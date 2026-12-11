---
title: The context window
summary: A model can only read so much at once. Estimate the size of a conversation, and drop the oldest turns to stay inside a budget.
minutes: 9
level: Intermediate
concepts: context window, tokens, trimming, budget
---

A model reads tokens: pieces of words, each replaced by a number. It can read only a limited number of them in one call. That limit is its **context window**, and everything has to fit inside: the system message, the whole history, the new question, and with a real model the reply as well.

The first lesson of this track showed that a chat program sends the whole history with every question. So the conversation grows with every turn, and one day it no longer fits. In this lesson you estimate how large a conversation is, watch it grow until the model refuses it, and write the function that keeps it inside a budget.

`model(messages)` is a stand-in written for this lesson, so that it runs in your browser: the help desk of the first lesson, with a window of only 200 tokens, so that a short conversation is enough to fill it. It counts every word and every punctuation mark as one token. A real program calls a real language model at that line, with a window of many thousands of tokens and its own tokenizer, and your code stays the same.

```python setup
import re

LIMIT = 200  # the context window of the stand-in, in its own tokens
BUDGET = 160  # what your program allows itself: an estimate needs a margin
rules = 'You are the help desk of Larkspur Tea, an online tea shop. End every reply with "Kind regards, Larkspur Tea."'
questions = [
    "Hi, my name is Dana. I ordered two packs of Smoky Lapsang last week.",
    "The parcel came today, but one of the packs is torn open.",
    "Can you send a new pack, or do I have to send the torn one back first?",
    "Also, is Garden Mint back in stock? My sister keeps asking me about it.",
    "And do you ship to Norway? She moved to Bergen in the spring.",
    "One last thing: can I pay for the next order by bank transfer?",
]


def true_tokens(text):
    """How the stand-in counts: every word and every punctuation mark is one token."""
    return len(re.findall(r"\w+|[^\w\s]", text))


def model(messages):
    """A stand-in for a chat model, written for this lesson. It refuses a conversation
    that is longer than LIMIT tokens, the way a real model's service does."""
    size = sum(true_tokens(m["content"]) for m in messages)
    if size > LIMIT:
        raise ValueError(f"This conversation has {size} tokens. The model reads at most {LIMIT}.")
    system = " ".join(m["content"] for m in messages if m["role"] == "system")
    asked = [m["content"] for m in messages if m["role"] == "user"]
    name = re.search(r"my name is (\w+)", " ".join(asked), re.IGNORECASE)
    if asked and "what is my name" in asked[-1].lower():
        answer = f"Your name is {name.group(1)}." if name else "I do not know your name."
    else:
        answer = "Thank you" + (f", {name.group(1)}" if name else "") + ". I have passed your message on to the team."
    sign = re.search(r'End every reply with "(.*?)"', system)
    return answer + (" " + sign.group(1) if sign else "")


def chat(history, text):
    """One turn, as in the first lesson: the whole history goes to the model."""
    history.append({"role": "user", "content": text})
    reply = model(history)
    history.append({"role": "assistant", "content": reply})
    return reply
```

## step: estimate

Only the tokenizer of a model can say exactly how many tokens a text has. Your program often needs a number before it calls the model, so it estimates.

A common rule for English text: one token is about four characters. Write `estimate_tokens(text)`: the number of characters divided by 4, as a whole number. `len(text)` counts the characters, and `//` divides and drops the remainder, so `10 // 4` is `2`.

```python starter
def estimate_tokens(text):
    return ...

print("estimate:", estimate_tokens(questions[0]))
print("stand-in:", true_tokens(questions[0]))
print("estimate:", estimate_tokens(rules))
print("stand-in:", true_tokens(rules))
```

```python solution
def estimate_tokens(text):
    return len(text) // 4

print("estimate:", estimate_tokens(questions[0]))
print("stand-in:", true_tokens(questions[0]))
print("estimate:", estimate_tokens(rules))
print("stand-in:", true_tokens(rules))
```

```python check
_need("estimate_tokens")
assert callable(estimate_tokens), "`estimate_tokens` should be a function: `def estimate_tokens(text):`."
assert isinstance(estimate_tokens("abcdefgh"), int), "`estimate_tokens` should return a whole number. Divide with two slashes: `len(text) // 4`."
assert estimate_tokens("abcdefgh") == 2, "Eight characters are about 2 tokens: `return len(text) // 4`."
assert estimate_tokens("a" * 43) == 10, "For 43 characters the estimate should be 10. Count the characters, not the words, and drop the remainder: `len(text) // 4`."
assert estimate_tokens("") == 0, "An empty text has 0 tokens: `return len(text) // 4`."
```

- hint: The number of characters is `len(text)`. Divide it by 4 with `//`.
- hint: `return len(text) // 4`

> success: 17 and 17 for the question, 27 and 25 for the system message. Close, and not the same: it is an estimate. With a real tokenizer the gap can be larger, most of all for code and for languages other than English.

## step: conversation-size

What counts is the size of the whole conversation, because the whole conversation is sent.

Write `conversation_tokens(messages)`: the sum of the estimates for the content of every message.

```python starter
def conversation_tokens(messages):
    total = 0
    for m in messages:
        total += ...
    return total

history = [{"role": "system", "content": rules}]
print("system message only:", conversation_tokens(history))
chat(history, questions[0])
print("after one turn:     ", conversation_tokens(history))
```

```python solution
def conversation_tokens(messages):
    total = 0
    for m in messages:
        total += estimate_tokens(m["content"])
    return total

history = [{"role": "system", "content": rules}]
print("system message only:", conversation_tokens(history))
chat(history, questions[0])
print("after one turn:     ", conversation_tokens(history))
```

```python check
_need("conversation_tokens")
assert callable(conversation_tokens), "`conversation_tokens` should be a function: `def conversation_tokens(messages):`."
_two = [{"role": "user", "content": "abcdefgh"}, {"role": "assistant", "content": "abcd"}]
assert isinstance(conversation_tokens(_two), int), "`conversation_tokens` should return a whole number: the `total` of the estimates."
assert conversation_tokens(_two) == 3, "For contents of 8 and 4 characters the result should be 2 + 1 = 3. In the loop: `total += estimate_tokens(m[\"content\"])`."
assert conversation_tokens([]) == 0, "An empty conversation has 0 tokens. Keep `total = 0` and `return total`."
assert conversation_tokens([{"role": "system", "content": rules}]) == estimate_tokens(rules), "For one message, the result should be the estimate for its content: `estimate_tokens(m[\"content\"])`."
```

- hint: The text of a message is `m["content"]`. Add its estimate to `total`.
- hint: `total += estimate_tokens(m["content"])`

> success: The system message alone has 27 tokens, and it is sent with every call. One question and one answer add 39 more. A real service also counts a few tokens per message for the roles, which this estimate leaves out.

## step: growth

Now let the conversation run. The loop asks the six `questions` one after the other with `chat`, which sends the whole history each time.

After each turn, append the size of the history to `sizes`. The `try` is there because the model will refuse at some point, and the program should print the reason and go on.

```python starter
history = [{"role": "system", "content": rules}]
sizes = []
try:
    for text in questions:
        chat(history, text)
        sizes.append(...)
except ValueError as error:
    print("refused:", error)
print(sizes)
```

```python solution
history = [{"role": "system", "content": rules}]
sizes = []
try:
    for text in questions:
        chat(history, text)
        sizes.append(conversation_tokens(history))
except ValueError as error:
    print("refused:", error)
print(sizes)
```

```python check
_need("history", "sizes")
assert isinstance(sizes, list) and len(sizes) == 5, "`sizes` should have five numbers, one for each turn the model accepted. Keep the loop as it is, and append inside it."
assert all(isinstance(s, int) for s in sizes), "Each entry of `sizes` should be a number of tokens: `sizes.append(conversation_tokens(history))`."
_h = [{"role": "system", "content": rules}]
_sizes = []
for _t in questions[:5]:
    chat(_h, _t)
    _sizes.append(conversation_tokens(_h))
assert sizes == _sizes, "Each entry of `sizes` should be the size of the whole history after that turn: `sizes.append(conversation_tokens(history))`."
```

- hint: You wrote the function that measures a conversation in the last step. Use it on `history`.
- hint: `sizes.append(conversation_tokens(history))`

> success: Each turn adds about 38 tokens, and each call sends all of it again. Five turns went through. The sixth question would have made 228 tokens, and the model refused it. A real service answers a conversation that is too long with an error as well.

## step: trim

The usual way out is to **trim**: send the system message and the newest turns, and leave out the oldest ones.

Two things are always kept. The system message, because without it the model no longer knows its instructions. And the end of the list, because the newest message is the question to answer.

Write `trim(messages, budget)`. While the list is over the budget, it drops the two oldest messages after the system message: one turn, a question and its answer. Dropping them in pairs means that the list never begins with an answer to a question that is gone. `rest[2:]` is `rest` without its first two items.

```python starter
def trim(messages, budget):
    system = messages[:1]
    rest = messages[1:]
    while len(rest) > 2 and ...:
        rest = ...
    return system + rest

short = trim(history, BUDGET)
print(len(history), "messages,", conversation_tokens(history), "tokens")
print(len(short), "messages,", conversation_tokens(short), "tokens")
print("first two:", short[0]["role"], "|", short[1]["content"])
```

```python solution
def trim(messages, budget):
    system = messages[:1]
    rest = messages[1:]
    while len(rest) > 2 and conversation_tokens(system + rest) > budget:
        rest = rest[2:]
    return system + rest

short = trim(history, BUDGET)
print(len(history), "messages,", conversation_tokens(history), "tokens")
print(len(short), "messages,", conversation_tokens(short), "tokens")
print("first two:", short[0]["role"], "|", short[1]["content"])
```

```python check
_need("trim")
assert callable(trim), "`trim` should be a function: `def trim(messages, budget):`."
_m = [{"role": "system", "content": "s" * 40}] + [{"role": r, "content": c * 40} for r, c in [("user", "a"), ("assistant", "b"), ("user", "c"), ("assistant", "d"), ("user", "e")]]
_copy = list(_m)
_out = trim(_m, 55)
assert isinstance(_out, list), "`trim` should return a list of messages: `return system + rest`."
assert _m == _copy, "`trim` should not change the list it is given. Make a shorter copy: `rest = rest[2:]`."
assert _out[:1] == _m[:1], "The system message should always be kept. Keep `system = messages[:1]` and `return system + rest`."
assert _out[-1] == _m[-1], "The newest message should always be kept. Drop from the front of `rest`: `rest = rest[2:]`."
assert conversation_tokens(_out) <= 55, "The result is still over the budget. Go on while `conversation_tokens(system + rest) > budget`."
assert _out == [_m[0]] + _m[3:], "Six messages of 10 tokens each and a budget of 55: the oldest turn should go, question and answer together. Use `rest = rest[2:]`."
assert trim(_m, 60) == _m, "A conversation that fits into the budget should come back whole. Drop only while `conversation_tokens(system + rest) > budget`."
assert trim(_m, 25) == [_m[0], _m[5]], "With a budget of 25, two turns should go, and the system message and the newest message stay."
assert trim(_m, 5) == [_m[0], _m[5]], "However small the budget, the system message and the newest message stay. Keep `len(rest) > 2` in the condition."
```

- hint: The condition compares the size of what would be sent, `system + rest`, with `budget`.
- hint: `while len(rest) > 2 and conversation_tokens(system + rest) > budget:` and under it `rest = rest[2:]`

> success: From 12 messages to 8, and from 232 estimated tokens to 157. The system message is still first, and the list now begins with the third question.

## step: chat-within

Now a `chat` that never sends too much. `chat_within(history, text, budget)` keeps the whole history, as before, but it sends the model a trimmed copy.

The budget is `BUDGET`, 160 tokens, well under the limit of 200. Your count is an estimate, and with a real model the reply has to fit into the window too.

One line is missing: the call of the model.

```python starter
def chat_within(history, text, budget):
    history.append({"role": "user", "content": text})
    reply = ...
    history.append({"role": "assistant", "content": reply})
    return reply

talk = [{"role": "system", "content": rules}]
for text in questions:
    chat_within(talk, text, BUDGET)
print(len(talk), "messages in the history")
print(chat_within(talk, "What is my name?", BUDGET))
```

```python solution
def chat_within(history, text, budget):
    history.append({"role": "user", "content": text})
    reply = model(trim(history, budget))
    history.append({"role": "assistant", "content": reply})
    return reply

talk = [{"role": "system", "content": rules}]
for text in questions:
    chat_within(talk, text, BUDGET)
print(len(talk), "messages in the history")
print(chat_within(talk, "What is my name?", BUDGET))
```

```python check
_need("chat_within")
assert callable(chat_within), "`chat_within` should be a function: `def chat_within(history, text, budget):`."
def _try(history, text, budget):
    try:
        return chat_within(history, text, budget)
    except Exception as error:
        return error
_h = [{"role": "system", "content": rules}]
_r = _try(_h, "Hello, my name is Ravi.", 10000)
assert isinstance(_r, str), "`chat_within` should return the reply of the model, a string: `reply = model(trim(history, budget))`."
assert "Ravi" in _try(_h, "What is my name?", 10000), "With a large budget nothing should be dropped, and the model should still know the name. Pass `budget` on: `trim(history, budget)`."
assert "do not know" in _try(_h, "What is my name?", 1), "With a budget of 1 only the system message and the new question should be sent. Use the argument: `trim(history, budget)`."
for _t in questions + questions:
    _r = _try(_h, _t, 160)
assert isinstance(_r, str), "The model refused a long conversation. Send it the trimmed list, not the whole history: `reply = model(trim(history, budget))`."
assert len(_h) == 31, "The history itself should keep every message. Trim only what is sent: `model(trim(history, budget))`."
assert _h[-1].get("content") == model(trim(_h[:-1], 160)), "The reply should be the model's answer to the trimmed history: `reply = model(trim(history, budget))`."
```

- hint: Trim the history to the budget first, and give the result to `model`.
- hint: `reply = model(trim(history, budget))`

> success: All six questions went through, and the history still holds all 13 messages. But ask for the name: the first question was dropped, so the model no longer knows it. The sign-off is still there, because the system message is always sent.

## recap

A model reads a limited number of tokens: its **context window**. You built what a chat program needs to live with that:

- `estimate_tokens` and `conversation_tokens`, a rough count of what a call will send;
- `trim`, which keeps the system message and the newest turns inside a budget;
- `chat_within`, which keeps the whole history and sends the trimmed one.

Real windows are far larger than 200 tokens: many thousands, for some models more than a million. They still fill up, with long conversations, long documents and the results of tools. Every token sent also costs money and time, so a budget is worth having long before the limit. And a real program asks the model's own tokenizer for exact counts where it can.

Trimming has a price, which you saw: what is dropped is forgotten. There are two common answers. One is to replace the oldest turns with a short summary. The other is to keep the facts outside the conversation, and to put only the ones that matter for the current question into the prompt.

That second answer is the subject of the track **Retrieval: give the model the right text**. And in **Build your first agent**, the list of messages you have used all along becomes a loop in which the model asks for tools, and your program runs them.
