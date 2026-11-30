/* KlasseFit – Lernserien-Überblick im Lehrer-Dashboard (KM-50, 29.11.2026, VORSCHAU). Quelle: _lib/kf-motiv-lehrer.js → portal/ (sync.py).
   NUR Lehrerbereich (portal.js ruft es nur in teacherDash auf). Rechnet nur mit Daten, die das Dashboard schon hat:
   d.lernzeit.tage (14 Tage), d.lernzeit.u[id].a (aktive Lernminuten je Tag), d.lernzeit.frei (Wochenende/Ferien/Feiertag).
   Lerntag = mind. 1 aktive Lernminute. Freie Tage pausieren, 1 Joker je ISO-Woche (wie bei den Schülern). Kein neuer Server-Aufruf,
   keine Rangliste für Schüler, keine Namen in Logs. Texte nur als textContent (h()). */
(function (root) {
  "use strict";
  function woche(s) { var a = s.split("-"), d = new Date(+a[0], +a[1] - 1, +a[2], 12), t = (d.getDay() + 6) % 7; d.setDate(d.getDate() - t + 3);
    var j1 = new Date(d.getFullYear(), 0, 4, 12); return d.getFullYear() + "-W" + (1 + Math.round(((d - j1) / 864e5 - 3 + ((j1.getDay() + 6) % 7)) / 7)); }
  /* Serie bis Index i (einschließlich), rückwärts */
  function serieBis(tage, a, frei, i) {
    var n = 0, joker = {}, offen = {};
    for (var k = i; k >= 0; k--) {
      if ((a[k] || 0) >= 1) { n++; Object.keys(offen).forEach(function (w) { joker[w] = 1; }); offen = {}; continue; }
      if (frei && frei[k]) continue;
      var w = woche(tage[k]); if (!joker[w] && !offen[w]) { offen[w] = 1; continue; }
      break;
    }
    return { n: n, offen: k < 0 };   // offen: Serie reicht bis vor die 14 Tage (mind. n)
  }
  function fuer(lz, id) {
    var u = lz.u && lz.u[id], tage = lz.tage, L = tage.length - 1; if (!u || L < 0) return { n: 0, heute: false, weg: 0, mehr: false };
    var a = u.a, heute = (a[L] || 0) >= 1, s = serieBis(tage, a, lz.frei, heute ? L : L - 1), weg = 0;
    if (!s.n) { for (var k = L; k >= Math.max(0, L - 6); k--) if ((a[k] || 0) >= 1) { var v = serieBis(tage, a, lz.frei, k); if (v.n >= 3) weg = v.n; break; } }
    return { n: s.n, heute: heute, weg: weg, mehr: s.offen && s.n > 0, tage7: a.slice(-7).filter(function (m) { return m >= 1; }).length };
  }
  function box(h, d, v, opt) {
    opt = opt || {}; var lz = d && d.lernzeit; if (!lz || !lz.tage || !lz.u || !v || !v.sch || !v.sch.length) return null;
    var rows = v.sch.map(function (s) { var r = fuer(lz, s.id); r.s = s; return r; });
    var heute = rows.filter(function (r) { return r.heute; }), lang = rows.filter(function (r) { return r.n >= 3; }).sort(function (a, b) { return b.n - a.n; }),
      weg = rows.filter(function (r) { return r.weg; }).sort(function (a, b) { return b.weg - a.weg; }), still = rows.filter(function (r) { return !r.n && !r.weg && !r.tage7; });
    function chip(r, txt) { return h("button", { type: "button", class: "chip kfml-chip", title: "Details öffnen", text: (r.s.anzeige || r.s.id) + (txt ? " · " + txt : ""), onclick: function () { if (opt.open) opt.open(r.s.id); } }); }
    function liste(titel, arr, f, leer) { return h("div", { class: "kfml-l" }, h("h4", { text: titel }), arr.length ? h("div", { class: "kfml-chips" }, arr.slice(0, 30).map(f)) : h("p", { class: "muted small", text: leer })); }
    css();
    return h("div", { class: "lzk glass kfml" },
      h("div", { class: "lzk-h" }, h("h3", { text: "🔥 Lernserien " + (opt.titel || "") }), h("span", { class: "muted", text: "nur für dich sichtbar · zum gezielten Loben" })),
      h("div", { class: "tiles lzk-t" },
        [[heute.length + " / " + rows.length, "heute aktiv"], [String(lang.length), "Serie ≥ 3 Tage"], [String(weg.length), "Serie gerade abgerissen"], [String(still.length), "7 Tage ohne Lernzeit"]]
          .map(function (t) { return h("div", { class: "tile glass" }, h("b", { text: t[0] }), h("span", { text: t[1] })); })),
      h("div", { class: "kfml-g" },
        liste("🔥 Laufende Serien (lobenswert)", lang, function (r) { return chip(r, (r.mehr ? "≥ " : "") + r.n + " Tg."); }, "Noch niemand mit 3 Lerntagen am Stück."),
        liste("💔 Serie gerade abgerissen", weg, function (r) { return chip(r, "war " + r.weg + " Tg."); }, "Niemandem ist die Serie in den letzten Tagen abgerissen."),
        liste("⏸ 7 Tage ohne Lernzeit", still, function (r) { return chip(r, ""); }, "Alle waren in den letzten 7 Tagen aktiv.")),
      h("p", { class: "lz-rule", text: "Lerntag = mind. 1 aktive Lernminute (Lernzeit-Messung, letzte 14 Tage). Wochenenden, Ferien und Feiertage pausieren; 1 Joker je Woche für einen verpassten Schultag – wie in der Schüleranzeige. Schüler sehen nur ihre eigene Serie und das Klassenziel, nie Namen anderer." }));
  }
  function css() { if (document.getElementById("kfmlCss")) return; var s = document.createElement("style"); s.id = "kfmlCss";
    s.textContent = ".kfml-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:10px}.kfml-l h4{margin:0 0 6px}.kfml-chips{display:flex;flex-wrap:wrap;gap:6px}.kfml-chip{cursor:pointer;min-height:32px;border:1px solid rgba(0,0,0,.08)}";
    document.head.appendChild(s); }
  root.KFMotivLehrer = { v: 1, box: box, fuer: fuer };
})(window);
