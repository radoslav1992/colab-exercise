---
title: How high is a voice?
summary: Measure the pitch of a voice by comparing a frame with a shifted copy of itself, and follow it through a sentence.
minutes: 12
level: Intermediate
concepts: pitch, fundamental frequency, autocorrelation, lag, intonation
---

When you say "aaah", your vocal folds open and close many times per second. The number of times per second is the **fundamental frequency** of the voice, written f0. What you hear as the **pitch** of the voice, how high or low it sounds, follows it. A voice is never a pure tone: together with f0 it carries the **harmonics**, tones at 2, 3, 4 and more times f0.

Rough numbers: adult male voices mostly lie between about 85 and 155 Hz, adult female voices between about 165 and 255 Hz, and children's voices higher still.

In this lesson you measure f0. The first idea, to take the strongest frequency of the spectrum, fails, and you will see why. The method that works compares the sound with a shifted copy of itself.

The sounds are synthetic. `voiced(freq)` in the setup makes a sound from six harmonics and a little noise. You do not need to follow how. What matters: `frame` is 50 ms of a voice with a fundamental of 125 Hz, and `sentence` is 1.2 seconds whose pitch changes on the way. Your program is not told these numbers. It has to find them.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

sr = 8000          # samples per second
frame_len = 400    # 50 ms: room for more than two periods of a low voice
rng = np.random.default_rng(1)

# How strong each harmonic is. The first one, the fundamental itself, is the weakest.
strengths = [0.05, 0.4, 0.6, 1.0, 0.5, 0.3]

def voiced(freq):
    """A stand-in for a voiced sound. `freq` holds the fundamental frequency at every sample."""
    phase = 2 * np.pi * np.cumsum(freq) / sr
    wave = sum(a * np.sin((k + 1) * phase) for k, a in enumerate(strengths))
    return wave + 0.05 * rng.normal(size=len(freq))

# One frame of a voice at 125 Hz.
frame = voiced(np.full(frame_len, 125.0))

# A "sentence" of 1.2 seconds: flat at 125 Hz, then rising to 200 Hz during the last 0.4 seconds.
t = np.arange(int(1.2 * sr)) / sr
sentence = voiced(np.where(t < 0.8, 125.0, 125.0 + (t - 0.8) / 0.4 * 75.0))
```

## step: spectrum-peak

The obvious idea first: the pitch is the strongest frequency in the sound. You know how to find it. The starter computes the magnitude spectrum of the frame, with a Hann window, and `freqs`, the frequency of each bin.

Store in `loudest` the frequency of the bin at which the spectrum is largest. `np.argmax` gives the position of the largest entry.

```python starter
spectrum = np.abs(np.fft.rfft(frame * np.hanning(frame_len)))
freqs = np.fft.rfftfreq(frame_len, 1 / sr)
loudest = ...
print("strongest frequency:", loudest, "Hz")
```

```python solution
spectrum = np.abs(np.fft.rfft(frame * np.hanning(frame_len)))
freqs = np.fft.rfftfreq(frame_len, 1 / sr)
loudest = freqs[np.argmax(spectrum)]
print("strongest frequency:", loudest, "Hz")
```

```python check
_need("loudest")
_spec = np.abs(np.fft.rfft(frame * np.hanning(len(frame))))
_freqs = np.fft.rfftfreq(len(frame), 1 / 8000)
assert isinstance(loudest, (int, float, np.integer, np.floating)), "`loudest` should be one number, a frequency in Hz: `freqs[np.argmax(spectrum)]`."
assert abs(float(loudest) - int(np.argmax(_spec))) > 1e-6, "That is the position of the largest entry, not its frequency. Use the position as an index into `freqs`: `freqs[np.argmax(spectrum)]`."
assert abs(float(loudest) - float(_spec.max())) > 1e-6, "That is how large the spectrum is at its peak. The question is at which frequency: `freqs[np.argmax(spectrum)]`."
assert abs(float(loudest) - float(_freqs[np.argmax(_spec)])) < 1e-6, "`loudest` should be the frequency at which `spectrum` is largest: `loudest = freqs[np.argmax(spectrum)]`."
```

- hint: `np.argmax(spectrum)` is a position. The frequency at that position is in `freqs`.
- hint: `loudest = freqs[np.argmax(spectrum)]`

> success: 500 Hz, and that is not the pitch. It is the fourth harmonic, four times 125 Hz. In this voice the fundamental is the weakest of the six tones. On a classic telephone line, which carries only about 300 to 3400 Hz, the fundamental of a low voice is missing altogether, and you still hear the voice as low. The ear takes the pitch from the pattern of the harmonics, and so will your program.

## step: one-lag

What all the harmonics of 125 Hz share is that they repeat after 1/125 of a second. This time is the **period** of the sound: 8 ms, which is 64 samples at 8000 samples per second. Shift the frame by 64 samples, and it lies on top of itself again.

To measure how well a signal matches a shifted copy of itself, multiply the two sample by sample and add up the products. Where both are positive or both negative, the product is positive, so a good match gives a large sum. Where they do not match, positive and negative products cancel. The shift is called the **lag**, and the sum is the **autocorrelation** at that lag.

For a signal `x`, the copy shifted by `lag` is `x[lag:]`. It is `lag` samples shorter than `x`, so it is multiplied by the beginning of `x` of the same length: `x[:len(x) - lag]`. (The shorter `x[:-lag]` goes wrong for a lag of 0, where it is empty.)

Write `autocorr(x, lag)`.

```python starter
def autocorr(x, lag):
    return ...

for lag in [0, 20, 32, 64]:
    print("lag", lag, "->", np.round(autocorr(frame, lag), 1))
```

```python solution
def autocorr(x, lag):
    return np.sum(x[:len(x) - lag] * x[lag:])

for lag in [0, 20, 32, 64]:
    print("lag", lag, "->", np.round(autocorr(frame, lag), 1))
```

```python check
_need("autocorr")
assert callable(autocorr), "`autocorr` should be a function: `def autocorr(x, lag):`."
_x = np.array([1.0, 2.0, 3.0, 4.0])
_a = autocorr(_x, 1)
assert _a is not None and _a is not Ellipsis, "`autocorr` returns nothing yet: `return np.sum(x[:len(x) - lag] * x[lag:])`."
assert isinstance(_a, (int, float, np.integer, np.floating)), "`autocorr` should return one number. Add the products up: `np.sum(x[:len(x) - lag] * x[lag:])`."
assert abs(_a - 20 / 3) > 1e-9, "Add the products up, do not average them: `np.sum(...)`, not `np.mean(...)`."
assert abs(_a - 20) < 1e-9, "For the signal 1, 2, 3, 4 and a lag of 1 the result should be 1 * 2 + 2 * 3 + 3 * 4 = 20: `np.sum(x[:len(x) - lag] * x[lag:])`."
assert abs(autocorr(_x, 0) - 30) < 1e-9, "At lag 0 the signal is multiplied by itself: for 1, 2, 3, 4 that is 1 + 4 + 9 + 16 = 30. `x[:-lag]` is empty when the lag is 0, so write `x[:len(x) - lag]`."
assert abs(autocorr(_x, 2) - 11) < 1e-9, "For the signal 1, 2, 3, 4 and a lag of 2 the result should be 1 * 3 + 2 * 4 = 11: `np.sum(x[:len(x) - lag] * x[lag:])`."
assert abs(autocorr(frame, 64) - float(np.sum(frame[:-64] * frame[64:]))) < 1e-6, "`autocorr(frame, 64)` should multiply `frame[:len(frame) - 64]` by `frame[64:]` and add up the products."
```

- hint: Two slices of the same length, multiplied and added up. The shifted copy is `x[lag:]`.
- hint: `return np.sum(x[:len(x) - lag] * x[lag:])`

> success: At lag 0 the frame is compared with itself: 387.9, the largest value there can be. At lag 64, one period, the sum is 327.2, most of that. At lags 20 and 32 the copy does not fit, and the sums are far smaller: 9.2 and 117.8.

## step: all-lags

One lag was easy, because you knew the period. To find a period you do not know, compute the autocorrelation for every lag and look where it is large.

Not every lag makes sense. A speaking voice rarely goes lower than about 50 Hz, and a tone of 50 Hz has a period of `sr / 50` = 160 samples. That is the longest lag worth trying, `max_lag`.

Compute `r`: an array with the autocorrelation of `frame` for every lag from 0 to `max_lag`, both included, so that `r[lag]` belongs to `lag`. The starter then draws it: one bar for every eighth lag.

```python starter
max_lag = sr // 50
r = ...

for lag in range(0, len(r), 8):
    print(f"{lag:4d} {'#' * int(max(r[lag], 0) / r[0] * 40)}")
```

```python solution
max_lag = sr // 50
r = np.array([autocorr(frame, lag) for lag in range(max_lag + 1)])

for lag in range(0, len(r), 8):
    print(f"{lag:4d} {'#' * int(max(r[lag], 0) / r[0] * 40)}")
```

```python check
_need("r")
_r = np.correlate(frame, frame, "full")[len(frame) - 1:][:161]
assert isinstance(r, (np.ndarray, list)), "`r` should be an array with one value for each lag: `np.array([autocorr(frame, lag) for lag in range(max_lag + 1)])`."
assert np.ndim(r) == 1 and len(r) != 160, "`r` has 160 entries, but there are 161 lags from 0 to 160, both included: `range(max_lag + 1)`."
assert np.ndim(r) == 1 and len(r) == 161, "`r` should have 161 entries, one for each lag from 0 to 160: `np.array([autocorr(frame, lag) for lag in range(max_lag + 1)])`."
assert np.allclose(np.asarray(r, dtype=float), _r), "`r[lag]` should be `autocorr(frame, lag)` for every lag from 0 to `max_lag`: `np.array([autocorr(frame, lag) for lag in range(max_lag + 1)])`."
```

- hint: A list comprehension over `range(max_lag + 1)` that calls `autocorr(frame, lag)`, wrapped in `np.array(...)`.
- hint: `r = np.array([autocorr(frame, lag) for lag in range(max_lag + 1)])`

> success: The longest bar is at lag 0, as it must be. The next longest are at 64 and at 128: one period and two periods. Every other bar is less than half as long as the one at 64, and where the sum is negative there is none.

## step: best-lag

The period is the lag with the largest autocorrelation. But two things can go wrong. Lag 0 always wins, because every signal matches itself best. And the lags right next to it, 1, 2 and 3, are large too, because neighbouring samples are alike. So search only among the lags a voice can have.

The lowest pitch, 50 Hz, gave the longest lag. The highest pitch you look for, 400 Hz, gives the shortest: `sr // 400` = 20 samples. The slice `r[min_lag:max_lag + 1]` holds the lags from 20 to 160.

`np.argmax` of that slice gives a position inside the slice, and position 0 of the slice is lag 20. So add `min_lag` to get the lag. Store it in `best_lag`.

A period of `best_lag` samples lasts `best_lag / sr` seconds, so there are `sr / best_lag` periods in one second. That is the fundamental frequency. Store it in `f0`.

```python starter
min_lag = sr // 400
best_lag = ...
f0 = ...
print("period:", best_lag, "samples")
print("f0:", f0, "Hz")
```

```python solution
min_lag = sr // 400
best_lag = min_lag + np.argmax(r[min_lag:max_lag + 1])
f0 = sr / best_lag
print("period:", best_lag, "samples")
print("f0:", f0, "Hz")
```

```python check
_need("best_lag", "f0")
_r = np.correlate(frame, frame, "full")[len(frame) - 1:][:161]
_lag = 20 + int(np.argmax(_r[20:161]))
assert isinstance(best_lag, (int, np.integer)) and not isinstance(best_lag, bool), "`best_lag` should be a whole number of samples: `min_lag + np.argmax(r[min_lag:max_lag + 1])`."
assert int(best_lag) != 0, "Lag 0 always has the largest value. Search only from `min_lag` on: `min_lag + np.argmax(r[min_lag:max_lag + 1])`."
assert int(best_lag) != _lag - 20, "That is the position inside the slice. The slice starts at lag 20, so add `min_lag`: `min_lag + np.argmax(r[min_lag:max_lag + 1])`."
assert int(best_lag) == _lag, f"`best_lag` should be {_lag}, the lag between `min_lag` and `max_lag` with the largest value of `r`: `min_lag + np.argmax(r[min_lag:max_lag + 1])`."
assert isinstance(f0, (int, float, np.integer, np.floating)), "`f0` should be one number, a frequency in Hz: `sr / best_lag`."
assert abs(float(f0) - _lag / 8000) > 1e-9, "That is the length of one period in seconds. The frequency is the number of periods in one second: `f0 = sr / best_lag`."
assert abs(float(f0) - 8000 / _lag) < 1e-6, "`f0` should be the sample rate divided by the period in samples: `f0 = sr / best_lag`."
```

- hint: `np.argmax(r[min_lag:max_lag + 1])` counts from the start of the slice. Add `min_lag` to it.
- hint: `best_lag = min_lag + np.argmax(r[min_lag:max_lag + 1])` and `f0 = sr / best_lag`

> success: A period of 64 samples, so f0 is 125 Hz: the number the setup used, found without the fundamental being strong at all. 125 Hz lies in the range of adult male voices.

## step: function

Put the three moves into one function. `pitch(x)` takes a frame and returns its fundamental frequency in Hz: the autocorrelation for every lag up to `max_lag`, the best lag from `min_lag` on, and the sample rate divided by it.

The starter tries it on the frame and on a pure tone of 200 Hz.

```python starter
def pitch(x):
    r = ...
    best_lag = ...
    return ...

tone = np.sin(2 * np.pi * 200 * np.arange(frame_len) / sr)
print(pitch(frame))
print(pitch(tone))
```

```python solution
def pitch(x):
    r = np.array([autocorr(x, lag) for lag in range(max_lag + 1)])
    best_lag = min_lag + np.argmax(r[min_lag:max_lag + 1])
    return sr / best_lag

tone = np.sin(2 * np.pi * 200 * np.arange(frame_len) / sr)
print(pitch(frame))
print(pitch(tone))
```

```python check
_need("pitch")
assert callable(pitch), "`pitch` should be a function: `def pitch(x):`."

def _pitch(x):
    r = np.correlate(x, x, "full")[len(x) - 1:]
    return 8000 / (20 + int(np.argmax(r[20:161])))

_t = np.arange(400) / 8000
_tone = np.sin(2 * np.pi * 200 * _t)
_p = pitch(_tone)
assert _p is not None and _p is not Ellipsis, "`pitch` returns nothing yet. Its last line: `return sr / best_lag`."
assert isinstance(_p, (int, float, np.integer, np.floating)), "`pitch` should return one number, a frequency in Hz: `return sr / best_lag`."
assert abs(_p - 125) > 1e-6, "`pitch` should use its argument `x`, not `frame`: a pure tone of 200 Hz should give 200, not 125. Write `autocorr(x, lag)`."
assert abs(_p - 200) < 1e-6, f"`pitch` of a pure tone of 200 Hz should be 200.0, not {_p}. Compute `r` for the lags 0 to `max_lag`, take `min_lag + np.argmax(r[min_lag:max_lag + 1])`, and return `sr / best_lag`."
assert abs(pitch(frame) - _pitch(frame)) < 1e-6, "`pitch(frame)` should be 125.0, as in the last step."
_low = np.sin(2 * np.pi * 100 * _t) + 0.5 * np.sin(2 * np.pi * 300 * _t)
assert abs(pitch(_low) - _pitch(_low)) < 1e-6, "`pitch` should work for any frame: a tone of 100 Hz with its third harmonic should give 100.0. Use `x` everywhere inside the function."
_high = np.sin(2 * np.pi * 250 * _t)
assert abs(pitch(_high) - _pitch(_high)) < 1e-6, "`pitch` should work for any frame: a pure tone of 250 Hz should give 250.0. Search the lags from `min_lag` to `max_lag`."
```

- hint: The first line is the line for `r` from two steps ago, with `x` in place of `frame`. The second is the line for `best_lag` from the last step.
- hint: `r = np.array([autocorr(x, lag) for lag in range(max_lag + 1)])`, then `best_lag = min_lag + np.argmax(r[min_lag:max_lag + 1])`, then `return sr / best_lag`

> success: 125.0 for the frame and 200.0 for the tone. The function measures any frame you give it.

## step: contour

The pitch of a voice moves all the time, and the movement carries meaning. So the pitch is measured frame by frame. The result, one value of f0 per frame, is called the **pitch contour**.

Cut `sentence` into frames of `frame_len` samples, a new one every `hop` samples. The frames begin at `range(0, len(sentence) - frame_len + 1, hop)`, and the frame that begins at `i` is `sentence[i:i + frame_len]`. Compute `contour`: the pitch of every frame.

```python starter
hop = 400    # a new frame every 50 ms
contour = ...
print(np.round(contour, 1))
```

```python solution
hop = 400    # a new frame every 50 ms
contour = [pitch(sentence[i:i + frame_len]) for i in range(0, len(sentence) - frame_len + 1, hop)]
print(np.round(contour, 1))
```

```python check
_need("contour")

def _pitch(x):
    r = np.correlate(x, x, "full")[len(x) - 1:]
    return 8000 / (20 + int(np.argmax(r[20:161])))

_contour = [_pitch(sentence[_i:_i + 400]) for _i in range(0, len(sentence) - 400 + 1, 400)]
assert isinstance(contour, (list, np.ndarray)), "`contour` should be a list with one pitch for each frame: `[pitch(sentence[i:i + frame_len]) for i in range(0, len(sentence) - frame_len + 1, hop)]`."
assert np.ndim(contour) == 1 and len(contour) > 1, "`contour` should hold one value for each frame, not one for the whole sentence. Call `pitch` on `sentence[i:i + frame_len]` for every start `i`."
assert len(contour) == len(_contour), f"`contour` should have {len(_contour)} values, one for each frame of 400 samples. The frames begin at `range(0, len(sentence) - frame_len + 1, hop)`."
assert np.allclose(np.asarray(contour, dtype=float), _contour), "Each value should be the pitch of one frame: `[pitch(sentence[i:i + frame_len]) for i in range(0, len(sentence) - frame_len + 1, hop)]`."
```

- hint: A list comprehension: for every start `i`, call `pitch` on the slice `sentence[i:i + frame_len]`.
- hint: `contour = [pitch(sentence[i:i + frame_len]) for i in range(0, len(sentence) - frame_len + 1, hop)]`

> success: Sixteen frames at 125 Hz, then 129, 140.4, 148.1 and on up to 195.1 Hz in the last frame: the voice rises at the end, as it does in many questions. The values move in jumps because a lag is a whole number of samples: 8000 / 62 is 129.0 and 8000 / 61 is 131.1, and nothing in between can come out.

## recap

You measured the **fundamental frequency** of a voice by **autocorrelation**: compare the frame with a copy of itself shifted by every lag, take the lag that fits best among those a voice can have, and divide the sample rate by it.

```python
def autocorr(x, lag):
    return np.sum(x[:len(x) - lag] * x[lag:])

def pitch(x):
    r = np.array([autocorr(x, lag) for lag in range(max_lag + 1)])
    best_lag = min_lag + np.argmax(r[min_lag:max_lag + 1])
    return sr / best_lag
```

NumPy computes all the lags in one call: `np.correlate(x, x, "full")[len(x) - 1:]` is the same array as `r`, for every lag up to the length of the frame.

The method works where the strongest peak of the spectrum fails, because it uses what all the harmonics share: their common period.

A pitch tracker for real speech needs two more things. It has to say when there is no pitch at all, as in an "s" or in silence: then no lag fits well, and the best value of `r` is small next to `r[0]`. And it has to avoid the typical mistake of this method, an answer that is half or double the true pitch because two periods fit as well as one. Methods in use, such as YIN, start from the same kind of comparison and add corrections for these mistakes.

Where pitch is used:

- **Intonation**: the rise at the end of a question, the stress on a word. A voice assistant that sounds natural has to produce it, and a system that listens can use it.
- **Tone languages**: in Mandarin, the same syllable means different words depending on how the pitch moves.
- **Singing**: a melody is a pitch contour. Programs that correct a singer's pitch measure it first.
- **A first cue about the speaker**: the average pitch separates many voices, though the ranges overlap.

Next: recognize a spoken word by comparing it with stored examples, even when it is spoken faster or slower.
