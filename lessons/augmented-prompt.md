---
title: Hand the passages to the model
summary: Put the retrieved passages and their sources into the prompt, and compare the answer with and without them.
minutes: 10
level: Intermediate
concepts: augmented prompt, grounding, sources, RAG
---

`search` finds the chunks that match a question. Now comes the step that gives retrieval-augmented generation its name: the passages go into the prompt, and the model is told to answer from them. The passages supply the facts, and the model does the reading and the wording.

A conversation is a list of messages, each a dictionary with a `"role"` (`"system"`, `"user"` or `"assistant"`) and a `"content"`. You build two messages: a system message with the rules, and a user message with the passages and the question.

No real model can run inside this page. So `model(messages)` in the setup is a **stand-in** written for this lesson: an ordinary Python function with fixed rules. It looks for passages in the last message and answers with the sentence that shares the most words with the question, followed by its source. A real system calls a real language model at that line, and nothing else in your code would change.

The setup also holds the help pages and the finished `search(question, k)` from the last lesson.

```python setup
import re
import numpy as np

docs = {
    "pricing": "Unlocking a bike costs 1 euro. After that you pay 15 cents per minute. "
               "A day pass costs 12 euros and covers every ride shorter than 45 minutes. "
               "Students get 20 percent off the day pass.",
    "unlocking": "Open the app and scan the code on the handlebar. The lock opens within a few seconds. "
                 "If the lock stays shut, check that Bluetooth is switched on and scan again. "
                 "You can also type the number of the bike into the app.",
    "parking": "End every ride at a station or inside a marked parking zone. "
               "The app shows the zones as green areas on the map. "
               "Leaving a bike outside a zone costs a fee of 5 euros. "
               "Never leave a bike where it blocks a pavement or a doorway.",
    "helmets": "A helmet is not included with the bike. You can borrow a helmet for free at every staffed station. "
               "Riders younger than 16 must wear a helmet. "
               "Return the helmet to any staffed station within 24 hours.",
    "repairs": "Check the brakes and the tyres before you set off. Report a flat tyre or a broken brake in the app. "
               "A ride on a bike that you report within two minutes is free. "
               "Our mechanics collect a reported bike on the same day.",
    "account": "You must be 14 or older to open an account. "
               "Payment is by card, and a receipt for every ride arrives by email. "
               "You can pause your account for up to three months. "
               "To close your account, write to the support team.",
}

def split_sentences(text):
    return [p.strip() + "." for p in text.split(".") if p.strip()]

def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

# The search from the earlier lessons: chunks, TF-IDF vectors, cosine, top k.
chunks = []
for name, page in docs.items():
    sentences = split_sentences(page)
    for i in range(len(sentences) - 1):
        chunks.append({"source": name, "text": " ".join(sentences[i:i + 2])})

vocab = sorted({word for chunk in chunks for word in tokenize(chunk["text"])})
column_of = {word: i for i, word in enumerate(vocab)}

def count_vector(text):
    vec = np.zeros(len(vocab))
    for word in tokenize(text):
        if word in column_of:
            vec[column_of[word]] += 1
    return vec

counts = np.array([count_vector(chunk["text"]) for chunk in chunks])
idf = np.log(len(chunks) / (counts > 0).sum(axis=0))
tfidf = counts * idf

def cosine(a, b):
    lengths = np.linalg.norm(a) * np.linalg.norm(b)
    return 0.0 if lengths == 0 else float(a @ b / lengths)

def search(question, k=3):
    q = count_vector(question) * idf
    scores = np.array([cosine(row, q) for row in tfidf])
    top = np.argsort(scores)[::-1][:k]
    return [chunks[i] for i in top if scores[i] > 0]

# A stand-in for a language model, written for this lesson. It follows fixed rules.
SMALL_WORDS = set("a an and are at be by can do does for how i if in is it much my of on or "
                  "the to what when where with you your".split())

def key_words(text):
    return {word.rstrip("s") for word in tokenize(text) if word not in SMALL_WORDS}

def model(messages):
    system = " ".join(m["content"] for m in messages if m["role"] == "system")
    user = messages[-1]["content"]
    asked = key_words(user.split("Question:")[-1])
    best, reply = 1, None  # an answer needs two or more words in common with the question
    for source, passage in re.findall(r"\[(\w+)\] (.+)", user):
        for sentence in split_sentences(passage):
            shared = len(asked & key_words(sentence))
            if shared > best:
                best, reply = shared, f"{sentence} (source: {source})"
    if reply:
        return reply
    if "only" in system.lower():  # was it told to keep to the passages?
        return "I do not know. The passages do not say."
    return "My guess is that it works as it does at other bike rental services."

question = "How much does a day pass cost?"
```

## step: passages

Start with the passages. `search` returns chunks as dictionaries, and a prompt is text. Write each passage on a line of its own, with the name of its page in square brackets in front:

```text
[helmets] Riders younger than 16 must wear a helmet. Return the helmet to any staffed station within 24 hours.
```

The label is what lets the model say where an answer came from. A real model copes with any clear layout. The stand-in is a few lines of Python and needs exactly this one.

An f-string builds one line: `f"[{chunk['source']}] {chunk['text']}"`. Then `"\n".join(lines)` glues the lines together with line breaks. Finish `format_passages(hits)`.

```python starter
def format_passages(hits):
    lines = [... for chunk in hits]
    return "\n".join(lines)

hits = search(question, 3)
context = format_passages(hits)
print(context)
```

```python solution
def format_passages(hits):
    lines = [f"[{chunk['source']}] {chunk['text']}" for chunk in hits]
    return "\n".join(lines)

hits = search(question, 3)
context = format_passages(hits)
print(context)
```

```python check
_need("format_passages", "hits", "context")
assert callable(format_passages), "`format_passages` should be a function: `def format_passages(hits):`."
_two = [{"source": "a", "text": "One."}, {"source": "b", "text": "Two."}]
_out = format_passages(_two)
assert isinstance(_out, str), "`format_passages` should return one string. Keep the `return` line as it is."
assert _out == "[a] One.\n[b] Two.", "Each line should be the source in square brackets, a space, and the text: `f\"[{chunk['source']}] {chunk['text']}\"`."
assert format_passages([]) == "", "Without passages the result should be an empty string."
assert context == "\n".join("[" + c["source"] + "] " + c["text"] for c in search(question, 3)), "`context` should be `format_passages(hits)` for the three chunks that `search(question, 3)` returns."
```

- hint: Inside the f-string, `{chunk['source']}` and `{chunk['text']}` are replaced by the values. The square brackets around the first one are ordinary characters.
- hint: `lines = [f"[{chunk['source']}] {chunk['text']}" for chunk in hits]`

> success: Three labelled lines: two passages from the pricing page and one from repairs that matched on the word "day". The model will have to pick out what answers the question.

## step: messages

Now the two messages.

The **system** message carries the rules. `INSTRUCTION` is written for you: answer only from the passages, and say so when the answer is not in them. The second half matters as much as the first. A model that finds nothing useful tends to answer anyway.

The **user** message carries the passages, then an empty line, then the question after the label `Question:`. As one string:

```python
format_passages(hits) + "\n\nQuestion: " + question
```

Finish `build_messages(question, hits)`.

```python starter
INSTRUCTION = (
    "Answer using only the passages that come with the question. "
    "If they do not contain the answer, say that you do not know."
)

def build_messages(question, hits):
    prompt = ...
    return [
        {"role": "system", "content": INSTRUCTION},
        {"role": "user", "content": prompt},
    ]

messages = build_messages(question, hits)
print(messages[1]["content"])
```

```python solution
INSTRUCTION = (
    "Answer using only the passages that come with the question. "
    "If they do not contain the answer, say that you do not know."
)

def build_messages(question, hits):
    prompt = format_passages(hits) + "\n\nQuestion: " + question
    return [
        {"role": "system", "content": INSTRUCTION},
        {"role": "user", "content": prompt},
    ]

messages = build_messages(question, hits)
print(messages[1]["content"])
```

```python check
_need("INSTRUCTION", "build_messages", "messages")
assert callable(build_messages), "`build_messages` should be a function: `def build_messages(question, hits):`."
_two = [{"source": "a", "text": "One."}, {"source": "b", "text": "Two."}]
_m = build_messages("Why?", _two)
assert isinstance(_m, list) and len(_m) == 2 and all(isinstance(x, dict) for x in _m), "`build_messages` should return a list of two dictionaries. Keep the `return` as it is."
assert [x.get("role") for x in _m] == ["system", "user"], "The first message should have the role \"system\" and the second the role \"user\"."
assert _m[0].get("content") == INSTRUCTION, "The content of the system message should be `INSTRUCTION`."
_p = _m[1].get("content")
assert isinstance(_p, str), "The user message has no text yet. Set `prompt = format_passages(hits) + \"\\n\\nQuestion: \" + question`."
assert _p.startswith(format_passages(_two)), "The user message should begin with the passages: `format_passages(hits)`, made from the argument `hits`."
assert _p.rstrip().endswith("Question: Why?"), "The user message should end with `Question: ` and the question that was passed in."
assert "\n" in _p[len(format_passages(_two)):], "Put the question on a line of its own, after the passages: `\"\\n\\nQuestion: \"`."
assert messages == build_messages(question, hits), "`messages` should be `build_messages(question, hits)`."
```

- hint: Three strings joined with `+`: the formatted passages, the label with its line breaks, and the question.
- hint: `prompt = format_passages(hits) + "\n\nQuestion: " + question`

> success: This is the whole trick of retrieval-augmented generation. The model gets an ordinary prompt, and the prompt happens to contain what it needs to know.

## step: answer

Send the conversation to the model. `model(messages)` returns the reply as a string.

```python starter
answer = ...
print(answer)
```

```python solution
answer = model(messages)
print(answer)
```

```python check
_need("answer")
assert isinstance(answer, str), "`answer` should be the model's reply, a string: `model(messages)`."
assert answer == model(build_messages(question, search(question, 3))), "`answer` should be what the model returns for `messages`: `answer = model(messages)`."
```

- hint: Call the function `model` with the list of messages.
- hint: `answer = model(messages)`

> success: The price, and where it comes from: "(source: pricing)". A reader who doubts the answer can open that page and check it.

## step: without-retrieval

How much of that answer came from the retrieval? Ask again with the question alone: a conversation of one user message, with no system message and no passages.

```python starter
plain = model([...])

print("with passages:   ", answer)
print("without passages:", plain)
```

```python solution
plain = model([{"role": "user", "content": question}])

print("with passages:   ", answer)
print("without passages:", plain)
```

```python check
_need("plain")
assert isinstance(plain, str), "`plain` should be the model's reply, a string."
assert plain == model([{"role": "user", "content": question}]), "`plain` should be the reply to one user message that holds only the question: `model([{\"role\": \"user\", \"content\": question}])`."
assert plain != answer, "Without passages the reply should differ from `answer`. Send the question alone, not `messages`."
```

- hint: A user message is a dictionary: `{"role": "user", "content": question}`. Put it in a list.
- hint: `plain = model([{"role": "user", "content": question}])`

> success: Without passages there is nothing to answer from, and the stand-in says that it is guessing. A real model in this spot has not read Ringbell's pages either. It may say so, or it may state a price with confidence that is wrong, which is worse.

## step: ask

Wrap the pipeline in one function: search, build the messages, call the model.

`ask(question, k)` returns a dictionary with the answer and with the sources of the passages that were retrieved. Keeping the sources lets you show them to the reader. It also lets you find out later what the model was given, when an answer looks wrong.

```python starter
def ask(question, k=3):
    hits = ...
    reply = ...
    return {"answer": reply, "sources": [chunk["source"] for chunk in hits]}

print(ask("Do I have to wear a helmet?"))
```

```python solution
def ask(question, k=3):
    hits = search(question, k)
    reply = model(build_messages(question, hits))
    return {"answer": reply, "sources": [chunk["source"] for chunk in hits]}

print(ask("Do I have to wear a helmet?"))
```

```python check
_need("ask")
assert callable(ask), "`ask` should be a function: `def ask(question, k=3):`."
_q = "Do I have to wear a helmet?"
_r = ask(_q)
assert isinstance(_r, dict) and set(_r) == {"answer", "sources"}, "`ask` should return a dictionary with the keys \"answer\" and \"sources\". Keep the `return` line as it is."
assert _r["sources"] == [c["source"] for c in search(_q, 3)], "The sources should be those of `search(question, k)`. Set `hits = search(question, k)`."
assert _r["answer"] == model(build_messages(_q, search(_q, 3))), "The answer should be the model's reply to the built messages: `reply = model(build_messages(question, hits))`."
assert len(ask(_q, 1)["sources"]) == 1, "`ask(question, 1)` should retrieve one passage. Pass `k` on to `search`."
assert ask("How old must I be to open an account?")["answer"].endswith("(source: account)"), "`ask` should answer the question it is given, not the one in the setup. Use its argument `question`."
```

- hint: The first line is the search, with both arguments. The second is the model call on `build_messages(question, hits)`.
- hint: `hits = search(question, k)` and `reply = model(build_messages(question, hits))`

> success: One call from question to answer. All three passages came from the helmets page, and the answer names it.

## step: no-answer

Last, a question that the help pages do not answer: can you take a bike on a train? The search still returns its three best chunks, because a few words match. None of them holds the answer.

Call the model twice on the same passages: once with the whole conversation, and once without the system message. `train_messages[1:]` is the list without its first item.

```python starter
train = "Can I take a bike on a train?"
train_messages = build_messages(train, search(train, 3))
careful = ...
careless = ...

print("with the instruction:   ", careful)
print("without the instruction:", careless)
```

```python solution
train = "Can I take a bike on a train?"
train_messages = build_messages(train, search(train, 3))
careful = model(train_messages)
careless = model(train_messages[1:])

print("with the instruction:   ", careful)
print("without the instruction:", careless)
```

```python check
_need("careful", "careless")
assert isinstance(careful, str) and isinstance(careless, str), "`careful` and `careless` should both be replies of the model, which are strings."
_tm = build_messages("Can I take a bike on a train?", search("Can I take a bike on a train?", 3))
assert careful == model(_tm), "`careful` should be the reply to the whole conversation: `model(train_messages)`."
assert "do not know" in careful, "With the instruction, the model should say that it does not know. Does `INSTRUCTION` still tell it to answer only from the passages?"
assert careless == model(_tm[1:]), "`careless` should be the reply to the conversation without its system message: `model(train_messages[1:])`."
```

- hint: `careful` is the reply to all of `train_messages`.
- hint: `careless = model(train_messages[1:])`

> success: With the instruction, the model says that the passages do not hold the answer. Without it, it guesses. The stand-in decides by looking for the word "only" in the system message. A real model reads the whole instruction and follows it most of the time, not every time, which is why real systems test this case.

## recap

You built the "augmented" part of retrieval-augmented generation: **retrieve** the passages, put them into the prompt with their **sources** and an instruction to keep to them, and let the model **generate** the answer.

With a real language model, `model` is a call over the network, and the rest stays as it is. A real model does more than the stand-in: it reads all the passages, puts facts from several of them together, and writes the answer in its own words. It can also go wrong where the stand-in cannot. It can misread a passage, or answer from memory in spite of the instruction. Sources that a reader can check are the defence.

The model can only be as good as the passages it is given. Next: measure how often the search finds the right ones.
