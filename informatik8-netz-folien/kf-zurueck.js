/* KlasseFit – gemeinsamer „Zurück“- und „Start“-Knopf (Handy/App ohne Browser-Zurück).
   Build bettet ihn in jede Schüler-HTML-Seite ein (wie PWA). API für In-Page-Navigation:
     KFZurueck.push(fn)  – eine Ebene auf den Stack (fn wird beim Zurück aufgerufen)
     KFZurueck.pop()     – oberste Ebene entfernen (ohne auszuführen)
     KFZurueck.clear()   – Stack leeren
     KFZurueck.setGuard(fn) – fn() → string (Bestätigungstext) oder falsy; vor dem Verlassen
   Verhalten Zurück: Stack → history.back() (wenn sinnvoll) → Portal-Start.
   Start: immer zur Portal-Startseite (/portal/?start=1), außer man ist schon dort.
   Keine Passwörter/Logins/localStorage-Schlüssel der Seiten. */
(function () {
  /* Nach StatiCrypt-Entschlüsselung wird das DOM ersetzt – Knopf neu einhängen. */
  if (window.KFZurueck && window.KFZurueck._v === 2) {
    try { window.KFZurueck.remount && window.KFZurueck.remount(); } catch (e) {}
    return;
  }
  var PORTAL = (function () {
    try {
      var p = location.pathname || "";
      // GitHub-Pages-Kopie: /unterricht/<site>/… → /unterricht/; klassefit.de: /<site>/… → /
      if (/^\/unterricht(\/|$)/.test(p)) return "/unterricht/";
    } catch (e) {}
    return "/";
  })();
  var stack = [];
  var guard = null;
  var nav = null;
  var btn = null;
  var startBtn = null;
  var spacer = null;

  function portalHome() {
    var p = (location.pathname || "").replace(/\/index\.html?$/, "/");
    var isP = (document.documentElement && document.documentElement.getAttribute("data-kf") === "portal") || p === "/" || p === "/unterricht/" || /\/portal\/?$/.test(p);
    return isP && !(location.hash || "").replace(/^#\/?$/, "");
  }
  function canHistoryBack() {
    /* Nur zu einer ANDEREN Seite derselben Origin (z.B. Portal→Missionen).
       Gleicher Pfad = typisch StatiCrypt-Reload; ohne Referrer kein history.back (sonst about:blank). */
    try {
      var ref = document.referrer || "";
      if (!ref) return false;
      var a = document.createElement("a"); a.href = ref;
      if (a.origin !== location.origin) return false;
      var norm = function (x) { return String(x || "").replace(/\/index\.html?$/, "/"); };
      return norm(a.pathname) !== norm(location.pathname);
    } catch (e) { return false; }
  }
  function confirmLeave() {
    if (!guard) return true;
    var msg = null;
    try { msg = guard(); } catch (e) { msg = null; }
    if (!msg) return true;
    try { return confirm(String(msg)); } catch (e) { return true; }
  }
  /* start=true → /portal/?start=1: Portal öffnet die echte Startseite (Lehrkraft: Bereichswahl), nicht das zuletzt gewählte Fach. */
  function goPortal(startSeite) {
    var ziel = PORTAL + (startSeite ? "?start=1" : "");
    try { location.assign(new URL(ziel, location.origin).href); } catch (e) {
      try { location.href = ziel; } catch (e2) {}
    }
  }
  function back() {
    if (stack.length) {
      if (!confirmLeave()) return;
      var fn = stack.pop();
      update();
      try { fn && fn(); } catch (e) {}
      return;
    }
    if (portalHome()) return;
    if (!confirmLeave()) return;
    if (canHistoryBack()) {
      try { history.back(); return; } catch (e) {}
    }
    goPortal();
  }
  function start() {
    if (portalHome()) return;
    if (!confirmLeave()) return;
    stack.length = 0;
    update();
    goPortal(true);
  }
  function update() {
    if (!nav) return;
    /* Auf dem Portal-Start übernimmt der Portal-Kopf Start/Zurück – schwebende Knöpfe ausblenden
       (sonst Doppelung; auf /portal/ ohne Stack war Zurück bisher schon versteckt). */
    var hide = portalHome();
    nav.hidden = hide;
    nav.setAttribute("aria-hidden", hide ? "true" : "false");
    if (spacer) spacer.hidden = hide;
    if (btn) {
      btn.hidden = hide;
      btn.setAttribute("aria-label", stack.length ? "Zurück (in der Seite)" : "Zurück");
    }
    if (startBtn) {
      startBtn.hidden = hide;
      startBtn.setAttribute("aria-label", "Start – zum Portal");
    }
    planFit();
  }
  function ensure() {
    if (nav && document.body && document.body.contains(nav)) { update(); return; }
    nav = null; btn = null; startBtn = null; spacer = null;
    var old = document.querySelectorAll("[data-kf-zurueck]");
    for (var i = 0; i < old.length; i++) { try { old[i].parentNode && old[i].parentNode.removeChild(old[i]); } catch (e) {} }
    var st = document.createElement("style");
    st.setAttribute("data-kf-zurueck", "1");
    st.textContent =
      "#kfNav{position:fixed;top:max(8px,env(safe-area-inset-top,0px));left:max(8px,env(safe-area-inset-left,0px));z-index:2147482000;"
      + "display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:calc(100vw - 16px)}"
      + "#kfNav[hidden],#kfZurueckPad[hidden]{display:none!important}"
      + "#kfZurueck,#kfStart{min-width:44px;min-height:44px;padding:8px 12px;border:0;border-radius:999px;background:#0f172ae6;color:#fff;"
      + "font:700 14px/1.1 system-ui,Segoe UI,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.28);cursor:pointer;"
      + "-webkit-tap-highlight-color:transparent;touch-action:manipulation;display:inline-flex;align-items:center;gap:6px}"
      /* Tests: Warte-Sperre der Test-Engine blendet body>* aus – Navigation bleibt trotzdem sichtbar (09.11.2026) */
      + "html.testgesperrt body>#kfNav#kfNav:not([hidden]){display:inline-flex!important}"
      + "#kfZurueck:active,#kfStart:active{transform:scale(.97)}"
      + "#kfZurueckPad{height:calc(52px + env(safe-area-inset-top,0px));pointer-events:none;flex-shrink:0}"
      /* Kopfleiste der Seite (sticky/fixed oben) lässt links Platz für die Knöpfe (15.11.2026): kein Überdecken des Titels */
      + ".kf-navpad.kf-navpad{padding-left:calc(var(--kfnav-w,0px) + 16px)!important;min-height:calc(var(--kfnav-h,44px) + 16px);box-sizing:border-box}"
      + "html.kf-nav-kompakt #kfZurueck,html.kf-nav-kompakt #kfStart{min-width:40px;min-height:40px;width:40px;height:40px;padding:0;justify-content:center;font-size:18px}"
      + "html.kf-nav-kompakt #kfZurueck span+span,html.kf-nav-kompakt #kfStart span+span{display:none}"
      + "html.kf-nav-kompakt #kfNav{gap:5px}"
      + "@media print{#kfNav,#kfZurueckPad{display:none!important}}";
    (document.head || document.documentElement).appendChild(st);
    spacer = document.createElement("div");
    spacer.id = "kfZurueckPad";
    spacer.setAttribute("data-kf-zurueck", "1");
    spacer.setAttribute("aria-hidden", "true");
    nav = document.createElement("div");
    nav.id = "kfNav";
    nav.setAttribute("data-kf-zurueck", "1");
    nav.setAttribute("role", "navigation");
    nav.setAttribute("aria-label", "KlasseFit Navigation");
    btn = document.createElement("button");
    btn.id = "kfZurueck";
    btn.type = "button";
    btn.setAttribute("data-kf-zurueck", "1");
    btn.innerHTML = "<span aria-hidden=\"true\">←</span><span>Zurück</span>";
    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); back(); });
    startBtn = document.createElement("button");
    startBtn.id = "kfStart";
    startBtn.type = "button";
    startBtn.setAttribute("data-kf-zurueck", "1");
    startBtn.innerHTML = "<span aria-hidden=\"true\">⌂</span><span>Start</span>";
    startBtn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); start(); });
    nav.appendChild(btn);
    nav.appendChild(startBtn);
    function mount() {
      if (!document.body) return;
      if (!spacer.parentNode) document.body.insertBefore(spacer, document.body.firstChild);
      if (!nav.parentNode) document.body.appendChild(nav);
      update();
    }
    if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", function () { setTimeout(update, 0); });
  }

  /* Kopfleiste finden: sticky/fixed, oben (top <= 12px), breit, flach. Liegt sie unter den Knöpfen, bekommt sie links Platz
     (Klasse kf-navpad) und der Platzhalter entfällt; die Knöpfe werden auf schmalen Bildschirmen kompakt (nur Symbole). */
  var fitT = 0, lastHead = null;
  function zOf(e) { var z = parseInt(getComputedStyle(e).zIndex, 10); return isNaN(z) ? 0 : z; }
  function topBars() {
    var out = [], seen = [], vw = window.innerWidth || 0, q = [document.body], depth = 0;
    while (q.length && depth < 4) {
      var nx = [];
      for (var i = 0; i < q.length; i++) {
        var ch = q[i] && q[i].children || [];
        for (var j = 0; j < ch.length; j++) {
          var e = ch[j];
          if (e === nav || e === spacer || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(e.tagName)) continue;
          var cs = getComputedStyle(e);
          if (cs.display === "none" || cs.visibility === "hidden") continue;
          if ((cs.position === "sticky" || cs.position === "fixed") && parseFloat(cs.top) <= 12 && cs.bottom !== "0px") {
            var r = e.getBoundingClientRect();
            if (r.width >= vw * 0.6 && r.height > 20 && r.height < 260 && r.top < 140) { out.push(e); continue; }
          }
          if (depth < 3 && seen.length < 400) { nx.push(e); seen.push(e); }
        }
      }
      q = nx; depth++;
    }
    return out;
  }
  function fitHead() {
    fitT = 0;
    if (!nav || !document.body) return;
    var de = document.documentElement;
    if (nav.hidden) { if (lastHead) lastHead.classList.remove("kf-navpad"); lastHead = null; de.classList.remove("kf-nav-kompakt"); if (spacer) spacer.hidden = nav.hidden; return; }
    var bars = topBars(), nz = zOf(nav), above = 0, head = null;
    for (var i = 0; i < bars.length; i++) {
      if (zOf(bars[i]) > nz) { above = Math.max(above, bars[i].getBoundingClientRect().bottom); continue; }   /* z. B. Vorschau-Banner liegt über den Knöpfen */
      if (!head) head = bars[i];
    }
    nav.style.top = above > 0 ? Math.round(above + 6) + "px" : "";
    if (lastHead && lastHead !== head) lastHead.classList.remove("kf-navpad");
    lastHead = head;
    de.classList.toggle("kf-nav-kompakt", !!head && (window.innerWidth || 0) < 600);
    if (head) {
      var r = nav.getBoundingClientRect();
      de.style.setProperty("--kfnav-w", Math.ceil(r.width) + "px");
      de.style.setProperty("--kfnav-h", Math.ceil(r.height) + "px");
      head.classList.add("kf-navpad");
      if (spacer) spacer.hidden = true;
    } else if (spacer) spacer.hidden = false;
  }
  function planFit() { if (!fitT) fitT = setTimeout(fitHead, 30); }

  function remount() {
    nav = document.getElementById("kfNav");
    btn = document.getElementById("kfZurueck");
    startBtn = document.getElementById("kfStart");
    spacer = document.getElementById("kfZurueckPad");
    if (!nav || (nav && document.body && !document.body.contains(nav))) {
      nav = null; btn = null; startBtn = null; spacer = null;
    }
    ensure();
  }
  window.KFZurueck = {
    _v: 2,
    push: function (fn) { if (typeof fn === "function") { stack.push(fn); update(); } },
    pop: function () { var f = stack.pop(); update(); return f; },
    clear: function () { stack.length = 0; update(); },
    setGuard: function (fn) { guard = typeof fn === "function" ? fn : null; },
    back: back,
    start: start,
    remount: remount,
    portalUrl: function () { return PORTAL; }
  };
  ensure();
  document.addEventListener("staticrypt-decrypted", remount);
  window.addEventListener("pageshow", function () { setTimeout(remount, 0); });
  window.addEventListener("resize", planFit);
  /* StatiCrypt ersetzt oft body ohne Event – kurz nachladen prüfen */
  setTimeout(remount, 50);
  setTimeout(remount, 400);
  setTimeout(remount, 1200);
  try {
    var mo = new MutationObserver(function () {
      if (!document.getElementById("kfNav") || (nav && document.body && !document.body.contains(nav))) remount();
      else planFit();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();

/* KlasseFit – Aktivität (10.11.2026, t39u): zählt AKTIVE Lernminuten für das Lehrer-Dashboard („Ø min/Tag, letzte 7 Tage“).
   Eine Minute zählt nur, wenn der Tab sichtbar ist UND in den letzten 60 s bedient wurde (Tippen, Tasten, Scrollen).
   Nur für angemeldete Schüler (Portal-Sitzung tfgs_portal_v1 auf diesem Gerät), nicht auf der Portal-Startseite, nicht für Lehrkraft/Testkonten.
   Gesendet wird nur {Datum: Minuten} (keine Seiten, keine Uhrzeiten). Offline/ohne Backend bleibt es lokal in kf_aktiv_v1 (max. 7 Tage) und wird nachgereicht.
   Mehrere Tabs zählen eine Minute nur einmal (gemeinsamer Zeitstempel). */
(function () {
  var W = window, LS = "kf_aktiv_v1", SESS = "tfgs_portal_v1", TICK = 60000, IDLE = 60000;
  var API = "https://script.google.com/macros/s/AKfycbxqHjPyJR4CM8LIGLWnROgLTlNUCUy0-FTChC4f062rOlhnhSCx_S8UXwBwfBO7Iwnl/exec";
  if (W.KF_AKTIV_TEST) { TICK = W.KF_AKTIV_TEST.tick || TICK; IDLE = W.KF_AKTIV_TEST.idle || IDLE; if (W.KF_AKTIV_TEST.api) API = W.KF_AKTIV_TEST.api; }
  function jget(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function sess() { var s = jget(SESS); if (!s || !s.token || !s.benutzer) return null; var r = String(s.rolle || "schueler"); if (r === "lehrer" || r === "test" || (/^test[._]/i.test(String(s.benutzer)) && !(W.KF_AKTIV_TEST && W.KF_AKTIV_TEST.allowTest))) return null; return s; }
  function onPortal() { var p = (location.pathname || "").replace(/\/index\.html?$/, "/"); return (document.documentElement && document.documentElement.getAttribute("data-kf") === "portal") || p === "/" || p === "/unterricht/" || /\/portal\/?$/.test(p); }
  function tag(t) { var d = new Date(t || Date.now()); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function st() { var s = jget(LS); if (!s || typeof s !== "object") s = {}; s.p = s.p && typeof s.p === "object" ? s.p : {}; return s; }
  function prune(s) { var lim = tag(Date.now() - 7 * 86400000); Object.keys(s.p).forEach(function (k) { if (!(k >= lim) || !(+s.p[k] > 0)) delete s.p[k]; }); }
  /* Eingaben merken: an window UND document (StatiCrypt ersetzt das Dokument – dann neu anhängen) */
  var EV = ["pointerdown", "keydown", "scroll", "touchstart", "wheel", "input", "mousemove"];
  function mark() { W.__kfAktivIn = Date.now(); }
  function attach() { if (document.__kfAktivL) return; document.__kfAktivL = 1; EV.forEach(function (e) { try { document.addEventListener(e, mark, { passive: true, capture: true }); } catch (x) {} }); }
  var sending = false;
  function flush(force) {
    var s0 = sess(); if (!s0 || sending) return; var s = st(); prune(s);
    var tot = 0; Object.keys(s.p).forEach(function (k) { tot += +s.p[k] || 0; });
    if (!tot || (!force && tot < 5)) { jset(LS, s); return; }
    if (s.nx && Date.now() < s.nx) return;   // nach Fehler/fehlendem Backend: später erneut
    if (navigator.onLine === false) return;
    var sent = {}; Object.keys(s.p).forEach(function (k) { sent[k] = +s.p[k] || 0; });
    sending = true;
    var body = JSON.stringify({ action: "aktiv", token: s0.token, tage: sent });
    var done = function (r) {
      sending = false; var s2 = st();
      if (r && r.ok) { Object.keys(sent).forEach(function (k) { s2.p[k] = Math.max(0, (+s2.p[k] || 0) - sent[k]); }); delete s2.nx; prune(s2); }
      else if (r && r.relogin) { s2.p = {}; delete s2.nx; }
      else s2.nx = Date.now() + (r && r.error === "unbekannte Aktion" ? 30 : 5) * 60000;
      jset(LS, s2);
    };
    try {
      fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body, keepalive: body.length < 60000 })
        .then(function (r) { return r.json(); }).then(done, function () { done(null); });
    } catch (e) { done(null); }
  }
  function tick() {
    if (onPortal() || !sess()) return;
    if (document.visibilityState && document.visibilityState !== "visible") return;
    var now = Date.now(); if (!W.__kfAktivIn || now - W.__kfAktivIn > IDLE) return;
    var s = st(); if (s.t && now - s.t < TICK * 0.9 && now >= s.t) return;   // anderer Tab hat diese Minute schon gezählt
    s.t = now; var d = tag(now); s.p[d] = (+s.p[d] || 0) + 1; prune(s); jset(LS, s);
    flush(false);
  }
  /* Jeder Lauf (auch nach StatiCrypt-Entschlüsselung, die das Dokument ersetzt und dabei Listener/Timer verlieren kann)
     räumt den vorherigen Lauf ab und hängt sich neu an – so gibt es immer genau ein Intervall und einen Satz Listener. */
  if (W.__kfAktivOff) { try { W.__kfAktivOff(); } catch (e) {} }
  var onVis = function () { if (document.visibilityState === "hidden") flush(true); }, onHide = function () { flush(true); };
  var doc = document, iv = setInterval(function () { attach(); tick(); }, TICK);
  EV.forEach(function (e) { try { W.addEventListener(e, mark, { passive: true, capture: true }); } catch (x) {} });
  doc.addEventListener("visibilitychange", onVis); W.addEventListener("pagehide", onHide);
  var t0 = setTimeout(function () { flush(true); }, 3000);   // Rest vom letzten Mal nachreichen
  W.__kfAktivOff = function () { clearInterval(iv); clearTimeout(t0); EV.forEach(function (e) { try { W.removeEventListener(e, mark, { capture: true }); doc.removeEventListener(e, mark, { capture: true }); } catch (x) {} });
    try { doc.removeEventListener("visibilitychange", onVis); W.removeEventListener("pagehide", onHide); doc.__kfAktivL = 0; } catch (x) {} };
  attach();
  W.KFAktiv = { flush: flush, _tick: tick, _state: st };
})();

/* KlasseFit – Klassen-Live (KM-135, 18.12.2026, lokal): winziger Live-Status für die zentrale Klassen-Beamer-Ansicht im Lehrerportal
   + Klassen-Ruhe-Modus (gilt für die ganze Klasse, egal auf welcher KlasseFit-Seite).
   Nur angemeldete Schüler (Portal-Sitzung tfgs_portal_v1), nie Lehrkraft/Testkonten/Vorschau. Gesendet wird nur der aktuelle Ordner
   (action klive_ping), ca. 1× pro Minute und nur bei sichtbarem Tab; mehrere Tabs eines Geräts senden zusammen höchstens 1× pro Minute.
   Nichts wird dauerhaft gespeichert (nur ein Zeitstempel kf_klive_t im localStorage gegen Doppel-Senden ueber Tabs). Antwort enthält den Ruhe-Zustand.
   Nie zwei Anfragen gleichzeitig; nach Fehlern Pause 1, 2, 4 Minuten (Backoff). Kennt der Server die Aktion noch nicht: 30 Minuten Pause. */
(function () {
  var W = window, D = document, SESS = "tfgs_portal_v1", SK = "kf_klive_t", TAKT = 60000;
  if (W.KF_KLIVE_TEST) TAKT = W.KF_KLIVE_TEST.takt || TAKT;
  if (W.__kfKlive) return; W.__kfKlive = 1;
  var API = "https://script.google.com/macros/s/AKfycbxqHjPyJR4CM8LIGLWnROgLTlNUCUy0-FTChC4f062rOlhnhSCx_S8UXwBwfBO7Iwnl/exec";
  if (W.KF_KLIVE_TEST && W.KF_KLIVE_TEST.api) API = W.KF_KLIVE_TEST.api;
  function jget(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function sess() { var s = jget(SESS); if (!s || !s.token || !s.benutzer) return null; var r = String(s.rolle || "schueler");
    if (r !== "schueler" || /^test[._]|^vertretung/i.test(String(s.benutzer))) return null; return s; }
  function vorschau() { return !!(W.KF_VORSCHAU || (W.TFGS_VORSCHAU && W.TFGS_VORSCHAU.an) || /[?&]vorschau/.test(location.search || "") || D.documentElement.hasAttribute("data-vorschau")); }
  function ordner() {
    var p = String(location.pathname || "").split("/").filter(Boolean);
    if (p.length && /\.[a-z0-9]+$/i.test(p[p.length - 1])) p.pop();
    var f = (p[0] || "portal").toLowerCase();
    return /^[a-z0-9][a-z0-9._-]{0,59}$/.test(f) ? f : "portal";
  }
  function letzterTakt() { try { return +localStorage.getItem(SK) || 0; } catch (e) { return 0; } }   // localStorage: von allen Tabs des Geraets geteilt (nur Zeitstempel)
  function merkeTakt(t) { try { localStorage.setItem(SK, String(t)); } catch (e) {} }
  var st = { laeuft: false, pauseBis: 0, fehler: 0, ruhe: false, el: null, timer: 0 };
  var CSS = ".kfkl-ruhe{position:fixed;inset:0;z-index:2147483001;display:none;align-items:center;justify-content:center;text-align:center;color:#fff;padding:1.5rem;cursor:not-allowed;" +
    "background:radial-gradient(900px 600px at 20% 0%,#8f6bff,#3b2a99 70%);font-family:'Nunito',system-ui,sans-serif;font-weight:700}" +
    ".kfkl-ruhe.an{display:flex}.kfkl-ruhe h2{font:600 clamp(2rem,7vw,4.6rem)/1.1 'Fredoka','Nunito',sans-serif;margin:.2em 0;color:#fff}" +
    ".kfkl-ruhe .hand{font-size:clamp(4.5rem,18vw,9rem);line-height:1}.kfkl-ruhe p{font-size:clamp(1rem,3.4vw,1.4rem);opacity:.92;margin:.4em 0 0}" +
    "html.kfkl-ruhe-an,html.kfkl-ruhe-an body{overflow:hidden!important}";
  function overlay(an) {
    an = !!an;
    if (!st.el) {
      if (!an) return;
      if (!D.body) return;
      var s = D.createElement("style"); s.textContent = CSS; (D.head || D.documentElement).appendChild(s);
      st.el = D.createElement("div"); st.el.className = "kfkl-ruhe"; st.el.id = "kfklRuhe"; st.el.setAttribute("role", "alertdialog"); st.el.setAttribute("aria-live", "assertive"); st.el.setAttribute("aria-label", "Ruhe-Modus");
      st.el.innerHTML = '<div><div class="hand">✋</div><h2>Stopp – Hände weg,<br>Blick nach vorn!</h2><p>Deine Lehrkraft gibt die Seite gleich wieder frei. Deine Eingaben bleiben erhalten.</p></div>';
      D.body.appendChild(st.el);
      ["keydown", "keyup", "keypress", "input", "beforeinput", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "touchstart", "touchend", "wheel", "contextmenu", "focusin"].forEach(function (ev) {
        D.addEventListener(ev, function (e) { if (st.ruhe) { e.stopPropagation(); e.preventDefault(); if (ev === "focusin" && e.target && e.target.blur) e.target.blur(); } }, { capture: true, passive: false });
      });
    }
    if (st.ruhe === an) return;
    st.ruhe = an; W.KF_KLASSENRUHE_AN = an;
    st.el.classList.toggle("an", an); D.documentElement.classList.toggle("kfkl-ruhe-an", an);
    if (an && D.activeElement && D.activeElement.blur) D.activeElement.blur();
  }
  function ping(force) {
    var s = sess(); if (!s || vorschau()) { if (st.ruhe) overlay(false); return; }
    if (st.laeuft || navigator.onLine === false) return;
    var jetzt = Date.now();
    if (jetzt < st.pauseBis) return;
    if (!force && jetzt - letzterTakt() < TAKT * 0.9) return;   // anderer Tab dieses Geräts hat gerade gesendet
    if (D.visibilityState === "hidden" && !st.ruhe) return;   // im Hintergrund nur weiterfragen, wenn gerade Ruhe-Modus an ist
    st.laeuft = true; merkeTakt(jetzt);
    var fertig = function (r) {
      st.laeuft = false;
      if (r && r.ok) { st.fehler = 0; overlay(!!r.ruhe); return; }
      if (r && r.relogin) { overlay(false); st.pauseBis = Date.now() + 10 * 60000; return; }
      if (r && /unbekannte Aktion/i.test(String(r.error || ""))) { st.pauseBis = Date.now() + 30 * 60000; return; }
      st.fehler = Math.min(st.fehler + 1, 3); st.pauseBis = Date.now() + TAKT * Math.pow(2, st.fehler - 1);
    };
    try {
      fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "klive_ping", token: s.token, seite: ordner() }) })
        .then(function (r) { return r.json(); }).then(fertig, function () { fertig(null); });
    } catch (e) { fertig(null); }
  }
  function start() {
    if (!sess() || vorschau()) return;
    setTimeout(function () { ping(true); }, 1500 + Math.floor(Math.random() * 2500));   // Start leicht verteilt
    st.timer = setInterval(function () { ping(false); }, Math.max(10000, Math.floor(TAKT / 4)));   // prüft nur; gesendet wird höchstens 1× pro Minute
    D.addEventListener("visibilitychange", function () { if (D.visibilityState === "visible") ping(false); });
  }
  W.KFKlassenLive = { _ping: ping, _ordner: ordner, _st: st };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
