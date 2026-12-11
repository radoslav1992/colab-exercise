---
title: Budgets
summary: Every step of an agent costs tokens, time and money. Estimate the cost, keep a running total, and stop cleanly when a budget is used up.
minutes: 10
level: Intermediate
concepts: tokens, cost, step budget, token budget
---

A chat model is paid for by the token, and an agent calls the model again and again. Worse, the model remembers nothing between calls, so every call sends the whole conversation so far. An agent that takes ten steps does not cost ten times one step. It costs much more, and an agent that is stuck in a loop goes on spending until something stops it.

In this lesson you give the agent loop a meter and two limits. You estimate tokens, keep a running total for a run, stop with a clear result when a **budget** of steps or tokens is used up, and report the usage together with the answer.

The office assistant of Quillby & Moss, the made-up stationery shop, can look up customers and read documents. `model` is a stand-in written for this lesson, so that it runs in your browser: a short Python function with fixed rules. It has a fault, on purpose: asked for a document that does not exist, it tries again and again. A real agent would call a real language model at that line, and nothing else in your code would change.

```python setup
import json

CUSTOMERS = {
    "C-101": {"name": "Mira Tanaka", "city": "Lisbon", "unpaid": 0},
    "C-102": {"name": "Jonas Petrov", "city": "Oslo", "unpaid": 240},
    "C-103": {"name": "Ines Duarte", "city": "Porto", "unpaid": 75},
}
DOCUMENTS = {"returns-policy": "Returns are accepted within 30 days with a receipt."}

def lookup_customer(customer_id):
    record = CUSTOMERS.get(customer_id)
    return json.dumps(record) if record else "No customer " + str(customer_id)

def read_document(name):
    return DOCUMENTS.get(name, "No document " + str(name))

TOOLS = {"lookup_customer": lookup_customer, "read_document": read_document}
SYSTEM = "You are the office assistant of Quillby & Moss. Use the tools to look things up."

def call_tool(name, args):
    """Run one tool request. An error becomes a text for the model."""
    try:
        return TOOLS[name](**args)
    except Exception as err:
        return "Error: " + str(err)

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
    """A stand-in for a language model. Asked about invoices, it looks up every customer
    and then answers. It has a fault, on purpose: when a document does not exist,
    it asks for it again and again."""
    question = [m["content"] for m in messages if m["role"] == "user"][-1]
    results = [m["content"] for m in messages if m["role"] == "tool"]
    if "document" in question:
        if results and not results[-1].startswith("No document"):
            return "It says: " + results[-1]
        return request("read_document", name=question.split()[-1].strip("?."))
    ids = sorted(CUSTOMERS)
    if len(results) < len(ids):
        return request("lookup_customer", customer_id=ids[len(results)])
    owing = [json.loads(r)["name"] for r in results if json.loads(r)["unpaid"] > 0]
    return "Unpaid invoices: " + ", ".join(owing) + "."
```

## step: estimate

Models count text in tokens, and the exact count needs the model's own tokenizer. For a budget, an estimate is enough. A common rule of thumb for English text is four characters to a token.

Write `estimate_tokens(text)`: the length of the text divided by 4, rounded down. `//` divides and rounds down: `10 // 4` is `2`.

```python starter
def estimate_tokens(text):
    return ...

print(estimate_tokens("Which customers have an unpaid invoice?"))
```

```python solution
def estimate_tokens(text):
    return len(text) // 4

print(estimate_tokens("Which customers have an unpaid invoice?"))
```

```python check
_need("estimate_tokens")
assert callable(estimate_tokens), "`estimate_tokens` should be a function: `def estimate_tokens(text):`."
assert isinstance(estimate_tokens("abcdefgh"), int), "`estimate_tokens` should return a whole number. Divide with `//`: `len(text) // 4`."
assert estimate_tokens("abcdefgh") == 2 and estimate_tokens("abcdefghijk") == 2, "A text of 8 characters is about 2 tokens, and so is one of 11: `len(text) // 4`."
assert estimate_tokens("Which customers have an unpaid invoice?") == 9, "The question has 39 characters, so the estimate should be 9: `len(text) // 4`."
assert estimate_tokens("") == 0, "An empty text has 0 tokens."
```

- hint: `len(text)` is the number of characters.
- hint: `return len(text) // 4`

> success: About 9 tokens for 39 characters. A real tokenizer would give a slightly different number. For deciding when to stop, slightly different is fine.

## step: conversation

One call to the model sends every message of the conversation: the system message, the question, and every reply and tool result so far. That is the input of the call, and you pay for all of it each time.

Write `count_tokens(messages)`: the sum of `estimate_tokens` over the `"content"` of all the messages. `sum(len(w) for w in words)` is the pattern: `sum` adds up one number for each item.

```python starter
def count_tokens(messages):
    return ...

messages = [
    {"role": "system", "content": SYSTEM},
    {"role": "user", "content": "Which customers have an unpaid invoice?"},
]
print(count_tokens(messages))
```

```python solution
def count_tokens(messages):
    return sum(estimate_tokens(m["content"]) for m in messages)

messages = [
    {"role": "system", "content": SYSTEM},
    {"role": "user", "content": "Which customers have an unpaid invoice?"},
]
print(count_tokens(messages))
```

```python check
_need("count_tokens", "messages")
assert callable(count_tokens), "`count_tokens` should be a function: `def count_tokens(messages):`."
_two = [{"role": "user", "content": "abcdefgh"}, {"role": "assistant", "content": "abcdefghijkl"}]
assert count_tokens(_two) == 5, "For two messages of 8 and 12 characters the result should be 2 + 3 = 5: `sum(estimate_tokens(m[\"content\"]) for m in messages)`."
assert count_tokens([]) == 0, "An empty conversation has 0 tokens. `sum` over nothing gives 0."
assert count_tokens(_two + _two) == 10, "`count_tokens` should add up all the messages it is given, however many there are."
assert isinstance(messages, list) and len(messages) == 2 and count_tokens(messages) == 29, "Keep `messages` as in the starter: the system message and the question, 29 tokens together."
```

- hint: Estimate each message's `"content"`, and add the estimates up with `sum`.
- hint: `return sum(estimate_tokens(m["content"]) for m in messages)`

> success: 29 tokens before the model has said a word. The system message is sent with every call, so a long one is paid for at every step.

## step: charge

Keep the running total of a run in a dictionary, `usage`, with three counters: `"steps"` (calls to the model), `"tool_calls"` and `"tokens"`. One call costs its input, which is the whole conversation, plus its output, which is the reply.

Write `charge(usage, messages, reply)`. It adds 1 to `usage["steps"]`, and the tokens of this call to `usage["tokens"]`. `messages` is the conversation as it was sent, without the reply.

```python starter
def charge(usage, messages, reply):
    usage["steps"] += 1
    usage["tokens"] += ...

usage = {"steps": 0, "tool_calls": 0, "tokens": 0}
reply = model(messages)
charge(usage, messages, reply)
print(reply)
print(usage)
```

```python solution
def charge(usage, messages, reply):
    usage["steps"] += 1
    usage["tokens"] += count_tokens(messages) + estimate_tokens(reply)

usage = {"steps": 0, "tool_calls": 0, "tokens": 0}
reply = model(messages)
charge(usage, messages, reply)
print(reply)
print(usage)
```

```python check
_need("charge", "usage")
assert callable(charge), "`charge` should be a function: `def charge(usage, messages, reply):`."
_u = {"steps": 0, "tool_calls": 0, "tokens": 0}
_two = [{"role": "user", "content": "abcdefgh"}, {"role": "assistant", "content": "abcdefghijkl"}]
charge(_u, _two, "abcdefghijklmnop")
assert _u["tokens"] == 9, "A conversation of 5 tokens and a reply of 4 tokens cost 9 tokens together: `usage[\"tokens\"] += count_tokens(messages) + estimate_tokens(reply)`."
assert _u["steps"] == 1 and _u["tool_calls"] == 0, "`charge` adds 1 to `usage[\"steps\"]` and leaves `usage[\"tool_calls\"]` alone, as in the starter."
charge(_u, _two, "abcd")
assert _u["tokens"] == 15 and _u["steps"] == 2, "A second call is added to the total: 9 + 5 + 1 = 15 tokens after two calls. Use `+=`."
assert isinstance(usage, dict) and usage.get("steps") == 1 and usage.get("tokens") == 44, "Keep the last lines of the starter: after one call for the question, `usage` should show 1 step and 44 tokens."
```

- hint: The input is `count_tokens(messages)`. The output is `estimate_tokens(reply)`.
- hint: `usage["tokens"] += count_tokens(messages) + estimate_tokens(reply)`

> success: The first call cost 44 tokens: 29 in, 15 out. The next call will send those 29 again, plus this reply, plus the result of the tool.

## step: budgeted-loop

Now the loop gets its limits. `max_steps` you know: the `for` loop ends after that many calls to the model. `max_tokens` is new. Before every call, compare the total so far with the budget, and stop if it is used up.

Complete `run_agent`. Fill in the test for the token budget, and charge every call. Whatever happens, the result has the same three keys: a `"status"` that says how the run ended, the `"answer"` (or `None`), and the `"usage"`. Code that uses the agent can then tell a finished run from a stopped one without reading the text.

```python starter
def run_agent(question, max_steps=6, max_tokens=2000):
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]
    usage = {"steps": 0, "tool_calls": 0, "tokens": 0}
    for _ in range(max_steps):
        if ...:
            return {"status": "stopped: token budget", "answer": None, "usage": usage}
        reply = model(messages)
        ...
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return {"status": "done", "answer": parsed[1], "usage": usage}
        usage["tool_calls"] += 1
        messages.append({"role": "tool", "content": call_tool(parsed[1], parsed[2])})
    return {"status": "stopped: step budget", "answer": None, "usage": usage}

print(run_agent("Which customers have an unpaid invoice?"))
print(run_agent("What is in the document parking-rules?"))
print(run_agent("What is in the document parking-rules?", max_tokens=250))
```

```python solution
def run_agent(question, max_steps=6, max_tokens=2000):
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}]
    usage = {"steps": 0, "tool_calls": 0, "tokens": 0}
    for _ in range(max_steps):
        if usage["tokens"] >= max_tokens:
            return {"status": "stopped: token budget", "answer": None, "usage": usage}
        reply = model(messages)
        charge(usage, messages, reply)
        messages.append({"role": "assistant", "content": reply})
        parsed = parse_reply(reply)
        if parsed[0] == "answer":
            return {"status": "done", "answer": parsed[1], "usage": usage}
        usage["tool_calls"] += 1
        messages.append({"role": "tool", "content": call_tool(parsed[1], parsed[2])})
    return {"status": "stopped: step budget", "answer": None, "usage": usage}

print(run_agent("Which customers have an unpaid invoice?"))
print(run_agent("What is in the document parking-rules?"))
print(run_agent("What is in the document parking-rules?", max_tokens=250))
```

```python check
_need("run_agent")
assert callable(run_agent), "`run_agent` should be a function: `def run_agent(question, max_steps=6, max_tokens=2000):`."
_r = run_agent("Which customers have an unpaid invoice?")
assert isinstance(_r, dict) and set(_r) == {"status", "answer", "usage"}, "`run_agent` should return a dictionary with the keys `\"status\"`, `\"answer\"` and `\"usage\"`, as in the starter."
assert _r["status"] == "done" and "Jonas Petrov" in str(_r["answer"]), "With the default budgets, the invoice question should end with the status `\"done\"` and an answer. The token test is `usage[\"tokens\"] >= max_tokens`."
assert _r["usage"]["steps"] == 4 and _r["usage"]["tool_calls"] == 3, "The invoice question takes 4 calls to the model and 3 tool calls. Count each call with `charge(usage, messages, reply)`, once, right after `model(messages)`."
assert _r["usage"]["tokens"] == 339, "The invoice question should cost 339 tokens in all. After every `model(messages)`, call `charge(usage, messages, reply)`, before the reply is appended to `messages`."
_r = run_agent("What is in the document parking-rules?")
assert _r["status"] == "stopped: step budget" and _r["answer"] is None and _r["usage"]["steps"] == 6, "For the missing document, the run should stop after 6 steps with the status `\"stopped: step budget\"`."
_r = run_agent("What is in the document parking-rules?", max_tokens=250)
assert _r["status"] == "stopped: token budget" and _r["answer"] is None, "With `max_tokens=250`, the run for the missing document should end with `\"stopped: token budget\"`. Before each call, test `usage[\"tokens\"] >= max_tokens`."
assert _r["usage"]["steps"] == 4, "With `max_tokens=250`, the run should stop before its fifth call: after four calls the total is past 250. Compare `usage[\"tokens\"]` with `max_tokens`, not with a fixed number."
assert run_agent("What is in the document returns-policy?", max_steps=1)["status"] == "stopped: step budget", "With `max_steps=1` there is one call to the model and no more. Keep `for _ in range(max_steps)`."
```

- hint: The budget is used up when `usage["tokens"]` has reached `max_tokens`. And every reply of the model has to be charged, with the function from the last step.
- hint: `if usage["tokens"] >= max_tokens:` and, after the call, `charge(usage, messages, reply)`

> success: The first run finished. The second went round in circles until the step budget stopped it, and the third was stopped earlier by the token budget. Each one says how it ended and what it used.

## step: cost

Tokens turn into money. Prices are quoted per million tokens. `PRICE` here is invented for the lesson: 3 euros per million. Real prices differ from model to model, and output tokens usually cost more than input tokens.

Write `cost(usage, price_per_million)`: the tokens of a run, divided by 1,000,000 and multiplied by the price. In Python you may write the million as `1_000_000`.

```python starter
PRICE = 3.0

def cost(usage, price_per_million):
    return ...

for question in ["Which customers have an unpaid invoice?", "What is in the document parking-rules?"]:
    result = run_agent(question)
    used = result["usage"]
    print(result["status"], "|", used["steps"], "steps |", used["tool_calls"], "tool calls | about", used["tokens"], "tokens")
    print("  10,000 runs like this: about", round(10000 * cost(used, PRICE), 2), "euros")
```

```python solution
PRICE = 3.0

def cost(usage, price_per_million):
    return usage["tokens"] / 1_000_000 * price_per_million

for question in ["Which customers have an unpaid invoice?", "What is in the document parking-rules?"]:
    result = run_agent(question)
    used = result["usage"]
    print(result["status"], "|", used["steps"], "steps |", used["tool_calls"], "tool calls | about", used["tokens"], "tokens")
    print("  10,000 runs like this: about", round(10000 * cost(used, PRICE), 2), "euros")
```

```python check
_need("cost")
assert callable(cost), "`cost` should be a function: `def cost(usage, price_per_million):`."
_c = cost({"steps": 1, "tool_calls": 0, "tokens": 500000}, 3.0)
assert isinstance(_c, (int, float)) and not isinstance(_c, bool), "`cost` should return a number: `usage[\"tokens\"] / 1_000_000 * price_per_million`."
assert abs(_c - 1.5) < 1e-9, "Half a million tokens at 3 euros per million cost 1.50 euros: `usage[\"tokens\"] / 1_000_000 * price_per_million`."
assert abs(cost({"steps": 1, "tool_calls": 0, "tokens": 2000000}, 0.5) - 1.0) < 1e-9, "`cost` should use both of its arguments: two million tokens at 0.50 per million cost 1.00."
assert cost({"steps": 0, "tool_calls": 0, "tokens": 0}, 3.0) == 0, "A run that used no tokens costs nothing."
```

- hint: The number of tokens is `usage["tokens"]`. Divide by a million, then multiply by the price.
- hint: `return usage["tokens"] / 1_000_000 * price_per_million`

> success: One run costs a fraction of a cent. Ten thousand of them is real money, and the run that found nothing cost more than the run that answered. Without budgets it would not have stopped at all.

## recap

You gave the agent a meter and two limits. `estimate_tokens` and `count_tokens` measure a conversation, `charge` keeps the running total of a run, and the loop stops with a clear status when the **step budget** or the **token budget** is used up. The usage comes back with every answer.

Three things differ in real systems. The API reports the exact number of tokens of each call, input and output separately, so you add up those numbers and keep the estimate for planning. Your token check comes before a call, so a run can pass the budget by one call: set the budget with that in mind, or add the size of the next input before you decide. And time is a budget too: a limit in seconds on the whole run is built the same way.

Next: when an agent gives a wrong answer, you need to see what it did.
