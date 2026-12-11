---
title: Cut documents into chunks
summary: Split help pages into small overlapping pieces, each labelled with the page it came from, ready to be searched.
minutes: 8
level: Beginner
concepts: retrieval, chunks, overlap, sources
---

A language model knows what was in its training text, and what you put into its prompt. It has never read the help pages of your company. Ask it what a day pass costs at Ringbell, an imaginary bike-rental service, and it can only guess.

The fix is called **retrieval**: a program finds the passages that answer the question and hands them to the model together with the question. The full name is retrieval-augmented generation, RAG for short. In this track you build one, piece by piece, on Ringbell's six help pages.

A program cannot hand over every page every time: a real help centre has thousands, and a prompt has a limit. So the first job is to cut the pages into small pieces, called **chunks**, that can be found and handed over one at a time. That is this lesson. The pages here are four sentences long, so that you can read what your code prints. Real ones run to many screens.

```python setup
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
text = docs["pricing"]
```

## step: fixed-size

The simplest cut is a fixed number of words. `text` holds the pricing page.

Two things do the work. `range(0, n, size)` counts from 0 in jumps of `size`: `range(0, 10, 4)` gives 0, 4 and 8. And `words[start:start + size]` takes `size` words beginning at position `start`, or fewer when the list runs out.

Finish `chunk_words(text, size)`. It returns the pieces as a list of strings.

```python starter
def chunk_words(text, size):
    words = text.split()
    pieces = []
    for start in range(0, len(words), size):
        piece = ...
        pieces.append(" ".join(piece))
    return pieces

for piece in chunk_words(text, 9):
    print(piece)
```

```python solution
def chunk_words(text, size):
    words = text.split()
    pieces = []
    for start in range(0, len(words), size):
        piece = words[start:start + size]
        pieces.append(" ".join(piece))
    return pieces

for piece in chunk_words(text, 9):
    print(piece)
```

```python check
_need("chunk_words")
assert callable(chunk_words), "`chunk_words` should be a function: `def chunk_words(text, size):`."
_out = chunk_words("one two three four five six seven", 3)
assert isinstance(_out, list) and all(isinstance(p, str) for p in _out), "`chunk_words` should return a list of strings. Keep the line that joins each piece with spaces."
assert _out == ["one two three", "four five six", "seven"], "Seven words cut by 3 should give \"one two three\", \"four five six\" and \"seven\". Use `piece = words[start:start + size]`."
_w = text.split()
assert chunk_words(text, 9) == [" ".join(_w[i:i + 9]) for i in range(0, len(_w), 9)], "`chunk_words(text, 9)` should cut the pricing page into four pieces of at most 9 words: `words[start:start + size]`."
assert chunk_words("", 5) == [], "A text without words should give an empty list."
```

- hint: A slice takes a run of items from a list: `words[start:end]`. Here the end is `start + size`.
- hint: `piece = words[start:start + size]`

> success: Four pieces of nine words. Read the second and the third: one ends with "A day pass costs" and the next begins with "12 euros". Neither of them can answer "What does a day pass cost?".

## step: overlap

The cure is **overlap**: each piece begins a few words before the previous one ended, so the words near a cut are in both pieces. With pieces of 9 words and an overlap of 3, the start moves forward 6 words at a time.

Write `windows(items, size, overlap)`. It works on any list and returns a list of lists. The jump from one start to the next is `size - overlap`.

The `if` at the end is written for you. It stops the loop once a window has reached the end of the list, so that the last window is not a repeat of items you already have.

```python starter
def windows(items, size, overlap):
    step = ...
    out = []
    for start in range(0, len(items), step):
        out.append(...)
        if start + size >= len(items):
            break
    return out

for window in windows(text.split(), 9, 3):
    print(" ".join(window))
```

```python solution
def windows(items, size, overlap):
    step = size - overlap
    out = []
    for start in range(0, len(items), step):
        out.append(items[start:start + size])
        if start + size >= len(items):
            break
    return out

for window in windows(text.split(), 9, 3):
    print(" ".join(window))
```

```python check
_need("windows")
assert callable(windows), "`windows` should be a function: `def windows(items, size, overlap):`."
_out = windows(list(range(10)), 4, 1)
assert isinstance(_out, list) and all(isinstance(w, list) for w in _out), "`windows` should return a list of lists. Append the slice `items[start:start + size]`."
assert _out == [[0, 1, 2, 3], [3, 4, 5, 6], [6, 7, 8, 9]], "For the numbers 0 to 9, size 4 and overlap 1, the windows start at 0, 3 and 6. Use `step = size - overlap` and append `items[start:start + size]`."
assert windows(list("abcde"), 2, 0) == [["a", "b"], ["c", "d"], ["e"]], "With an overlap of 0 the windows should not share anything: the step is `size - overlap`."
assert windows([1, 2, 3], 2, 1) == [[1, 2], [2, 3]], "`windows([1, 2, 3], 2, 1)` should be `[[1, 2], [2, 3]]`. Keep the `if` that stops at the end of the list."
assert windows([], 3, 1) == [], "An empty list should give no windows."
```

- hint: If each window is 9 long and shares 3 with the one before, the next one starts 6 further on: `size - overlap`.
- hint: `step = size - overlap` and `out.append(items[start:start + size])`

> success: Six pieces now. The third reads "per minute. A day pass costs 12 euros and": the price is in one piece again. What you pay for it is that some words are stored twice.

## step: sentences

Pieces of nine words still begin and end in the middle of a sentence. A cut between sentences is kinder, because a sentence is usually one complete fact.

`text.split(".")` cuts a string at every full stop. The full stops themselves are removed, and after the last one an empty piece is left over. The second line of the function repairs both: it puts the full stop back and drops the pieces that are empty.

Finish `split_sentences(text)`.

This works for these pages and is too simple for real text: the full stop in "3.50 euros" does not end a sentence.

```python starter
def split_sentences(text):
    parts = ...
    return [p.strip() + "." for p in parts if p.strip()]

for sentence in split_sentences(text):
    print(sentence)
```

```python solution
def split_sentences(text):
    parts = text.split(".")
    return [p.strip() + "." for p in parts if p.strip()]

for sentence in split_sentences(text):
    print(sentence)
```

```python check
_need("split_sentences")
assert callable(split_sentences), "`split_sentences` should be a function: `def split_sentences(text):`."
_out = split_sentences("Lock the bike. Take your helmet.")
assert isinstance(_out, list), "`split_sentences` should return a list. Keep the `return` line as it is."
assert _out == ["Lock the bike.", "Take your helmet."], "\"Lock the bike. Take your helmet.\" should give two sentences, each with one full stop. Use `parts = text.split(\".\")`."
assert len(split_sentences(text)) == 4, "The pricing page has four sentences. Cut at every full stop: `text.split(\".\")`."
assert split_sentences("") == [], "An empty text has no sentences."
```

- hint: The method that cuts a string is `split`. Give it the character to cut at.
- hint: `parts = text.split(".")`

> success: Four sentences, each a fact that can stand alone.

## step: sentence-chunks

Now put the two ideas together and take windows of sentences. `chunk_text(text, size, overlap)` splits the text into sentences, takes windows of `size` sentences that overlap by `overlap`, and glues each window back into one string with `" ".join(window)`.

With two sentences per chunk and an overlap of one, every sentence in the middle of a page lands in two chunks: once with the sentence before it and once with the one after it.

```python starter
def chunk_text(text, size=2, overlap=1):
    sentences = split_sentences(text)
    return [... for window in windows(sentences, size, overlap)]

for piece in chunk_text(text):
    print(piece)
```

```python solution
def chunk_text(text, size=2, overlap=1):
    sentences = split_sentences(text)
    return [" ".join(window) for window in windows(sentences, size, overlap)]

for piece in chunk_text(text):
    print(piece)
```

```python check
_need("chunk_text")
assert callable(chunk_text), "`chunk_text` should be a function: `def chunk_text(text, size=2, overlap=1):`."
_out = chunk_text("One. Two. Three.")
assert isinstance(_out, list) and all(isinstance(p, str) for p in _out), "`chunk_text` should return a list of strings. Put `\" \".join(window)` in place of the dots."
assert _out == ["One. Two.", "Two. Three."], "\"One. Two. Three.\" should give \"One. Two.\" and \"Two. Three.\". Join each window with a space: `\" \".join(window)`."
assert chunk_text("One. Two. Three. Four. Five.", 3, 1) == ["One. Two. Three.", "Three. Four. Five."], "`chunk_text` should work for other sizes too: three sentences per chunk with an overlap of one."
assert len(chunk_text(text)) == 3, "The four sentences of the pricing page should give three chunks of two sentences."
```

- hint: Each `window` is a list of sentences. Turn it into one string.
- hint: `return [" ".join(window) for window in windows(sentences, size, overlap)]`

> success: Three chunks from four sentences. The sentence with the price of the day pass is in two of them, whole both times.

## step: sources

One thing is missing. When a chunk is found later, you will want to say which page it came from, so that a reader can check the answer. Store each chunk as a dictionary with the name of its page and its text:

```python
{"source": "pricing", "text": "Unlocking a bike costs 1 euro. After that you pay 15 cents per minute."}
```

`docs.items()` gives pairs of a name and a page. Chunk every page and collect the dictionaries in `chunks`.

```python starter
chunks = []
for name, page in docs.items():
    for piece in chunk_text(page):
        ...

print(len(chunks), "chunks")
for chunk in chunks[:4]:
    print(chunk)
```

```python solution
chunks = []
for name, page in docs.items():
    for piece in chunk_text(page):
        chunks.append({"source": name, "text": piece})

print(len(chunks), "chunks")
for chunk in chunks[:4]:
    print(chunk)
```

```python check
_need("chunks")
assert isinstance(chunks, list) and len(chunks) > 0, "`chunks` is still empty. Inside the inner loop: `chunks.append({\"source\": name, \"text\": piece})`."
assert all(isinstance(c, dict) and set(c) == {"source", "text"} for c in chunks), "Every chunk should be a dictionary with exactly two keys, \"source\" and \"text\"."
assert len(chunks) == sum(len(chunk_text(page)) for page in docs.values()), "There should be 18 chunks, three for each of the six pages. Append one dictionary for every `piece`."
assert [c["source"] for c in chunks] == [name for name, page in docs.items() for _ in chunk_text(page)], "The \"source\" of a chunk should be the name of the page it was cut from: `name`."
assert [c["text"] for c in chunks] == [piece for page in docs.values() for piece in chunk_text(page)], "The \"text\" of a chunk should be the piece itself: `piece`."
```

- hint: A dictionary with two entries is written `{"source": name, "text": piece}`.
- hint: `chunks.append({"source": name, "text": piece})`

> success: 18 chunks, three per page, and each one knows where it came from. The fourth is the first from the unlocking page. This list is what the rest of the track searches.

## recap

You cut documents into **chunks**: first by a fixed number of words, then with an **overlap** so that a fact near a cut stays whole in one piece, then along sentences. Every chunk carries its **source**.

Real systems make the same choices with bigger numbers. A chunk is often a few hundred words, measured in tokens, with an overlap of a few dozen, and the cuts follow paragraphs and headings where the document has them. Chunk size is a trade: small chunks are precise but lose their context, large ones keep the context but bring along text that has nothing to do with the question.

Next: turn every chunk into numbers, so that a program can compare it with a question.
