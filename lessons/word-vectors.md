---
title: Words as vectors
summary: Give every word a list of numbers, and measure how alike two words are with the cosine of the angle between them.
minutes: 7
level: Beginner
concepts: embeddings, dot product, cosine similarity
---

An id tells a model *which* token it has, and nothing about what the token means: "cat" being 0 and "mat" being 1 says nothing about cats or mats.

So the first thing a model does with an id is replace it by a **vector**: a list of numbers. The vectors are learned during training, and they end up with a useful property: words that are used in similar ways get similar vectors. Such a vector is called an **embedding**.

Real embeddings have hundreds of numbers, and no single number has a meaning you could name. The four below are made up for this lesson, with three numbers each, so that you can see what is going on: roughly "animal", "pet" and "machine".

```python setup
import numpy as np

vec = {
    "cat": np.array([0.9, 0.8, 0.1]),
    "dog": np.array([0.8, 0.9, 0.2]),
    "car": np.array([0.1, 0.2, 0.9]),
    "truck": np.array([0.2, 0.1, 0.8]),
}
```

## step: dot

The basic way to compare two vectors is the **dot product**: multiply them entry by entry and add up the results. It is large when both vectors are large in the same places.

In NumPy, `a @ b` is the dot product of two vectors. Compute it for "cat" and "dog", and for "cat" and "car".

```python starter
cat_dog = ...
cat_car = ...
print(cat_dog, cat_car)
```

```python solution
cat_dog = vec["cat"] @ vec["dog"]
cat_car = vec["cat"] @ vec["car"]
print(cat_dog, cat_car)
```

```python check
_need("cat_dog", "cat_car")
assert np.isscalar(cat_dog) or getattr(cat_dog, "shape", None) == (), "`cat_dog` should be one number: `vec[\"cat\"] @ vec[\"dog\"]`."
assert abs(float(cat_dog) - float(np.dot(vec["cat"], vec["dog"]))) < 1e-9, "`cat_dog` should be the dot product of the two vectors: `vec[\"cat\"] @ vec[\"dog\"]`."
assert np.isscalar(cat_car) or getattr(cat_car, "shape", None) == (), "`cat_car` should be one number: `vec[\"cat\"] @ vec[\"car\"]`."
assert abs(float(cat_car) - float(np.dot(vec["cat"], vec["car"]))) < 1e-9, "`cat_car` should be the dot product of \"cat\" and \"car\": `vec[\"cat\"] @ vec[\"car\"]`."
```

- hint: `vec["cat"]` is the vector for "cat". Put `@` between two vectors.
- hint: `cat_dog = vec["cat"] @ vec["dog"]`

> success: 1.46 for cat and dog, 0.34 for cat and car. The dot product already sees that a cat is more like a dog.

## step: length

The dot product has a flaw: it also grows when a vector is simply longer. A vector twice as long gives twice the dot product, without the word meaning anything different.

The **length** of a vector is the square root of the sum of its squared entries. Compute the length of the vector for "cat".

`v ** 2` squares every entry, `.sum()` adds them up, and `np.sqrt` takes the root.

```python starter
v = vec["cat"]
length = ...
print(length)
```

```python solution
v = vec["cat"]
length = np.sqrt((v ** 2).sum())
print(length)
```

```python check
_need("length")
assert np.isscalar(length) or getattr(length, "shape", None) == (), "`length` should be one number: `np.sqrt((v ** 2).sum())`."
assert abs(float(length) - float(np.linalg.norm(vec["cat"]))) < 1e-9, "`length` should be the square root of the sum of the squares: `np.sqrt((v ** 2).sum())`."
```

- hint: Square, sum, root: `v ** 2`, then `.sum()`, then `np.sqrt(...)`.
- hint: `length = np.sqrt((v ** 2).sum())`

> success: About 1.21. NumPy has this built in as `np.linalg.norm(v)`.

## step: cosine

Dividing the dot product by both lengths removes the effect of length. What is left depends only on the *direction* of the two vectors:

$$\text{cosine}(a, b) = \frac{a \cdot b}{\lVert a \rVert \, \lVert b \rVert}$$

It is the cosine of the angle between them: 1 when they point the same way, 0 when they have nothing in common.

Write `cosine(a, b)`.

```python starter
def cosine(a, b):
    return ...

print(cosine(vec["cat"], vec["dog"]))
```

```python solution
def cosine(a, b):
    return (a @ b) / (np.linalg.norm(a) * np.linalg.norm(b))

print(cosine(vec["cat"], vec["dog"]))
```

```python check
_need("cosine")
assert callable(cosine), "`cosine` should be a function: `def cosine(a, b):`."
_c = cosine(vec["cat"], vec["dog"])
assert _c is not None, "`cosine` returns nothing yet. Return the dot product divided by both lengths."
assert abs(float(_c) - float(vec["cat"] @ vec["dog"] / (np.linalg.norm(vec["cat"]) * np.linalg.norm(vec["dog"])))) < 1e-9, "`cosine(a, b)` should be `(a @ b) / (np.linalg.norm(a) * np.linalg.norm(b))`."
assert abs(float(cosine(np.array([1.0, 0.0]), np.array([0.0, 1.0])))) < 1e-9, "Two vectors with nothing in common, such as (1, 0) and (0, 1), should give 0."
assert abs(float(cosine(np.array([1.0, 2.0]), np.array([3.0, 6.0]))) - 1) < 1e-9, "A vector and a longer one in the same direction should give 1. Divide by *both* lengths."
```

- hint: The top is `a @ b`. The bottom is the two lengths multiplied: `np.linalg.norm(a) * np.linalg.norm(b)`.
- hint: `return (a @ b) / (np.linalg.norm(a) * np.linalg.norm(b))`

> success: 0.99 for cat and dog: almost the same direction.

## step: closest

Use it to answer a question: which of the other three words is closest in meaning to "cat"?

Fill in `sims`, the cosine between "cat" and each other word. Then `closest` is the word with the largest one.

```python starter
sims = {}
for word in ["dog", "car", "truck"]:
    sims[word] = ...
print(sims)

closest = max(sims, key=sims.get)
print(closest)
```

```python solution
sims = {}
for word in ["dog", "car", "truck"]:
    sims[word] = cosine(vec["cat"], vec[word])
print(sims)

closest = max(sims, key=sims.get)
print(closest)
```

```python check
_need("sims", "closest")
assert isinstance(sims, dict) and set(sims) == {"dog", "car", "truck"}, "`sims` should have an entry for \"dog\", \"car\" and \"truck\"."
_ref = lambda a, b: float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))
assert all(isinstance(sims[w], (float, np.floating)) for w in sims), "Each entry of `sims` should be one number: `cosine(vec[\"cat\"], vec[word])`."
assert all(abs(float(sims[w]) - _ref(vec["cat"], vec[w])) < 1e-9 for w in sims), "Each entry should be the cosine between \"cat\" and that word: `cosine(vec[\"cat\"], vec[word])`."
assert closest == "dog", "`closest` should be \"dog\", the word with the largest cosine."
```

- hint: Inside the loop, `vec[word]` is the vector of the word being compared.
- hint: `sims[word] = cosine(vec["cat"], vec[word])`

> success: "dog" at 0.99, and "car" and "truck" around 0.3. Searching by meaning works like this: turn the question and every document into a vector, and return the documents with the largest cosine.

## recap

- An **embedding** is a vector that stands for a word. Words with similar meanings get vectors that point in similar directions.
- The **dot product** `a @ b` is large when two vectors are large in the same places.
- The **cosine similarity** is the dot product divided by both lengths. It compares directions only: 1 is the same direction, 0 is nothing in common.

These three numbers per word were made up. A model learns its embeddings, hundreds of numbers per token, by adjusting them until its predictions of the next word get better. Similar words end up close together because they are useful in the same places.

Next: finding the nearest words in a whole vocabulary at once.
