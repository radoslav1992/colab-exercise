---
title: Strings in depth
summary: Take text apart and put it back together: strip, split, join and slice your way from a messy address book to clean records.
minutes: 10
level: Beginner
concepts: strip and split, join, slicing, cleaning text
---

Text that comes from the outside world is rarely tidy. People type extra spaces, write phone numbers in five different ways, and separate things with whatever is at hand. Before a program can use such text, it has to clean it up.

Python's strings come with **methods** for this work: functions that belong to the string and are called with a dot, such as `text.strip()`. One thing holds for all of them. A string is never changed in place. Every method leaves the original alone and returns a new string.

In this lesson you clean up a small address book that somebody typed in a hurry. Each line should hold a name, a phone number and an email address, separated by semicolons.

```python setup
book = [
    "# name; phone; email",
    "  Ana  Lima ; (555) 0101 ; ana@example.org  ",
    "Ben Okoro;555-0199;ben.okoro@example.org",
    "# added in March",
    " Chen   Wei;  555 0142 ; chen@example.org ",
]
raw = book[1]
```

## step: strip

`raw` is the first real line of the address book. It has spaces at both ends, which nobody meant to type.

`s.strip()` returns the string without the spaces at its start and at its end. Spaces in the middle stay:

```python
"  hello world ".strip()    # "hello world"
```

Make `line`, the stripped version of `raw`. The square brackets in the `print` lines are there so that you can see where each string ends.

```python starter
line = ...
print(f"[{raw}]")
print(f"[{line}]")
```

```python solution
line = raw.strip()
print(f"[{raw}]")
print(f"[{line}]")
```

```python check
_need("line")
assert isinstance(line, str), "`line` should be a string: `raw.strip()`."
assert line == line.strip(), "`line` still has spaces at its start or at its end. Use `raw.strip()`."
assert line == raw.strip(), "`line` should be `raw` without the spaces at both ends, and otherwise unchanged: `raw.strip()`."
```

- hint: `strip` is a method of the string, so it comes after `raw` and a dot.
- hint: `line = raw.strip()`

> success: The spaces at the ends are gone, and `raw` is unchanged: `strip` made a new string. It removes tabs and line breaks at the ends too.

## step: split

The three parts of the line are separated by semicolons. `s.split(sep)` cuts a string at every `sep` and returns the pieces as a list:

```python
"2024-03-15".split("-")    # ["2024", "03", "15"]
```

Cut `line` at the semicolons into `pieces`. The pieces still have spaces around them, so the comprehension below strips each one.

```python starter
pieces = ...
print(pieces)
fields = [piece.strip() for piece in pieces]
print(fields)
```

```python solution
pieces = line.split(";")
print(pieces)
fields = [piece.strip() for piece in pieces]
print(fields)
```

```python check
_need("line", "pieces", "fields")
assert isinstance(pieces, list), "`pieces` should be a list. `line.split(\";\")` gives one."
assert len(pieces) == 3, "`pieces` should have three parts: the name, the phone number and the email address. Cut at the semicolons: `line.split(\";\")`."
assert pieces == line.split(";"), "`pieces` should be `line` cut at every semicolon: `line.split(\";\")`."
assert fields == [p.strip() for p in pieces], "Keep the line `fields = [piece.strip() for piece in pieces]` as it is."
```

- hint: The separator goes in the brackets of `split`, as a string.
- hint: `pieces = line.split(";")`

> success: Three clean fields. The name still has two spaces in the middle, because `strip` only looks at the ends.

## step: join

Called with nothing in its brackets, `split()` cuts at every run of spaces, however long. So `"Ana  Lima".split()` is `["Ana", "Lima"]`.

`join` is the opposite of `split`: it glues a list of strings into one string. The string you call it on goes between the pieces:

```python
"-".join(["2024", "03", "15"])    # "2024-03-15"
```

Splitting a name into words and joining the words with one space removes every extra space. `words` is made for you. Join it into `name`.

```python starter
words = fields[0].split()
print(words)
name = ...
print(f"[{name}]")
```

```python solution
words = fields[0].split()
print(words)
name = " ".join(words)
print(f"[{name}]")
```

```python check
_need("fields", "words", "name")
assert isinstance(name, str), "`name` should be a string: `\" \".join(words)`."
assert name == " ".join(fields[0].split()), "`name` should be the words with one space between them, \"Ana Lima\": `\" \".join(words)`."
```

- hint: Call `join` on a string that holds one space, and give it `words`.
- hint: `name = " ".join(words)`

> success: "Ana Lima", with a single space. Note the order: the separator comes first, and the list goes in the brackets.

## step: slice

An email address has two halves, around the `@`. Cutting them out takes two tools.

`s.find(part)` gives the position at which `part` first appears in `s`, counted from 0. It gives `-1` when `part` does not appear at all.

A **slice** takes a piece of a string by positions. `s[start:end]` runs from position `start` up to, but not including, position `end`. Leave `start` out to begin at the beginning, and leave `end` out to go on to the end:

```python
word = "notebook"
word[0:4]    # "note"
word[:4]     # "note"
word[4:]     # "book"
```

`at` is the position of the `@`. Slice `email` into `user`, everything before the `@`, and `domain`, everything after it.

```python starter
email = fields[2]
at = email.find("@")
print(at)
user = ...
domain = ...
print(user, domain)
```

```python solution
email = fields[2]
at = email.find("@")
print(at)
user = email[:at]
domain = email[at + 1:]
print(user, domain)
```

```python check
_need("fields", "user", "domain")
assert isinstance(user, str) and isinstance(domain, str), "`user` and `domain` should both be strings, cut from `email` with a slice such as `email[:at]`."
assert user == fields[2].split("@")[0], "`user` should be everything before the `@`, \"ana\": `email[:at]`."
assert "@" not in domain, "`domain` should begin after the `@`. Start the slice one position later: `email[at + 1:]`."
assert domain == fields[2].split("@")[1], "`domain` should be everything after the `@`, \"example.org\": `email[at + 1:]`."
```

- hint: `user` ends where the `@` is: `email[:at]`. `domain` begins one position after it.
- hint: `user = email[:at]` and `domain = email[at + 1:]`

> success: The `@` is at position 3, so the user is the first three characters. A slice never complains about a position that is too large: `email[:100]` is the whole string.

## step: characters

A string is a row of characters, and a `for` loop goes through them one by one:

```python
for ch in "tea":
    print(ch)
```

`in` works on strings too: `"e" in "tea"` is `True`, and so is `"ea" in "tea"`.

Phone numbers arrive as `(555) 0101`, `555-0199` or `555 0142`. Finish `only_digits(text)`: it goes through the characters and keeps the ones that are digits. A character is a digit when it is in the string `"0123456789"`.

```python starter
def only_digits(text):
    digits = ""
    for ch in text:
        if ...:
            digits = digits + ch
    return digits

phone = only_digits(fields[1])
print(phone)
```

```python solution
def only_digits(text):
    digits = ""
    for ch in text:
        if ch in "0123456789":
            digits = digits + ch
    return digits

phone = only_digits(fields[1])
print(phone)
```

```python check
_need("fields", "only_digits", "phone")
assert callable(only_digits), "`only_digits` should be a function: keep the line `def only_digits(text):`."
assert only_digits("(555) 0101") == "5550101", "`only_digits(\"(555) 0101\")` should be \"5550101\". Keep a character only when it is a digit: `if ch in \"0123456789\":`."
assert only_digits("12 ab-34") == "1234", "`only_digits` should drop letters as well as spaces and dashes: `only_digits(\"12 ab-34\")` is \"1234\"."
assert only_digits("") == "", "`only_digits(\"\")` should be an empty string."
assert phone == only_digits(fields[1]), "`phone` should be the digits of the second field: `phone = only_digits(fields[1])`."
```

- hint: The condition asks whether `ch` is one of the ten digit characters.
- hint: `if ch in "0123456789":`

> success: "5550101", whichever way the number was typed. `ch.isdigit()` asks the same question with a method.

## step: clean-up

Now put the pieces together and clean the whole address book.

Two lines of `book` are comments, not people: they begin with `#`. `s.startswith(part)` is `True` when the string begins with `part`:

```python
"# a note".startswith("#")    # True
```

`clean(line)` turns one line into a dictionary. Fill in its `name` as you did before, from `fields[0]`. Then finish the loop: it skips every entry that starts with `#` and cleans all the others.

```python starter
def clean(line):
    fields = [piece.strip() for piece in line.split(";")]
    name = ...
    return {"name": name, "phone": only_digits(fields[1]), "email": fields[2]}

contacts = []
for entry in book:
    if ...:
        print("skipped:", entry)
    else:
        contacts.append(clean(entry))

for contact in contacts:
    print(contact)
```

```python solution
def clean(line):
    fields = [piece.strip() for piece in line.split(";")]
    name = " ".join(fields[0].split())
    return {"name": name, "phone": only_digits(fields[1]), "email": fields[2]}

contacts = []
for entry in book:
    if entry.startswith("#"):
        print("skipped:", entry)
    else:
        contacts.append(clean(entry))

for contact in contacts:
    print(contact)
```

```python check
_need("only_digits", "clean", "contacts")
assert callable(clean), "`clean` should be a function: keep the line `def clean(line):`."
_c = clean(" Dia   van  Dijk ;555-0177; dia@example.org")
assert isinstance(_c, dict) and set(_c) == {"name", "phone", "email"}, "`clean` should return a dictionary with the keys \"name\", \"phone\" and \"email\". Keep the `return` line of the starter."
assert _c["name"] == "Dia van Dijk", "In `clean`, the name should have single spaces between its words: `name = \" \".join(fields[0].split())`."
assert _c == {"name": "Dia van Dijk", "phone": "5550177", "email": "dia@example.org"}, "`clean` should return the name, the digits of the phone number and the email address. Keep the `return` line of the starter."
assert isinstance(contacts, list) and len(contacts) == 3, "`contacts` should have three entries: the two lines that start with `#` are skipped. The condition is `if entry.startswith(\"#\"):`."
assert contacts == [clean(e) for e in book if not e.startswith("#")], "`contacts` should hold the cleaned version of every line that does not start with `#`. Keep the loop of the starter."
```

- hint: The name is `fields[0]`, split into words and joined with one space. The condition asks whether `entry` starts with `"#"`.
- hint: `name = " ".join(fields[0].split())` and `if entry.startswith("#"):`

> success: Three tidy records from five messy lines. Nearly every tool of this lesson is at work in them: `strip`, `split`, `join`, a loop over characters and `startswith`.

## recap

You cleaned up text with a handful of string tools:

- `strip` removes spaces at the ends, `split` cuts a string into a list, and `join` glues a list into a string.
- `find` and `in` look for one string inside another, and `startswith` checks how a string begins.
- A slice, `s[start:end]`, cuts out a piece by position, and a `for` loop visits the characters one by one.

None of them changes the string it is called on. Each returns a new value, which is why you stored the results: `line = raw.strip()`.

Real data is messier than this address book. A line can have a field missing, and then your `clean` stops with an error, because there is no `fields[2]`.

Next: errors and debugging, where you learn to read what Python says when something goes wrong, and to deal with bad input.
