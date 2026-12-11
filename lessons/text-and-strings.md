---
title: Text and strings
summary: Put text in quotes, join and measure it, change it with methods, and fill values into a sentence with an f-string.
minutes: 9
level: Beginner
concepts: strings, len, f-strings, methods, str and int
---

So far your programs worked with numbers. Most programs also work with text: names, messages, addresses. In Python a piece of text is called a **string**, and this lesson shows what you can do with one.

You write the welcome note of a small hotel for a guest who arrives today. The guest's details are stored under names already: the lines under "Already run for you" ran before the first step, so `first`, `last`, `room`, `nights_text` and `price` exist when you start.

```python setup
first = "Maya"
last = "Jensen"
room = 12
nights_text = "3"
price = 80
```

## step: quotes

A string is written between quotes: `"hello"`. The quotes are not part of the text. They tell Python where the text starts and where it ends. Single quotes work as well: `'hello'` is the same string.

```python
word = "tea"
print(word)
```

This shows `tea`, without the quotes. If you leave the quotes out in the first line, Python takes the word for a name, finds no variable called `tea`, and stops with a `NameError`.

The hotel is in a city of your choice. Store the name of the city, as a string, under the name `city`.

```python starter
city = ...
print(city)
```

```python solution
city = "Lisbon"
print(city)
```

```python check
_need("city")
assert isinstance(city, str), "`city` should be a text. Put the name of the city between quotes: `city = \"Lisbon\"`."
assert city.strip() != "", "`city` is empty. Put a name between the quotes: `city = \"Lisbon\"`."
```

- hint: Type the name of any city, with a quote before it and a quote after it.
- hint: `city = "Lisbon"`

> success: A string can hold any characters: letters, spaces, digits. `"12"` in quotes is a text too, not a number, and that will matter at the end of this lesson.

## step: join

`+` joins two strings into one:

```python
print("sun" + "flower")
print("sun" + " " + "flower")
```

The first line shows `sunflower`. Python adds nothing by itself, so a space has to be a string of its own, `" "`, as in the second line, which shows `sun flower`.

The guest's first and last name are in `first` and `last`. Join them, with a space between them, into `full_name`.

```python starter
full_name = ...
print(full_name)
```

```python solution
full_name = first + " " + last
print(full_name)
```

```python check
_need("full_name")
assert isinstance(full_name, str), "`full_name` should be a text: `full_name = first + \" \" + last`."
assert full_name != first + last, "The space is missing. Put a string with one space between the two names: `first + \" \" + last`."
assert full_name == first + " " + last, "`full_name` should be the first name, one space and the last name: `full_name = first + \" \" + last`."
```

- hint: You need three strings: `first`, a space in quotes, and `last`.
- hint: `full_name = first + " " + last`

> success: `Maya Jensen`. Three strings went in and one came out.

## step: length

`len` counts the characters of a string. Spaces count as well:

```python
print(len("tea"))
print(len("green tea"))
```

This shows `3` and `9`. `len` is a **function**: you give it a value between the brackets, and it gives a result back. `print` is a function too.

The key card of the hotel has room for 12 characters. How long is the guest's full name? Store the answer in `name_length`.

```python starter
name_length = ...
print(name_length)
```

```python solution
name_length = len(full_name)
print(name_length)
```

```python check
_need("name_length")
assert isinstance(name_length, int) and not isinstance(name_length, bool), "`name_length` should be a whole number. `len` gives one: `name_length = len(full_name)`."
assert name_length != len("full_name") or len(full_name) == len("full_name"), "That is the length of the word `full_name` itself. Leave the quotes out, so that Python measures the guest's name: `name_length = len(full_name)`."
assert name_length == len(full_name), "`name_length` should be the number of characters in `full_name`, the space included: `name_length = len(full_name)`."
```

- hint: Give `full_name` to `len`, between the brackets.
- hint: `name_length = len(full_name)`

> success: 11 characters: four letters, a space and six more letters. The name fits on the card.

## step: f-string

Joining with `+` gets clumsy when a sentence has several values in it. An **f-string** is easier. Put the letter `f` in front of the opening quote, and write names in curly brackets inside the text. Python replaces each `{name}` with the value of that name.

```python
animal = "cat"
legs = 4
print(f"A {animal} has {legs} legs.")
print(f"Two of them have {legs * 2} legs.")
```

This shows `A cat has 4 legs.` and `Two of them have 8 legs.` The number went into the text without any extra work, and the curly brackets can hold a small calculation as well as a name.

Complete the welcome note. Put the right name in each pair of curly brackets: your city, the guest's full name, and the number of the room.

```python starter
welcome = f"Welcome to {...}, {...}. Your room is number {...}."
print(welcome)
```

```python solution
welcome = f"Welcome to {city}, {full_name}. Your room is number {room}."
print(welcome)
```

```python check
_need("welcome")
assert isinstance(welcome, str), "`welcome` should be a text. Keep the f-string and fill its three gaps."
assert "{" not in welcome, "The curly brackets are still in the text. Keep the `f` in front of the opening quote: `f\"Welcome to {city}, ...\"`."
assert city in welcome, "The city is missing from the note. The first gap is `{city}`."
assert full_name in welcome, "The guest's name is missing from the note. The second gap is `{full_name}`."
assert str(room) in welcome, "The room number is missing from the note. The third gap is `{room}`."
assert welcome == f"Welcome to {city}, {full_name}. Your room is number {room}.", "Keep the words of the note as they were and change only the gaps: `f\"Welcome to {city}, {full_name}. Your room is number {room}.\"`."
```

- hint: The names you need are `city`, `full_name` and `room`. Write them inside the curly brackets, without quotes.
- hint: `welcome = f"Welcome to {city}, {full_name}. Your room is number {room}."`

> success: One line, three values. The room number is a number, not a text, and the f-string took it as it is. F-strings are the usual way to build a message in Python.

## step: methods

A string comes with tools of its own, called **methods**. You call a method by writing a dot and its name after the string:

```python
word = "Tea Time"
print(word.upper())
print(word.lower())
print(word.replace("Tea", "Lunch"))
print(word.lower().replace(" ", "-"))
```

This shows `TEA TIME`, `tea time`, `Lunch Time` and `tea-time`. `replace` takes two strings and swaps every piece that matches the first for the second. In the last line two methods follow each other: `lower` makes a new string, and `replace` works on that.

A method never changes the string it is called on. It gives you a new string, and `word` is still `"Tea Time"`.

The hotel needs two more texts. The name badge shows the guest's name in capital letters: store that in `badge`. The Wi-Fi user name is the name in small letters, with `_` in place of the space: store that in `username`.

```python starter
badge = ...
username = ...
print(badge)
print(username)
```

```python solution
badge = full_name.upper()
username = full_name.lower().replace(" ", "_")
print(badge)
print(username)
```

```python check
_need("badge", "username")
assert isinstance(badge, str), "`badge` should be a text: `badge = full_name.upper()`. The brackets after `upper` are needed, even though they are empty."
assert badge == full_name.upper(), "`badge` should be the full name in capital letters: `badge = full_name.upper()`."
assert isinstance(username, str), "`username` should be a text: `username = full_name.lower().replace(\" \", \"_\")`."
assert " " not in username, "`username` still has a space in it. Swap it for an underscore: `.replace(\" \", \"_\")`."
assert username == username.lower(), "`username` should be in small letters. Call `.lower()` on the name first."
assert username == full_name.lower().replace(" ", "_"), "`username` should be the full name in small letters, with `_` in place of the space: `full_name.lower().replace(\" \", \"_\")`."
```

- hint: `full_name.upper()` is the badge. For the user name, call `lower()` first and `replace` on its result.
- hint: `badge = full_name.upper()` and `username = full_name.lower().replace(" ", "_")`

> success: `MAYA JENSEN` and `maya_jensen`. `full_name` itself has not changed: each method handed back a new string.

## step: convert

A number, and a text that looks like a number, are different things. `3 + 4` is `7`, and `"3" + "4"` is `"34"`. Mixing the two, as in `"3" + 4`, stops with an error, because Python does not guess which of the two you mean.

Two functions convert between them. `int` makes a whole number out of a text, and `str` makes a text out of a number:

```python
print(int("3") + 4)
print("3" + str(4))
```

This shows `7` and `34`.

The guest typed the number of nights into a form, so it arrived as a text: `nights_text` is `"3"`. One night costs `price`, which is 80. Turn the text into a number in the first line. In the third line, turn the bill into a text, so that it can be joined to `"Total: "`.

```python starter
nights = ...
bill = nights * price
message = "Total: " + ...
print(message)
```

```python solution
nights = int(nights_text)
bill = nights * price
message = "Total: " + str(bill)
print(message)
```

```python check
_need("nights", "bill", "message")
assert not isinstance(nights, str), "`nights` is still a text. Turn it into a number: `nights = int(nights_text)`."
assert isinstance(nights, int) and not isinstance(nights, bool) and nights == int(nights_text), "`nights` should be the number 3: `nights = int(nights_text)`."
assert bill == nights * price, "Keep the second line as it was: `bill = nights * price`."
assert isinstance(message, str), "`message` should be a text: `message = \"Total: \" + str(bill)`."
assert message == "Total: " + str(bill), "`message` should read `Total: 240`. Turn the bill into a text before you join it: `message = \"Total: \" + str(bill)`."
```

- hint: `int(nights_text)` is the number 3. `str(bill)` is the text `"240"`.
- hint: `nights = int(nights_text)` and `message = "Total: " + str(bill)`

> success: `Total: 240`. Without `int`, the line `nights * price` would have run as well, with a strange result: a text times 80 is that text repeated 80 times.

## recap

You can now work with text:

- A **string** is text between quotes. `+` joins strings, and `len` counts their characters.
- An **f-string**, such as `f"Your room is number {room}."`, fills values into a sentence.
- **Methods** such as `upper`, `lower` and `replace` give you a changed copy of a string.
- `int` turns a text into a number, and `str` turns a number into a text.

Text that comes from outside a program, from a form or a file, always arrives as a string. That is why converting with `int` is one of the first things many programs do.

Next: comparing values, and letting a program decide what to do.
