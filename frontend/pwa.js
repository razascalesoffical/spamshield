/* App jaisa install */
(function () {
  const add = (tag, attrs) => document.head.appendChild(Object.assign(document.createElement(tag), attrs));
  add("link", { rel: "manifest", href: "/manifest.json" });
  add("link", { rel: "apple-touch-icon", href: "/icon-192.png" });
  add("meta", { name: "theme-color", content: "#0b1020" });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

  const nav = document.querySelector(".nav-links");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    if (!nav || document.getElementById("install-btn")) return;
    const btn = Object.assign(document.createElement("button"),
      { id: "install-btn", type: "button", className: "theme-btn", textContent: "📲 Install" });
    btn.onclick = () => { e.prompt(); btn.remove(); };
    nav.appendChild(btn);
  });
})();
