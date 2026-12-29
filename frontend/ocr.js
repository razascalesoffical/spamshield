/* Screenshot se check: picture ka text browser mein hi nikalta hai, image server par nahi jati. */
(function () {
  const box = document.getElementById("text");
  const chips = document.querySelector("#analyzer .chips");
  if (!box || !chips) return;

  const LIB = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
  const wrap = document.createElement("div");
  wrap.className = "actions";
  wrap.innerHTML = '<label class="btn-ghost file-btn">📷 Check a screenshot<input type="file" accept="image/*" hidden></label>' +
    '<span class="muted" role="status">or paste an image (Ctrl+V)</span>';
  chips.before(wrap);
  const input = wrap.querySelector("input");
  const status = wrap.querySelector("span");
  let busy = false;

  function loadLib() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = LIB;
      s.onload = ok;
      s.onerror = () => { s.remove(); fail(new Error("load")); };
      document.head.appendChild(s);
    });
  }

  async function read(file) {
    if (busy || !file) return;
    if (file.size > 8 * 1024 * 1024) { status.textContent = "Image 8 MB se choti honi chahiye."; return; }
    busy = true;
    status.textContent = "Reader load ho raha hai...";
    let worker;
    try {
      await loadLib();
      worker = await window.Tesseract.createWorker("eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text") status.textContent = "Text parh raha hun... " + Math.round(m.progress * 100) + "%";
        },
      });
      const result = await worker.recognize(file);
      const text = result.data.text.replace(/\s+/g, " ").trim().slice(0, 2000);
      if (!text) { status.textContent = "Koi text nahi mila. Saaf screenshot try karo."; return; }
      box.value = text;
      box.dispatchEvent(new Event("input"));
      status.textContent = "Text nikal liya. Ghalati ho to theek karke dobara Analyze dabao.";
      document.getElementById("check-btn").click();
    } catch (e) {
      status.textContent = "Image parhi nahi ja saki. Internet check karke dobara try karo.";
    } finally {
      if (worker) await worker.terminate();
      busy = false;
    }
  }

  input.addEventListener("change", () => { read(input.files[0]); input.value = ""; });
  document.addEventListener("paste", (e) => {
    const item = Array.from(e.clipboardData ? e.clipboardData.items : []).find((i) => i.type.startsWith("image/"));
    if (item) { e.preventDefault(); read(item.getAsFile()); }
  });
})();
