---
title: One prompt, sent again and again
summary: A model remembers nothing between calls. Keep the agent's whole state in one text: tools, question and a scratchpad of steps.
minutes: 11
level: Intermediate
concepts: ReAct, prompt template, scratchpad, observation, turn limit
---

A language model has no memory between calls. Each call starts from nothing: the model reads the text it is given, writes a reply, and forgets both. An agent that works in several steps therefore has to bring its own memory along, every time.

You met the pattern of thought, action and observation in the lesson "Thinking before acting". It is called ReAct, from "reasoning and acting". There the state was a list of messages, and a reply was read line by line. In this lesson the same pattern is kept in the form in which it was first written down: the whole state of the agent is **one text**.

That text is a template with four places:

- the descriptions of the tools, made from the functions as in the last lesson;
- the names of the tools;
- the user's question;
- the **scratchpad**: every step the agent has taken so far, each one a thought, an action and the observation that came back.

The program fills the template, sends it, reads one action out of the reply, runs it, writes the result onto the scratchpad, and sends the template again. The model's reply has a fixed form too: a thought, then the action as a small piece of JSON between two lines of three backticks. Such a marked-off piece of text is called a **fenced block**:

~~~text
Thought: I need the details of order O1005.
Action:
```
{"name": "order_details", "input": {"order_id": "O1005"}}
```
~~~

The agent is the assistant of Fernhill Garden Supply, with the orders table of the last lesson and two small tools that look things up. A third tool, `finish`, is how the model hands over its answer. `FENCE` in the setup is the three backticks, and `PROMPT` is the template.

`model` is a stand-in: a short Python function with fixed rules, written for this lesson so that it runs in your browser. It gets the prompt as one string, and everything it does it works out from that string. It is stubborn on purpose: when a tool finds nothing, it asks for the same thing again. A real agent calls a model's API at that one line, and nothing else in your code changes.

```python setup
import json
import re

# Fernhill Garden Supply, a made-up wholesaler of garden tools. One row per order.
ORDERS = [
    {"order_id": "O1001", "quantity": 40, "product_id": "P11", "customer_id": "C101", "country": "Germany"},
    {"order_id": "O1002", "quantity": 25, "product_id": "P14", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1003", "quantity": 12, "product_id": "P12", "customer_id": "C102", "country": "France"},
    {"order_id": "O1004", "quantity": 80, "product_id": "P11", "customer_id": "C103", "country": "Spain"},
    {"order_id": "O1005", "quantity": 60, "product_id": "P13", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1006", "quantity": 15, "product_id": "P15", "customer_id": "C105", "country": "Italy"},
    {"order_id": "O1007", "quantity": 30, "product_id": "P12", "customer_id": "C101", "country": "Germany"},
    {"order_id": "O1008", "quantity": 10, "product_id": "P11", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1009", "quantity": 120, "product_id": "P13", "customer_id": "C106", "country": "Germany"},
    {"order_id": "O1010", "quantity": 45, "product_id": "P14", "customer_id": "C102", "country": "France"},
    {"order_id": "O1011", "quantity": 20, "product_id": "P15", "customer_id": "C107", "country": "Poland"},
    {"order_id": "O1012", "quantity": 35, "product_id": "P12", "customer_id": "C104", "country": "Norway"},
    {"order_id": "O1013", "quantity": 50, "product_id": "P11", "customer_id": "C108", "country": "France"},
    {"order_id": "O1014", "quantity": 18, "product_id": "P13", "customer_id": "C105", "country": "Italy"},
    {"order_id": "O1015", "quantity": 70, "product_id": "P14", "customer_id": "C103", "country": "Spain"},
    {"order_id": "O1016", "quantity": 22, "product_id": "P15", "customer_id": "C106", "country": "Germany"},
]

def order_details(order_id: str) -> str:
    """Look up one order by its id, for example "O1005": quantity, product, customer and country."""
    for row in ORDERS:
        if row["order_id"] == order_id:
            return f"Order {order_id}: {row['quantity']} units of {row['product_id']} for customer {row['customer_id']}, to {row['country']}."
    return f"No order {order_id}."

def orders_of_customer(customer_id: str) -> str:
    """List the order ids of one customer, for example of "C104"."""
    found = [row["order_id"] for row in ORDERS if row["customer_id"] == customer_id]
    return ", ".join(found) if found else f"No orders for {customer_id}."

def finish(answer: str) -> str:
    """Give the final answer to the user. Use it as soon as you know the answer."""
    return answer

TOOLS = {func.__name__: func for func in [order_details, orders_of_customer, finish]}

def describe(func):
    """The text about one tool, read off its function: the last lesson in three lines."""
    schema = {name: kind.__name__ for name, kind in func.__annotations__.items() if name != "return"}
    return f"Tool: {func.__name__}\nWhat it does: {func.__doc__}\nArguments: {json.dumps(schema)}"

TOOL_TEXT = "\n\n".join(describe(func) for func in TOOLS.values())

FENCE = "`" * 3   # three backticks: the line above and below a fenced block

# The template. The four places in single braces are filled by .format.
# A brace that is meant as a brace is written twice in such a text.
PROMPT = """You are the customer-service assistant of Fernhill Garden Supply.
Answer the question at the end. You cannot see the orders yourself: use the tools.

Your tools:

{tools}

Reply with one thought and one action, in this form:

Thought: what you will do next, and why
Action:
~~~
{{"name": one of [{tool_names}], "input": {{the arguments of that tool}}}}
~~~

After each action you are shown its result on a line that starts with "Observation:".
When you know the answer, use the tool finish.

Question: {question}

Steps so far:
{scratchpad}""".replace("~~~", FENCE)

def say(thought, name, tool_input):
    """A reply in the form the prompt asks for: a thought, then one action in a fenced block."""
    blob = json.dumps({"name": name, "input": tool_input})
    return f"Thought: {thought}\nAction:\n{FENCE}\n{blob}\n{FENCE}"

def model(prompt):
    """A stand-in for a language model. It reads the prompt it is given, and nothing else.
    It is stubborn on purpose: when a tool finds nothing, it asks for the same thing again."""
    asked = re.search(r"^Question: (.+)$", prompt, re.MULTILINE)
    listed = re.search(r"one of \[(.*?)\]", prompt)
    names = listed.group(1).split(", ") if listed else []
    if not asked or "finish" not in names:
        return "I cannot work with this prompt: I find no question in it, or no list of tools."
    question = asked.group(1)
    seen = re.findall(r"^Observation: (.*)$", prompt.split("Steps so far:")[-1], re.MULTILINE)
    orders = re.findall(r"\bO\d{4}\b", question)
    customer = re.search(r"\bC\d{3}\b", question)
    if orders and "order_details" in names:
        if seen and not seen[-1].startswith("Order"):
            number = orders[min(len(seen), len(orders)) - 1]
            return say("That did not work. I will try once more.", "order_details", {"order_id": number})
        if len(seen) < len(orders):
            number = orders[len(seen)]
            return say(f"I need the details of order {number}.", "order_details", {"order_id": number})
        if "where" in question.lower():
            found = [re.search(r"Order (\w+): .* to (\w+)\.", line) for line in seen]
            text = " and ".join(f"order {m.group(1)} goes to {m.group(2)}" for m in found if m)
            return say("I have looked up every order.", "finish", {"answer": text[0].upper() + text[1:] + "."})
        return say("I have looked up every order.", "finish", {"answer": " ".join(seen)})
    if customer and "orders_of_customer" in names:
        number = customer.group()
        if not seen:
            return say(f"I need the orders of customer {number}.", "orders_of_customer", {"customer_id": number})
        if seen[-1].startswith("O"):
            count = len(seen[-1].split(", "))
            word = "order" if count == 1 else "orders"
            return say("The tool has listed the orders.", "finish", {"answer": f"Customer {number} has {count} {word}: {seen[-1]}."})
        return say("The tool found no orders.", "finish", {"answer": f"I found no orders for customer {number}."})
    return say("No tool is needed for this.", "finish", {"answer": "Ask me about an order such as O1005 or a customer such as C104."})
```

## step: fill-the-template

`PROMPT` is a string with four names in braces: `{tools}`, `{tool_names}`, `{question}` and `{scratchpad}`. The method `.format` puts a value in each place:

```python
"Dear {name}, your order {number} is ready.".format(name="Ana", number=7)
# "Dear Ana, your order 7 is ready."
```

Write `build_prompt(question, scratchpad)`. The tool descriptions are ready in `TOOL_TEXT`. Fill in the other three:

- the names of the tools in `TOOLS`, joined with `", "`. Joining a dictionary joins its keys;
- the question, as it is;
- the scratchpad. It is a list of strings, one for each step, and the prompt needs one text: join the steps with `"\n"`. At the start the list is empty, and so is that place in the prompt.

```python starter
def build_prompt(question, scratchpad):
    return PROMPT.format(
        tools=TOOL_TEXT,
        tool_names=...,
        question=...,
        scratchpad=...,
    )

question = "Where does order O1005 go?"
prompt = build_prompt(question, [])
print(prompt)
```

```python solution
def build_prompt(question, scratchpad):
    return PROMPT.format(
        tools=TOOL_TEXT,
        tool_names=", ".join(TOOLS),
        question=question,
        scratchpad="\n".join(scratchpad),
    )

question = "Where does order O1005 go?"
prompt = build_prompt(question, [])
print(prompt)
```

```python check
_need("build_prompt", "prompt")
assert callable(build_prompt), "`build_prompt` should be a function: `def build_prompt(question, scratchpad):`."
_q = "Where does order O1011 go?"
_p = build_prompt(_q, ["first step", "second step"])
assert isinstance(_p, str), "`build_prompt` should return the filled template, a string. Keep `return PROMPT.format(...)`."
assert TOOL_TEXT in _p, "Keep `tools=TOOL_TEXT` from the starter, so that the model is told about its tools."
assert "one of [order_details, orders_of_customer, finish]" in _p, "The names of the tools should be joined with a comma and a space: `tool_names=\", \".join(TOOLS)`."
assert "Question: " + _q in _p, "The question should go into the prompt as it is: `question=question`."
assert "['first step'" not in _p, "The scratchpad is a list, and the prompt shows it with brackets and quotes. Make one text of it: `scratchpad=\"\\n\".join(scratchpad)`."
assert _p.endswith("Steps so far:\nfirst step\nsecond step"), "The steps should come at the end, one after the other with a line break between them: `scratchpad=\"\\n\".join(scratchpad)`."
assert build_prompt(_q, []).endswith("Steps so far:\n"), "With an empty scratchpad, nothing should follow \"Steps so far:\". Use `\"\\n\".join(scratchpad)`."
assert prompt == PROMPT.format(tools=TOOL_TEXT, tool_names=", ".join(TOOLS), question="Where does order O1005 go?", scratchpad=""), "`prompt` should be the prompt for the starter's question with an empty scratchpad. Keep the last lines of the starter."
```

- hint: Two of the three are joins: `", ".join(TOOLS)` for the names and `"\n".join(scratchpad)` for the steps. The third is the parameter `question`.
- hint: `tool_names=", ".join(TOOLS),` then `question=question,` then `scratchpad="\n".join(scratchpad),`

> success: This is everything the model will know: who it is, three tools with their arguments, the form of a reply, the question, and under "Steps so far:" nothing yet. Each call of the agent sends this text again, with more at the bottom.

## step: read-the-action

Send the prompt, and the model answers with a thought and an action. The program needs the action as a dictionary. Two moves get it out of the reply.

First find the fenced block with a regular expression. The starter builds the pattern in `BLOCK`, between two fences:

- `(?:json)?` allows the word `json` after the opening fence. Models often label their blocks that way;
- `\s*` skips the line break that follows;
- `(.*?)` is the part you want. The question mark makes it stop at the first closing fence it meets.

A dot in a pattern stands for any character except a line break, and the JSON may run over several lines. Passing `re.DOTALL` as the third argument of `re.search` lets the dot match line breaks too.

Then turn the text into a dictionary with `json.loads`. `found.group(1)` is what the parentheses of the pattern caught.

A reply without a block, or with JSON that is broken, gives `None`. The loop will deal with that case, so `read_action` must not raise.

```python starter
reply = model(prompt)
print(reply)
print()

BLOCK = FENCE + r"(?:json)?\s*(.*?)" + FENCE

def read_action(reply):
    found = re.search(BLOCK, reply, ...)
    if found is None:
        return None
    try:
        return ...
    except json.JSONDecodeError:
        return None

action = read_action(reply)
print(action)
```

```python solution
reply = model(prompt)
print(reply)
print()

BLOCK = FENCE + r"(?:json)?\s*(.*?)" + FENCE

def read_action(reply):
    found = re.search(BLOCK, reply, re.DOTALL)
    if found is None:
        return None
    try:
        return json.loads(found.group(1))
    except json.JSONDecodeError:
        return None

action = read_action(reply)
print(action)
```

```python check
_need("read_action", "reply", "action")
assert callable(read_action), "`read_action` should be a function: `def read_action(reply):`."
def _quiet(text):
    try:
        return read_action(text)
    except Exception as _err:
        return _err
_want = {"name": "order_details", "input": {"order_id": "O1003"}}
_plain = "Thought: Look it up.\nAction:\n" + FENCE + "\n" + json.dumps(_want) + "\n" + FENCE
_r = _quiet(_plain)
assert not isinstance(_r, Exception), f"`read_action` stopped with an error: {_r!r}. Fill in the two gaps: `re.DOTALL` and `json.loads(found.group(1))`."
assert not isinstance(_r, str), "`read_action` returns the text of the block. Turn it into a dictionary: `return json.loads(found.group(1))`."
assert _r == _want, "For a reply with one fenced block, `read_action` should return the JSON inside it as a dictionary: `return json.loads(found.group(1))`."
_spread = "Thought: Look it up.\nAction:\n" + FENCE + "json\n" + json.dumps(_want, indent=2) + "\n" + FENCE
assert _quiet(_spread) == _want, "JSON that runs over several lines should be read too. Let the dot match line breaks: `re.search(BLOCK, reply, re.DOTALL)`."
assert _quiet("Thought: I am not sure what to do.") is None, "A reply without a fenced block should give `None`. Keep the `if found is None:` lines of the starter."
_broken = "Thought: Hm.\nAction:\n" + FENCE + "\n{\"name\": order_details}\n" + FENCE
assert _quiet(_broken) is None, "Broken JSON in the block should give `None`, without an error. Call `json.loads` inside the `try` of the starter."
assert action == {"name": "order_details", "input": {"order_id": "O1005"}}, "`action` should be the action in the model's reply to the first prompt. Keep `reply = model(prompt)` and `action = read_action(reply)`."
```

- hint: The third argument of `re.search` is a flag from the `re` module, the one that changes what the dot matches. The text to parse is `found.group(1)`.
- hint: `found = re.search(BLOCK, reply, re.DOTALL)` and `return json.loads(found.group(1))`

> success: The reply is text for people, with a thought in it. The action is `{'name': 'order_details', 'input': {'order_id': 'O1005'}}`: a name the registry knows and arguments the tool takes. The thought is not thrown away. It goes onto the scratchpad with the rest of the reply.

## step: observation

Now act on the action, and write down what happened.

`observe(action)` runs the tool and returns its result as text, the **observation**. You know the line from "Tools are functions": the function is `TOOLS[name]`, and two stars hand it the dictionary of arguments. Here the name is `action["name"]` and the arguments are `action["input"]`. The starter already turns every failure into a text that starts with `Error`, as in "When tools fail".

Then comes the move this lesson is named after. A step on the scratchpad is the model's reply, a line break, and a line with the observation:

```text
Observation: Order O1005: 60 units of P13 for customer C104, to Norway.
```

Append that one string to `scratchpad`. The starter prints the end of the next prompt, and asks the model again.

```python starter
def observe(action):
    if action is None:
        return "Error: no action found. End your reply with one JSON blob in a fenced block."
    try:
        return str(...)
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

observation = observe(action)
scratchpad = []
scratchpad.append(...)

next_prompt = build_prompt(question, scratchpad)
print(next_prompt[next_prompt.index("Question:"):])
print()
second = model(next_prompt)
print(second)
```

```python solution
def observe(action):
    if action is None:
        return "Error: no action found. End your reply with one JSON blob in a fenced block."
    try:
        return str(TOOLS[action["name"]](**action["input"]))
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

observation = observe(action)
scratchpad = []
scratchpad.append(reply + "\nObservation: " + observation)

next_prompt = build_prompt(question, scratchpad)
print(next_prompt[next_prompt.index("Question:"):])
print()
second = model(next_prompt)
print(second)
```

```python check
_need("observe", "observation", "scratchpad", "second")
assert callable(observe), "`observe` should be a function: `def observe(action):`."
_o = observe({"name": "order_details", "input": {"order_id": "O1003"}})
assert _o is not None and _o != "Ellipsis", "`observe` does not run a tool yet. Inside `str(...)`, call it: `TOOLS[action[\"name\"]](**action[\"input\"])`."
assert _o == order_details("O1003"), f"`observe` should return what the tool returns, here {order_details('O1003')!r}, not {_o!r}. Write `return str(TOOLS[action[\"name\"]](**action[\"input\"]))`."
assert observe({"name": "orders_of_customer", "input": {"customer_id": "C107"}}) == "O1011", "`observe` should run whichever tool the action names: `TOOLS[action[\"name\"]]`."
assert str(observe({"name": "no_such_tool", "input": {}})).startswith("Error"), "An unknown tool should give a text that starts with \"Error\". Keep the `try` and `except` lines of the starter around the call."
assert str(observe(None)).startswith("Error"), "For `None`, `observe` should return the error text of the starter. Keep its first two lines."
_reply = say("I need the details of order O1005.", "order_details", {"order_id": "O1005"})
_obs = order_details("O1005")
assert observation == _obs, "`observation` should be the result of the model's first action. Keep `observation = observe(action)`."
assert isinstance(scratchpad, list) and len(scratchpad) == 1 and isinstance(scratchpad[0], str), "`scratchpad` should hold one step, a string: `scratchpad.append(reply + \"\\nObservation: \" + observation)`."
assert scratchpad[0].startswith("Thought:"), "A step starts with the model's reply, thought and action. Append `reply + \"\\nObservation: \" + observation`."
assert "Observation: " + _obs in scratchpad[0], "The step should end with the word `Observation:`, a space and the observation: `reply + \"\\nObservation: \" + observation`."
assert scratchpad == [_reply + "\nObservation: " + _obs], "The observation belongs on a line of its own, right after the reply: `scratchpad.append(reply + \"\\nObservation: \" + observation)`."
assert "finish" in second and "Norway" in second, "`second` should be the model's reply to the prompt with the first step in it. Keep the last lines of the starter."
```

- hint: The tool call is `TOOLS[action["name"]](**action["input"])`. The step is three strings joined with `+`: the reply, `"\nObservation: "`, and the observation.
- hint: `return str(TOOLS[action["name"]](**action["input"]))` and `scratchpad.append(reply + "\nObservation: " + observation)`

> success: Look at the end of the prompt: the model's own thought and action are in it, followed by what the tool found. The model that reads this has never seen the first call. It finds the observation, sees that the question is answered, and asks for `finish` with "Order O1005 goes to Norway."

## step: the-loop

You did two turns by hand. A loop does as many as it takes:

1. fill the template with the question and the scratchpad, and send it;
2. read the action out of the reply;
3. if the action is the tool `finish`, the run is over: return the answer, which is in the action's input under `"answer"`;
4. otherwise run the tool, append the step, and go round again.

The loop is a `for` over `range(max_turns)`, so it cannot run for ever. If the turns run out, it returns `None` in place of an answer. It always returns the scratchpad as well, so that you can read what the agent did.

Fill in the test for `finish` and the answer to return.

```python starter
def run_agent(question, max_turns=6):
    scratchpad = []
    for turn in range(max_turns):
        reply = model(build_prompt(question, scratchpad))
        action = read_action(reply)
        if action is not None and ...:
            return ..., scratchpad
        scratchpad.append(reply + "\nObservation: " + observe(action))
    return None, scratchpad

answer, steps = run_agent("Where do orders O1005 and O1009 go?")
print(answer)
for number, step in enumerate(steps, start=1):
    print(f"--- step {number} ---")
    print(step)
```

```python solution
def run_agent(question, max_turns=6):
    scratchpad = []
    for turn in range(max_turns):
        reply = model(build_prompt(question, scratchpad))
        action = read_action(reply)
        if action is not None and action["name"] == "finish":
            return action["input"]["answer"], scratchpad
        scratchpad.append(reply + "\nObservation: " + observe(action))
    return None, scratchpad

answer, steps = run_agent("Where do orders O1005 and O1009 go?")
print(answer)
for number, step in enumerate(steps, start=1):
    print(f"--- step {number} ---")
    print(step)
```

```python check
_need("run_agent", "answer", "steps")
assert callable(run_agent), "`run_agent` should be a function: `def run_agent(question, max_turns=6):`."
def _run(q):
    try:
        return run_agent(q)
    except Exception as _err:
        return _err
_out = _run("Where does order O1003 go?")
assert not isinstance(_out, Exception), f"`run_agent` stopped with an error: {_out!r}. Stop only when the action is the tool finish: `action[\"name\"] == \"finish\"`."
assert isinstance(_out, tuple) and len(_out) == 2, "`run_agent` should return two things, the answer and the scratchpad. Keep the `return` lines of the starter."
_a, _s = _out
assert _a is not None, "The loop ran out of turns without an answer. Test for the tool finish: `if action is not None and action[\"name\"] == \"finish\":`."
assert not isinstance(_a, dict), "Return the answer itself, not the whole input of the action: `return action[\"input\"][\"answer\"], scratchpad`."
assert _a == "Order O1003 goes to France.", f"The answer to \"Where does order O1003 go?\" should be \"Order O1003 goes to France.\", not {_a!r}. Return `action[\"input\"][\"answer\"]`."
assert isinstance(_s, list) and len(_s) == 1 and "Observation: " + order_details("O1003") in _s[0], "The scratchpad should hold one step for this question, with the observation in it. Keep the `scratchpad.append` line of the starter."
_c = _run("Which orders does customer C102 have?")
assert isinstance(_c, tuple) and _c[0] == "Customer C102 has 2 orders: O1003, O1010.", "`run_agent` should work for other questions too, such as one about customer C102. Keep the starter's lines around the two gaps."
assert answer == "Order O1005 goes to Norway and order O1009 goes to Germany." and len(steps) == 2, "`answer` and `steps` should come from the starter's question about the two orders. Keep the line `answer, steps = run_agent(\"Where do orders O1005 and O1009 go?\")`."
```

- hint: An action is a dictionary with a `"name"` and an `"input"`. The run is over when the name is `"finish"`, and the input of `finish` has one entry, `"answer"`.
- hint: `if action is not None and action["name"] == "finish":` and `return action["input"]["answer"], scratchpad`

> success: Three calls of the model, two steps on the scratchpad, one answer: "Order O1005 goes to Norway and order O1009 goes to Germany." The third call made no step: its action was `finish`. Between the calls the model kept nothing. What looks like memory is your list of strings.

## step: out-of-turns

Ask about order O9999. There is none, and the tool says so: `No order O9999.` A sensible agent would pass that on. The stand-in asks for the same order again, and again. Real models do this now and then, which is why the loop has a limit.

The first lines of the starter run that question with four turns and print two things: the answer, which is `None`, and the length of the prompt at each turn. Each failed turn made the next prompt longer.

A user should never be shown `None`. Write `ask(question, max_turns=4)`: it runs the agent, and when there is no answer it returns a sentence that says so and names the limit, in this form:

```text
Sorry, I could not find that out in 4 turns.
```

```python starter
stuck = "Where does order O9999 go?"
answer, steps = run_agent(stuck, max_turns=4)
print(answer, "after", len(steps), "steps")
for n in range(len(steps)):
    print("turn", n + 1, "sent", len(build_prompt(stuck, steps[:n])), "characters")
print()

def ask(question, max_turns=4):
    answer, steps = run_agent(question, max_turns)
    if ...:
        return ...
    return answer

print(ask(stuck))
print(ask("Where does order O1011 go?"))
```

```python solution
stuck = "Where does order O9999 go?"
answer, steps = run_agent(stuck, max_turns=4)
print(answer, "after", len(steps), "steps")
for n in range(len(steps)):
    print("turn", n + 1, "sent", len(build_prompt(stuck, steps[:n])), "characters")
print()

def ask(question, max_turns=4):
    answer, steps = run_agent(question, max_turns)
    if answer is None:
        return f"Sorry, I could not find that out in {max_turns} turns."
    return answer

print(ask(stuck))
print(ask("Where does order O1011 go?"))
```

```python check
_need("ask")
assert callable(ask), "`ask` should be a function: `def ask(question, max_turns=4):`."
_s = ask("Where does order O9999 go?")
assert _s is not None, "`ask` still returns `None` when the turns run out. Test `if answer is None:` and return a sentence."
assert isinstance(_s, str) and _s.startswith("Sorry"), "When there is no answer, `ask` should return a sentence that starts with \"Sorry\": `return f\"Sorry, I could not find that out in {max_turns} turns.\"`."
assert "4" in _s, "The sentence should name the limit. Put `{max_turns}` in the f-string."
_t = ask("Where does order O9999 go?", max_turns=2)
assert isinstance(_t, str) and "2" in _t and "4" not in _t, "The number in the sentence should be the limit that was used, not always 4: `{max_turns}` in an f-string."
assert ask("Where does order O1011 go?") == "Order O1011 goes to Poland.", "When the agent has an answer, `ask` should return it unchanged. Keep the last line of the function, and say sorry only `if answer is None:`."
```

- hint: The agent's answer is `None` exactly when the turns ran out. Test for that with `is None`, and build the sentence with an f-string that holds `{max_turns}`.
- hint: `if answer is None:` and `return f"Sorry, I could not find that out in {max_turns} turns."`

> success: Four turns, four identical actions, no answer, and a prompt that grew from 981 to 1433 characters on the way. Every turn sends the whole text again, so a run that goes in circles costs more with each round. The limit ends it, and `ask` tells the user the truth.

## recap

The whole agent is a template and a loop around it:

```python
def build_prompt(question, scratchpad):
    return PROMPT.format(
        tools=TOOL_TEXT,
        tool_names=", ".join(TOOLS),
        question=question,
        scratchpad="\n".join(scratchpad),
    )

def read_action(reply):
    found = re.search(BLOCK, reply, re.DOTALL)
    if found is None:
        return None
    try:
        return json.loads(found.group(1))
    except json.JSONDecodeError:
        return None

def observe(action):
    if action is None:
        return "Error: no action found. End your reply with one JSON blob in a fenced block."
    try:
        return str(TOOLS[action["name"]](**action["input"]))
    except Exception as err:
        return f"Error: {type(err).__name__}: {err}"

def run_agent(question, max_turns=6):
    scratchpad = []
    for turn in range(max_turns):
        reply = model(build_prompt(question, scratchpad))
        action = read_action(reply)
        if action is not None and action["name"] == "finish":
            return action["input"]["answer"], scratchpad
        scratchpad.append(reply + "\nObservation: " + observe(action))
    return None, scratchpad
```

The model is called with one text and returns one text. Everything that carries over from one call to the next is in the scratchpad, and the scratchpad is in your program. That makes the agent easy to inspect: print the prompt, and you see exactly what the model saw.

Three things are different with a real model.

It tends to keep writing. Asked for a thought and an action, it may go on and write an observation of its own, which is an invention, and then a second thought. Loops of this kind therefore cut the reply off where the observation would start. Most APIs have a setting for it, a stop sequence: a text at which the reply ends.

It makes mistakes in the form: two blocks, a comment inside the JSON, a tool name that does not exist. `read_action` and `observe` turn each of these into an observation that starts with `Error`, and the model can read it and try again.

And the cost grows as you saw in the last step. The model reads the whole prompt at every turn, so a long scratchpad is paid for again and again. The lesson "Budgets" is about that.

Chat services today mostly keep the state as a list of messages, with fields of their own for tool requests, as in "Thinking before acting". The idea under both forms is the same: the model keeps nothing, so the program sends everything.

Next: looking up one order at a time does not answer "How many units does customer C104 have on order?". The agent gets a tool that can ask the table questions.
