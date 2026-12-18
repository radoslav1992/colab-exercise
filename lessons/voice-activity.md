---
title: Is anybody speaking?
summary: Find the parts of a recording that hold speech from the loudness of its frames, and bridge the short gaps inside a word.
minutes: 11
level: Intermediate
concepts: voice activity detection, energy, decibels, threshold, segments, hangover
---

Most of a recording is not speech. People pause between sentences, wait for an answer, or have not started yet. A speech system first has to find out where somebody is speaking. This task is called **voice activity detection**, or VAD for short.

The simplest detector uses one fact: speech is louder than the background. In this lesson you build it. You measure the level of every frame in decibels, as in the lesson on frames and energy, let the detector find its own threshold, turn the result into segments with a start and an end, and repair a typical mistake of the method.

The recording is synthetic: two seconds of quiet noise at 8000 samples per second, with three bursts of tones that stand in for speech. The first burst is one "word". The second and third are one word too, with a short silence inside it. Real words have such silences: for a "p" or a "t" the mouth closes for a moment. The setup also has `frame_signal` from the lesson on frames, which cuts a signal into frames: here 25 ms long, a new one every 10 ms.

```python setup
import numpy as np

sr = 8000                  # samples per second
frame_len, hop = 200, 80   # frames of 25 ms, a new one every 10 ms

rng = np.random.default_rng(0)
n = 2 * sr
t = np.arange(n) / sr
signal = 0.01 * rng.normal(size=n)   # two seconds of quiet background noise

# The "speech": (start in seconds, end in seconds, pitch in Hz).
# The second and third burst are one word with a silence of 80 ms inside it.
bursts = [(0.30, 0.70, 120), (1.00, 1.24, 180), (1.32, 1.60, 180)]
for start, end, f0 in bursts:
    i, j = round(start * sr), round(end * sr)
    for k, amp in [(1, 0.3), (2, 0.2), (3, 0.1)]:
        signal[i:j] += amp * np.sin(2 * np.pi * k * f0 * t[i:j])

def frame_signal(x, frame_len, hop):
    """Cut a signal into frames: one row per frame."""
    n_frames = 1 + (len(x) - frame_len) // hop
    return np.stack([x[i * hop:i * hop + frame_len] for i in range(n_frames)])
```

## step: level

A detector does not judge single samples: one sample says nothing about loudness. It judges frames, and you know the measure. The **energy** of a frame is the mean of its squared samples. Its square root is the RMS, and the level of the frame in decibels is `20 * np.log10(rms)`.

`frames` has one row per frame. Compute `rms`, one number for each frame: square with `** 2`, take the mean of every row with `.mean(axis=1)`, then `np.sqrt`. From it compute `db`, the level of each frame in decibels.

```python starter
frames = frame_signal(signal, frame_len, hop)
rms = ...
db = ...
print(frames.shape)
print(db[::10].round(1))
```

```python solution
frames = frame_signal(signal, frame_len, hop)
rms = np.sqrt((frames ** 2).mean(axis=1))
db = 20 * np.log10(rms)
print(frames.shape)
print(db[::10].round(1))
```

```python check
_need("rms", "db")
_frames = np.stack([signal[_i * 80:_i * 80 + 200] for _i in range(1 + (len(signal) - 200) // 80)])
_rms = np.sqrt((_frames ** 2).mean(axis=1))
assert isinstance(rms, np.ndarray), "`rms` should be a NumPy array: `np.sqrt((frames ** 2).mean(axis=1))`."
assert rms.shape == (len(_frames),), "`rms` should hold one number for each of the 198 frames. `.mean(axis=1)` takes the mean of every row; `.mean()` alone gives one number for everything."
assert not np.allclose(rms, (_frames ** 2).mean(axis=1)), "That is the energy, the mean of the squares. The RMS is its square root: `np.sqrt((frames ** 2).mean(axis=1))`."
assert not np.allclose(rms, np.abs(_frames).mean(axis=1)), "Square the samples before taking the mean: `np.sqrt((frames ** 2).mean(axis=1))`."
assert np.allclose(rms, _rms), "`rms` should be the root of the mean of the squared samples of each frame: `np.sqrt((frames ** 2).mean(axis=1))`."
assert isinstance(db, np.ndarray) and db.shape == _rms.shape, "`db` should hold one level for each of the 198 frames: `20 * np.log10(rms)`."
assert not np.allclose(db, 10 * np.log10(_rms), atol=1e-3), "For an amplitude such as the RMS the factor is 20, not 10: `20 * np.log10(rms)`."
assert not np.allclose(db, 20 * np.log(_rms), atol=1e-3), "`np.log` is the natural logarithm. Decibels use base 10: `20 * np.log10(rms)`."
assert np.allclose(db, 20 * np.log10(_rms), atol=1e-3), "`db` should be the level of each frame in decibels: `db = 20 * np.log10(rms)`."
```

- hint: From the inside out: `frames ** 2`, then `.mean(axis=1)`, then `np.sqrt(...)`. The level is 20 times `np.log10` of the result.
- hint: `rms = np.sqrt((frames ** 2).mean(axis=1))` and `db = 20 * np.log10(rms)`

> success: 198 frames, and every tenth level is printed. The values come in two groups: about -40 dB where there is only noise and about -11.5 dB inside a burst. That is a gap of about 29 dB: the bursts are about 27 times as strong as the noise. The one value in between, -18.1 dB, is a frame that lies partly inside a burst.

## step: threshold

With two groups so far apart, a single line between them is enough. A frame whose level is above the **threshold** counts as speech.

In the lesson on frames you chose the threshold yourself, after looking at the levels. A detector has nobody to look for it, and the right line depends on the recording: a noisy street needs a higher threshold than a quiet room. So the detector measures the noise. A common trick is to use a part of the recording that is known to be silent. Here that is the beginning: the mean level of the first ten frames is `noise_db`.

Set `threshold` 15 dB above it, which is between five and six times the strength of the noise. Then compute `is_speech`: an array with `True` for every frame whose level is above the threshold.

The starter prints the result as a row of characters, one per frame and one line per second: `#` for speech, `.` for silence.

```python starter
noise_db = db[:10].mean()
threshold = ...
is_speech = ...

row = "".join("#" if s else "." for s in is_speech)
print("noise:", round(noise_db, 1), "dB   threshold:", round(threshold, 1), "dB")
print(row[:100])
print(row[100:])
```

```python solution
noise_db = db[:10].mean()
threshold = noise_db + 15
is_speech = db > threshold

row = "".join("#" if s else "." for s in is_speech)
print("noise:", round(noise_db, 1), "dB   threshold:", round(threshold, 1), "dB")
print(row[:100])
print(row[100:])
```

```python check
_need("threshold", "is_speech")
_frames = np.stack([signal[_i * 80:_i * 80 + 200] for _i in range(1 + (len(signal) - 200) // 80)])
_db = 20 * np.log10(np.sqrt((_frames ** 2).mean(axis=1)))
_thr = _db[:10].mean() + 15
assert isinstance(threshold, (int, float, np.integer, np.floating)), "`threshold` should be one number: `noise_db + 15`."
assert abs(float(threshold) - _thr) < 1e-3, "`threshold` should be 15 dB above the noise level, about -25.2 dB: `threshold = noise_db + 15`."
assert isinstance(is_speech, (np.ndarray, list)) and np.shape(is_speech) == _db.shape, "`is_speech` should have one entry for each of the 198 frames: `db > threshold`."
assert np.asarray(is_speech).dtype == bool, "`is_speech` should hold `True` and `False`. A comparison gives that: `db > threshold`."
assert not np.array_equal(np.asarray(is_speech), _db < _thr), "That marks the quiet frames. Speech is above the threshold: `db > threshold`."
assert np.array_equal(np.asarray(is_speech), _db > _thr), "`is_speech` should be `True` where the level is above the threshold: `is_speech = db > threshold`."
```

- hint: Adding 15 to a number of decibels puts the line 15 dB higher. Comparing an array with a number gives an array of `True` and `False`.
- hint: `threshold = noise_db + 15` and `is_speech = db > threshold`

> success: The noise is at -40.2 dB and the threshold at -25.2 dB. The row shows three blocks of `#`: the three bursts, 98 frames of 198.

## step: segments

A row of 198 answers is not what the next program wants. It wants **segments**: "speech from here to there". A segment is a run of `True` values, written as a pair `(start, end)` of frame numbers. As in a slice, `end` is the first frame after the run, so the run `True, True, True` at frames 4, 5 and 6 is `(4, 7)`.

`find_segments` walks along the flags and remembers in `start` where the current run began. `None` means that it is not inside a run. Two lines are missing: what to remember when a run begins at frame `i`, and what to append when a run has just ended at frame `i`.

```python starter
def find_segments(flags):
    """Every run of True as a pair (first frame, frame after the last)."""
    found = []
    start = None
    for i, flag in enumerate(flags):
        if flag and start is None:
            start = ...            # a run begins at frame i
        elif not flag and start is not None:
            found.append(...)      # the run ended just before frame i
            start = None
    if start is not None:          # a run that lasts until the end
        found.append((start, len(flags)))
    return found

segments = find_segments(is_speech)
print(segments)
```

```python solution
def find_segments(flags):
    """Every run of True as a pair (first frame, frame after the last)."""
    found = []
    start = None
    for i, flag in enumerate(flags):
        if flag and start is None:
            start = i              # a run begins at frame i
        elif not flag and start is not None:
            found.append((start, i))   # the run ended just before frame i
            start = None
    if start is not None:          # a run that lasts until the end
        found.append((start, len(flags)))
    return found

segments = find_segments(is_speech)
print(segments)
```

```python check
_need("find_segments", "segments")
assert callable(find_segments), "`find_segments` should be a function: `def find_segments(flags):`."
_t = find_segments([False, True, True, False, True])
assert isinstance(_t, list), "`find_segments` should return the list `found`. Keep the last line: `return found`."
assert all(isinstance(_s, (tuple, list)) and len(_s) == 2 for _s in _t), "Each segment should be a pair of frame numbers. Append a tuple: `found.append((start, i))`."
_t = [tuple(_s) for _s in _t]
assert _t != [(1, 2), (4, 5)], "The end of a segment is the frame after its last frame, as in a slice. The run ended just before frame `i`: `found.append((start, i))`."
assert _t == [(1, 3), (4, 5)], f"`find_segments([False, True, True, False, True])` should be [(1, 3), (4, 5)], not {_t}. A run begins with `start = i` and ends with `found.append((start, i))`."
assert find_segments([False, False]) == [], "Without any `True` there is no segment: `find_segments([False, False])` should be an empty list."
assert [tuple(_s) for _s in find_segments([True, False, True, True, True, False])] == [(0, 1), (2, 5)], "`find_segments([True, False, True, True, True, False])` should be [(0, 1), (2, 5)]. Use `start = i` and `found.append((start, i))`."
_frames = np.stack([signal[_i * 80:_i * 80 + 200] for _i in range(1 + (len(signal) - 200) // 80)])
_db = 20 * np.log10(np.sqrt((_frames ** 2).mean(axis=1)))
_flags = [bool(_f) for _f in _db > _db[:10].mean() + 15]
_edges = [_i for _i in range(len(_flags) + 1) if (_i > 0 and _flags[_i - 1]) != (_i < len(_flags) and _flags[_i])]
_expected = list(zip(_edges[0::2], _edges[1::2]))
assert isinstance(segments, list) and [tuple(_s) for _s in segments] == _expected, "`segments` should be the runs of `True` in `is_speech`: `segments = find_segments(is_speech)`."
```

- hint: When a run begins, remember the frame you are at. When it has ended, the pair is the remembered start and the frame you are at now.
- hint: `start = i` where the run begins, and `found.append((start, i))` where it has ended.

> success: Three segments: frames 28 to 70, 98 to 124 and 130 to 160. Between the last two there are only 6 frames.

## step: seconds

Frame numbers mean nothing to somebody who wants to cut the recording. Give the segments in seconds.

Frame `i` begins at sample `i * hop`, and a sample number divided by the sample rate is a time in seconds. So frame `i` begins at `i * hop / sr` seconds. Write `to_seconds(segs)`: it turns every pair of frame numbers into a pair of times.

```python starter
def to_seconds(segs):
    return [... for start, end in segs]

for start, end in to_seconds(segments):
    print(f"{start:.2f} s to {end:.2f} s")
```

```python solution
def to_seconds(segs):
    return [(start * hop / sr, end * hop / sr) for start, end in segs]

for start, end in to_seconds(segments):
    print(f"{start:.2f} s to {end:.2f} s")
```

```python check
_need("to_seconds")
assert callable(to_seconds), "`to_seconds` should be a function: `def to_seconds(segs):`."
_s = to_seconds([(0, 100), (150, 175)])
assert isinstance(_s, list) and len(_s) == 2, "`to_seconds` should return a list with one pair of times for each segment."
assert all(isinstance(_p, (tuple, list)) and len(_p) == 2 for _p in _s), "Each entry should be a pair of times: `(start * hop / sr, end * hop / sr)`."
assert not np.allclose(_s, [(0, 100 / 8000), (150 / 8000, 175 / 8000)]), "A frame number is not a sample number. Frame `i` begins at sample `i * hop`: `start * hop / sr`."
assert not np.allclose(_s, [(0, 2.5), (3.75, 4.375)]), "Frames begin every `hop` samples, not every `frame_len` samples: `start * hop / sr`."
assert not np.allclose(_s, [(0, 8000), (12000, 14000)]), "Those are sample numbers. Divide by the sample rate to get seconds: `start * hop / sr`."
assert np.allclose(_s, [(0, 1.0), (1.5, 1.75)]), "Frame 100 begins at 100 * 80 / 8000 = 1 second, so `to_seconds([(0, 100), (150, 175)])` should be [(0.0, 1.0), (1.5, 1.75)]. Use `(start * hop / sr, end * hop / sr)`."
```

- hint: One pair in, one pair out. Each frame number is multiplied by `hop` and divided by `sr`.
- hint: `return [(start * hop / sr, end * hop / sr) for start, end in segs]`

> success: 0.28 s to 0.70 s, 0.98 s to 1.24 s and 1.30 s to 1.60 s. The bursts were placed at 0.30 to 0.70, 1.00 to 1.24 and 1.32 to 1.60, so every edge is right to within one frame. But the detector found three segments, and there were two words.

## step: bridge

The short silence inside the second word cut it in two. A recognizer that gets the two halves separately has a hard time with both.

The repair is to tolerate short gaps. A live system does it with a **hangover**: after the level drops, it goes on saying "speech" for a few more frames, and only gives up if the silence lasts. With the whole recording in hand you can do the same thing afterwards: join two segments when the gap between them is short.

`bridge(segs, max_gap)` builds a new list. For every segment it looks at the last segment already in `merged`. The gap between the two is this segment's `start` minus that segment's end, `merged[-1][1]`. If the gap is at most `max_gap` frames, the last segment is made longer: it keeps its start, `merged[-1][0]`, and gets the new `end`. Otherwise the segment is appended as it is.

Fill in the condition and the longer segment. A pause between words lasts longer than a gap inside a word, so `max_gap` is 10 frames: 100 ms.

```python starter
def bridge(segs, max_gap):
    merged = []
    for start, end in segs:
        if merged and ...:           # the gap to the segment before is short
            merged[-1] = ...         # that segment now reaches to this end
        else:
            merged.append((start, end))
    return merged

max_gap = 10
speech = bridge(segments, max_gap)
for start, end in to_seconds(speech):
    print(f"{start:.2f} s to {end:.2f} s")
```

```python solution
def bridge(segs, max_gap):
    merged = []
    for start, end in segs:
        if merged and start - merged[-1][1] <= max_gap:   # the gap to the segment before is short
            merged[-1] = (merged[-1][0], end)             # that segment now reaches to this end
        else:
            merged.append((start, end))
    return merged

max_gap = 10
speech = bridge(segments, max_gap)
for start, end in to_seconds(speech):
    print(f"{start:.2f} s to {end:.2f} s")
```

```python check
_need("bridge", "speech")
assert callable(bridge), "`bridge` should be a function: `def bridge(segs, max_gap):`."
_b = bridge([(0, 5), (8, 12), (40, 50)], 5)
assert isinstance(_b, list) and all(isinstance(_s, (tuple, list)) and len(_s) == 2 for _s in _b), "`bridge` should return a list of pairs. The longer segment is a pair too: `merged[-1] = (merged[-1][0], end)`."
_b = [tuple(_s) for _s in _b]
assert _b != [(0, 5), (8, 12), (40, 50)], "Nothing was joined. The gap between (0, 5) and (8, 12) is 3 frames, which is at most 5: `if merged and start - merged[-1][1] <= max_gap:`."
assert _b != [(0, 50)], "Everything was joined. The gap between (8, 12) and (40, 50) is 28 frames, more than 5. Compare the gap with `max_gap`: `start - merged[-1][1] <= max_gap`."
assert _b != [(8, 12), (40, 50)] and _b != [(0, 8), (40, 50)], "The joined segment keeps the start of the earlier one and takes the end of the later one: `merged[-1] = (merged[-1][0], end)`."
assert _b == [(0, 12), (40, 50)], f"`bridge([(0, 5), (8, 12), (40, 50)], 5)` should be [(0, 12), (40, 50)], not {_b}. Condition: `start - merged[-1][1] <= max_gap`. Then: `merged[-1] = (merged[-1][0], end)`."
assert [tuple(_s) for _s in bridge([(0, 5), (8, 12)], 3)] == [(0, 12)], "A gap of exactly `max_gap` frames is still bridged: use `<=`, not `<`."
assert [tuple(_s) for _s in bridge([(0, 5), (7, 9), (11, 20), (30, 31)], 2)] == [(0, 20), (30, 31)], "Several short gaps in a row should all be bridged: `bridge([(0, 5), (7, 9), (11, 20), (30, 31)], 2)` should be [(0, 20), (30, 31)]. Measure the gap from `merged[-1][1]`."
assert bridge([], 10) == [], "`bridge([], 10)` should be an empty list. Keep `if merged and` at the start of the condition."
_frames = np.stack([signal[_i * 80:_i * 80 + 200] for _i in range(1 + (len(signal) - 200) // 80)])
_db = 20 * np.log10(np.sqrt((_frames ** 2).mean(axis=1)))
_flags = [bool(_f) for _f in _db > _db[:10].mean() + 15]
_edges = [_i for _i in range(len(_flags) + 1) if (_i > 0 and _flags[_i - 1]) != (_i < len(_flags) and _flags[_i])]
_expected = []
for _a, _e in zip(_edges[0::2], _edges[1::2]):
    if _expected and _a - _expected[-1][1] <= 10:
        _expected[-1] = (_expected[-1][0], _e)
    else:
        _expected.append((_a, _e))
assert isinstance(speech, list) and [tuple(_s) for _s in speech] == _expected, "`speech` should be the segments with gaps of at most 10 frames bridged: `speech = bridge(segments, max_gap)` with `max_gap = 10`."
```

- hint: The gap is where this segment starts minus where the last one in `merged` ends: `start - merged[-1][1]`. It has to be at most `max_gap`.
- hint: `if merged and start - merged[-1][1] <= max_gap:` and then `merged[-1] = (merged[-1][0], end)`

> success: Two segments now, 0.28 s to 0.70 s and 0.98 s to 1.60 s: one for each word. The gap of 6 frames was bridged. The pause of 28 frames between the words was not.

## step: share

One number sums up a recording for a detector: the share of it that is speech. It says how much work the detector saves the programs that come after it.

Count the frames inside the bridged segments: a segment `(start, end)` has `end - start` frames. Divide by the number of all frames, `len(db)`.

```python starter
speech_frames = ...
share = ...
print(speech_frames, "of", len(db), "frames")
print(f"{share:.1%} of the recording is speech")
```

```python solution
speech_frames = sum(end - start for start, end in speech)
share = speech_frames / len(db)
print(speech_frames, "of", len(db), "frames")
print(f"{share:.1%} of the recording is speech")
```

```python check
_need("speech_frames", "share")
_frames = np.stack([signal[_i * 80:_i * 80 + 200] for _i in range(1 + (len(signal) - 200) // 80)])
_db = 20 * np.log10(np.sqrt((_frames ** 2).mean(axis=1)))
_flags = [bool(_f) for _f in _db > _db[:10].mean() + 15]
_edges = [_i for _i in range(len(_flags) + 1) if (_i > 0 and _flags[_i - 1]) != (_i < len(_flags) and _flags[_i])]
_expected = []
for _a, _e in zip(_edges[0::2], _edges[1::2]):
    if _expected and _a - _expected[-1][1] <= 10:
        _expected[-1] = (_expected[-1][0], _e)
    else:
        _expected.append((_a, _e))
_count = sum(_e - _a for _a, _e in _expected)
assert isinstance(speech_frames, (int, np.integer)) and not isinstance(speech_frames, bool), "`speech_frames` should be a whole number of frames: `sum(end - start for start, end in speech)`."
assert int(speech_frames) != sum(_flags), "That is the number of frames above the threshold. Count the frames inside the bridged segments instead: `sum(end - start for start, end in speech)`."
assert int(speech_frames) != len(_expected), "That is the number of segments. Add up their lengths: `sum(end - start for start, end in speech)`."
assert int(speech_frames) == _count, f"`speech_frames` should be {_count}: the lengths `end - start` of the segments in `speech`, added up."
assert isinstance(share, (float, np.floating)), "`share` should be a number between 0 and 1: `speech_frames / len(db)`."
assert abs(float(share) - _count / len(_db)) < 1e-9, "`share` should be the speech frames divided by all the frames: `share = speech_frames / len(db)`."
```

- hint: `end - start` is the number of frames of one segment. `sum(...)` over all the segments in `speech` adds them up.
- hint: `speech_frames = sum(end - start for start, end in speech)` and `share = speech_frames / len(db)`

> success: 104 of 198 frames: 52.5% of the recording is speech. A recognizer that only gets these frames has about half the work, and nothing to misread in the silence.

## recap

You built a **voice activity detector** from the loudness of the frames:

```python
frames = frame_signal(signal, frame_len, hop)
db = 20 * np.log10(np.sqrt((frames ** 2).mean(axis=1)))
threshold = db[:10].mean() + 15
is_speech = db > threshold
speech = bridge(find_segments(is_speech), max_gap)
```

The level of each frame in decibels, a threshold that the detector sets above the noise it measured, runs of `True` as segments, and short gaps bridged so that a word stays in one piece.

A detector like this sits at the front of most speech systems:

- **Before a recognizer**: only the segments with speech are transcribed. That saves work, and it keeps the recognizer from writing words for a stretch of silence.
- **In calls**: while you are silent, a phone sends little or nothing, which saves bandwidth and battery. Each side of a conversation is silent for roughly half of the time.
- **In voice assistants**: the detector decides when you have finished speaking, so that the assistant knows when to answer.

Loudness alone only works when the speech is clearly louder than everything else. Music, traffic or a slamming door are loud too, and a quiet "f" or "s" at the end of a word can lie below the threshold. Many detectors in use today are therefore small neural networks that read features such as the log-mel features and learn what speech looks like. The parts around the network are the ones you wrote: a decision per frame, a hangover, segments.

Next: speech has been found. How high is the voice? The next lesson measures its pitch.
