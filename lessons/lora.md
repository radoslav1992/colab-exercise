---
title: LoRA: a small add-on
summary: Freeze a large weight matrix and train two small ones beside it. Their product is the update, and it can be merged in afterwards.
minutes: 12
level: Advanced
concepts: LoRA, low-rank adaptation, rank, frozen weights, merging
---

Fine-tuning moves every weight of a model. For a model with billions of weights that is costly in two ways: every weight needs a gradient during training, and every task ends with its own full copy of the model.

**LoRA**, short for low-rank adaptation, changes a model without touching its weights. A big weight matrix `W` stays frozen. Beside it sit two small matrices, `A` and `B`, and the layer uses `W + B @ A`. Only `A` and `B` are trained.

The product `B @ A` has the shape of `W`, but it is built from far fewer numbers. It cannot be any matrix: it can only be a matrix of low **rank**. A matrix has a rank of at most `r` when every one of its rows is a mixture of the same `r` rows. `B @ A` is of that kind: each of its rows mixes the `r` rows of `A`, with a row of `B` as the weights. The bet of LoRA is that the change a new task needs is of this simple kind.

In this lesson you build the add-on for one layer of 64 by 64 weights, train it, and merge it into the matrix. The setup has the frozen matrix `W` and a task: inputs `X` and the outputs `Y` that the layer should give for them. `loss_and_G(delta)` measures the layer with the weights `W + delta`. `new_A(r)` gives the starting value of `A`. The numbers in `W` are random and stand in for the weights of a pre-trained layer.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

d = 64   # the layer turns 64 numbers into 64 numbers
r = 4    # the rank of the add-on
rng = np.random.default_rng(0)

# The frozen matrix. Random numbers stand in for the weights of a pre-trained layer.
W = rng.normal(size=(d, d)) / np.sqrt(d)

# The new task: 200 inputs and the outputs the layer should give for them. The outputs were
# made with W plus a change of rank 2. A real task does not come with the change it needs.
needed = 0.5 * rng.normal(size=(d, 2)) @ rng.normal(size=(2, d)) / np.sqrt(d)
X = rng.normal(size=(200, d))
Y = X @ (W + needed)
X_test = rng.normal(size=(100, d))
Y_test = X_test @ (W + needed)

def loss_and_G(delta):
    """The mean squared error of the layer with the weights W + delta on the task, and G:
    the gradient of that loss with respect to delta. G has the shape of W."""
    err = X @ (W + delta) - Y
    return float(np.mean(err ** 2)), 2 * X.T @ err / err.size

def new_A(r):
    """The starting value of A: small random numbers, the same on every call."""
    return np.random.default_rng(1).normal(size=(r, d)) / np.sqrt(d)
```

## step: two-small-matrices

`A` has the shape `(r, d)`: 4 rows of 64 numbers. `B` has the shape `(d, r)`: 64 rows of 4 numbers. Their product `B @ A` is 64 by 64, like `W`.

`A` starts with small random numbers, and the starter makes it. `B` starts with zeros: make it with `np.zeros`.

Then count. `n_full` is the number of entries of `W`, which full fine-tuning would train. `n_lora` is the number of entries of `A` and `B` together.

```python starter
A = new_A(r)
B = ...
n_full = ...
n_lora = ...
print("A:", A.shape, " B:", B.shape)
print("numbers in W:      ", n_full)
print("numbers in A and B:", n_lora, f"({n_lora / n_full:.1%})")
```

```python solution
A = new_A(r)
B = np.zeros((d, r))
n_full = W.size
n_lora = A.size + B.size
print("A:", A.shape, " B:", B.shape)
print("numbers in W:      ", n_full)
print("numbers in A and B:", n_lora, f"({n_lora / n_full:.1%})")
```

```python check
_need("A", "B", "n_full", "n_lora")
assert isinstance(A, np.ndarray) and A.shape == (r, d) and np.allclose(A, new_A(4)), "`A` should stay as the starter made it: `A = new_A(r)`."
assert isinstance(B, np.ndarray) and B.shape != (r, d), "`B` has the shape of `A`. It is the other way round, 64 rows of 4 numbers: `np.zeros((d, r))`."
assert isinstance(B, np.ndarray) and B.shape == (d, r), "`B` should have the shape (64, 4): `np.zeros((d, r))`."
assert not B.any(), "`B` should start with zeros in every place: `np.zeros((d, r))`."
assert n_full == d * d, "`n_full` should be the number of entries of `W`, 64 times 64: `W.size`."
assert n_lora != d * r, "That is one of the two matrices. Add both: `A.size + B.size`."
assert n_lora == 2 * d * r, "`n_lora` should be the entries of `A` and of `B` together: `A.size + B.size`."
```

- hint: `np.zeros((rows, columns))` makes a table of zeros, and `M.size` is the number of entries of an array.
- hint: `B = np.zeros((d, r))`, `n_full = W.size` and `n_lora = A.size + B.size`

> success: 512 numbers against 4096: an eighth. The add-on has `2 * d * r` numbers and the matrix `d * d`, so the saving grows with the width. At a width of 768 and a rank of 8 it is 12,288 numbers against 589,824, about 2%.

## step: forward

The layer now computes `X @ (W + B @ A)`: the frozen matrix plus the update.

Write that as `forward(X, A, B)`. Then compute `unchanged`: is the output of the new layer for `X` the same as the output of the frozen layer alone, `X @ W`? `np.allclose(a, b)` answers `True` when two arrays are equal up to rounding.

```python starter
def forward(X, A, B):
    return ...

out = forward(X, A, B)
unchanged = ...
print("update:", (B @ A).shape, " output:", out.shape)
print("same as the frozen layer:", unchanged)
```

```python solution
def forward(X, A, B):
    return X @ (W + B @ A)

out = forward(X, A, B)
unchanged = np.allclose(out, X @ W)
print("update:", (B @ A).shape, " output:", out.shape)
print("same as the frozen layer:", unchanged)
```

```python check
_need("forward", "unchanged")
assert callable(forward), "`forward` should be a function: `def forward(X, A, B):`."
_W = np.random.default_rng(0).normal(size=(d, d)) / np.sqrt(d)
_gen = np.random.default_rng(5)
_X, _A, _B = _gen.normal(size=(3, d)), _gen.normal(size=(2, d)), _gen.normal(size=(d, 2))
_got = forward(_X, _A, _B)
assert _got is not None and _got is not Ellipsis, "`forward` returns nothing yet: `return X @ (W + B @ A)`."
assert isinstance(_got, np.ndarray) and _got.shape == (3, d), "`forward` should return one row of 64 numbers for each row of `X`: `return X @ (W + B @ A)`."
assert not np.allclose(_got, _X @ _W), "That is the frozen layer alone. Add the update to the matrix: `return X @ (W + B @ A)`."
assert not np.allclose(_got, _X @ (_B @ _A)), "That is the update alone. The frozen matrix is still part of the layer: `return X @ (W + B @ A)`."
assert np.allclose(_got, _X @ (_W + _B @ _A)), "`forward` should use the frozen matrix plus the product of its arguments `B` and `A`: `return X @ (W + B @ A)`."
assert isinstance(unchanged, (bool, np.bool_)), "`unchanged` should be `True` or `False`: `np.allclose(out, X @ W)`."
assert bool(unchanged), "`unchanged` should be `True`: with `B` all zeros the update is all zeros. Compare with the frozen layer: `np.allclose(out, X @ W)`."
```

- hint: The matrix of the layer is `W + B @ A`. Put it in brackets and multiply `X` by it.
- hint: `return X @ (W + B @ A)`, and then `unchanged = np.allclose(out, X @ W)`

> success: True. `B` is all zeros, so `B @ A` is all zeros, and the layer with its add-on computes exactly what the pre-trained layer computed. Training starts at the pre-trained model and not somewhere near it.

## step: gradients

Training needs the gradient of the loss for `A` and for `B`. Both come from one array.

Call the update `delta = B @ A`. `loss_and_G(delta)` from the setup returns the loss and `G`: the gradient of the loss with respect to `delta`. `G` has the shape of `W`, and each of its entries says how the loss changes when that entry of the update grows.

`delta` is a product, so the chain rule leads from `G` to the two factors. They are the same two rules as in the backward pass of a layer:

$$\frac{\partial L}{\partial B} = G A^\top \qquad \frac{\partial L}{\partial A} = B^\top G$$

In NumPy: `G @ A.T` and `B.T @ G`. Check the shapes: the first is 64 by 4, like `B`, and the second 4 by 64, like `A`.

Complete `lora_gradients(G, A, B)`.

```python starter
def lora_gradients(G, A, B):
    dB = ...
    dA = ...
    return dB, dA

loss, G = loss_and_G(B @ A)
dB, dA = lora_gradients(G, A, B)
print("loss:", round(loss, 4))
print("G:", G.shape, " dB:", dB.shape, " dA:", dA.shape)
print("largest entry of dB:", round(float(np.abs(dB).max()), 4))
print("largest entry of dA:", round(float(np.abs(dA).max()), 4))
```

```python solution
def lora_gradients(G, A, B):
    dB = G @ A.T
    dA = B.T @ G
    return dB, dA

loss, G = loss_and_G(B @ A)
dB, dA = lora_gradients(G, A, B)
print("loss:", round(loss, 4))
print("G:", G.shape, " dB:", dB.shape, " dA:", dA.shape)
print("largest entry of dB:", round(float(np.abs(dB).max()), 4))
print("largest entry of dA:", round(float(np.abs(dA).max()), 4))
```

```python check
_need("lora_gradients", "dB", "dA")
assert callable(lora_gradients), "`lora_gradients` should be a function: `def lora_gradients(G, A, B):`."
_gen = np.random.default_rng(6)
_G, _A, _B = _gen.normal(size=(d, d)), _gen.normal(size=(3, d)), _gen.normal(size=(d, 3))
_got = lora_gradients(_G, _A, _B)
assert isinstance(_got, tuple) and len(_got) == 2, "`lora_gradients` should return the two gradients: keep `return dB, dA`."
_dB, _dA = _got
assert isinstance(_dB, np.ndarray) and _dB.shape == _B.shape, "`dB` should have the shape of `B`, 64 rows and one column for each rank: `dB = G @ A.T`."
assert isinstance(_dA, np.ndarray) and _dA.shape == _A.shape, "`dA` should have the shape of `A`, one row for each rank and 64 columns: `dA = B.T @ G`."
assert np.allclose(_dB, _G @ _A.T), "`dB` should be `G` times the transposed `A`: `dB = G @ A.T`."
assert np.allclose(_dA, _B.T @ _G), "`dA` should be the transposed `B` times `G`: `dA = B.T @ G`."
_G0 = loss_and_G(np.zeros((d, d)))[1]
assert isinstance(dB, np.ndarray) and dB.shape == (d, 4) and np.allclose(dB, _G0 @ new_A(4).T), "`dB` should come from `lora_gradients(G, A, B)` at the start of training, as in the starter. If you have trained `A` and `B` already, run the first step again."
assert isinstance(dA, np.ndarray) and dA.shape == (4, d) and not dA.any(), "`dA` should come from `lora_gradients(G, A, B)` at the start of training, where `B` is all zeros. If you have trained `A` and `B` already, run the first step again."
```

- hint: The two lines are in the text: one multiplies `G` by `A.T`, the other multiplies `B.T` by `G`.
- hint: `dB = G @ A.T` and `dA = B.T @ G`

> success: The loss is 0.5685 before training. `dB` has entries up to 0.0123, and `dA` is exactly zero: as long as `B` is zero, changing `A` changes nothing. So the first step moves only `B`, and from then on `A` gets a gradient too. This is why one of the two starts at zero and the other does not. With both at zero, both gradients would be zero and nothing would ever move. With both random, the layer would not start as the pre-trained one.

## step: train

Now train the add-on: gradient descent on `A` and `B`. `W` is only read.

The loop is there: it measures the loss and `G` for the current update, keeps the loss, and gets the two gradients from your function. The two update lines are missing. Each matrix moves against its own gradient, by `lr` times the gradient.

```python starter
A = new_A(r)
B = np.zeros((d, r))
lr = 1.0
losses = []
for step in range(200):
    loss, G = loss_and_G(B @ A)
    losses.append(loss)
    dB, dA = lora_gradients(G, A, B)
    B = ...
    A = ...

print([round(v, 4) for v in losses[::40]])
print("final loss:", round(loss_and_G(B @ A)[0], 6))
```

```python solution
A = new_A(r)
B = np.zeros((d, r))
lr = 1.0
losses = []
for step in range(200):
    loss, G = loss_and_G(B @ A)
    losses.append(loss)
    dB, dA = lora_gradients(G, A, B)
    B = B - lr * dB
    A = A - lr * dA

print([round(v, 4) for v in losses[::40]])
print("final loss:", round(loss_and_G(B @ A)[0], 6))
```

```python check
_need("A", "B", "losses")
_W = np.random.default_rng(0).normal(size=(d, d)) / np.sqrt(d)
assert np.allclose(W, _W), "`W` has changed. It is frozen: only `A` and `B` are updated. Reload the page to get the original matrix back."
assert isinstance(losses, list) and len(losses) == 200, "`losses` should hold 200 numbers, one for each step. Keep `range(200)` and `losses.append(loss)`."
assert isinstance(A, np.ndarray) and A.shape == (4, d), "`A` should keep its shape (4, 64): `A = A - lr * dA`."
assert isinstance(B, np.ndarray) and B.shape == (d, 4), "`B` should keep its shape (64, 4): `B = B - lr * dB`."
_start = loss_and_G(np.zeros((d, d)))[0]
assert abs(losses[0] - _start) < 1e-9, "The first loss should be the loss before training, about 0.5685. Keep the first two lines, which start `A` and `B` afresh."
assert losses[1] < losses[0], "The loss does not fall in the first step. Step against the gradient: `B = B - lr * dB` and `A = A - lr * dA`."
assert B.any(), "`B` is still all zeros. Update it in the loop: `B = B - lr * dB`."
assert not np.allclose(A, new_A(4)), "`A` is still at its starting value. Update it in the loop as well: `A = A - lr * dA`."
_final = loss_and_G(B @ A)[0]
assert _final < 0.001, f"After 200 steps the loss should be close to 0, and it is {_final:.4f}. In the loop: `B = B - lr * dB` and `A = A - lr * dA`, with `lr = 1.0`."
```

- hint: The same rule as in every training loop: the new value is the old one minus `lr` times its gradient.
- hint: `B = B - lr * dB` and `A = A - lr * dA`

> success: The loss falls from 0.5685 to 0.0077 after 40 steps and to 0.000001 after 200. Not one entry of `W` changed. The task was learned by 512 numbers, and the other 4096 were only read.

## step: merge

During training the add-on is kept apart from `W`. For use it need not be. `W + B @ A` is a single matrix with the shape of `W`, and it can be computed once.

Compute `W_merged`. Then compute `same`: does the plain layer `X_test @ W_merged` give the same outputs as `forward(X_test, A, B)`? The starter measures the merged layer on the test inputs, which were not used for training.

```python starter
W_merged = ...
same = ...
test_loss = float(np.mean((X_test @ W_merged - Y_test) ** 2))
print(W_merged.shape, "same outputs:", same)
print("test loss with W alone:", round(float(np.mean((X_test @ W - Y_test) ** 2)), 4))
print("test loss merged:      ", round(test_loss, 6))
```

```python solution
W_merged = W + B @ A
same = np.allclose(X_test @ W_merged, forward(X_test, A, B))
test_loss = float(np.mean((X_test @ W_merged - Y_test) ** 2))
print(W_merged.shape, "same outputs:", same)
print("test loss with W alone:", round(float(np.mean((X_test @ W - Y_test) ** 2)), 4))
print("test loss merged:      ", round(test_loss, 6))
```

```python check
_need("W_merged", "same")
_W = np.random.default_rng(0).normal(size=(d, d)) / np.sqrt(d)
assert isinstance(W_merged, np.ndarray) and W_merged.shape == (d, d), "`W_merged` should be one matrix of 64 by 64: `W + B @ A`."
assert not np.allclose(W_merged, B @ A), "That is the update alone. Add it to the frozen matrix: `W + B @ A`."
assert not np.allclose(W_merged, _W), "`W_merged` is equal to `W`. Add the trained update: `W + B @ A`. If `B` is all zeros, run the training step again."
assert np.allclose(W_merged, _W + B @ A), "`W_merged` should be the frozen matrix plus the product of the trained `B` and `A`: `W + B @ A`."
assert float(np.mean((X_test @ W_merged - Y_test) ** 2)) < 0.01, "The merged matrix does not solve the task yet. Run the training step again, then this one: `W_merged = W + B @ A`."
assert isinstance(same, (bool, np.bool_)), "`same` should be `True` or `False`: `np.allclose(X_test @ W_merged, forward(X_test, A, B))`."
assert bool(same), "`same` should be `True`. Compare the outputs of the merged matrix with those of the layer with its add-on: `np.allclose(X_test @ W_merged, forward(X_test, A, B))`."
```

- hint: The merged matrix is the matrix that `forward` builds inside its brackets.
- hint: `W_merged = W + B @ A` and `same = np.allclose(X_test @ W_merged, forward(X_test, A, B))`

> success: One matrix of 64 by 64 with the same outputs, and a test loss of 0.000003 where `W` alone has 0.5704. After merging, the adapted layer costs exactly what the original layer costs: one matrix product. The add-on can also stay a file of its own, 512 numbers for this task, and another task gets another small file beside the same `W`.

## step: rank

Rank 4 was enough here. The reason is in the setup: the change this task needs was built with rank 2. A real task does not tell you its rank, so the rank of the add-on is a setting to try.

`train_lora(rank)` is your training as a function. It returns the loss after 200 steps. Call it for the ranks 1, 2, 4 and 8, and collect the results in the dictionary `final`.

```python starter
def train_lora(rank, steps=200, lr=1.0):
    A = new_A(rank)
    B = np.zeros((d, rank))
    for step in range(steps):
        loss, G = loss_and_G(B @ A)
        dB, dA = lora_gradients(G, A, B)
        A, B = A - lr * dA, B - lr * dB
    return loss_and_G(B @ A)[0]

final = {rank: ... for rank in [1, 2, 4, 8]}
for rank, value in final.items():
    print(f"rank {rank}: {2 * d * rank:5d} numbers trained, final loss {value:.4f}")
```

```python solution
def train_lora(rank, steps=200, lr=1.0):
    A = new_A(rank)
    B = np.zeros((d, rank))
    for step in range(steps):
        loss, G = loss_and_G(B @ A)
        dB, dA = lora_gradients(G, A, B)
        A, B = A - lr * dA, B - lr * dB
    return loss_and_G(B @ A)[0]

final = {rank: train_lora(rank) for rank in [1, 2, 4, 8]}
for rank, value in final.items():
    print(f"rank {rank}: {2 * d * rank:5d} numbers trained, final loss {value:.4f}")
```

```python check
_need("train_lora", "final")
assert callable(train_lora), "`train_lora` should be the function from the starter."
assert isinstance(final, dict) and sorted(final) == [1, 2, 4, 8], "`final` should be a dictionary with the ranks 1, 2, 4 and 8 as keys: `{rank: train_lora(rank) for rank in [1, 2, 4, 8]}`."
assert all(isinstance(_v, (float, np.floating)) for _v in final.values()), "Every value of `final` should be a loss: `{rank: train_lora(rank) for rank in [1, 2, 4, 8]}`."

def _reference(rank):
    A, B = new_A(rank), np.zeros((d, rank))
    for _ in range(200):
        G = loss_and_G(B @ A)[1]
        A, B = A - B.T @ G, B - G @ A.T
    return loss_and_G(B @ A)[0]

assert abs(final[1] - _reference(1)) < 1e-6, "`final[1]` should be the loss after training with rank 1: `train_lora(1)`. Keep the function as it was given."
for _rank in [2, 4, 8]:
    assert 0 <= final[_rank] < 1e-3, f"`final[{_rank}]` should be the loss after training with rank {_rank}, which is close to 0: `train_lora({_rank})`. Keep the function as it was given."
```

- hint: The gap is one call of `train_lora`, with the loop variable `rank` as its argument.
- hint: `final = {rank: train_lora(rank) for rank in [1, 2, 4, 8]}`

> success: Rank 1 stops at 0.1839: one direction cannot hold a change that has two. Rank 2 reaches 0.0000 with 256 numbers. Ranks 4 and 8 get there as well and are no better for their extra numbers. The rank is a budget. It has to cover the change the task needs, and anything beyond that is spent on nothing.

## recap

**LoRA** adapts a layer without changing its weights:

```python
A = new_A(r)                 # (r, d): small random numbers
B = np.zeros((d, r))         # (d, r): zeros, so that the layer starts unchanged

def forward(X, A, B):
    return X @ (W + B @ A)   # W is frozen

def lora_gradients(G, A, B):
    return G @ A.T, B.T @ G  # for B and for A, from the gradient G of the full update

W_merged = W + B @ A         # after training: one matrix again
```

- The update `B @ A` has `2 * d * r` numbers where the matrix has `d * d`. It can only be a change of **rank** `r` or less.
- `B` starts at zero, so training begins exactly at the pre-trained model. `A` starts random, so that the gradients are not all zero.
- Only `A` and `B` get gradients. `W` is read and never written.
- After training, the update can be merged into `W`. The adapted layer then runs at the cost of the original one.

At the size of a real model the saving is large. Take GPT-2 small and give the query matrix and the value matrix of each of its 12 blocks an add-on of rank 8. Those are the two matrices that the paper on LoRA adapted in most of its experiments. That is `12 * 2 * (2 * 768 * 8)`, which is 294,912 trained numbers beside the 124,439,808 of the model: 0.24%. The model itself is shared, and each task adds a file of about 1.2 megabytes, at 4 bytes for each number.

LoRA was introduced in 2021. Its assumption, that the change a new task needs has a low rank, cannot be proved in general, but its authors found that small ranks were enough for the large language models and tasks they tried. Because `W` stays as it is, the original model is not lost: take the add-on away and it is back.

Two notes for when you read about LoRA elsewhere. Real implementations multiply the update by a fixed factor, a setting that says how strongly the add-on counts. And papers and libraries usually write vectors as columns, so that a layer is `W @ x` and the input meets `A` first. This course writes the inputs as rows, `X @ W`, and the input meets `B` first. The product `B @ A`, the starting values and the gradients are the same.

That closes the track: what large models are trained on, how they are built and how big they are, and three ways to put one to work, from a frozen model with a small head, through fine-tuning, to LoRA.

Next: an adapted model still has to be tested. The track "Is the model any good?" shows how.
