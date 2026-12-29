const API = "https://spamshield-five.vercel.app";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "spamshield-check",
    title: "Check with SpamShield",
    contexts: ["selection"],
  });
});

// Yeh function page ke andar inject hota hai, isliye bilkul self-contained hai
function showToast(state, title, sub, pct, words) {
  const ID = "spamshield-toast-host";
  document.getElementById(ID)?.remove();
  const host = document.createElement("div");
  host.id = ID;
  host.style.cssText = "all:initial;position:fixed;top:18px;right:18px;z-index:2147483647;";
  const root = host.attachShadow({ mode: "closed" }); // page ki CSS se alag

  const C = {
    loading: ["#64748b", "↻"],
    spam: ["#f43f5e", "!"],
    ham: ["#10b981", "✓"],
    error: ["#f59e0b", "!"],
  }[state];

  const style = document.createElement("style");
  style.textContent = `
    .box{font:14px/1.45 "Segoe UI",system-ui,sans-serif;width:300px;color:#eef2ff;position:relative;
      background:linear-gradient(180deg,${C[0]}22,#131a2e 60%);background-color:#131a2e;
      border:1px solid ${C[0]}88;border-radius:14px;padding:14px;
      box-shadow:0 12px 32px rgba(0,0,0,.45);animation:in .22s ease}
    @keyframes in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
    @keyframes spin{to{transform:rotate(360deg)}}
    .row{display:flex;align-items:center;gap:11px}
    .ic{width:36px;height:36px;border-radius:10px;background:${C[0]};display:grid;place-items:center;
      font-size:18px;font-weight:800;color:#fff;flex:none;${state === "loading" ? "animation:spin 1s linear infinite;" : ""}}
    .t{font-weight:700;font-size:15px}
    .s{font-size:12px;color:#94a3b8}
    .p{margin-left:auto;font-size:21px;font-weight:800;color:${C[0]}}
    .m{height:7px;border-radius:99px;background:#1e293b;margin-top:12px;overflow:hidden}
    .m i{display:block;height:100%;border-radius:99px;background:${C[0]};width:${pct || 0}%}
    .w{margin-top:10px;font-size:12px;color:#94a3b8}
    .w b{color:#eef2ff;font-weight:600}
    .x{position:absolute;top:6px;right:9px;background:none;border:0;color:#94a3b8;font-size:17px;cursor:pointer}
    .x:hover{color:#fff}
  `;

  const box = document.createElement("div");
  box.className = "box";
  const row = document.createElement("div");
  row.className = "row";
  const ic = document.createElement("div");
  ic.className = "ic";
  ic.textContent = C[1];
  const tx = document.createElement("div");
  const t = document.createElement("div");
  t.className = "t";
  t.textContent = title;
  const s = document.createElement("div");
  s.className = "s";
  s.textContent = sub;
  tx.append(t, s);
  row.append(ic, tx);
  if (pct != null) {
    const p = document.createElement("div");
    p.className = "p";
    p.textContent = Math.round(pct) + "%";
    row.append(p);
  }
  box.append(row);
  if (pct != null) {
    const m = document.createElement("div");
    m.className = "m";
    m.append(document.createElement("i"));
    box.append(m);
  }
  if (words) {
    const w = document.createElement("div");
    w.className = "w";
    w.append("Key words: ");
    const b = document.createElement("b");
    b.textContent = words;
    w.append(b);
    box.append(w);
  }
  const x = document.createElement("button");
  x.className = "x";
  x.textContent = "×";
  x.onclick = () => host.remove();
  box.append(x);

  root.append(style, box);
  document.documentElement.append(host);
  if (state !== "loading") setTimeout(() => host.remove(), 12000);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "spamshield-check" || !tab?.id) return;
  const text = (info.selectionText || "").trim().slice(0, 2000);
  const show = (...args) =>
    chrome.scripting
      .executeScript({ target: { tabId: tab.id }, func: showToast, args })
      .catch(() => {}); // chrome:// jaise restricted pages par chup chaap skip

  await show("loading", "Checking...", "First check can take a few seconds", null, "");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90000);
  try {
    const res = await fetch(API + "/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, threshold: 0.5 }),
      signal: ctrl.signal,
    });
    if (res.status === 429) throw new Error("Too many requests. Wait a minute and try again.");
    if (!res.ok) throw new Error("Server error (" + res.status + ").");
    const d = await res.json();

    const spam = d.label === "spam";
    const careful = d.links && d.links.risk === "high" && (!spam || d.uncertain);
    const unsure = careful || d.uncertain || d.unsupported_script;
    const title = d.unsupported_script ? "Language not supported" : careful ? "Be careful: risky link" : d.uncertain ? "Not sure" : spam ? "Likely SPAM" : "Looks safe";
    const sub = d.unsupported_script ? "English and Roman Urdu only" : unsure ? "Please check it yourself" : "Confidence " + Math.round(d.confidence) + "%";
    const words = (d.explanation || []).slice(0, 3).map((e) => e.term).join(", ");
    await show(
      unsure ? "error" : spam ? "spam" : "ham",
      title,
      sub + (d.short ? " · very short message" : ""),
      d.unsupported_script ? null : d.spam_probability,
      words
    );
  } catch (e) {
    const msg = e.name === "AbortError" ? "Server did not respond in time. Try again." : e.message;
    await show("error", "SpamShield error", msg, null, "");
  } finally {
    clearTimeout(timer);
  }
});

// Content script (select par shield button) yahan se API call karwata hai
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== "spamshield-check") return;
  (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 90000);
    try {
      const res = await fetch(API + "/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: String(msg.text || "").slice(0, 2000), threshold: 0.5 }),
        signal: ctrl.signal,
      });
      if (res.status === 429) throw new Error("Too many requests. Wait a minute.");
      if (!res.ok) throw new Error("Server error (" + res.status + ").");
      sendResponse({ ok: true, data: await res.json() });
    } catch (e) {
      sendResponse({ ok: false, error: e.name === "AbortError" ? "Server did not respond in time." : e.message });
    } finally {
      clearTimeout(timer);
    }
  })();
  return true; // async sendResponse
});

// Button dikhte hi server ko jaga do (server so sakta hai). 4 minute mein ek baar.
let lastWarm = 0;
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== "spamshield-warm") return;
  if (Date.now() - lastWarm < 4 * 60 * 1000) return;
  lastWarm = Date.now();
  fetch(API + "/health").catch(() => {});
});
