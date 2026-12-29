/* Phone se share + privacy note */
(function () {
  const box = document.getElementById("text");
  const out = document.getElementById("result");
  if (!box || !out) return;

  if (location.hash.startsWith("#share=")) {
    let text = "";
    try { text = decodeURIComponent(location.hash.slice(7)); } catch (e) {}
    history.replaceState(null, "", "/");
    if (text) {
      box.value = text.slice(0, 2000);
      box.dispatchEvent(new Event("input"));
      document.getElementById("check-btn").click();
    }
  }

  new MutationObserver(() => {
    const fb = document.getElementById("fb-msg");
    if (!fb || document.getElementById("fb-note")) return;
    const p = Object.assign(document.createElement("p"), { id: "fb-note", className: "muted",
      textContent: "Note: Mark dabane se ye message save hoga. Zaati maloomat wala message submit na karein." });
    fb.parentElement.after(p);
  }).observe(out, { childList: true });
})();
