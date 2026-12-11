---
title: Checking your own work
summary: A second model call reviews the agent's answer against the task. Answer, critique, revise, and stop after a few rounds.
minutes: 10
level: Advanced
concepts: reflection, critic, revision loop, round limit
---

An agent's first answer is a draft. It can leave out part of the task, get a number wrong or ignore a rule, and the loop you know returns it all the same: the loop stops when the model answers, not when the answer is good.

**Reflection** adds a check before the answer goes out. A second model call, the **critic**, reads the task and the answer, and replies `OK` or says what is missing. If something is missing, the critique goes back into the helper's conversation, and the helper writes the answer again. Answer, critique, revise, for at most a few rounds.

In this lesson you build that loop for the support helper of Juniper Tea, the tea shop of this track. A customer's message is the task.

`model` and `critic` are stand-ins: short functions with fixed rules, written for this lesson so that it runs in your browser. `model` has one flaw built in, so that there is something to catch: its first draft answers only the first question in a message. It fixes what a review names. `critic` checks that every subject of the task appears in the answer, and that the answer keeps to a word limit when the task sets one. A real agent calls a real language model at both lines, with the two system messages of the setup, and nothing else in your code changes.

```python setup
import re

# What the support helper of Juniper Tea knows: a subject, and the sentence that answers it.
FACTS = {
    "order A102": "Order A102 arrives on Thursday.",
    "Norway": "Yes, we ship to Norway. It takes five days.",
    "Sunday": "The shop is closed on Sunday.",
    "teapot": "Yes, we sell two teapots, one of cast iron and one of glass.",
}
SYSTEM = "You are the support helper of Juniper Tea, a small tea shop. Answer every question of the customer."
CRITIC_SYSTEM = ("You are a careful reviewer. You get a task and an answer. Reply OK if the answer does "
                 "everything the task asks. Otherwise say in one sentence what is missing or wrong.")

def subjects(text):
    """The subjects of FACTS that a text mentions, in the order they appear in it."""
    text = text.lower()
    found = [(text.find(subject.lower()), subject) for subject in FACTS if subject.lower() in text]
    return [subject for _, subject in sorted(found)]

def model(messages):
    """A stand-in for the support helper. Its first draft answers only the first question."""
    task = messages[1]["content"]
    if len(messages) < 4:
        return " ".join(FACTS[s] for s in subjects(task)[:1]) or "How can I help you?"
    previous, note = messages[-2]["content"], messages[-1]["content"]
    if "too long" in note.lower():
        return re.split(r"(?<=[.?]) ", previous)[0]
    added = [FACTS[s] for s in subjects(note) if s.lower() not in previous.lower()]
    return " ".join([previous] + added)

def critic(messages):
    """A stand-in for a second model call, a reviewer: it checks an answer against its task."""
    found = re.search(r"Task:(.*)Answer:(.*)", str(messages[-1]["content"]), re.DOTALL)
    if not found:
        return "Please send me the task and the answer."
    task, answer = found.group(1), found.group(2)
    missing = [s for s in subjects(task) if s.lower() not in answer.lower()]
    if missing:
        return "Missing: an answer about " + " and ".join(missing) + "."
    limit = re.search(r"at most (\d+) words", task)
    if limit and len(answer.split()) > int(limit.group(1)):
        return f"Too long: {len(answer.split())} words, and the task allows at most {limit.group(1)}."
    return "OK"

task = "Hello, this is Dana. When does order A102 arrive? And do you ship to Norway?"
```

## step: first-draft

Start with the draft. Write `start(task)`: it returns a new conversation of two messages, the system message with the content `SYSTEM` and the user's message with the content `task`. The starter sends it to the model and prints the task and the draft side by side.

```python starter
def start(task):
    return [
        {"role": "system", "content": SYSTEM},
        ...,
    ]

messages = start(task)
draft = model(messages)
print("Task: ", task)
print("Draft:", draft)
```

```python solution
def start(task):
    return [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": task},
    ]

messages = start(task)
draft = model(messages)
print("Task: ", task)
print("Draft:", draft)
```

```python check
_need("start", "draft")
assert callable(start), "`start` should be a function: `def start(task):`."
_out = start("Are you open on Sunday?")
assert isinstance(_out, list) and len(_out) == 2, "`start` should return a list of two messages: the system message and the user's message."
assert _out[0] == {"role": "system", "content": SYSTEM}, "Keep the first message of the starter: `{\"role\": \"system\", \"content\": SYSTEM}`."
assert _out[1] == {"role": "user", "content": "Are you open on Sunday?"}, "The second message should be `{\"role\": \"user\", \"content\": task}`, for any task."
assert start("a") is not start("a"), "`start` should build a new list every time it is called."
assert draft == "Order A102 arrives on Thursday.", "`draft` should be the model's reply to `start(task)`. Keep the lines of the starter."
```

- hint: The second message is a dictionary with the role `"user"` and `task` as its content.
- hint: `{"role": "user", "content": task},`

> success: One sentence, and it is right. But Dana asked two questions, and the draft answers only the first. The loop would send it as it is: nothing in the program compares the answer with the task.

## step: review

The critic is one more model call, with a conversation of its own: its system message, `CRITIC_SYSTEM`, and one user message that holds the task and the answer, in this form:

```python
f"Task: {task}\nAnswer: {answer}"
```

The critic sees nothing of the helper's conversation. That is on purpose: a reviewer that sees only the task and the result judges the result, not the reasoning that led to it.

Write `review(task, answer)`, which returns what the critic replies. (The stand-in does not read `CRITIC_SYSTEM`. A real reviewer model has nothing else to go on.)

```python starter
def review(task, answer):
    messages = [
        {"role": "system", "content": CRITIC_SYSTEM},
        ...,
    ]
    return critic(messages)

print(review(task, draft))
print(review(task, "Order A102 arrives on Thursday. Yes, we ship to Norway."))
```

```python solution
def review(task, answer):
    messages = [
        {"role": "system", "content": CRITIC_SYSTEM},
        {"role": "user", "content": f"Task: {task}\nAnswer: {answer}"},
    ]
    return critic(messages)

print(review(task, draft))
print(review(task, "Order A102 arrives on Thursday. Yes, we ship to Norway."))
```

```python check
_need("review")
assert callable(review), "`review` should be a function: `def review(task, answer):`."
_seen = []
_real = critic
def critic(messages):
    _seen.append(messages)
    return _real(messages)
try:
    _r = review("Do you sell a teapot? Are you open on Sunday?", "The shop is closed on Sunday.")
except Exception as _e:
    _r = _e
finally:
    critic = _real
assert len(_seen) == 1, "`review` should call `critic` once, with the list `messages`. Keep the last line of the starter."
_m = _seen[0]
assert isinstance(_m, list) and len(_m) == 2 and all(isinstance(m, dict) for m in _m), "The critic should get a conversation of its own with two messages: its system message and one user message."
assert _m[0] == {"role": "system", "content": CRITIC_SYSTEM}, "Keep the first message of the starter: `{\"role\": \"system\", \"content\": CRITIC_SYSTEM}`."
assert _m[1].get("role") == "user", "The second message should have the role `\"user\"`."
_c = str(_m[1].get("content"))
assert "Do you sell a teapot?" in _c and "The shop is closed on Sunday." in _c, "The user message should hold both the task and the answer: `f\"Task: {task}\\nAnswer: {answer}\"`."
assert _r == "Missing: an answer about teapot.", "Write the user message as `f\"Task: {task}\\nAnswer: {answer}\"`, so that the critic can tell the task from the answer, and return what `critic` replies."
assert review("Are you open on Sunday?", "The shop is closed on Sunday.") == "OK", "`review` should work for any task and answer, and a full answer should get `OK`."
```

- hint: The second message has the role `"user"`, and its content is the f-string above.
- hint: `{"role": "user", "content": f"Task: {task}\nAnswer: {answer}"},`

> success: "Missing: an answer about Norway." for the draft, and "OK" for the answer with both sentences. The critic does not know the answers. It only checks the answer against the task.

## step: revise

A critique is only useful if the helper gets to read it. Write `revise(messages, answer, feedback)`. It continues the helper's conversation: it appends the old answer with the role `"assistant"`, then the note (which has the feedback in it) with the role `"user"`, and returns the model's new answer.

Now the model can see what it wrote and what is wrong with it.

```python starter
def revise(messages, answer, feedback):
    note = f"A reviewer checked your answer. {feedback} Write the whole answer again, with this fixed."
    ...
    ...
    return model(messages)

feedback = review(task, draft)
revised = revise(messages, draft, feedback)
print(revised)
print(review(task, revised))
```

```python solution
def revise(messages, answer, feedback):
    note = f"A reviewer checked your answer. {feedback} Write the whole answer again, with this fixed."
    messages.append({"role": "assistant", "content": answer})
    messages.append({"role": "user", "content": note})
    return model(messages)

feedback = review(task, draft)
revised = revise(messages, draft, feedback)
print(revised)
print(review(task, revised))
```

```python check
_need("revise", "revised")
assert callable(revise), "`revise` should be a function: `def revise(messages, answer, feedback):`."
_m = start("Are you open on Sunday? Do you sell a teapot?")
_d = model(_m)
try:
    _r = revise(_m, _d, "Missing: an answer about teapot.")
except Exception as _e:
    _r = _e
assert not isinstance(_r, Exception), f"`revise` stopped with an error: {_r!r}."
assert isinstance(_m, list) and len(_m) == 4, "`revise` should append two messages to `messages`: the old answer and the note. Afterwards the conversation has four."
assert all(isinstance(m, dict) for m in _m) and [m.get("role") for m in _m] == ["system", "user", "assistant", "user"], "Append the old answer with the role `\"assistant\"` first, then the note with the role `\"user\"`."
assert _m[2].get("content") == _d, "The assistant message should hold the old answer: `{\"role\": \"assistant\", \"content\": answer}`."
assert "Missing: an answer about teapot." in str(_m[3].get("content")), "The user message should be the note, with the feedback in it: `{\"role\": \"user\", \"content\": note}`."
assert _r == "The shop is closed on Sunday. Yes, we sell two teapots, one of cast iron and one of glass.", "`revise` should return the model's new answer. Keep `return model(messages)` from the starter."
assert revised == FACTS["order A102"] + " " + FACTS["Norway"], "`revised` should be `revise(messages, draft, feedback)`: the new answer to Dana."
```

- hint: Two appends, in the order the model should read them: first what it said, then what the reviewer said about it.
- hint: `messages.append({"role": "assistant", "content": answer})` and `messages.append({"role": "user", "content": note})`

> success: Both questions are answered now, and the critic says OK. The model fixed exactly what the review named: the critique is the only way the flaw got into its conversation.

## step: loop

One round by hand worked. Now the loop: answer, review, and while the review is not `OK`, revise and review again. Some answers need no revision, some need two, and some never pass, so the loop goes round **at most** `max_rounds` times.

`reflect(task, max_rounds=3)` returns two things: the last answer and the last review. Fill in the stop test and the two lines of a round. The `print` lines show each round.

```python starter
def reflect(task, max_rounds=3):
    messages = start(task)
    answer = model(messages)
    feedback = review(task, answer)
    print("draft:  ", answer, "|", feedback)
    for _ in range(max_rounds):
        if ...:
            break
        answer = ...
        feedback = ...
        print("revised:", answer, "|", feedback)
    return answer, feedback

answer, feedback = reflect(task)
print(answer)
```

```python solution
def reflect(task, max_rounds=3):
    messages = start(task)
    answer = model(messages)
    feedback = review(task, answer)
    print("draft:  ", answer, "|", feedback)
    for _ in range(max_rounds):
        if feedback == "OK":
            break
        answer = revise(messages, answer, feedback)
        feedback = review(task, answer)
        print("revised:", answer, "|", feedback)
    return answer, feedback

answer, feedback = reflect(task)
print(answer)
```

```python check
_need("reflect")
assert callable(reflect), "`reflect` should be a function: `def reflect(task, max_rounds=3):`."
_STRICT = "When does order A102 arrive, and do you ship to Norway? Please answer in at most 10 words."
_calls = {"model": 0, "critic": 0}
_real_model, _real_critic = model, critic
def model(messages):
    _calls["model"] += 1
    return _real_model(messages)
def critic(messages):
    _calls["critic"] += 1
    return _real_critic(messages)
def _run(*args):
    _calls["model"] = _calls["critic"] = 0
    try:
        return reflect(*args), dict(_calls)
    except Exception as error:
        return error, dict(_calls)
try:
    _a, _a_calls = _run("Are you open on Sunday? Do you sell a teapot?")
    _b, _b_calls = _run("Are you open on Sunday?")
    _c, _c_calls = _run(_STRICT, 2)
finally:
    model, critic = _real_model, _real_critic
assert not isinstance(_a, Exception), f"`reflect` stopped with an error: {_a!r}."
assert isinstance(_a, tuple) and len(_a) == 2, "`reflect` should return two things. Keep `return answer, feedback` from the starter."
assert _a == (FACTS["Sunday"] + " " + FACTS["teapot"], "OK"), "For a task with two questions, `reflect` should revise once and return the fixed answer with the review `\"OK\"`. A round is `answer = revise(messages, answer, feedback)`, then `feedback = review(task, answer)`."
assert _a_calls == {"model": 2, "critic": 2}, f"That task should take 2 calls to `model` and 2 to `critic`, not {_a_calls}. Revise once per round, and review each new answer once."
assert _b == (FACTS["Sunday"], "OK") and _b_calls == {"model": 1, "critic": 1}, "When the first review says `OK`, stop at once: `if feedback == \"OK\": break`."
assert _c_calls == {"model": 3, "critic": 3}, f"`reflect(task, 2)` should revise at most 2 times: 3 calls to `model` and 3 to `critic`, not {_c_calls}. Keep the `for` line of the starter."
assert (answer, feedback) == (FACTS["order A102"] + " " + FACTS["Norway"], "OK"), "Run `answer, feedback = reflect(task)` as in the starter."
```

- hint: Stop when the critic is satisfied. Otherwise the round is the step before this one: revise, then review the new answer.
- hint: `if feedback == "OK":`, then `answer = revise(messages, answer, feedback)` and `feedback = review(task, answer)`

> success: The draft comes back with "Missing: an answer about Norway.", the revised answer with "OK", and the loop stops after one revision. For a task the draft gets right, it makes one call to each and stops.

## step: hand-over

Not every task can be satisfied. Dana's friend asks the same two questions and adds a rule: "Please answer in at most 10 words." The full answer has 14 words. When the critic says it is too long, the stand-in shortens it by dropping the second sentence, and then the answer about Norway is missing again. Fix one thing, break the other: the loop would go round for ever without `max_rounds`.

When the rounds run out without an `OK`, the answer has not passed the check, and it should not go to the customer as if it had. Write `answer_customer(task, max_rounds=3)`: it returns the answer if the last review is `OK`, and otherwise prints the case for a person to look at and returns `HANDOVER`.

```python starter
HANDOVER = "Thank you for your message. A colleague will write to you today."

def answer_customer(task, max_rounds=3):
    answer, feedback = reflect(task, max_rounds)
    if ...:
        return answer
    print("For a person to check:", answer, "|", feedback)
    return ...

strict = "When does order A102 arrive, and do you ship to Norway? Please answer in at most 10 words."
print(answer_customer(task))
print(answer_customer(strict))
```

```python solution
HANDOVER = "Thank you for your message. A colleague will write to you today."

def answer_customer(task, max_rounds=3):
    answer, feedback = reflect(task, max_rounds)
    if feedback == "OK":
        return answer
    print("For a person to check:", answer, "|", feedback)
    return HANDOVER

strict = "When does order A102 arrive, and do you ship to Norway? Please answer in at most 10 words."
print(answer_customer(task))
print(answer_customer(strict))
```

```python check
_need("answer_customer", "HANDOVER")
assert callable(answer_customer), "`answer_customer` should be a function: `def answer_customer(task, max_rounds=3):`."
_STRICT = "When does order A102 arrive, and do you ship to Norway? Please answer in at most 10 words."
try:
    _a = answer_customer("Are you open on Sunday? Do you sell a teapot?")
    _b = answer_customer(_STRICT)
    _c = answer_customer("Are you open on Sunday? Do you sell a teapot?", 0)
except Exception as _e:
    _a = _b = _c = _e
assert not isinstance(_a, Exception), f"`answer_customer` stopped with an error: {_a!r}."
assert _a == FACTS["Sunday"] + " " + FACTS["teapot"], "An answer the critic approved should go to the customer: `if feedback == \"OK\": return answer`."
assert _b == HANDOVER, "When the critic is still not satisfied after the last round, do not send the answer: `return HANDOVER`."
assert _c == HANDOVER, "Pass `max_rounds` on to `reflect`: with `max_rounds=0` there is no revision, and the draft with one question unanswered should not go out."
```

- hint: The test is the same as the one that ends the loop in `reflect`. The other way out returns the hand-over text.
- hint: `if feedback == "OK":` and `return HANDOVER`

> success: Dana gets her answer. For the strict task the review goes Missing, Too long, Missing, Too long, and after three revisions the customer gets the hand-over and a person gets the case, with the last review that says why.

## recap

You built an agent that checks its work before it answers:

- `review`, a second model call with its own system message, which sees the task and the answer and nothing else;
- `revise`, which puts the old answer and the critique into the conversation and asks again;
- `reflect`, which goes round until the critic says `OK`, at most `max_rounds` times;
- `answer_customer`, which sends only approved answers and hands the rest to a person.

A real critic is a language model, and it is wrong sometimes in both directions: it passes an answer with a mistake in it, or it asks for a change that is not needed. A critic that is the same model as the writer tends to share its blind spots. A different prompt helps, a different model helps more, and a check in code is best where one is possible: Python counts words exactly, and a model only roughly. Each round also costs two more calls, so keep the limit low and review where a wrong answer costs more than the calls.

Next: several agents that work together, each with its own job, system message and tools.
