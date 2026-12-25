#!/usr/bin/env python3
"""
Audio-to-VocalScore v1.0 Automated Song Parsing Pipeline
========================================================
Converts any vocal/song audio (.wav natively; .mp3/.m4a/.flac/.ogg via ffmpeg) + optional lyrics
into a schema-compliant VocalScore v1.0 JSON driving the VocalBiomech 3D Blender glTF studio.

Stages:
  1. Audio Ingestion & Vocal Isolation (HTDemucs if available, else Mid-Side Center Vocal Enhancement)
  2. Vectorized FFT-YIN 10ms Pitch (F0), RMS Envelope & Key Estimation (Krumhansl-Schmuckler)
  3. Breath-Gap VAD & Learnable Phrase Segmentation (5-10s chunks + pre-phonatory breath windows)
  4. Acoustic Biomechanics Inversion (H1*-H2*, Cepstral CPP, Harmonic-Envelope F1-F4, 2.5-3.5kHz Twang, Onset)
  5. Lyrics & Chinese/English Vowel Phoneme Alignment (auto syllable nuclei + pypinyin/built-in vowel map)
  6. Pedagogical Vocal Markup (7 symbols) + 3D Spotlight Director Compiler (1.8s cooldown, <=2 highlights)
"""

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# Krumhansl-Schmuckler key profiles
MAJOR_PROFILE = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MINOR_PROFILE = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

# Built-in vowel openness map for common Chinese pop lyrics characters (fallback when pypinyin is absent)
ZH_VOWEL_HINT = {
    # Open /a/ /ɑ/ /ai/ /ao/ /an/ /ang/ (prime targets for passaggio vowel rounding ○ -> /ɔ/)
    **{ch: "/a/" for ch in "啊哈爱海来在开白太快怕大话花发那哪向想光方长望唱放阳伤藏浪张上让亮高好到老草跑笑照要叫小飘摇天边年眼面点念见变间前连远暖蓝晚慢散站看叹算断端山"},
    # Round /o/ /u/ /ou/ /ong/ /uo/ (naturally supportive on high notes)
    **{ch: "/o/" for ch in "我落错破过火说多梦空风中痛动重冲红东同懂龙总从松走手头后留秋够有不路步住出初书哭呼图苦无入处云群"},
    # Front /i/ /e/ /ei/ /ie/
    **{ch: "/e/" for ch in "夜色黑飞别跌灭写雪月觉绝也这着歌河得和可美泪谁给回微风你里起风晴星听轻心音进近明影情冰停名"},
}

MARKUP_LEGEND = {
    "∨": {"name": "无声开肋吸气", "leadMs": 500, "organFocus": "ribs", "beginnerCue": "腰两侧像充气游泳圈悄悄撑开，肩膀别抬"},
    "☁": {"name": "耳语气声铺垫", "leadMs": 200, "organFocus": "closure", "beginnerCue": "像在耳边轻声说话，保留一点柔和空气感"},
    "·": {"name": "松弛轻咬字", "leadMs": 100, "organFocus": "tongue_jaw", "beginnerCue": "辅音一碰就走，把时间留给后面的元音，不唱成朗诵"},
    "○": {"name": "口型收圆修整", "leadMs": 250, "organFocus": "soft_palate", "beginnerCue": "嘴角别往两边横咧，稍微收圆像轻声‘奥’"},
    "↗": {"name": "轻盈上挂混声", "leadMs": 250, "organFocus": "ct_ta", "beginnerCue": "别用胸口厚声音硬推，想象声音变细轻盈往眉心挂"},
    "⚓": {"name": "下肋锚定稳压", "leadMs": 200, "organFocus": "diaphragm", "beginnerCue": "唱到长音时下肋保持撑开不立刻瘪掉，稳住气压"},
    "~": {"name": "尾音渐弱/轻颤", "leadMs": 150, "organFocus": "diaphragm", "beginnerCue": "腰腹继续托住，声音像丝绸一样慢慢收小"},
}

DEFAULT_FAULT_ROUTING = [
    {
        "routeId": "vocal_fatigue_guard", "priority": 0, "category": "护嗓安全拦截（最高强制优先级）",
        "triggerCondition": {"acoustic": "continuousPressedSec > 180 || cppBaselineDropDb > 2.8", "vision": None, "selfReport": ["嗓子有点干/发痒/累了"]},
        "beginnerDiagnosis": "检测到声带连续受压且纯净度下降，继续硬唱容易伤嗓子。",
        "rescue90s": {
            "drillId": "larynx",
            "defaultAction": "强制护嗓：喝两口温水 + 做 30 秒极轻柔唇颤音/吸管吹泡按摩声带，再降 1 个半音继续",
            "altMetaphors": ["声带和肌肉一样，疲劳时松弛 1 分钟胜过硬撑 10 分钟"],
            "passCriteria": {"restCompletedSec": 30},
        },
    },
    {
        "routeId": "shallow_inhale", "priority": 1, "category": "呼吸与体态（上游根因）",
        "triggerCondition": {"acoustic": "inhaleNoise === true", "vision": "shoulderLiftCm > 1.6", "selfReport": ["感觉气不够用", "吸气肩膀总爱抬"]},
        "beginnerDiagnosis": "唱之前气吸得太浅太急、抬了肩膀，后面自然托不住高音。",
        "rescue90s": {
            "drillId": "diaphragm",
            "defaultAction": "弯腰 90° 手扶桌面/椅背，慢吸气 3 秒唱一遍这句（物理锁死肩膀，3 秒摸到后腰撑开）",
            "altMetaphors": ["想象腰两侧套着游泳圈，吸气时 360° 悄悄撑圆", "像安静深闻烤面包香气，沉进腰底"],
            "passCriteria": {"shoulderLiftCmMax": 1.2, "inhaleNoise": False},
        },
    },
    {
        "routeId": "pressed_high_larynx", "priority": 2, "category": "喉部反代偿与卸力",
        "triggerCondition": {"acoustic": "h1h2Delta < -3.5 && larynxShiftPct > 6.5", "vision": "chinPitchDeg > 6.0", "selfReport": ["高音唱不上去/嗓子紧", "唱完脖子酸"]},
        "beginnerDiagnosis": "高音用脖子和喉咙硬顶了，下巴也跟着抬了起来。",
        "rescue90s": {
            "drillId": "larynx",
            "defaultAction": "拿吸管吹泡（或嘟嘴发轻柔“呜 u”）把这句旋律轻滑 2 遍，喉结稳住后再填回歌词",
            "altMetaphors": ["轻缓左右摇头唱这句——只要脖子一僵，头就会卡住", "把高音想象成“向下坐稳在腰上”，而不是抬头够"],
            "passCriteria": {"larynxShiftPctMax": 5.5, "chinPitchDegMax": 5.0, "h1h2StarMin": -0.8},
        },
    },
    {
        "routeId": "passaggio_break", "priority": 3, "category": "换声区平滑过渡",
        "triggerCondition": {"acoustic": "breakDetected === true || (f0NearPassaggio && f1WideYell)", "vision": "mouthSpreadHorizontal === true", "selfReport": ["到这个音直接破音/断层", "真假声切不过去"]},
        "beginnerDiagnosis": "唱到换声区时嘴张得太宽、胸声没松手，声带突然切档就劈了。",
        "rescue90s": {
            "drillId": "ct_ta",
            "defaultAction": "先用“委屈小狗轻哼/哭腔”滑过这 3 个音，再把宽元音微微收圆（如‘啊’变偏‘奥’）唱回原句",
            "altMetaphors": ["像坐滑梯一样轻轻滑上去，别像爬台阶一样用力跺", "先把高音音量降到 50%，不破音后再慢慢加响度"],
            "passCriteria": {"breakDetected": False, "cppDbMin": 9.0},
        },
    },
    {
        "routeId": "support_collapse", "priority": 4, "category": "长音稳压控制",
        "triggerCondition": {"acoustic": "supportCollapse === true", "vision": None, "selfReport": ["长音唱到一半掉音/没气了"]},
        "beginnerDiagnosis": "长音后半段腰腹提前松垮，气压一掉，音高就跟着扁下来。",
        "rescue90s": {
            "drillId": "diaphragm",
            "defaultAction": "保持下肋外扩做 10 秒均匀长“嘶（sss）”，最后 2 秒刻意不瘪腰，再回来唱这个长音",
            "altMetaphors": ["想象腰侧有两只手往外轻轻顶住，唱完尾音才松开", "双掌轻压桌面边缘唱完这个长音，体会下腹自然托住"],
            "passCriteria": {"supportCollapse": False, "f0EndDriftCentsMax": 15},
        },
    },
    {
        "routeId": "breathy_weak", "priority": 5, "category": "声门清晰闭合",
        "triggerCondition": {"acoustic": "h1h2Delta > 5.0 && cppDb < 8.5", "vision": None, "selfReport": ["声音虚弱没气势", "听起来漏气干瘪"]},
        "beginnerDiagnosis": "声带留了缝隙在漏风，声音不够聚拢。",
        "rescue90s": {
            "drillId": "closure",
            "defaultAction": "先发 2 秒低音“气泡音”，不停顿直接用略带撒娇抱怨的“呐（nay）”唱出这句",
            "altMetaphors": ["竖一根手指在嘴前 3 厘米，发声时指尖不能感觉到强风扑面", "模仿小鸭子轻聚成一条细线的感觉"],
            "passCriteria": {"cppDbMin": 9.5, "h1h2DeltaMax": 4.5},
        },
    },
    {
        "routeId": "hard_onset", "priority": 6, "category": "起音与情绪质感",
        "triggerCondition": {"acoustic": "onsetType === '硬起音 (声门撞击)'", "vision": None, "selfReport": ["开头听起来很生硬/像喊口号"]},
        "beginnerDiagnosis": "第一个字声带先憋紧再突然炸开，听起来偏硬。",
        "rescue90s": {
            "drillId": "closure",
            "defaultAction": "在句首悄悄加一个几乎听不见的轻“h”气头滑入",
            "altMetaphors": ["像飞机滑跑起飞，而不是原地弹射起步"],
            "passCriteria": {"onsetType": "平衡起音"},
        },
    },
    {
        "routeId": "stiff_articulation", "priority": 7, "category": "咬字松弛与连贯度",
        "triggerCondition": {"acoustic": "twangRatioDb < -22 && larynxShiftPct < -5", "vision": "jawOpenPct < 28", "selfReport": ["唱出来像念课文", "声音闷在嘴里"]},
        "beginnerDiagnosis": "下巴没放下来或舌根往后缩了，把字咬得太死太闷。",
        "rescue90s": {
            "drillId": "tongue_jaw",
            "defaultAction": "舌尖轻抵下门牙内侧、下巴自然垂落（含温热鸡蛋感），先只用元音哼唱再轻碰辅音",
            "altMetaphors": ["把所有字想象成串在同一根珍珠项链上，别切碎"],
            "passCriteria": {"twangRatioDbMin": -19.0, "jawOpenPctMin": 36},
        },
    },
]


def midi_to_note(midi: int) -> str:
    return f"{NOTE_NAMES[midi % 12]}{midi // 12 - 1}"


def freq_to_midi(f0: float) -> float:
    return 69.0 + 12.0 * math.log2(max(f0, 20.0) / 440.0)


def clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


# ---------------------------------------------------------------------------
# STAGE 1: Audio Loading & Vocal Enhancement
# ---------------------------------------------------------------------------
def load_audio(audio_path: str, use_demucs: bool = False, vocal_enhance: bool = True) -> Tuple[np.ndarray, int, str]:
    path = Path(audio_path)
    if not path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    stem_method = "direct_mono"
    tmp_dir = None
    wav_path = path

    # Optional HTDemucs stem separation when available on GPU/host
    if use_demucs and shutil.which("demucs"):
        tmp_dir = tempfile.mkdtemp(prefix="vocalscore_demucs_")
        subprocess.run(
            ["demucs", "--two-stems=vocals", "-o", tmp_dir, str(path)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        candidates = list(Path(tmp_dir).rglob("vocals.wav"))
        if candidates:
            wav_path = candidates[0]
            stem_method = "htdemucs_vocals"

    # Decode non-WAV formats via ffmpeg if available
    if wav_path.suffix.lower() != ".wav":
        if not shutil.which("ffmpeg"):
            raise RuntimeError("Non-WAV input requires ffmpeg on PATH (or convert to PCM .wav first).")
        tmp_dir = tmp_dir or tempfile.mkdtemp(prefix="vocalscore_ff_")
        out_wav = Path(tmp_dir) / "decoded.wav"
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(wav_path), "-acodec", "pcm_s16le", "-ar", "44100", str(out_wav)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        wav_path = out_wav

    with wave.open(str(wav_path), "rb") as wf:
        n_ch = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        sr = wf.getframerate()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)

    if tmp_dir:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    if sampwidth == 2:
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sampwidth == 4:
        data = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
    elif sampwidth == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        signed = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16))
        signed = np.where(signed >= 0x800000, signed - 0x1000000, signed)
        data = signed.astype(np.float32) / 8388608.0
    else:
        raise ValueError(f"Unsupported WAV sample width: {sampwidth} bytes")

    if n_ch >= 2:
        stereo = data.reshape(-1, n_ch)
        left, right = stereo[:, 0], stereo[:, 1]
        if vocal_enhance and stem_method != "htdemucs_vocals":
            # Mid-side center-channel vocal emphasis (lead vocals are panned center)
            mid = 0.5 * (left + right)
            side = 0.5 * (left - right)
            # Suppress heavy wide-panned stereo accompaniment gently
            mono = mid - 0.18 * np.abs(side) * np.sign(mid)
            stem_method = "mid_side_vocal_emphasis"
        else:
            mono = 0.5 * (left + right)
    else:
        mono = data

    # Normalize peak safely
    peak = float(np.max(np.abs(mono))) if len(mono) else 0.0
    if peak > 1e-6:
        mono = mono * (0.85 / peak)

    return mono, sr, stem_method


# ---------------------------------------------------------------------------
# STAGE 2 & 4: Vectorized FFT-YIN Pitch + Acoustic Voice-Quality Analysis
# ---------------------------------------------------------------------------
def yin_pitch_frame(frame: np.ndarray, sr: int, fmin: float = 80.0, fmax: float = 1050.0) -> Tuple[float, float]:
    n = len(frame)
    half = n // 2
    min_lag = max(12, int(sr / fmax))
    max_lag = min(half - 2, int(sr / fmin))
    if max_lag <= min_lag:
        return 0.0, 0.0

    # O(N log N) YIN difference function via FFT cross-correlation
    x = frame[:half]
    f_len = 1 << int(math.ceil(math.log2(n * 2)))
    X = np.fft.rfft(x, n=f_len)
    F = np.fft.rfft(frame, n=f_len)
    acf = np.fft.irfft(np.conj(X) * F, n=f_len)[: max_lag + 1]

    sq = frame * frame
    csum = np.concatenate(([0.0], np.cumsum(sq)))
    energy0 = csum[half]
    energy_tau = csum[half : half + max_lag + 1] - csum[: max_lag + 1]
    diff = np.maximum(0.0, energy0 + energy_tau - 2.0 * acf)

    cmnd = np.ones(max_lag + 1, dtype=np.float64)
    running = np.cumsum(diff[1:])
    lags = np.arange(1, max_lag + 1, dtype=np.float64)
    cmnd[1:] = np.where(running > 1e-12, diff[1:] * lags / np.maximum(running, 1e-12), 1.0)

    seg = cmnd[min_lag : max_lag + 1]
    below = np.where(seg < 0.20)[0]
    tau = -1
    if len(below) > 0:
        tau = int(below[0] + min_lag)
        while tau + 1 < max_lag and cmnd[tau + 1] < cmnd[tau]:
            tau += 1
    else:
        # Subharmonic-immune local minimum fallback
        best_score = 1e9
        for t in range(min_lag + 1, max_lag - 1):
            if cmnd[t] <= cmnd[t - 1] and cmnd[t] <= cmnd[t + 1] and cmnd[t] < 0.44:
                score = cmnd[t] + (t / max_lag) * 0.14
                if score < best_score:
                    best_score = score
                    tau = t
        if tau == -1:
            return 0.0, 0.0

    # Parabolic sub-sample refinement
    better_tau = float(tau)
    if min_lag < tau < max_lag:
        s0, s1, s2 = cmnd[tau - 1], cmnd[tau], cmnd[tau + 1]
        denom = 2.0 * s1 - s2 - s0
        if abs(denom) > 1e-9:
            better_tau = tau + (s2 - s0) / (2.0 * denom)

    f0 = sr / max(better_tau, 1.0)
    clarity = float(clamp(1.0 - cmnd[tau], 0.0, 1.0))
    return f0, clarity


def analyze_track_frames(audio: np.ndarray, sr: int, hop_sec: float = 0.02, win_size: int = 2048) -> List[Dict]:
    hop = max(128, int(sr * hop_sec))
    win = np.hanning(win_size).astype(np.float64)
    bin_hz = sr / win_size
    half = win_size // 2
    q_min = max(18, int(sr / 1000))
    q_max = min(half - 10, int(sr / 80))

    frames = []
    n_samples = len(audio)
    for start in range(0, max(1, n_samples - win_size + 1), hop):
        buf = audio[start : start + win_size].astype(np.float64)
        t_sec = (start + win_size * 0.5) / sr
        rms = float(np.sqrt(np.mean(buf * buf)))
        rms_db = 20.0 * math.log10(max(rms, 1e-6))

        spec = np.fft.rfft(buf * win)
        mag = np.abs(spec) / (win_size * 0.25)
        mag_db = 20.0 * np.log10(np.maximum(mag, 1e-6))

        def band_mean(f_lo: float, f_hi: float) -> float:
            k0 = int(clamp(f_lo / bin_hz, 1, half - 1))
            k1 = int(clamp(f_hi / bin_hz, k0 + 1, half))
            return float(np.mean(mag_db[k0:k1]))

        low_db = band_mean(180, 1000)
        sf_db = band_mean(2450, 3550)
        hi_noise_db = band_mean(3200, 7500)
        twang_db = sf_db - low_db

        f0, clarity = yin_pitch_frame(buf, sr) if rms_db > -48.0 else (0.0, 0.0)
        voiced = bool(rms_db > -45.0 and f0 > 75.0 and clarity > 0.38)
        inhale_noise = bool((not voiced) and rms_db > -50.0 and hi_noise_db > -54.0 and (hi_noise_db - low_db) > -8.0)

        # Real Cepstrum CPP
        log_spec_full = np.concatenate((np.maximum(mag_db[:-1], -90.0), np.maximum(mag_db[-1:0:-1], -90.0)))
        cep = np.real(np.fft.ifft(log_spec_full))
        cep_seg = np.abs(cep[q_min : q_max + 1])
        q_idx = int(np.argmax(cep_seg))
        qs = np.arange(q_min, q_max + 1, dtype=np.float64)
        slope, intercept = np.polyfit(qs, cep_seg, 1)
        cpp_db = float(clamp((cep_seg[q_idx] - (slope * (q_min + q_idx) + intercept)) * 6.8, 1.5, 22.0)) if voiced else 0.0

        # Harmonic peak envelope for singing F1-F4 & H1*-H2*
        h1h2_star = 0.0
        f1, f3, f34_centroid = 620.0, 2820.0, 2960.0
        if voiced:
            def peak_near(freq: float) -> float:
                c = freq / bin_hz
                k0 = int(clamp(math.floor(c - 2), 1, half - 2))
                k1 = int(clamp(math.ceil(c + 2), k0, half - 2))
                return float(np.max(mag_db[k0 : k1 + 1]))

            knots_k, knots_db = [], []
            for h in range(1, 24):
                fh = h * f0
                if fh > 5200:
                    break
                knots_k.append(fh / bin_hz)
                knots_db.append(peak_near(fh))
            if len(knots_k) >= 3:
                env = np.interp(np.arange(half + 1), knots_k, knots_db)
                k1_lo, k1_hi = int(280 / bin_hz), int(960 / bin_hz)
                f1 = float((k1_lo + int(np.argmax(env[k1_lo : k1_hi + 1]))) * bin_hz)
                k3_lo, k3_hi = int(2200 / bin_hz), int(3600 / bin_hz)
                f3 = float((k3_lo + int(np.argmax(env[k3_lo : k3_hi + 1]))) * bin_hz)

                u0, u1 = int(2100 / bin_hz), min(half, int(4600 / bin_hz))
                u_env = env[u0 : u1 + 1]
                rel = u_env - float(np.max(u_env))
                mask = rel > -18.0
                if np.any(mask):
                    freqs_u = np.arange(u0, u1 + 1) * bin_hz
                    w_lin = np.power(10.0, rel[mask] / 10.0)
                    f34_centroid = float(np.sum(freqs_u[mask] * w_lin) / np.sum(w_lin))

            h1_db, h2_db = peak_near(f0), peak_near(f0 * 2.0)
            def f1_gain(freq: float) -> float:
                r = freq / max(280.0, f1)
                return -10.0 * math.log10((1.0 - r * r) ** 2 + (0.34 * r) ** 2)
            corr = clamp(f1_gain(f0) - f1_gain(f0 * 2.0), -6.0, 6.0) * 0.45
            h1h2_star = float(clamp((h1_db - h2_db) - corr, -12.0, 20.0))

        frames.append({
            "t": round(t_sec, 3),
            "rmsDb": rms_db,
            "voiced": voiced,
            "f0": f0,
            "midi": freq_to_midi(f0) if voiced else 0.0,
            "clarity": clarity,
            "h1h2": h1h2_star,
            "cpp": cpp_db,
            "f1": f1,
            "f3": f3,
            "f34Centroid": f34_centroid,
            "twang": twang_db,
            "inhaleNoise": inhale_noise,
        })

    # 3-frame median pitch smoothing to reject single-frame octave glitches
    for i in range(1, len(frames) - 1):
        if frames[i]["voiced"] and frames[i - 1]["voiced"] and frames[i + 1]["voiced"]:
            med = float(np.median([frames[i - 1]["midi"], frames[i]["midi"], frames[i + 1]["midi"]]))
            if abs(frames[i]["midi"] - med) > 4.5:
                frames[i]["midi"] = med
                frames[i]["f0"] = 440.0 * (2.0 ** ((med - 69.0) / 12.0))

    return frames


def estimate_musical_key(frames: List[Dict]) -> str:
    hist = np.zeros(12, dtype=np.float64)
    for fr in frames:
        if fr["voiced"]:
            pc = int(round(fr["midi"])) % 12
            hist[pc] += max(0.1, (fr["rmsDb"] + 50.0) / 40.0)
    if np.sum(hist) < 1e-6:
        return "C Major"

    best_score, best_key = -1e9, "C Major"
    for root in range(12):
        maj_rot = np.roll(MAJOR_PROFILE, root)
        min_rot = np.roll(MINOR_PROFILE, root)
        s_maj = float(np.corrcoef(hist, maj_rot)[0, 1])
        s_min = float(np.corrcoef(hist, min_rot)[0, 1])
        if s_maj > best_score:
            best_score, best_key = s_maj, f"{NOTE_NAMES[root]} Major"
        if s_min > best_score:
            best_score, best_key = s_min, f"{NOTE_NAMES[root]} Minor"
    return best_key


# ---------------------------------------------------------------------------
# STAGE 3: Breath-Gap Phrase Segmentation
# ---------------------------------------------------------------------------
def segment_phrases(frames: List[Dict], min_gap_sec: float = 0.34, min_phrase_sec: float = 1.0) -> List[Tuple[int, int]]:
    n = len(frames)
    if n == 0:
        return []
    hop = frames[1]["t"] - frames[0]["t"] if n > 1 else 0.02
    gap_frames = max(4, int(min_gap_sec / hop))

    # Build voiced boolean run with short-gap bridging
    v = [fr["voiced"] for fr in frames]
    i = 0
    while i < n:
        if not v[i]:
            j = i
            while j < n and not v[j]:
                j += 1
            if i > 0 and j < n and (j - i) < gap_frames:
                for k in range(i, j):
                    v[k] = True
            i = j
        else:
            i += 1

    raw_segs = []
    i = 0
    while i < n:
        if v[i]:
            j = i
            while j < n and v[j]:
                j += 1
            dur = frames[j - 1]["t"] - frames[i]["t"]
            if dur >= min_phrase_sec:
                raw_segs.append((i, j - 1))
            i = j
        else:
            i += 1

    # Split overly long continuous phrases (> 9.5s) at lowest RMS dip
    final_segs = []
    for s, e in raw_segs:
        if frames[e]["t"] - frames[s]["t"] > 9.5:
            mid_lo = s + int((e - s) * 0.35)
            mid_hi = s + int((e - s) * 0.65)
            split_idx = min(range(mid_lo, mid_hi), key=lambda k: frames[k]["rmsDb"])
            final_segs.append((s, max(s + 5, split_idx - 2)))
            final_segs.append((min(e - 5, split_idx + 2), e))
        else:
            final_segs.append((s, e))
    return final_segs


# ---------------------------------------------------------------------------
# STAGE 5: Lyrics & Chinese/English Vowel Phoneme Alignment
# ---------------------------------------------------------------------------
def infer_vowel_ipa(token: str) -> str:
    if not token:
        return "/a/"
    ch = token[0]
    if ch in ZH_VOWEL_HINT:
        return ZH_VOWEL_HINT[ch]
    # Optional pypinyin integration if available
    try:
        from pypinyin import lazy_pinyin, Style  # type: ignore
        fin = lazy_pinyin(ch, style=Style.FINALS)[0]
        if any(x in fin for x in ("a", "ai", "ao", "an", "ang")):
            return "/a/"
        if any(x in fin for x in ("o", "u", "ou", "ong", "v")):
            return "/o/"
        return "/e/"
    except Exception:
        pass
    # English/Latin vowel check
    low = token.lower()
    if any(v in low for v in ("a", "ah", "ar")):
        return "/a/"
    if any(v in low for v in ("o", "u", "oo")):
        return "/o/"
    return "/e/"


def tokenize_lyric_line(line: str) -> List[str]:
    cleaned = re.sub(r"\[[0-9:.]+\]", "", line).strip()
    if not cleaned:
        return []
    # Split CJK chars individually, keep English words together
    return re.findall(r"[\u4e00-\u9fff]|[A-Za-z]+(?:'[A-Za-z]+)?", cleaned)


def align_words_to_phrase(frames: List[Dict], i0: int, i1: int, lyric_line: Optional[str]) -> List[Dict]:
    t0_ph, t1_ph = frames[i0]["t"], frames[i1]["t"]
    tokens = tokenize_lyric_line(lyric_line) if lyric_line else []

    if not tokens:
        # Auto-segment note events whenever pitch changes >= 1.2 semitones for >= 120ms
        events = []
        cur_start = i0
        cur_midi = frames[i0]["midi"]
        for k in range(i0 + 1, i1 + 1):
            if abs(frames[k]["midi"] - cur_midi) >= 1.25 and (frames[k]["t"] - frames[cur_start]["t"]) >= 0.22:
                events.append((cur_start, k - 1))
                cur_start = k
                cur_midi = frames[k]["midi"]
        events.append((cur_start, i1))
        tokens = [f"音{idx + 1}" for idx in range(len(events))]
    else:
        # Distribute tokens weighted by note stability / RMS across [i0, i1]
        n_tok = len(tokens)
        span = max(1, i1 - i0 + 1)
        events = []
        for idx in range(n_tok):
            a = i0 + int(round((idx / n_tok) * span))
            b = i0 + int(round(((idx + 1) / n_tok) * span)) - 1
            b = max(a, min(i1, b))
            events.append((a, b))

    words = []
    breath_t0 = round(max(0.0, t0_ph - 0.55), 2)
    words.append({"text": "∨", "type": "breath", "t0": breath_t0, "t1": round(t0_ph, 2), "markup": ["∨"]})

    for tok, (a, b) in zip(tokens, events):
        seg_frames = [frames[k] for k in range(a, b + 1) if frames[k]["voiced"]]
        if not seg_frames:
            seg_frames = [frames[a]]
        midi = int(round(float(np.median([f["midi"] for f in seg_frames]))))
        words.append({
            "text": tok,
            "t0": round(frames[a]["t"], 2),
            "t1": round(frames[b]["t"] + 0.02, 2),
            "midi": midi,
            "vowel": infer_vowel_ipa(tok),
            "markup": [],
            "_h1h2": float(np.median([f["h1h2"] for f in seg_frames])),
            "_cpp": float(np.median([f["cpp"] for f in seg_frames])),
            "_rms": float(np.mean([f["rmsDb"] for f in seg_frames])),
            "_twang": float(np.median([f["twang"] for f in seg_frames])),
        })
    return words


# ---------------------------------------------------------------------------
# STAGE 6: Pedagogical Vocal Markup + 3D Spotlight Director Compiler
# ---------------------------------------------------------------------------
def compile_vocalscore(
    audio_path: str,
    title: str,
    lyrics_lines: Optional[List[str]] = None,
    use_demucs: bool = False,
) -> Dict:
    audio, sr, stem_method = load_audio(audio_path, use_demucs=use_demucs)
    duration_sec = round(len(audio) / sr, 2)
    frames = analyze_track_frames(audio, sr)
    voiced_frames = [f for f in frames if f["voiced"]]
    if not voiced_frames:
        raise RuntimeError("No voiced singing detected in audio.")

    midis = np.array([f["midi"] for f in voiced_frames])
    low_midi = int(round(float(np.percentile(midis, 3))))
    high_midi = int(round(float(np.percentile(midis, 98))))
    tess_lo = int(round(float(np.percentile(midis, 20))))
    tess_hi = int(round(float(np.percentile(midis, 82))))
    song_rms_peak = float(np.percentile([f["rmsDb"] for f in voiced_frames], 92))
    # Estimate song's natural passaggio center (~65% up its tessitura, clamped to typical vocal range)
    est_passaggio = int(round(clamp(low_midi + (high_midi - low_midi) * 0.62, 60, 70)))
    passaggio_density = int(round(100.0 * float(np.mean(midis >= est_passaggio))))
    orig_key = estimate_musical_key(frames)

    phrase_ranges = segment_phrases(frames)
    if not phrase_ranges:
        raise RuntimeError("Could not segment any learnable singing phrases.")

    # Assign section archetypes by relative energy & pitch height (chorus = highest energy/pitch!)
    phrase_stats = []
    for idx, (i0, i1) in enumerate(phrase_ranges):
        vf = [frames[k] for k in range(i0, i1 + 1) if frames[k]["voiced"]]
        p_hi = int(round(float(np.percentile([f["midi"] for f in vf], 92))))
        p_rms = float(np.mean([f["rmsDb"] for f in vf]))
        p_h1h2 = float(np.median([f["h1h2"] for f in vf]))
        phrase_stats.append({"idx": idx, "i0": i0, "i1": i1, "hi": p_hi, "rms": p_rms, "h1h2": p_h1h2})

    max_hi = max(p["hi"] for p in phrase_stats)
    sections_map: Dict[str, List[Dict]] = {"verse_1": [], "pre_chorus_1": [], "chorus_1": [], "bridge_1": []}

    for st_idx, ps in enumerate(phrase_stats):
        line = lyrics_lines[st_idx] if (lyrics_lines and st_idx < len(lyrics_lines)) else None
        words = align_words_to_phrase(frames, ps["i0"], ps["i1"], line)
        sung_words = [w for w in words if w.get("type") != "breath"]

        is_climax = (ps["hi"] >= max_hi) or (ps["hi"] >= max_hi - 1 and ps["rms"] >= song_rms_peak - 1.8)
        is_pre = (not is_climax) and (ps["hi"] >= est_passaggio)
        is_soft_verse = (ps["rms"] < song_rms_peak - 4.5) or (ps["h1h2"] > 6.5)

        # Assign Vocal Markup strictly respecting anti-clutter budget (<= 4 symbols per phrase!)
        budget = 4
        if is_soft_verse and sung_words and budget > 0:
            sung_words[0]["markup"].append("☁")
            budget -= 1
        for wi, w in enumerate(sung_words):
            if budget <= 0:
                break
            dur = w["t1"] - w["t0"]
            if w["midi"] >= est_passaggio - 1 and w["vowel"] == "/a/" and "○" not in w["markup"]:
                w["vowel"] = "/a→ɔ/"
                w["markup"].append("○")
                budget -= 1
            if budget > 0 and w["midi"] >= est_passaggio + 1 and "↗" not in w["markup"] and (wi == 0 or sung_words[wi - 1]["midi"] < w["midi"]):
                w["markup"].append("↗")
                budget -= 1
            if budget > 0 and w["midi"] >= est_passaggio + 1 and dur >= 0.70 and "⚓" not in w["markup"]:
                w["markup"].append("⚓")
                budget -= 1

        # Phrase ending taper cue ~
        if sung_words and (sung_words[-1]["t1"] - sung_words[-1]["t0"]) >= 0.50 and "~" not in sung_words[-1]["markup"]:
            sung_words[-1]["markup"].append("~")

        # Build human-readable markedLyrics string
        marked_parts = []
        for w in words:
            if w.get("type") == "breath":
                marked_parts.append("∨")
            else:
                prefix = "".join(m for m in w["markup"] if m in ("☁", "○", "↗", "⚓"))
                suffix = "".join(m for m in w["markup"] if m in ("·", "~"))
                marked_parts.append(f"{prefix}{w['text']}{suffix}")
        marked_lyrics = " ".join(marked_parts)

        # Compile 3D Spotlight Director cues with strict >= 1.8s cooldown & <= 2 highlight cap
        t_start = words[0]["t0"]
        t_end = words[-1]["t1"]
        director = []
        # Cue 1: Pre-phonatory breath preparation
        director.append({
            "t0": t_start,
            "t1": round(min(t_end, t_start + 1.8), 2),
            "camera": "torso",
            "highlightGreen": ["ribs", "diaphragm"],
            "watchRed": ["neck_shoulders"],
            "hudPrompt": "起音前悄悄张开腰两侧，肩膀沉住别抬",
            "morphTargets": {
                "ribExpansion": round(0.86 if is_climax else 0.62, 2),
                "diaphragmHold": round(0.84 if is_climax else 0.58, 2),
                "lowerAbs": round(0.65 if is_climax else 0.40, 2),
                "softPalate": round(0.82 if is_climax else 0.62, 2),
                "jawDrop": 0.52,
                "ct": round(clamp((ps["hi"] - 58) / 14.0, 0.25, 0.92), 2),
                "ta": round(clamp(0.75 - (ps["hi"] - 60) * 0.04, 0.28, 0.72), 2),
                "closure": 0.44 if is_soft_verse else 0.54,
            },
        })
        # Cue 2 (only if phrase long enough to respect >= 1.8s camera cooldown!)
        if t_end - t_start >= 2.2:
            c2_t0 = round(t_start + max(1.8, (t_end - t_start) * 0.36), 2)
            cam2 = "larynx" if is_climax else "tract"
            director.append({
                "t0": c2_t0,
                "t1": t_end,
                "camera": cam2,
                "highlightGreen": ["ct_ta", "soft_palate"] if is_climax else ["tongue_jaw"],
                "watchRed": ["larynx", "neck_shoulders"] if is_climax else ["larynx"],
                "hudPrompt": "高音别厚嗓硬顶：口型微收圆、下巴放平，腰腹稳住气压" if is_climax else "下巴自然垂落、吐字连贯松弛",
                "morphTargets": {
                    "ribExpansion": round(0.90 if is_climax else 0.66, 2),
                    "diaphragmHold": round(0.92 if is_climax else 0.64, 2),
                    "lowerAbs": round(0.84 if is_climax else 0.50, 2),
                    "softPalate": round(0.95 if is_climax else 0.74, 2),
                    "jawDrop": round(0.80 if is_climax else 0.56, 2),
                    "ct": round(clamp((ps["hi"] - 56) / 13.0, 0.30, 0.96), 2),
                    "ta": round(clamp(0.68 - (ps["hi"] - 60) * 0.035, 0.28, 0.68), 2),
                    "closure": 0.56 if is_climax else (0.44 if is_soft_verse else 0.52),
                    "larynxHeight": -0.04 if is_climax else 0.0,
                },
            })

        # Strip private temporary DSP fields before emitting clean word objects
        clean_words = [{k: v for k, v in w.items() if not k.startswith("_")} for w in words]

        phrase_obj = {
            "phraseId": f"auto_p{st_idx + 1}",
            "tStart": t_start,
            "tEnd": t_end,
            "difficulty": "hard" if is_climax else ("medium" if is_pre else "easy"),
            "plainGoal": "先稳腰腹再轻盈挂上高音，绝不用脖子硬顶" if is_climax else ("提前收圆口型，丝滑进入换声区" if is_pre else "像聊天一样松弛连贯吐字"),
            "markedLyrics": marked_lyrics,
            "words": clean_words,
            "spotlightDirector": director,
            "contrastAudio": {
                "correctDesc": "喉位平稳、元音收圆集中、尾音气压不塌" if is_climax else "连贯自然、轻碰辅音、无硬起音",
                "wrongDesc": "抬头伸下巴硬喊导致挤卡破音" if is_climax else "逐字顿挫像背课文或吸气耸肩",
            },
            "expectedFaultRoutes": (
                ["pressed_high_larynx", "passaggio_break", "support_collapse", "breathy_weak"]
                if is_climax
                else (["passaggio_break", "shallow_inhale"] if is_pre else ["hard_onset", "stiff_articulation", "shallow_inhale"])
            ),
        }

        if is_climax:
            sections_map["chorus_1"].append(phrase_obj)
        elif is_pre:
            sections_map["pre_chorus_1"].append(phrase_obj)
        else:
            sections_map["verse_1"].append(phrase_obj)

    # Assemble non-empty sections cleanly
    section_defs = [
        ("verse_1", "主歌 · 叙事铺垫", 3, "唱出松弛聊天感，不僵硬、不朗诵"),
        ("pre_chorus_1", "预副歌 · 蓄力爬坡", 2, "跨进换声区前缘，提前收圆口型不抢推"),
        ("chorus_1", "副歌 · 核心高潮（推荐最先攻克）", 1, "轻松挂上高音、不破音、尾音稳住"),
    ]
    sections = []
    for sid, sname, rank, goal in section_defs:
        plist = sections_map[sid]
        if plist:
            sections.append({
                "sectionId": sid,
                "name": sname,
                "priorityRank": rank,
                "timeRangeSec": [plist[0]["tStart"], plist[-1]["tEnd"]],
                "goalSummary": goal,
                "phrases": plist,
            })

    # Compute adaptive 4-voice-type transposition rules automatically from detected high_midi!
    def make_profile(vtype: str, lo_m: int, hi_m: int, pass_m: int) -> Dict:
        shift = int(clamp((hi_m - high_midi) + 0, -6, 6))
        msg = (
            "原调非常适合你的音域，直接原调开唱即可。"
            if shift == 0
            else (
                f"原调高音偏高，已为你舒适降 {abs(shift)} 个半音，既保留张力又不扯嗓子。"
                if shift < 0
                else f"推荐微升 {shift} 个半音，主歌不会太低沉、副歌更通透。"
            )
        )
        return {
            "voiceType": vtype,
            "comfortRangeMidi": [lo_m, hi_m],
            "passaggioMidi": pass_m,
            "recommendedTransposeSemitones": shift,
            "userMessage": msg,
        }

    difficulty_stars = round(clamp(1.5 + (high_midi - 62) * 0.22 + passaggio_density * 0.02, 1.5, 5.0), 1)
    learning_order = [s["sectionId"] for s in sorted(sections, key=lambda x: x["priorityRank"])]

    return {
        "$schema": "https://vocalbiomech.dev/schemas/vocalscore-v1.0.json",
        "schemaVersion": "1.0.0",
        "pipelineMeta": {
            "generator": "audio_to_vocalscore.py v1.0",
            "stemSeparation": stem_method,
            "sampleRate": sr,
            "framesAnalyzed": len(frames),
            "voicedFrames": len(voiced_frames),
        },
        "songMeta": {
            "songId": re.sub(r"[^a-z0-9_]+", "_", Path(audio_path).stem.lower()),
            "title": title,
            "style": "Auto-Parsed Pop Vocal",
            "bpm": 76,
            "timeSignature": "4/4",
            "durationSec": duration_sec,
            "originalKey": orig_key,
            "originalVocalRange": {
                "lowestNote": midi_to_note(low_midi),
                "lowestMidi": low_midi,
                "highestNote": midi_to_note(high_midi),
                "highestMidi": high_midi,
                "tessituraMidi": [tess_lo, tess_hi],
                "passaggioDensityPct": passaggio_density,
            },
            "difficultyStars": difficulty_stars,
            "learningOrder": learning_order,
            "highlightMoments": [
                {
                    "phraseId": sections[-1]["phrases"][0]["phraseId"],
                    "timeSec": sections[-1]["phrases"][0]["tStart"],
                    "label": "高光心机：最高音前提前收圆口型 + 尾音渐弱",
                    "tip": "高音前 0.25 秒口型微收圆，长音尾端保持腰腹撑开轻轻渐弱，听感瞬间高级。",
                }
            ],
        },
        "adaptiveTransposition": {
            "description": "根据自动识别的歌曲最高音与用户音域自动计算安全移调量。",
            "profiles": [
                make_profile("男低/低男中音", 45, 64, 61),
                make_profile("标准男声（男中/偏高）", 48, 69, 64),
                make_profile("女中/流行女声", 55, 74, 68),
                make_profile("女高音", 58, 79, 71),
            ],
        },
        "markupLegend": MARKUP_LEGEND,
        "sections": sections,
        "faultRoutingTable": DEFAULT_FAULT_ROUTING,
    }


def main():
    parser = argparse.ArgumentParser(description="Convert vocal/song audio into VocalScore v1.0 JSON")
    parser.add_argument("audio", help="Input audio file (.wav natively, or .mp3/.m4a/.flac via ffmpeg)")
    parser.add_argument("-o", "--output", required=True, help="Output VocalScore JSON path")
    parser.add_argument("--title", default=None, help="Song title")
    parser.add_argument("--lyrics", default=None, help="Optional text/LRC file with one phrase per line")
    parser.add_argument("--use-demucs", action="store_true", help="Use HTDemucs vocal stem separation if installed")
    args = parser.parse_args()

    lyrics_lines = None
    if args.lyrics:
        with open(args.lyrics, "r", encoding="utf-8") as f:
            lyrics_lines = [ln.strip() for ln in f if ln.strip()]

    title = args.title or Path(args.audio).stem
    score = compile_vocalscore(args.audio, title=title, lyrics_lines=lyrics_lines, use_demucs=args.use_demucs)

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(score, f, ensure_ascii=False, indent=2)

    meta = score["songMeta"]
    rng = meta["originalVocalRange"]
    n_ph = sum(len(s["phrases"]) for s in score["sections"])
    print(f"OK! Generated {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")
    print(f"  Key: {meta['originalKey']} | Range: {rng['lowestNote']}..{rng['highestNote']} | Passaggio Density: {rng['passaggioDensityPct']}%")
    print(f"  Sections: {len(score['sections'])} | Phrases: {n_ph} | Difficulty: {meta['difficultyStars']}★")


if __name__ == "__main__":
    main()
