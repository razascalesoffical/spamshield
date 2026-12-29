/* SpamShield background: messages scanner se guzarte hain, spam laal, safe sabz. */
(function () {
  const c = document.createElement("canvas");
  c.setAttribute("aria-hidden", "true");
  c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:.6";
  document.body.appendChild(c);
  const g = c.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w, h, items = [], last = 0;

  const make = (x) => ({
    x, y: 70 + Math.random() * Math.max(1, h - 120), s: 26 + Math.random() * 22,
    v: 18 + Math.random() * 30, spam: Math.random() < 0.4, p: Math.random() * 6,
  });

  function resize() {
    const r = window.devicePixelRatio || 1;
    w = innerWidth; h = innerHeight;
    c.width = w * r; c.height = h * r;
    g.setTransform(r, 0, 0, r, 0, 0);
    items = Array.from({ length: Math.min(18, Math.round(w / 75)) }, () => make(Math.random() * w));
    if (still) draw(0, 0);
  }

  function shield(x, y, s, color) {
    g.beginPath();
    g.moveTo(x, y - s);
    g.lineTo(x + s * 0.8, y - s * 0.6);
    g.quadraticCurveTo(x + s * 0.75, y + s * 0.55, x, y + s);
    g.quadraticCurveTo(x - s * 0.75, y + s * 0.55, x - s * 0.8, y - s * 0.6);
    g.closePath();
    g.strokeStyle = color; g.stroke();
  }

  function draw(t, dt) {
    g.clearRect(0, 0, w, h);
    const scan = w * (0.5 + 0.38 * Math.sin(t / 4000));

    /* scanner ki roshni */
    const beam = g.createLinearGradient(scan - 90, 0, scan + 90, 0);
    beam.addColorStop(0, "rgba(99,102,241,0)");
    beam.addColorStop(0.5, "rgba(99,102,241,.22)");
    beam.addColorStop(1, "rgba(99,102,241,0)");
    g.fillStyle = beam; g.fillRect(scan - 90, 0, 180, h);

    g.lineWidth = 2;
    shield(w * 0.88, h * 0.72, Math.min(w, h) * 0.2, "rgba(99,102,241,.28)");
    shield(w * 0.88, h * 0.72, Math.min(w, h) * 0.2 * (1.1 + 0.08 * Math.sin(t / 700)), "rgba(99,102,241,.14)");

    for (const m of items) {
      m.x += m.v * dt;
      if (m.x > w + 60) Object.assign(m, make(-60));
      const y = m.y + Math.sin(t / 900 + m.p) * 8;
      const done = m.x > scan;
      const rgb = !done ? "148,163,184" : m.spam ? "239,68,68" : "34,197,94";
      const bw = m.s * 1.45, bh = m.s;

      /* lifafa */
      g.lineWidth = 1.6;
      g.strokeStyle = "rgba(" + rgb + ",.55)";
      g.fillStyle = "rgba(" + rgb + ",.08)";
      g.fillRect(m.x, y, bw, bh); g.strokeRect(m.x, y, bw, bh);
      g.beginPath();
      g.moveTo(m.x, y); g.lineTo(m.x + bw / 2, y + bh * 0.55); g.lineTo(m.x + bw, y);
      g.stroke();

      if (done) {
        g.fillStyle = "rgba(" + rgb + ",.9)";
        g.font = "bold 14px sans-serif";
        g.fillText(m.spam ? "✕" : "✓", m.x + bw - 4, y - 3);
      }
    }
  }

  function loop(t) {
    draw(t, Math.min(0.05, (t - last) / 1000));
    last = t;
    requestAnimationFrame(loop);
  }

  addEventListener("resize", resize);
  resize();
  if (!still) requestAnimationFrame(loop);
})();
