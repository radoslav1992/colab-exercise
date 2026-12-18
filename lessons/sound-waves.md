---
title: A sound is a list of numbers
summary: Build a tone out of numbers: the sample rate, the time of each sample, pitch, loudness, and the highest tone a recording can hold.
minutes: 10
level: Beginner
concepts: samples, sample rate, sine wave, frequency, amplitude, Nyquist limit
---

A sound is air pressure that goes up and down very fast. A microphone measures that pressure many thousand times per second and writes down one number each time. Each number is a **sample**, and a recording is nothing more than a long array of samples. A speech recognizer, a voice assistant and a music app all start from such an array.

The **sample rate** says how many samples are taken per second. It is measured in hertz (Hz), which means "per second". In this track the sample rate is 8000 Hz, the rate of a telephone line. It keeps the arrays small.

In this lesson you do not record a sound. You make one, number by number, and that shows what the numbers mean. The browser cannot play it here, so `draw(x, label)` prints the first 64 samples of an array as a picture: time runs to the right, and the height of each `o` is the value of the sample, between -1 and +1.

```python setup
import numpy as np

np.set_printoptions(suppress=True)  # print 0.000125 as 0.000125, not as 1.25e-04

sr = 8000  # the sample rate: samples per second


def draw(x, label=""):
    """Print the first 64 samples of x as a picture. Time runs to the right; the rows go from +1 (top) to -1 (bottom)."""
    x = np.clip(np.asarray(x, dtype=float)[:64], -1, 1)
    rows = np.floor((1 - x) * 4 + 0.5).astype(int)  # row 0 for +1, row 4 for 0, row 8 for -1
    if label:
        print(label)
    for r in range(9):
        mark = {0: "+1", 4: " 0", 8: "-1"}.get(r, "  ")
        print(mark + " |" + "".join("o" if row == r else ("-" if r == 4 else " ") for row in rows))
```

## step: samples

How many numbers is half a second of sound? The sample rate times the duration: 8000 samples per second for 0.5 seconds.

And when was each sample taken? Sample 0 at time 0, sample 1 after 1/8000 of a second, sample 2 after 2/8000, and sample `k` at `k / sr` seconds. `np.arange(n)` counts 0, 1, 2 and so on up to `n - 1`, so dividing it by `sr` gives the time of every sample at once.

Compute `n`, the number of samples as a whole number, and `t`, the array of their times in seconds. `int(a)` turns a number such as 4000.0 into the whole number 4000.

```python starter
duration = 0.5  # seconds
n = ...
t = ...
print(n, "samples")
print("first times:", t[:4])
print("last time:  ", t[-1])
```

```python solution
duration = 0.5  # seconds
n = int(sr * duration)
t = np.arange(n) / sr
print(n, "samples")
print("first times:", t[:4])
print("last time:  ", t[-1])
```

```python check
_need("n", "t")
assert isinstance(n, (int, np.integer)) and not isinstance(n, bool), "`n` should be a whole number: `int(sr * duration)`."
assert n == 4000, "Half a second at 8000 samples per second is 4000 samples: `n = int(sr * duration)`."
assert isinstance(t, np.ndarray), "`t` should be a NumPy array: `np.arange(n) / sr`."
assert t.shape == (4000,), "`t` should have one time for each of the 4000 samples: `np.arange(n) / sr`."
assert not np.allclose(t, np.arange(4000)), "`t` counts the samples, but it should hold seconds. Divide by the sample rate: `np.arange(n) / sr`."
assert not np.allclose(t, np.arange(4000) * 8000), "Divide by the sample rate, do not multiply: `np.arange(n) / sr`."
assert abs(float(t[1] - t[0]) - 1 / 8000) < 1e-12, "Two neighbouring samples should be exactly `1 / sr` seconds apart. Use `np.arange(n) / sr`."
assert np.allclose(t, np.arange(4000) / 8000), "`t` should start at 0 and go up by `1 / sr` for each sample: `np.arange(n) / sr`."
```

- hint: `n` is a product of two things you have: `sr` and `duration`. Wrap it in `int(...)`.
- hint: `n = int(sr * duration)` and `t = np.arange(n) / sr`

> success: 4000 samples, 0.000125 seconds apart. The last one is at 0.499875 seconds, not at 0.5: counting starts at 0, so sample 4000 would be the first of the next half second.

## step: tone

The simplest sound is a **pure tone**: the pressure swings up and down smoothly, always at the same speed. The curve of that swing is the sine, `np.sin`.

How fast it swings is the **frequency**: the number of full swings (cycles) per second, in hertz. A higher frequency is heard as a higher pitch. At time `t` a tone of frequency `f` has gone through `f * t` cycles. `np.sin` wants its input as an angle in radians, in which one full cycle is $2\pi$, about 6.28. So the tone is

$$x(t) = \sin(2 \pi f t)$$

`np.pi` is $\pi$. Compute `tone` for the frequency `f` and all the times in `t` at once.

```python starter
f = 250  # hertz: cycles per second
tone = ...
print(tone[:5].round(3))
draw(tone, "250 Hz")
```

```python solution
f = 250  # hertz: cycles per second
tone = np.sin(2 * np.pi * f * t)
print(tone[:5].round(3))
draw(tone, "250 Hz")
```

```python check
_need("tone")
_t = np.arange(4000) / 8000
assert isinstance(tone, np.ndarray) and tone.shape == (4000,), "`tone` should have one value for each time in `t`: `np.sin(2 * np.pi * f * t)`."
assert not np.allclose(tone, np.sin(250 * _t)), "For `np.sin` one full cycle is `2 * np.pi`, not 1. Multiply by it: `np.sin(2 * np.pi * f * t)`."
assert not np.allclose(tone, np.sin(360 * 250 * _t)), "`np.sin` works in radians, not in degrees: a full cycle is `2 * np.pi`, not 360. Write `np.sin(2 * np.pi * f * t)`."
assert not np.allclose(tone, np.sin(2 * np.pi * _t)), "The frequency is missing: `np.sin(2 * np.pi * f * t)`."
assert not np.allclose(tone, np.cos(2 * np.pi * 250 * _t)), "Use the sine, which starts at 0: `np.sin(2 * np.pi * f * t)`."
assert np.allclose(tone, np.sin(2 * np.pi * 250 * _t)), "`tone` should be `np.sin(2 * np.pi * f * t)`, with `f = 250`."
```

- hint: Translate the formula: `2 * np.pi * f * t` goes inside `np.sin(...)`.
- hint: `tone = np.sin(2 * np.pi * f * t)`

> success: A wave. It repeats every 32 samples, because 8000 samples per second divided by 250 cycles per second is 32 samples per cycle. The picture shows two of the 125 cycles in this half second.

## step: loudness

The tone swings between -1 and +1. How far a wave swings is its **amplitude**, and a larger amplitude is heard as a louder sound. To change it, multiply every sample by the same number.

Make `quiet`: the same tone with a quarter of the amplitude. Then measure it: `peak` is the largest distance from 0 that any sample of `quiet` reaches. `np.abs(a)` drops the minus signs, and `.max()` takes the largest entry.

```python starter
quiet = ...
peak = ...
draw(quiet, "the same tone, quieter")
print("peak:", peak)
```

```python solution
quiet = 0.25 * tone
peak = np.abs(quiet).max()
draw(quiet, "the same tone, quieter")
print("peak:", peak)
```

```python check
_need("quiet", "peak")
_tone = np.sin(2 * np.pi * 250 * np.arange(4000) / 8000)
assert isinstance(quiet, np.ndarray) and quiet.shape == (4000,), "`quiet` should be an array as long as `tone`: `0.25 * tone`."
assert not np.allclose(quiet, _tone - 0.75) and not np.allclose(quiet, _tone + 0.25), "Multiply, do not add or subtract: `quiet = 0.25 * tone`. Adding a number moves the whole wave up or down and leaves its swing as it was."
assert np.allclose(quiet, 0.25 * _tone), "`quiet` should be every sample of `tone` times 0.25: `0.25 * tone`."
assert isinstance(peak, (int, float, np.integer, np.floating)), "`peak` should be one number: `np.abs(quiet).max()`."
assert abs(float(peak) - 0.25) < 1e-9, "`peak` should be the largest absolute value in `quiet`, which is 0.25: `np.abs(quiet).max()`."
```

- hint: A quarter of the amplitude: multiply `tone` by 0.25.
- hint: `quiet = 0.25 * tone` and `peak = np.abs(quiet).max()`

> success: The same wave, flatter: it turns round at 0.25 and -0.25. Same frequency, same pitch, only quieter. Audio files usually keep their samples between -1 and +1, so 1 is as loud as a sample can be.

## step: function

Three numbers describe a pure tone: its frequency, how long it lasts and its amplitude. Put the lines you have written into a function `make_tone(f, seconds, amp)` that returns the samples.

The function computes its own `n` and `t` from `seconds`, so that it works for any duration. The `amp=1.0` in its first line is a default: a call that leaves the amplitude out gets 1.

```python starter
def make_tone(f, seconds, amp=1.0):
    n = ...
    t = ...
    return ...

beep = make_tone(500, 0.1, 0.5)
print(len(beep), "samples, peak", np.abs(beep).max().round(3))
draw(beep, "500 Hz, amplitude 0.5")
```

```python solution
def make_tone(f, seconds, amp=1.0):
    n = int(sr * seconds)
    t = np.arange(n) / sr
    return amp * np.sin(2 * np.pi * f * t)

beep = make_tone(500, 0.1, 0.5)
print(len(beep), "samples, peak", np.abs(beep).max().round(3))
draw(beep, "500 Hz, amplitude 0.5")
```

```python check
_need("make_tone")
assert callable(make_tone), "`make_tone` should be a function: `def make_tone(f, seconds, amp=1.0):`."
_out = make_tone(250, 0.5, 1.0)
assert _out is not None and _out is not Ellipsis, "`make_tone` returns nothing yet. End it with `return amp * np.sin(2 * np.pi * f * t)`."
assert isinstance(_out, np.ndarray) and _out.ndim == 1, "`make_tone` should return a 1-D array of samples: `amp * np.sin(2 * np.pi * f * t)`."
assert len(_out) == 4000, f"`make_tone(250, 0.5, 1.0)` should return 4000 samples, not {len(_out)}: `n = int(sr * seconds)` and `t = np.arange(n) / sr`."
assert np.allclose(_out, np.sin(2 * np.pi * 250 * np.arange(4000) / 8000)), "`make_tone(250, 0.5, 1.0)` should be the tone of the earlier step: `amp * np.sin(2 * np.pi * f * t)`."
_short = make_tone(1000, 0.01, 0.3)
assert len(_short) == 80, f"`make_tone(1000, 0.01, 0.3)` should return 80 samples, not {len(_short)}. Use the argument `seconds`: `n = int(sr * seconds)`."
assert abs(float(np.abs(_short).max()) - 0.3) < 1e-9, "`make_tone(1000, 0.01, 0.3)` should swing between -0.3 and 0.3. Multiply the sine by `amp`."
assert np.allclose(_short, 0.3 * np.sin(2 * np.pi * 1000 * np.arange(80) / 8000)), "`make_tone` should use its argument `f` for the frequency: `amp * np.sin(2 * np.pi * f * t)`."
try:
    _plain = make_tone(100, 0.02)
except TypeError:
    _plain = None
assert _plain is not None and np.allclose(_plain, np.sin(2 * np.pi * 100 * np.arange(160) / 8000)), "Without a third argument the amplitude should be 1. Keep `amp=1.0` in the first line of the function."
```

- hint: The first two lines are those of the first step, with `seconds` in place of `duration`.
- hint: `n = int(sr * seconds)`, `t = np.arange(n) / sr` and `return amp * np.sin(2 * np.pi * f * t)`

> success: 800 samples for a tenth of a second. At 500 Hz one cycle takes 16 samples, half as many as at 250 Hz, so the picture now holds four cycles.

## step: mix

When two sounds reach a microphone at the same moment, their pressures add up. In numbers: to mix two sounds, add their arrays, sample by sample.

The starter makes a low tone `a`. Make `b`, a tone of 1000 Hz with the same duration of 0.5 seconds and an amplitude of 0.3, and add the two to get `mix`.

```python starter
a = make_tone(250, 0.5, 0.6)
b = ...
mix = ...
draw(mix, "250 Hz and 1000 Hz together")
print("peak:", np.abs(mix).max().round(3))
```

```python solution
a = make_tone(250, 0.5, 0.6)
b = make_tone(1000, 0.5, 0.3)
mix = a + b
draw(mix, "250 Hz and 1000 Hz together")
print("peak:", np.abs(mix).max().round(3))
```

```python check
_need("b", "mix")
_t = np.arange(4000) / 8000
_a = 0.6 * np.sin(2 * np.pi * 250 * _t)
_b = 0.3 * np.sin(2 * np.pi * 1000 * _t)
assert isinstance(b, np.ndarray) and b.shape == (4000,), "`b` should be half a second of sound, 4000 samples: `make_tone(1000, 0.5, 0.3)`."
assert np.allclose(b, _b), "`b` should be a tone of 1000 Hz, 0.5 seconds long, with amplitude 0.3: `make_tone(1000, 0.5, 0.3)`."
assert isinstance(mix, np.ndarray) and mix.shape == (4000,), "`mix` should have 4000 samples, like `a` and `b`. Add the arrays: `a + b`. (`np.concatenate` would play one after the other.)"
assert not np.allclose(mix, _a * _b), "To mix two sounds, add them: `a + b`, not `a * b`."
assert np.allclose(mix, _a + _b), "`mix` should be the two tones added sample by sample: `a + b`."
```

- hint: `b` is one call of `make_tone` with three arguments: the frequency, the duration and the amplitude.
- hint: `b = make_tone(1000, 0.5, 0.3)` and `mix = a + b`

> success: A fast ripple riding on a slow wave. The shape is no longer a sine, yet it is only two tones added. Every sound, a voice included, can be seen as a sum of many pure tones. A later lesson of this track takes such a sum apart again.

## step: nyquist

How high can a tone be and still be stored? To follow a swing you need more than two samples per cycle: at least one for the hill and one for the valley. At 8000 samples per second that means tones below 4000 Hz. This limit, half the sample rate, is called the **Nyquist frequency**.

A tone above the limit is not simply lost. Its samples come out the same as those of a lower tone, so afterwards nobody can tell which of the two it was. This is called **aliasing**.

See for yourself. The starter makes `low`, a tone of 1000 Hz. Make `high`, a tone of 7000 Hz with the same duration, and compare the pictures. Then compute `nyquist`, the limit for this sample rate.

```python starter
low = make_tone(1000, 0.008)
high = ...
draw(low, "1000 Hz")
draw(high, "7000 Hz")
print("largest difference between high and -low:", np.abs(high + low).max().round(6))
nyquist = ...
print("limit:", nyquist, "Hz")
```

```python solution
low = make_tone(1000, 0.008)
high = make_tone(7000, 0.008)
draw(low, "1000 Hz")
draw(high, "7000 Hz")
print("largest difference between high and -low:", np.abs(high + low).max().round(6))
nyquist = sr / 2
print("limit:", nyquist, "Hz")
```

```python check
_need("high", "nyquist")
_t = np.arange(64) / 8000
assert isinstance(high, np.ndarray) and high.shape == (64,), "`high` should have 64 samples, like `low`: `make_tone(7000, 0.008)`."
assert np.allclose(high, np.sin(2 * np.pi * 7000 * _t)), "`high` should be a tone of 7000 Hz with amplitude 1: `make_tone(7000, 0.008)`."
assert isinstance(nyquist, (int, float, np.integer, np.floating)), "`nyquist` should be one number: `sr / 2`."
assert nyquist != 2 * 8000, "The limit is half the sample rate, not twice: `nyquist = sr / 2`."
assert nyquist == 4000, "`nyquist` should be half the sample rate, 4000 Hz: `sr / 2`."
```

- hint: `high` is the line for `low` with another frequency.
- hint: `high = make_tone(7000, 0.008)` and `nyquist = sr / 2`

> success: The second picture is the first one turned upside down: every sample of the 7000 Hz tone is minus the sample of the 1000 Hz tone, so `high + low` is 0 everywhere. Once sampled at 8000 Hz, a tone of 7000 Hz cannot be told from one of 1000 Hz. Recorders therefore remove everything above the limit before they take the samples.

## recap

A recording is an array of **samples**, and the **sample rate** says how many of them make a second. Sample `k` was taken at `k / sr` seconds. A pure tone is a sine: its **frequency** is the pitch and its **amplitude** the loudness. Sounds mix by adding.

```python
def make_tone(f, seconds, amp=1.0):
    n = int(sr * seconds)
    t = np.arange(n) / sr
    return amp * np.sin(2 * np.pi * f * t)
```

A sample rate of `sr` can hold frequencies below `sr / 2`, the **Nyquist frequency**. That decides which rate is used where:

- The telephone samples at 8000 Hz and keeps what is below 4000 Hz. That is enough to understand speech, but "s" and "f" hiss mostly above the limit, which is why they are hard to tell apart on the phone.
- Speech models such as Whisper read audio at 16000 Hz, so they keep everything below 8000 Hz. One minute is then an array of 960000 numbers.
- Music on a CD is sampled at 44100 Hz, because hearing reaches up to about 20000 Hz.

Next: nobody can read 960000 numbers. Cut the recording into short pieces and measure how loud each one is.
