## message
title: One message
level: Beginner
lesson: messages-and-roles
def: chat(system, question)
gives: [{'role': 'system', 'content': 'Be brief.'}, {'role': 'user', 'content': 'Hi'}]

Return the list of two messages for a chat model, each a dictionary with a `"role"` and a `"content"`: first the instructions with the role `system`, then the question with the role `user`.

```python solution
def chat(system, question):
    return [{"role": "system", "content": system}, {"role": "user", "content": question}]
```

```python cases
"Be brief.", "Hi"
"Answer in French.", "What is 2 + 2?"
```

## fill
title: Fill in the template
level: Beginner
lesson: prompt-templates
def: fill(template, values)
gives: 'Translate hello to French.'

`template` has names in curly brackets, such as `{word}`. Return it with each name replaced by its value from the dictionary.

```python solution
def fill(template, values):
    return template.format(**values)
```

```python cases
"Translate {word} to {language}.", {"word": "hello", "language": "French"}
"No names here", {}
"{a}{a}", {"a": "x"}
```

## examples
title: Show some examples
level: Beginner
lesson: few-shot-examples
def: few_shot(examples, question)
gives: 'Q: 1+1\nA: 2\nQ: 2+3\nA:'

`examples` is a list of `(question, answer)` pairs. Write each as two lines, `Q: ` and the question, then `A: ` and the answer. End with the new question and a line that says just `A:`. Return it as one text, with the lines joined by `\n`.

```python solution
def few_shot(examples, question):
    lines = []
    for q, a in examples:
        lines += [f"Q: {q}", f"A: {a}"]
    return "\n".join(lines + [f"Q: {question}", "A:"])
```

```python cases
[("1+1", "2")], "2+3"
[], "Why?"
[("a", "b"), ("c", "d")], "e"
```

## last-user
title: The last question
level: Beginner
lesson: conversation-memory
def: last_question(messages)
gives: 'And Rome?'

Each message is a dictionary with a `"role"` and a `"content"`. Return the content of the last message whose role is `user`, or `None` if there is none.

```python solution
def last_question(messages):
    for message in reversed(messages):
        if message["role"] == "user":
            return message["content"]
    return None
```

```python cases
[{"role": "user", "content": "Where is Oslo?"}, {"role": "assistant", "content": "Norway"}, {"role": "user", "content": "And Rome?"}, {"role": "assistant", "content": "Italy"}]
[{"role": "system", "content": "Be kind"}]
[]
```

## allowed
title: Only these tools
level: Beginner
lesson: guardrails
def: allowed(calls, permitted)
gives: ['search']

`calls` is a list of tool names an agent asked for. Return those that are in `permitted`, in the same order.

```python solution
def allowed(calls, permitted):
    return [name for name in calls if name in permitted]
```

```python cases
["search", "delete_all"], ["search", "add"]
["add", "add"], ["add"]
["x"], []
```

## cost
title: What did it cost?
level: Beginner
lesson: budgets
def: cost(calls, price_in, price_out)
gives: 0.02

Each call is a pair `(tokens_in, tokens_out)`. The prices are for one million tokens. Return the total cost.

```python solution
def cost(calls, price_in, price_out):
    return sum(i * price_in + o * price_out for i, o in calls) / 1_000_000
```

```python cases
[(1000, 500), (3000, 300)], 3, 10
[(1_000_000, 0)], 2, 8
[], 1, 1
```

## overlap
title: Words in common
level: Beginner
lesson: bag-of-words
def: overlap(a, b)
gives: 2

Return how many different words two texts have in common. Capitals do not matter.

```python solution
def overlap(a, b):
    return len(set(a.lower().split()) & set(b.lower().split()))
```

```python cases
"The cat sat", "the cat ran"
"red red red", "red"
"", "a"
```

## find-json
title: The JSON in the reply
level: Intermediate
lesson: structured-output
def: read_json(reply)
gives: {'city': 'Oslo'}

A model was asked for JSON but may write words around it. Return the object between the first `{` and the last `}` as a dictionary, or `None` if there is none or it is not valid JSON.

```python solution
import json


def read_json(reply):
    try:
        return json.loads(reply[reply.index("{") : reply.rindex("}") + 1])
    except ValueError:
        return None
```

```python cases
'Sure! {"city": "Oslo"} Anything else?'
'{"a": {"b": 1}}'
'no json here'
'{broken}'
```

## overlapping-chunks
title: Chunks that overlap
level: Intermediate
lesson: chunking
def: chunks(words, size, overlap)
gives: [['a', 'b', 'c'], ['c', 'd', 'e']]

Cut the list of words into chunks of `size` words. Each chunk starts with the last `overlap` words of the one before. Stop as soon as a chunk reaches the end of the list. `overlap` is smaller than `size`, and the list is never empty.

```python solution
def chunks(words, size, overlap):
    out = []
    start = 0
    while True:
        out.append(words[start : start + size])
        if start + size >= len(words):
            return out
        start += size - overlap
```

```python cases
["a", "b", "c", "d", "e"], 3, 1
["a", "b"], 5, 2
["a", "b", "c", "d"], 2, 0
```

## recall-at-k
title: Did the search find it?
level: Intermediate
lesson: retrieval-quality
def: recall_at(results, relevant, k)
gives: 0.5

`results` is the ranked list a search returned, and `relevant` the documents it should have found. Return the share of `relevant` that is among the first `k` results. If `relevant` is empty, return 0.

```python solution
def recall_at(results, relevant, k):
    if not relevant:
        return 0
    return len(set(results[:k]) & set(relevant)) / len(relevant)
```

```python cases
["d1", "d7", "d3"], ["d1", "d3"], 2
["d1", "d7", "d3"], ["d1", "d3"], 3
["d1"], [], 1
```

## parse-action
title: Read the action
level: Intermediate
lesson: react
def: action(text)
gives: ('search', 'weather in Oslo')

An agent writes a line such as `Action: search[weather in Oslo]`, among other lines. Return the pair `(tool, input)` of the first such line, or `None` if there is none.

```python solution
import re


def action(text):
    found = re.search(r"^Action: (\w+)\[(.*)\]\s*$", text, re.MULTILINE)
    return found.groups() if found else None
```

```python cases
"Thought: I need the weather.\nAction: search[weather in Oslo]"
"Action: add[2, 3]\nObservation: 5"
"Final answer: 5"
```

## check-args
title: Are the arguments right?
level: Intermediate
lesson: tool-schemas
def: problems(args, schema)
gives: ['missing: city', 'unknown: town']

`schema` is a dictionary from an argument's name to `True` if it is required and `False` if not. Return a list of problems: `missing: NAME` for each required argument that is not in `args`, in the order of the schema, then `unknown: NAME` for each argument that is not in the schema, in the order of `args`.

```python solution
def problems(args, schema):
    missing = [f"missing: {name}" for name, required in schema.items() if required and name not in args]
    return missing + [f"unknown: {name}" for name in args if name not in schema]
```

```python cases
{"town": "Oslo"}, {"city": True, "days": False}
{"city": "Oslo"}, {"city": True, "days": False}
{}, {}
```

## mask-data
title: Hide the addresses
level: Intermediate
lesson: guardrails
def: hide(text)
gives: 'Write to [email] today'

Before a text goes to a model, replace each word that contains an `@` by `[email]`. Words are separated by single spaces.

```python solution
def hide(text):
    return " ".join("[email]" if "@" in word else word for word in text.split(" "))
```

```python cases
"Write to ana@example.org today"
"a@b.c and d@e.f"
"nothing to hide"
```

## retry
title: Try again
level: Intermediate
lesson: when-tools-fail
def: retry(tool, attempts)
gives: 'done'

`tool` is a function without arguments that may raise an error. Call it until it works, at most `attempts` times, and return its result. If it never works, return `"failed"`.

```python solution
def retry(tool, attempts):
    for _ in range(attempts):
        try:
            return tool()
        except Exception:
            pass
    return "failed"
```

```python cases
lambda: "done", 3
lambda: 1 / 0, 2
(lambda left: lambda: left.pop() and left[5] if left else "third time")([1, 1]), 3
(lambda left: lambda: left.pop() and left[5] if left else "third time")([1, 1]), 2
```

## loop
title: The agent loop
level: Advanced
lesson: agent-loop
def: agent(model, tools, question)
gives: '5'

`model` takes the list of messages so far and returns a dictionary: either `{"tool": NAME, "input": TEXT}` or `{"answer": TEXT}`. The messages start as a list with the question. For a tool, call `tools[NAME]` with the input and add its result to the messages. Repeat until there is an answer, and return it.

```python solution
def agent(model, tools, question):
    messages = [question]
    while True:
        step = model(messages)
        if "answer" in step:
            return step["answer"]
        messages.append(tools[step["tool"]](step["input"]))
```

```python cases
lambda m: {"answer": m[-1]} if len(m) > 1 else {"tool": "len", "input": "hello"}, {"len": lambda t: str(len(t))}, "How long is hello?"
lambda m: {"answer": "hi"}, {}, "hello"
lambda m: {"answer": " ".join(m)} if len(m) > 2 else {"tool": "up", "input": m[-1]}, {"up": str.upper}, "go"
```

## budget-stop
title: Stop before it gets expensive
level: Advanced
lesson: stopping-and-limits
def: steps_within(costs, limit)
gives: 2

An agent's steps cost the amounts in `costs`, in order. It may only take a step if the total, that step included, stays at or below `limit`, and it stops at the first step that would go over. Return how many steps it takes.

```python solution
def steps_within(costs, limit):
    spent = 0
    for taken, cost in enumerate(costs):
        if spent + cost > limit:
            return taken
        spent += cost
    return len(costs)
```

```python cases
[3, 4, 5, 1], 8
[1, 1], 2
[9], 1
[], 0
```

## route-card
title: Who can do it?
level: Advanced
lesson: dynamic-routing
def: route(task, cards)
gives: 'translator'

`cards` is a list of dictionaries, one per agent, with a `"name"` and a list of `"skills"` (single words in small letters). Return the name of the agent with the most skills that appear as words in `task`. Capitals in the task do not matter. If there is a tie, return the first, and if no skill fits, return `None`.

```python solution
def route(task, cards):
    words = set(task.lower().split())
    best, most = None, 0
    for card in cards:
        fits = len(words & set(card["skills"]))
        if fits > most:
            best, most = card["name"], fits
    return best
```

```python cases
"Translate this letter to French", [{"name": "writer", "skills": ["letter"]}, {"name": "translator", "skills": ["translate", "french"]}]
"Book a flight", [{"name": "a", "skills": ["cook"]}]
"sum and plot", [{"name": "x", "skills": ["sum"]}, {"name": "y", "skills": ["plot"]}]
```

## tfidf
title: Rare words count more
level: Advanced
lesson: tf-idf
def: weight(word, text, texts)
gives: 1.3862943611198906

Return the TF-IDF weight of `word` in `text`: how often it appears in `text`, times the natural logarithm of the number of `texts` divided by how many of them contain the word. If no text contains it, return 0. Split at spaces.

```python solution
import math


def weight(word, text, texts):
    having = sum(word in t.split() for t in texts)
    if not having:
        return 0
    return text.split().count(word) * math.log(len(texts) / having)
```

```python cases
"cat", "cat and cat", ["cat and cat", "a dog"]
"the", "the cat", ["the cat", "the dog"]
"zebra", "the cat", ["the cat"]
```
