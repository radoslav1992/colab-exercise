---
title: Is the search any good?
summary: Measure retrieval with a small test set and recall at k, then look at a miss and find out why it happened.
minutes: 9
level: Intermediate
concepts: evaluation, recall at k, test set, embeddings
---

The model answers from the passages it is given. When the search hands it the wrong ones, the best it can do is say that it does not know. So before you trust the whole system, measure the search on its own.

For that you need a **test set**: questions, each with the page that holds its answer. Eight are in `tests`. The first five use the words of the help pages. The last three are phrased the way a customer might put them who has not read the pages. Then you count how often the right page is among the top `k` results. That share is called **recall at k**.

The setup holds the help pages and the finished `search(question, k)`.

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

# The test set: a question, and the page that holds its answer.
tests = [
    {"question": "How much does a day pass cost?", "source": "pricing"},
    {"question": "What do I do if the lock does not open?", "source": "unlocking"},
    {"question": "Where can I leave the bike at the end of a ride?", "source": "parking"},
    {"question": "Do I have to wear a helmet?", "source": "helmets"},
    {"question": "How old do I have to be to open an account?", "source": "account"},
    {"question": "What is the fine for leaving the bike in the wrong place?", "source": "parking"},
    {"question": "Can a child ride without head protection?", "source": "helmets"},
    {"question": "What happens if I get a puncture?", "source": "repairs"},
]
```

## step: hit

One test passes when a chunk from the right page is among the top `k` results. Write `hit(question, source, k)`. It returns `True` or `False`.

The first line collects the pages that the results came from. `x in some_list` tells you whether `x` is in a list.

```python starter
def hit(question, source, k):
    found = [chunk["source"] for chunk in search(question, k)]
    return ...

first = tests[0]
print(first["question"], hit(first["question"], first["source"], 3))
```

```python solution
def hit(question, source, k):
    found = [chunk["source"] for chunk in search(question, k)]
    return source in found

first = tests[0]
print(first["question"], hit(first["question"], first["source"], 3))
```

```python check
_need("hit")
assert callable(hit), "`hit` should be a function: `def hit(question, source, k):`."
assert hit("How much does a day pass cost?", "pricing", 1) is True, "The day pass question finds the pricing page first, so `hit` should return `True` for it: `return source in found`."
assert hit("How much does a day pass cost?", "helmets", 3) is False, "`hit` should return `False` when no result comes from the page asked for: `return source in found`."
_q = "What is the fine for leaving the bike in the wrong place?"
assert hit(_q, "parking", 3) is True and hit(_q, "parking", 1) is False, "The question about the fine finds the parking page second, so `hit` is `True` for k = 3 and `False` for k = 1. Keep `search(question, k)` as it is."
```

- hint: `found` is a list of page names. Is `source` one of them?
- hint: `return source in found`

> success: `True`: the first test finds a chunk of the pricing page among its top three.

## step: recall

**Recall at k** is the share of the test questions for which `hit` is `True`.

`sum` treats `True` as 1 and `False` as 0, so `sum(results) / len(results)` is the share of `True` in a list. Fill `results` with the outcome of every test.

```python starter
def recall_at(k):
    results = [... for test in tests]
    return sum(results) / len(results)

print("recall at 1:", recall_at(1))
print("recall at 3:", recall_at(3))
```

```python solution
def recall_at(k):
    results = [hit(test["question"], test["source"], k) for test in tests]
    return sum(results) / len(results)

print("recall at 1:", recall_at(1))
print("recall at 3:", recall_at(3))
```

```python check
_need("recall_at")
assert callable(recall_at), "`recall_at` should be a function: `def recall_at(k):`."
_share = lambda k: sum(t["source"] in [c["source"] for c in search(t["question"], k)] for t in tests) / len(tests)
assert isinstance(recall_at(1), float), "`recall_at` should return a number between 0 and 1. Keep the `return` line as it is."
assert abs(recall_at(1) - _share(1)) < 1e-9, "`recall_at(1)` should be 0.625: five of the eight questions find their page first. Use `hit(test[\"question\"], test[\"source\"], k)` for every test."
assert abs(recall_at(3) - _share(3)) < 1e-9, "`recall_at(3)` should be 0.875: seven of the eight questions. Pass `k` on to `hit`."
assert abs(recall_at(2) - _share(2)) < 1e-9, "`recall_at` should work for every `k`, not only for 1 and 3."
```

- hint: One test is a dictionary with a `"question"` and a `"source"`. Give both to `hit`, with `k`.
- hint: `results = [hit(test["question"], test["source"], k) for test in tests]`

> success: 0.625 and 0.875. With one result, the right page is found for 5 questions out of 8. With three results, for 7 out of 8. A larger k finds more, and it also puts more text into the prompt that has nothing to do with the question.

## step: misses

The number says how often the search fails. To learn why, read the failures. Collect in `misses` the tests whose page is not the first result, which means that `hit` is `False` for k = 1.

```python starter
misses = ...

for test in misses:
    got = [chunk["source"] for chunk in search(test["question"], 3)]
    print(test["question"], "| wanted:", test["source"], "| got:", got)
```

```python solution
misses = [test for test in tests if not hit(test["question"], test["source"], 1)]

for test in misses:
    got = [chunk["source"] for chunk in search(test["question"], 3)]
    print(test["question"], "| wanted:", test["source"], "| got:", got)
```

```python check
_need("misses")
assert isinstance(misses, list) and all(isinstance(t, dict) and "question" in t for t in misses), "`misses` should be a list of tests: `[test for test in tests if not hit(...)]`."
_missed = [t["question"] for t in tests if t["source"] not in [c["source"] for c in search(t["question"], 1)]]
assert len(misses) != len(tests) - len(_missed), "`misses` holds the tests that pass. Keep the ones for which `hit` is `False`: `if not hit(...)`."
assert sorted(t["question"] for t in misses) == sorted(_missed), "`misses` should be the three tests for which `hit(test[\"question\"], test[\"source\"], 1)` is `False`."
```

- hint: A list comprehension with a condition: `[test for test in tests if not ...]`.
- hint: `misses = [test for test in tests if not hit(test["question"], test["source"], 1)]`

> success: Three misses, and they are the three questions in a customer's words. For two of them the right page is the second result. For the puncture it is not among the three at all.

## step: shared-words

Take the worst one. The repairs page does answer it: "Report a flat tyre or a broken brake in the app." So why was that page not found? Look at the words that the question and the page have in common.

`set(a) & set(b)` is the set of the items that are in both lists. Compute `shared` from the tokens of the question and the tokens of `docs["repairs"]`.

```python starter
puncture = tests[7]["question"]
shared = ...

print(puncture)
print(shared)
```

```python solution
puncture = tests[7]["question"]
shared = set(tokenize(puncture)) & set(tokenize(docs["repairs"]))

print(puncture)
print(shared)
```

```python check
_need("shared")
assert isinstance(shared, set), "`shared` should be a set: `set(tokenize(puncture)) & set(tokenize(docs[\"repairs\"]))`."
assert shared == set(tokenize(tests[7]["question"])) & set(tokenize(docs["repairs"])), "`shared` should hold the words that are both in the question and in the repairs page. Tokenize both, turn both into sets, and combine them with `&`."
```

- hint: The words of the question are `tokenize(puncture)`, and those of the page are `tokenize(docs["repairs"])`.
- hint: `shared = set(tokenize(puncture)) & set(tokenize(docs["repairs"]))`

> success: One word, and it is "a". The page says "flat tyre" and the customer says "puncture". A search that matches words cannot know that these are the same thing. The chunks it returned instead matched on "if" and "get".

## step: reworded

Test that explanation. Write the same question in the words of the page and store it in `reworded`, so that the repairs page becomes the first result. `hit` tells you whether it worked.

```python starter
reworded = ...

print(hit(reworded, "repairs", 1))
```

```python solution
reworded = "What happens if I get a flat tyre?"

print(hit(reworded, "repairs", 1))
```

```python check
_need("reworded")
assert isinstance(reworded, str), "`reworded` should be a question, written as a string in quotes."
assert "repairs" in [c["source"] for c in search(reworded, 1)], "The repairs page is not the first result for this wording yet. Use the words of the page itself, such as \"flat tyre\"."
```

- hint: The page calls it a "flat tyre". Put those two words into your question.
- hint: `reworded = "What happens if I get a flat tyre?"`

> success: The same search, and now the right page comes first. The search is literal: it finds words, not meanings. A customer cannot be asked to guess the words of the page, so it is the search that has to get better.

## recap

You measured a search. A **test set** pairs questions with the page that answers them, **recall at k** is the share of questions whose page is among the top `k`, and reading the misses shows what to fix. Write the test questions the way users ask, not the way the documents are written, or the score will flatter you.

That completes a small retrieval system: chunks with sources, TF-IDF vectors, cosine search, a prompt built from the passages, and a number that says how well it works.

Real systems keep this structure and change two parts:

- **Learned embeddings** take the place of word counts. A neural network turns each chunk into a vector, trained so that texts with a similar meaning get similar vectors. "Puncture" lands near "flat tyre" without sharing a word with it. The track "Meaning as vectors" builds the idea.
- **Vector databases** store millions of such vectors and find the nearest ones without comparing the question with every row.

Recall at k stays the way to tell whether a change helped.

Where to go from here: in the track "Build your first agent", search becomes a tool that a model decides to call when it needs to look something up.
