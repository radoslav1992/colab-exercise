## total
title: Add up an order
level: Beginner
lesson: loops
def: total(prices)
gives: 9.5

Return the sum of the prices in the list.

```python solution
def total(prices):
    return sum(prices)
```

```python cases
[2.5, 3, 4]
[]
[10]
```

## greeting
title: A greeting
level: Beginner
lesson: text-and-strings
def: greet(name)
gives: 'Hello, Ada!'

Return the text `Hello, NAME!` with the name in place of `NAME`. The name may have spaces around it: leave those out.

```python solution
def greet(name):
    return f"Hello, {name.strip()}!"
```

```python cases
"Ada"
" Leo "
```

## passed
title: Pass or fail
level: Beginner
lesson: true-or-false
def: result(points)
gives: 'pass'

Return `"pass"` for 50 points or more and `"fail"` for less.

```python solution
def result(points):
    return "pass" if points >= 50 else "fail"
```

```python cases
72
50
49
```

## long-words
title: The long words
level: Beginner
lesson: lists
def: long_words(words, size)
gives: ['banana', 'cherry']

Return a list of the words that have more than `size` letters, in the same order.

```python solution
def long_words(words, size):
    return [word for word in words if len(word) > size]
```

```python cases
["fig", "banana", "cherry", "plum"], 4
["a", "bb"], 2
[], 1
```

## stock
title: What is in stock?
level: Intermediate
lesson: dictionaries
def: count(stock, item)
gives: 4

`stock` is a dictionary from an item to how many there are. Return the number for `item`, or 0 if the item is not listed.

```python solution
def count(stock, item):
    return stock.get(item, 0)
```

```python cases
{"pen": 4, "cup": 1}, "pen"
{"pen": 4}, "book"
{}, "x"
```

## invert
title: Turn a dictionary around
level: Intermediate
lesson: comprehensions
def: invert(ids)
gives: {0: 'the', 1: 'cat'}

A tokenizer has a dictionary from a word to its number. Return the opposite: from the number to the word.

```python solution
def invert(ids):
    return {number: word for word, number in ids.items()}
```

```python cases
{"the": 0, "cat": 1}
{}
```

## parse
title: Skip what is broken
level: Intermediate
lesson: errors-and-debugging
def: numbers(texts)
gives: [1, 3]

Turn the texts into whole numbers. Leave out the ones that are not a whole number.

```python solution
def numbers(texts):
    out = []
    for text in texts:
        try:
            out.append(int(text))
        except ValueError:
            pass
    return out
```

```python cases
["1", "two", "3"]
["", "4.5", "-7"]
[]
```

## predict
title: Use a line to predict
level: Intermediate
lesson: fitting-a-line
def: predict(xs, w, b)
gives: [3, 5, 7]

A model predicts `w` times the input plus `b`. Return its predictions for all inputs in `xs`.

```python solution
def predict(xs, w, b):
    return [w * x + b for x in xs]
```

```python cases
[1, 2, 3], 2, 1
[0.5], 4, -1
[], 1, 1
```

## mse
title: How wrong is the model?
level: Intermediate
lesson: loss-functions
def: mse(predicted, actual)
gives: 2.5

Return the mean squared error: the average of the squared differences between predictions and right answers.

```python solution
def mse(predicted, actual):
    return sum((p - a) ** 2 for p, a in zip(predicted, actual)) / len(actual)
```

```python cases
[1, 4], [2, 2]
[1, 2, 3], [1, 2, 3]
[0], [-3]
```

## similarity
title: Do they point the same way?
level: Advanced
lesson: nearest-words
def: cosine(a, b)
gives: 1.0

Return the cosine similarity of two vectors: their dot product divided by the product of their lengths. If either has length 0, return 0.

```python solution
def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    size = (sum(x * x for x in a) * sum(y * y for y in b)) ** 0.5
    return dot / size if size else 0
```

```python cases
[1, 0], [5, 0]
[1, 0], [0, 2]
[1, 2, 3], [3, 2, 1]
[0, 0], [1, 1]
```

## best-chunk
title: Find the right text
level: Advanced
lesson: bag-of-words
def: best(question, texts)
gives: 'the cat sleeps'

Return the text that shares the most different words with the question. Capitals do not matter. If there is a tie, return the first.

```python solution
def best(question, texts):
    wanted = set(question.lower().split())
    return max(texts, key=lambda text: len(wanted & set(text.lower().split())))
```

```python cases
"where does the cat sleep", ["a dog barks", "the cat sleeps", "blue sky"]
"Red car", ["a red bike", "a RED car"]
"zzz", ["one", "two"]
"to be", ["to to to to", "to be"]
```

## agent
title: A small agent loop
level: Advanced
lesson: agent-loop
def: run(model, tool, question, max_steps)
gives: 'It is 21'

`model` is a function that takes the list of messages so far (texts) and returns a text. If that text starts with `CALL `, the rest is the input for `tool`, which returns a text. Add the model's text and then the tool's result to the messages, and ask the model again. Any other text is the answer: return it. If there is no answer after asking the model `max_steps` times, return `"gave up"`. The messages start as a list with the question.

```python solution
def run(model, tool, question, max_steps):
    messages = [question]
    for _ in range(max_steps):
        text = model(messages)
        if not text.startswith("CALL "):
            return text
        messages += [text, tool(text[5:])]
    return "gave up"
```

```python cases
lambda m: "It is " + m[-1] if len(m) > 1 else "CALL Sofia", lambda x: "21", "How warm is it?", 5
lambda m: "CALL again", lambda x: "x", "Hello", 3
lambda m: str(len(m)) if len(m) >= 5 else "CALL a", lambda x: "ok", "q", 10
lambda m: m[0], lambda x: "", "echo", 1
```
