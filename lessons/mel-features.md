---
title: Mel features: what a speech model reads
summary: Squeeze each spectrum into a few bands spaced as hearing is, take the logarithm, and get the log-mel features speech models read.
minutes: 12
level: Intermediate
concepts: mel scale, filter bank, log-mel features, matrix product
---

A spectrogram gives 101 numbers for every frame, one for each 40 Hz from 0 to 4000 Hz. For a speech model that is the wrong kind of detail, for two reasons.

It is spread evenly, and hearing is not. You hear the step from 100 Hz to 200 Hz as a large one: it is the same note an octave higher. The step from 3900 Hz to 4000 Hz is tiny: less than half the distance between two neighbouring keys of a piano. A description of speech needs fine steps at the bottom and only rough ones at the top.

And it is too much. Neighbouring bins mostly say the same thing, and a model has to read every number of every frame.

The answer to both is the **mel scale**, a scale of pitch as people hear it, and a set of overlapping bands that are evenly spaced on that scale: narrow at the bottom, wide at the top. Adding up the energy in each band, and taking the logarithm, gives the **log-mel features**. Whisper and many other speech models do not read the samples and do not read the spectrogram. They read these.

The setup has `frame_signal` and `stft` from the earlier lessons of this track, and a recording `x` of half a second: first a low buzz with overtones, a little like a vowel, then a hiss, a little like an "s". `S` is its spectrogram and `freqs` holds the frequency of each of the 101 bins. You will squeeze the 101 bins into `n_mels = 10` bands. `show(M)` prints a matrix of frames by bands as text, and `show_filters(fbank)` prints a set of bands.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

sr = 8000        # samples per second
frame_len = 200  # 25 ms
hop = 80         # 10 ms
n_mels = 10      # the number of mel bands
rng = np.random.default_rng(0)


def frame_signal(x, frame_len, hop):
    """Cut x into overlapping frames: a matrix with one row for each frame."""
    n_frames = 1 + (len(x) - frame_len) // hop
    return np.stack([x[i * hop : i * hop + frame_len] for i in range(n_frames)])


def stft(x, frame_len, hop):
    """The spectrogram: the magnitude spectrum of every windowed frame, frames by bins."""
    frames = frame_signal(x, frame_len, hop)
    return np.abs(np.fft.rfft(frames * np.hanning(frame_len), axis=1))


# The recording: 0.3 seconds of a buzz (160 Hz and its overtones), then 0.2 seconds of hiss.
_t = np.arange(2400) / sr
_buzz = 0.3 * sum(np.sin(2 * np.pi * 160 * k * _t) / k for k in range(1, 9))
_hiss = 0.1 * np.diff(rng.standard_normal(1601))
x = np.concatenate([_buzz, _hiss]) + 0.002 * rng.standard_normal(4000)

S = stft(x, frame_len, hop)                 # frames by bins: (48, 101)
freqs = np.fft.rfftfreq(frame_len, 1 / sr)  # the frequency of each bin: 0, 40, 80 and so on up to 4000


def show(M, title=""):
    """Print a matrix of frames by bands as text. Each column is a frame (time runs to the right),
    each row is a band (band 0 at the bottom), and a denser character means a larger number."""
    M = np.asarray(M, dtype=float)
    smallest, largest = float(M.min()), float(M.max())
    if title:
        print(title)
    for band in reversed(range(M.shape[1])):
        levels = ((M[:, band] - smallest) / max(largest - smallest, 1e-12) * 7.999).astype(int)
        print(f"band {band} |" + "".join(" .:-=+*#"[k] for k in levels) + "|")


def show_filters(fbank):
    """Print each row of a filter bank as characters: 0 Hz on the left, 4000 Hz on the right, every second bin."""
    for band, row in enumerate(fbank):
        print(f"band {band} |" + "".join(" .:-=+*#"[int(min(max(v, 0), 1) * 7.999)] for v in row[::2]) + "|")
```

## step: mel-scale

The mel scale comes from listening experiments: equal steps in mel sound like equal steps in pitch. The usual formula to turn a frequency `f` in hertz into mel is

$$m = 2595 \cdot \log_{10}\left(1 + \frac{f}{700}\right)$$

Below a few hundred hertz it is close to a straight line, and above it bends like a logarithm: the higher you go, the more hertz one mel is worth. The numbers are chosen so that 1000 Hz is 1000 mel.

You need the way back as well. Solve the formula for `f`: divide by 2595, raise 10 to that power, subtract 1, multiply by 700.

$$f = 700 \cdot \left(10^{m / 2595} - 1\right)$$

Write both functions. `np.log10` is the logarithm to base 10, and `10 ** a` is 10 to the power of `a`. Both work on single numbers and on whole arrays.

```python starter
def hz_to_mel(f):
    return ...

def mel_to_hz(m):
    return ...

for f in (100, 1000, 3900, 4000):
    print(f, "Hz is", round(float(hz_to_mel(f))), "mel")
print("440 Hz to mel and back:", round(float(mel_to_hz(hz_to_mel(440))), 6))
```

```python solution
def hz_to_mel(f):
    return 2595 * np.log10(1 + f / 700)

def mel_to_hz(m):
    return 700 * (10 ** (m / 2595) - 1)

for f in (100, 1000, 3900, 4000):
    print(f, "Hz is", round(float(hz_to_mel(f))), "mel")
print("440 Hz to mel and back:", round(float(mel_to_hz(hz_to_mel(440))), 6))
```

```python check
_need("hz_to_mel", "mel_to_hz")
assert callable(hz_to_mel) and callable(mel_to_hz), "`hz_to_mel` and `mel_to_hz` should be functions: `def hz_to_mel(f):` and `def mel_to_hz(m):`."
_f = np.array([0.0, 700.0, 1000.0, 4000.0])
try:
    _m = hz_to_mel(_f)
except Exception as _err:
    _m = _err
assert not isinstance(_m, Exception), f"`hz_to_mel` fails for an array of frequencies ({_m}). Use `np.log10`, which works on arrays: `2595 * np.log10(1 + f / 700)`."
assert _m is not None and _m is not Ellipsis, "`hz_to_mel` returns nothing yet: `return 2595 * np.log10(1 + f / 700)`."
assert isinstance(_m, np.ndarray) and _m.shape == (4,), "`hz_to_mel` should work on a whole array of frequencies. Use `np.log10`, not `math.log10`: `2595 * np.log10(1 + f / 700)`."
assert not np.allclose(_m, 2595 * np.log(1 + _f / 700)), "`np.log` is the natural logarithm. The formula uses base 10: `2595 * np.log10(1 + f / 700)`."
assert abs(float(_m[0])) < 1e-9, "0 Hz should be 0 mel. Do not forget the 1 inside the logarithm: `2595 * np.log10(1 + f / 700)`."
assert np.allclose(_m, 2595 * np.log10(1 + _f / 700)), "`hz_to_mel(f)` should be `2595 * np.log10(1 + f / 700)`. For 1000 Hz that is very close to 1000 mel."
_back = mel_to_hz(np.array([0.0, 781.17, 1000.0, 2146.06]))
assert _back is not None and _back is not Ellipsis, "`mel_to_hz` returns nothing yet: `return 700 * (10 ** (m / 2595) - 1)`."
assert isinstance(_back, np.ndarray) and _back.shape == (4,), "`mel_to_hz` should work on a whole array of mel values: `700 * (10 ** (m / 2595) - 1)`."
assert abs(float(_back[0])) < 1e-9, "0 mel should be 0 Hz. Mind the brackets: divide `m` by 2595, raise 10 to that power, subtract 1, and multiply by 700 last: `700 * (10 ** (m / 2595) - 1)`."
assert np.allclose(_back, 700 * (10 ** (np.array([0.0, 781.17, 1000.0, 2146.06]) / 2595) - 1)), "`mel_to_hz(m)` should be `700 * (10 ** (m / 2595) - 1)`."
assert np.allclose(mel_to_hz(hz_to_mel(_f)), _f), "`mel_to_hz` should undo `hz_to_mel`: converting 1000 Hz to mel and back should give 1000 Hz again."
```

- hint: Translate the two formulas term by term. The logarithm is `np.log10(...)`, and 10 to a power is `10 ** (...)`.
- hint: `return 2595 * np.log10(1 + f / 700)` and `return 700 * (10 ** (m / 2595) - 1)`

> success: 1000 Hz is 1000 mel, as promised. Look at the ends: the first 100 Hz are worth 150 mel, and the 100 Hz from 3900 to 4000 are worth only 24. On the mel scale the low frequencies get most of the room.

## step: mel-points

Now place the bands. Each band is a triangle with a left foot, a peak and a right foot, and neighbouring bands overlap by half: the peak of one is the foot of the next. So `n_mels` bands need `n_mels + 2` points in a row.

The points are evenly spaced *in mel*, from the mel value of 0 Hz to the mel value of `sr / 2`, the highest frequency the spectrogram has. `np.linspace(start, stop, k)` gives `k` evenly spaced numbers from `start` to `stop`, both included. Then `mel_to_hz` turns the points back into hertz, because the bins of the spectrogram are in hertz.

Compute `mel_pts` and `hz_pts`.

```python starter
mel_pts = ...
hz_pts = ...
print("in mel:  ", mel_pts.round(0))
print("in hertz:", hz_pts.round(0))
print("gaps in hertz:", np.diff(hz_pts).round(0))
```

```python solution
mel_pts = np.linspace(hz_to_mel(0), hz_to_mel(sr / 2), n_mels + 2)
hz_pts = mel_to_hz(mel_pts)
print("in mel:  ", mel_pts.round(0))
print("in hertz:", hz_pts.round(0))
print("gaps in hertz:", np.diff(hz_pts).round(0))
```

```python check
_need("mel_pts", "hz_pts")
_top = 2595 * np.log10(1 + 4000 / 700)
_mp = np.linspace(0, _top, 12)
assert isinstance(mel_pts, np.ndarray) and mel_pts.ndim == 1, "`mel_pts` should be a 1-D array: `np.linspace(hz_to_mel(0), hz_to_mel(sr / 2), n_mels + 2)`."
assert len(mel_pts) != 10, "10 bands need 12 points: a left foot, a peak and a right foot each, shared with the neighbours. Ask for `n_mels + 2` points."
assert len(mel_pts) == 12, f"`mel_pts` should have `n_mels + 2` points, which is 12, not {len(mel_pts)}: `np.linspace(hz_to_mel(0), hz_to_mel(sr / 2), n_mels + 2)`."
assert not np.allclose(mel_pts, np.linspace(0, 4000, 12)), "The ends should be in mel, not in hertz: from `hz_to_mel(0)` to `hz_to_mel(sr / 2)`."
assert not np.allclose(mel_pts, np.linspace(0, 2595 * np.log10(1 + 8000 / 700), 12)), "The spectrogram ends at half the sample rate. The last point is `hz_to_mel(sr / 2)`, not `hz_to_mel(sr)`."
assert np.allclose(mel_pts, _mp), "`mel_pts` should be 12 evenly spaced values from 0 to about 2146 mel: `np.linspace(hz_to_mel(0), hz_to_mel(sr / 2), n_mels + 2)`."
assert isinstance(hz_pts, np.ndarray) and hz_pts.shape == (12,), "`hz_pts` should be the 12 points in hertz: `mel_to_hz(mel_pts)`."
assert not np.allclose(hz_pts, np.linspace(0, 4000, 12)), "`hz_pts` is evenly spaced in hertz. Space the points in mel and convert them: `mel_to_hz(mel_pts)`."
assert np.allclose(hz_pts, 700 * (10 ** (_mp / 2595) - 1)), "`hz_pts` should be the mel points converted to hertz: `mel_to_hz(mel_pts)`."
```

- hint: `np.linspace` with three arguments: the mel value of 0 Hz, the mel value of `sr / 2`, and `n_mels + 2`.
- hint: `mel_pts = np.linspace(hz_to_mel(0), hz_to_mel(sr / 2), n_mels + 2)` and `hz_pts = mel_to_hz(mel_pts)`

> success: Twelve points, 195 mel apart. In hertz they crowd together at the bottom and spread out at the top: the first gap is 132 Hz and the last is 747 Hz. Half of the points lie below 1000 Hz.

## step: triangle

One band is a list of weights, one for each of the 101 frequency bins: 0 outside the band, rising in a straight line from 0 at the left foot to 1 at the peak, and falling back to 0 at the right foot. Such a list is called a **filter**, because it lets some frequencies through and blocks the others.

Two straight lines make the triangle. For a bin at frequency `f`:

- the rising line is `(f - left) / (centre - left)`: 0 at `left`, 1 at `centre`;
- the falling line is `(right - f) / (right - centre)`: 1 at `centre`, 0 at `right`.

Inside the band the triangle is the smaller of the two, and outside it one of them is negative, so the weight is cut off at 0. `np.minimum(a, b)` takes the smaller of two arrays, entry by entry, and `np.maximum(0, a)` replaces negative entries by 0.

Write `triangle(left, centre, right)`, which returns the weights for all the frequencies in `freqs`.

```python starter
def triangle(left, centre, right):
    up = ...
    down = ...
    return np.maximum(0, np.minimum(up, down))

example = triangle(400, 800, 1600)
print("bins from 320 to 1680 Hz, every third one:")
print(freqs[8:43:3])
print(example[8:43:3].round(2))
```

```python solution
def triangle(left, centre, right):
    up = (freqs - left) / (centre - left)
    down = (right - freqs) / (right - centre)
    return np.maximum(0, np.minimum(up, down))

example = triangle(400, 800, 1600)
print("bins from 320 to 1680 Hz, every third one:")
print(freqs[8:43:3])
print(example[8:43:3].round(2))
```

```python check
_need("triangle")
assert callable(triangle), "`triangle` should be a function: `def triangle(left, centre, right):`."
_fr = np.arange(101) * 40.0
_out = triangle(400, 800, 1600)
assert isinstance(_out, np.ndarray) and _out.shape == (101,), "`triangle` should return one weight for each of the 101 frequencies in `freqs`. Use `freqs` in both lines: `up = (freqs - left) / (centre - left)`."
assert abs(float(_out[20]) - 1) < 1e-9, f"At the peak, 800 Hz, `triangle(400, 800, 1600)` should be 1, not {float(_out[20]):.2f}. Divide by the width of each side: `(freqs - left) / (centre - left)` and `(right - freqs) / (right - centre)`."
assert abs(float(_out[15]) - 0.5) < 1e-9, f"Halfway up the rising side, at 600 Hz, `triangle(400, 800, 1600)` should be 0.5, not {float(_out[15]):.2f}: `up = (freqs - left) / (centre - left)`."
assert abs(float(_out[30]) - 0.5) < 1e-9, f"Halfway down the falling side, at 1200 Hz, `triangle(400, 800, 1600)` should be 0.5, not {float(_out[30]):.2f}: `down = (right - freqs) / (right - centre)`."
assert np.allclose(_out[:11], 0) and np.allclose(_out[40:], 0), "Outside the band, below 400 Hz and above 1600 Hz, the weights should be 0. Keep the last line of the starter: `return np.maximum(0, np.minimum(up, down))`."
assert np.allclose(_out, np.maximum(0, np.minimum((_fr - 400) / 400, (1600 - _fr) / 800))), "`triangle(400, 800, 1600)` should rise from 0 at 400 Hz to 1 at 800 Hz and fall to 0 at 1600 Hz."
assert np.allclose(triangle(1000, 1100, 3000), np.maximum(0, np.minimum((_fr - 1000) / 100, (3000 - _fr) / 1900))), "`triangle` should use its arguments `left`, `centre` and `right`: `up = (freqs - left) / (centre - left)` and `down = (right - freqs) / (right - centre)`."
```

- hint: Both lines are in the text. Write them with `freqs` in place of `f`, so that they compute all 101 weights at once.
- hint: `up = (freqs - left) / (centre - left)` and `down = (right - freqs) / (right - centre)`

> success: The weights climb from 0 at 400 Hz to 1 at 800 Hz and come down to 0 at 1600 Hz, with zeros on both sides. The right side is longer than the left. The mel bands will be lopsided in the same way, only less: every band reaches further up than down.

## step: filter-bank

Band `i` has its left foot at point `i`, its peak at point `i + 1` and its right foot at point `i + 2`. Make the triangle for each of the `n_mels` bands and stack them as the rows of a matrix. That matrix is the **mel filter bank**: one row for each band, one column for each frequency bin.

`np.stack(rows)` turns a list of equally long arrays into the rows of a matrix. Compute `fbank`.

```python starter
fbank = ...
print(fbank.shape)
show_filters(fbank)
print("bins with a weight above 0, for each band:", (fbank > 0).sum(axis=1))
```

```python solution
fbank = np.stack([triangle(hz_pts[i], hz_pts[i + 1], hz_pts[i + 2]) for i in range(n_mels)])
print(fbank.shape)
show_filters(fbank)
print("bins with a weight above 0, for each band:", (fbank > 0).sum(axis=1))
```

```python check
_need("fbank")
_fr = np.arange(101) * 40.0
_pts = 700 * (10 ** (np.linspace(0, 2595 * np.log10(1 + 4000 / 700), 12) / 2595) - 1)
_bank = np.stack([np.maximum(0, np.minimum((_fr - _pts[i]) / (_pts[i + 1] - _pts[i]), (_pts[i + 2] - _fr) / (_pts[i + 2] - _pts[i + 1]))) for i in range(10)])
assert isinstance(fbank, np.ndarray) and fbank.ndim == 2, "`fbank` should be a matrix with one triangle in each row. Put the ten triangles in a list and give it to `np.stack`."
assert fbank.shape != (101, 10), "`fbank` is the wrong way round: the bands should be the rows. `np.stack(rows)` without an `axis` does that."
assert fbank.shape == (10, 101), f"`fbank` should have the shape (10, 101), bands by bins, not {fbank.shape}. Make one triangle for each `i` in `range(n_mels)`."
assert not np.allclose(fbank[0], _bank[1]), "The first band should start at the first point: band `i` is `triangle(hz_pts[i], hz_pts[i + 1], hz_pts[i + 2])`, for `i` from 0."
assert np.allclose(fbank, _bank), "Band `i` should be `triangle(hz_pts[i], hz_pts[i + 1], hz_pts[i + 2])`: three points next to each other."
```

- hint: A list comprehension over `range(n_mels)`, with one call of `triangle` in it, inside `np.stack(...)`.
- hint: `fbank = np.stack([triangle(hz_pts[i], hz_pts[i + 1], hz_pts[i + 2]) for i in range(n_mels)])`

> success: Ten triangles in a matrix of shape (10, 101), each starting where the one before it peaks. The lowest band covers 7 bins and the highest 34. This is the filter bank that sits at the front of a speech model, only smaller.

## step: apply

How much energy does a frame have in one band? Multiply each of its 101 values by the weight of the band at that frequency and add everything up. That is a dot product of two rows of 101 numbers. For all 48 frames and all 10 bands at once, it is one matrix product.

One detail first. The filter bank is applied to the **power** of each bin, which is the magnitude squared: energy grows with the square of the amplitude. The starter computes `power` from `S`.

`power` has the shape (48, 101) and `fbank` has the shape (10, 101). For `@`, the inner sizes must match, so the filter bank has to be turned on its side: `fbank.T` has the shape (101, 10).

Compute `mel`, the **mel spectrogram**.

```python starter
power = S ** 2
mel = ...
print(power.shape, "->", mel.shape)
show(mel, "mel spectrogram")
```

```python solution
power = S ** 2
mel = power @ fbank.T
print(power.shape, "->", mel.shape)
show(mel, "mel spectrogram")
```

```python check
_need("mel")
_fr = np.arange(101) * 40.0
_pts = 700 * (10 ** (np.linspace(0, 2595 * np.log10(1 + 4000 / 700), 12) / 2595) - 1)
_bank = np.stack([np.maximum(0, np.minimum((_fr - _pts[i]) / (_pts[i + 1] - _pts[i]), (_pts[i + 2] - _fr) / (_pts[i + 2] - _pts[i + 1]))) for i in range(10)])
_S = np.abs(np.fft.rfft(np.stack([x[i * 80 : i * 80 + 200] for i in range(48)]) * np.hanning(200), axis=1))
assert isinstance(mel, np.ndarray), "`mel` should be a NumPy array: `power @ fbank.T`."
assert mel.shape != (10, 48), "`mel` is the wrong way round: the frames should be the rows. Put the spectrogram first: `power @ fbank.T`."
assert mel.shape == (48, 10), f"`mel` should have the shape (48, 10), frames by bands, not {mel.shape}: `power @ fbank.T`."
assert not np.allclose(mel, _S @ _bank.T), "Apply the filter bank to the power, not to the magnitudes: `power @ fbank.T`."
assert np.allclose(mel, (_S ** 2) @ _bank.T), "`mel` should be the matrix product of the power spectrogram and the filter bank on its side: `power @ fbank.T`."
```

- hint: A matrix product with `@`. The shapes (48, 101) and (101, 10) fit, so transpose the filter bank.
- hint: `mel = power @ fbank.T`

> success: From (48, 101) to (48, 10): ten numbers per frame in place of 101. But the picture shows little: the lowest band of the buzz is so much stronger than everything else that the hiss in the second half is only a few dots. The same thing happened with loudness and with the spectrogram, and the cure is the same.

## step: log-mel

The last move is the logarithm. It turns factors into steps, as hearing does, and it brings loud and quiet bands into a range that a model can work with.

One guard is needed: a band with no energy at all would give the logarithm of 0, which is minus infinity, and one infinity spoils every calculation after it. So values below a tiny floor are raised to the floor first: `np.maximum(mel, 1e-10)`.

Put the whole chain into one function. `log_mel(x)` takes the samples of a recording and returns its log-mel features: the spectrogram, its power, the filter bank, and `np.log10` with the guard.

```python starter
def log_mel(x):
    power = stft(x, frame_len, hop) ** 2
    mel = ...
    return ...

features = log_mel(x)
print(len(x), "samples ->", features.shape)
show(features, "log-mel features")
```

```python solution
def log_mel(x):
    power = stft(x, frame_len, hop) ** 2
    mel = power @ fbank.T
    return np.log10(np.maximum(mel, 1e-10))

features = log_mel(x)
print(len(x), "samples ->", features.shape)
show(features, "log-mel features")
```

```python check
_need("log_mel", "features")
assert callable(log_mel), "`log_mel` should be a function: `def log_mel(x):`."

def _mel(signal):
    fr = np.arange(101) * 40.0
    pts = 700 * (10 ** (np.linspace(0, 2595 * np.log10(1 + 4000 / 700), 12) / 2595) - 1)
    bank = np.stack([np.maximum(0, np.minimum((fr - pts[i]) / (pts[i + 1] - pts[i]), (pts[i + 2] - fr) / (pts[i + 2] - pts[i + 1]))) for i in range(10)])
    frames = np.stack([signal[i * 80 : i * 80 + 200] for i in range(1 + (len(signal) - 200) // 80)])
    return (np.abs(np.fft.rfft(frames * np.hanning(200), axis=1)) ** 2) @ bank.T

_x2 = np.concatenate([np.zeros(400), 0.1 * np.random.default_rng(3).standard_normal(800)])
with np.errstate(all="ignore"):
    _out = log_mel(_x2)
assert _out is not None and _out is not Ellipsis, "`log_mel` returns nothing yet: `return np.log10(np.maximum(mel, 1e-10))`."
assert isinstance(_out, np.ndarray) and _out.shape == (13, 10), "For a recording of 1200 samples `log_mel` should return the shape (13, 10), frames by bands. Use the argument `x` and `mel = power @ fbank.T`."
assert np.all(np.isfinite(_out)), "For silence `log_mel` gives minus infinity. Raise the values to a floor before the logarithm: `np.log10(np.maximum(mel, 1e-10))`."
assert not np.allclose(_out[5:], _mel(_x2)[5:]), "The logarithm is missing: `return np.log10(np.maximum(mel, 1e-10))`."
assert not np.allclose(_out[5:], np.log(_mel(_x2)[5:])), "`np.log` is the natural logarithm. Use base 10 here: `np.log10(np.maximum(mel, 1e-10))`."
assert np.allclose(_out[5:], np.log10(np.maximum(_mel(_x2)[5:], 1e-10))), "`log_mel` should return `np.log10(np.maximum(mel, 1e-10))`, with `mel = power @ fbank.T`."
assert np.allclose(_out[:3], -10), "For silence every feature should be the floor, `np.log10(1e-10)`, which is -10: `np.log10(np.maximum(mel, 1e-10))`."
assert isinstance(features, np.ndarray) and features.shape == (48, 10) and np.allclose(features, np.log10(_mel(x))), "`features` should be the log-mel features of the recording: `features = log_mel(x)`, as in the starter."
```

- hint: `mel` is the line of the last step. The return line wraps it twice: `np.maximum(mel, 1e-10)` inside `np.log10(...)`.
- hint: `mel = power @ fbank.T` and `return np.log10(np.maximum(mel, 1e-10))`

> success: Now both sounds are plain to see. The buzz fills the low bands and fades out above band 6. The hiss is the other way round: weak at the bottom and strongest in the top bands. The 4000 samples have become 48 rows of 10 numbers, and a model that reads those rows can tell the two sounds apart from the first frame on.

## recap

**Log-mel features** are a spectrogram seen the way hearing works: few bands, narrow at low frequencies and wide at high ones, with loudness on a logarithmic scale.

```python
mel_pts = np.linspace(hz_to_mel(0), hz_to_mel(sr / 2), n_mels + 2)
hz_pts = mel_to_hz(mel_pts)
fbank = np.stack([triangle(hz_pts[i], hz_pts[i + 1], hz_pts[i + 2]) for i in range(n_mels)])

def log_mel(x):
    power = stft(x, frame_len, hop) ** 2
    mel = power @ fbank.T
    return np.log10(np.maximum(mel, 1e-10))
```

The whole track in shapes, for the half second of this lesson:

```text
samples                   (4000,)
frames                    (48, 200)
spectrogram               (48, 101)
filter bank               (10, 101)
log-mel features          (48, 10)
```

This is the real recipe, at a small size. Whisper resamples its audio to 16000 Hz, cuts it into windows of 25 ms with a hop of 10 ms, which gives 100 frames per second, and computes 80 mel bands for each frame (128 in its large-v3 version). Thirty seconds of speech reach the model as a matrix of 3000 by 80. Libraries differ in details: some use a slightly different formula for the mel scale, and some scale each triangle so that the wide bands do not weigh more than the narrow ones. The idea is the one you have built.

Next: the track "Speech applications" puts these numbers to work. Its first lesson finds where in a recording somebody is speaking.
