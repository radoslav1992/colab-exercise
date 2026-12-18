---
title: The spectrogram: a picture of sound
summary: Take the spectrum of every frame and stack them: a matrix that shows which frequencies sound at which moment.
minutes: 12
level: Intermediate
concepts: spectrogram, short-time Fourier transform, window, decibels, time and frequency resolution
---

A spectrum tells you which frequencies are in one frame, and one frame is 25 milliseconds. Speech changes all the time: a word is a run of different sounds, each with its own frequencies. So one spectrum is not enough. You need one for every frame.

That is the **spectrogram**: cut the recording into frames, take the magnitude spectrum of each, and stack the results as the rows of a matrix. A row is a moment and a column is a frequency. Printed with time running to the right and frequency going up, it is the standard picture of a sound, and a compact form of it is what a speech model reads in place of the samples.

In this lesson you build it from parts you know: the frames, the Hann window and `np.fft.rfft`.

The recording `x` is a melody of three notes, each 0.2 seconds long: 600 Hz, then 1200 Hz, then 1800 Hz. Something much quieter is in it as well, and a later step makes it visible. The setup also has `frame_signal` from the lesson on frames, and `show(S)`, which prints a spectrogram as text. In its picture each column is one frame, each row is a band of frequencies around the value on the left, and a denser character out of ` .:-=+*#` means a larger number.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

sr = 8000        # samples per second
frame_len = 200  # 25 ms
hop = 80         # 10 ms
rng = np.random.default_rng(0)


def tone(f, seconds, amp=1.0):
    return amp * np.sin(2 * np.pi * f * np.arange(int(sr * seconds)) / sr)


def frame_signal(x, frame_len, hop):
    """Cut x into overlapping frames: a matrix with one row for each frame."""
    n_frames = 1 + (len(x) - frame_len) // hop
    return np.stack([x[i * hop : i * hop + frame_len] for i in range(n_frames)])


# The recording: three notes of 0.2 seconds, and something quiet for a later step.
x = np.concatenate([tone(600, 0.2, 0.5), tone(1200, 0.2, 0.5), tone(1800, 0.2, 0.5)])
x = x + tone(3000, 0.6, 0.01) + 0.002 * rng.standard_normal(len(x))

# For the last step: two tones close together, with a pause of 30 ms in the middle.
pair = tone(1000, 0.6, 0.3) + tone(1080, 0.6, 0.3)
pair[2280:2520] = 0
pair = pair + 0.002 * rng.standard_normal(len(pair))


def show(S, low=0, high=4000, step=200):
    """Print a spectrogram as text. Each column is a frame (time runs to the right). Each row is the
    band of frequencies within step / 2 of the value on its left, and shows the largest entry in it."""
    n_frames, n_bins = S.shape
    freqs = np.arange(n_bins) * (sr / 2) / (n_bins - 1)
    smallest, largest = float(S.min()), float(S.max())
    for centre in np.arange(high, low - 1, -step):
        inside = (freqs >= centre - step / 2) & (freqs < centre + step / 2)
        band = S[:, inside].max(axis=1)
        levels = ((band - smallest) / max(largest - smallest, 1e-12) * 7.999).astype(int)
        print(f"{centre:5.0f} Hz |" + "".join(" .:-=+*#"[k] for k in levels) + "|")
    print(" " * 9 + "+" + "-" * n_frames + "+")
    print(" " * 10 + f"time: {n_frames} frames, {1000 * hop // sr} ms apart")
```

## step: windowed-frames

Start with the frames. `frame_signal(x, frame_len, hop)` returns them as a matrix, frames by samples.

Before the Fourier transform, every frame is multiplied by the Hann window, which fades it in and out so that a tone does not smear over the whole spectrum. The window `np.hanning(frame_len)` is one row of 200 numbers, and the matrix has 200 numbers in every row. So broadcasting does it in one multiplication: the window is used for every row.

Compute `frames` and `windowed`.

```python starter
frames = ...
windowed = ...
print(frames.shape, windowed.shape)
print("frame 5, samples 2, 50, 98:", frames[5, [2, 50, 98]].round(2))
print("after the window:          ", windowed[5, [2, 50, 98]].round(2))
```

```python solution
frames = frame_signal(x, frame_len, hop)
windowed = frames * np.hanning(frame_len)
print(frames.shape, windowed.shape)
print("frame 5, samples 2, 50, 98:", frames[5, [2, 50, 98]].round(2))
print("after the window:          ", windowed[5, [2, 50, 98]].round(2))
```

```python check
_need("frames", "windowed")
_frames = np.stack([x[i * 80 : i * 80 + 200] for i in range(58)])
assert isinstance(frames, np.ndarray) and frames.shape == (58, 200), "`frames` should have the shape (58, 200), frames by samples: `frame_signal(x, frame_len, hop)`."
assert np.allclose(frames, _frames), "`frames` should be the frames of the recording `x`: `frame_signal(x, frame_len, hop)`."
assert isinstance(windowed, np.ndarray) and windowed.shape == (58, 200), "`windowed` should have the shape of `frames`, (58, 200): `frames * np.hanning(frame_len)`."
assert not np.allclose(windowed, _frames), "`windowed` is the same as `frames`. Multiply by the window: `frames * np.hanning(frame_len)`."
assert np.allclose(windowed, _frames * np.hanning(200)), "Every row of `windowed` should be a frame times the Hann window: `frames * np.hanning(frame_len)`."
```

- hint: `frames` is one call of `frame_signal`. The window is `np.hanning(frame_len)`, and it multiplies the whole matrix.
- hint: `frames = frame_signal(x, frame_len, hop)` and `windowed = frames * np.hanning(frame_len)`

> success: Two matrices of shape (58, 200). Look at the three samples of frame 5: near the edge of the frame the window leaves almost nothing, a quarter of the way in it leaves half, and the middle is untouched.

## step: stft

Now the transform. Given a matrix, `np.fft.rfft(M, axis=1)` transforms every row on its own: 200 samples in a row become 101 complex numbers, one for each frequency bin. `np.abs` then gives their magnitudes.

Frames, window, transform, magnitude: this chain is called the **short-time Fourier transform**, or STFT, and the matrix of magnitudes is the spectrogram. Write it as a function `stft(x, frame_len, hop)`.

```python starter
def stft(x, frame_len, hop):
    frames = frame_signal(x, frame_len, hop)
    windowed = ...
    return ...

S = stft(x, frame_len, hop)
print(S.shape)
show(S)
```

```python solution
def stft(x, frame_len, hop):
    frames = frame_signal(x, frame_len, hop)
    windowed = frames * np.hanning(frame_len)
    return np.abs(np.fft.rfft(windowed, axis=1))

S = stft(x, frame_len, hop)
print(S.shape)
show(S)
```

```python check
_need("stft", "S")
assert callable(stft), "`stft` should be a function: `def stft(x, frame_len, hop):`."
_x2 = np.random.default_rng(5).standard_normal(1000)
_f2 = np.stack([_x2[i * 50 : i * 50 + 100] for i in range(19)])
try:
    _out = stft(_x2, 100, 50)
except Exception as _err:
    _out = _err
assert not isinstance(_out, Exception), f"`stft` fails for a frame length of 100 ({_out}). Inside the function, use its arguments: `np.hanning(frame_len)`."
assert _out is not None and _out is not Ellipsis, "`stft` returns nothing yet: `return np.abs(np.fft.rfft(windowed, axis=1))`."
assert isinstance(_out, np.ndarray) and _out.ndim == 2, "`stft` should return a matrix, frames by bins: `np.abs(np.fft.rfft(windowed, axis=1))`."
assert _out.shape == (19, 51), f"For 1000 samples, frames of 100 and a hop of 50, `stft` should return the shape (19, 51), not {_out.shape}. Transform each row: `np.fft.rfft(windowed, axis=1)`."
assert not np.iscomplexobj(_out), "`stft` returns complex numbers. Take the magnitude: `np.abs(np.fft.rfft(windowed, axis=1))`."
assert not np.allclose(_out, np.abs(np.fft.rfft(_f2, axis=1))), "The window is missing: `windowed = frames * np.hanning(frame_len)`, and transform `windowed`, not `frames`."
assert np.allclose(_out, np.abs(np.fft.rfft(_f2 * np.hanning(100), axis=1))), "`stft` should return `np.abs(np.fft.rfft(windowed, axis=1))`, with `windowed = frames * np.hanning(frame_len)`."
_S = np.abs(np.fft.rfft(np.stack([x[i * 80 : i * 80 + 200] for i in range(58)]) * np.hanning(200), axis=1))
assert isinstance(S, np.ndarray) and S.shape == (58, 101) and np.allclose(S, _S), "`S` should be the spectrogram of the recording: `S = stft(x, frame_len, hop)`, as in the starter."
```

- hint: `windowed` is the line of the last step. The return line has two calls, one inside the other: `np.fft.rfft(..., axis=1)` and `np.abs`.
- hint: `windowed = frames * np.hanning(frame_len)` and `return np.abs(np.fft.rfft(windowed, axis=1))`

> success: Shape (58, 101): 58 frames, and for each one 101 frequencies from 0 to 4000 Hz. In the picture the melody is a staircase: a bar at 600 Hz, then one at 1200 Hz, then one at 1800 Hz, each about 20 frames long. In the 4800 samples of `x` you could not have seen that.

## step: strongest

Read the melody out of the matrix with code. Row `i` of `S` is the spectrum of frame `i`, so the strongest frequency of every frame is an `argmax` along the rows: `S.argmax(axis=1)` gives 58 positions, one bin number for each frame.

A bin number is not a frequency yet. `freqs` holds the frequency of every bin, and an array of positions in the square brackets looks them all up at once: `freqs[np.array([15, 30])]` is `[600, 1200]`.

Compute `peak_bins` and `peak_hz`.

```python starter
freqs = np.fft.rfftfreq(frame_len, 1 / sr)  # the frequency of each bin: 0, 40, 80 and so on
peak_bins = ...
peak_hz = ...
print(peak_bins)
print(peak_hz)
```

```python solution
freqs = np.fft.rfftfreq(frame_len, 1 / sr)  # the frequency of each bin: 0, 40, 80 and so on
peak_bins = S.argmax(axis=1)
peak_hz = freqs[peak_bins]
print(peak_bins)
print(peak_hz)
```

```python check
_need("peak_bins", "peak_hz")
_S = np.abs(np.fft.rfft(np.stack([x[i * 80 : i * 80 + 200] for i in range(58)]) * np.hanning(200), axis=1))
_bins = _S.argmax(axis=1)
assert isinstance(peak_bins, np.ndarray), "`peak_bins` should be a NumPy array: `S.argmax(axis=1)`."
assert peak_bins.shape != (101,), "That is one position for each frequency bin. For one position per frame, go along the rows: `S.argmax(axis=1)`."
assert peak_bins.shape == (58,), "`peak_bins` should have one bin number for each of the 58 frames. Give the axis: `S.argmax(axis=1)`."
assert np.array_equal(peak_bins, _bins), "`peak_bins` should be the position of the largest entry in each row of `S`: `S.argmax(axis=1)`."
assert isinstance(peak_hz, np.ndarray) and peak_hz.shape == (58,), "`peak_hz` should have one frequency for each of the 58 frames: `freqs[peak_bins]`."
assert not np.allclose(peak_hz, _S.max(axis=1)), "Those are the largest magnitudes. For the frequencies, look the bin numbers up in `freqs`: `freqs[peak_bins]`."
assert np.allclose(peak_hz, _bins * 40.0), "`peak_hz` should be the frequency of each frame's strongest bin: `freqs[peak_bins]`."
```

- hint: `argmax` with `axis=1` gives one position per row. Use the result as an index into `freqs`.
- hint: `peak_bins = S.argmax(axis=1)` and `peak_hz = freqs[peak_bins]`

> success: The melody as numbers: 19 frames of 600 Hz, 20 frames of 1200 Hz and 19 frames of 1800 Hz. Finding the strongest frequency in each frame is the simplest way to follow a tune.

## step: times

When does the second note begin? You know which frame: the first one that says 1200. To turn a frame number into seconds, you need the time of each frame.

Frame `i` starts at sample `i * hop`. But a frame is 25 ms long, and the fairest single time for it is its middle: half a frame after its start. Divide the sample number by `sr` to get seconds.

Compute `times`, the time of the middle of each frame.

```python starter
times = ...
print("first frames:", times[:3], " last frame:", times[-1])
for note in (600, 1200, 1800):
    print(note, "Hz is strongest from", times[peak_hz == note][0], "to", times[peak_hz == note][-1], "s")
```

```python solution
times = (np.arange(len(S)) * hop + frame_len / 2) / sr
print("first frames:", times[:3], " last frame:", times[-1])
for note in (600, 1200, 1800):
    print(note, "Hz is strongest from", times[peak_hz == note][0], "to", times[peak_hz == note][-1], "s")
```

```python check
_need("times")
assert isinstance(times, np.ndarray) and times.shape == (58,), "`times` should have one time for each of the 58 frames: `(np.arange(len(S)) * hop + frame_len / 2) / sr`."
assert not np.allclose(times, np.arange(58) * 80 + 100), "`times` is in samples. Divide by the sample rate: `(np.arange(len(S)) * hop + frame_len / 2) / sr`."
assert not np.allclose(times, np.arange(58) * 80 / 8000), "Those are the times at which the frames start. Add half a frame for the middle: `(np.arange(len(S)) * hop + frame_len / 2) / sr`."
assert not np.allclose(times, np.arange(58) * 80 / 8000 + 100), "Add the half frame in samples, before you divide by `sr`: `(np.arange(len(S)) * hop + frame_len / 2) / sr`."
assert not np.allclose(times, (np.arange(58) * 80 + 200) / 8000), "That is the end of each frame. The middle is half a frame after the start: `(np.arange(len(S)) * hop + frame_len / 2) / sr`."
assert np.allclose(times, (np.arange(58) * 80 + 100) / 8000), "`times` should be the middle of each frame in seconds: `(np.arange(len(S)) * hop + frame_len / 2) / sr`."
```

- hint: The middle of frame `i` is at sample `i * hop + frame_len / 2`. `np.arange(len(S))` gives all the `i` at once.
- hint: `times = (np.arange(len(S)) * hop + frame_len / 2) / sr`

> success: The frames are 10 ms apart, from 0.0125 to 0.5825 seconds. The notes change at 0.2 and 0.4 seconds, and the frames say 0.2025 and 0.4025: the first frame whose middle lies after the change. The frames step forward 10 ms at a time, so that is the finest "when" a spectrogram can give.

## step: decibels

The picture so far shows the three notes and nothing else. Its characters follow the magnitudes on a straight scale, and on a straight scale anything below an eighth of the largest value is a blank.

Loudness is better counted in factors, as hearing does it. The **decibel** scale does that with a logarithm. For a magnitude `s`, compared with the largest magnitude of the spectrogram:

$$\text{dB} = 20 \cdot \log_{10}\left(\frac{s}{s_{max}}\right)$$

The largest value gets 0 dB. A tenth of it is -20 dB, a hundredth -40 dB, a thousandth -60 dB. Values near 0 would go towards minus infinity, so the scale is cut off at a floor: `np.maximum(a, floor)` replaces every entry of `a` that is below `floor` by `floor`.

Write `to_db(S, floor)`: the spectrogram in decibels relative to its largest entry, and never below `floor`.

```python starter
def to_db(S, floor=-60):
    db = ...
    return ...

S_db = to_db(S)
print("from", S_db.min(), "to", S_db.max(), "dB")
show(S_db)
```

```python solution
def to_db(S, floor=-60):
    db = 20 * np.log10(S / S.max())
    return np.maximum(db, floor)

S_db = to_db(S)
print("from", S_db.min(), "to", S_db.max(), "dB")
show(S_db)
```

```python check
_need("to_db", "S_db")
assert callable(to_db), "`to_db` should be a function: `def to_db(S, floor=-60):`."
_S2 = np.array([[0.5, 10.0], [100.0, 1000.0]])
_out = to_db(_S2)
assert _out is not None and _out is not Ellipsis, "`to_db` returns nothing yet: `return np.maximum(db, floor)`."
assert isinstance(_out, np.ndarray) and _out.shape == (2, 2), "`to_db` should return a matrix of the shape of `S`: `np.maximum(20 * np.log10(S / S.max()), floor)`."
assert not np.allclose(_out[1], [40, 60]), "The levels should be relative to the largest entry, so that it gets 0 dB. Divide first: `20 * np.log10(S / S.max())`."
assert not np.allclose(_out[1], [-10, 0]), "For magnitudes the factor is 20, not 10: `20 * np.log10(S / S.max())`."
assert not np.allclose(_out[1], 20 * np.log([0.1, 1.0])), "`np.log` is the natural logarithm. Decibels use base 10: `20 * np.log10(S / S.max())`."
assert not np.all(_out <= -60), "`np.minimum` cuts off the wrong side. The floor is a lower limit: `return np.maximum(db, floor)`."
assert np.allclose(_out[1], [-20, 0]), "For the magnitudes 100 and 1000, with 1000 the largest, `to_db` should give -20 and 0: `db = 20 * np.log10(S / S.max())`."
assert not np.allclose(_out[0, 1], 0), "Divide by the largest entry of the whole matrix, not of each row: `S.max()` without an `axis`."
assert np.allclose(_out[0], [-60, -40]), "0.5 is more than 60 dB below 1000, so it should be raised to the floor of -60, and 10 should give -40: `return np.maximum(db, floor)`."
assert np.allclose(to_db(_S2, -30), [[-30, -30], [-20, 0]]), "`to_db` should use its argument `floor`: with a floor of -30 nothing may be below -30. `return np.maximum(db, floor)`."
assert np.allclose(_S2, [[0.5, 10.0], [100.0, 1000.0]]), "`to_db` should not change the matrix it is given. Compute a new one: `db = 20 * np.log10(S / S.max())`."
_S = np.abs(np.fft.rfft(np.stack([x[i * 80 : i * 80 + 200] for i in range(58)]) * np.hanning(200), axis=1))
assert isinstance(S_db, np.ndarray) and S_db.shape == (58, 101) and np.allclose(S_db, np.maximum(20 * np.log10(_S / _S.max()), -60)), "`S_db` should be the spectrogram in decibels: `S_db = to_db(S)`, as in the starter."
```

- hint: Divide `S` by `S.max()`, take `np.log10`, multiply by 20. Then apply the floor with `np.maximum`.
- hint: `db = 20 * np.log10(S / S.max())` and `return np.maximum(db, floor)`

> success: The quiet thing shows itself: a line at 3000 Hz, through the whole recording. It is a hum 34 dB below the notes, a fiftieth of their amplitude, and the straight scale had hidden it. The picture also shows what happens when a note changes: for a frame or two the jump from one tone to the next spreads over all frequencies. Spectrograms are almost always shown in decibels, and speech models are given logarithms too.

## step: trade-off

Why frames of 25 ms? Try 100 ms, and two things change.

- Frequency: the bins are `sr / frame_len` hertz apart. A longer frame puts them closer together, so it can separate tones that are close.
- Time: whatever happens inside one frame is blended into a single spectrum. A longer frame blends more, so it cannot say exactly when something happened.

The recording `pair` tests both. It holds two tones only 80 Hz apart, at 1000 and 1080 Hz, and both stop for 30 ms in the middle.

The starter computes the spectrogram with the usual frames. Compute `S_long` with frames of `long_len` samples and the same hop, and `bin_hz_long`, the distance between two bins for those frames. `show(S, 880, 1200, 40)` prints the part between 880 and 1200 Hz in rows of 40 Hz.

```python starter
long_len = 800  # 100 ms
S_short = stft(pair, frame_len, hop)
bin_hz_short = sr / frame_len
S_long = ...
bin_hz_long = ...
print("frames of 25 ms:", S_short.shape, " bins", bin_hz_short, "Hz apart")
show(S_short, 880, 1200, 40)
print("frames of 100 ms:", S_long.shape, " bins", bin_hz_long, "Hz apart")
show(S_long, 880, 1200, 40)
```

```python solution
long_len = 800  # 100 ms
S_short = stft(pair, frame_len, hop)
bin_hz_short = sr / frame_len
S_long = stft(pair, long_len, hop)
bin_hz_long = sr / long_len
print("frames of 25 ms:", S_short.shape, " bins", bin_hz_short, "Hz apart")
show(S_short, 880, 1200, 40)
print("frames of 100 ms:", S_long.shape, " bins", bin_hz_long, "Hz apart")
show(S_long, 880, 1200, 40)
```

```python check
_need("S_long", "bin_hz_long")
_long = np.abs(np.fft.rfft(np.stack([pair[i * 80 : i * 80 + 800] for i in range(51)]) * np.hanning(800), axis=1))
assert isinstance(S_long, np.ndarray) and S_long.ndim == 2, "`S_long` should be a spectrogram, a matrix: `stft(pair, long_len, hop)`."
assert S_long.shape[1] == 401, f"Frames of 800 samples give 401 bins, not {S_long.shape[1]}. Pass the new frame length: `stft(pair, long_len, hop)`."
assert S_long.shape[0] == 51, f"`S_long` should have 51 frames, not {S_long.shape[0]}. Keep the hop of 80 samples and change only the frame length: `stft(pair, long_len, hop)`."
assert np.allclose(S_long, _long), "`S_long` should be the spectrogram of `pair` with frames of 800 samples: `stft(pair, long_len, hop)`."
assert isinstance(bin_hz_long, (int, float, np.integer, np.floating)), "`bin_hz_long` should be one number: `sr / long_len`."
assert bin_hz_long != 0.1, "The distance between two bins is the sample rate divided by the frame length, not the other way round: `sr / long_len`."
assert bin_hz_long == 10, "`bin_hz_long` should be 10 Hz for frames of 800 samples: `sr / long_len`."
```

- hint: Both lines are the lines above them, with `long_len` in place of `frame_len`.
- hint: `S_long = stft(pair, long_len, hop)` and `bin_hz_long = sr / long_len`

> success: The short frames show the pause sharply: for two columns the sound is gone. But the two tones run together into one thick band that flickers in the middle. The long frames show two clean lines at 1000 and 1080 Hz with a clear gap between them, but the pause is only a dip: no frame of 100 ms fits into a silence of 30 ms. You cannot have both. Sharper in frequency means blurrier in time, and 25 ms is the compromise that suits speech.

## recap

A **spectrogram** is a spectrum for every frame: a matrix with a row for each frame and a column for each frequency bin.

```python
def stft(x, frame_len, hop):
    frames = frame_signal(x, frame_len, hop)
    windowed = frames * np.hanning(frame_len)
    return np.abs(np.fft.rfft(windowed, axis=1))

def to_db(S, floor=-60):
    db = 20 * np.log10(S / S.max())
    return np.maximum(db, floor)
```

- Its shape is frames by bins: `1 + (len(x) - frame_len) // hop` by `frame_len // 2 + 1`. For 0.6 seconds at 8000 Hz that was (58, 101).
- Frame `i` stands for the time `(i * hop + frame_len / 2) / sr`, and bin `k` for the frequency `k * sr / frame_len`.
- In **decibels**, quiet parts become visible next to loud ones.
- The frame length is a trade: long frames separate close frequencies and blur time, short frames do the opposite.

A real system has more of everything. At 16000 Hz with frames of 400 samples and a hop of 160, one second of sound is 100 frames of 201 bins each, and half a minute is a matrix of 3000 by 201. Real code also guards the logarithm against a magnitude of exactly 0, for example with `np.log10(np.maximum(S, 1e-10))`.

Next: 201 numbers per frame is more detail than a speech model needs, and spread in the wrong way. Squeeze the frequencies into a few bands that are spaced as hearing is: the mel scale.
