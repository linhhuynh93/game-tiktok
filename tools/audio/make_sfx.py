"""Synthesizes the game's sound effects (no samples, stdlib only) into unity/Assets/_Game/Audio/Sfx.

  python3 tools/audio/make_sfx.py

Tweak the recipes below and re-run; Unity re-imports the WAVs.
"""
import math, os, random, struct, wave

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "../../unity/Assets/_Game/Audio/Sfx")
random.seed(7)


def silence(sec):
    return [0.0] * int(sec * SR)


def mix(*tracks):
    n = max(len(t) for t in tracks)
    out = [0.0] * n
    for t in tracks:
        for i, v in enumerate(t):
            out[i] += v
    return out


def at(sec, track):
    return silence(sec) + track


def env(n, attack, decay_sec):
    a = max(1, int(attack * SR))
    return [(i / a if i < a else 1.0) * math.exp(-(i / SR) / decay_sec) for i in range(n)]


def tone(freq, sec, decay, amp=1.0, wave_="sine", attack=0.004, f_end=None, vibrato=0.0):
    n = int(sec * SR)
    e = env(n, attack, decay)
    out, ph = [], 0.0
    for i in range(n):
        t = i / n
        f = freq if f_end is None else freq * (f_end / freq) ** t
        f *= 1 + vibrato * math.sin(2 * math.pi * 5.5 * i / SR)
        ph += 2 * math.pi * f / SR
        if wave_ == "sine":
            v = math.sin(ph)
        elif wave_ == "tri":
            v = 2 / math.pi * math.asin(math.sin(ph))
        elif wave_ == "saw":
            v = ((ph / math.pi) % 2) - 1
        else:  # soft square
            v = math.tanh(3 * math.sin(ph))
        out.append(v * e[i] * amp)
    return out


def noise(sec, decay, amp=1.0, attack=0.002):
    n = int(sec * SR)
    e = env(n, attack, decay)
    return [random.uniform(-1, 1) * e[i] * amp for i in range(n)]


def lowpass(x, cutoff, cutoff_end=None):
    out, y = [], 0.0
    for i, v in enumerate(x):
        c = cutoff if cutoff_end is None else cutoff * (cutoff_end / cutoff) ** (i / len(x))
        a = 1 - math.exp(-2 * math.pi * c / SR)
        y += a * (v - y)
        out.append(y)
    return out


def highpass(x, cutoff):
    lp = lowpass(x, cutoff)
    return [a - b for a, b in zip(x, lp)]


def bell(freq, sec, decay, amp):
    # a few inharmonic partials = glassy chime
    return mix(tone(freq, sec, decay, amp), tone(freq * 2.76, sec, decay * 0.5, amp * 0.35), tone(freq * 5.4, sec, decay * 0.25, amp * 0.15))


def note(n):  # MIDI note -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)


def write(name, x, peak=0.89):
    m = max(1e-6, max(abs(v) for v in x))
    x = [v / m * peak for v in x]
    fade = int(0.005 * SR)
    for i in range(min(fade, len(x))):
        x[-1 - i] *= i / fade
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(v * 32767)) for v in x))
    print(f"{name}.wav {len(x) / SR:.2f}s")


# Flick: finger snap click + short airy whoosh.
write("flick", mix(
    highpass(noise(0.03, 0.006, 1.0), 2500),
    tone(1800, 0.04, 0.01, 0.4, f_end=900),
    at(0.01, lowpass(highpass(noise(0.25, 0.08, 0.5, attack=0.03), 600), 5000, 1200)),
))

# Slam: giant palm on a wooden table: deep thump + wood body + table rattle.
write("slam", mix(
    tone(75, 0.6, 0.18, 1.0, f_end=38, attack=0.001),
    lowpass(noise(0.35, 0.06, 0.9, attack=0.001), 900, 200),
    tone(185, 0.4, 0.09, 0.45, attack=0.001),
    at(0.05, highpass(noise(0.3, 0.07, 0.12), 3000)),
))

# Pinch: little "pop" as the soldier is plucked.
write("pinch", mix(tone(380, 0.09, 0.03, 1.0, f_end=980), highpass(noise(0.02, 0.004, 0.25), 3000)))

# Capture: sparkly arpeggio (soldier joins the castle).
write("capture", mix(*[at(i * 0.07, bell(note(n), 0.7, 0.25, 0.6)) for i, n in enumerate([84, 88, 91, 96])]))

# Gift: two-note coin chime.
write("gift", mix(at(0.0, bell(note(83), 0.5, 0.18, 0.7)), at(0.08, bell(note(88), 0.8, 0.3, 0.8))))

# Big gift: rising fanfare chord + shimmer.
write("gift_big", mix(
    *[at(i * 0.08, tone(note(n), 1.2, 0.45, 0.45, "tri", attack=0.01)) for i, n in enumerate([72, 76, 79, 84])],
    *[at(0.3 + i * 0.05, bell(note(n), 0.6, 0.2, 0.25)) for i, n in enumerate([96, 100, 103, 108, 103, 108])],
))

# Wave start: war horn (two notes).
def horn(f, sec):
    return lowpass(tone(f, sec, sec * 1.5, 0.8, "saw", attack=0.08, vibrato=0.006), 1400)
write("wave", mix(horn(note(50), 0.45), at(0.42, horn(note(55), 0.9))))

# Streamer wins: ascending fanfare.
write("win", mix(*[at(i * 0.13, tone(note(n), 0.5 if i < 3 else 1.1, 0.3 if i < 3 else 0.6, 0.6, "square", attack=0.01))
                   for i, n in enumerate([72, 76, 79, 84])]))

# Chat wins (castle falls): sad descending trombone.
write("lose", lowpass(mix(*[at(i * 0.38, tone(note(n), 0.45 if i < 3 else 1.2, 0.5, 0.7, "saw", attack=0.03, vibrato=0.01 if i == 3 else 0.004))
                            for i, n in enumerate([55, 54, 53, 52])]), 1800))

# Castle hit: dull stone knock.
write("castle_hit", mix(tone(130, 0.18, 0.05, 0.8, f_end=90, attack=0.001), lowpass(noise(0.12, 0.025, 0.7, attack=0.001), 1600)))


# ---- comedy layer (FunFx) ----

def wobble(f0, f1, sec, rate, depth, decay, amp=1.0, attack=0.005):
    """Sine gliding f0 -> f1 with a fast wobble (cartoon spring / slide whistle)."""
    n = int(sec * SR)
    e = env(n, attack, decay)
    out, ph = [], 0.0
    for i in range(n):
        t = i / n
        f = f0 * (f1 / f0) ** t
        f *= 1 + depth * math.sin(2 * math.pi * rate * i / SR)
        ph += 2 * math.pi * f / SR
        out.append(math.sin(ph) * e[i] * amp)
    return out


# Whee: slide whistle up then down (a soldier flying away).
write("whee", mix(wobble(700, 1700, 0.28, 7, 0.02, 0.5, 0.8), at(0.26, wobble(1700, 520, 0.5, 7, 0.025, 0.45, 0.8))), peak=0.7)

# Boing: wobbly spring as a flying soldier lands.
write("boing", mix(wobble(190, 150, 0.45, 19, 0.18, 0.18, 1.0), at(0.0, tone(95, 0.12, 0.04, 0.5, f_end=70))), peak=0.8)

# Bubble pop: a viewer's comment pops up over their soldier.
write("pop", mix(tone(520, 0.07, 0.025, 1.0, f_end=1300)), peak=0.5)

# Record: short "ta-da!" for a new flying-distance record.
write("record", mix(at(0.0, tone(note(79), 0.14, 0.08, 0.6, "square", attack=0.005)),
                    at(0.13, tone(note(84), 0.6, 0.35, 0.6, "square", attack=0.005)),
                    *[at(0.15 + i * 0.04, bell(note(n), 0.5, 0.2, 0.25)) for i, n in enumerate([96, 100, 103])]))
