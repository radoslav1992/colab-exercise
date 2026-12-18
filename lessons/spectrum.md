---
title: Which frequencies are in a frame
summary: Take a frame apart with the Fourier transform: how much of each frequency is in it, and why a window comes first.
minutes: 11
level: Intermediate
concepts: Fourier transform, spectrum, frequency bins, magnitude, leakage, Hann window
---

Two tones added together give a wave that looks like neither of them, and a voice is many tones at once. The samples of a frame say how the air moved. They do not say which tones were sounding. For speech that is the question that matters: an "ee" and an "oo" sung on the same note, equally loud, differ only in which frequencies are strong.

The tool that answers it is the **Fourier transform**. Leave its formula aside and look at what it does. It takes a frame of `n` samples and compares it with pure tones: one that swings exactly once during the frame, one that swings twice, three times, and so on. For each of these tones it reports how much of it is in the frame. The list of those amounts is the **spectrum** of the frame.

In this lesson you take the spectrum of frames whose content you know, so that you can see whether the tool tells the truth. A frame has 200 samples, 25 ms at 8000 samples per second. The setup has three of them:

- `frame`: a tone of 400 Hz.
- `mystery`: two tones added. Their frequencies are picked by a random generator, and you will find them.
- `off`: a tone of 420 Hz, for the last two steps.

`bars(mag, freqs, low, high)` prints a part of a spectrum as horizontal bars: one line for each frequency between `low` and `high` hertz.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

sr = 8000              # samples per second
n = 200                # samples in one frame: 25 ms
t = np.arange(n) / sr  # the time of each sample

frame = np.sin(2 * np.pi * 400 * t)

rng = np.random.default_rng(8)
_secret = 40 * rng.choice(np.arange(10, 90), size=2, replace=False)  # two frequencies, not shown
mystery = 0.8 * np.sin(2 * np.pi * _secret[0] * t) + 0.3 * np.sin(2 * np.pi * _secret[1] * t)

off = np.sin(2 * np.pi * 420 * t)


def bars(mag, freqs, low, high):
    """Print the entries of mag whose frequency is between low and high hertz as bars. The largest entry of mag gets the full width."""
    top = max(float(np.max(mag)), 1e-12)
    for m, f in zip(mag, freqs):
        if low <= f <= high:
            print(f"{f:5.0f} Hz |{'#' * int(round(40 * m / top)):<40}| {m:5.1f}")
```

## step: transform

NumPy's function for the Fourier transform of a frame is `np.fft.rfft`. The `fft` stands for "fast Fourier transform", and the `r` says that the input is real numbers, as samples are.

It returns one result for each tone it compares with. Those tones swing 0, 1, 2 and so on times during the frame, up to `n / 2` times. It stops there because a tone with more than `n / 2` swings in `n` samples would have fewer than two samples per swing, and that is above the Nyquist limit. So a frame of `n` samples gives `n // 2 + 1` results. They are called **bins**.

Each result is a **complex number**, which Python prints like `(3+4j)`. Think of it as a pair of numbers that together hold two facts about one frequency: how strongly it is in the frame, and where in its swing it is when the frame begins. Two steps from now you take the first fact out.

Compute `spec`, the transform of `frame`, and `n_bins`, the number of bins that the rule above predicts for `n` samples.

```python starter
spec = ...
n_bins = ...
print("results:", len(spec), " predicted:", n_bins)
print("bins 9, 10, 11:", spec[9:12].round(1))
```

```python solution
spec = np.fft.rfft(frame)
n_bins = n // 2 + 1
print("results:", len(spec), " predicted:", n_bins)
print("bins 9, 10, 11:", spec[9:12].round(1))
```

```python check
_need("spec", "n_bins")
assert isinstance(spec, np.ndarray), "`spec` should be a NumPy array: `np.fft.rfft(frame)`."
assert spec.shape != (200,), "That has 200 results, as many as there are samples. `np.fft.fft` gives every frequency twice. Use `np.fft.rfft(frame)`, which gives 101."
assert spec.shape == (101,), "`spec` should have 101 entries, one for each bin: `np.fft.rfft(frame)`."
assert np.iscomplexobj(spec), "`spec` should hold the complex numbers that the transform returns. Leave `np.abs` for a later step: `spec = np.fft.rfft(frame)`."
assert np.allclose(spec, np.fft.rfft(np.sin(2 * np.pi * 400 * np.arange(200) / 8000))), "`spec` should be the transform of `frame`: `np.fft.rfft(frame)`."
assert isinstance(n_bins, (int, np.integer)) and not isinstance(n_bins, bool), "`n_bins` should be a whole number. Divide with `//`: `n // 2 + 1`."
assert n_bins != 100, "Do not forget the bin for 0 swings: `n_bins = n // 2 + 1`."
assert n_bins == 101, "`n_bins` should be 101 for a frame of 200 samples: `n // 2 + 1`."
```

- hint: The function is `np.fft.rfft`, and its argument is the frame.
- hint: `spec = np.fft.rfft(frame)` and `n_bins = n // 2 + 1`

> success: 200 samples went in and 101 complex numbers came out. Bins 9 and 11 are 0, and bin 10 is not (`0.-100.j` is the pair 0 and -100): the transform found something that swings 10 times during the frame.

## step: frequencies

Which frequency is bin 10? Bin `k` belongs to the tone that swings `k` times during the frame. The frame lasts `n / sr` seconds, here 0.025. Ten swings in 0.025 seconds are 400 swings per second. In general:

$$f_k = k \cdot \frac{sr}{n}$$

So the bins are `sr / n` hertz apart, here 40 Hz, and they run from 0 Hz up to `sr / 2`, the Nyquist limit.

`np.fft.rfftfreq(n, d)` returns the frequency of every bin. Its second argument `d` is the time between two samples in seconds, which is `1 / sr`.

Compute `freqs`.

```python starter
freqs = ...
print(len(freqs), "frequencies")
print("first:", freqs[:5])
print("last: ", freqs[-1])
print("bin 10:", freqs[10], "Hz")
```

```python solution
freqs = np.fft.rfftfreq(n, 1 / sr)
print(len(freqs), "frequencies")
print("first:", freqs[:5])
print("last: ", freqs[-1])
print("bin 10:", freqs[10], "Hz")
```

```python check
_need("freqs")
assert isinstance(freqs, np.ndarray), "`freqs` should be a NumPy array: `np.fft.rfftfreq(n, 1 / sr)`."
assert freqs.shape == (101,), "`freqs` should have one frequency for each of the 101 bins: `np.fft.rfftfreq(n, 1 / sr)`."
assert not np.allclose(freqs, np.fft.rfftfreq(200)), "Without a second argument the result is in swings per sample, from 0 to 0.5. Give the time between two samples: `np.fft.rfftfreq(n, 1 / sr)`."
assert not np.allclose(freqs, np.fft.rfftfreq(200, 8000), atol=0), "The second argument is the time between two samples, `1 / sr`, not the sample rate: `np.fft.rfftfreq(n, 1 / sr)`."
assert not np.allclose(freqs, np.arange(101)), "Those are the bin numbers. Multiply them by `sr / n`, or use `np.fft.rfftfreq(n, 1 / sr)`."
assert np.allclose(freqs, np.arange(101) * 40), "`freqs` should be 0, 40, 80 and so on up to 4000: `np.fft.rfftfreq(n, 1 / sr)`."
```

- hint: Two arguments: the number of samples in the frame, and the time between two samples.
- hint: `freqs = np.fft.rfftfreq(n, 1 / sr)`

> success: 101 frequencies from 0 to 4000 Hz, 40 Hz apart. Bin 10 is 400 Hz, the tone that the setup put into the frame.

## step: magnitude

How strongly a frequency is present is the size of its complex number, called the **magnitude**. `np.abs` computes it: for an ordinary number it drops the minus sign, and for a complex number it gives the size.

Compute `mag`, the magnitude of every bin. Then find the strongest frequency: `np.argmax(mag)` is the *position* of the largest entry, and `freqs` turns a position into hertz. Store it in `peak_hz`.

```python starter
mag = ...
peak_hz = ...
print("strongest frequency:", peak_hz, "Hz")
bars(mag, freqs, 240, 560)
```

```python solution
mag = np.abs(spec)
peak_hz = freqs[np.argmax(mag)]
print("strongest frequency:", peak_hz, "Hz")
bars(mag, freqs, 240, 560)
```

```python check
_need("mag", "peak_hz")
_mag = np.abs(np.fft.rfft(np.sin(2 * np.pi * 400 * np.arange(200) / 8000)))
assert isinstance(mag, np.ndarray) and mag.shape == (101,), "`mag` should have one number for each of the 101 bins: `np.abs(spec)`."
assert not np.iscomplexobj(mag), "`mag` still holds complex numbers. Take their size: `np.abs(spec)`."
assert np.allclose(mag, _mag), "`mag` should be the size of each complex number. The real part alone is not enough: `np.abs(spec)`."
assert isinstance(peak_hz, (int, float, np.integer, np.floating)), "`peak_hz` should be one number: `freqs[np.argmax(mag)]`."
assert peak_hz != 10, "10 is the position of the strongest bin. Look up its frequency: `freqs[np.argmax(mag)]`."
assert peak_hz == 400, "`peak_hz` should be the frequency of the largest entry of `mag`, 400 Hz: `freqs[np.argmax(mag)]`."
```

- hint: `np.abs(spec)` gives the magnitudes. For the frequency, use the position of the largest one as an index into `freqs`.
- hint: `mag = np.abs(spec)` and `peak_hz = freqs[np.argmax(mag)]`

> success: One bar at 400 Hz and nothing anywhere else. Its height is 100: a tone of amplitude 1 that fits the frame gives `n / 2`. The transform has turned 200 samples of a wave into one plain fact.

## step: two-tones

Now the frame with two tones in it. The transform does not care how many tones are mixed: each one shows up in its own bin, as if the others were not there.

You will need the magnitude spectrum again and again, so first make it a function: `magnitude(frame)` returns the magnitudes of the transform of a frame.

Then find the tones in `mystery`. Everything that is not a tone is 0 here, so the mask `mag2 > 10` picks the bins that hold one. Store their frequencies in `found`.

```python starter
def magnitude(frame):
    return ...

mag2 = magnitude(mystery)
found = ...
print("tones at:", found, "Hz")
print("heights: ", mag2[mag2 > 10].round(1))
```

```python solution
def magnitude(frame):
    return np.abs(np.fft.rfft(frame))

mag2 = magnitude(mystery)
found = freqs[mag2 > 10]
print("tones at:", found, "Hz")
print("heights: ", mag2[mag2 > 10].round(1))
```

```python check
_need("magnitude", "found")
assert callable(magnitude), "`magnitude` should be a function: `def magnitude(frame):`."
_f2 = np.cos(2 * np.pi * 800 * np.arange(80) / 8000) + 0.25
_out = magnitude(_f2)
assert _out is not None and _out is not Ellipsis, "`magnitude` returns nothing yet: `return np.abs(np.fft.rfft(frame))`."
assert isinstance(_out, np.ndarray) and _out.shape == (41,), "`magnitude` should return one number for each bin: 41 for a frame of 80 samples. Use its argument: `np.abs(np.fft.rfft(frame))`."
assert not np.iscomplexobj(_out), "`magnitude` returns complex numbers. Wrap the transform in `np.abs`: `return np.abs(np.fft.rfft(frame))`."
assert np.allclose(_out, np.abs(np.fft.rfft(_f2))), "`magnitude(frame)` should be `np.abs(np.fft.rfft(frame))`."
_m = np.abs(np.fft.rfft(mystery))
_fr = np.arange(101) * 40.0
assert isinstance(found, np.ndarray) and found.ndim == 1, "`found` should be an array of frequencies: `freqs[mag2 > 10]`."
assert not (found.dtype == bool), "`found` is the mask itself. Use it as an index into `freqs`: `freqs[mag2 > 10]`."
assert found.size == 2, f"`found` should hold 2 frequencies, not {found.size}: the bins whose magnitude is above 10, `freqs[mag2 > 10]`."
assert not np.allclose(np.sort(found), np.sort(_m[_m > 10])), "Those are the heights of the two peaks. Their frequencies are `freqs[mag2 > 10]`."
assert np.allclose(np.sort(found), _fr[_m > 10]), "`found` should be the frequencies of the two bins above 10: `freqs[mag2 > 10]`."
```

- hint: The function is the two calls you have made, one inside the other: `np.fft.rfft`, then `np.abs`.
- hint: `return np.abs(np.fft.rfft(frame))` and `found = freqs[mag2 > 10]`

> success: The two tones are at 1440 Hz and 2640 Hz. The heights tell you more: 80 and 30 mean amplitudes of 0.8 and 0.3, since a tone of amplitude 1 gives 100. From the wave you could not have read any of this.

## step: leakage

So far every tone was a multiple of 40 Hz: it swung a whole number of times during the frame and landed exactly on a bin. Real sounds do not do you that favour. The frame `off` holds a tone of 420 Hz, which makes ten and a half swings in 25 ms and lies halfway between the bins for 400 and 440 Hz.

Take its spectrum, `mag_off`. Then count the bins that hold more than 1, which is one percent of the height of a clean tone: `(a > 1).sum()` counts the entries of `a` that are greater than 1, because `True` counts as 1. Store the count in `spread`.

```python starter
mag_off = ...
spread = ...
bars(mag_off, freqs, 200, 640)
print("bins above 1:", spread, "of", len(mag_off))
```

```python solution
mag_off = magnitude(off)
spread = (mag_off > 1).sum()
bars(mag_off, freqs, 200, 640)
print("bins above 1:", spread, "of", len(mag_off))
```

```python check
_need("mag_off", "spread")
_m = np.abs(np.fft.rfft(np.sin(2 * np.pi * 420 * np.arange(200) / 8000)))
assert isinstance(mag_off, np.ndarray) and mag_off.shape == (101,), "`mag_off` should be the magnitude spectrum of `off`, 101 numbers: `magnitude(off)`."
assert np.allclose(mag_off, _m), "`mag_off` should be the magnitude spectrum of the frame `off`: `magnitude(off)`."
assert not isinstance(spread, np.ndarray) or spread.ndim == 0, "`spread` should be one number. Count the `True` entries of the mask with `.sum()`: `(mag_off > 1).sum()`."
assert isinstance(spread, (int, np.integer)) or (isinstance(spread, np.ndarray) and spread.dtype.kind in "iu"), "`spread` should be a count: `(mag_off > 1).sum()`."
assert int(spread) != int((_m < 1).sum()), "Count the bins above 1, not below: `(mag_off > 1).sum()`."
assert int(spread) == int((_m > 1).sum()), f"`spread` should be the number of bins of `mag_off` that are greater than 1, which is {int((_m > 1).sum())}: `(mag_off > 1).sum()`."
```

- hint: `mag_off` is one call of your function `magnitude`. The count is a mask with `.sum()` after it.
- hint: `mag_off = magnitude(off)` and `spread = (mag_off > 1).sum()`

> success: No clean bar this time. The two bins next to 420 Hz get the most, about 65 and 62, but 29 of the 101 bins are above 1, and the smear reaches down to 0 Hz and up past 1000 Hz. This is called **leakage**: the energy of one tone leaks into bins where there is no tone. A quiet second tone would drown in it.

## step: window

Where does the leakage come from? The transform treats the frame as if it repeated for ever. A tone that fits the frame joins up with itself smoothly at the seam. A tone of 420 Hz is cut off in the middle of a swing, so at the seam the wave jumps. A jump is not a pure tone, and it takes a little of every frequency to build one.

The cure is to fade the frame in and out, so that it starts and ends at 0 and there is nothing left to jump. Multiply the frame by a **window**: an array of the frame's length that is 0 at both ends and 1 in the middle. The usual one is the **Hann window**, `np.hanning(n)`.

Make `window`. Then compute `mag_win`, the magnitude spectrum of `off` times the window, and count as before.

```python starter
window = ...
print("the window, every 25th value:", window[::25].round(2))
mag_win = ...
spread_win = (mag_win > 1).sum()
print("without a window:")
bars(mag_off, freqs, 200, 640)
print("with the Hann window:")
bars(mag_win, freqs, 200, 640)
print("bins above 1:", spread, "without,", spread_win, "with the window")
```

```python solution
window = np.hanning(n)
print("the window, every 25th value:", window[::25].round(2))
mag_win = magnitude(off * window)
spread_win = (mag_win > 1).sum()
print("without a window:")
bars(mag_off, freqs, 200, 640)
print("with the Hann window:")
bars(mag_win, freqs, 200, 640)
print("bins above 1:", spread, "without,", spread_win, "with the window")
```

```python check
_need("window", "mag_win")
_off = np.sin(2 * np.pi * 420 * np.arange(200) / 8000)
assert isinstance(window, np.ndarray) and window.shape == (200,), "`window` should have one value for each of the 200 samples of a frame: `np.hanning(n)`."
assert np.allclose(window, np.hanning(200)), "`window` should be the Hann window for a frame of `n` samples: `np.hanning(n)`."
assert isinstance(mag_win, np.ndarray) and mag_win.shape == (101,), "`mag_win` should be a magnitude spectrum, 101 numbers: `magnitude(off * window)`."
assert not np.allclose(mag_win, np.abs(np.fft.rfft(_off))), "That is the spectrum without the window. Multiply the frame by the window first: `magnitude(off * window)`."
assert np.allclose(mag_win, np.abs(np.fft.rfft(_off * np.hanning(200)))), "`mag_win` should be the magnitude spectrum of `off * window`: `magnitude(off * window)`."
```

- hint: The window multiplies the samples before the transform: `off * window` is the faded frame.
- hint: `window = np.hanning(n)` and `mag_win = magnitude(off * window)`

> success: With the window only 6 bins are above 1 instead of 29: the two next to 420 Hz carry almost everything, and at 280 and 560 Hz only 0.4 is left. The window has a price. The peaks are lower, about 42 instead of 65, because the faded frame holds less sound, and even a tone that fits now covers three bins instead of one. It is worth paying, and speech systems pay it.

## recap

The **Fourier transform** measures how much of each frequency is in a frame. `np.fft.rfft` turns `n` samples into `n // 2 + 1` complex numbers, one for each **bin**. Bin `k` stands for the frequency `k * sr / n`, and the size of its number, the **magnitude**, says how strong that frequency is.

```python
window = np.hanning(n)
freqs = np.fft.rfftfreq(n, 1 / sr)        # the frequency of each bin
mag = np.abs(np.fft.rfft(frame * window))  # how much of each frequency
```

- Several tones in one frame show up as several peaks, each in its own bin.
- A tone between two bins smears over many bins: **leakage**. Multiplying the frame by a **window** that fades it in and out keeps the smear close to the peak.
- The bins are `sr / n` hertz apart. A longer frame gives finer steps: 200 samples at 8000 Hz give steps of 40 Hz.

Speech models do the same with larger numbers. Whisper uses frames of 400 samples at 16000 Hz, multiplied by a Hann window: 201 bins from 0 to 8000 Hz, again 40 Hz apart.

Next: one frame is one moment. Take the spectrum of every frame of a recording and stack them, and you get a picture of the sound over time: the spectrogram.
