const path = require("path");
const fs = require("fs");

let rec = null, loading = null;
function load(dir) {
  if (rec) return Promise.resolve(rec);
  if (loading) return loading;
  loading = (async () => {
    if (!fs.existsSync(path.join(dir, "encoder.int8.onnx"))) throw new Error("Модель распознавания речи не найдена");
    const sherpa = require("sherpa-onnx-node");
    rec = await sherpa.OfflineRecognizer.createAsync({
      featConfig: { sampleRate: 16000, featureDim: 64 },
      modelConfig: { transducer: { encoder: path.join(dir, "encoder.int8.onnx"), decoder: path.join(dir, "decoder.onnx"), joiner: path.join(dir, "joiner.onnx") }, tokens: path.join(dir, "tokens.txt"), numThreads: 4, provider: "cpu", modelType: "nemo_transducer" }
    });
    return rec;
  })().catch((e) => { loading = null; throw e; });
  return loading;
}
let chain = Promise.resolve();
function recognize(dir, samples, sampleRate = 16000) {
  const job = chain.then(async () => {
    const r = await load(dir);
    const f = samples instanceof Float32Array ? samples : Float32Array.from(samples);
    let peak = 0; for (let i = 0; i < f.length; i++) peak = Math.max(peak, Math.abs(f[i]));
    const pad = Math.round(sampleRate * 0.3), g = peak > 0.01 && peak < 0.5 ? Math.min(8, 0.6 / peak) : 1;
    const buf = new Float32Array(f.length + pad * 2);
    for (let i = 0; i < f.length; i++) buf[i + pad] = f[i] * g;
    const s = r.createStream();
    s.acceptWaveform({ samples: buf, sampleRate });
    await r.decodeAsync(s);
    return (r.getResult(s).text || "").trim();
  });
  chain = job.catch(() => {});
  return job;
}

let tts = null, ttsVoice = "", cacheDir = "";
const crypto = require("crypto");
async function warm(voice) {
  if (tts && ttsVoice === voice) return;
  const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");
  if (tts) try { tts.close(); } catch {}
  tts = null;
  const t = new MsEdgeTTS({ connectionTimeoutMs: 6000, synthesisTimeoutMs: 7000 });
  await t.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  tts = t; ttsVoice = voice;
}
let tchain = Promise.resolve();
function synth(text, voice, opts) {
  const j = tchain.then(() => Promise.race([
    synth1(text, voice, opts),
    new Promise((_, rej) => setTimeout(() => rej(new Error("tts slow")), 4500))
  ]));
  tchain = j.catch(() => {});
  return j;
}
async function synth1(text, voice = "ru-RU-DmitryNeural", opts = {}) {
  const clean = String(text).replace(/[*#_`~>|<]/g, " ").replace(/&/g, " и ").replace(/https?:\/\/\S+/g, "ссылка").replace(/\s+/g, " ").trim().slice(0, 600);
  if (!clean) return null;
  const file = cacheDir && clean.length < 80 ? path.join(cacheDir, crypto.createHash("md5").update(voice + JSON.stringify(opts) + clean).digest("hex") + ".mp3") : "";
  if (file && fs.existsSync(file)) return fs.readFileSync(file);
  for (let i = 0; i < 2; i++) {
    try {
      await warm(voice);
      const { audioStream } = tts.toStream(clean, { rate: opts.rate || "+5%", pitch: opts.pitch || "+0Hz" });
      const ch = []; for await (const c of audioStream) ch.push(c);
      const b = Buffer.concat(ch);
      if (!b.length) throw new Error("empty tts");
      if (file) { fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(file, b); }
      return b;
    } catch (e) { try { tts && tts.close(); } catch {} tts = null; if (i) throw e; }
  }
}
module.exports = { load, recognize, synth, warm: (v) => { tchain = tchain.then(() => warm(v)).catch(() => {}); }, cache: (d) => (cacheDir = d) };
