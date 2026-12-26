/* KM-171 (25.12.2026, Paulius): Selbstarbeit-Design „Entwurf 1 · Focus Card · Aurora Glass“ (hell) und
   „Entwurf 3 · Midnight Focus · Dark Glass“ (dunkel) + Hell/Dunkel-Umschalter oben in der Kopfleiste.
   Gemeinsamer Schlüssel mit dem Portal: localStorage "kf_theme" ("light" | "dark"; fehlt = Systemeinstellung).
   Gesetzt werden html[data-theme], html[data-th] und html.dark/body.dark. Quelle: _lib/kf-selbst-design.js, Kopien per sync.py.
   Nur Darstellung: keine IDs, Aufgaben-IDs, URLs, Fortschritts-Schlüssel oder Abläufe geändert. */
(function () {
  "use strict";
  if (window.__kfSelbstDesign) return; window.__kfSelbstDesign = 1;
  var KEY = "kf_theme", D = document, H = D.documentElement;
  var PORTAL = H.getAttribute("data-kf") === "portal";
  var lastT = "";
  function stored() { try { var v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : ""; } catch (e) { return ""; } }
  function system() { try { return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; } catch (e) { return "light"; } }
  function resolved() { return stored() || system(); }
  /* Nur schreiben, wenn sich etwas ändert – sonst löst der Beobachter unten sich endlos selbst aus (Akku, Rechenzeit) */
  function setA(e, k, v) { if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
  function setC(e, c, on) { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }
  function apply(t) {
    setA(H, "data-theme", t); setA(H, "data-th", t);
    setC(H, "dark", t === "dark");
    if (D.body) setC(D.body, "dark", t === "dark");
    H.style.colorScheme = t;
    if (t === "dark" && D.body && lastT !== t) { dkDirty = [D.body]; clearTimeout(dkTimer); adapt(); }
    lastT = t;
    var bs = D.querySelectorAll(".kf-theme-toggle");
    for (var i = 0; i < bs.length; i++) {
      setA(bs[i], "aria-pressed", t === "dark" ? "true" : "false");
      setA(bs[i], "title", t === "dark" ? "Zum hellen Design wechseln" : "Zum dunklen Design wechseln");
      setA(bs[i], "aria-label", t === "dark" ? "Dunkles Design aktiv – zum hellen Design wechseln" : "Helles Design aktiv – zum dunklen Design wechseln");
      if (bs[i].getAttribute("data-t") === t) continue; bs[i].setAttribute("data-t", t);
      bs[i].innerHTML = '<span class="kf-tt-ico" aria-hidden="true">' + (t === "dark" ? "☀️" : "🌙") + '</span><span class="kf-tt-lbl">' + (t === "dark" ? "Hell" : "Dunkel") + "</span>";
    }
  }
  apply(resolved());
  function setTheme(t) { try { localStorage.setItem(KEY, t); } catch (e) {} apply(t); }
  /* Automatische Dunkel-Anpassung (nur Bildschirm, nur Dunkelmodus): helle Kästen aus den Einzelseiten werden abgedunkelt
     (Farbton bleibt), Kästen mit Zeichnungen oder Heftkaros bleiben hell mit dunkler Schrift, zu schwache Schrift wird angepasst.
     Es werden nur data-kf-dk-Attribute und CSS-Variablen gesetzt; im hellen Design und beim Drucken wirken sie nicht. */
  var dkBg = new WeakMap(), dkDirty = [], dkTimer = 0;
  function rgba(c) { var m = /^rgba?\(([^)]+)\)/.exec(c || ""); if (!m) return null; var a = m[1].split(/[\s,\/]+/).map(Number); return [a[0], a[1], a[2], a.length > 3 ? a[3] : 1]; }
  function mixc(a, b) { return [0, 1, 2].map(function (i) { return a[i] * a[3] + b[i] * (1 - a[3]); }).concat(1); }
  function lum(c) { var v = [0, 1, 2].map(function (i) { var x = c[i] / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }
  function ctr(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function css3(c) { return "rgb(" + c.slice(0, 3).map(Math.round).join(",") + ")"; }
  function ownBg(e, s) {
    if (dkBg.has(e)) return dkBg.get(e);
    s = s || getComputedStyle(e); var im = s.backgroundImage, c = rgba(s.backgroundColor);
    if (im && im.indexOf("gradient") > -1) {
      if (s.backgroundSize !== "auto" || im.indexOf("repeating") > -1) return c && c[3] > 0 ? c : null;
      var g = (im.match(/rgba?\([^)]*\)/g) || []).map(rgba).filter(Boolean);
      if (g.length) { var a = [0, 0, 0, 0]; g.forEach(function (q) { for (var i = 0; i < 4; i++) a[i] += q[i] / g.length; }); return c && c[3] > 0 && a[3] < .97 ? mixc(a, c[3] > .97 ? c : mixc(c, [17, 24, 42, 1])) : a; }
    }
    return c && c[3] > 0 ? c : null;
  }
  function isLight(c) { return !!c && c[3] > .45 && Math.min(c[0], c[1], c[2]) >= 165 && lum(c) > .5; }
  function effBg(e) { var st = [], x = e, c; for (; x && x !== D.body && x !== H; x = x.parentElement) { c = ownBg(x); if (c) { st.push(c); if (c[3] > .97) break; } } var b = [17, 24, 42, 1]; for (var i = st.length - 1; i >= 0; i--) b = mixc(st[i], b); return b; }
  function darken(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < .05) return [29, 39, 64, 1];
    var h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4, l = .165, sa = .42, q = sa * l * 2, m = l - q / 2, x = q * (1 - Math.abs(h % 2 - 1));
    var t = h < 1 ? [q, x, 0] : h < 2 ? [x, q, 0] : h < 3 ? [0, q, x] : h < 4 ? [0, x, q] : h < 5 ? [x, 0, q] : [q, 0, x];
    return t.map(function (v) { return (v + m) * 255; }).concat(1);
  }
  var NOBOX = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|INPUT|SELECT|TEXTAREA|OPTION|IMG|CANVAS|VIDEO|IFRAME|PROGRESS|METER|BR|HR)$/;
  function adapt() {
    dkTimer = 0; var roots = dkDirty; dkDirty = [];
    if (PORTAL || resolved() !== "dark" || !D.body) return;
    var seen = new Set(), els = [], i, e, s, c;
    roots.forEach(function (r) {
      if (!r.isConnected || r.ownerSVGElement || (r.closest && r.closest(".kf-theme-toggle,.kfd-print"))) return;
      [r].concat([].slice.call(r.getElementsByTagName("*"))).forEach(function (x) {
        if (seen.has(x) || x === D.body || x === H || NOBOX.test(x.tagName) || x.ownerSVGElement || x.tagName === "svg" || x.classList.contains("kf-theme-toggle") || (x.parentElement && x.parentElement.classList.contains("kf-theme-toggle"))) return;
        seen.add(x); els.push(x);
      });
    });
    if (!els.length) return;
    els.sort(function (a, b) { return a === b ? 0 : a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    H.classList.add("kf-nt");
    for (i = 0; i < els.length; i++) { e = els[i]; dkBg.delete(e); if (e.hasAttribute("data-kf-dk")) e.removeAttribute("data-kf-dk"); if (e.hasAttribute("data-kf-dkt")) e.removeAttribute("data-kf-dkt"); }
    /* 1. Kästen mit Zeichnung: nächster heller Vorfahr bleibt hell */
    var keep = new Set(), light = [];
    for (i = 0; i < els.length; i++) { e = els[i]; s = getComputedStyle(e); c = ownBg(e, s); if (isLight(c)) { light.push([e, c]); if (s.backgroundImage.indexOf("gradient") > -1 && s.backgroundSize !== "auto") keep.add(e); if (/(^|\s)(tfig|fig|skizze|sketch)(\s|$)/.test(e.className)) keep.add(e); } }
    light.forEach(function (p) {
      var g = p[0].querySelectorAll("svg,canvas");
      for (var j = 0; j < g.length; j++) {
        if (g[j].closest(".kfa-ring,button,a.btn,h1,h2,h3")) continue;
        var r = g[j].getBoundingClientRect(), w = r.width || +g[j].getAttribute("width") || (g[j].viewBox && g[j].viewBox.baseVal && g[j].viewBox.baseVal.width) || 0;
        if (w < 64) continue;
        var x = g[j].parentElement; while (x && x !== p[0] && !isLight(ownBg(x))) x = x.parentElement;
        if (x === p[0]) { keep.add(p[0]); break; }
      }
    });
    light.forEach(function (p) {
      var x = p[0], r;
      if (keep.has(x)) { x.setAttribute("data-kf-dk", "hell"); return; }
      if (!x.firstElementChild && !x.textContent.trim()) { r = x.getBoundingClientRect(); if (r.width < 28 && r.height < 28) return; }
      var up = x.parentElement; while (up && !keep.has(up)) up = up.parentElement;
      if (up) return; /* liegt in einem hell bleibenden Kasten */
      var d = darken(p[1]); dkBg.set(x, d); x.style.setProperty("--kf-dkb", css3(d)); x.setAttribute("data-kf-dk", "box");
    });
    /* 2. Schrift: Kontrast unter 4,5 anpassen */
    for (i = 0; i < els.length; i++) {
      e = els[i]; var has = false; for (var n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.data.trim()) { has = true; break; }
      if (!has) continue;
      s = getComputedStyle(e); c = rgba(s.color); if (!c || c[3] < .1 || s.webkitTextFillColor === "rgba(0, 0, 0, 0)" || s.backgroundClip === "text") continue;
      var b = effBg(e), f = mixc(c, b); if (ctr(f, b) >= 4.5 || ctr(f, b) < 1.02 && /spoiler|verdeckt/.test(e.className)) continue;
      var hell = lum(b) > .3, z = hell ? [16, 20, 42] : [255, 255, 255], k = 0, t = f;
      if (!hell && lum(b) > .16 && ctr(f, b) >= 3) continue; /* weiße Schrift auf kräftigem Knopf */
      while (k < 1 && ctr(t, b) < 5) { k += .1; t = [0, 1, 2].map(function (q) { return f[q] * (1 - k) + z[q] * k; }).concat(1); }
      e.style.setProperty("--kf-dkc", css3(t)); e.setAttribute("data-kf-dkt", "");
    }
    /* 3. Beschriftung in Zeichnungen mit weißem Schriftrand: auf dunklem Grund helle Schrift mit dunklem Rand */
    var sv = new Set(); els.forEach(function (x) { for (var q = x.firstElementChild; q; q = q.nextElementSibling) if (q.tagName.toLowerCase() === "svg") sv.add(q); });
    sv.forEach(function (g) {
      var t = [].slice.call(g.querySelectorAll("text")); if (!t.length) return;
      t.forEach(function (x) { x.removeAttribute("data-kf-dkh"); });
      var b = effBg(g.parentElement); if (lum(b) > .16 || lum(b) > .05 && ownBg(g)) return;
      var gw = g.getBoundingClientRect().width;
      if (gw && [].some.call(g.querySelectorAll("rect"), function (q) { return isLight(rgba(getComputedStyle(q).fill)) && q.getBoundingClientRect().width > .6 * gw; })) return;
      if (isLight(ownBg(g))) return;
      t.forEach(function (x) {
        var c = getComputedStyle(x), r = rgba(c.stroke), f = rgba(c.fill); if (!r || !f || c.paintOrder.indexOf("stroke") !== 0 || lum(r) < .8) return;
        var k = 0, z = f; while (k < 1 && ctr(z, b) < 5.5) { k += .1; z = [0, 1, 2].map(function (q) { return f[q] * (1 - k) + 255 * k; }).concat(1); }
        x.style.setProperty("--kf-dkc", css3(z)); x.style.setProperty("--kf-dkb", css3(b)); x.setAttribute("data-kf-dkh", "");
      });
    });
    void D.body.offsetWidth; H.classList.remove("kf-nt");
  }
  function dirty(e) { if (PORTAL) return; dkDirty.push(e); if (!dkTimer) dkTimer = setTimeout(adapt, 80); }
  /* Beim Drucken immer hell, danach wieder das gewählte Design */
  window.addEventListener("beforeprint", function () { apply("light"); });
  window.addEventListener("afterprint", function () { apply(resolved()); });
  function toggle() { setTheme(resolved() === "dark" ? "light" : "dark"); }
  window.addEventListener("storage", function (e) { if (!e.key || e.key === KEY) apply(resolved()); });
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { if (!stored()) apply(resolved()); }); } catch (e) {}

  var CSS_COMMON =
    ".kf-theme-toggle{display:inline-flex;align-items:center;justify-content:center;gap:.35rem;min-width:44px;min-height:44px;padding:.35rem .75rem;border-radius:999px;" +
    "font:800 14px/1 Nunito,system-ui,sans-serif;cursor:pointer;background:rgba(255,255,255,.18);color:#fff!important;border:1px solid rgba(255,255,255,.42);" +
    "box-shadow:inset 0 1px 0 rgba(255,255,255,.25);flex:0 0 auto;white-space:nowrap;vertical-align:middle}" +
    ".kf-theme-toggle:hover{background:rgba(255,255,255,.30)}" +
    ".kf-theme-toggle:focus-visible{outline:3px solid #fde68a;outline-offset:2px}" +
    ".kf-theme-toggle .kf-tt-ico{font-size:18px;line-height:1}" +
    ".kf-theme-toggle.kf-tt-float{position:fixed;top:max(8px,env(safe-area-inset-top,0px));right:max(10px,env(safe-area-inset-right,0px));z-index:2147482000;" +
    "background:linear-gradient(100deg,#0a6b4c,#0c7280);box-shadow:0 4px 14px rgba(8,60,50,.35)}" +
    /* schwebender Umschalter: Druck-Leiste rückt zur Seite, damit nichts verdeckt wird */
    "@media screen and (max-width:1240px){html.kf-tt-fl #kfDruckBar{padding-right:118px}}@media screen and (max-width:560px){html.kf-tt-fl #kfDruckBar{padding-right:66px}}" +
    "@media (max-width:560px){.kf-theme-toggle{padding:.3rem .55rem}.kf-theme-toggle .kf-tt-lbl{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}" +
    /* color-scheme hell erzwingen, sonst druckt der Browser im Dunkelmodus schwarze Seitenränder */
    "html.kf-nt *{transition:none!important}" +
    "@media (max-width:480px){html.kf-sa table.k7s th,html.kf-sa table.k7s td{padding:4px 6px!important}}" +
    /* Brüche: nur auf Seiten ohne eigene .fr-Formatierung (sonst stünde 7/10 als „710“ da) */
    "html.kf-frfix .fr{display:inline-flex!important;flex-direction:column;align-items:stretch;text-align:center;vertical-align:middle;line-height:1.15;margin:0 .12em;font-size:.92em}" +
    "html.kf-frfix .fr>span{display:block!important;padding:0 .22em}html.kf-frfix .fr>span:first-child{border-bottom:1.6px solid currentColor}" +
    "html[data-theme=dark] .kfa-ring circle:first-child{stroke:rgba(148,163,184,.34)}" +
    "@media screen{html[data-theme=dark] [data-kf-dk=box]{background:var(--kf-dkb)!important;color:#e6ebf5!important}" +
    "html[data-theme=dark] [data-kf-dk=hell]{color:#1e1b3a!important}" +
    "html[data-theme=dark] [data-kf-dkt]{color:var(--kf-dkc)!important}" +
    "html[data-theme=dark] svg text[data-kf-dkh]{fill:var(--kf-dkc)!important;stroke:var(--kf-dkb)!important}" +
    "html[data-theme=dark] .kfa-ring text{fill:#e6ebf5!important}" +
    "html.kf-sa .top .tstat span span,html.kf-sa .top .tstat #kfmHud span,html.kf-sa .top .tstat #kfmHud small,html.kf-sa .top .tstat #kfmHud button,html.kf-sa .top #kfmHud button{background:transparent!important;border-color:transparent!important;color:#fff!important;opacity:1!important}html.kf-sa .top #kfmHud.kfm-inkopf{background:rgba(0,0,0,.16)}" +
    "html.kf-sa .hero h1{color:#fff!important}html.kf-sa .top.slx-konto .who{color:#1e1b3a!important}html.kf-sa[data-theme=dark] .top.slx-konto .who{color:#e6ebf5!important}" +
    /* Kontraste: weiße Schrift auf hellem Orange/Grün war zu schwach */
    "html.kf-sa{--i-diskutieren:#b45309!important}html.kf-sa a.kf-neu{background:#b45309!important;color:#fff!important}html.kf-sa .stufeh .sn{background:#b45309!important;color:#fff!important}" +
    "html.kf-sa:not([data-theme=dark]) .btn.warn{background:#b45309!important;color:#fff!important}html.kf-sa:not([data-theme=dark]) .state.try{color:#a84300!important}html.kf-sa:not([data-theme=dark]) .task .ausw{color:#5b6675!important}" +
    "html.kf-sa .hero p{color:#fff!important}html.kf-sa .hero .kicker{background:rgba(0,0,0,.3)!important;color:#fff!important}html.kf-sa .tbar small,html.kf-sa[data-theme=dark] .tbar small[data-kf-dkt]{color:#fff!important;opacity:1!important}" +
    "html.kf-sa .kfa-top #kfmHud .kfm-z,html.kf-sa .top:not(.slx-konto) #kfmHud .kfm-z{color:#fff!important;opacity:1!important}}" +
    "@media (max-width:560px){header.site-header .bar{gap:.4rem;padding-left:.6rem;padding-right:.6rem}header.site-header .bar .kf-theme-toggle{min-width:40px;min-height:40px;padding:.2rem .4rem}header.site-header .brand{min-width:0;flex:0 1 auto;font-size:15px;gap:.4rem}header.site-header .brand small{display:none}}" +
    "header.site-header .kf-theme-toggle{background:linear-gradient(100deg,#0a6b4c,#0c7280);order:1}" +
    "@media print{html,html[data-theme]{color-scheme:light!important}.kf-theme-toggle{display:none!important}" +
    "html.kf-sa .hero,html.kf-sa .hero h1,html.kf-sa .hero h2,html.kf-sa .hero p,html.kf-sa .hero .kicker{color:#111!important}html.kf-sa header.top,html.kf-sa .top:not(.slx-konto),html.kf-sa .kfa-top,html.kf-sa .ap-nav{display:none!important}" +
    "html.kf-sa .kf-tasten,html.kf-sa .kf-theorie,html.kf-sa .ka-band,html.kf-sa #kvBand{display:none!important}html.kf-sa .task select{-webkit-appearance:none!important;appearance:none!important;border:0!important;border-bottom:1.5px solid #111!important;border-radius:0!important;background:none!important;min-width:9em!important}html.kf-sa input::placeholder,html.kf-sa textarea::placeholder{color:transparent!important}html.kf-sa svg{overflow:visible}}";

  var AURORA = "radial-gradient(700px 520px at 0% 18%, #bfdbfe 0%, rgba(191,219,254,0) 64%), radial-gradient(760px 560px at 62% 0%, #ddd6fe 0%, rgba(221,214,254,0) 62%), radial-gradient(640px 520px at 104% 62%, #fde68a 0%, rgba(253,230,138,0) 62%), radial-gradient(700px 520px at 30% 108%, #a7f3d0 0%, rgba(167,243,208,0) 64%), radial-gradient(520px 420px at 86% 104%, #fecdd3 0%, rgba(254,205,211,0) 64%), linear-gradient(150deg, #dbeafe 0%, #ede9fe 45%, #fef3c7 78%, #d1fae5 100%)";
  var MIDNIGHT = "radial-gradient(680px 500px at 8% 22%, rgba(79,70,229,.42) 0%, rgba(79,70,229,0) 64%), radial-gradient(640px 480px at 96% 18%, rgba(6,182,212,.30) 0%, rgba(6,182,212,0) 62%), radial-gradient(720px 520px at 70% 110%, rgba(99,102,241,.34) 0%, rgba(99,102,241,0) 64%), radial-gradient(520px 380px at 30% 100%, rgba(14,165,233,.20) 0%, rgba(14,165,233,0) 64%), linear-gradient(160deg, #0b1120 0%, #111827 52%, #171530 100%)";
  var S = "html.kf-sa";
  var CSS_SA = "@media screen{" +
    /* ---------- Hell: Entwurf 1 · Aurora Glass ---------- */
    S + "{background:#e6ecfb}" +
    S + " body{background:" + AURORA + " fixed!important;color:#1e1b3a}" +
    S + " header.top," + S + " .kfa-top," + S + " body>.top{background:linear-gradient(100deg,#0a6b4c 0%,#0b7d62 52%,#0c7280 100%)!important;color:#fff!important;border-radius:0 0 18px 18px;box-shadow:0 6px 18px rgba(8,60,50,.20)!important;border-bottom:1px solid rgba(255,255,255,.22)}" +
    S + " .top .brand," + S + " .top .brand b," + S + " .top .brand small," + S + " .top .who," + S + " .top a{color:#fff!important}" +
    S + " .top .tstat span," + S + " .top .tstat button{background:rgba(255,255,255,.16)!important;border:1px solid rgba(255,255,255,.28);color:#fff!important}" +
    S + " .card," + S + " .task," + S + " .chip," + S + " .kfa-card," + S + " .sl-card," + S + " .sec," + S + " .panel{background:linear-gradient(160deg,rgba(255,255,255,.82) 0%,rgba(255,255,255,.68) 55%,rgba(255,255,255,.60) 100%)!important;" +
    "-webkit-backdrop-filter:blur(16px) saturate(180%);backdrop-filter:blur(16px) saturate(180%);border-color:rgba(255,255,255,.78)!important;border-radius:26px!important;" +
    "box-shadow:0 18px 44px rgba(60,50,120,.16), inset 0 1px 0 #fff!important;color:#1e1b3a}" +
    S + " .task{border-top-width:5px!important}" +
    S + " .card.info," + S + " .ap-hero{background:linear-gradient(160deg,rgba(255,255,255,.86),rgba(255,255,255,.66))!important}" +
    S + " h1," + S + " h2," + S + " .task .q{color:#1e1b3a}" +
    S + " .btnlink:not(.ghostlink)," + S + " button.b-check," + S + " .b-check{background:linear-gradient(180deg,#0e8f6e,#0b7d62)!important;color:#fff!important;border:0!important;border-radius:16px!important;box-shadow:0 4px 0 #075e49, 0 10px 22px rgba(11,125,98,.25)!important;font-weight:900}" +
    S + " button.b-tip," + S + " .b-tip," + S + " .btnlink.ghostlink," + S + " .b-folie," + S + " .kfq-open{background:rgba(255,255,255,.72)!important;color:#3b3766!important;border:1px solid rgba(120,113,170,.35)!important;border-radius:14px!important;box-shadow:none!important}" +
    S + " .ans input," + S + " .fld input," + S + " input.inp," + S + " .task input[type=text]," + S + " .task input[type=number]," + S + " .task select," + S + " .task textarea{background:#fff!important;color:#1e1b3a!important;border:2.5px solid #7dd3c0!important;border-radius:14px!important}" +
    S + " .ans input:focus," + S + " .task input:focus{border-color:#0b7d62!important;box-shadow:0 0 0 4px rgba(11,125,98,.16)!important;outline:none}" +
    S + " .heftnote{background:#fff7e6!important;border:1px solid #f6d38b!important;color:#7c4a03!important;border-radius:12px!important}" +
    S + " .tfig," + S + " .fig," + S + " .skizze," + S + " .sketch{background:#fbfaf6!important;border-radius:18px;padding:6px}" +
    S + " .ap-nav{background:rgba(255,255,255,.78)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-top:1px solid rgba(255,255,255,.9)!important}" +
    S + " .ap-nav a{color:#514c74!important}" +
    S + " .ap-nav a.on{color:#0b6b5a!important;background:rgba(11,125,98,.12)!important}" +
    S + " .kfd-btn{background:rgba(255,255,255,.75)!important;color:#334155!important;border-color:rgba(100,116,139,.35)!important}" +
    /* ---------- Dunkel: Entwurf 3 · Midnight Focus ---------- */
    S + "[data-theme=dark]{background:#0b1120}" +
    S + "[data-theme=dark] body{background:" + MIDNIGHT + " fixed!important;color:#e6ebf5}" +
    S + "[data-theme=dark] header.top," + S + "[data-theme=dark] .kfa-top," + S + "[data-theme=dark] body>.top{background:linear-gradient(100deg,#064e3b 0%,#065f52 52%,#0b5563 100%)!important;box-shadow:0 6px 18px rgba(0,0,0,.45)!important}" +
    S + "[data-theme=dark] .card," + S + "[data-theme=dark] .task," + S + "[data-theme=dark] .chip," + S + "[data-theme=dark] .kfa-card," + S + "[data-theme=dark] .sl-card," + S + "[data-theme=dark] .sec," + S + "[data-theme=dark] .panel," +
    S + "[data-theme=dark] .card.info," + S + "[data-theme=dark] .ap-hero," + S + "[data-theme=dark] a.card.thema.done," + S + "[data-theme=dark] .task.solved{background:linear-gradient(165deg,rgba(30,41,59,.62) 0%,rgba(15,23,42,.52) 55%,rgba(15,23,42,.48) 100%)!important;" +
    "border-color:rgba(148,163,184,.24)!important;box-shadow:0 18px 44px rgba(0,0,0,.40), inset 0 1px 0 rgba(255,255,255,.14)!important;color:#e6ebf5!important}" +
    S + "[data-theme=dark] h1," + S + "[data-theme=dark] h2," + S + "[data-theme=dark] h3," + S + "[data-theme=dark] h4," + S + "[data-theme=dark] .task .q," + S + "[data-theme=dark] .card," + S + "[data-theme=dark] .task," + S + "[data-theme=dark] a.card.thema," + S + "[data-theme=dark] .rg," + S + "[data-theme=dark] .badge," + S + "[data-theme=dark] p," + S + "[data-theme=dark] li," + S + "[data-theme=dark] label," + S + "[data-theme=dark] td," + S + "[data-theme=dark] th," + S + "[data-theme=dark] .tid{color:#e6ebf5}" +
    S + "[data-theme=dark] .mut," + S + "[data-theme=dark] small," + S + "[data-theme=dark] .chip span," + S + "[data-theme=dark] a.card.thema small," + S + "[data-theme=dark] .badge small," + S + "[data-theme=dark] .rg small{color:#b6c2d6!important}" +
    S + "[data-theme=dark] a:not(.btnlink):not(.brand):not(.card){color:#7dd3fc}" +
    S + "[data-theme=dark] .lvh.muss{color:#6ee7b7!important}" + S + "[data-theme=dark] .lvh.soll{color:#93c5fd!important}" + S + "[data-theme=dark] .lvh.kann{color:#f0abfc!important}" +
    S + "[data-theme=dark] .ap-hero .kick{color:#f9a8d4!important}" +
    S + "[data-theme=dark] button.b-check," + S + "[data-theme=dark] .b-check{background:linear-gradient(180deg,#34d399,#10b981)!important;color:#04321f!important;box-shadow:0 4px 0 #047857, 0 10px 24px rgba(16,185,129,.30)!important}" +
    S + "[data-theme=dark] .btnlink:not(.ghostlink){background:linear-gradient(180deg,#34d399,#10b981)!important;color:#04321f!important;box-shadow:0 4px 0 #047857, 0 10px 24px rgba(16,185,129,.30)!important}" +
    S + "[data-theme=dark] button.b-tip," + S + "[data-theme=dark] .b-tip," + S + "[data-theme=dark] .btnlink.ghostlink," + S + "[data-theme=dark] .b-folie," + S + "[data-theme=dark] .kfq-open," + S + "[data-theme=dark] .ghost2{background:rgba(255,255,255,.08)!important;color:#d1fae5!important;border:1px solid rgba(255,255,255,.20)!important}" +
    S + "[data-theme=dark] .ans input," + S + "[data-theme=dark] .fld input," + S + "[data-theme=dark] input.inp," + S + "[data-theme=dark] .task input[type=text]," + S + "[data-theme=dark] .task input[type=number]," + S + "[data-theme=dark] .task select," + S + "[data-theme=dark] .task textarea{background:rgba(11,17,32,.75)!important;color:#f8fafc!important;border:2.5px solid #34d399!important}" +
    S + "[data-theme=dark] .task input::placeholder{color:#94a3b8}" +
    S + "[data-theme=dark] .heftnote{background:rgba(232,119,46,.16)!important;border:1px solid rgba(232,119,46,.45)!important;color:#fcd9b6!important}" +
    S + "[data-theme=dark] .tip," + S + "[data-theme=dark] .tipn," + S + "[data-theme=dark] .fhint{background:rgba(255,255,255,.07)!important;color:#e2e8f0!important;border-color:rgba(255,255,255,.16)!important}" +
    S + "[data-theme=dark] .loes{background:rgba(16,185,129,.12)!important;color:#d1fae5!important;border-color:rgba(52,211,153,.35)!important}" +
    S + "[data-theme=dark] .fb.good{color:#6ee7b7!important}" + S + "[data-theme=dark] .fb.bad{color:#fca5a5!important}" + S + "[data-theme=dark] .fb.hint{color:#fcd34d!important}" +
    S + "[data-theme=dark] .warn{background:rgba(120,53,15,.55)!important;border-color:#f59e0b!important;color:#fde68a!important}" +
    S + "[data-theme=dark] .warn a{color:#fef3c7!important}" +
    S + "[data-theme=dark] .warn.info{background:rgba(49,46,129,.55)!important;border-color:#818cf8!important;color:#e0e7ff!important}" +
    S + "[data-theme=dark] .nzcard{background:rgba(255,255,255,.06)!important;color:#cbd5e1!important}" +
    S + "[data-theme=dark] .opt{background:rgba(255,255,255,.07)!important;color:#e6ebf5!important;border-color:rgba(255,255,255,.2)!important}" +
    S + "[data-theme=dark] .opt.sel{background:rgba(52,211,153,.22)!important;border-color:#34d399!important}" +
    S + "[data-theme=dark] .pill{background:rgba(16,185,129,.16)!important;color:#a7f3d0!important;border-color:rgba(52,211,153,.4)!important}" +
    S + "[data-theme=dark] .badge{background:rgba(255,255,255,.05)!important}" +
    S + "[data-theme=dark] .badge.on{background:rgba(251,191,36,.12)!important}" +
    S + "[data-theme=dark] .kf-theorie{color:#bfdbfe!important}" +
    S + "[data-theme=dark] .rp-flag{color:#e2e8f0!important}" +
    S + "[data-theme=dark] .rp-panel," + S + "[data-theme=dark] .kfq-form{background:#1e293b!important;color:#e6ebf5!important}" +
    S + "[data-theme=dark] .rp-panel textarea," + S + "[data-theme=dark] .kfq-form textarea{background:#0f172a!important;color:#f8fafc!important}" +
    S + "[data-theme=dark] .kf-taste{background:#1e293b!important;color:#e2e8f0!important;border-color:#475569!important}" +
    S + "[data-theme=dark] .kf-tasten{color:#cbd5e1!important}" +
    S + "[data-theme=dark] .ring .rt{fill:#e6ebf5!important}" +
    S + "[data-theme=dark] .ap-nav{background:rgba(15,23,42,.86)!important;border-top-color:rgba(148,163,184,.25)!important}" +
    S + "[data-theme=dark] .ap-nav a{color:#b6c2d6!important}" +
    S + "[data-theme=dark] .ap-nav a.on{color:#6ee7b7!important;background:rgba(52,211,153,.14)!important}" +
    S + "[data-theme=dark] .kfd-btn{background:rgba(30,41,59,.85)!important;color:#e2e8f0!important;border-color:rgba(148,163,184,.35)!important}" +
    S + "[data-theme=dark] .slx-konto," + S + "[data-theme=dark] .top.slx-konto," + S + "[data-theme=dark] .bspbox," + S + "[data-theme=dark] details," + S + "[data-theme=dark] .btns," + S + "[data-theme=dark] .kfa-konto{background:linear-gradient(165deg,rgba(30,41,59,.62),rgba(15,23,42,.52))!important;color:#e6ebf5!important;border-color:rgba(148,163,184,.24)!important}" +
    S + "[data-theme=dark] .bspbox summary," + S + "[data-theme=dark] details summary{color:#7dd3fc!important}" +
    S + "[data-theme=dark] .slx-konto input," + S + "[data-theme=dark] .slx-konto .aufgabe{background:rgba(11,17,32,.7)!important;color:#f8fafc!important;border-color:rgba(148,163,184,.35)!important}" +
    S + "[data-theme=dark] .kfa-nav," + S + "[data-theme=dark] nav.kfa-nav{background:rgba(15,23,42,.88)!important;border-top-color:rgba(148,163,184,.25)!important}" +
    S + "[data-theme=dark] .kfa-nav a," + S + "[data-theme=dark] .kfa-nav button{color:#b6c2d6!important}" +
    S + "[data-theme=dark] .kfa-nav a.on," + S + "[data-theme=dark] .kfa-nav .on{color:#6ee7b7!important}" +
    S + "[data-theme=dark] nav.nav a," + S + "[data-theme=dark] .secs a," + S + "[data-theme=dark] .secnav a," + S + "[data-theme=dark] .chips a," + S + "[data-theme=dark] a.sec," + S + "[data-theme=dark] .pager a," + S + "[data-theme=dark] .pager button{background:rgba(30,41,59,.8)!important;color:#e2e8f0!important;border-color:rgba(148,163,184,.3)!important}" +
    S + "[data-theme=dark] .rp-flag{background:rgba(255,255,255,.08)!important;color:#cbd5e1!important;border-color:rgba(255,255,255,.2)!important}" +
    /* Skizzen/Figuren: immer heller Rechenheft-Block, damit dunkle Linien lesbar bleiben */
    S + "[data-theme=dark] .tfig," + S + "[data-theme=dark] .fig," + S + "[data-theme=dark] .skizze," + S + "[data-theme=dark] .sketch," + S + "[data-theme=dark] .tprev{background:#fbfaf6!important;color:#1e1b3a!important;border-radius:18px;padding:8px;box-shadow:0 0 0 1px rgba(255,255,255,.25), 0 10px 24px rgba(0,0,0,.4)}" +
    S + "[data-theme=dark] .tfig *," + S + "[data-theme=dark] .fig *," + S + "[data-theme=dark] .skizze *{color:#1e1b3a}" +
    S + "[data-theme=dark] .loes svg," + S + "[data-theme=dark] .tip svg{background:#fbfaf6;border-radius:10px}" +
    /* Login-Fenster (persönlicher Zugang) */
    S + "[data-theme=dark] .slx-login," + S + "[data-theme=dark] .login," + S + "[data-theme=dark] dialog{color:#e6ebf5}" +
    "}" +
    /* ---------- Druck: immer schwarz auf weiß, kein Umschalter ---------- */
    "@media print{html.kf-sa,html.kf-sa body,html.kf-sa[data-theme=dark],html.kf-sa[data-theme=dark] body{background:#fff!important;background-image:none!important;color:#000!important}" +
    "html.kf-sa[data-theme=dark] .card,html.kf-sa[data-theme=dark] .task,html.kf-sa[data-theme=dark] article{background:#fff!important;color:#000!important}" +
    "html.kf-sa[data-theme=dark] p,html.kf-sa[data-theme=dark] .q,html.kf-sa[data-theme=dark] li,html.kf-sa[data-theme=dark] td,html.kf-sa[data-theme=dark] h1,html.kf-sa[data-theme=dark] h2,html.kf-sa[data-theme=dark] h3,html.kf-sa[data-theme=dark] label,html.kf-sa[data-theme=dark] .tid{color:#000!important}" +
    ".kf-theme-toggle,html.kf-sa .warn{display:none!important}}";

  function addStyle() {
    if (D.getElementById("kfSelbstDesignCss")) return;
    var st = D.createElement("style"); st.id = "kfSelbstDesignCss";
    st.textContent = CSS_COMMON + (PORTAL ? "" : CSS_SA);
    (D.head || H).appendChild(st);
  }
  if (!PORTAL) H.classList.add("kf-sa");
  addStyle();

  function mkBtn() {
    var b = D.createElement("button"); b.type = "button"; b.className = "kf-theme-toggle";
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); toggle(); });
    return b;
  }
  function visible(e) { if (!e) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function place() {
    if (!D.body) return;
    var all = D.querySelectorAll(".kf-theme-toggle");
    var host = null, before = null;
    if (PORTAL) {
      var acts = D.querySelector(".kffg-bar .acts") || D.querySelector(".top .acts");
      if (visible(acts)) host = acts;
    } else {
      var tops = D.querySelectorAll("header.top, .top:not(.slx-konto), header.kfa-top, header.site-header .bar");
      for (var i = 0; i < tops.length; i++) { if (visible(tops[i]) && !tops[i].closest(".kfd-print")) { host = tops[i]; break; } }
    }
    var btn = all[0] || null;
    for (var j = 1; j < all.length; j++) all[j].parentNode.removeChild(all[j]);
    if (host) {
      if (!btn) btn = mkBtn();
      setC(btn, "kf-tt-float", false); setC(H, "kf-tt-fl", false);
      if (PORTAL) { if (btn.parentNode !== host || btn !== host.firstChild) host.insertBefore(btn, host.firstChild); }
      else if (btn.parentNode !== host) host.appendChild(btn);
    } else {
      if (!btn) btn = mkBtn();
      setC(btn, "kf-tt-float", true); setC(H, "kf-tt-fl", true);
      if (btn.parentNode !== D.body) D.body.appendChild(btn);
    }
    apply(resolved());
  }
  var queued = false;
  function schedule() { if (queued) return; queued = true; setTimeout(function () { queued = false; place(); }, 60); }
  function start() {
    addStyle(); apply(resolved()); place();
    new MutationObserver(function (ms) {
      schedule();
      if (PORTAL || resolved() !== "dark") return;
      for (var i = 0; i < ms.length; i++) {
        if (ms[i].type === "attributes") { var z = ms[i].target; if (z !== D.body && !z.classList.contains("kf-f") && !z.classList.contains("kf-s")) dirty(z); } /* kf-formel misst nur um: sonst Dauerschleife über kf-nt */
        else for (var j = 0; j < ms[i].addedNodes.length; j++) if (ms[i].addedNodes[j].nodeType === 1) dirty(ms[i].addedNodes[j]);
      }
    }).observe(D.body, PORTAL ? { childList: true, subtree: true } : { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open", "hidden"] });
    window.addEventListener("load", function () { if (resolved() === "dark") dirty(D.body); });
    window.addEventListener("hashchange", schedule);
    window.addEventListener("resize", schedule);
  }
  function bruchTest() {
    var t = D.createElement("span"); t.className = "fr"; t.style.position = "static"; t.innerHTML = "<span>1</span><span>2</span>"; D.body.appendChild(t);
    var i = getComputedStyle(t).display === "inline" && getComputedStyle(t.firstChild).display === "inline"; D.body.removeChild(t);
    H.classList.toggle("kf-frfix", i);
  }
  if (!PORTAL) { if (D.readyState === "complete") bruchTest(); else window.addEventListener("load", bruchTest); }
  if (D.body) start(); else D.addEventListener("DOMContentLoaded", start);
  window.KFTheme = { key: KEY, get: resolved, set: setTheme, toggle: toggle };
})();
