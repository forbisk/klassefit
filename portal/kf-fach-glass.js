/* kf-fach-glass.js – 24.12.2026 (Paulius: v2-Vorschau „Passt so — ins Portal übernehmen“)
   Thematische Fach-Hintergründe + Glass-Menü im Portal. Reine Darstellung, läuft nur auf der Portal-Startseite (html[data-kf="portal"]).
   - Setzt html[data-kf-fach] passend zum aktuell gewählten Fach (Lehrkraft: Auswahlliste „Fach“ bzw. Dashboard-Filter „Fach“;
     Schüler/Schülersicht: geöffnetes Thema bzw. Übersicht, wenn nur ein Fach vorhanden ist). Ohne eindeutiges Fach: kein Attribut = bisheriger Hintergrund.
   - Legt die Kopfzeile (.top) und die Lehrer-Navigation in eine klebende Glass-Leiste (.kffg-bar). Knoten werden nur verschoben,
     bestehende IDs, Listener und Abläufe bleiben unverändert. Kein Polling, keine Backend-Aufrufe. */
(function () {
  "use strict";
  var html = document.documentElement;
  if (html.getAttribute("data-kf") !== "portal" || !document.body) return;
  var FAECHER = { mathe: 1, informatik: 1, physik: 1, chemie: 1 };
  var NAME = { "mathematik": "mathe", "mathe": "mathe", "informatik": "informatik", "physik": "physik", "chemie": "chemie" };

  /* Hintergrund-Ebenen */
  var layers = document.createElement("div");
  layers.className = "kffg-layers"; layers.setAttribute("aria-hidden", "true");
  ["mathe", "informatik", "physik", "chemie"].forEach(function (f) {
    var b = document.createElement("div"); b.className = "kffg-layer kffg-bg kffg-bg-" + f; layers.appendChild(b);
  });
  var glow = document.createElement("div"); glow.className = "kffg-layer kffg-glow"; layers.appendChild(glow);
  ["mathe", "informatik", "physik", "chemie"].forEach(function (f) {
    var m = document.createElement("div"); m.className = "kffg-layer kffg-m kffg-m-" + f; layers.appendChild(m);
    var mb = document.createElement("div"); mb.className = "kffg-layer kffg-m kffg-mb kffg-m-" + f; layers.appendChild(mb);
  });
  document.body.insertBefore(layers, document.body.firstChild);

  function fachAusText(t) {
    t = String(t || "").toLowerCase();
    for (var k in NAME) if (t.indexOf(k) >= 0) return NAME[k];
    return "";
  }
  function sichtbar(el) { return !!(el && el.getClientRects && el.getClientRects().length); }


  /* Physik/Chemie sind im Portal derzeit unter „Weiteres“/„Sonstiges“ einsortiert: Fach über den Seiten-Cache
     (nur lesen, tfgs_portal_cache) anhand der Karten-Links bestimmen, aber nur wenn ALLE Themenseiten dort zum selben Fach gehören. */
  function cacheFach() {
    var m = {};
    try {
      var c = JSON.parse(localStorage.getItem("tfgs_portal_cache") || "null");
      ((c && c.seiten) || []).forEach(function (s) { var f = String(s.fach || "").toLowerCase(); if (s.ordner) m[s.ordner] = f; if (s.key) m[s.key] = f; });
    } catch (e) {}
    return m;
  }
  function fachAusKarten(app) {
    var m = cacheFach(), set = {}, n = 0;
    Array.prototype.forEach.call(app.querySelectorAll("a.card[href]"), function (a) {
      if (a.classList.contains("hauptcard")) return;
      var h = (a.getAttribute("href") || "").split("?")[0].split("#")[0].replace(/\/$/, "");
      h = h.split("/").pop();
      if (!h || !(h in m)) return;
      n++; set[m[h]] = 1;
    });
    var ks = Object.keys(set);
    return (n && ks.length === 1 && FAECHER[ks[0]]) ? ks[0] : "";
  }
  /* Lehrkraft-Themenkarten haben keinen Seiten-Link (href="#"): dann alle „Weiteres“-Seiten des Caches betrachten */
  function fachAusCacheWeiteres() {
    var set = {}, n = 0;
    try {
      var c = JSON.parse(localStorage.getItem("tfgs_portal_cache") || "null");
      ((c && c.seiten) || []).forEach(function (s) {
        var f = String(s.fach || "").toLowerCase();
        if (f === "mathe" || f === "informatik") return;
        n++; set[f] = 1;
      });
    } catch (e) {}
    var ks = Object.keys(set);
    return (n && ks.length === 1 && FAECHER[ks[0]]) ? ks[0] : "";
  }
  function weiteresAnsicht(app) {
    var sel = app.querySelector("select.wsel-fach");
    if (sel) return String(sel.value || "").toLowerCase() === "weiteres";
    var hs = app.querySelectorAll("h2"), sonst = false, andere = false;
    Array.prototype.forEach.call(hs, function (h) {
      var t = (h.textContent || "").trim();
      if (/^Themen\s*·/.test(t)) { if (/Sonstiges|Weiteres/.test(t)) sonst = true; else andere = true; }
    });
    return sonst && !andere;
  }

  function ermittleFach(app) {
    if (!app || !app.querySelector(".top")) return "";            // Login / Laden / Briefing: neutral
    if (app.classList.contains("deckmode")) return "";
    /* Dashboard: Fach-Filter (Segment "Alle" = neutral) */
    var df = app.querySelector(".dfach");
    if (df) {
      var on = df.querySelector('[aria-pressed="true"], .on');
      var v = on ? (on.getAttribute("data-fach") || "") : "";
      return FAECHER[v] ? v : "";
    }
    if (weiteresAnsicht(app)) return fachAusKarten(app) || (app.querySelector("select.wsel-fach") && !app.querySelector("a.card[href]:not([href='#']):not(.hauptcard)") ? fachAusCacheWeiteres() : "");
    /* Lehrkraft: Auswahlliste „Fach“ */
    var sel = app.querySelector("select.wsel-fach");
    if (sel) { var sv = String(sel.value || "").toLowerCase(); return FAECHER[sv] ? sv : ""; }
    /* Schüler / Schülersicht: geöffnetes Thema -> Fach der Seiten-Symbole */
    if (app.querySelector(".thema-kopf")) {
      var icos = app.querySelectorAll(".ico"), cnt = {}, best = "", n = 0;
      Array.prototype.forEach.call(icos, function (ic) {
        Array.prototype.forEach.call(ic.classList, function (c) { if (FAECHER[c]) { cnt[c] = (cnt[c] || 0) + 1; if (cnt[c] > n) { n = cnt[c]; best = c; } } });
      });
      return best;
    }
    /* Übersicht: „Themen · <Fach>“-Überschriften; nur wenn genau ein Fach vorkommt */
    var hs = app.querySelectorAll("h2"), set = {};
    Array.prototype.forEach.call(hs, function (h) {
      var t = (h.textContent || "").trim();
      if (/^Themen\s*·/.test(t)) { var f = fachAusText(t.replace(/^Themen\s*·/, "")); if (f) set[f] = 1; }
    });
    var ks = Object.keys(set);
    /* „Sonstiges“ kann Physik/Chemie enthalten -> mitzählen, sonst wäre z. B. Mathe + Physik fälschlich „nur Mathe“ */
    var sonst = false;
    Array.prototype.forEach.call(hs, function (h) { var t = (h.textContent || "").trim(); if (/^Themen\s*·/.test(t) && /Sonstiges|Weiteres/.test(t)) sonst = true; });
    if (sonst) { var fs = fachAusKarten(app); if (fs) set[fs] = 1; else set["sonstiges"] = 1; }
    ks = Object.keys(set);
    return (ks.length === 1 && FAECHER[ks[0]]) ? ks[0] : "";
  }

  function setFach(f) {
    var cur = html.getAttribute("data-kf-fach") || "";
    if (f === cur) return;
    if (f) html.setAttribute("data-kf-fach", f); else html.removeAttribute("data-kf-fach");
  }

  /* Glass-Leiste: .top (+ Lehrer-Navigation) in einen klebenden Container legen */
  function glassBar(app) {
    if (!app) return;
    var top = null, kids = app.children;
    for (var i = 0; i < kids.length; i++) if (kids[i].classList && kids[i].classList.contains("top")) { top = kids[i]; break; }
    if (!top) return;
    var bar = document.createElement("div");
    bar.className = "kffg-bar";
    app.insertBefore(bar, top);
    bar.appendChild(top);
    /* Lehrer-Navigation bleibt im Seitenfluss (sonst auf dem Handy fast halber Bildschirm klebend) */
  }

  var app = document.getElementById("app"), geplant = false;
  function lauf() {
    geplant = false;
    try { glassBar(app); setFach(ermittleFach(app)); } catch (e) { /* Darstellung darf das Portal nie stören */ }
  }
  function plane() { if (geplant) return; geplant = true; (window.requestAnimationFrame || window.setTimeout)(lauf, 0); }
  if (app && window.MutationObserver) {
    new MutationObserver(plane).observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed", "class", "selected"] });
    app.addEventListener("change", plane, true);
  }
  lauf();
})();
