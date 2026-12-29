// SpamShield: text select karne par chhota shield button, click par result card.
// Page ke andar sirf UI chalta hai; network call background.js karta hai (page CSP se bachne ke liye).
(() => {
  if (window.top !== window) return; // iframes mein nahi

  const SIZE = 34;
  let host = null;
  let enabled = true;
  let seq = 0; // purane jawab naye selection par na chipken

  try {
    chrome.storage.local.get({ sel: true }, (v) => { enabled = v.sel !== false; });
    chrome.storage.onChanged.addListener((c) => {
      if (c.sel) { enabled = c.sel.newValue !== false; if (!enabled) removeUI(); }
    });
  } catch (_) {}

  const CSS = `
    *{box-sizing:border-box}
    .fab{all:unset;width:${SIZE}px;height:${SIZE}px;border-radius:11px;cursor:pointer;display:grid;place-items:center;
      background:linear-gradient(135deg,#6366f1,#06b6d4);box-shadow:0 6px 18px rgba(0,0,0,.4);
      animation:in .15s ease}
    .fab:hover{filter:brightness(1.1);transform:translateY(-1px)}
    .fab svg{width:20px;height:20px}
    .card{font:14px/1.45 "Segoe UI",system-ui,sans-serif;width:290px;color:#eef2ff;position:relative;
      background:#131a2e;border:1px solid var(--c)88;border-radius:14px;padding:14px;
      box-shadow:0 12px 32px rgba(0,0,0,.5);animation:in .2s ease}
    .card::before{content:"";position:absolute;inset:0;border-radius:14px;background:linear-gradient(180deg,var(--c)22,transparent 65%);pointer-events:none}
    @keyframes in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
    @keyframes spin{to{transform:rotate(360deg)}}
    .row{display:flex;align-items:center;gap:11px;position:relative}
    .ic{width:36px;height:36px;border-radius:10px;background:var(--c);display:grid;place-items:center;
      font-size:18px;font-weight:800;color:#fff;flex:none}
    .loading .ic{animation:spin 1s linear infinite}
    .t{font-weight:700;font-size:15px}
    .s{font-size:12px;color:#94a3b8}
    .p{margin-left:auto;font-size:21px;font-weight:800;color:var(--c)}
    .m{position:relative;height:7px;border-radius:99px;background:#1e293b;margin-top:12px;overflow:hidden}
    .m i{display:block;height:100%;border-radius:99px;background:var(--c)}
    .m u{position:absolute;left:50%;top:0;bottom:0;width:2px;background:rgba(255,255,255,.35)}
    .w{margin-top:10px;font-size:12px;color:#94a3b8;position:relative}
    .w b{color:#eef2ff;font-weight:600}
    .x{all:unset;position:absolute;top:7px;right:10px;color:#94a3b8;font-size:17px;cursor:pointer;z-index:2}
    .x:hover{color:#fff}
  `;

  const COLORS = { loading: "#64748b", spam: "#f43f5e", ham: "#10b981", error: "#f59e0b" };
  const ICONS = { loading: "↻", spam: "!", ham: "✓", error: "!" };

  // Sirf UI hatata hai (counter nahi chhedta)
  function clearHost() {
    if (host) { host.remove(); host = null; }
  }

  // User ne dismiss kiya: UI hatao aur chal rahe check ka jawab bhi rad karo
  function removeUI() {
    seq++;
    clearHost();
  }

  function make(x, y) {
    clearHost();
    host = document.createElement("div");
    host.style.cssText = `all:initial;position:fixed;left:${x}px;top:${y}px;z-index:2147483647;`;
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = CSS;
    root.append(style);
    document.documentElement.append(host);
    return root;
  }

  function place(rect, w, h) {
    const x = Math.min(Math.max(8, rect.left), window.innerWidth - w - 8);
    let y = rect.bottom + 8;
    if (y + h > window.innerHeight - 8) y = Math.max(8, rect.top - h - 8);
    return [x, y];
  }

  function showButton(rect, text) {
    seq++; // naya selection: purane check ka jawab ab nahi chahiye
    const [x, y] = place(rect, SIZE, SIZE);
    const root = make(x, y);
    const b = document.createElement("button");
    b.className = "fab";
    b.title = "Check with SpamShield";
    b.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5.5c0 4.2-2.9 7.6-7 9.5-4.1-1.9-7-5.3-7-9.5V6l7-3z" fill="#fff"/>' +
      '<path d="M8.6 12.2l2.4 2.4 4.4-4.9" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    b.addEventListener("mousedown", (e) => e.preventDefault()); // selection na hate
    b.addEventListener("click", (e) => { e.stopPropagation(); check(rect, text); });
    root.append(b);
    try { chrome.runtime.sendMessage({ type: "spamshield-warm" }); } catch (_) {} // server pehle se jagao
  }

  function showCard(rect, state, o = {}) {
    const [x, y] = place(rect, 290, 150);
    const root = make(x, y);
    const c = COLORS[state];
    const el = document.createElement("div");
    el.className = "card " + state;
    el.style.setProperty("--c", c);

    const row = document.createElement("div");
    row.className = "row";
    const ic = document.createElement("div");
    ic.className = "ic";
    ic.textContent = ICONS[state];
    const tx = document.createElement("div");
    const t = document.createElement("div");
    t.className = "t";
    t.textContent = o.title || "";
    const s = document.createElement("div");
    s.className = "s";
    s.textContent = o.sub || "";
    tx.append(t, s);
    row.append(ic, tx);
    if (o.pct != null) {
      const p = document.createElement("div");
      p.className = "p";
      p.textContent = Math.round(o.pct) + "%";
      row.append(p);
    }
    el.append(row);

    if (o.pct != null) {
      const m = document.createElement("div");
      m.className = "m";
      const i = document.createElement("i");
      i.style.width = Math.max(3, o.pct) + "%";
      const u = document.createElement("u");
      m.append(i, u);
      el.append(m);
    }
    if (o.words) {
      const w = document.createElement("div");
      w.className = "w";
      w.append("Key words: ");
      const b = document.createElement("b");
      b.textContent = o.words;
      w.append(b);
      el.append(w);
    }
    const close = document.createElement("button");
    close.className = "x";
    close.textContent = "×";
    close.addEventListener("click", removeUI);
    el.append(close);
    root.append(el);
  }

  function check(rect, text) {
    const mine = ++seq;
    showCard(rect, "loading", { title: "Checking...", sub: "First check can take a few seconds" });
    let done = false;
    const wake = setTimeout(() => {
      if (!done && mine === seq)
        showCard(rect, "loading", { title: "Waking up server...", sub: "Please wait" });
    }, 4000);

    chrome.runtime.sendMessage({ type: "spamshield-check", text }, (r) => {
      done = true;
      clearTimeout(wake);
      if (mine !== seq || !host) return; // user aage nikal gaya
      if (chrome.runtime.lastError || !r || !r.ok) {
        const msg = (r && r.error) || "Extension was reloaded. Refresh this page.";
        showCard(rect, "error", { title: "SpamShield error", sub: msg });
        return;
      }
      const d = r.data;
      const spam = d.label === "spam";
      const careful = d.links && d.links.risk === "high" && (!spam || d.uncertain);
      const unsure = careful || d.uncertain || d.unsupported_script;
      const title = d.unsupported_script ? "Language not supported" : careful ? "Be careful: risky link" : d.uncertain ? "Not sure" : spam ? "Likely SPAM" : "Looks safe";
      const sub = d.unsupported_script ? "English and Roman Urdu only" : unsure ? "Please check it yourself" : "Confidence " + Math.round(d.confidence) + "%";
      showCard(rect, unsure ? "error" : spam ? "spam" : "ham", {
        title,
        sub: sub + (d.short ? " · very short message" : ""),
        pct: d.unsupported_script ? null : d.spam_probability,
        words: (d.explanation || []).slice(0, 3).map((e) => e.term).join(", "),
      });
    });
  }

  function onSelect(e) {
    if (!enabled) return;
    if (host && e.composedPath && e.composedPath().includes(host)) return;
    setTimeout(() => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : "";
      if (!sel || sel.rangeCount === 0 || text.length < 3 || text.length > 2000) return;
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;
      showButton(rect, text);
    }, 10);
  }

  document.addEventListener("mouseup", onSelect, true);
  document.addEventListener("keyup", (e) => { if (e.shiftKey) onSelect(e); }, true);
  document.addEventListener("mousedown", (e) => {
    if (host && e.composedPath && e.composedPath().includes(host)) return;
    removeUI();
  }, true);
  window.addEventListener("scroll", removeUI, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") removeUI(); }, true);
})();
