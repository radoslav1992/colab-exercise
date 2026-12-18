---
title: Make a vowel
summary: Build vowels from a buzz and two formants, check them with the spectrum, and join them into a word: text to speech in small.
minutes: 11
level: Intermediate
concepts: speech synthesis, harmonics, formants, source and filter, vocoder
---

The lessons so far took speech apart. This one puts it together: from a few numbers to a sound, which is what a text-to-speech system does at its far end.

A vowel has two ingredients. The first is a buzz from the vocal folds: a tone at the pitch of the voice together with all its harmonics. The buzz is the same for every vowel. The second is the mouth. Depending on the position of the tongue and the lips, it strengthens some frequencies and weakens the others. The frequencies a vowel strengthens are its **formants**, and they are what makes an "a" an "a". This picture of speech, a source and a filter that shapes it, is called the **source-filter model**.

You build three vowels this way, check with the spectrum that they came out right, join them into a "word", and change the pitch.

The setup has the first two formants of three vowels. They are the classic average values for adult male speakers of American English, measured by Peterson and Barney in 1952. `gain(freq, vowel_formants)` stands in for the mouth: it is 1 at a formant and has dropped to a half 100 Hz away from it. That is a simple bump and not a model of a real mouth, which has more formants of different heights. The page cannot play sound, so the spectrum is your ear in this lesson.

```python setup
import numpy as np

np.set_printoptions(suppress=True)

sr = 8000    # samples per second

# The first two formants of three vowels, in Hz (Peterson and Barney, 1952: adult male speakers).
formants = {
    "i": (270, 2290),   # as in "beet"
    "a": (730, 1090),   # as in "father"
    "u": (300, 870),    # as in "boot"
}

def gain(freq, vowel_formants, width=100.0):
    """How much the mouth strengthens a frequency: 1 at a formant, less the further away."""
    return sum(1 / (1 + ((freq - F) / width) ** 2) for F in vowel_formants)
```

## step: harmonics

Start with the buzz. A voice at a pitch of `f0` holds the frequencies `f0`, `2 * f0`, `3 * f0` and so on: its harmonics.

How far up do they go? At 8000 samples per second, a sound can only hold frequencies below 4000 Hz, half the sample rate: the Nyquist limit of the first lesson on sound. A tone at exactly 4000 Hz would be `np.sin(np.pi * k)` at sample `k`, which is 0 everywhere, so the limit itself is left out.

`np.arange(start, stop, step)` counts from `start` in steps of `step` and stops before it reaches `stop`. Use it to compute `harmonics`: all the multiples of `f0` below `sr / 2`.

```python starter
f0 = 125
harmonics = ...
print(len(harmonics), "harmonics from", harmonics[0], "to", harmonics[-1], "Hz")
```

```python solution
f0 = 125
harmonics = np.arange(f0, sr / 2, f0)
print(len(harmonics), "harmonics from", harmonics[0], "to", harmonics[-1], "Hz")
```

```python check
_need("harmonics")
assert isinstance(harmonics, (np.ndarray, list)) and np.ndim(harmonics) == 1 and len(harmonics) > 0, "`harmonics` should be an array of frequencies: `np.arange(f0, sr / 2, f0)`."
_h = np.asarray(harmonics, dtype=float)
assert _h[0] != 0, "0 Hz is not a tone. The first harmonic is `f0` itself: `np.arange(f0, sr / 2, f0)`."
assert abs(_h[0] - 125) < 1e-9, "The first harmonic should be `f0`, 125 Hz: `np.arange(f0, sr / 2, f0)`."
assert _h.max() < 4000 + 1e-9, "The harmonics should stop below half the sample rate, `sr / 2`, which is 4000 Hz: `np.arange(f0, sr / 2, f0)`."
assert _h.max() < 4000 - 1e-9, "4000 Hz itself is left out. `np.arange` stops before it reaches `stop`: `np.arange(f0, sr / 2, f0)`."
assert len(_h) == 31 and np.allclose(_h, 125 * np.arange(1, 32)), "`harmonics` should be the 31 multiples of 125 Hz below 4000 Hz: `harmonics = np.arange(f0, sr / 2, f0)`."
```

- hint: Start at `f0`, stop before `sr / 2`, and go in steps of `f0`.
- hint: `harmonics = np.arange(f0, sr / 2, f0)`

> success: 31 harmonics, from 125 Hz to 3875 Hz. Added up with equal strength they give a buzz that sounds like no vowel at all.

## step: vowel

Now the mouth. The starter first prints what `gain` makes of some harmonics for the vowel "a", whose formants are 730 and 1090 Hz: the harmonics near a formant keep their strength, and the others lose most of it.

A vowel is the sum of its harmonics, each one a tone `np.sin(2 * np.pi * f * t)` multiplied by its gain. Two lines of `vowel(name, f0, seconds)` are missing:

- `n`, the number of samples: the duration times the sample rate, as a whole number. Use `round(...)`, because such a product can come out a hair below the whole number: `2.01 * 8000` is 16079.999999999998 in Python.
- the line in the loop that adds one harmonic `f` to `wave`. The formants of the vowel are `formants[name]`.

The last line of the function scales the sound so that its largest sample is 1.

```python starter
for f in harmonics[3:10]:
    print(f, "Hz  gain", round(gain(f, formants["a"]), 2))

def vowel(name, f0, seconds):
    n = ...
    t = np.arange(n) / sr
    wave = np.zeros(n)
    for f in np.arange(f0, sr / 2, f0):
        wave += ...
    return wave / np.abs(wave).max()

a = vowel("a", 125, 0.2)
print(len(a), "samples")
print(a[:8].round(2))
```

```python solution
for f in harmonics[3:10]:
    print(f, "Hz  gain", round(gain(f, formants["a"]), 2))

def vowel(name, f0, seconds):
    n = round(seconds * sr)
    t = np.arange(n) / sr
    wave = np.zeros(n)
    for f in np.arange(f0, sr / 2, f0):
        wave += gain(f, formants[name]) * np.sin(2 * np.pi * f * t)
    return wave / np.abs(wave).max()

a = vowel("a", 125, 0.2)
print(len(a), "samples")
print(a[:8].round(2))
```

```python check
_need("vowel")
assert callable(vowel), "`vowel` should be a function: `def vowel(name, f0, seconds):`."

def _vowel(name, f0, seconds):
    t = np.arange(round(seconds * 8000)) / 8000
    wave = sum(gain(f, formants[name]) * np.sin(2 * np.pi * f * t) for f in np.arange(f0, 4000, f0))
    return wave / np.abs(wave).max()

def _buzz(f0, seconds):
    t = np.arange(round(seconds * 8000)) / 8000
    wave = sum(np.sin(2 * np.pi * f * t) for f in np.arange(f0, 4000, f0))
    return wave / np.abs(wave).max()

_a = vowel("a", 125, 0.2)
assert isinstance(_a, np.ndarray) and _a.ndim == 1, "`vowel` should return the array `wave`. Keep the last line of the function as it is."
assert len(_a) != 0, "The sound has no samples. The number of samples is the duration times the sample rate: `n = round(seconds * sr)`."
assert len(_a) == 1600, f"0.2 seconds at 8000 samples per second are 1600 samples, not {len(_a)}: `n = round(seconds * sr)`."
assert np.all(np.isfinite(_a)), "The sound holds values that are not numbers, which happens when `wave` stays 0. Add every harmonic: `wave += gain(f, formants[name]) * np.sin(2 * np.pi * f * t)`."
assert not np.allclose(_a, _buzz(125, 0.2)), "Every harmonic has the same strength: that is the buzz without the mouth. Multiply each tone by its gain: `gain(f, formants[name]) * np.sin(2 * np.pi * f * t)`."
assert np.allclose(_a, _vowel("a", 125, 0.2)), "`vowel(\"a\", 125, 0.2)` should be the sum of `gain(f, formants[name]) * np.sin(2 * np.pi * f * t)` over the harmonics `f`. Check the line in the loop."
assert np.allclose(vowel("i", 125, 0.2), _vowel("i", 125, 0.2)), "`vowel` should use its argument `name`: the formants are `formants[name]`, not always those of \"a\"."
_u = vowel("u", 200, 0.05)
assert len(_u) == 400 and np.allclose(_u, _vowel("u", 200, 0.05)), "`vowel` should work for any pitch and any duration: `vowel(\"u\", 200, 0.05)` should be 400 samples built from the harmonics of 200 Hz."
```

- hint: The number of samples is `round(seconds * sr)`. In the loop, one harmonic is a tone times a number, and the number is `gain(f, formants[name])`.
- hint: `n = round(seconds * sr)` and `wave += gain(f, formants[name]) * np.sin(2 * np.pi * f * t)`

> success: The gains show the mouth at work: 1.04 at 750 Hz and 0.95 at 1125 Hz, next to the two formants, and 0.19 at 500 Hz. The sound has 1600 samples, a fifth of a second. Whether it is an "a" cannot be read off the samples.

## step: spectrum

The spectrum can tell. If the vowel is right, its strongest frequencies lie near its formants.

Write the two missing lines of `strongest(wave)`: the magnitude spectrum of the sound, which is `np.abs` of `np.fft.rfft(wave)`, and `top`, the positions of its two largest entries. `np.argsort(x)` gives the positions from the smallest entry to the largest, so the last two, `[-2:]`, are the ones you want. The function returns the two frequencies, the lower one first.

All the sounds here last 0.2 seconds. That makes the bins 5 Hz apart, so every harmonic falls exactly on a bin, nothing leaks, and no window is needed.

```python starter
def strongest(wave):
    spectrum = ...
    freqs = np.fft.rfftfreq(len(wave), 1 / sr)
    top = ...
    return sorted(float(f) for f in freqs[top])

for name in formants:
    print(name, "formants", formants[name], "-> strongest", strongest(vowel(name, 125, 0.2)))
```

```python solution
def strongest(wave):
    spectrum = np.abs(np.fft.rfft(wave))
    freqs = np.fft.rfftfreq(len(wave), 1 / sr)
    top = np.argsort(spectrum)[-2:]
    return sorted(float(f) for f in freqs[top])

for name in formants:
    print(name, "formants", formants[name], "-> strongest", strongest(vowel(name, 125, 0.2)))
```

```python check
_need("strongest")
assert callable(strongest), "`strongest` should be a function: `def strongest(wave):`."
_t = np.arange(1600) / 8000
_w = 1.0 * np.sin(2 * np.pi * 300 * _t) + 0.5 * np.sin(2 * np.pi * 1000 * _t) + 0.8 * np.sin(2 * np.pi * 2000 * _t)
_s = strongest(_w)
assert isinstance(_s, list) and len(_s) == 2, "`strongest` should return two frequencies. `top` holds two positions: `np.argsort(spectrum)[-2:]`."
assert np.allclose(_s, [300, 2000]), f"For tones of 300, 1000 and 2000 Hz with strengths 1, 0.5 and 0.8, `strongest` should give [300.0, 2000.0], not {_s}. Lines: `spectrum = np.abs(np.fft.rfft(wave))` and `top = np.argsort(spectrum)[-2:]`."

def _vowel(name, f0, seconds):
    t = np.arange(round(seconds * 8000)) / 8000
    wave = sum(gain(f, formants[name]) * np.sin(2 * np.pi * f * t) for f in np.arange(f0, 4000, f0))
    return wave / np.abs(wave).max()

assert np.allclose(strongest(_vowel("a", 125, 0.2)), [750, 1125]), "For the vowel \"a\" at 125 Hz, `strongest` should give [750.0, 1125.0]. Lines: `spectrum = np.abs(np.fft.rfft(wave))` and `top = np.argsort(spectrum)[-2:]`."
assert np.allclose(strongest(_vowel("i", 125, 0.2)), [250, 2250]), "For the vowel \"i\" at 125 Hz, `strongest` should give [250.0, 2250.0]. Use the argument `wave` inside the function."
```

- hint: The spectrum is `np.abs(np.fft.rfft(wave))`. The two largest entries are at the end of the sorted positions.
- hint: `spectrum = np.abs(np.fft.rfft(wave))` and `top = np.argsort(spectrum)[-2:]`

> success: "i": 250 and 2250 Hz for formants at 270 and 2290. "a": 750 and 1125 Hz for 730 and 1090. "u": 250 and 875 Hz for 300 and 870. Each time the two strongest harmonics are the ones closest to the formants. A formant does not have to be a harmonic: the mouth strengthens whatever the buzz offers near it.

## step: word

Speech is one sound after another. The smallest synthesizer joins them end to end.

A plan lists what to say: pairs of a vowel and its duration in seconds. Write the missing line of `synthesize(plan, f0)`: `pieces`, a list with the sound of every entry of the plan. `np.concatenate` then joins the arrays into one.

```python starter
plan = [("u", 0.15), ("a", 0.2), ("i", 0.25)]

def synthesize(plan, f0):
    pieces = ...
    return np.concatenate(pieces)

word = synthesize(plan, 125)
print(len(word), "samples,", len(word) / sr, "seconds")
```

```python solution
plan = [("u", 0.15), ("a", 0.2), ("i", 0.25)]

def synthesize(plan, f0):
    pieces = [vowel(name, f0, seconds) for name, seconds in plan]
    return np.concatenate(pieces)

word = synthesize(plan, 125)
print(len(word), "samples,", len(word) / sr, "seconds")
```

```python check
_need("synthesize", "word")
assert callable(synthesize), "`synthesize` should be a function: `def synthesize(plan, f0):`."

def _vowel(name, f0, seconds):
    t = np.arange(round(seconds * 8000)) / 8000
    wave = sum(gain(f, formants[name]) * np.sin(2 * np.pi * f * t) for f in np.arange(f0, 4000, f0))
    return wave / np.abs(wave).max()

_plan = [("u", 0.15), ("a", 0.2), ("i", 0.25)]
_word = np.concatenate([_vowel(_v, 125, _s) for _v, _s in _plan])
_out = synthesize(_plan, 125)
assert isinstance(_out, np.ndarray) and _out.ndim == 1, "`synthesize` should return one array of samples. `pieces` is a list of sounds: `[vowel(name, f0, seconds) for name, seconds in plan]`."
assert len(_out) == 4800, f"0.15 + 0.2 + 0.25 seconds are 0.6 seconds, which is 4800 samples, not {len(_out)}. One sound for every entry of the plan: `[vowel(name, f0, seconds) for name, seconds in plan]`."
assert np.allclose(_out, _word), "`synthesize(plan, 125)` should be the vowels \"u\", \"a\" and \"i\" one after the other, each with its own duration: `pieces = [vowel(name, f0, seconds) for name, seconds in plan]`."
_other = synthesize([("i", 0.05), ("a", 0.1)], 200)
assert len(_other) == 1200 and np.allclose(_other, np.concatenate([_vowel("i", 200, 0.05), _vowel("a", 200, 0.1)])), "`synthesize` should work for any plan and any pitch. Use its arguments `plan` and `f0`: `[vowel(name, f0, seconds) for name, seconds in plan]`."
assert isinstance(word, np.ndarray) and word.shape == _word.shape and np.allclose(word, _word), "`word` should be the plan spoken at 125 Hz: `word = synthesize(plan, 125)`."
```

- hint: One call of `vowel` for every pair of the plan. `for name, seconds in plan` takes a pair apart.
- hint: `pieces = [vowel(name, f0, seconds) for name, seconds in plan]`

> success: 4800 samples: 0.15 + 0.2 + 0.25 = 0.6 seconds at 8000 samples per second. Played aloud, it would move roughly from "oo" through "ah" to "ee", in a flat, buzzing voice. It would also click at the joins, because each vowel starts abruptly. A real voice glides from one sound to the next.

## step: other-pitch

When somebody sings an "a" on a higher note, it is still an "a". Why? The pitch changes the buzz: other harmonics, further apart. The mouth has not moved, so the formants are where they were.

Check it. For each pitch in `pitches`, make the vowel "a" for 0.2 seconds and store its two strongest frequencies in `peaks[f0]`.

```python starter
pitches = [100, 125, 160, 200]
peaks = {}
for f0 in pitches:
    peaks[f0] = ...
    print(f0, "Hz:", len(np.arange(f0, sr / 2, f0)), "harmonics, strongest at", peaks[f0])
```

```python solution
pitches = [100, 125, 160, 200]
peaks = {}
for f0 in pitches:
    peaks[f0] = strongest(vowel("a", f0, 0.2))
    print(f0, "Hz:", len(np.arange(f0, sr / 2, f0)), "harmonics, strongest at", peaks[f0])
```

```python check
_need("peaks")
assert isinstance(peaks, dict) and sorted(peaks) == [100, 125, 160, 200], "`peaks` should have one entry for each of the four pitches. Keep the loop of the starter and fill in its first line."

def _peaks(name, f0):
    t = np.arange(1600) / 8000
    wave = sum(gain(f, formants[name]) * np.sin(2 * np.pi * f * t) for f in np.arange(f0, 4000, f0))
    spectrum = np.abs(np.fft.rfft(wave))
    return sorted(np.fft.rfftfreq(1600, 1 / 8000)[np.argsort(spectrum)[-2:]])

for _f0 in [100, 125, 160, 200]:
    _got = peaks[_f0]
    assert isinstance(_got, (list, tuple, np.ndarray)) and len(_got) == 2, f"`peaks[{_f0}]` should be the two strongest frequencies of the vowel: `strongest(vowel(\"a\", f0, 0.2))`."
    assert not np.allclose(_got, _peaks("a", 125)) or _f0 == 125, f"`peaks[{_f0}]` is the result for a pitch of 125 Hz. Use the pitch of the loop: `strongest(vowel(\"a\", f0, 0.2))`."
    assert np.allclose(_got, _peaks("a", _f0)), f"`peaks[{_f0}]` should be the two strongest frequencies of the vowel \"a\" at {_f0} Hz, for 0.2 seconds: `peaks[f0] = strongest(vowel(\"a\", f0, 0.2))`."
```

- hint: Two calls, one inside the other: make the vowel with `vowel("a", f0, 0.2)`, then measure it with `strongest(...)`.
- hint: `peaks[f0] = strongest(vowel("a", f0, 0.2))`

> success: From 100 to 200 Hz the pitch doubles and the number of harmonics drops from 39 to 19. The strongest ones stay where the formants are, 730 and 1090 Hz: 700 and 1100, 750 and 1125, 800 and 1120, 800 and 1000. The pitch decides which frequencies are in the sound, and the mouth decides which of them are strong. At 200 Hz the harmonics are 200 Hz apart and trace the formants only roughly. That is one reason why the words of very high singing are hard to understand.

## recap

You built a small speech synthesizer on the **source-filter model**: a buzz of harmonics, shaped by the **formants** of a vowel.

```python
def vowel(name, f0, seconds):
    n = round(seconds * sr)
    t = np.arange(n) / sr
    wave = np.zeros(n)
    for f in np.arange(f0, sr / 2, f0):
        wave += gain(f, formants[name]) * np.sin(2 * np.pi * f * t)
    return wave / np.abs(wave).max()
```

The pitch and the vowel are separate controls: `f0` sets the harmonics, and the formants set which of them are strong. That is why you can sing one vowel on many notes, and say many vowels on one note.

Much is missing for real speech: consonants, many of which are noise or short bursts, more formants, smooth passages between the sounds, and a pitch that moves as in the lesson on pitch. Synthesizers that added all of this with rules written by hand gave computers their voices in the 1980s.

A modern text-to-speech system learns the rules from recordings. It usually has three stages:

- The text becomes a sequence of **phonemes**, the sounds of the language, or of tokens.
- An **acoustic model**, a neural network, predicts a mel spectrogram from them: which frequencies are strong at which moment. It decides the durations, the pitch and the formants.
- A **vocoder**, a second network, turns the mel spectrogram into samples.

This lesson was a tiny, rule-based version of the last two: your table of formants and your plan of durations stood in for the acoustic model, and the sum of sines for the vocoder. Newer systems merge the stages, or let a language model predict audio tokens directly.

That closes the track. You found speech in a recording, measured its pitch, spotted a word, decoded the output of a recognizer, scored a transcript and made a vowel.

Next: the track "Is the model any good?" takes the question of the word error rate further: how to measure any model, with baselines, precision and recall, and evals for language models.
