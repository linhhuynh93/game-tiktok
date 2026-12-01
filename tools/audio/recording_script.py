"""Writes assets/audio/lines/KICH_BAN_THU_AM.md: which lines to record (no viewer name) and which
are spoken by TTS (contain {name}/{gift}/{count}), with what is already recorded.

  python3 tools/audio/recording_script.py
"""
import json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
lines = json.load(open(os.path.join(ROOT, "scenarios/_lines.json"), encoding="utf-8"))["lines"]
rec_dir = os.path.join(ROOT, "assets/audio/lines")
have = {}
for f in os.listdir(rec_dir):
    m = re.match(r"^([^.-]+)(-\d+)?\.(wav|ogg|mp3)$", f)
    if m: have[m.group(1)] = have.get(m.group(1), 0) + 1

fixed = [l for l in lines if not re.search(r"\{(name|gift|count)\}", l["text"])]
dyn = [l for l in lines if l not in fixed]
out = ["# Kịch bản thu âm", "",
       "Thu các câu ở bảng 1 bằng giọng thật, lưu vào thư mục này, **tên file = id** (vd `tim_01.wav`).",
       "Muốn nhiều cách đọc cho một câu: `tim_01.wav`, `tim_01-2.wav`, `tim_01-3.wav` (game chọn ngẫu nhiên).",
       "Định dạng: WAV/OGG/MP3, mono, 44.1 kHz, cắt sát đầu đuôi, không nhạc nền. Không cần mở lại Unity: bấm Play là nhận.",
       "Câu ở bảng 2 có tên người xem nên luôn đọc bằng TTS (giọng Linh của macOS, chỉnh ở bridge/config/tts.json).",
       f"Câu chưa thu: game đọc tạm bằng TTS (tắt ở AudioConfig → ttsForMissingRecordings).", "",
       f"## 1. Cần thu ({sum(1 for l in fixed if l['id'] in have)}/{len(fixed)} đã có)", "",
       "| id | câu | đã thu |", "|---|---|---|"]
out += [f"| `{l['id']}` | {l['text']} | {have.get(l['id'], 0) or ''} |" for l in fixed]
out += ["", f"## 2. Đọc bằng TTS ({len(dyn)} câu)", "", "| id | câu |", "|---|---|"]
out += [f"| `{l['id']}` | {l['text']} |" for l in dyn]
path = os.path.join(rec_dir, "KICH_BAN_THU_AM.md")
open(path, "w", encoding="utf-8").write("\n".join(out) + "\n")
print(f"{path}: {len(fixed)} cần thu, {len(dyn)} TTS")
