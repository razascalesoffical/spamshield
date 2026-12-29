/* Urdu / English interface. Sirf website ke apne alfaaz badalte hain, user ka message nahi. */
(function () {
  const UR = {
    "Analyzer": "جانچ", "Batch": "کئی پیغام", "Evaluation": "کارکردگی",
    "Spam hides in plain sight.": "اسپیم عام پیغام جیسا لگتا ہے۔", "SpamShield spots it.": "SpamShield اسے پکڑ لیتا ہے۔",
    "Fake prizes, phishing offers and scam texts look harmless at a glance. SpamShield reads a message the way a machine does, and tells you whether it is spam or safe, with proof.":
      "جعلی انعام اور دھوکے والے پیغام پہلی نظر میں بے ضرر لگتے ہیں۔ SpamShield پیغام پڑھ کر ثبوت کے ساتھ بتاتا ہے کہ وہ اسپیم ہے یا محفوظ۔",
    "Try the analyzer": "پیغام چیک کریں", "How it works": "یہ کیسے کام کرتا ہے",
    "Catches scams": "دھوکے پکڑتا ہے", "Explains its reasoning": "وجہ بھی بتاتا ہے", "Proven, not claimed": "آزمایا ہوا",
    "Your message": "آپ کا پیغام", "Try an example:": "مثال آزمائیں:", "Prize scam": "انعام کا دھوکا",
    "Fake offer": "جعلی آفر", "Normal chat": "عام بات چیت", "📚 Example library (click to open)": "📚 مثالیں (کھولنے کے لیے دبائیں)",
    "Spam strictness:": "اسپیم کی سختی:", "Analyze message": "پیغام چیک کریں", "Analyzing...": "چیک ہو رہا ہے...",
    "Clear": "صاف کریں", "📷 Check a screenshot": "📷 اسکرین شاٹ چیک کریں", "or paste an image (Ctrl+V)": "یا تصویر پیسٹ کریں (Ctrl+V)",
    "Recent checks": "حالیہ جانچ", "Clear history": "تاریخ مٹائیں", "Batch check": "کئی پیغام ایک ساتھ", "Check all": "سب چیک کریں",
    "Upload CSV / TXT": "CSV / TXT اپلوڈ کریں", "📲 Install": "📲 انسٹال",
    "SPAM": "اسپیم", "HAM (safe)": "محفوظ", "NOT SURE": "یقین نہیں", "BE CAREFUL": "احتیاط کریں",
    "📋 Copy result": "📋 نتیجہ کاپی کریں", "Wrong result?": "نتیجہ غلط ہے؟", "Mark as HAM": "محفوظ نشان لگائیں",
    "Mark as SPAM": "اسپیم نشان لگائیں", "Thanks, saved!": "شکریہ، محفوظ ہو گیا!", "Could not send": "بھیجا نہیں جا سکا",
    "Why this verdict?": "یہ نتیجہ کیوں؟"
  };
  const SKIP = "textarea,script,style,.msg-box,.msg-cell,.hist-text,.ex-text";
  let lang = "en";
  try { lang = localStorage.getItem("ss-lang") || "en"; } catch (e) {}

  function node(n) {
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) return;
    if (lang === "ur") {
      const key = n.nodeValue.trim();
      if (!Object.prototype.hasOwnProperty.call(UR, key)) return;
      n._en = n.nodeValue;
      n.nodeValue = n.nodeValue.replace(key, () => UR[key]);
      p.setAttribute("dir", "auto");
    } else if (n._en !== undefined) {
      n.nodeValue = n._en;
      delete n._en;
      p.removeAttribute("dir");
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return node(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) node(n);
  }

  const btn = Object.assign(document.createElement("button"), { type: "button", className: "theme-btn" });
  const label = () => { btn.textContent = lang === "ur" ? "English" : "اردو"; };
  btn.onclick = () => {
    lang = lang === "ur" ? "en" : "ur";
    try { localStorage.setItem("ss-lang", lang); } catch (e) {}
    label();
    walk(document.body);
  };
  label();
  const nav = document.querySelector(".nav-links");
  if (nav) nav.appendChild(btn);
  walk(document.body);
  new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(walk)))
    .observe(document.body, { childList: true, subtree: true });
})();
