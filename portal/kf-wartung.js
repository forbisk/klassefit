/* Hinweis Nacht-Updatefenster (Paulius 17.12.2026, t770u/t771u):
   - Dauerhafter, ruhiger Info-Eintrag in der Glocke: Lehrkraft = bestehende 🔔-Glocke (glocke.js, Panel .kfg-sheet);
     Schüler haben keine Glocke -> eigener kleiner 🔔-Knopf „Hinweise“ im Portal-Kopf, der ein Info-Panel öffnet. Kein Zähler/Badge.
   - Pop-up im Portal nach der Anmeldung (nie über dem Login, nie über einem offenen Dialog wie Glocke, Wappen-Panel, Erfolgskarte):
       tagsüber 06:00–21:59 (Europe/Berlin): einmal pro Gerät (localStorage kf_wartung_info_seen_v1)
       nachts   22:00–05:59 (Europe/Berlin): einmal pro Sitzung (sessionStorage kf_wartung_nacht_seen_v1), auch wenn der Tages-Hinweis schon bestätigt ist.
   - Nur im Portal eingebunden (portal/index.html), daher nie in laufenden Tests. Kein Polling, keine Backend-Aufrufe; Zeitprüfung nur per Timer. */
(function () {
  "use strict";
  if (window.KFWartung) return;
  var LS_TAG = "kf_wartung_info_seen_v1", SS_NACHT = "kf_wartung_nacht_seen_v1";
  var INFO = "Nacht-Updates (22:00–06:00 Uhr): Nachts werden regelmäßig Updates eingespielt. In dieser Zeit kann KlasseFit kurz nicht erreichbar sein.";
  var NACHT = "Nacht-Updatefenster aktiv (22:00–06:00 Uhr): Gerade können Updates eingespielt werden — KlasseFit ist eventuell kurz nicht erreichbar.";
  var TAG_TITEL = "Hinweis: Nacht-Updates", TAG_TEXT = "Nachts von 22:00 bis 06:00 Uhr werden regelmäßig Updates eingespielt. In dieser Zeit kann KlasseFit kurz nicht erreichbar sein.";
  var NACHT_TITEL = "Nacht-Updatefenster aktiv (22:00–06:00 Uhr)", NACHT_TEXT = "Gerade können Updates eingespielt werden — KlasseFit ist eventuell kurz nicht erreichbar.";

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  /* Aktuelle Stunde in Europe/Berlin. Test-Hilfe nur lokal: window.KF_WARTUNG_ZEIT = Date oder ISO-String. */
  function berlinStunde(d) {
    d = d || window.KF_WARTUNG_ZEIT || new Date(); if (!(d instanceof Date)) d = new Date(d);
    try {
      var p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).formatToParts(d);
      for (var i = 0; i < p.length; i++) if (p[i].type === "hour") return parseInt(p[i].value, 10) % 24;
    } catch (e) {}
    return d.getHours();
  }
  function istNacht(h) { h = typeof h === "number" ? h : berlinStunde(); return h >= 22 || h < 6; }

  function portalSichtbar() {
    var app = document.getElementById("app"); if (!app) return false;
    return !!(app.querySelector(".top") && app.querySelector(".angemeldet")) && !app.querySelector("form.login");
  }
  function fremderDialogOffen() {
    var d = document.querySelectorAll('[role="dialog"], [aria-modal="true"], .kfgm-overlay, .kfgm-feier-o, .sheet-bg, .wu-bg');
    for (var i = 0; i < d.length; i++) if (!d[i].closest(".kfw-eigen")) return true;
    return false;
  }

  /* ---------- Pop-up ---------- */
  var pop = null, zurueckVorher = null, timer = null;
  function modus() { /* welcher Hinweis ist jetzt fällig? */
    if (istNacht()) return ssGet(SS_NACHT) ? "" : "nacht";
    return lsGet(LS_TAG) ? "" : "tag";
  }
  function schliessen(merken) {
    if (!pop) return;
    var m = pop.getAttribute("data-kfw-modus");
    if (merken) { if (m === "nacht") ssSet(SS_NACHT, "1"); else lsSet(LS_TAG, "1"); }
    try { pop.remove(); } catch (e) {} pop = null;
    document.removeEventListener("keydown", taste, true);
    if (zurueckVorher && typeof zurueckVorher.focus === "function") { try { zurueckVorher.focus(); } catch (e2) {} }
    zurueckVorher = null;
    planen();
  }
  function taste(e) {
    if (!pop) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); schliessen(true); }
    /* kein Fokusfang: Hinweis ist nicht modal */
  }
  function zeigen(m) {
    if (pop) return;
    var nacht = m === "nacht";
    var w = document.createElement("div"); w.id = "kfWartungPop"; w.className = "kfw-pop kfw-eigen" + (nacht ? " kfw-nacht" : "");
    w.setAttribute("data-kfw-modus", m);
    w.innerHTML = '<div class="kfw-card" role="dialog" aria-labelledby="kfWartungTitel" aria-describedby="kfWartungText">'
      + '<button type="button" class="kfw-x" aria-label="Schließen">×</button>'
      + '<div class="kfw-ico" aria-hidden="true">' + (nacht ? "🌙" : "🛠️") + '</div>'
      + '<h2 id="kfWartungTitel"></h2><p id="kfWartungText"></p>'
      + '<button type="button" class="kfw-ok">Verstanden</button></div>';
    w.querySelector("#kfWartungTitel").textContent = nacht ? NACHT_TITEL : TAG_TITEL;
    w.querySelector("#kfWartungText").textContent = nacht ? NACHT_TEXT : TAG_TEXT;
    zurueckVorher = document.activeElement;
    document.body.appendChild(w); pop = w;
    w.querySelector(".kfw-x").addEventListener("click", function () { schliessen(true); });
    w.querySelector(".kfw-ok").addEventListener("click", function () { schliessen(true); });
    w.addEventListener("click", function (e) { if (e.target === w) schliessen(true); });
    document.addEventListener("keydown", taste, true);
    try { w.querySelector(".kfw-ok").focus(); } catch (e) {}
  }
  function pruefen() {
    timer = null;
    if (pop) { /* Dialog eines anderen Moduls öffnet sich darüber? Eigenes Pop-up ohne Merken zurücknehmen, später erneut zeigen. */
      if (fremderDialogOffen() || !portalSichtbar()) { schliessen(false); }
      return; }
    if (!portalSichtbar() || fremderDialogOffen()) return;
    var m = modus(); if (m) zeigen(m);
  }
  function planen(ms) { if (timer) return; timer = setTimeout(pruefen, typeof ms === "number" ? ms : 60); }

  /* ---------- Glocke: dauerhafter Info-Eintrag ---------- */
  function infoEintrag() {
    var d = document.createElement("div"); d.className = "kfw-info kfw-eigen"; d.setAttribute("role", "note");
    d.innerHTML = '<span class="kfw-info-ico" aria-hidden="true">🌙</span><p></p>';
    d.querySelector("p").textContent = INFO; return d;
  }
  function glockeLehrer() {
    var sh = document.querySelector(".kfg-sheet"); if (!sh || sh.querySelector(".kfw-info")) return;
    var body = sh.querySelector(".kfg-body"); sh.insertBefore(infoEintrag(), body ? body.nextSibling : null);
  }
  var panel = null;
  function schuelerPanelZu() { if (!panel) return; try { panel.remove(); } catch (e) {} panel = null; var b = document.querySelector(".kfw-glocke"); if (b) { b.setAttribute("aria-expanded", "false"); try { b.focus(); } catch (e) {} } }
  function schuelerPanelAuf() {
    if (panel) return schuelerPanelZu();
    var bg = document.createElement("div"); bg.className = "sheet-bg kfw-bg kfw-eigen";
    var sh = document.createElement("div"); sh.className = "sheet glass kfw-sheet"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true"); sh.setAttribute("aria-label", "Hinweise");
    var top = document.createElement("div"); top.className = "kfw-top"; var h = document.createElement("h3"); h.textContent = "🔔 Hinweise";
    var x = document.createElement("button"); x.type = "button"; x.className = "btn ghost small"; x.textContent = "Schließen"; x.onclick = schuelerPanelZu;
    top.appendChild(h); top.appendChild(x); sh.appendChild(top); sh.appendChild(infoEintrag()); bg.appendChild(sh);
    bg.addEventListener("click", function (e) { if (e.target === bg) schuelerPanelZu(); });
    document.body.appendChild(bg); panel = bg; try { x.focus(); } catch (e) {}
    var b = document.querySelector(".kfw-glocke"); if (b) b.setAttribute("aria-expanded", "true");
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel && !pop) schuelerPanelZu(); });
  function glockeSchueler() {
    var app = document.getElementById("app"); if (!app) return;
    var acts = app.querySelector(".top .acts"); if (!acts) return;
    if (acts.querySelector(".kfg-btn")) return;           /* Lehrkraft: bestehende Glocke */
    if (acts.querySelector(".kfw-glocke")) return;
    if (!portalSichtbar()) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "btn ghost kfw-glocke"; b.setAttribute("aria-label", "Hinweise");
    b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false");
    b.innerHTML = '<span aria-hidden="true">🔔</span>'; b.onclick = schuelerPanelAuf;
    acts.insertBefore(b, acts.firstChild);
  }

  function lauf() { glockeSchueler(); glockeLehrer(); if (!portalSichtbar() && panel) schuelerPanelZu(); planen(); }
  function start() {
    var app = document.getElementById("app") || document.body;
    new MutationObserver(lauf).observe(app, { childList: true, subtree: true });
    new MutationObserver(lauf).observe(document.body, { childList: true });
    /* Zeitgrenze 22:00 / 06:00 bei offen liegender Seite: nur Uhrzeit prüfen (kein Netz), alle 60 s */
    setInterval(function () { planen(); }, 60000);
    lauf();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.KFWartung = { istNacht: istNacht, berlinStunde: berlinStunde, pruefen: pruefen, INFO: INFO, NACHT: NACHT };
})();
