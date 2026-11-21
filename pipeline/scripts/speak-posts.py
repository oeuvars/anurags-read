# /// script
# requires-python = "==3.11.*"
# dependencies = [
#   "chatterbox-tts==0.1.7",
#   # Chatterbox's watermarker imports pkg_resources, which setuptools 81 removed.
#   "setuptools<81",
# ]
# ///
"""
Render each script in data/narrations.json to speech with Chatterbox Turbo on this Mac's GPU.

Writes data/audio/<post id>.<hash>.m4a, where the hash covers the script, the reference voice and the
settings, so a post is rendered again only when one of them changes. Chatterbox runs at about half real
time on an M2, so a 4 minute post takes about 8 minutes. Encoding uses macOS afconvert.
Usage: bun run speak [post id ...]
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import torch
import torchaudio
from chatterbox.tts_turbo import ChatterboxTurboTTS

from constants import SPEECH_CONFIG

ids = set(sys.argv[1:])
narrations = json.loads(Path(SPEECH_CONFIG["narrations_path"]).read_text())
unknown = ids - narrations.keys()
if unknown:
    sys.exit(f"No narration for: {', '.join(sorted(unknown))}")

reference = Path(SPEECH_CONFIG["reference_path"])
voice_hash = hashlib.sha256(reference.read_bytes()).hexdigest()
out_dir = Path(SPEECH_CONFIG["out_dir"])
out_dir.mkdir(parents=True, exist_ok=True)


def file_name(post_id: str, script: str) -> str:
    key = json.dumps({"script": script, "voice": voice_hash, "config": SPEECH_CONFIG}, sort_keys=True)
    return f"{post_id}.{hashlib.sha256(key.encode()).hexdigest()[:12]}.m4a"


jobs = [
    (post_id, entry["script"], file_name(post_id, entry["script"]))
    for post_id, entry in narrations.items()
    if not ids or post_id in ids
]
queue = [job for job in jobs if not (out_dir / job[2]).exists()]
print(len(queue), "posts to speak", flush=True)
if not queue:
    sys.exit()

model = ChatterboxTurboTTS.from_pretrained(device="mps" if torch.backends.mps.is_available() else "cpu")
model.prepare_conditionals(str(reference))
pause = torch.zeros(1, int(model.sr * SPEECH_CONFIG["paragraph_pause_seconds"]))

for index, (post_id, script, name) in enumerate(queue, start=1):
    paragraphs = [paragraph.strip() for paragraph in script.split("\n\n") if paragraph.strip()]
    audio = torch.cat([part for paragraph in paragraphs for part in (model.generate(paragraph).cpu(), pause)], dim=1)

    wav = out_dir / f"{post_id}.wav"
    torchaudio.save(str(wav), audio, model.sr)
    subprocess.run(
        ["afconvert", "-f", "m4af", "-d", "aac", "-b", str(SPEECH_CONFIG["bitrate"]), str(wav), str(out_dir / name)],
        check=True,
    )
    wav.unlink()
    # Remove renders of this post's older script, voice or settings.
    for old in out_dir.glob(f"{post_id}.*.m4a"):
        if old.name != name:
            old.unlink()
    print(f"{index}/{len(queue)}", post_id, round(audio.shape[1] / model.sr / 60, 1), "min", flush=True)
