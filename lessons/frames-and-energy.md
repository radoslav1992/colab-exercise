---
title: Frames and energy
summary: Cut a recording into short overlapping frames, measure how loud each frame is in decibels, and find where the sound is.
minutes: 11
level: Beginner
concepts: frames, hop, root mean square, decibels, energy
---

One second of sound is 8000 numbers, and no single one of them says much. What matters is how the sound changes: silence, then a word, then silence again. To see that, speech systems cut a recording into short pieces called **frames** and describe each frame with a few numbers. Everything else in this track works on frames, and so does nearly every speech model.

In this lesson you cut a recording into frames and compute the simplest description of a frame: how loud it is.

The recording `x` is made up, so that you know what is in it. It lasts 0.6 seconds at 8000 samples per second: quiet background noise all the way through, a loud tone from 0.1 to 0.25 seconds, and a much quieter tone from 0.4 to 0.5 seconds. Your code should find the two tones.

`strip(values, label)` prints one character for each value in a row: a blank for the smallest value, `#` for the largest, and ` .:-=+*#` in between.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

sr = 8000  # samples per second
rng = np.random.default_rng(0)
_t = np.arange(4800) / sr
x = 0.01 * rng.standard_normal(4800)                            # quiet noise, 0.6 seconds
x[800:2000] += 0.5 * np.sin(2 * np.pi * 320 * _t[800:2000])     # a loud tone, 0.1 s to 0.25 s
x[3200:4000] += 0.1 * np.sin(2 * np.pi * 480 * _t[3200:4000])   # a quiet tone, 0.4 s to 0.5 s


def strip(values, label=""):
    """Print one character for each value: a blank for the smallest, # for the largest."""
    v = np.asarray(values, dtype=float)
    low, high = v.min(), v.max()
    levels = ((v - low) / max(high - low, 1e-12) * 7.999).astype(int)
    print(f"{label:>6} |" + "".join(" .:-=+*#"[k] for k in levels) + "|")
```

## step: frame-sizes

Two numbers describe how a recording is cut. The **frame length** is how long one frame is. The **hop** is how far the start of one frame is from the start of the next.

Most speech systems use a frame of 25 milliseconds and a hop of 10 milliseconds. A frame of 25 ms is short enough that a speech sound hardly changes inside it, and long enough to hold two or three swings of a low voice. The hop is smaller than the frame, so neighbouring frames overlap, and a sound that falls on the edge of one frame is in the middle of another.

Arrays are cut by samples, not by milliseconds. One second has `sr` samples and 1000 milliseconds, so `ms` milliseconds are `sr * ms / 1000` samples. The result has to be a whole number, because it will be used as an index: `a // b` divides and drops what comes after the decimal point, so `7 // 2` is 3.

Compute `frame_len` and `hop` in samples.

```python starter
frame_ms = 25
hop_ms = 10
frame_len = ...
hop = ...
print("frame:", frame_len, "samples")
print("hop:  ", hop, "samples")
```

```python solution
frame_ms = 25
hop_ms = 10
frame_len = sr * frame_ms // 1000
hop = sr * hop_ms // 1000
print("frame:", frame_len, "samples")
print("hop:  ", hop, "samples")
```

```python check
_need("frame_len", "hop")
assert isinstance(frame_len, (int, float, np.integer, np.floating)) and isinstance(hop, (int, float, np.integer, np.floating)), "`frame_len` and `hop` should be numbers: `sr * frame_ms // 1000` and `sr * hop_ms // 1000`."
assert frame_len != 8000 * 25, "25 milliseconds are 25 / 1000 of a second. Divide by 1000: `frame_len = sr * frame_ms // 1000`."
assert frame_len == 200, "At 8000 samples per second, 25 ms are 200 samples: `frame_len = sr * frame_ms // 1000`."
assert hop == 80, "At 8000 samples per second, 10 ms are 80 samples: `hop = sr * hop_ms // 1000`."
assert isinstance(frame_len, (int, np.integer)) and isinstance(hop, (int, np.integer)), "`frame_len` and `hop` should be whole numbers, because they are used as indexes. Divide with `//`: `sr * frame_ms // 1000`."
```

- hint: Milliseconds to samples: times `sr`, divided by 1000. Use `//` for the division.
- hint: `frame_len = sr * frame_ms // 1000` and `hop = sr * hop_ms // 1000`

> success: 200 samples per frame, and a new frame every 80 samples. That gives 100 frames for every second of sound, and each frame shares 120 of its samples with the next one.

## step: count

How many frames fit into the recording? The first frame starts at sample 0, the next at `hop`, the next at `2 * hop`. A frame only counts when all of it lies inside the recording, so the last possible start is `len(x) - frame_len`.

A small case: 10 samples, frames of 4, a hop of 2. The starts are 0, 2, 4 and 6, and the frame that starts at 6 ends exactly at the end. That is 4 frames, and the rule is

```python
n_frames = 1 + (len(x) - frame_len) // hop
```

`(10 - 4) // 2` is 3: the number of hops that fit before the last possible start. The 1 is the frame at sample 0.

Compute `n_frames` for the recording, and `starts`: the sample at which each frame begins, as an array.

```python starter
n_frames = ...
starts = ...
print(n_frames, "frames")
print("first starts:", starts[:4])
print("the last frame runs from sample", starts[-1], "to", starts[-1] + frame_len, "of", len(x))
```

```python solution
n_frames = 1 + (len(x) - frame_len) // hop
starts = np.arange(n_frames) * hop
print(n_frames, "frames")
print("first starts:", starts[:4])
print("the last frame runs from sample", starts[-1], "to", starts[-1] + frame_len, "of", len(x))
```

```python check
_need("n_frames", "starts")
assert isinstance(n_frames, (int, np.integer)) and not isinstance(n_frames, bool), "`n_frames` should be a whole number. Divide with `//`: `1 + (len(x) - frame_len) // hop`."
assert n_frames != 60, "60 frames would run past the end: the frame that starts at sample 4720 needs samples up to 4920. Take the frame length off first: `1 + (len(x) - frame_len) // hop`."
assert n_frames != 57, "One frame is missing: the one that starts at sample 0. Add 1: `1 + (len(x) - frame_len) // hop`."
assert n_frames != 24, "The frames overlap: a new one starts every `hop` samples, not every `frame_len` samples. Use `1 + (len(x) - frame_len) // hop`."
assert n_frames == 58, f"`n_frames` should be 58, not {n_frames}: `1 + (len(x) - frame_len) // hop`."
assert isinstance(starts, np.ndarray) and starts.shape == (58,), "`starts` should be an array with one start for each of the 58 frames: `np.arange(n_frames) * hop`."
assert np.allclose(starts, np.arange(58) * 80), "`starts` should be 0, 80, 160 and so on: `np.arange(n_frames) * hop`."
```

- hint: `n_frames` is the rule from the text, with `len(x)` for the number of samples.
- hint: `n_frames = 1 + (len(x) - frame_len) // hop` and `starts = np.arange(n_frames) * hop`

> success: 58 frames. The last one runs from sample 4560 to 4760, so the final 40 samples of the recording are in no frame: too few are left for another one. Losing a few milliseconds at the end is normal.

## step: frames

Now cut. Frame `i` is the slice of `x` that starts at `i * hop` and is `frame_len` samples long.

All frames have the same length, so they fit into one matrix with a row for each frame. `np.stack(rows)` takes a list of arrays of equal length and puts them on top of each other as the rows of a matrix.

Write `frame_signal(x, frame_len, hop)`. It returns that matrix: frames by samples.

```python starter
def frame_signal(x, frame_len, hop):
    n_frames = ...
    rows = [... for i in range(n_frames)]
    return np.stack(rows)

frames = frame_signal(x, frame_len, hop)
print(frames.shape)
```

```python solution
def frame_signal(x, frame_len, hop):
    n_frames = 1 + (len(x) - frame_len) // hop
    rows = [x[i * hop : i * hop + frame_len] for i in range(n_frames)]
    return np.stack(rows)

frames = frame_signal(x, frame_len, hop)
print(frames.shape)
```

```python check
_need("frame_signal", "frames")
assert callable(frame_signal), "`frame_signal` should be a function: `def frame_signal(x, frame_len, hop):`."
_x2 = np.arange(1000.0)
try:
    _out = frame_signal(_x2, 100, 50)
except Exception as _err:
    _out = _err
assert not isinstance(_out, Exception), f"`frame_signal` fails for 1000 samples, frames of 100 and a hop of 50 ({_out}). Compute the number of frames from the arguments: `n_frames = 1 + (len(x) - frame_len) // hop`."
assert isinstance(_out, np.ndarray) and _out.ndim == 2, "`frame_signal` should return a matrix with one row for each frame: `np.stack(rows)`."
assert _out.shape[1] == 100, f"For a frame length of 100 every row should have 100 samples, not {_out.shape[1]}. Frame `i` is `x[i * hop : i * hop + frame_len]`."
assert _out.shape[0] == 19, f"1000 samples, frames of 100 and a hop of 50 give 19 frames, not {_out.shape[0]}: `n_frames = 1 + (len(x) - frame_len) // hop`."
assert np.allclose(_out[0], _x2[:100]), "The first frame should be the first `frame_len` samples of `x`: frame `i` is `x[i * hop : i * hop + frame_len]`."
assert np.allclose(_out[1], _x2[50:150]), "The second frame should start `hop` samples after the first: frame `i` is `x[i * hop : i * hop + frame_len]`."
assert np.allclose(_out, np.stack([_x2[i * 50 : i * 50 + 100] for i in range(19)])), "Frame `i` should be `x[i * hop : i * hop + frame_len]`, for every `i` in `range(n_frames)`."
_ref = np.stack([x[i * 80 : i * 80 + 200] for i in range(58)])
assert isinstance(frames, np.ndarray) and frames.shape == (58, 200), "`frames` should have the shape (58, 200): `frames = frame_signal(x, frame_len, hop)`, as in the starter."
assert np.allclose(frames, _ref), "`frames` should be the frames of the recording: `frames = frame_signal(x, frame_len, hop)`."
```

- hint: The number of frames is the rule of the last step. Each row is a slice of `x` that starts at `i * hop`.
- hint: `n_frames = 1 + (len(x) - frame_len) // hop` and `rows = [x[i * hop : i * hop + frame_len] for i in range(n_frames)]`

> success: A matrix of shape (58, 200): 58 frames of 200 samples. It holds 11600 numbers, more than twice the 4800 of the recording, because of the overlap. From here on you work on whole rows, with `axis=1`.

## step: energy

How loud is a frame? Its mean does not say: a sound wave swings around 0, so the positive and the negative samples cancel, and the mean is close to 0 for a loud frame and for a quiet one.

The starter prints the mean of four frames from the middle of the loud tone, so you can see that.

The measure that works is the **root mean square**, or RMS. Read the name from right to left:

1. **Square** every sample. That makes them all positive, and large samples count more.
2. Take the **mean** of the squares of each frame.
3. Take the square **root**, which brings the result back to the scale of the samples.

`frames ** 2` squares every entry, `.mean(axis=1)` gives one mean for each row, and `np.sqrt` is the square root. Compute `rms`, one number for each frame.

```python starter
print("mean of frames 10 to 13:", frames.mean(axis=1)[10:14].round(3))
rms = ...
print("rms of frames 10 to 13: ", rms[10:14].round(3))
print("rms of frames 0 to 3:   ", rms[:4].round(3))
strip(rms, "rms")
```

```python solution
print("mean of frames 10 to 13:", frames.mean(axis=1)[10:14].round(3))
rms = np.sqrt((frames ** 2).mean(axis=1))
print("rms of frames 10 to 13: ", rms[10:14].round(3))
print("rms of frames 0 to 3:   ", rms[:4].round(3))
strip(rms, "rms")
```

```python check
_need("rms")
_ref = np.stack([x[i * 80 : i * 80 + 200] for i in range(58)])
_rms = np.sqrt((_ref ** 2).mean(axis=1))
assert isinstance(rms, np.ndarray), "`rms` should be a NumPy array with one number for each frame: `np.sqrt((frames ** 2).mean(axis=1))`."
assert rms.shape != (200,), "That is one number for each column. Take the mean along each row, with `axis=1`: `np.sqrt((frames ** 2).mean(axis=1))`."
assert rms.shape == (58,), "`rms` should have one number for each of the 58 frames. Take the mean with `axis=1`: `np.sqrt((frames ** 2).mean(axis=1))`."
assert not np.allclose(rms, (_ref ** 2).mean(axis=1)), "The square root is missing: `np.sqrt((frames ** 2).mean(axis=1))`."
assert not np.allclose(rms, np.sqrt(_ref.mean(axis=1) ** 2)) and not np.allclose(rms, _ref.mean(axis=1) ** 2), "Square the samples before you take the mean, not after: `(frames ** 2).mean(axis=1)`."
assert not np.allclose(rms, np.abs(_ref).mean(axis=1)), "That is the mean of the absolute values. For the RMS, square the samples, take the mean, then the root: `np.sqrt((frames ** 2).mean(axis=1))`."
assert np.allclose(rms, _rms), "`rms` should be the root of the mean of the squares of each frame: `np.sqrt((frames ** 2).mean(axis=1))`."
```

- hint: Work from the inside out: `frames ** 2`, then `.mean(axis=1)`, then `np.sqrt(...)` around it.
- hint: `rms = np.sqrt((frames ** 2).mean(axis=1))`

> success: The loud tone stands out: its frames have an RMS of about 0.354, and the noise has 0.01. (A sine of amplitude 0.5 has an RMS of 0.5 divided by the square root of 2.) But look at the row: the quiet tone is only a line of dots. It is seven times louder than the noise, and the picture hardly shows it.

## step: decibels

The picture is poor because loudness covers a huge range. The loud tone is 35 times stronger than the noise, so on a straight scale everything quiet is squeezed together at the bottom. Hearing does not work on a straight scale: what you notice is by which *factor* a sound gets stronger, not by how much.

The **decibel** (dB) scale counts in factors. The level of an amplitude `a`, compared with an amplitude of 1, is

$$\text{dB} = 20 \cdot \log_{10}(a)$$

`np.log10` is the logarithm to base 10: `np.log10(100)` is 2 and `np.log10(0.01)` is -2. So an amplitude of 1 is 0 dB, and everything quieter is negative. Ten times the amplitude is always 20 dB more, and twice the amplitude is about 6 dB more.

Compute `db`, the level of each frame in decibels.

```python starter
db = ...
print("noise:     ", db[:4].round(1))
print("loud tone: ", db[10:14].round(1))
print("quiet tone:", db[42:46].round(1))
strip(rms, "rms")
strip(db, "dB")
```

```python solution
db = 20 * np.log10(rms)
print("noise:     ", db[:4].round(1))
print("loud tone: ", db[10:14].round(1))
print("quiet tone:", db[42:46].round(1))
strip(rms, "rms")
strip(db, "dB")
```

```python check
_need("db")
_ref = np.stack([x[i * 80 : i * 80 + 200] for i in range(58)])
_rms = np.sqrt((_ref ** 2).mean(axis=1))
assert isinstance(db, np.ndarray) and db.shape == (58,), "`db` should have one level for each of the 58 frames: `20 * np.log10(rms)`."
assert not np.allclose(db, 20 * np.log(_rms)), "`np.log` is the natural logarithm. Decibels use base 10: `20 * np.log10(rms)`."
assert not np.allclose(db, np.log10(_rms)), "Multiply the logarithm by 20: `20 * np.log10(rms)`."
assert not np.allclose(db, 10 * np.log10(_rms)), "For an amplitude such as the RMS the factor is 20, not 10: `20 * np.log10(rms)`."
assert np.allclose(db, 20 * np.log10(_rms)), "`db` should be `20 * np.log10(rms)`."
```

- hint: The formula in NumPy: 20 times `np.log10` of the RMS values.
- hint: `db = 20 * np.log10(rms)`

> success: Three clear levels: the noise at about -40 dB, the quiet tone at about -23 dB and the loud tone at about -9 dB. In the decibel row the quiet tone is plain to see. That is why speech systems take the logarithm of almost everything they measure.

## step: loud

Now find the sound. The noise sits at about -40 dB, so call a frame loud when its level is above -35 dB.

Two arrays answer the question "when?":

- `times`: the time in seconds at which each frame starts. Frame `i` starts at sample `i * hop`, and a sample number divided by `sr` is a time.
- `loud`: a mask, `True` for the frames above -35 dB. A comparison such as `db > -35` gives one.

`times[loud]` then holds the start times of the loud frames.

```python starter
times = ...
loud = ...
print("".join("#" if flag else "." for flag in loud))
print("loud frames start at:", times[loud])
```

```python solution
times = np.arange(n_frames) * hop / sr
loud = db > -35
print("".join("#" if flag else "." for flag in loud))
print("loud frames start at:", times[loud])
```

```python check
_need("times", "loud")
_ref = np.stack([x[i * 80 : i * 80 + 200] for i in range(58)])
_db = 20 * np.log10(np.sqrt((_ref ** 2).mean(axis=1)))
assert isinstance(times, np.ndarray) and times.shape == (58,), "`times` should have one time for each of the 58 frames: `np.arange(n_frames) * hop / sr`."
assert not np.allclose(times, np.arange(58) * 80), "`times` holds sample numbers, but it should hold seconds. Divide by the sample rate: `np.arange(n_frames) * hop / sr`."
assert not np.allclose(times, np.arange(58) / 8000), "Frame `i` starts at sample `i * hop`, not at sample `i`: `np.arange(n_frames) * hop / sr`."
assert np.allclose(times, np.arange(58) * 80 / 8000), "`times` should be 0, 0.01, 0.02 and so on, one hop of 10 ms apart: `np.arange(n_frames) * hop / sr`."
assert isinstance(loud, np.ndarray) and loud.dtype == bool and loud.shape == (58,), "`loud` should be a mask with `True` or `False` for each of the 58 frames: `db > -35`."
assert not np.array_equal(loud, _db < -35), "The mask is the wrong way round: loud frames are the ones above the threshold, `db > -35`."
assert np.array_equal(loud, _db > -35), "`loud` should be `True` where the level is above -35 dB: `db > -35`."
```

- hint: The starts in samples are `np.arange(n_frames) * hop`. Divide them by `sr` to get seconds.
- hint: `times = np.arange(n_frames) * hop / sr` and `loud = db > -35`

> success: Two stretches of loud frames: from 0.08 to 0.24 seconds and from 0.38 to 0.49 seconds. The tones really are at 0.1 to 0.25 and at 0.4 to 0.5. Each stretch begins 20 ms early, because a frame that starts at 0.08 reaches to 0.105 and already holds the first 5 ms of the tone. Frames cannot say "when" more exactly than about one frame length.

## recap

A recording is cut into **frames**: 25 ms long, a new one every 10 ms (the **hop**), so they overlap. All frames together are one matrix, frames by samples.

```python
def frame_signal(x, frame_len, hop):
    n_frames = 1 + (len(x) - frame_len) // hop
    rows = [x[i * hop : i * hop + frame_len] for i in range(n_frames)]
    return np.stack(rows)

frames = frame_signal(x, frame_len, hop)
rms = np.sqrt((frames ** 2).mean(axis=1))
db = 20 * np.log10(rms)
```

- The **RMS** of a frame says how loud it is: square, mean, root.
- **Decibels** put loudness on a scale of factors: 20 dB more is ten times the amplitude.
- A threshold on the level finds where the sound is, to within about one frame.

The same two numbers are used far beyond this lesson. Whisper, like many speech models, cuts its audio into frames of 25 ms with a hop of 10 ms. At its sample rate of 16000 Hz that is 400 samples per frame and 160 per hop, and 100 frames for every second.

Next: loudness says that there is a sound, not which one. Look inside a single frame and measure which frequencies it is made of.
