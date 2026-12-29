/* SpamShield extras: aasan wajah, safety mashwara, WhatsApp share (script.js ke baad load hoti hai) */
(() => {
  const RULES = [
    [/\b(urgent|immediately|now|expire|suspend|block|foran|jaldi|abhi|band)\b/i, "Jaldi karne ka dabao daala gaya hai"],
    [/\b(win|winner|won|prize|free|reward|lottery|inam|jeeta|muft)\b/i, "Inam ya muft cheez ka laalach hai"],
    [/\b(otp|pin|password|cnic|code|verify)\b/i, "Khufia maloomat ya tasdeeq maangi ja rahi hai"]
  ];

  function reasons(text, d) {
    const out = RULES.filter(([re]) => re.test(text)).map((r) => r[1]);
    const s = d.signals || {};
    if (d.links && d.links.items && d.links.items.length) out.push("Is mein shak wala link hai");
    else if (s.urls && s.urls.count) out.push("Message mein link diya gaya hai");
    if (s.money && s.money.count) out.push("Paison ki baat ki gayi hai");
    if (s.numbers && s.numbers.count) out.push("Call ya SMS ke liye number diya gaya hai");
    return out;
  }

  function extras(text, d) {
    const v = verdictOf(d);
    if (v.skipModel) return;
    const bad = v.cls !== "ham";
    const why = bad ? reasons(text, d) : [];
    const list = (a) => `<ul style="margin:6px 0 0 18px">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    let html = "";
    if (why.length) {
      html += `<h4>Shak kyun? <span class="muted">(aam nishaniyon par, model ka faisla alag hai)</span></h4>${list(why)}`;
    }
    if (bad) {
      html += `<h4 style="margin-top:12px">Kya karein?</h4>${list([
        "Link par click na karein aur diye gaye number par call na karein",
        "OTP, PIN ya password kisi ko na batayein",
        "Shak wala SMS report karein: 9000 par bhejne wale ka number, space, phir message",
        "Paise ya maloomat de di ho to foran bank ko aur NCCIA helpline 1799 par batayein"])}`;
    }
    // Share karte waqt link hata dete hain taake koi ghalti se click na kare
    const safe = text.replace(/(https?:\/\/\S+|www\.\S+|\b[\w-]+\.(com|net|org|co|uk|info|biz|pk|xyz|ly)\b\S*)/gi, "[link hata diya]");
    const msg = `SpamShield result: ${v.tag}\nMessage: ${safe.slice(0, 500)}\nKhud check karein: ${location.origin}`;
    html += `<p style="margin-top:12px"><a class="btn-ghost btn-small" target="_blank" rel="noopener"
      href="https://wa.me/?text=${encodeURIComponent(msg)}">📤 WhatsApp par share karein</a></p>`;
    $("result").querySelector(".result-actions").insertAdjacentHTML("afterend", `<div class="step-card">${html}</div>`);
  }

  const original = render;
  render = (text, d) => { original(text, d); extras(text, d); };
})();