---
title: Structured output
summary: A program needs data, not sentences. Ask the model for JSON, check what comes back, and send the error back when it is wrong.
minutes: 10
level: Intermediate
concepts: JSON, parsing, validation, retry
---

A person can read "Dana wants to send back two packs of Garden Mint." A program cannot do much with it. It needs the order number in one variable, the tea in another, and the number of packs as a number it can count with.

So programs ask a model for **structured output**: an answer in a fixed format, nearly always **JSON**, with keys that are agreed in the prompt. A model usually follows the format, and "usually" is the problem. Now and then it adds a sentence, renames a key, or writes a number as a word. A program that trusts every reply breaks on that day.

In this lesson you read the replies as JSON, check them, and when one is wrong, tell the model and ask once more. `model(messages)` is a stand-in written for this lesson, so that it runs in your browser: a Python function with fixed rules that makes these mistakes on purpose, always in the same places. A real program calls a real language model at that line, and your checking code stays the same.

```python setup
import json
import re

system = 'Find the return request in the message of the customer. Reply with JSON only. Use the keys "order" (a string), "tea" (a string) and "packs" (a whole number).'
KEYS = ["order", "tea", "packs"]
NUMBER_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5}
inbox = [
    "Please take back 2 packs of Garden Mint from order A1042.",
    "Hello, I am sending back 1 pack of Night Chamomile, order C3307. Thank you.",
    "I want to return three packs of Smoky Lapsang, order B2210.",
    "Order D4418: 4 bags of Garden Mint are on their way back to you.",
]


def request(text):
    """The conversation for one message of a customer: the system message, then the text."""
    return [{"role": "system", "content": system}, {"role": "user", "content": text}]


def model(messages):
    """A stand-in for a chat model, written for this lesson. It finds a return request in the
    customer's message. Like a real model, it does not always keep to the format at first."""
    text = [m["content"] for m in messages if m["role"] == "user"][0]
    found = re.search(r"(\w+) (packs?|bags?|boxes) of ([A-Z]\w+ [A-Z]\w+)", text)
    order = re.search(r"\b[A-Z]\d{4}\b", text)
    if not found or not order:
        return "I cannot find a return request in this message."
    amount, unit, tea = found.groups()
    # When its own reply comes back with an error message about "packs", the stand-in corrects itself.
    corrected = messages[-2]["role"] == "assistant" and "packs" in messages[-1]["content"]
    if amount.isdigit():
        amount = int(amount)
    elif corrected:
        amount = NUMBER_WORDS.get(amount, 0)
    key = "packs" if corrected or unit.startswith("pack") else unit
    reply = json.dumps({"order": order.group(0), "tea": tea, key: amount})
    if text.startswith("Hello") and not corrected:
        reply = "Of course. Here is the JSON:\n" + reply + "\nTell me if you need anything else."
    return reply
```

## step: loads

`request(text)` builds the conversation for one message: the system message, which asks for JSON with three keys, and the text of the customer. The first message in `inbox` gets a clean reply.

The reply is still a string. `json.loads(s)` reads a string of JSON and returns Python data: `json.loads('{"a": 1}')` is the dictionary `{"a": 1}`.

Turn `reply` into `data`.

```python starter
reply = model(request(inbox[0]))
print(reply)
data = ...
print(type(reply).__name__, "->", type(data).__name__)
print(data["packs"] + 10)
```

```python solution
reply = model(request(inbox[0]))
print(reply)
data = json.loads(reply)
print(type(reply).__name__, "->", type(data).__name__)
print(data["packs"] + 10)
```

```python check
_need("reply", "data")
assert isinstance(data, dict), "`data` should be a dictionary. `json.loads(reply)` turns the string into one."
assert data == json.loads(model(request(inbox[0]))), "`data` should hold what the reply says: `data = json.loads(reply)`."
```

- hint: The function that reads JSON is `json.loads`. Give it the string.
- hint: `data = json.loads(reply)`

> success: A `str` went in and a `dict` came out. `data["packs"]` is a number: 2 plus 10 is 12.

## step: text-around

The second customer says hello, and the model answers in kind: one sentence before the JSON and one after it. `json.loads` accepts nothing but JSON from the first character to the last, so it would stop with an error. Real models do this often, even when the prompt says "JSON only".

A careful program cuts the JSON out. Write `extract_json(reply)`: it returns the part of the string from the first `{` to the last `}`.

`reply.find("{")` is the position of the first `{`, and `reply.rfind("}")` is the position of the last `}`. A slice `s[a:b]` stops just before position `b`.

```python starter
def extract_json(reply):
    start = reply.find("{")
    end = reply.rfind("}")
    return ...

chatty = model(request(inbox[1]))
print(chatty)
print()
print(json.loads(extract_json(chatty)))
```

```python solution
def extract_json(reply):
    start = reply.find("{")
    end = reply.rfind("}")
    return reply[start:end + 1]

chatty = model(request(inbox[1]))
print(chatty)
print()
print(json.loads(extract_json(chatty)))
```

```python check
_need("extract_json")
assert callable(extract_json), "`extract_json` should be a function: `def extract_json(reply):`."
_out = extract_json("Sure: {\"a\": 1} Bye.")
assert isinstance(_out, str), "`extract_json` should return a string: the slice `reply[start:end + 1]`."
assert _out.startswith("{"), "The result should begin with the first `{`. Start the slice at `start`: `reply[start:end + 1]`."
assert _out.endswith("}"), "The result should end with the last `}`. A slice stops before its second position, so write `end + 1`."
assert _out == "{\"a\": 1}", "`extract_json` should return everything from the first `{` to the last `}`: `reply[start:end + 1]`."
assert extract_json("{\"a\": {\"b\": 2}}") == "{\"a\": {\"b\": 2}}", "A reply that is JSON and nothing else should come back unchanged: `reply[start:end + 1]`."
assert json.loads(extract_json(model(request(inbox[1])))) == {"order": "C3307", "tea": "Night Chamomile", "packs": 1}, "After `extract_json`, the second reply should be readable with `json.loads`."
```

- hint: You need a slice of `reply` that begins at `start` and includes the character at `end`.
- hint: `return reply[start:end + 1]`

> success: The two sentences are gone, and what is left is JSON. A reply that is clean already passes through unchanged.

## step: missing-keys

JSON that can be read is not yet the JSON you asked for. The fourth customer wrote "bags", and the model copied the word: its reply has a key `"bags"` and no key `"packs"`. Code that reads `data["packs"]` would stop with a `KeyError`, somewhere far from the cause.

So check before you use. Write `missing_keys(data)`: it returns the list of the keys in `KEYS` that `data` does not have. `key not in data` is `True` when a dictionary has no such key.

```python starter
def missing_keys(data):
    missing = []
    for key in KEYS:
        ...
    return missing

renamed = json.loads(model(request(inbox[3])))
print(renamed)
print("missing:", missing_keys(renamed))
```

```python solution
def missing_keys(data):
    missing = []
    for key in KEYS:
        if key not in data:
            missing.append(key)
    return missing

renamed = json.loads(model(request(inbox[3])))
print(renamed)
print("missing:", missing_keys(renamed))
```

```python check
_need("missing_keys")
assert callable(missing_keys), "`missing_keys` should be a function: `def missing_keys(data):`."
assert isinstance(missing_keys({}), list), "`missing_keys` should return the list `missing`."
assert missing_keys({"order": "A1042"}) == ["tea", "packs"], "For `{\"order\": \"A1042\"}` the result should be `[\"tea\", \"packs\"]`. In the loop: `if key not in data:` and then `missing.append(key)`."
assert missing_keys({"order": "A1042", "tea": "Garden Mint", "packs": 2}) == [], "When all three keys are there, `missing_keys` should return an empty list."
assert missing_keys({"order": "A1042", "tea": "Garden Mint", "bags": 4, "note": "hi"}) == ["packs"], "Only the keys in `KEYS` count. A key that nobody asked for is not a missing key."
```

- hint: Inside the loop, test `key not in data`, and append the key when that is true.
- hint: `if key not in data:` and under it `missing.append(key)`

> success: `['packs']`: the check found the renamed key, and it can say which one is missing.

## step: parse-reply

Now one function that either returns good data or raises an error that says what is wrong. `parse_reply(reply)` cuts out the JSON, reads it, and checks it.

The third reply shows one more kind of mistake. All three keys are there, but the customer wrote "three packs", and the value of `"packs"` is the string `"three"`. `isinstance(x, int)` is `True` when `x` is a whole number.

Two things are missing: the text of the error for missing keys, which should name them, and the condition for the wrong type. Word the errors with care. In the next step the model reads them.

```python starter
def parse_reply(reply):
    try:
        data = json.loads(extract_json(reply))
    except json.JSONDecodeError:
        raise ValueError("The reply is not valid JSON.")
    missing = missing_keys(data)
    if missing:
        raise ValueError(...)
    if ...:
        raise ValueError("The value of \"packs\" must be a whole number, without quotes.")
    return data

for text in inbox:
    try:
        print("ok:   ", parse_reply(model(request(text))))
    except ValueError as error:
        print("error:", error)
```

```python solution
def parse_reply(reply):
    try:
        data = json.loads(extract_json(reply))
    except json.JSONDecodeError:
        raise ValueError("The reply is not valid JSON.")
    missing = missing_keys(data)
    if missing:
        raise ValueError(f"These keys are missing: {missing}.")
    if not isinstance(data["packs"], int):
        raise ValueError("The value of \"packs\" must be a whole number, without quotes.")
    return data

for text in inbox:
    try:
        print("ok:   ", parse_reply(model(request(text))))
    except ValueError as error:
        print("error:", error)
```

```python check
_need("parse_reply")
assert callable(parse_reply), "`parse_reply` should be a function: `def parse_reply(reply):`."
def _try(reply):
    try:
        return parse_reply(reply)
    except Exception as error:
        return error
_good = _try("Here it is: {\"order\": \"Z9000\", \"tea\": \"Plain Green\", \"packs\": 5} Bye.")
assert not isinstance(_good, Exception), "`parse_reply` raised an error for a correct reply. The last `if` should be true only for a wrong type: `if not isinstance(data[\"packs\"], int):`."
assert _good == {"order": "Z9000", "tea": "Plain Green", "packs": 5}, "For a correct reply, `parse_reply` should return the dictionary. Keep `return data` as the last line."
_gap = _try("{\"order\": \"Z9000\", \"bags\": 5}")
assert isinstance(_gap, ValueError), "When keys are missing, `parse_reply` should raise a `ValueError`: `raise ValueError(f\"These keys are missing: {missing}.\")`."
assert "tea" in str(_gap) and "packs" in str(_gap), "The error should name the missing keys, because the model will read it: `raise ValueError(f\"These keys are missing: {missing}.\")`."
_word = _try("{\"order\": \"Z9000\", \"tea\": \"Plain Green\", \"packs\": \"five\"}")
assert isinstance(_word, ValueError), "When `\"packs\"` is a string, `parse_reply` should raise a `ValueError`: `if not isinstance(data[\"packs\"], int):`."
_half = _try("{\"order\": \"Z9000\", \"tea\": \"Plain Green\", \"packs\": 2.5}")
assert isinstance(_half, ValueError), "2.5 is not a whole number, so `parse_reply` should raise a `ValueError` for it: `if not isinstance(data[\"packs\"], int):`."
assert isinstance(_try("No JSON here."), ValueError), "For a reply without JSON, `parse_reply` should raise a `ValueError`. Keep the `try` and `except` lines as they are."
```

- hint: The first error is an f-string with the list `missing` in it. The condition asks whether `data["packs"]` is *not* an `int`.
- hint: `raise ValueError(f"These keys are missing: {missing}.")` and `if not isinstance(data["packs"], int):`

> success: Two replies pass, two are stopped, and each error says what is wrong. Nothing after this function ever has to wonder whether `data["packs"]` exists or is a number.

## step: retry

A reply that fails the check is not the end. Tell the model what was wrong, and ask once more.

The conversation for the second try has four messages: the two from before, then the model's flawed reply as an `assistant` message, then the error as a new `user` message. In an f-string, `{error}` gives the text of the error.

Write the two `append` lines of `get_ticket(text)`. There is one retry and no more: if the second reply is wrong too, `parse_reply` raises, and the error goes to whoever called `get_ticket`.

```python starter
def get_ticket(text):
    messages = request(text)
    reply = model(messages)
    try:
        return parse_reply(reply)
    except ValueError as error:
        messages.append(...)
        messages.append(...)
        return parse_reply(model(messages))

for text in inbox:
    print(get_ticket(text))
```

```python solution
def get_ticket(text):
    messages = request(text)
    reply = model(messages)
    try:
        return parse_reply(reply)
    except ValueError as error:
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "user", "content": f"{error} Reply with the corrected JSON only."})
        return parse_reply(model(messages))

for text in inbox:
    print(get_ticket(text))
```

```python check
_need("get_ticket")
assert callable(get_ticket), "`get_ticket` should be a function: `def get_ticket(text):`."
def _try(text):
    try:
        return get_ticket(text)
    except Exception as error:
        return error
assert _try(inbox[0]) == {"order": "A1042", "tea": "Garden Mint", "packs": 2}, "For a reply that is right at once, `get_ticket` should return the data. Keep the `try` part as it is."
_word = _try("Order K7001: I am returning two packs of Plain Green.")
assert not isinstance(_word, Exception), "The second try failed too. The model needs to see its own reply and then the error: append `{\"role\": \"assistant\", \"content\": reply}` and then `{\"role\": \"user\", \"content\": f\"{error}\"}`."
assert _word == {"order": "K7001", "tea": "Plain Green", "packs": 2}, "After the retry, \"two packs\" should come back as the number 2. Send the text of the error as the user message: `f\"{error}\"`."
_boxes = _try("I am sending 5 boxes of Lemon Verbena back, order M3120.")
assert _boxes == {"order": "M3120", "tea": "Lemon Verbena", "packs": 5}, "After the retry, the key `\"boxes\"` should come back as `\"packs\"`. Send the text of the error as the user message: `f\"{error}\"`."
assert isinstance(_try("Do you sell teapots?"), ValueError), "When the second reply is wrong too, `get_ticket` should raise the `ValueError`. Keep the last line: `return parse_reply(model(messages))`."
```

- hint: First the flawed `reply` with the role `"assistant"`. Then a message with the role `"user"` whose content contains the error.
- hint: `messages.append({"role": "assistant", "content": reply})` and `messages.append({"role": "user", "content": f"{error} Reply with the corrected JSON only."})`

> success: Four tickets, all with the same three keys, and `"packs"` is a number in each. Two of them took a second call, and the code that uses the tickets never needs to know.

## recap

Between a model and the rest of a program there should always be a gate like the one you built:

- ask for **JSON** with named keys, and read it with `json.loads`;
- cut away text around the JSON;
- **validate**: are the keys there, and do the values have the right types;
- on a failure, send the reply and the error back, **once**, and raise if the second reply fails too.

The stand-in makes its mistakes in fixed places and always corrects them. A real model makes them rarely and at random, and a retry usually helps, but not always. That is why the number of retries has a limit and the last error is raised and not hidden: a person, or a log, should see the message that could not be read. Many model services can be set to return nothing but valid JSON, or JSON that follows a schema. Use that where it exists, and keep your own checks: a reply can be perfect JSON and still say 300 packs.

Next: a conversation cannot grow for ever. The context window, and how to stay inside it.
