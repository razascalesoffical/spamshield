const API = "https://spamshield-k6xd.onrender.com";
const $ = (id) => document.getElementById(id);

// Popup khulte hi server ko jaga do; dot se status dikhao
fetch(API + "/health")
  .then((r) => r.ok && $("srv").classList.add("up"))
  .catch(() => {});

function setCount() {
  $("count").textContent = $("text").value.length + " / 2000";
}
$("text").addEventListener("input", setCount);

document.querySelectorAll(".chip").forEach((c) =>
  c.addEventListener("click", () => {
    $("text").value = c.dataset.t;
    setCount();
    $("text").focus();
  })
);

$("clear").addEventListener("click", () => {
  $("text").value = "";
  $("result").hidden = true;
  setCount();
  $("text").focus();
});

function render(cls, { icon, title, sub, pct, bar = 0, words = [], note = "" }) {
  const r = $("result");
  r.hidden = false;
  r.className = "result " + cls;
  $("vicon").textContent = icon;
  $("vtitle").textContent = title;
  $("vsub").textContent = sub;
  $("vpct").textContent = pct || "";
  $("bar").style.width = bar + "%";
  const kw = $("kw");
  kw.textContent = "";
  if (words.length) {
    const l = document.createElement("span");
    l.className = "lbl";
    l.textContent = "Key words";
    kw.append(l);
    words.forEach((w) => {
      const p = document.createElement("span");
      p.className = "pill " + (w.score > 0 ? "s" : "h"); // score > 0 = spam ki taraf
      p.textContent = w.term;
      kw.append(p);
    });
  }
  $("note").textContent = note;
}

async function check() {
  const text = $("text").value.trim();
  if (!text) {
    render("error", { icon: "!", title: "Nothing to check", sub: "Paste a message first." });
    return;
  }

  $("check").disabled = true;
  render("loading", { icon: "↻", title: "Checking...", sub: "Analyzing your message" });
  const wake = setTimeout(
    () => render("loading", { icon: "↻", title: "Waking up server...", sub: "First check can take up to a minute (free hosting)" }),
    4000
  );
  const ctrl = new AbortController();
  const abort = setTimeout(() => ctrl.abort(), 90000);

  try {
    const res = await fetch(API + "/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 2000), threshold: 0.5 }),
      signal: ctrl.signal,
    });
    if (res.status === 429) throw new Error("Too many requests. Wait a minute.");
    if (!res.ok) throw new Error("Server error (" + res.status + ").");
    const d = await res.json();
    $("srv").classList.add("up");

    const spam = d.label === "spam";
    const words = (d.explanation || []).slice(0, 4).map((e) => ({ term: e.term, score: e.score }));
    render(spam ? "spam" : "ham", {
      icon: spam ? "!" : "✓",
      title: spam ? "Likely SPAM" : "Looks safe",
      sub: "Confidence " + Math.round(d.confidence) + "%",
      pct: Math.round(d.spam_probability) + "%",
      bar: Math.max(3, d.spam_probability),
      words,
      note: d.short ? "Very short message, low confidence." : "",
    });
  } catch (e) {
    render("error", {
      icon: "!",
      title: "Could not check",
      sub: e.name === "AbortError" ? "Server did not respond in time. Try again." : e.message,
    });
  } finally {
    clearTimeout(wake);
    clearTimeout(abort);
    $("check").disabled = false;
  }
}

$("check").addEventListener("click", check);
$("text").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) check();
});

// Select-button on/off (content.js yahi value parhta hai)
chrome.storage.local.get({ sel: true }, (v) => { $("sel").checked = v.sel !== false; });
$("sel").addEventListener("change", () => chrome.storage.local.set({ sel: $("sel").checked }));
