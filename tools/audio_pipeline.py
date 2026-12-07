#!/usr/bin/env python3
"""Qi Hustle ($0) Procedural Audio Synthesis & Export Pipeline.

Synthesizes 6 seamless loopable BGM tracks (-16 dBFS) and 20 tactile SFX clips
(-10 dBFS) using pure numpy + pydub + ffmpeg (zero paid APIs or copyrighted
assets), exporting both .webm (Opus) and .mp3 under public/audio/.
"""

from __future__ import annotations

import argparse
import math
import tempfile
from pathlib import Path
from typing import Callable, Dict, List, Tuple

import numpy as np
from pydub import AudioSegment

SAMPLE_RATE = 48000
BGM_TARGET_DBFS = -17.0
SFX_TARGET_DBFS = -14.0

BGM_IDS: Tuple[str, ...] = (
    "bgm_title",
    "bgm_shop_day",
    "bgm_fever_shaker",
    "bgm_boss_day7",
    "bgm_night_endless",
    "bgm_gacha",
)

SFX_IDS: Tuple[str, ...] = (
    "sfx_shutter_open",
    "sfx_ui_click",
    "sfx_item_pickup",
    "sfx_item_drop",
    "sfx_merge_pop",
    "sfx_joker_trigger",
    "sfx_dark_recipe",
    "sfx_web_break",
    "sfx_ice_crack",
    "sfx_thunder_zap",
    "sfx_shaker_shake",
    "sfx_store_chime",
    "sfx_sword_whoosh",
    "sfx_coin_cascade",
    "sfx_char_pop",
    "sfx_char_gasp",
    "sfx_char_petrify",
    "sfx_char_meow",
    "sfx_gacha_crank",
    "sfx_gacha_ssr",
)

# Pentatonic intervals (C major pentatonic: C, D, E, G, A)
PENTA = (0, 2, 4, 7, 9)


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def penta_hz(degree: int, root_midi: int = 60) -> float:
    octave, idx = divmod(degree, len(PENTA))
    return midi_to_hz(root_midi + octave * 12 + PENTA[idx])


def _rng(seed: int) -> np.random.Generator:
    return np.random.default_rng(seed)


# ---------------------------------------------------------------------------
# Normalization & Export Utilities
# ---------------------------------------------------------------------------


def measure_dbfs(samples: np.ndarray) -> float:
    rms = float(np.sqrt(np.mean(np.square(samples, dtype=np.float64)) + 1e-12))
    return 20.0 * math.log10(max(rms, 1e-9))


def normalize_dbfs(
    samples: np.ndarray,
    target_dbfs: float,
    peak_limit: float = 0.84,
) -> np.ndarray:
    """RMS-normalize signal with pure linear peak limiting (zero clipping distortion)."""
    arr = samples.astype(np.float64, copy=True)
    current_db = measure_dbfs(arr)
    gain = 10.0 ** ((target_dbfs - current_db) / 20.0)
    max_abs = float(np.max(np.abs(arr)))
    if max_abs > 1e-9 and max_abs * gain > peak_limit:
        gain = peak_limit / max_abs
    arr *= gain
    return np.clip(arr, -peak_limit, peak_limit).astype(np.float32)


def numpy_to_audio_segment(samples: np.ndarray, sr: int = SAMPLE_RATE) -> AudioSegment:
    arr = np.asarray(samples, dtype=np.float64)
    if arr.ndim == 2 and arr.shape[1] == 2:
        pcm = np.clip(arr * 32767.0, -32767.0, 32767.0).astype(np.int16)
        return AudioSegment(
            pcm.tobytes(),
            frame_rate=sr,
            sample_width=2,
            channels=2,
        )
    pcm = np.clip(arr * 32767.0, -32767.0, 32767.0).astype(np.int16)
    return AudioSegment(
        pcm.tobytes(),
        frame_rate=sr,
        sample_width=2,
        channels=1,
    )


def add_warm_room_stereo(
    mono: np.ndarray,
    width_ms: float = 18.0,
    wet: float = 0.24,
    is_loop: bool = False,
    sr: int = SAMPLE_RATE,
) -> np.ndarray:
    """Turn mono signal into warm wooden-room stereo with lowpassed early reflections."""
    sig = np.asarray(mono, dtype=np.float64)
    if sig.ndim == 2:
        return sig
    n = len(sig)
    if n == 0:
        return np.zeros((0, 2), dtype=np.float64)

    # Gentle moving-average lowpass so reflections feel like warm wood & paper
    warm = np.convolve(sig, np.ones(11, dtype=np.float64) / 11.0, mode="same")
    delay_l = max(1, int((width_ms * 0.62) * 0.001 * sr))
    delay_r = max(1, int(width_ms * 0.001 * sr))
    delay_tail = max(1, int((width_ms * 1.85) * 0.001 * sr))

    if is_loop:
        ref_l = np.roll(warm, delay_l)
        ref_r = np.roll(warm, delay_r)
        tail = np.roll(warm, delay_tail)
    else:
        ref_l = np.pad(warm[:-delay_l], (delay_l, 0)) if delay_l < n else np.zeros(n)
        ref_r = np.pad(warm[:-delay_r], (delay_r, 0)) if delay_r < n else np.zeros(n)
        tail = np.pad(warm[:-delay_tail], (delay_tail, 0)) if delay_tail < n else np.zeros(n)

    left = sig + wet * (0.72 * ref_l - 0.18 * ref_r + 0.35 * tail)
    right = sig + wet * (0.72 * ref_r - 0.18 * ref_l + 0.35 * tail)
    return np.stack([left, right], axis=1)


def export_dual_format(
    samples: np.ndarray,
    out_dir: Path,
    stem: str,
    is_bgm: bool,
) -> Tuple[Path, Path]:
    """Export normalized signal as both .webm (Opus) and .mp3."""
    out_dir.mkdir(parents=True, exist_ok=True)
    seg = numpy_to_audio_segment(samples, SAMPLE_RATE)

    webm_path = out_dir / f"{stem}.webm"
    mp3_path = out_dir / f"{stem}.mp3"

    webm_bitrate = "64k" if is_bgm else "48k"
    mp3_bitrate = "112k" if is_bgm else "96k"

    seg.export(
        str(webm_path),
        format="webm",
        codec="libopus",
        bitrate=webm_bitrate,
        parameters=["-vbr", "on", "-application", "audio"],
    )
    seg.export(
        str(mp3_path),
        format="mp3",
        codec="libmp3lame",
        bitrate=mp3_bitrate,
    )
    return webm_path, mp3_path


# ---------------------------------------------------------------------------
# Instrument & Percussion Synthesis Primitives
# ---------------------------------------------------------------------------


def _place_wrapped(buf: np.ndarray, start_idx: int, clip: np.ndarray) -> None:
    """Add clip into circular loop buffer so tails wrap seamlessly."""
    n = len(buf)
    if n == 0 or len(clip) == 0:
        return
    idx = start_idx % n
    end = idx + len(clip)
    if end <= n:
        buf[idx:end] += clip
    else:
        first = n - idx
        buf[idx:] += clip[:first]
        rem = len(clip) - first
        if rem <= n:
            buf[:rem] += clip[first:]
        else:
            # Clip longer than buffer: wrap in chunks
            pos = first
            while pos < len(clip):
                chunk = min(n, len(clip) - pos)
                buf[:chunk] += clip[pos : pos + chunk]
                pos += chunk


def _place_linear(buf: np.ndarray, start_idx: int, clip: np.ndarray) -> None:
    if start_idx >= len(buf) or len(clip) == 0:
        return
    end = min(len(buf), start_idx + len(clip))
    buf[start_idx:end] += clip[: end - start_idx]


def synth_karplus_plucked(
    freq: float,
    dur: float,
    sr: int = SAMPLE_RATE,
    damping: float = 0.995,
    seed: int = 13,
) -> np.ndarray:
    """Karplus-Strong plucked string with warm smoothed excitation (zero harsh grit)."""
    n = max(1, int(dur * sr))
    period = max(2, int(round(sr / max(freq, 40.0))))
    rng = _rng(seed)
    exc = rng.normal(0.0, 1.0, period)
    kernel = np.array([0.25, 0.5, 0.25])
    for _ in range(5):
        exc = np.convolve(exc, kernel, mode="same")
    ring = exc.copy()
    out = np.zeros(n, dtype=np.float64)
    idx = 0
    for i in range(n):
        nxt = (idx + 1) % period
        val = ring[idx]
        out[i] = val
        ring[idx] = damping * 0.5 * (val + ring[nxt])
        idx = nxt
    t = np.arange(n, dtype=np.float64) / sr
    env = np.minimum(t / 0.005, 1.0) * np.exp(-t / max(dur * 0.72, 0.08))
    return (out * env).astype(np.float64)


def synth_rhodes_chord(freq: float, dur: float, sr: int = SAMPLE_RATE) -> np.ndarray:
    """Warm, mellow Rhodes electric piano tone for cozy lo-fi chords."""
    n = max(1, int(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    env = (1.0 - np.exp(-t / 0.018)) * np.exp(-t / max(dur * 0.65, 0.25))
    bell_atk = np.exp(-t / 0.045)
    sig = (
        0.74 * np.sin(2.0 * np.pi * freq * t)
        + 0.16 * np.sin(2.0 * np.pi * 2.0 * freq * t) * np.exp(-t / 0.35)
        + 0.06 * np.sin(2.0 * np.pi * 4.0 * freq * t) * bell_atk
    )
    return (sig * env * 0.45).astype(np.float64)


def synth_guzheng(freq: float, dur: float, sr: int = SAMPLE_RATE, bright: float = 0.6) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    env = (1.0 - np.exp(-t / 0.004)) * np.exp(-t / (0.18 + 0.25 * (260.0 / max(freq, 100.0))))
    harmonic = (
        0.55 * np.sin(2.0 * np.pi * freq * t)
        + 0.24 * bright * np.sin(2.0 * np.pi * 2.0 * freq * t) * np.exp(-t / 0.14)
        + 0.10 * bright * np.sin(2.0 * np.pi * 3.0 * freq * t) * np.exp(-t / 0.08)
    ) * env
    plucked = synth_karplus_plucked(freq, dur, sr=sr, damping=0.994 + 0.002 * bright, seed=int(freq))
    return (0.58 * harmonic + 0.52 * plucked).astype(np.float64)


def synth_bamboo_flute(
    freq: float,
    dur: float,
    sr: int = SAMPLE_RATE,
    seed: int = 1,
) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    atk = min(0.06, dur * 0.25)
    rel = min(0.08, dur * 0.25)
    env = np.minimum(t / max(atk, 1e-4), 1.0) * np.minimum((dur - t) / max(rel, 1e-4), 1.0)
    env = np.clip(env, 0.0, 1.0)
    vib = 1.0 + 0.006 * np.sin(2.0 * np.pi * 5.2 * t) * np.clip((t - 0.08) / 0.12, 0.0, 1.0)
    phase = 2.0 * np.pi * np.cumsum(freq * vib) / sr
    tone = 0.78 * np.sin(phase) + 0.18 * np.sin(2.0 * phase) + 0.05 * np.sin(3.0 * phase)
    breath = _rng(seed).normal(0.0, 0.035, n) * np.exp(-t / 0.15)
    return (tone * env + breath * env).astype(np.float64)


def synth_erhu(freq: float, dur: float, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    env = np.clip(t / 0.035, 0.0, 1.0) * np.clip((dur - t) / 0.05, 0.0, 1.0)
    vib = 1.0 + 0.011 * np.sin(2.0 * np.pi * 6.0 * t)
    phase = 2.0 * np.pi * np.cumsum(freq * vib) / sr
    sig = (
        0.55 * np.sin(phase)
        + 0.30 * np.sin(2.0 * phase)
        + 0.18 * np.sin(3.0 * phase)
        + 0.09 * np.sin(4.0 * phase)
    )
    return (sig * env * 0.7).astype(np.float64)


def synth_woodblock(freq: float = 880.0, dur: float = 0.085, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    env = np.exp(-t / 0.016)
    sig = 0.75 * np.sin(2.0 * np.pi * freq * t) + 0.25 * np.sin(2.0 * np.pi * freq * 1.48 * t)
    return (sig * env).astype(np.float64)


def synth_bell(freq: float, dur: float = 0.45, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    env = (1.0 - np.exp(-t / 0.003)) * np.exp(-t / (dur * 0.35))
    sig = (
        0.68 * np.sin(2.0 * np.pi * freq * t)
        + 0.24 * np.sin(2.0 * np.pi * freq * 2.0 * t) * np.exp(-t / (dur * 0.22))
        + 0.12 * np.sin(2.0 * np.pi * freq * 3.01 * t) * np.exp(-t / (dur * 0.14))
    )
    return (sig * env).astype(np.float64)


def synth_warm_pad(freq: float, dur: float, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    env = np.sin(np.pi * np.clip(t / max(dur, 1e-4), 0.0, 1.0)) ** 0.7
    sig = (
        0.55 * np.sin(2.0 * np.pi * freq * t)
        + 0.25 * np.sin(2.0 * np.pi * (freq * 1.003) * t)
        + 0.15 * np.sin(2.0 * np.pi * (freq * 0.5) * t)
    )
    return (sig * env * 0.45).astype(np.float64)


def synth_bass(freq: float, dur: float, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    env = (1.0 - np.exp(-t / 0.008)) * np.exp(-t / max(dur * 0.6, 0.08))
    sig = 0.8 * np.sin(2.0 * np.pi * freq * t) + 0.22 * np.sin(2.0 * np.pi * 2.0 * freq * t)
    return (sig * env * 0.65).astype(np.float64)


def synth_kick(dur: float = 0.16, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    freq = 48.0 + 115.0 * np.exp(-t / 0.022)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    env = np.exp(-t / 0.055)
    return (np.sin(phase) * env * 0.85).astype(np.float64)


def synth_snare(dur: float = 0.11, sr: int = SAMPLE_RATE, seed: int = 7) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    noise = _rng(seed).normal(0.0, 1.0, n)
    # Soft band-limited brush instead of harsh high-pass hiss
    lp = np.convolve(noise, np.ones(12) / 12.0, mode="same")
    body = np.sin(2.0 * np.pi * 175.0 * t) * np.exp(-t / 0.028)
    return (lp * np.exp(-t / 0.036) * 0.28 + body * 0.34).astype(np.float64)


def synth_shaker(dur: float = 0.065, sr: int = SAMPLE_RATE, seed: int = 11) -> np.ndarray:
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float64) / sr
    noise = _rng(seed).normal(0.0, 1.0, n)
    soft = np.convolve(noise, np.ones(8) / 8.0, mode="same")
    soft = soft - np.convolve(soft, np.ones(24) / 24.0, mode="same")
    env = np.sin(np.pi * np.clip(t / dur, 0.0, 1.0)) ** 1.4
    return (soft * env * 0.16).astype(np.float64)


# ---------------------------------------------------------------------------
# 6 BGM Loops (Seamless Pentatonic Taiwanese Lo-Fi / Shaker / Boss / Gacha)
# ---------------------------------------------------------------------------


def build_bgm_title() -> np.ndarray:
    """110 BPM, bamboo flute + crisp wooden fish (木魚), opening expectation."""
    bpm = 110.0
    beat = 60.0 / bpm
    bars = 4
    total_beats = bars * 4
    buf = np.zeros(int(total_beats * beat * SAMPLE_RATE), dtype=np.float64)

    # C major pentatonic upbeat melody
    melody = [
        (0.0, 2, 1.0), (1.0, 4, 0.5), (1.5, 5, 0.5), (2.0, 7, 1.5), (3.5, 4, 0.5),
        (4.0, 5, 1.0), (5.0, 4, 0.5), (5.5, 2, 0.5), (6.0, 1, 1.5), (7.5, 2, 0.5),
        (8.0, 4, 1.0), (9.0, 5, 0.5), (9.5, 7, 0.5), (10.0, 9, 1.5), (11.5, 7, 0.5),
        (12.0, 5, 1.0), (13.0, 4, 0.5), (13.5, 2, 0.5), (14.0, 0, 1.5), (15.5, 2, 0.5),
    ]
    for b_pos, deg, dur_b in melody:
        _place_wrapped(
            buf,
            int(b_pos * beat * SAMPLE_RATE),
            0.52 * synth_bamboo_flute(penta_hz(deg, 72), dur_b * beat * 0.92, seed=deg + 10),
        )

    # Wooden fish (木魚) + light guzheng accompaniment
    chords = [0, 3, 4, 0]
    for bar_i, root_deg in enumerate(chords):
        base = bar_i * 4.0
        _place_wrapped(buf, int(base * beat * SAMPLE_RATE), 0.35 * synth_bass(penta_hz(root_deg, 48), 1.8 * beat))
        _place_wrapped(buf, int((base + 2.0) * beat * SAMPLE_RATE), 0.28 * synth_bass(penta_hz(root_deg + 2, 48), 1.6 * beat))
        for step in range(4):
            pos = int((base + step) * beat * SAMPLE_RATE)
            wf = 980.0 if step % 2 == 0 else 760.0
            _place_wrapped(buf, pos, 0.30 * synth_woodblock(wf, 0.08))
            _place_wrapped(buf, int((base + step + 0.5) * beat * SAMPLE_RATE), 0.16 * synth_guzheng(penta_hz(root_deg + step, 60), 0.45))

    return normalize_dbfs(buf, BGM_TARGET_DBFS)


def build_bgm_shop_day() -> np.ndarray:
    """86 BPM, 16-bar (~44.6s) cozy Taiwanese tea-shop lo-fi (A - A' - B - C)."""
    bpm = 86.0
    beat = 60.0 / bpm
    bars = 16
    total_beats = bars * 4
    buf = np.zeros(int(total_beats * beat * SAMPLE_RATE), dtype=np.float64)

    # 16-bar chord progression (MIDI root + chord intervals):
    # A (1-4):  Fmaj7 -> G6 -> Em7 -> Am7
    # A'(5-8):  Fmaj7 -> G6 -> Em7 -> Am7
    # B (9-12): Dm7 -> G7 -> Cmaj7 -> A7sus4
    # C (13-16): Fmaj7 -> Em7 -> Dm7 -> G9
    progression = [
        # A
        (53, (0, 7, 11, 16)),
        (55, (0, 7, 9, 16)),
        (52, (0, 7, 10, 15)),
        (57, (0, 7, 10, 15)),
        # A'
        (53, (0, 7, 11, 16)),
        (55, (0, 7, 9, 16)),
        (52, (0, 7, 10, 15)),
        (57, (0, 7, 10, 15)),
        # B
        (50, (0, 7, 10, 15)),
        (55, (0, 7, 10, 16)),
        (48, (0, 7, 11, 16)),
        (57, (0, 5, 10, 14)),
        # C
        (53, (0, 7, 11, 16)),
        (52, (0, 7, 10, 15)),
        (50, (0, 7, 10, 15)),
        (55, (0, 7, 10, 14)),
    ]

    for bar_i, (root_midi, intervals) in enumerate(progression):
        bar_start = bar_i * 4.0
        pos0 = int(bar_start * beat * SAMPLE_RATE)
        # Warm Rhodes comping on beat 1 and gentle re-strike on beat 3.5
        for iv in intervals:
            _place_wrapped(buf, pos0, 0.24 * synth_rhodes_chord(midi_to_hz(root_midi + iv), 2.8 * beat))
        pos_sync = int((bar_start + 2.5) * beat * SAMPLE_RATE)
        for iv in intervals[:3]:
            _place_wrapped(buf, pos_sync, 0.14 * synth_rhodes_chord(midi_to_hz(root_midi + iv), 1.4 * beat))

        # Warm laid-back bass
        _place_wrapped(buf, pos0, 0.36 * synth_bass(midi_to_hz(root_midi - 12), 1.8 * beat))
        _place_wrapped(
            buf,
            int((bar_start + 2.5) * beat * SAMPLE_RATE),
            0.26 * synth_bass(midi_to_hz(root_midi - 5), 1.2 * beat),
        )

        # Gentle, non-fatiguing lo-fi pulse (soft kick + subtle brush, plenty of air)
        _place_wrapped(buf, pos0, 0.34 * synth_kick(0.18))
        _place_wrapped(buf, int((bar_start + 2.0) * beat * SAMPLE_RATE), 0.24 * synth_kick(0.16))
        _place_wrapped(buf, int((bar_start + 1.0) * beat * SAMPLE_RATE), 0.14 * synth_snare(0.09, seed=bar_i + 10))
        _place_wrapped(buf, int((bar_start + 3.0) * beat * SAMPLE_RATE), 0.14 * synth_snare(0.09, seed=bar_i + 40))

    # Sparse, lyrical melody with generous breathing space across 16 bars
    flute_phrases = [
        # A' (bars 5-8): gentle bamboo flute response
        (16.0, 4, 1.5), (17.5, 5, 0.5), (18.0, 4, 1.5),
        (20.0, 2, 1.5), (21.5, 4, 0.5), (22.0, 2, 1.5),
        (24.0, 1, 1.5), (25.5, 2, 0.5), (26.0, 4, 1.5),
        (28.0, 5, 2.0), (30.5, 4, 1.0),
        # C (bars 13-16): warm resolving sigh
        (48.0, 5, 1.5), (49.5, 4, 0.5), (50.0, 2, 1.8),
        (52.0, 4, 1.5), (53.5, 2, 0.5), (54.0, 1, 1.8),
        (56.0, 2, 1.5), (57.5, 1, 0.5), (58.0, 0, 2.5),
        (61.5, 2, 1.0), (62.5, 4, 1.0),
    ]
    for b_pos, deg, dur_b in flute_phrases:
        _place_wrapped(
            buf,
            int(b_pos * beat * SAMPLE_RATE),
            0.28 * synth_bamboo_flute(penta_hz(deg, 72), dur_b * beat * 0.9, seed=int(b_pos) + 7),
        )

    # Light guzheng conversational ornaments in A (bars 1-4) and B (bars 9-12)
    guzheng_notes = [
        # A
        (0.5, 2), (2.0, 4), (3.5, 5),
        (4.5, 4), (6.0, 2), (7.5, 1),
        (8.5, 2), (10.0, 4), (11.5, 5),
        (12.5, 7), (14.5, 5),
        # B (brighter lift)
        (32.5, 4), (33.5, 5), (34.5, 7),
        (36.5, 5), (37.5, 7), (38.5, 9),
        (40.5, 7), (42.0, 5), (43.5, 4),
        (44.5, 5), (46.0, 4), (47.0, 2),
    ]
    for b_pos, deg in guzheng_notes:
        _place_wrapped(
            buf,
            int(b_pos * beat * SAMPLE_RATE),
            0.22 * synth_guzheng(penta_hz(deg, 64), 0.75, bright=0.45),
        )

    return normalize_dbfs(buf, BGM_TARGET_DBFS)


def build_bgm_fever_shaker() -> np.ndarray:
    """145 BPM, energetic electronic beat + rhythmic ice-cube shaker."""
    bpm = 145.0
    beat = 60.0 / bpm
    bars = 4
    total_beats = bars * 4
    buf = np.zeros(int(total_beats * beat * SAMPLE_RATE), dtype=np.float64)

    for b in range(total_beats):
        pos = int(b * beat * SAMPLE_RATE)
        _place_wrapped(buf, pos, 0.62 * synth_kick(0.14))
        if b % 2 == 1:
            _place_wrapped(buf, pos, 0.36 * synth_snare(0.09, seed=b + 50))
        # Driving 16th-note ice shaker
        for sub in range(4):
            s_pos = int((b + sub * 0.25) * beat * SAMPLE_RATE)
            amp = 0.38 if sub % 2 == 0 else 0.22
            _place_wrapped(buf, s_pos, amp * synth_shaker(0.048, seed=b * 4 + sub + 100))

    # Bouncy synth/guzheng fever riff
    riff = [0, 4, 5, 7, 5, 4, 2, 4, 0, 5, 7, 9, 7, 5, 4, 2]
    for i, deg in enumerate(riff):
        pos = int(i * beat * SAMPLE_RATE)
        _place_wrapped(buf, pos, 0.48 * synth_guzheng(penta_hz(deg, 67), 0.32, bright=0.9))
        _place_wrapped(buf, int((i + 0.5) * beat * SAMPLE_RATE), 0.35 * synth_bass(penta_hz(deg % 5, 43), 0.24))

    return normalize_dbfs(buf, BGM_TARGET_DBFS)


def build_bgm_boss_day7() -> np.ndarray:
    """130 BPM, fast erhu-like lead + gong/drum comedic tension."""
    bpm = 130.0
    beat = 60.0 / bpm
    bars = 4
    total_beats = bars * 4
    buf = np.zeros(int(total_beats * beat * SAMPLE_RATE), dtype=np.float64)

    # Minor/tense pentatonic-style erhu lead (A minor pentatonic: A, C, D, E, G)
    lead = [
        (0.0, 0, 0.5), (0.5, 2, 0.5), (1.0, 3, 1.0), (2.0, 4, 0.5), (2.5, 3, 0.5), (3.0, 2, 1.0),
        (4.0, 0, 0.5), (4.5, 2, 0.5), (5.0, 5, 1.0), (6.0, 4, 0.5), (6.5, 3, 0.5), (7.0, 2, 1.0),
        (8.0, 3, 0.5), (8.5, 4, 0.5), (9.0, 5, 1.0), (10.0, 7, 0.5), (10.5, 5, 0.5), (11.0, 4, 1.0),
        (12.0, 3, 0.5), (12.5, 2, 0.5), (13.0, 0, 1.0), (14.0, 2, 0.5), (14.5, 3, 0.5), (15.0, 0, 1.0),
    ]
    for b_pos, deg, dur_b in lead:
        _place_wrapped(buf, int(b_pos * beat * SAMPLE_RATE), 0.48 * synth_erhu(penta_hz(deg, 69), dur_b * beat * 0.92))

    # Taiko/drum + comedic gong accents on bar 1 & 3
    for b in range(total_beats):
        pos = int(b * beat * SAMPLE_RATE)
        _place_wrapped(buf, pos, 0.55 * synth_kick(0.15))
        _place_wrapped(buf, int((b + 0.5) * beat * SAMPLE_RATE), 0.35 * synth_woodblock(620.0, 0.06))
        if b % 8 == 0:
            _place_wrapped(buf, pos, 0.34 * synth_bell(196.0, 0.9))

    return normalize_dbfs(buf, BGM_TARGET_DBFS)


def build_bgm_night_endless() -> np.ndarray:
    """102 BPM, late-night market City-Pop + warm synth chords."""
    bpm = 102.0
    beat = 60.0 / bpm
    bars = 4
    total_beats = bars * 4
    buf = np.zeros(int(total_beats * beat * SAMPLE_RATE), dtype=np.float64)

    chords = [(53, 60, 64), (55, 62, 67), (52, 59, 64), (57, 64, 69)]
    for bar_i, (r, m1, m2) in enumerate(chords):
        pos = int(bar_i * 4 * beat * SAMPLE_RATE)
        _place_wrapped(buf, pos, 0.36 * synth_warm_pad(midi_to_hz(r), 3.8 * beat))
        _place_wrapped(buf, pos, 0.24 * synth_warm_pad(midi_to_hz(m1), 3.8 * beat))
        _place_wrapped(buf, pos, 0.22 * synth_warm_pad(midi_to_hz(m2), 3.8 * beat))
        # Groovy octave bassline
        for step in (0.0, 1.5, 2.0, 3.0, 3.5):
            b_midi = r - 12 if step in (0.0, 2.0) else r
            _place_wrapped(buf, int((bar_i * 4 + step) * beat * SAMPLE_RATE), 0.40 * synth_bass(midi_to_hz(b_midi), 0.45 * beat))

    for b in range(total_beats):
        pos = int(b * beat * SAMPLE_RATE)
        if b % 2 == 0:
            _place_wrapped(buf, pos, 0.45 * synth_kick(0.15))
        else:
            _place_wrapped(buf, pos, 0.30 * synth_snare(0.09, seed=b + 70))
        _place_wrapped(buf, int((b + 0.5) * beat * SAMPLE_RATE), 0.20 * synth_shaker(0.055, seed=b + 90))
        # City-pop bell sparkle
        if b % 4 == 2:
            _place_wrapped(buf, pos, 0.28 * synth_bell(penta_hz(b % 5, 72), 0.6))

    return normalize_dbfs(buf, BGM_TARGET_DBFS)


def build_bgm_gacha() -> np.ndarray:
    """115 BPM, playful arcade retro synth melody."""
    bpm = 115.0
    beat = 60.0 / bpm
    bars = 4
    total_beats = bars * 4
    buf = np.zeros(int(total_beats * beat * SAMPLE_RATE), dtype=np.float64)

    arp = [0, 2, 4, 7, 4, 2, 1, 4, 2, 5, 7, 9, 7, 5, 4, 2]
    for i, deg in enumerate(arp):
        pos = int(i * beat * SAMPLE_RATE)
        _place_wrapped(buf, pos, 0.38 * synth_bell(penta_hz(deg, 72), 0.35))
        _place_wrapped(buf, int((i + 0.5) * beat * SAMPLE_RATE), 0.25 * synth_woodblock(1100.0 + deg * 45.0, 0.05))
        if i % 2 == 0:
            _place_wrapped(buf, pos, 0.42 * synth_kick(0.13))
            _place_wrapped(buf, pos, 0.35 * synth_bass(penta_hz(deg % 5, 48), 0.4 * beat))

    return normalize_dbfs(buf, BGM_TARGET_DBFS)


# ---------------------------------------------------------------------------
# 20 Tactile SFX Clips (-10 dBFS)
# ---------------------------------------------------------------------------


def build_sfx_shutter_open() -> np.ndarray:
    """鐵捲門嘩啦拉起聲: metallic rattle + rising roll-up."""
    dur = 0.62
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    noise = _rng(101).normal(0.0, 1.0, n)
    rattle = 0.5 + 0.5 * np.sin(2.0 * np.pi * (18.0 + 16.0 * t) * t)
    env = np.sin(np.pi * (t / dur)) ** 0.7
    metallic = np.sin(2.0 * np.pi * (240.0 + 380.0 * t) * t) * 0.25
    sig = (noise * rattle * 0.45 + metallic) * env
    return normalize_dbfs(sig, SFX_TARGET_DBFS)


def build_sfx_ui_click() -> np.ndarray:
    """溫潤木琴輕點聲: clean rounded wooden marimba tap (zero noise)."""
    dur = 0.058
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    env = (1.0 - np.exp(-t / 0.002)) * np.exp(-t / 0.015)
    sig = (0.82 * np.sin(2.0 * np.pi * 680.0 * t) + 0.18 * np.sin(2.0 * np.pi * 1360.0 * t)) * env
    return normalize_dbfs(sig, SFX_TARGET_DBFS)


def build_sfx_item_pickup() -> np.ndarray:
    """輕柔氣泡吸起聲: smooth upward water-drop chirp (zero noise)."""
    dur = 0.09
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    freq = 390.0 + 420.0 * (t / dur) ** 0.85
    phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
    env = (1.0 - np.exp(-t / 0.004)) * np.exp(-t / 0.03)
    return normalize_dbfs(np.sin(phase) * env, SFX_TARGET_DBFS)


def build_sfx_item_drop() -> np.ndarray:
    """放回木盤圓潤悶敲聲: soft rounded wooden thud (zero noise)."""
    dur = 0.10
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    freq = 220.0 * np.exp(-t / 0.028) + 115.0
    phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
    env = (1.0 - np.exp(-t / 0.003)) * np.exp(-t / 0.025)
    return normalize_dbfs(np.sin(phase) * env + 0.22 * synth_woodblock(440.0, dur), SFX_TARGET_DBFS)


def build_sfx_merge_pop() -> np.ndarray:
    """合併成功「啵！」(支援動態升調): crystal-clear bubble pop + warm chime."""
    dur = 0.20
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    freq = 440.0 + 580.0 * (1.0 - np.exp(-t / 0.028))
    phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
    pop_env = (1.0 - np.exp(-t / 0.003)) * np.exp(-t / 0.042)
    pop = np.sin(phase) * pop_env
    chime = synth_bell(1046.5, dur) * 0.42
    return normalize_dbfs(pop + chime, SFX_TARGET_DBFS)


def build_sfx_joker_trigger() -> np.ndarray:
    """鎮店之寶觸發（算盤珠／風鈴，支援動態升調）."""
    dur = 0.28
    buf = np.zeros(int(dur * SAMPLE_RATE), dtype=np.float64)
    for i, freq in enumerate((1174.66, 1567.98, 2093.0)):
        _place_linear(buf, int(i * 0.045 * SAMPLE_RATE), synth_bell(freq, 0.18))
    _place_linear(buf, 0, 0.5 * synth_woodblock(1320.0, 0.06))
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


def build_sfx_dark_recipe() -> np.ndarray:
    """黑暗料理誕生（冒泡＋滑稽怪聲）."""
    dur = 0.42
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    wobble = 260.0 - 110.0 * (t / dur) + 45.0 * np.sin(2.0 * np.pi * 14.0 * t)
    phase = 2.0 * np.pi * np.cumsum(wobble) / SAMPLE_RATE
    env = np.sin(np.pi * (t / dur)) ** 0.6
    buf = np.sin(phase) * env * 0.65
    for i in range(4):
        _place_linear(buf, int((0.05 + i * 0.075) * SAMPLE_RATE), 0.45 * synth_guzheng(280.0 + i * 75.0, 0.07))
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


def build_sfx_web_break() -> np.ndarray:
    """蜘蛛網輕脆彈開聲: soft band-limited brush snap + light pluck."""
    dur = 0.20
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    noise = _rng(202).normal(0.0, 1.0, n)
    smooth = np.convolve(noise, np.ones(16) / 16.0, mode="same")
    env = (1.0 - np.exp(-t / 0.004)) * np.exp(-t / 0.05)
    pluck = 0.4 * synth_woodblock(640.0, dur)
    return normalize_dbfs(smooth * env * 0.65 + pluck, SFX_TARGET_DBFS)


def build_sfx_ice_crack() -> np.ndarray:
    """冰封格清脆敲碎聲: pure crystalline bell crack (zero harsh static)."""
    dur = 0.26
    buf = np.zeros(int(dur * SAMPLE_RATE), dtype=np.float64)
    _place_linear(buf, 0, 0.45 * synth_woodblock(1480.0, 0.07))
    _place_linear(buf, 0, 0.65 * synth_bell(2349.3, 0.22))
    _place_linear(buf, int(0.03 * SAMPLE_RATE), 0.55 * synth_bell(3136.0, 0.18))
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


def build_sfx_thunder_zap() -> np.ndarray:
    """雷擊焦土劈下聲: electric zap + thunder rumble."""
    dur = 0.45
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    zap_freq = 1200.0 * np.exp(-t / 0.04) + 140.0
    zap = np.sin(2.0 * np.pi * np.cumsum(zap_freq) / SAMPLE_RATE) * np.exp(-t / 0.07)
    rumble = _rng(404).normal(0.0, 1.0, n)
    # Lowpass-like moving average for rumble
    rumble = np.convolve(rumble, np.ones(18) / 18.0, mode="same") * np.exp(-t / 0.18)
    return normalize_dbfs(zap * 0.65 + rumble * 0.8, SFX_TARGET_DBFS)


def build_sfx_shaker_shake() -> np.ndarray:
    """雪克杯冰塊搖晃聲 (支援動態升調): double ice shaker burst."""
    dur = 0.24
    buf = np.zeros(int(dur * SAMPLE_RATE), dtype=np.float64)
    _place_linear(buf, 0, synth_shaker(0.085, seed=501))
    _place_linear(buf, int(0.09 * SAMPLE_RATE), synth_shaker(0.10, seed=502))
    _place_linear(buf, int(0.02 * SAMPLE_RATE), 0.25 * synth_bell(2600.0, 0.07))
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


def build_sfx_store_chime() -> np.ndarray:
    """台式便利店「叮咚！」進店聲: warm two-tone convenience store chime."""
    dur = 0.65
    buf = np.zeros(int(dur * SAMPLE_RATE), dtype=np.float64)
    _place_linear(buf, 0, synth_bell(783.99, 0.35))  # G5
    _place_linear(buf, int(0.22 * SAMPLE_RATE), synth_bell(659.25, 0.42))  # E5
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


def build_sfx_sword_whoosh() -> np.ndarray:
    """好友飛劍外送破空聲: fast Doppler whoosh + metallic ring."""
    dur = 0.32
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    noise = _rng(606).normal(0.0, 1.0, n)
    env = np.sin(np.pi * (t / dur)) ** 1.4
    ring = synth_bell(1480.0, dur) * 0.35
    return normalize_dbfs(noise * env * 0.65 + ring, SFX_TARGET_DBFS)


def build_sfx_coin_cascade() -> np.ndarray:
    """靈石結算嘩啦入袋聲: cascading pentatonic coin chimes."""
    dur = 0.55
    buf = np.zeros(int(dur * SAMPLE_RATE), dtype=np.float64)
    for i in range(6):
        pos = int(i * 0.065 * SAMPLE_RATE)
        _place_linear(buf, pos, synth_bell(penta_hz(i + 5, 60), 0.18))
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


def build_sfx_char_pop() -> np.ndarray:
    """波波賣萌「啵啾」彈跳聲: cute bouncy boing."""
    dur = 0.16
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    freq = 520.0 + 580.0 * np.sin(np.pi * (t / dur))
    phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
    env = (1.0 - np.exp(-t / 0.005)) * np.exp(-t / 0.06)
    return normalize_dbfs(np.sin(phase) * env, SFX_TARGET_DBFS)


def build_sfx_char_gasp() -> np.ndarray:
    """吃到八卦／假髮飛走驚嚇聲: comical slide-whistle gasp."""
    dur = 0.25
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    freq = 420.0 + 780.0 * np.sin(np.pi * (t / dur) * 0.85)
    phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
    env = np.sin(np.pi * (t / dur)) ** 0.7
    return normalize_dbfs(np.sin(phase) * env, SFX_TARGET_DBFS)


def build_sfx_char_petrify() -> np.ndarray:
    """喝黑暗料理石化裂開聲: heavy stone thud + dry crack."""
    dur = 0.34
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    thud = np.sin(2.0 * np.pi * (140.0 * np.exp(-t / 0.06) + 55.0) * t) * np.exp(-t / 0.10)
    crack = np.diff(_rng(707).normal(0.0, 1.0, n), prepend=0.0) * np.exp(-np.abs(t - 0.14) / 0.015)
    return normalize_dbfs(thud * 0.7 + crack * 0.5, SFX_TARGET_DBFS)


def build_sfx_char_meow() -> np.ndarray:
    """丹尼的靈貓軟萌叫聲: cute formant meow glide."""
    dur = 0.28
    n = int(dur * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    freq = 640.0 + 260.0 * np.sin(np.pi * (t / dur)) - 140.0 * (t / dur)
    phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
    env = np.sin(np.pi * (t / dur)) ** 0.8
    tone = 0.7 * np.sin(phase) + 0.25 * np.sin(2.0 * phase) + 0.10 * np.sin(3.0 * phase)
    return normalize_dbfs(tone * env, SFX_TARGET_DBFS)


def build_sfx_gacha_crank() -> np.ndarray:
    """扭蛋機轉動機械聲: mechanical ratchet clicks."""
    dur = 0.34
    buf = np.zeros(int(dur * SAMPLE_RATE), dtype=np.float64)
    for i, t_off in enumerate((0.0, 0.09, 0.18, 0.26)):
        _place_linear(buf, int(t_off * SAMPLE_RATE), synth_woodblock(520.0 + i * 70.0, 0.045))
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


def build_sfx_gacha_ssr() -> np.ndarray:
    """抽中 SSR 歡呼鑼鼓聲: festive gong + ascending pentatonic fanfare."""
    dur = 0.85
    buf = np.zeros(int(dur * SAMPLE_RATE), dtype=np.float64)
    _place_linear(buf, 0, 0.65 * synth_bell(261.63, 0.75))
    for i, deg in enumerate((0, 2, 4, 5, 7)):
        _place_linear(buf, int((0.08 + i * 0.09) * SAMPLE_RATE), synth_bell(penta_hz(deg, 72), 0.42))
    return normalize_dbfs(buf, SFX_TARGET_DBFS)


BGM_BUILDERS: Dict[str, Callable[[], np.ndarray]] = {
    "bgm_title": build_bgm_title,
    "bgm_shop_day": build_bgm_shop_day,
    "bgm_fever_shaker": build_bgm_fever_shaker,
    "bgm_boss_day7": build_bgm_boss_day7,
    "bgm_night_endless": build_bgm_night_endless,
    "bgm_gacha": build_bgm_gacha,
}

SFX_BUILDERS: Dict[str, Callable[[], np.ndarray]] = {
    "sfx_shutter_open": build_sfx_shutter_open,
    "sfx_ui_click": build_sfx_ui_click,
    "sfx_item_pickup": build_sfx_item_pickup,
    "sfx_item_drop": build_sfx_item_drop,
    "sfx_merge_pop": build_sfx_merge_pop,
    "sfx_joker_trigger": build_sfx_joker_trigger,
    "sfx_dark_recipe": build_sfx_dark_recipe,
    "sfx_web_break": build_sfx_web_break,
    "sfx_ice_crack": build_sfx_ice_crack,
    "sfx_thunder_zap": build_sfx_thunder_zap,
    "sfx_shaker_shake": build_sfx_shaker_shake,
    "sfx_store_chime": build_sfx_store_chime,
    "sfx_sword_whoosh": build_sfx_sword_whoosh,
    "sfx_coin_cascade": build_sfx_coin_cascade,
    "sfx_char_pop": build_sfx_char_pop,
    "sfx_char_gasp": build_sfx_char_gasp,
    "sfx_char_petrify": build_sfx_char_petrify,
    "sfx_char_meow": build_sfx_char_meow,
    "sfx_gacha_crank": build_sfx_gacha_crank,
    "sfx_gacha_ssr": build_sfx_gacha_ssr,
}


# ---------------------------------------------------------------------------
# CLI Commands
# ---------------------------------------------------------------------------


def run_self_test() -> None:
    """Synthesize a test clip, verify dual stereo export (.webm & .mp3) and loudness."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        mono = build_sfx_store_chime()
        clip = normalize_dbfs(add_warm_room_stereo(mono, width_ms=16.0, wet=0.22, is_loop=False), SFX_TARGET_DBFS)
        peak = float(np.max(np.abs(clip)))
        if peak > 0.86:
            raise AssertionError(f"Expected peak <= 0.86 (no clipping), got {peak:.3f}")
        db = measure_dbfs(clip)
        if db > SFX_TARGET_DBFS + 2.0 or db < SFX_TARGET_DBFS - 10.0:
            raise AssertionError(f"Unexpected loudness {db:.2f} dBFS")

        webm_p, mp3_p = export_dual_format(clip, tmp_dir, "self_test_clip", is_bgm=False)
        if not webm_p.exists() or webm_p.stat().st_size <= 0:
            raise AssertionError(f"Invalid .webm output: {webm_p}")
        if not mp3_p.exists() or mp3_p.stat().st_size <= 0:
            raise AssertionError(f"Invalid .mp3 output: {mp3_p}")

        # Verify pydub can decode both exported files back
        dec_webm = AudioSegment.from_file(str(webm_p), format="webm")
        dec_mp3 = AudioSegment.from_file(str(mp3_p), format="mp3")
        if len(dec_webm) <= 0 or len(dec_mp3) <= 0:
            raise AssertionError("Decoded test audio duration is 0ms")

    print("AUDIO_PIPELINE_SELF_TEST_OK")


def run_build_all(repo_root: Path) -> List[Path]:
    bgm_dir = repo_root / "public" / "audio" / "bgm"
    sfx_dir = repo_root / "public" / "audio" / "sfx"
    generated: List[Path] = []

    for bgm_id in BGM_IDS:
        mono = BGM_BUILDERS[bgm_id]()
        stereo = normalize_dbfs(
            add_warm_room_stereo(mono, width_ms=20.0, wet=0.26, is_loop=True),
            BGM_TARGET_DBFS,
        )
        webm_p, mp3_p = export_dual_format(stereo, bgm_dir, bgm_id, is_bgm=True)
        generated.extend([webm_p, mp3_p])

    for sfx_id in SFX_IDS:
        mono = SFX_BUILDERS[sfx_id]()
        stereo = normalize_dbfs(
            add_warm_room_stereo(mono, width_ms=14.0, wet=0.18, is_loop=False),
            SFX_TARGET_DBFS,
        )
        webm_p, mp3_p = export_dual_format(stereo, sfx_dir, sfx_id, is_bgm=False)
        generated.extend([webm_p, mp3_p])

    total_bytes = sum(p.stat().st_size for p in generated)
    print(f"Generated {len(generated)} audio files ({total_bytes / 1024:.1f} KB total)")
    return generated


def main() -> int:
    parser = argparse.ArgumentParser(description="Qi Hustle $0 Audio Pipeline")
    parser.add_argument("--self-test", action="store_true", help="Run self-test and verify exports")
    parser.add_argument("--build-all", action="store_true", help="Build all 6 BGM + 20 SFX (.webm + .mp3)")
    args = parser.parse_args()

    if not args.self_test and not args.build_all:
        parser.print_help()
        return 1

    if args.self_test:
        run_self_test()

    if args.build_all:
        repo_root = Path(__file__).resolve().parent.parent
        run_build_all(repo_root)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
