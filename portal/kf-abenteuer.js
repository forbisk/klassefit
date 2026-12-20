/* KlasseFit Gamification Stufe 3: Abenteuer-Modus (lokaler Prototyp, 20.12.2026).
   - Erste zwei voll spielbare Inseln: Winterlichter (Saison) & Aether-Observatorium (Standard), je 7 Stationen.
   - Zwei Vorschau-Inseln ("Bald verfuegbar"): Sektor Nadir & Kernel-Kiez.
   - Null zusaetzliche Server-Last: kein Polling, keine eigenen API-Anfragen. Liest nur vorhandene Einsatz-XP &
     Begleiter/Akademiker-Einstellung aus Gamification Stufe 1 (KFGami / localStorage).
   - Bestehende URLs, IDs, localStorage-Keys und Backend-Daten von Stufe 1 bleiben unveraendert.
   - Keine Ranglisten, kein Chat, keine Strafen, keine Namen anderer Schueler. */
(function () {
"use strict";
if (window.KFAbenteuer) return;

var BASIS = (function () {
  var s = document.currentScript && document.currentScript.src;
  return s ? s.replace(/[^/]*$/, "") : "";
})();

function j(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
function js(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function fnv(s) {
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
function zahl(n) { return String(Math.round(n)).replace(/B(?=(d{3})+(?!d))/g, "."); }

function sessInfo() {
  var s = j("tfgs_portal_v1");
  var uid = s && s.benutzer ? fnv(String(s.benutzer).toLowerCase()) : "gast";
  var lehrer = !!(s && s.rolle === "lehrer");
  return { s: s, uid: uid, lehrer: lehrer };
}

function ownKey() { return "kfab_v1:" + sessInfo().uid; }
function loadPref() {
  var p = j(ownKey());
  if (!p || typeof p !== "object") p = { insel: "winter", leisteAus: false };
  if (!p.insel) p.insel = "winter";
  return p;
}
function savePref(p, readonly) {
  if (readonly || sessInfo().lehrer) return;
  js(ownKey(), p);
}

var AVATAR_NAMEN = {
  fuchs: "Fuchs",
  roboter: "Roboter",
  astronaut: "Astro-Katze",
  eule: "Eule",
  kein: "Ohne Begleiter"
};

/* ---------- Inseln & 7 Stationen (abgestimmt nach abenteuer-stories-auswahl.md) ---------- */
var INSELN = [
  {
    id: "winter",
    name: "Winterlichter",
    badge: "Saison-Insel",
    icon: "❄️",
    untertitel: "Nordlicht-Werkstatt · 7 Stationen",
    bild: "gami/abenteuer/winterlichter.webp",
    zielXp: 420,
    pfadFarbe: "#2dd4bf",
    pfadGlow: "rgba(45, 212, 191, 0.55)",
    stationen: [
      {
        nr: 1, name: "Haltestelle", x: 50.5, y: 65.5, ab: 30, waechter: "Flocke",
        story: "Der Winter-Express hält am verschneiten Steg. Sammle deine ersten Einsatz-XP, um die Weg-Laternen der Insel einzuschalten.",
        belohnung: "🏮 Start-Laterne"
      },
      {
        nr: 2, name: "Werkhof", x: 33.5, y: 55.5, ab: 90, waechter: "Kardan",
        story: "Im Werkhof liegen Bretter, Seile und Werkzeug bereit. Jede gelöste Aufgabe bringt Zahnräder und Kufen wieder in Schwung.",
        belohnung: "🛠️ Werkhof-Abzeichen"
      },
      {
        nr: 3, name: "Verpackungs-Band", x: 33.5, y: 37.0, ab: 150, waechter: "Flocke",
        story: "Aus dem warmen Haus steigt Rauch auf – hier werden Päckchen gezählt, sortiert und für den Transport vorbereitet.",
        belohnung: "📦 Sortier-Siegel"
      },
      {
        nr: 4, name: "Schlitten-Hangar", x: 47.5, y: 29.0, ab: 210, waechter: "Kardan",
        story: "Die beiden Schlitten warten im Hangar. Mit deinem Training prüfst du Gewicht, Spur und Gleichgewicht für die Weiterfahrt.",
        belohnung: "🛷 Hangar-Plakette"
      },
      {
        nr: 5, name: "Eisbrücken-Pass", x: 54.5, y: 48.0, ab: 280, waechter: "Flocke",
        story: "Über dem gefrorenen Wasserfall spannt sich die Kristallbrücke. Schritt für Schritt trägt dich dein Lernfortschritt sicher hinüber.",
        belohnung: "❄️ Eisbrücken-Splitter"
      },
      {
        nr: 6, name: "Kompass-Warte", x: 71.5, y: 46.5, ab: 350, waechter: "Aurora",
        story: "Auf der goldenen Kompass-Terrasse stellst du den Kurs genau nach Norden ein – Winkel und Richtung passen perfekt.",
        belohnung: "🧭 Nord-Kompass"
      },
      {
        nr: 7, name: "Nordlicht-Turm", x: 64.0, y: 24.0, ab: 420, waechter: "Aurora", finale: true,
        story: "Finale! Der Kristallturm leuchtet in voller Pracht und schickt die schimmernden Nordlichter über den gesamten Archipel.",
        belohnung: "✨ Nordlicht-Kristall (Insel-Finale)"
      }
    ]
  },
  {
    id: "aether",
    name: "Aether-Observatorium",
    badge: "Standard-Insel",
    icon: "🔭",
    untertitel: "Schwebende Sternwarte · 7 Stationen",
    bild: "gami/abenteuer/aether-observatorium.webp",
    zielXp: 1050,
    pfadFarbe: "#a5b4fc",
    pfadGlow: "rgba(165, 180, 252, 0.58)",
    stationen: [
      {
        nr: 1, name: "Wolken-Anleger", x: 28.5, y: 73.0, ab: 60, waechter: "Komet",
        story: "Das Luftschiff legt am Wolken-Steg an. Die schwebende Sternwarte ist aus dem Takt geraten – hier startet deine Expedition.",
        belohnung: "⚓ Wolken-Anker"
      },
      {
        nr: 2, name: "Sonnenuhren-Terrasse", x: 27.5, y: 48.0, ab: 180, waechter: "Sextant",
        story: "Auf der runden Terrasse misst du Schatten und Winkel neu ein, damit die große Sonnenuhr wieder exakt die Zeit anzeigt.",
        belohnung: "☀️ Sonnen-Winkel"
      },
      {
        nr: 3, name: "Linsenschleiferei", x: 51.5, y: 67.5, ab: 320, waechter: "Komet",
        story: "Im Glashaus funkeln geschliffene Prismen und Linsen. Mit sauberen Rechenschritten polierst du die Optik wieder glasklar.",
        belohnung: "🔍 Prismen-Linse"
      },
      {
        nr: 4, name: "Getriebe-Turm", x: 42.5, y: 34.5, ab: 480, waechter: "Sextant",
        story: "Die goldenen Zahnräder greifen wieder ineinander. Deine Einsatz-XP bringen das Uhrwerk der Sternwarte in den richtigen Rhythmus.",
        belohnung: "⚙️ Aether-Zahnrad"
      },
      {
        nr: 5, name: "Archiv der Himmelskarten", x: 69.5, y: 54.0, ab: 660, waechter: "Nova",
        story: "Unter der Sternenkuppel ordnest du Koordinaten und Sternbilder neu – jede gelöste Aufgabe vervollständigt die Himmelskarte.",
        belohnung: "📜 Sternen-Atlas"
      },
      {
        nr: 6, name: "Spektrometer-Brücke", x: 57.5, y: 38.0, ab: 850, waechter: "Nova",
        story: "Kristallpfeiler zerlegen das Sternenlicht in alle Farben. Du verbindest das Archiv mit dem oberen Gipfel der Insel.",
        belohnung: "🌈 Spektrum-Kristall"
      },
      {
        nr: 7, name: "Hauptteleskop", x: 67.5, y: 23.0, ab: 1050, waechter: "Nova", finale: true,
        story: "Finale! Das große Hauptteleskop ist perfekt kalibriert – die Sternbilder stehen wieder klar am Nachthimmel.",
        belohnung: "🔭 Sternwarten-Medaille (Insel-Finale)"
      }
    ]
  },
  {
    id: "nadir",
    name: "Sektor Nadir",
    badge: "Bald verfügbar",
    icon: "🌊",
    bald: true,
    untertitel: "Tiefsee-Forschungsstation · 7 Stationen",
    bild: "gami/abenteuer/sektor-nadir.webp",
    text: "Nach einem Magnetsturm stabilisierst du Tauchdock, Korallen-Sensorfeld, Druckkammern und Hauptkuppel. Diese Insel startet als nächstes Archipel-Kapitel."
  },
  {
    id: "kernel",
    name: "Kernel-Kiez",
    badge: "Bald verfügbar",
    icon: "💻",
    bald: true,
    untertitel: "Daten-Metropole · 7 Stationen",
    bild: "gami/abenteuer/kernel-kiez.webp",
    text: "Vom Boot-Bahnhof über Cache-Park, Firewall-Schleuse und Logik-Fabrik bis zum Zentral-Kern: Die Informatik-Insel folgt bald im Archipel."
  }
];

function getInsel(id) {
  for (var i = 0; i < INSELN.length; i++) if (INSELN[i].id === id) return INSELN[i];
  return INSELN[0];
}

/* ---------- Stand aus Stufe 1 lesen (nur lesend!) ---------- */
function leseGamiStand(simPct, simAvatar, insel) {
  var info = sessInfo();
  var gSt = j("kfgm_v1:" + info.uid) || {};
  var gStand = (window.KFGami && window.KFGami.stand) ? window.KFGami.stand() : { xp: 0, heute: 0, ziel: 40, stufe: { id: "bronze", name: "Bronze" } };
  var aka = false;
  if (window.KFGami && window.KFGami._t && window.KFGami._t.themeAktiv) {
    try { aka = window.KFGami._t.themeAktiv() === "akademiker"; } catch (e) {}
  } else if (gSt.theme === "akademiker") {
    aka = true;
  }
  var avatar = simAvatar || gSt.avatar || "fuchs";
  var xp = gStand.xp || 0;
  if (typeof simPct === "number" && insel && insel.zielXp) {
    xp = Math.round((simPct / 100) * insel.zielXp);
  }
  return { xp: xp, aka: aka, avatar: avatar, stufe: gStand.stufe || { id: "bronze", name: "Bronze" } };
}

function berechneFortschritt(insel, xp) {
  if (!insel || insel.bald) return { done: 0, currentIdx: 0, pct: 0, komplett: false, states: [] };
  var done = 0;
  var states = [];
  for (var i = 0; i < insel.stationen.length; i++) {
    if (xp >= insel.stationen[i].ab) {
      done++;
      states.push("done");
    } else {
      states.push("locked");
    }
  }
  var komplett = done === insel.stationen.length;
  var currentIdx = komplett ? insel.stationen.length - 1 : done;
  if (!komplett) states[currentIdx] = "current";
  var pct = Math.max(0, Math.min(100, Math.round((xp / insel.zielXp) * 100)));
  return { done: done, currentIdx: currentIdx, pct: pct, komplett: komplett, states: states };
}

function avatarUrl(id) {
  if (id === "kein") return "";
  if (window.KFGami && window.KFGami.bild) return window.KFGami.bild(id);
  return BASIS + "gami/" + id + ".webp";
}

function ensureCss() {
  if (document.getElementById("kfabCss")) return;
  var l = document.createElement("link");
  l.id = "kfabCss";
  l.rel = "stylesheet";
  l.href = BASIS + "kf-abenteuer.css?v=20261220s3b";
  document.head.appendChild(l);
}

/* ---------- SVG-Pfad & Atmosphaere ---------- */
function buildPathSvg(insel, prog) {
  var st = insel.stationen;
  var segs = [];
  for (var i = 0; i < st.length - 1; i++) {
    var a = st[i], b = st[i + 1];
    var x1 = a.x * 16, y1 = a.y * 9, x2 = b.x * 16, y2 = b.y * 9;
    var mx = (x1 + x2) / 2;
    var my = (y1 + y2) / 2 + (i % 2 === 0 ? -24 : 24);
    var d = "M " + x1.toFixed(1) + " " + y1.toFixed(1) + " Q " + mx.toFixed(1) + " " + my.toFixed(1) + " " + x2.toFixed(1) + " " + y2.toFixed(1);
    var fertig = i < prog.done;
    if (fertig) {
      segs.push('<path d="' + d + '" fill="none" stroke="' + insel.pfadGlow + '" stroke-width="14" stroke-linecap="round"/>');
      segs.push('<path d="' + d + '" fill="none" stroke="' + insel.pfadFarbe + '" stroke-width="6" stroke-linecap="round"/>');
    } else {
      segs.push('<path d="' + d + '" fill="none" stroke="rgba(15,23,42,0.72)" stroke-width="9" stroke-linecap="round" stroke-dasharray="12 12"/>');
      segs.push('<path d="' + d + '" fill="none" stroke="rgba(248,250,252,0.85)" stroke-width="4" stroke-linecap="round" stroke-dasharray="12 12"/>');
    }
  }
  return '<svg class="kfab-svg" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">' + segs.join("") + '</svg>';
}

function buildFxHtml(insel) {
  if (insel.id === "winter") {
    return '<div class="kfab-fx" aria-hidden="true">'
      + '<div class="kfab-aurora"></div>'
      + '<div class="kfab-aurora-2"></div>'
      + '<span class="kfab-spark" style="left:22%;top:26%;animation-delay:0s"></span>'
      + '<span class="kfab-spark" style="left:41%;top:18%;animation-delay:1.8s"></span>'
      + '<span class="kfab-spark" style="left:62%;top:16%;animation-delay:3.2s"></span>'
      + '<span class="kfab-spark" style="left:75%;top:32%;animation-delay:2.1s"></span>'
      + '<span class="kfab-spark" style="left:53%;top:38%;animation-delay:4.4s"></span>'
      + '</div>';
  }
  if (insel.id === "aether") {
    return '<div class="kfab-fx" aria-hidden="true">'
      + '<svg class="kfab-aether-ring" viewBox="0 0 200 200">'
      + '<circle cx="100" cy="100" r="88" fill="none" stroke="#fde047" stroke-width="1.6" stroke-dasharray="8 6"/>'
      + '<circle cx="100" cy="100" r="70" fill="none" stroke="#a5b4fc" stroke-width="1.2" stroke-dasharray="3 9"/>'
      + '<circle cx="100" cy="12" r="4" fill="#fde047"/><circle cx="188" cy="100" r="3" fill="#a5b4fc"/>'
      + '</svg>'
      + '<svg class="kfab-aether-ring-2" viewBox="0 0 200 200">'
      + '<circle cx="100" cy="100" r="84" fill="none" stroke="#e0e7ff" stroke-width="1.2" stroke-dasharray="14 10"/>'
      + '<circle cx="16" cy="100" r="3.5" fill="#fef08a"/>'
      + '</svg>'
      + '<span class="kfab-star" style="left:30%;top:19%;animation-delay:0s"></span>'
      + '<span class="kfab-star" style="left:49%;top:14%;animation-delay:1.4s"></span>'
      + '<span class="kfab-star" style="left:74%;top:15%;animation-delay:2.7s"></span>'
      + '<span class="kfab-star" style="left:82%;top:40%;animation-delay:0.9s"></span>'
      + '</div>';
  }
  return "";
}

/* ---------- Modal ---------- */
var activeOverlay = null;

function closeModal() {
  if (activeOverlay) {
    activeOverlay.remove();
    activeOverlay = null;
  }
}

function open(opts) {
  ensureCss();
  closeModal();
  opts = opts || {};
  var pref = loadPref();
  var vorschau = !!opts.vorschau || sessInfo().lehrer;
  var state = {
    inselId: opts.insel || pref.insel || "winter",
    selectedIdx: null,
    vorschau: vorschau,
    simPct: typeof opts.simPct === "number" ? opts.simPct : (vorschau ? 50 : null),
    simAvatar: opts.simAvatar || null,
    akaOverride: null
  };

  var ov = document.createElement("div");
  ov.className = "kfab-overlay";
  ov.id = "kfabModal";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", "KlasseFit Abenteuer-Modus");
  activeOverlay = ov;

  function renderModal() {
    var insel = getInsel(state.inselId);
    var g = leseGamiStand(state.simPct, state.simAvatar, insel);
    var aka = state.akaOverride !== null ? state.akaOverride : g.aka;
    var prog = berechneFortschritt(insel, g.xp);
    if (!insel.bald) {
      if (state.selectedIdx === null || state.selectedIdx >= insel.stationen.length) {
        state.selectedIdx = prog.currentIdx;
      }
    }

    var tabsHtml = INSELN.map(function (it) {
      var sel = it.id === insel.id;
      return '<button type="button" class="kfab-tab' + (it.bald ? " kfab-tab-bald" : "") + '" role="tab" aria-selected="' + (sel ? "true" : "false") + '" data-kfab-tab="' + it.id + '">'
        + '<span aria-hidden="true">' + it.icon + '</span> ' + esc(it.name)
        + ' <span class="kfab-tab-badge">' + esc(it.badge) + '</span></button>';
    }).join("");

    var vorschauBar = state.vorschau ? (
      '<div class="kfab-vorschau-bar">'
      + '<div><b>👁️ Lehrer-Vorschau</b> – Fortschritt & Begleiter ohne Schülerlogin testen (nichts wird gespeichert)</div>'
      + '<div class="kfab-vorschau-grp">'
      + [0, 50, 100].map(function (p) {
          return '<button type="button" class="kfab-vbtn" data-kfab-sim="' + p + '" aria-pressed="' + (state.simPct === p ? "true" : "false") + '">' + p + ' %</button>';
        }).join("")
      + '<button type="button" class="kfab-vbtn" data-kfab-aka-toggle="1" aria-pressed="' + (aka ? "true" : "false") + '">' + (aka ? "Akademiker: AN" : "Akademiker: AUS") + '</button>'
      + '</div></div>'
    ) : "";

    var bodyHtml = "";
    if (insel.bald) {
      bodyHtml = '<div class="kfab-bald-box">'
        + '<img src="' + BASIS + insel.bild + '" alt="' + esc(insel.name) + ' Vorschau" width="1280" height="720" decoding="async">'
        + '<div class="kfab-bald-scrim">'
        + '<span class="kfab-pill">' + insel.icon + ' ' + esc(insel.badge) + '</span>'
        + '<h3>' + esc(insel.name) + '</h3>'
        + '<p>' + esc(insel.text) + '</p>'
        + '</div></div>';
    } else {
      var avSrc = avatarUrl(g.avatar);
      var nodesHtml = insel.stationen.map(function (st, idx) {
        var stState = prog.states[idx];
        var isSel = idx === state.selectedIdx;
        var label = "Station " + st.nr + ": " + st.name + " (" + (stState === "done" ? "abgeschlossen" : stState === "current" ? "aktuelles Ziel" : "noch vor dir") + ")";
        var inner = stState === "done" ? "✓" : String(st.nr);
        var extra = "";
        if (stState === "current" && !aka) {
          extra += '<span class="kfab-pulse-ring" aria-hidden="true"></span>';
        }
        var showCompanion = (idx === prog.currentIdx);
        if (showCompanion && avSrc) {
          extra += '<span class="kfab-begleiter" aria-hidden="true"><img src="' + esc(avSrc) + '" alt="" width="64" height="64" decoding="async"></span>';
        }
        return '<button type="button" class="kfab-node" style="left:' + st.x + '%;top:' + st.y + '%"'
          + ' data-state="' + stState + '" data-selected="' + (isSel ? "true" : "false") + '"'
          + ' data-kfab-st="' + idx + '" aria-label="' + esc(label) + '">'
          + extra + '<span aria-hidden="true">' + inner + '</span></button>';
      }).join("");

      var cur = insel.stationen[state.selectedIdx];
      var curState = prog.states[state.selectedIdx];
      var restXp = Math.max(0, cur.ab - g.xp);
      var restAufg = Math.max(1, Math.ceil(restXp / 5));
      var statusTxt = curState === "done" ? "✓ Abgeschlossen" : (curState === "current" ? "⭐ Aktuelles Ziel" : "🔒 Noch vor dir");
      var zielInfo = curState === "done"
        ? "Erreicht ab " + zahl(cur.ab) + " XP"
        : "Ab " + zahl(cur.ab) + " XP · noch " + zahl(restXp) + " XP (ca. " + restAufg + " Aufgaben)";

      var stripHtml = insel.stationen.map(function (st, idx) {
        var stState = prog.states[idx];
        return '<button type="button" class="kfab-sbtn" data-state="' + stState + '" data-kfab-st="' + idx + '" aria-current="' + (idx === state.selectedIdx ? "true" : "false") + '">'
          + '<span>' + (stState === "done" ? "✓ " : st.nr + ". ") + '</span>'
          + '<small>' + esc(st.name) + '</small></button>';
      }).join("");

      bodyHtml = '<div class="kfab-stage-wrap">'
        + '<img class="kfab-map-img" src="' + BASIS + insel.bild + '" alt="Inselkarte ' + esc(insel.name) + '" width="1600" height="900" decoding="async">'
        + (aka ? "" : buildFxHtml(insel))
        + buildPathSvg(insel, prog)
        + '<div class="kfab-nodes">' + nodesHtml + '</div>'
        + '<div class="kfab-map-caption">'
        + '<span>' + prog.done + ' / 7 Stationen</span>'
        + '<span aria-hidden="true">·</span>'
        + '<span>' + zahl(g.xp) + ' / ' + zahl(insel.zielXp) + ' XP (' + prog.pct + ' %)</span>'
        + (g.avatar !== "kein" ? '<span aria-hidden="true">·</span><span>Begleiter: ' + esc(AVATAR_NAMEN[g.avatar] || g.avatar) + '</span>' : '')
        + '</div></div>'
        + '<div class="kfab-detail" aria-live="polite">'
        + '<div class="kfab-detail-top">'
        + '<h3 class="kfab-detail-titel">Station ' + cur.nr + ': ' + esc(cur.name) + (cur.finale ? " · Finale" : "") + '</h3>'
        + '<span class="kfab-status" data-state="' + curState + '">' + statusTxt + '</span>'
        + '</div>'
        + '<p class="kfab-story">' + esc(cur.story) + '</p>'
        + (curState === "locked" ? '<div class="kfab-hinweis"><span>Zuerst Station ' + (prog.currentIdx + 1) + ' (' + esc(insel.stationen[prog.currentIdx].name) + '): noch ' + zahl(Math.max(0, insel.stationen[prog.currentIdx].ab - g.xp)) + ' XP</span><button type="button" class="kfab-jump" data-kfab-jump="1">Zum aktuellen Ziel</button></div>' : '')
        + '<div class="kfab-prog-wrap">'
        + '<div class="kfab-prog-row"><span>Insel-Fortschritt (' + esc(insel.name) + ')</span><span>' + prog.pct + ' % · ' + prog.done + ' von 7 Stationen</span></div>'
        + '<div class="kfab-prog-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + prog.pct + '" aria-label="Insel-Fortschritt"><i style="width:' + prog.pct + '%"></i></div>'
        + '</div>'
        + '<div class="kfab-meta-grid">'
        + '<div class="kfab-meta-box"><div class="kfab-meta-lbl">Lernziel (Einsatz-XP)</div><div class="kfab-meta-val">' + esc(zielInfo) + '</div></div>'
        + '<div class="kfab-meta-box"><div class="kfab-meta-lbl">Sammel-Meilenstein</div><div class="kfab-meta-val">' + esc(cur.belohnung) + '</div></div>'
        + '<div class="kfab-meta-box"><div class="kfab-meta-lbl">Stations-Wächter</div><div class="kfab-meta-val">' + esc(cur.waechter) + '</div></div>'
        + '</div></div>'
        + '<div class="kfab-strip" aria-label="Alle 7 Stationen">' + stripHtml + '</div>';
    }

    ov.innerHTML = '<div class="kfab-dialog" data-kfab-insel="' + esc(insel.id) + '" data-kfab-aka="' + (aka ? "1" : "0") + '">'
      + '<div class="kfab-head">'
      + '<div class="kfab-head-title"><div><h2>🗺️ Abenteuer-Modus · ' + esc(insel.name) + '</h2>'
      + '<div class="kfab-head-sub">' + esc(insel.untertitel) + (aka ? " · Akademiker-Ansicht (ruhig)" : " · Privat, ohne Ranglisten") + '</div></div></div>'
      + '<div class="kfab-head-right">'
      + (!insel.bald ? '<span class="kfab-pill">' + prog.done + '/7 · ' + prog.pct + ' %</span>' : '')
      + '<button type="button" class="kfab-close" aria-label="Abenteuer schließen">✕</button>'
      + '</div></div>'
      + vorschauBar
      + '<div class="kfab-tabs" role="tablist" aria-label="Inseln wählen">' + tabsHtml + '</div>'
      + '<div class="kfab-body">' + bodyHtml + '</div>'
      + '</div>';

    var closeBtn = ov.querySelector(".kfab-close");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    Array.prototype.forEach.call(ov.querySelectorAll("[data-kfab-tab]"), function (btn) {
      btn.addEventListener("click", function () {
        state.inselId = btn.getAttribute("data-kfab-tab");
        state.selectedIdx = null;
        var p = loadPref();
        if (!getInsel(state.inselId).bald) { p.insel = state.inselId; savePref(p, state.vorschau); }
        renderModal();
      });
    });

    Array.prototype.forEach.call(ov.querySelectorAll("[data-kfab-st]"), function (btn) {
      btn.addEventListener("click", function () {
        state.selectedIdx = parseInt(btn.getAttribute("data-kfab-st"), 10) || 0;
        renderModal();
      });
    });

    Array.prototype.forEach.call(ov.querySelectorAll("[data-kfab-sim]"), function (btn) {
      btn.addEventListener("click", function () {
        state.simPct = parseInt(btn.getAttribute("data-kfab-sim"), 10);
        state.selectedIdx = null;
        renderModal();
      });
    });

    var jumpBtn = ov.querySelector("[data-kfab-jump]");
    if (jumpBtn) jumpBtn.addEventListener("click", function () { state.selectedIdx = null; renderModal(); });
    var akaBtn = ov.querySelector("[data-kfab-aka-toggle]");
    if (akaBtn) {
      akaBtn.addEventListener("click", function () {
        state.akaOverride = !aka;
        renderModal();
      });
    }
  }

  ov.addEventListener("click", function (e) { if (e.target === ov) closeModal(); });
  document.addEventListener("keydown", function onEsc(e) {
    if (!activeOverlay) { document.removeEventListener("keydown", onEsc); return; }
    if (e.key === "Escape") { closeModal(); document.removeEventListener("keydown", onEsc); }
  });

  renderModal();
  document.body.appendChild(ov);
  var firstBtn = ov.querySelector(".kfab-close");
  if (firstBtn) firstBtn.focus();
}

/* ---------- Portal-Leiste (Schueler & Schuelersicht) ---------- */
function portalLeiste(opts) {
  ensureCss();
  opts = opts || {};
  var vorschau = !!opts.vorschau;
  var pref = loadPref();
  var insel = getInsel(pref.insel);
  if (insel.bald) insel = INSELN[0];
  var g = leseGamiStand(vorschau ? 50 : null, null, insel);
  var prog = berechneFortschritt(insel, g.xp);

  /* Im Akademiker-Modus komplett ausblendbar */
  if (g.aka && pref.leisteAus && !vorschau) {
    var wrapAus = document.createElement("div");
    wrapAus.id = "kfabLeiste";
    wrapAus.className = "kfab-leiste-aus";
    var btnEin = document.createElement("button");
    btnEin.type = "button";
    btnEin.className = "kfab-btn-ghost";
    btnEin.textContent = "🗺️ Abenteuer wieder einblenden";
    btnEin.addEventListener("click", function () {
      var p = loadPref(); p.leisteAus = false; savePref(p, false);
      var old = document.getElementById("kfabLeiste");
      if (old) old.replaceWith(portalLeiste(opts));
    });
    wrapAus.appendChild(btnEin);
    return wrapAus;
  }

  var box = document.createElement("div");
  box.id = "kfabLeiste";
  box.className = "kfab-leiste";
  box.setAttribute("data-kfab-aka", g.aka ? "1" : "0");

  var subTxt = prog.komplett
    ? insel.name + " abgeschlossen (7/7 Stationen) · Alle Meilensteine frei!"
    : insel.name + " · Station " + (prog.currentIdx + 1) + "/7 (" + insel.stationen[prog.currentIdx].name + ") · " + prog.pct + " %";

  box.innerHTML = '<div class="kfab-leiste-links">'
    + (g.aka ? "" : '<img class="kfab-leiste-thumb" src="' + BASIS + insel.bild + '" alt="" width="112" height="63" decoding="async">')
    + '<div class="kfab-leiste-txt">'
    + '<div class="kfab-leiste-titel">' + (g.aka ? "Abenteuer-Karte (schlicht)" : "🗺️ Abenteuer-Modus: " + esc(insel.name)) + '</div>'
    + '<div class="kfab-leiste-sub">' + esc(subTxt) + '</div>'
    + '</div></div>'
    + '<div class="kfab-leiste-akt">'
    + '<button type="button" class="kfab-btn-open" id="kfabOpenBtn">🗺️ Abenteuer</button>'
    + (g.aka && !vorschau ? '<button type="button" class="kfab-btn-ghost" id="kfabHideBtn">Ausblenden</button>' : '')
    + '</div>';

  box.querySelector("#kfabOpenBtn").addEventListener("click", function () {
    open({ vorschau: vorschau, insel: insel.id });
  });
  var hideBtn = box.querySelector("#kfabHideBtn");
  if (hideBtn) {
    hideBtn.addEventListener("click", function () {
      var p = loadPref(); p.leisteAus = true; savePref(p, false);
      var old = document.getElementById("kfabLeiste");
      if (old) old.replaceWith(portalLeiste(opts));
    });
  }
  return box;
}

/* ---------- Lehrer-Knopf (im Lehrer-Portal ohne Schuelerlogin testbar) ---------- */
function lehrerKnopf() {
  ensureCss();
  var b = document.createElement("button");
  b.type = "button";
  b.id = "kfabLehrerBtn";
  b.className = "kfab-lehrer-btn";
  b.textContent = "🗺️ Abenteuer-Vorschau (Inseln testen)";
  b.addEventListener("click", function () { open({ vorschau: true, simPct: 50 }); });
  return b;
}

/* Leiste auffrischen, wenn im Stufe-1-Panel Akademiker/Avatar geaendert wird */
document.addEventListener("change", function (e) {
  if (e.target && (e.target.name === "kfgmTheme" || e.target.name === "kfgmAvatar")) {
    setTimeout(function () {
      var old = document.getElementById("kfabLeiste");
      if (old) old.replaceWith(portalLeiste({}));
    }, 30);
  }
});

window.KFAbenteuer = {
  v: 1,
  open: open,
  close: closeModal,
  portalLeiste: portalLeiste,
  lehrerKnopf: lehrerKnopf,
  inseln: INSELN,
  _t: { berechneFortschritt: berechneFortschritt, leseGamiStand: leseGamiStand }
};
})();
