"""Generate the original Precision Works loop; no samples or external recordings."""
import array
import math
import pathlib
import random
import subprocess
import wave

root = pathlib.Path(__file__).resolve().parent.parent / 'assets/audio'
root.mkdir(exist_ok=True)

sr = 24000
beat = 0.6
bars = 12
n = round(bars * 4 * beat * sr)
out = [0.0] * n
rng = random.Random(918)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def note(start, duration, midi, amp, kind):
    k = round(start * sr)
    length = round(duration * sr)
    f = hz(midi)
    for i in range(length):
        t = i / sr
        phase = 2 * math.pi * f * t
        if kind == 'pad':
            env = min(1, t / 0.16, max(0, (duration - t) / 0.2))
            v = 0.7 * math.sin(phase) + 0.19 * math.sin(phase * 2) + 0.11 * math.sin(phase * 3)
        elif kind == 'bass':
            env = min(1, t / 0.018) * math.exp(-t * 3.3) * min(1, max(0, (duration - t) / 0.05))
            v = 0.8 * math.sin(phase) + 0.2 * math.sin(phase * 2)
        else:
            env = min(1, t / 0.008) * math.exp(-t * 6) * min(1, max(0, (duration - t) / 0.04))
            v = 0.65 * math.sin(phase) + 0.23 * math.sin(phase * 2.002) + 0.12 * math.sin(phase * 3.01)
        out[(k + i) % n] += amp * env * v


# Soft mechanical downtempo in D minor: distinct from the other games' soundtracks.
chords = [
    [50, 57, 65],
    [46, 53, 62],
    [53, 60, 69],
    [48, 55, 64],
    [50, 57, 65],
    [43, 50, 58],
    [46, 53, 62],
    [45, 52, 61],
    [50, 57, 65],
    [46, 53, 62],
    [43, 50, 58],
    [45, 52, 61],
]

for bar, ch in enumerate(chords):
    t = bar * 4 * beat
    for m in ch:
        note(t, 4 * beat, m, 0.027, 'pad')
    for step in [0, 2]:
        note(t + step * beat, 1.1, ch[0] - 12, 0.085, 'bass')
    for step, m in [
        (0.5, ch[1] + 12),
        (1.5, ch[2]),
        (2.5, ch[0] + 24),
        (3.5, ch[1] + 12),
    ]:
        note(t + step * beat, 0.28, m, 0.048, 'pluck')
    for step in range(8):
        k = round((t + step * beat / 2) * sr)
        for j in range(round(0.045 * sr)):
            tt = j / sr
            out[(k + j) % n] += (
                (rng.random() * 2 - 1)
                * math.exp(-tt * 100)
                * min(1, tt / 0.001)
                * (0.016 if step % 2 == 0 else 0.009)
            )

peak = max(abs(x) for x in out)
samples = array.array('h', (round(x / peak * 0.76 * 32767) for x in out))

# short fades remove any discontinuity from the loop boundary.
for j in range(240):
    samples[j] = int(samples[j] * j / 240)
    samples[-j - 1] = int(samples[-j - 1] * j / 240)

wav = root / 'precision-loop.wav'
with wave.open(str(wav), 'wb') as f:
    f.setnchannels(1)
    f.setsampwidth(2)
    f.setframerate(sr)
    f.writeframes(samples.tobytes())

for ext, opts in [
    ('ogg', ['-c:a', 'libvorbis', '-q:a', '3']),
    ('mp3', ['-c:a', 'libmp3lame', '-b:a', '64k']),
]:
    subprocess.run(
        [
            'ffmpeg',
            '-hide_banner',
            '-loglevel',
            'error',
            '-y',
            '-i',
            str(wav),
            *opts,
            str(root / f'precision-loop.{ext}'),
        ],
        check=True,
    )

wav.unlink()
