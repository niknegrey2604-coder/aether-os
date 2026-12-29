import json
import queue
import sys
import time

import sounddevice as sd
from vosk import KaldiRecognizer, Model

model_path = sys.argv[1]
seconds = float(sys.argv[2]) if len(sys.argv) > 2 else 6
model = Model(model_path)
recognizer = KaldiRecognizer(model, 16000)
audio = queue.Queue()

def callback(indata, frames, time_info, status):
    audio.put(bytes(indata))

deadline = time.time() + seconds
heard = ""
with sd.RawInputStream(samplerate=16000, blocksize=8000, dtype="int16", channels=1, callback=callback):
    while time.time() < deadline:
        try:
            data = audio.get(timeout=0.3)
        except queue.Empty:
            continue
        if recognizer.AcceptWaveform(data):
            part = json.loads(recognizer.Result()).get("text", "")
            if part:
                heard = (heard + " " + part).strip()
                if len(heard.split()) >= 2:
                    break
    tail = json.loads(recognizer.FinalResult()).get("text", "")
    if tail:
        heard = (heard + " " + tail).strip()

print(heard)
