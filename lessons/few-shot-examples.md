---
title: Few-shot examples
summary: Show the model what you want instead of describing it: put example questions and answers into the conversation.
minutes: 9
level: Intermediate
concepts: few-shot, examples, classification, accuracy
---

There are two ways to tell a model what you want. You can **describe** the task: which answers are allowed, what each one means, how to write them. Or you can **show** it: here is a message, here is the answer I want, and here is another. Showing is often shorter and more exact. A prompt with a handful of examples is called a **few-shot** prompt.

The help desk of Larkspur Tea wants every incoming message sorted into one of three queues: `shipping`, `billing` or `advice`. In this lesson you turn a list of examples into messages, build a classifier from them, and measure how much each example helps.

`model(messages)` is again a stand-in written for this lesson, so that it runs in your browser. It looks for examples in the conversation and answers the last message the way the most similar example was answered, where "similar" means sharing the most words of four letters or more. A real program calls a real language model at that line, and the rest of your code stays as it is.

```python setup
import re

system = "You sort the messages that customers send to Larkspur Tea. Answer with the label only."
examples = [
    ("Where is my parcel? The tracking page has not changed since Monday.", "shipping"),
    ("I was charged twice for one order. Please refund one payment.", "billing"),
    ("Which tea is good in the evening, without caffeine?", "advice"),
]
question = "My parcel arrived, but the box was crushed."
inbox = [
    "My parcel is still not here.",
    "You charged my card twice.",
    "Is the evening blend free of caffeine?",
]
tests = [
    ("The tracking number you sent does not work.", "shipping"),
    ("Can I get a refund for the teapot I returned?", "billing"),
    ("Is there caffeine in Garden Mint?", "advice"),
    ("The parcel went to my old address.", "shipping"),
    ("My card was charged, but I got no confirmation.", "billing"),
    ("Which tea would you give to a friend who likes smoky flavours?", "advice"),
]
codes = {"shipping": "SHIP", "billing": "BILL", "advice": "TEA"}


def key_words(text):
    """The words of a text that have four letters or more, in lower case."""
    return set(re.findall(r"[a-z]{4,}", text.lower()))


def model(messages):
    """A stand-in for a chat model, written for this lesson.
    An example is a user message followed by an assistant message.
    The stand-in answers the last message the way the most similar example was answered."""
    last = messages[-1]["content"]
    pairs = []
    for i in range(len(messages) - 2):
        if messages[i]["role"] == "user" and messages[i + 1]["role"] == "assistant":
            pairs.append((messages[i]["content"], messages[i + 1]["content"]))
    if not pairs:
        return "I am not sure what kind of answer you want. Can you show me an example?"
    best = max(pairs, key=lambda pair: len(key_words(pair[0]) & key_words(last)))
    return best[1]
```

## step: one-example

In a conversation, an example is two messages: a `user` message with a text, and an `assistant` message with the answer you want for it.

The model did not write that assistant message. You did. But the model cannot tell: it sees a conversation in which a message like this was answered like that, and it continues in the same way.

`examples` holds three pairs of a text and a label. The starter uses the first pair, and its text is in place as a user message. Add its label as an assistant message.

```python starter
text, label = examples[0]
messages = [
    {"role": "system", "content": system},
    {"role": "user", "content": text},
    ...,
    {"role": "user", "content": question},
]
answer = model(messages)
print(answer)
```

```python solution
text, label = examples[0]
messages = [
    {"role": "system", "content": system},
    {"role": "user", "content": text},
    {"role": "assistant", "content": label},
    {"role": "user", "content": question},
]
answer = model(messages)
print(answer)
```

```python check
_need("messages", "answer")
assert isinstance(messages, list) and len(messages) == 4, "`messages` should have four entries: the system message, the example's text, the example's label, and the question."
assert all(isinstance(m, dict) for m in messages), "Every entry of `messages` should be a dictionary. Replace the `...` with `{\"role\": \"assistant\", \"content\": label}`."
assert [m.get("role") for m in messages] == ["system", "user", "assistant", "user"], "The roles should be system, user, assistant, user. The example's answer has the role `\"assistant\"`."
assert messages[2].get("content") == examples[0][1], "The assistant message should hold the label of the first example: `{\"role\": \"assistant\", \"content\": label}`."
assert messages[1].get("content") == examples[0][0] and messages[3].get("content") == question, "Keep the two user messages as they are: the example's `text`, and `question` at the end."
assert answer == model(messages), "`answer` should be what the model says about these four messages. Keep `answer = model(messages)`."
```

- hint: The new message has the role `"assistant"`, and its content is the label of the example.
- hint: `{"role": "assistant", "content": label},`

> success: One word, in the form of the example. The system message asked for "the label only", but it never said which labels exist. The example did.

## step: example-messages

Three examples by hand would be six more dictionaries. Write a function for it.

`example_messages(examples)` takes a list of pairs and returns a list of messages: for each pair a user message with the text, then an assistant message with the label.

```python starter
def example_messages(examples):
    messages = []
    for text, label in examples:
        messages.append({"role": "user", "content": text})
        ...
    return messages

for m in example_messages(examples):
    print(m["role"], "|", m["content"])
```

```python solution
def example_messages(examples):
    messages = []
    for text, label in examples:
        messages.append({"role": "user", "content": text})
        messages.append({"role": "assistant", "content": label})
    return messages

for m in example_messages(examples):
    print(m["role"], "|", m["content"])
```

```python check
_need("example_messages")
assert callable(example_messages), "`example_messages` should be a function: `def example_messages(examples):`."
_out = example_messages([("red apples", "fruit"), ("blue cars", "vehicle")])
assert isinstance(_out, list), "`example_messages` should return the list `messages`."
assert len(_out) == 4, "Two examples should give four messages: a user message and an assistant message for each. Append the assistant message inside the loop."
assert all(isinstance(m, dict) for m in _out), "Every message should be a dictionary: `{\"role\": \"assistant\", \"content\": label}`."
assert [m.get("role") for m in _out] == ["user", "assistant", "user", "assistant"], "The roles should alternate: user, assistant, user, assistant."
assert [m.get("content") for m in _out] == ["red apples", "fruit", "blue cars", "vehicle"], "Each user message should hold a text and the assistant message after it should hold its label: `{\"role\": \"assistant\", \"content\": label}`."
assert example_messages([]) == [], "With no examples, `example_messages` should return an empty list."
```

- hint: After the user message, append one more dictionary: the role is `"assistant"` and the content is `label`.
- hint: `messages.append({"role": "assistant", "content": label})`

> success: Six messages that alternate between user and assistant: a conversation that never took place, written by your program.

## step: classify

Now the whole few-shot prompt: the system message, then the examples, then the real text as the last user message.

Write `classify(text, examples)`. It builds that list and returns the model's answer. `messages += other` adds every item of the list `other` to the end of `messages`.

```python starter
def classify(text, examples):
    messages = [{"role": "system", "content": system}]
    messages += ...
    messages.append(...)
    return model(messages)

for text in inbox:
    print(classify(text, examples), "|", text)
```

```python solution
def classify(text, examples):
    messages = [{"role": "system", "content": system}]
    messages += example_messages(examples)
    messages.append({"role": "user", "content": text})
    return model(messages)

for text in inbox:
    print(classify(text, examples), "|", text)
```

```python check
_need("classify")
assert callable(classify), "`classify` should be a function: `def classify(text, examples):`."
_toy = [("red apples", "fruit"), ("blue cars", "vehicle")]
assert classify("green apples", _toy) == "fruit", "With examples about apples and cars, \"green apples\" should get the label \"fruit\". Add `example_messages(examples)`, then the text as a user message."
assert classify("fast cars", _toy) == "vehicle", "The text to classify should be the last message: `messages.append({\"role\": \"user\", \"content\": text})`."
assert classify("fast cars", _toy[:1]) == "fruit", "`classify` should use the examples it is given, not always the full list: `messages += example_messages(examples)`."
assert [classify(t, examples) for t in inbox] == ["shipping", "billing", "advice"], "The three messages in `inbox` should get the labels shipping, billing and advice."
```

- hint: The examples become messages with the function from the last step. The text to classify goes last, with the role `"user"`.
- hint: `messages += example_messages(examples)` and then `messages.append({"role": "user", "content": text})`

> success: Three new messages, three labels. None of them is among the examples: the model answers by likeness, not by looking the message up.

## step: accuracy

Do the examples help, and how much? Do not guess. Measure.

`tests` holds six messages, each with the label a person gave it. Write `accuracy(examples)`: the share of the test messages for which `classify`, with these examples, returns the right label.

The loop under it tries zero, one, two and three examples. `examples[:n]` is the first `n` of them.

```python starter
def accuracy(examples):
    right = 0
    for text, label in tests:
        if ...:
            right += 1
    return right / len(tests)

for n in range(len(examples) + 1):
    print("examples:", n, "| accuracy:", round(accuracy(examples[:n]), 2))
```

```python solution
def accuracy(examples):
    right = 0
    for text, label in tests:
        if classify(text, examples) == label:
            right += 1
    return right / len(tests)

for n in range(len(examples) + 1):
    print("examples:", n, "| accuracy:", round(accuracy(examples[:n]), 2))
```

```python check
_need("accuracy")
assert callable(accuracy), "`accuracy` should be a function: `def accuracy(examples):`."
assert isinstance(accuracy(examples), float), "`accuracy` should return a number between 0 and 1. Keep the line `return right / len(tests)`."
assert abs(accuracy([]) - 0) < 1e-9, "With no examples, no test message gets the right label, so the accuracy is 0. Count a message only `if classify(text, examples) == label:`."
assert abs(accuracy(examples[:1]) - 2 / 6) < 1e-9, "With the first example only, two of the six tests are right. Compare the answer with the label: `if classify(text, examples) == label:`."
assert abs(accuracy(examples) - 1) < 1e-9, "With all three examples, every test message should get the right label."
assert abs(accuracy([(t, "advice") for t, _ in examples]) - 2 / 6) < 1e-9, "`accuracy` should use the examples it is given: pass them on with `classify(text, examples)`."
```

- hint: A test message counts when the answer of `classify` for its text is equal to its label.
- hint: `if classify(text, examples) == label:`

> success: 0.0, 0.33, 0.67, 1.0. With one example every message is called "shipping", and that is right twice. Each new example adds a label the model can use. Six tests are very few: a real test set has hundreds of messages.

## step: answer-format

Examples also fix the *form* of the answer. The ticket system of the shop does not use the words `shipping`, `billing` and `advice`. It uses its own codes, and they are in `codes`.

You do not have to explain the codes to the model. Change the examples.

Make `coded`: the same three examples, with each label replaced by its code. `codes[label]` looks a label up in the dictionary.

```python starter
coded = []
for text, label in examples:
    coded.append(...)

for text in inbox:
    print(classify(text, coded), "|", text)
```

```python solution
coded = []
for text, label in examples:
    coded.append((text, codes[label]))

for text in inbox:
    print(classify(text, coded), "|", text)
```

```python check
_need("coded")
assert isinstance(coded, list) and len(coded) == len(examples), "`coded` should be a list with one pair for each of the three examples."
assert all(isinstance(p, (tuple, list)) and len(p) == 2 for p in coded), "Each entry of `coded` should be a pair of a text and a code: `coded.append((text, codes[label]))`."
assert [p[0] for p in coded] == [t for t, _ in examples], "Keep the texts of the examples as they are. Only the labels change."
assert [p[1] for p in coded] == [codes[l] for _, l in examples], "The second part of each pair should be the code for the label: `codes[label]`."
```

- hint: Each new example is a pair in brackets: the same text, and the code that `codes` has for the label.
- hint: `coded.append((text, codes[label]))`

> success: `SHIP`, `BILL`, `TEA`. The system message and the function are the same as before. Only the examples changed, and the answers followed them.

## recap

A **few-shot prompt** shows the model the task: each example is a user message and an assistant message that your program wrote, and the real question comes last. The model continues the pattern.

- Examples decide *which* answers the model gives and *what form* they have.
- More examples, and different ones, change the answers. So measure: keep a set of test messages with known labels and compute the accuracy whenever you change the prompt.

The stand-in copies the answer of the example that shares the most words with the question. A real model generalizes far better: it goes by the meaning, and it can use what you describe in the system message together with what you show. It is still steered by the examples, also in ways you do not intend: by their order, by a label that appears much more often than the others, by a careless example. And every example is sent again with every call, so examples cost tokens.

Next: getting an answer that a program can read, as JSON.
