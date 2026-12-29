window.Orb = function (canvas) {
  const g = canvas.getContext("2d");
  const N = 420, pts = [];
  for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const COL = { idle: [255, 70, 60], listen: [255, 150, 50], think: [170, 110, 255], speak: [255, 60, 90], act: [60, 200, 255] };
  let col = [255, 70, 60], t = 0, rot = 0, lvl = 0, last = performance.now();
  const o = { mode: "idle", level: 0 };
  function frame(now) {
    if (!canvas.isConnected) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const dpr = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth;
    if (!W) return;
    if (canvas.width !== Math.round(W * dpr)) canvas.width = canvas.height = Math.round(W * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, W);
    const tc = COL[o.mode] || COL.idle; col = col.map((c, i) => c + (tc[i] - c) * Math.min(1, dt * 5));
    const auto = o.mode === "speak" ? 0.35 + 0.3 * Math.sin(t * 9) * Math.sin(t * 3.1) : o.mode === "think" ? 0.25 : 0.06;
    lvl += (Math.max(auto, o.level) - lvl) * Math.min(1, dt * 12);
    t += dt; rot += dt * (o.mode === "think" || o.mode === "act" ? 2.2 : 0.45 + lvl);
    const [r, gg, b] = col.map(Math.round), rgba = (a) => `rgba(${r},${gg},${b},${a})`;
    const c = W / 2, R = W * 0.27 * (1 + lvl * 0.18 + Math.sin(t * 1.6) * 0.015);
    g.globalCompositeOperation = "lighter";
    let gr = g.createRadialGradient(c, c, 0, c, c, W / 2);
    gr.addColorStop(0, rgba(0.55 + lvl * 0.3)); gr.addColorStop(0.45, rgba(0.16)); gr.addColorStop(1, rgba(0));
    g.fillStyle = gr; g.fillRect(0, 0, W, W);
    const cs = Math.cos(rot), sn = Math.sin(rot), tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < N; i++) {
      const [x, y, z] = pts[i];
      const w = 1 + (0.04 + lvl * 0.22) * Math.sin(y * 6 + t * 4 + x * 3) * Math.cos(z * 5 + t * 3);
      const X = x * cs - z * sn, Z0 = x * sn + z * cs, Y = y * ct - Z0 * st, Z = y * st + Z0 * ct;
      const k = 1 / (1 - Z * 0.25), d = (Z + 1) / 2;
      g.fillStyle = rgba(0.15 + d * 0.75);
      const s = (0.5 + d * 1.3) * (W / 220);
      g.beginPath(); g.arc(c + X * R * w * k, c + Y * R * w * k, s, 0, 6.283); g.fill();
    }
    gr = g.createRadialGradient(c, c, 0, c, c, R * 0.7);
    gr.addColorStop(0, "rgba(255,245,240,.95)"); gr.addColorStop(0.25, rgba(0.8)); gr.addColorStop(1, rgba(0));
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, R * 0.7, 0, 6.283); g.fill();
    g.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const rr = R * (1.28 + i * 0.14), a = rot * (i % 2 ? -1.3 : 1) * (1 + i * 0.3) + i * 2;
      g.strokeStyle = rgba(0.75 - i * 0.2); g.lineWidth = (2.2 - i * 0.5) * (W / 220);
      for (let j = 0; j < 3 - (i % 2); j++) { const s0 = a + j * (6.283 / (3 - (i % 2))); g.beginPath(); g.arc(c, c, rr, s0, s0 + 1.1 + i * 0.3); g.stroke(); }
    }
    if (o.mode === "listen" || o.mode === "speak") {
      g.strokeStyle = rgba(0.6); g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= 120; i++) { const a = (i / 120) * 6.283, rr = R * 1.15 + Math.sin(a * 12 + t * 10) * lvl * W * 0.05; g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
      g.stroke();
    }
    g.globalCompositeOperation = "source-over";
  }
  requestAnimationFrame(frame);
  return o;
};
