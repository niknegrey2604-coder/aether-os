/* Захват микрофона, определение конца фразы и воспроизведение ответа */
window.Voice = (function () {
  const RATE = 16000;
  let stream, ctx, node, src, mode = null, cb = {}, chunks = [], pre = [], floor = 0.006, started = false, silence = 0, total = 0, voiced = 0, paused = false, busy = false;
  const V = { level: 0, get mode() { return mode; } };

  async function ensure() {
    if (stream) return;
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    ctx = new AudioContext({ sampleRate: RATE });
    src = ctx.createMediaStreamSource(stream);
    node = ctx.createScriptProcessor(1024, 1, 1);
    node.onaudioprocess = (e) => feed(new Float32Array(e.inputBuffer.getChannelData(0)));
    src.connect(node); node.connect(ctx.destination);
  }
  function release() { if (!stream) return; node.disconnect(); src.disconnect(); stream.getTracks().forEach((t) => t.stop()); ctx.close(); stream = null; V.level = 0; }
  function reset() { chunks = []; pre = []; started = false; silence = 0; total = 0; voiced = 0; }
  function join() { const n = chunks.reduce((s, c) => s + c.length, 0), o = new Float32Array(n); let i = 0; for (const c of chunks) { o.set(c, i); i += c.length; } return o; }

  function feed(f) {
    if (!mode) return;
    let e = 0; for (let i = 0; i < f.length; i++) e += f[i] * f[i];
    const rms = Math.sqrt(e / f.length), dt = f.length / RATE;
    V.level = Math.min(1, rms * 9);
    if (paused || (busy && mode !== "once")) { if (V.onlevel) V.onlevel(0); return; }
    if (V.onlevel) V.onlevel(V.level);
    const loud = rms > Math.max(0.012, floor * 3);
    if (!started) {
      floor = floor * 0.97 + Math.min(rms, 0.03) * 0.03;
      pre.push(f); if (pre.length > 8) pre.shift();
      total += dt;
      voiced = loud ? voiced + dt : Math.max(0, voiced - dt / 2);
      if (voiced > 0.12) { started = true; chunks = pre; pre = []; total = 0; }
      else if (mode === "once" && total > 8) finish(false);
      return;
    }
    chunks.push(f); total += dt;
    silence = loud ? 0 : silence + dt;
    const end = mode === "once" ? 1.3 : mode === "caps" ? 0.6 : 0.9, max = mode === "caps" ? 6 : mode === "wake" ? 10 : 25;
    if (silence > end || total > max) finish(true);
  }
  async function finish(ok) {
    const m = mode, c = cb, data = ok ? join() : null;
    reset();
    if (m === "once") { mode = null; cb = {}; release(); c.done(data); return; }
    busy = true;
    try { await c.seg(data); } catch (e) { console.error(e); } finally { busy = false; reset(); }
  }
  V.once = async () => {
    if (mode === "once") return null;
    const prev = mode ? [mode, cb.seg] : null;
    await ensure(); reset(); mode = "once"; paused = false;
    const d = await new Promise((done) => (cb = { done }));
    if (prev) V.loop(prev[0], prev[1]).catch(() => {});
    return d;
  };
  V.end = (keep) => { if (mode === "once") finish(keep && started); };
  V.loop = async (m, seg) => { await ensure(); reset(); mode = m; cb = { seg }; };
  V.stop = () => { if (mode === "once") return V.end(false); mode = null; cb = {}; release(); };
  V.pause = (p) => { paused = p; reset(); };

  /* воспроизведение */
  let out, cur, stopCur;
  V.play = (bytes) => new Promise((res) => {
    V.hush();
    out = out || new AudioContext();
    out.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)).then((buf) => {
      const s = out.createBufferSource(), an = out.createAnalyser(); an.fftSize = 512;
      s.buffer = buf; s.connect(an); an.connect(out.destination);
      const d = new Uint8Array(an.fftSize); let raf;
      const tick = () => { an.getByteTimeDomainData(d); let e = 0; for (const v of d) e += ((v - 128) / 128) ** 2; V.onlevel && V.onlevel(Math.min(1, Math.sqrt(e / d.length) * 5)); raf = requestAnimationFrame(tick); };
      cur = s; stopCur = () => { cancelAnimationFrame(raf); cur = null; stopCur = null; V.onlevel && V.onlevel(0); res(); };
      s.onended = stopCur; s.start(); tick();
    }, res);
  });
  V.fallback = (text) => new Promise((res) => {
    V.hush();
    if (!window.speechSynthesis) return res();
    const u = new SpeechSynthesisUtterance(text); u.lang = "ru-RU";
    const v = speechSynthesis.getVoices().find((x) => /ru/i.test(x.lang)); if (v) u.voice = v;
    const t = setTimeout(res, 2000 + text.length * 90);
    u.onend = u.onerror = () => { clearTimeout(t); stopCur = null; res(); };
    stopCur = () => { speechSynthesis.cancel(); clearTimeout(t); stopCur = null; res(); };
    speechSynthesis.speak(u);
  });
  V.hush = () => { if (cur) { try { cur.stop(); } catch {} } if (stopCur) stopCur(); };
  return V;
})();
