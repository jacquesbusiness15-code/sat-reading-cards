"""Records the pronunciation of every word the app can show, with the Kokoro voice "af_bella" from voice-studio.

Run it with voice-studio's Python after adding passages or practice questions; it only records words that have no clip yet:

    ~/dev/voice-studio/backend/venv/bin/python scripts/make-audio.py

With --all it records every word again (after changing the voice or the MP3 settings), keeping the file names.
If the graphics card is full, run it on the processor: CUDA_VISIBLE_DEVICES= ~/dev/voice-studio/...

It writes content/audio/NNNN.mp3, content/audio/index.json (word -> file) and src/lib/audioClips.ts, which
embeds every clip as a data link: Expo allows at most 1000 files per in-app update, so the clips cannot be
separate assets.
"""
import glob, json, os, subprocess, sys, tempfile

VOICE = "af_bella"
# Single words in mono: 16 kHz (wideband speech) at 24 kbit/s keeps them clear at half the size of 24 kHz/48 kbit/s.
RATE, BITRATE = "16000", "24k"
STUDIO = os.path.expanduser("~/dev/voice-studio/backend")
os.environ["HF_HOME"] = STUDIO + "/models"
os.environ["HUGGINGFACE_HUB_CACHE"] = STUDIO + "/models/hub"
os.environ["HF_HUB_OFFLINE"] = "1"

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
audio = os.path.join(root, "content/audio")
os.makedirs(audio, exist_ok=True)
index_path = os.path.join(audio, "index.json")
index = json.load(open(index_path)) if os.path.exists(index_path) else {}

# Every flashcard word (the glossary lemmas) and every basic word, as the app says them: lowercased.
words = set(json.load(open(os.path.join(root, "content/basic.json"))))
for f in glob.glob(os.path.join(root, "content/texts/*.json")) + glob.glob(os.path.join(root, "content/questions/*.json")):
    for entry in json.load(open(f))["glossary"].values():
        words.add(entry["lemma"].lower())
missing = sorted(w for w in words if "--all" in sys.argv or w not in index)
print(f"{len(words)} words, {len(missing)} to record")

if missing:
    import numpy as np, soundfile as sf
    from kokoro import KPipeline
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    n = max([int(v[:-4]) for v in index.values()], default=0)
    import unicodedata
    def speak(text):
        return [r.audio.cpu().numpy() if hasattr(r.audio, "cpu") else np.asarray(r.audio) for r in pipe(text, voice=VOICE, speed=0.9)]
    for w in missing:
        chunks = speak(w)
        if not chunks:
            # The English voice can return nothing for a name with accents ("xoán"); say it without them.
            chunks = speak(unicodedata.normalize("NFKD", w).encode("ascii", "ignore").decode())
        if not chunks:
            print(f"no sound for {w!r}; skipped")
            continue
        if w in index:
            name = index[w]
        else:
            n += 1
            name = f"{n:04d}.mp3"
        with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
            sf.write(tmp.name, np.concatenate(chunks), 24000)
            # Cut the silence at both ends, leave a short tail, and store as a small mono MP3.
            trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,apad=pad_dur=0.08"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-af", trim, "-ac", "1", "-ar", RATE, "-b:a", BITRATE, os.path.join(audio, name)], check=True)
        index[w] = name
        # Saved after every word, so a run that stops halfway keeps what it recorded.
        json.dump(index, open(index_path, "w"), ensure_ascii=False, indent=0, sort_keys=True)

import base64
lines = ["// Written by scripts/make-audio.py: the recorded pronunciation of each word, embedded as data links.", "export const audioClips: Record<string, string> = {"]
for w in sorted(index):
    data = base64.b64encode(open(os.path.join(audio, index[w]), "rb").read()).decode()
    lines.append(f"  {json.dumps(w, ensure_ascii=False)}: 'data:audio/mpeg;base64,{data}',")
lines.append("};\n")
open(os.path.join(root, "src/lib/audioClips.ts"), "w").write("\n".join(lines))
print(f"{len(index)} clips embedded")
