"""Synthesizes the looping background music in two synced layers (stdlib only):

  music_base.wav   plucked lute arpeggios + bass + recorder melody (lobby and battle)
  music_drums.wav  drums + driving bass (faded in during battle)

  python3 tools/audio/make_music.py

D minor, 112 BPM, 16 bars (~34 s). Note tails past the end wrap to the start so the loop is seamless.
"""
import math, os, random, struct, wave

SR = 32000
BPM = 112
BEAT = 60.0 / BPM
BARS = 16
LEN = int(round(BARS * 4 * BEAT * SR))
OUT = os.path.join(os.path.dirname(__file__), "../../unity/Assets/_Game/Audio/Music")
random.seed(3)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def add(buf, start_beat, samples, gain=1.0):
    s = int(round(start_beat * BEAT * SR))
    for i, v in enumerate(samples):
        buf[(s + i) % LEN] += v * gain  # wrap = seamless loop


def pluck(m, dur, bright=0.5):
    """Karplus-Strong string: a lute-ish pluck."""
    f = hz(m)
    n = max(2, int(SR / f))
    ring = [random.uniform(-1, 1) for _ in range(n)]
    # soften the excitation (less bright = rounder)
    for _ in range(int(3 * (1 - bright)) + 1):
        ring = [(ring[i] + ring[i - 1]) * 0.5 for i in range(n)]
    out, decay = [], 0.996
    total = int(dur * SR)
    for i in range(total):
        a, b = ring[i % n], ring[(i + 1) % n]
        v = (a + b) * 0.5 * decay
        ring[i % n] = v
        rel = 1.0 if i < total - 400 else (total - i) / 400
        out.append(v * rel)
    return out


def flute(m, dur):
    f = hz(m)
    total = int(dur * SR)
    out, ph = [], 0.0
    for i in range(total):
        t = i / SR
        att = min(1.0, t / 0.05)
        rel = min(1.0, (dur - t) / 0.08)
        vib = 1 + (0.006 * math.sin(2 * math.pi * 5.2 * t) if t > 0.15 else 0)
        ph += 2 * math.pi * f * vib / SR
        v = math.sin(ph) + 0.25 * math.sin(2 * ph) + 0.08 * math.sin(3 * ph) + random.uniform(-0.04, 0.04)
        out.append(v * att * max(0.0, rel) * (0.85 + 0.15 * math.exp(-t * 3)))
    return out


def bass(m, dur, soft=True):
    f = hz(m)
    total = int(dur * SR)
    out, ph = [], 0.0
    for i in range(total):
        t = i / SR
        ph += 2 * math.pi * f / SR
        tri = 2 / math.pi * math.asin(math.sin(ph))
        v = tri if soft else math.tanh(2.2 * math.sin(ph))
        env = min(1.0, t / 0.01) * math.exp(-t * (1.2 if soft else 3.5)) * min(1.0, (dur - t) / 0.03)
        out.append(v * max(0.0, env))
    return out


def kick():
    out, ph = [], 0.0
    for i in range(int(0.35 * SR)):
        t = i / SR
        f = 45 + 90 * math.exp(-t * 30)
        ph += 2 * math.pi * f / SR
        out.append(math.sin(ph) * math.exp(-t * 9))
    return out


def snare():
    out, ph, lp = [], 0.0, 0.0
    for i in range(int(0.25 * SR)):
        t = i / SR
        ph += 2 * math.pi * 190 / SR
        n = random.uniform(-1, 1)
        lp += 0.35 * (n - lp)
        out.append((0.45 * math.sin(ph) * math.exp(-t * 25) + 0.8 * (n - lp) * math.exp(-t * 16)))
    return out


def shaker(level=1.0):
    out, lp = [], 0.0
    for i in range(int(0.07 * SR)):
        t = i / SR
        n = random.uniform(-1, 1)
        lp += 0.5 * (n - lp)
        out.append((n - lp) * min(1.0, t / 0.008) * math.exp(-t * 60) * level)
    return out


def tom(m):
    out, ph = [], 0.0
    for i in range(int(0.4 * SR)):
        t = i / SR
        ph += 2 * math.pi * hz(m) * (1 + 0.5 * math.exp(-t * 20)) / SR
        out.append(math.sin(ph) * math.exp(-t * 7))
    return out


# --- harmony: one chord per bar (root MIDI, chord tones for arpeggio) ---
CHORDS = {
    "Dm": (38, [62, 65, 69]), "C": (36, [60, 64, 67]), "Bb": (34, [58, 62, 65]),
    "A": (33, [57, 61, 64]), "F": (41, [60, 65, 69]), "Gm": (31, [58, 62, 67]),
}
PROG = ["Dm", "C", "Bb", "A", "Dm", "F", "C", "A",
        "Dm", "C", "Bb", "A", "Gm", "Bb", "A", "A"]

# melody (beat offset in bar, MIDI, length in beats); None bars = rest
MEL_A = [
    [(0, 69, 1), (1, 74, 1), (2, 77, .5), (2.5, 76, .5), (3, 74, 1)],
    [(0, 76, 1), (1, 79, 1), (2, 76, .5), (2.5, 74, .5), (3, 72, 1)],
    [(0, 74, 1), (1, 77, 1), (2, 74, .5), (2.5, 72, .5), (3, 70, 1)],
    [(0, 73, 2), (2, 76, 1), (3, 69, 1)],
    [(0, 69, 1), (1, 74, 1), (2, 77, .5), (2.5, 79, .5), (3, 81, 1)],
    [(0, 81, 1), (1, 77, 1), (2, 72, 2)],
    [(0, 76, 1), (1, 79, .5), (1.5, 77, .5), (2, 76, 1), (3, 74, 1)],
    [(0, 73, 1), (1, 76, 1), (2, 69, 2)],
]
MEL_B = [  # second half: higher, sparser answer phrase
    [(0, 81, 1.5), (1.5, 79, .5), (2, 77, 2)],
    [(0, 79, 1.5), (1.5, 77, .5), (2, 76, 2)],
    [(0, 77, 1), (1, 74, 1), (2, 70, 1), (3, 74, 1)],
    [(0, 76, 3), (3, 73, 1)],
    [(0, 74, 1), (1, 70, 1), (2, 67, 1), (3, 70, 1)],
    [(0, 74, 1), (1, 77, 1), (2, 74, .5), (2.5, 72, .5), (3, 70, 1)],
    [(0, 69, 1), (1, 73, 1), (2, 76, 1), (3, 79, 1)],
    [(0, 81, 1), (1, 79, .5), (1.5, 76, .5), (2, 73, 2)],
]
ARP = [0, 1, 2, 1, 0 + 3, 2, 1, 2]  # index into chord tones; 3 = root an octave up

base = [0.0] * LEN
drums = [0.0] * LEN

for bar, name in enumerate(PROG):
    root, tones = CHORDS[name]
    b0 = bar * 4
    # lute arpeggio in eighths
    for k, idx in enumerate(ARP):
        m = tones[idx] if idx < 3 else tones[0] + 12
        add(base, b0 + k * 0.5, pluck(m, BEAT * 1.6, bright=0.55 if k % 2 == 0 else 0.4), 0.30 if k % 2 == 0 else 0.22)
    # soft bass: beats 1 and 3
    add(base, b0, bass(root + 12, BEAT * 2), 0.42)
    add(base, b0 + 2, bass(root + 12 + (7 if bar % 2 else 0), BEAT * 2), 0.34)
    # melody
    mel = (MEL_A + MEL_B)[bar]
    for off, m, ln in mel:
        add(base, b0 + off, flute(m, ln * BEAT * 0.95), 0.20)

    # --- drum layer ---
    add(drums, b0, kick(), 0.85)
    add(drums, b0 + 2, kick(), 0.75)
    add(drums, b0 + 2.5, kick(), 0.5)
    add(drums, b0 + 1, snare(), 0.45)
    add(drums, b0 + 3, snare(), 0.45)
    for k in range(8):
        add(drums, b0 + k * 0.5, shaker(1.0 if k % 2 else 0.55), 0.22)
    if bar % 4 == 3:  # fill into the next phrase
        for k, m in enumerate([50, 47, 45, 43]):
            add(drums, b0 + 2 + k * 0.5, tom(m), 0.5)
    # driving bass eighths (battle energy)
    for k in range(8):
        add(drums, b0 + k * 0.5, bass(root + 12 + (12 if k in (3, 7) else 0), BEAT * 0.45, soft=False), 0.16)


def write(name, x):
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1.0, min(1.0, v)) * 32767)) for v in x))
    print(f"{name}.wav {len(x) / SR:.1f}s")


# One gain for both layers so base + drums together peak at 0.9 and keep the mix balance.
gain = 0.9 / max(abs(a + b) for a, b in zip(base, drums))
write("music_base", [v * gain for v in base])
write("music_drums", [v * gain for v in drums])
