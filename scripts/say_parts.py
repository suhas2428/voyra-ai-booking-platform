"""Says every text that make-parts.ts sends, and saves each one as an mp3 file."""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from TTS.utils.synthesizer import Synthesizer

MODEL = sys.argv[1]
SPEED = 1.15  # Its own pace is slower than people usually talk
QUIET = 0.02  # Compared with the loudest sound
EDGE_S = 0.05  # Kept around the words; lib/voice/cloud-voice.ts skips most of it
LOUDNESS = 0.1


def load():
    """The model's settings name folders of the computer that trained it, so they are corrected in a copy."""
    speakers = f"{MODEL}/fastpitch/speakers.pth"
    with open(f"{MODEL}/fastpitch/config.json") as file:
        config = json.load(file)
    config["speakers_file"] = config["model_args"]["speakers_file"] = speakers
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as file:
        json.dump(config, file)
    voice = Synthesizer(
        tts_checkpoint=f"{MODEL}/fastpitch/best_model.pth", tts_config_path=file.name, tts_speakers_file=speakers,
        vocoder_checkpoint=f"{MODEL}/hifigan/best_model.pth", vocoder_config=f"{MODEL}/hifigan/config.json")
    os.unlink(file.name)
    voice.tts_model.length_scale = 1 / SPEED
    return voice


def tidy(sound, rate):
    """Cuts the silence at both ends and gives every part the same loudness."""
    frame = rate // 100
    level = np.sqrt((sound[: len(sound) // frame * frame].reshape(-1, frame) ** 2).mean(1))
    loud = np.where(level > level.max() * QUIET)[0]
    edge = int(EDGE_S * rate)
    start, end = max(0, loud[0] * frame - edge), min(len(sound), (loud[-1] + 1) * frame + edge)
    lead, tail = edge - (loud[0] * frame - start), edge - (end - (loud[-1] + 1) * frame)
    speech = np.pad(sound[start:end], (lead, tail))
    voiced = level[level > level.max() * 0.1]
    speech = speech * (LOUDNESS / np.sqrt((voiced ** 2).mean()))
    return speech / max(1, np.abs(speech).max() / 0.97)


voice = load()
rate = voice.output_sample_rate
jobs = json.load(sys.stdin)
for number, job in enumerate(jobs, 1):
    # A part that ends with a comma or nothing goes on, so it must not sound like the end of a sentence.
    text = job["text"] if job["text"][-1] in ".?!," else job["text"] + ","
    sound = tidy(np.array(voice.tts(text, speaker_name="female", split_sentences=False), dtype=np.float32), rate)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-b:a", "48k", job["file"]],
                   input=sound.astype(np.float32).tobytes(), check=True)
    if number % 100 == 0 or number == len(jobs):
        print(f"{number} of {len(jobs)}", flush=True)
