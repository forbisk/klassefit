/* KlasseFit Gamification Stufe 4: Echter Abenteuer-Modus mit direktem Aufgaben-Start & Stations-Zoom (21.12.2026).
   - Echter Modus-Wechsel im Portal: Abenteuer-Modus (primaere Ansicht) <-> Akademiker-Modus (klassische Themenliste).
   - Jede Station (1-7) verknuepft 3-5 echte Lernseiten/Missionen der eingeloggten Klasse direkt zum Loslegen.
   - Sanfter Zoom-In pro Station in detaillierte Stations-Karten (winter-s1.webp .. winter-s7.webp) mit automatischem
     Zoom-Ausschnitt-Fallback, solange Detailbilder fehlen oder fuer andere Inseln.
   - Rueckkehr-Kontext ueber sessionStorage + URL-Parameter (?abenteuer=1&insel=winter&station=1).
   - Begleiter-Position pro Station kollisionsfrei (verdeckt keine Stations-Nummern).
   - Null zusaetzliche Server-Last: kein Polling, keine neuen API-Anfragen. Bestehende URLs, IDs und Keys unveraendert. */
(function () {
"use strict";
if (window.KFAbenteuer) return;

var BASIS = (function () {
  var s = document.currentScript && document.currentScript.src;
  return s ? s.replace(/[^/]*$/, "") : "";
})();

var RETURN_KEY = "kfab_return_v1";

function j(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
function js(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function sj(k) { try { return JSON.parse(sessionStorage.getItem(k) || "null"); } catch (e) { return null; } }
function sjs(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function sdel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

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
function zahl(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }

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
  if (!p.besucht || typeof p.besucht !== "object") p.besucht = {};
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

/* Standard-Pin-Positionen auf der gezoomten 16:9 Stations-Detailkarte (gut verteilt, fern vom Zurueck-Button oben links) */
var PIN_LAYOUTS = {
  1: [{ x: 50, y: 50 }],
  2: [{ x: 34, y: 54 }, { x: 66, y: 44 }],
  3: [{ x: 26, y: 58 }, { x: 52, y: 42 }, { x: 74, y: 56 }],
  4: [{ x: 24, y: 60 }, { x: 44, y: 38 }, { x: 66, y: 44 }, { x: 78, y: 66 }],
  5: [{ x: 22, y: 62 }, { x: 38, y: 36 }, { x: 54, y: 54 }, { x: 70, y: 36 }, { x: 80, y: 64 }]
};

/* ---------- Inseln & 7 Stationen (begleiterPos kollisionsfrei geprueft) ---------- */
var INSELN = [
  {
    id: "winter",
    fach: "mathe",
    name: "Winterlichter",
    badge: "Mathe · Saison-Insel",
    icon: "❄️",
    untertitel: "Nordlicht-Werkstatt · 7 Stationen",
    bild: "gami/abenteuer/winterlichter.webp",
    zielXp: 420,
    pfadFarbe: "#2dd4bf",
    pfadGlow: "rgba(45, 212, 191, 0.55)",
    stationen: [
      {
        nr: 1, name: "Haltestelle", x: 50.5, y: 65.5, begleiterPos: "br", ab: 30, waechter: "Flocke",
        detailBild: "gami/abenteuer/winter-s1.webp",
        story: "Der Winter-Express hält am verschneiten Steg. Löse hier deine ersten Aufgaben, um die Weg-Laternen der Insel einzuschalten.",
        belohnung: "🏮 Start-Laterne"
      },
      {
        nr: 2, name: "Werkhof", x: 33.5, y: 55.5, begleiterPos: "bl", ab: 90, waechter: "Kardan",
        detailBild: "gami/abenteuer/winter-s2.webp",
        story: "Im Werkhof liegen Bretter, Seile und Werkzeug bereit. Jede gelöste Aufgabe bringt Zahnräder und Kufen wieder in Schwung.",
        belohnung: "🛠️ Werkhof-Abzeichen"
      },
      {
        nr: 3, name: "Verpackungs-Band", x: 33.5, y: 37.0, begleiterPos: "tl", ab: 150, waechter: "Flocke",
        detailBild: "gami/abenteuer/winter-s3.webp",
        story: "Aus dem warmen Haus steigt Rauch auf – hier werden Päckchen gezählt, sortiert und für den Transport vorbereitet.",
        belohnung: "📦 Sortier-Siegel"
      },
      {
        nr: 4, name: "Schlitten-Hangar", x: 47.5, y: 29.0, begleiterPos: "tl", ab: 210, waechter: "Kardan",
        detailBild: "gami/abenteuer/winter-s4.webp",
        story: "Die beiden Schlitten warten im Hangar. Mit deinem Training prüfst du Gewicht, Spur und Gleichgewicht für die Weiterfahrt.",
        belohnung: "🛷 Hangar-Plakette"
      },
      {
        nr: 5, name: "Eisbrücken-Pass", x: 54.5, y: 48.0, begleiterPos: "br", ab: 280, waechter: "Flocke",
        detailBild: "gami/abenteuer/winter-s5.webp",
        story: "Über dem gefrorenen Wasserfall spannt sich die Kristallbrücke. Schritt für Schritt trägt dich dein Lernfortschritt sicher hinüber.",
        belohnung: "❄️ Eisbrücken-Splitter"
      },
      {
        nr: 6, name: "Kompass-Warte", x: 71.5, y: 46.5, begleiterPos: "br", ab: 350, waechter: "Aurora",
        detailBild: "gami/abenteuer/winter-s6.webp",
        story: "Auf der goldenen Kompass-Terrasse stellst du den Kurs genau nach Norden ein – Winkel und Richtung passen perfekt.",
        belohnung: "🧭 Nord-Kompass"
      },
      {
        nr: 7, name: "Nordlicht-Turm", x: 64.0, y: 24.0, begleiterPos: "tr", ab: 420, waechter: "Aurora", finale: true,
        detailBild: "gami/abenteuer/winter-s7.webp",
        story: "Finale! Der Kristallturm leuchtet in voller Pracht und schickt die schimmernden Nordlichter über den gesamten Archipel.",
        belohnung: "✨ Nordlicht-Kristall (Insel-Finale)"
      }
    ]
  },
  {
    id: "aether",
    fach: "mathe",
    name: "Aether-Observatorium",
    badge: "Mathe · Standard-Insel",
    icon: "🔭",
    untertitel: "Schwebende Sternwarte · 7 Stationen",
    bild: "gami/abenteuer/aether-observatorium.webp",
    zielXp: 1050,
    pfadFarbe: "#a5b4fc",
    pfadGlow: "rgba(165, 180, 252, 0.58)",
    stationen: [
      {
        nr: 1, name: "Wolken-Anleger", x: 28.5, y: 73.0, begleiterPos: "br", ab: 60, waechter: "Komet",
        detailBild: "gami/abenteuer/aether-s1.webp",
        story: "Das Luftschiff legt am Wolken-Steg an. Die schwebende Sternwarte ist aus dem Takt geraten – hier startet deine Expedition.",
        belohnung: "⚓ Wolken-Anker"
      },
      {
        nr: 2, name: "Sonnenuhren-Terrasse", x: 27.5, y: 48.0, begleiterPos: "tl", ab: 180, waechter: "Sextant",
        detailBild: "gami/abenteuer/aether-s2.webp",
        story: "Auf der runden Terrasse misst du Schatten und Winkel neu ein, damit die große Sonnenuhr wieder exakt die Zeit anzeigt.",
        belohnung: "☀️ Sonnen-Winkel"
      },
      {
        nr: 3, name: "Linsenschleiferei", x: 51.5, y: 67.5, begleiterPos: "br", ab: 320, waechter: "Komet",
        detailBild: "gami/abenteuer/aether-s3.webp",
        story: "Im Glashaus funkeln geschliffene Prismen und Linsen. Mit sauberen Rechenschritten polierst du die Optik wieder glasklar.",
        belohnung: "🔍 Prismen-Linse"
      },
      {
        nr: 4, name: "Getriebe-Turm", x: 42.5, y: 34.5, begleiterPos: "tl", ab: 480, waechter: "Sextant",
        detailBild: "gami/abenteuer/aether-s4.webp",
        story: "Die goldenen Zahnräder greifen wieder ineinander. Deine Einsatz-XP bringen das Uhrwerk der Sternwarte in den richtigen Rhythmus.",
        belohnung: "⚙️ Aether-Zahnrad"
      },
      {
        nr: 5, name: "Archiv der Himmelskarten", x: 69.5, y: 54.0, begleiterPos: "br", ab: 660, waechter: "Nova",
        detailBild: "gami/abenteuer/aether-s5.webp",
        story: "Unter der Sternenkuppel ordnest du Koordinaten und Sternbilder neu – jede gelöste Aufgabe vervollständigt die Himmelskarte.",
        belohnung: "📜 Sternen-Atlas"
      },
      {
        nr: 6, name: "Spektrometer-Brücke", x: 57.5, y: 38.0, begleiterPos: "bl", ab: 850, waechter: "Nova",
        detailBild: "gami/abenteuer/aether-s6.webp",
        story: "Kristallpfeiler zerlegen das Sternenlicht in alle Farben. Du verbindest das Archiv mit dem oberen Gipfel der Insel.",
        belohnung: "🌈 Spektrum-Kristall"
      },
      {
        nr: 7, name: "Hauptteleskop", x: 67.5, y: 23.0, begleiterPos: "tr", ab: 1050, waechter: "Nova", finale: true,
        detailBild: "gami/abenteuer/aether-s7.webp",
        story: "Finale! Das große Hauptteleskop ist perfekt kalibriert – die Sternbilder stehen wieder klar am Nachthimmel.",
        belohnung: "🔭 Sternwarten-Medaille (Insel-Finale)"
      }
    ]
  },
  {
    id: "nadir",
    fach: "mathe",
    name: "Sektor Nadir",
    badge: "Mathe · Bald verfügbar",
    icon: "🌊",
    bald: true,
    untertitel: "Tiefsee-Forschungsstation · 7 Stationen",
    bild: "gami/abenteuer/sektor-nadir.webp",
    text: "Nach einem Magnetsturm stabilisierst du Tauchdock, Korallen-Sensorfeld, Druckkammern und Hauptkuppel. Diese Insel startet als nächstes Archipel-Kapitel."
  },
  {
    id: "kernel",
    fach: "informatik",
    name: "Kernel-Kiez",
    badge: "Informatik-Welt",
    icon: "💻",
    untertitel: "Platinen-Stadt · 7 Informatik-Stationen",
    bild: "gami/abenteuer/kernel-kiez.webp",
    zielXp: 420,
    pfadFarbe: "#38bdf8",
    pfadGlow: "rgba(56, 189, 248, 0.58)",
    stationen: [
      {
        nr: 1, name: "Bit-Tor", x: 47.5, y: 74.5, begleiterPos: "bl", ab: 30, waechter: "Byte",
        detailBild: "gami/abenteuer/kernel-s1.webp",
        story: "Willkommen am goldenen Daten-Tor von Kernel-Kiez! Löse deine ersten Informatik-Aufgaben, damit die Signale sauber ins Kiez-Netz fließen.",
        belohnung: "🔌 Bit-Tor-Schlüssel"
      },
      {
        nr: 2, name: "Daten-Bahnhof", x: 36.2, y: 63.0, begleiterPos: "tl", ab: 90, waechter: "Byte",
        detailBild: "gami/abenteuer/kernel-s2.webp",
        story: "Am Solar-Bahnhof im Daten-Park startet der Informatik-Express. Jede gelöste Mission bringt die nächsten Datenpakete ans Ziel.",
        belohnung: "🚆 Express-Ticket"
      },
      {
        nr: 3, name: "Logik-Plateau", x: 48.5, y: 28.5, begleiterPos: "tl", ab: 150, waechter: "Patch",
        detailBild: "gami/abenteuer/kernel-s3.webp",
        story: "Hoch oben auf dem Platinen-Plateau schaltest du die großen Logik-Chips frei und prüfst, wie Bits, Bytes und Befehle zusammenspielen.",
        belohnung: "🧩 Logik-Chip"
      },
      {
        nr: 4, name: "Netzwerk-Knoten", x: 49.8, y: 49.0, begleiterPos: "l", ab: 210, waechter: "Patch",
        detailBild: "gami/abenteuer/kernel-s4.webp",
        story: "In der Mitte der Insel laufen alle Glasfaser-Brücken zusammen. Mit deinem Training findest du immer den schnellsten Weg durchs Netz.",
        belohnung: "📡 Router-Siegel"
      },
      {
        nr: 5, name: "Code-Werkstatt", x: 58.6, y: 63.8, begleiterPos: "br", ab: 280, waechter: "Root",
        detailBild: "gami/abenteuer/kernel-s5.webp",
        story: "Im gemütlichen Solar-Atelier liegen bunte Code-Bausteine und Werkzeuge bereit – hier baust und testest du saubere Lösungen.",
        belohnung: "🛠️ Code-Modul"
      },
      {
        nr: 6, name: "Firewall-Warte", x: 70.6, y: 52.0, begleiterPos: "br", ab: 350, waechter: "Root",
        detailBild: "gami/abenteuer/kernel-s6.webp",
        story: "Mit Parabolantennen und Solarfeldern schützt die Sicherheits-Station das gesamte Kiez-Netz vor Fehlern und Datenverlust.",
        belohnung: "🛡️ Firewall-Schild"
      },
      {
        nr: 7, name: "Kernel-Kern", x: 63.5, y: 25.0, begleiterPos: "tr", ab: 420, waechter: "Root", finale: true,
        detailBild: "gami/abenteuer/kernel-s7.webp",
        story: "Finale! Der leuchtende Kristall-Prozessor auf dem Gipfel läuft auf Hochtouren und versorgt ganz Kernel-Kiez mit Rechenkraft.",
        belohnung: "💎 Kernel-Kristall (Insel-Finale)"
      }
    ]
  }
];

function getInsel(id) {
  for (var i = 0; i < INSELN.length; i++) if (INSELN[i].id === id) return INSELN[i];
  return INSELN[0];
}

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
  if (document.getElementById("kfabCss") || document.querySelector('link[href*="portal-bundle.css"]')) return;
  var l = document.createElement("link");
  l.id = "kfabCss";
  l.rel = "stylesheet";
  l.href = BASIS + "kf-abenteuer.css?v=20261221s4b";
  document.head.appendChild(l);
}

/* ---------- Rueckkehr-Kontext (URL-Parameter & sessionStorage) ---------- */
function leseRueckkehrKontext() {
  try {
    var sp = new URLSearchParams(location.search || "");
    if (sp.get("abenteuer") === "1") {
      var stNr = parseInt(sp.get("station") || "0", 10);
      return {
        abenteuer: true,
        insel: sp.get("insel") || null,
        station: stNr >= 1 && stNr <= 7 ? stNr : null,
        via: "url"
      };
    }
  } catch (e) {}
  var r = sj(RETURN_KEY);
  if (r && typeof r === "object" && r.insel && (!r.ts || (Date.now() - r.ts) < 6 * 3600 * 1000)) {
    return {
      abenteuer: true,
      insel: r.insel,
      station: r.station >= 1 && r.station <= 7 ? r.station : null,
      via: "session"
    };
  }
  return null;
}

function speichereRueckkehr(inselId, stationNr, readonly) {
  if (readonly) return;
  sjs(RETURN_KEY, { insel: inselId, station: stationNr, ts: Date.now() });
}

function loescheRueckkehr() {
  sdel(RETURN_KEY);
}

/* ---------- Modus-Verwaltung (Abenteuer <-> Akademiker) ---------- */
var vorschauModus = "abenteuer";
var initialReturn = leseRueckkehrKontext();

function getModus(opts) {
  opts = opts || {};
  if (opts.vorschau) return vorschauModus;
  if (initialReturn && initialReturn.abenteuer) return "abenteuer";
  var p = loadPref();
  if (p.modus === "abenteuer" || p.modus === "akademiker") return p.modus;
  var g = leseGamiStand(null, null, INSELN[0]);
  return g.aka ? "akademiker" : "abenteuer";
}

function setModus(modus, opts) {
  opts = opts || {};
  var m = modus === "akademiker" ? "akademiker" : "abenteuer";
  if (m === "akademiker") {
    initialReturn = null;
    loescheRueckkehr();
  }
  if (opts.vorschau) {
    vorschauModus = m;
  } else {
    var p = loadPref();
    p.modus = m;
    p.leisteAus = false;
    savePref(p, false);
  }
  if (typeof opts.onChange === "function") opts.onChange(m);
}

function istAbenteuerModus(opts) {
  return getModus(opts) === "abenteuer";
}

/* ---------- Aufgaben-Verknuepfung: Echte Lernseiten der Klasse auf 7 Stationen verteilen ---------- */
var ART_INFO = {
  selbstlernen: { icon: "✏️", label: "Selbstlernen", xp: "+10 XP / Aufgabe", prio: 1 },
  mission:      { icon: "🚀", label: "Mission",      xp: "+15 XP / Mission", prio: 1 },
  hausaufgabe:  { icon: "🏠", label: "Hausaufgabe",  xp: "+15 XP",           prio: 2 },
  karten:       { icon: "🗂️", label: "Karteikarten", xp: "+10 XP",           prio: 3 },
  material:     { icon: "📘", label: "Theorie",      xp: "+5 XP",            prio: 4 },
  folien:       { icon: "📘", label: "Folien",       xp: "+5 XP",            prio: 4 },
  tool:         { icon: "🧮", label: "Werkzeug",     xp: "+5 XP",            prio: 5 }
};

var FACH_NAME = { mathe: "Mathe", informatik: "Informatik", sonst: "Lernen" };

function siteArtInfo(s) {
  var t = String((s && s.titel) || "");
  if (/meine\s+l(ü|ue)cken/i.test(t)) return { icon: "🎯", label: "Meine Lücken", xp: "+15 XP / Lücke", prio: 1 };
  if (/pr(ü|ue)fungsfit|probepr(ü|ue)fung/i.test(t)) return { icon: "🏁", label: "Prüfungsfit", xp: "+15 XP", prio: 2 };
  var a = String((s && s.art) || "selbstlernen").toLowerCase();
  return ART_INFO[a] || { icon: "✏️", label: "Übung", xp: "+10 XP", prio: 3 };
}

function cleanTitle(s) {
  var t = String((s && s.titel) || "Lernseite");
  return t.replace(/\s*\(Prototyp\)/i, "").trim();
}

function siteFachKey(s) {
  var f = String((s && s.fach) || "").toLowerCase();
  if (/inf/.test(f)) return "informatik";
  if (/math/.test(f)) return "mathe";
  var k = String((s && (s.ordner || s.key || s.titel)) || "").toLowerCase();
  if (/informatik|\binf\d|\bbin(ä|ae)r|ordner|dateien|medien|scratch|python|html/.test(k)) return "informatik";
  if (/mathe|pythagoras|trigonometrie|aehnlichkeit|ähnlichkeit|gleichung|funktion|koerper|körper|flaeche|fläche|bruch|brüche|prozent|rationale|winkel|dreieck|viereck|pruefungsfit|prüfungsfit|luecken|lücken/.test(k)) return "mathe";
  return "sonst";
}

function fachLabel(s) {
  var fk = siteFachKey(s);
  if (fk === "mathe") return FACH_NAME.mathe;
  if (fk === "informatik") return FACH_NAME.informatik;
  return s && s.fach ? String(s.fach) : FACH_NAME.sonst;
}

/* Liest lokalen Fortschritt fuer eine Lernseite (0 Extra-Requests, read-only) */
function leseSeitenStatus(s, opts) {
  opts = opts || {};
  if (opts.vorschau && typeof opts.simPct === "number") {
    var idxHash = 0;
    var kStr = String((s && (s.key || s.ordner || s.titel)) || "x");
    for (var i = 0; i < kStr.length; i++) idxHash = (idxHash * 31 + kStr.charCodeAt(i)) % 100;
    if (opts.simPct >= 95) return { code: "done", label: "Geschafft ✓", pct: 100 };
    if (opts.simPct <= 5) return { code: "open", label: "Offen", pct: 0 };
    if (idxHash < opts.simPct - 15) return { code: "done", label: "Geschafft ✓", pct: 100 };
    if (idxHash < opts.simPct + 20) return { code: "work", label: "In Arbeit", pct: 50 };
    return { code: "open", label: "Offen", pct: 0 };
  }

  var ordner = String((s && s.ordner) || "").toLowerCase();
  var key = String((s && s.key) || "").toLowerCase();
  var bestPct = -1;

  try {
    var tokens = [];
    if (ordner) tokens.push(ordner);
    if (key && key !== ordner) tokens.push(key);
    /* Auch verkuerzte Schluessel-Bestandteile (z. B. pythagoras, trigonometrie, binaer) */
    var kurz = ordner.replace(/^(mathe|informatik)\d+[a-z]*-/, "").replace(/-(selbst|folien|missionen|test)$/, "");
    if (kurz && kurz.length >= 5) tokens.push(kurz);

    for (var li = 0; li < localStorage.length; li++) {
      var lk = localStorage.key(li);
      if (!lk || /^(tfgs_|kfab_|kfgm_|kf_stand|kf_m_|kf_lz)/.test(lk)) continue;
      var lkl = lk.toLowerCase();
      var hit = false;
      for (var ti = 0; ti < tokens.length; ti++) {
        if (lkl.indexOf(tokens[ti]) >= 0) { hit = true; break; }
      }
      if (!hit) continue;
      var raw = j(lk);
      if (!raw || typeof raw !== "object") continue;
      if (typeof raw.pct === "number") {
        bestPct = Math.max(bestPct, Math.round(raw.pct));
      } else {
        var total = 0, solved = 0;
        var map = raw.aufgaben || raw.tasks || raw.stand || raw;
        if (map && typeof map === "object") {
          var ks = Object.keys(map);
          for (var ki = 0; ki < ks.length; ki++) {
            var v = map[ks[ki]];
            if (v && typeof v === "object" && ("ok" in v || "c" in v || "done" in v || "geloest" in v)) {
              total++;
              if (v.ok || v.c || v.done || v.geloest) solved++;
            }
          }
        }
        if (total > 0) bestPct = Math.max(bestPct, Math.round((solved / total) * 100));
      }
    }
  } catch (e) {}

  if (bestPct >= 85) return { code: "done", label: "Geschafft ✓", pct: bestPct };
  if (bestPct > 0) return { code: "work", label: "In Arbeit (" + bestPct + " %)", pct: bestPct };

  var pref = loadPref();
  if (ordner && pref.besucht && pref.besucht[ordner]) {
    return { code: "work", label: "Begonnen", pct: 20 };
  }
  return { code: "open", label: "Offen", pct: 0 };
}

/* Demo-Aufgaben nur fuer Lehrer-Vorschau, falls keine Seitenliste uebergeben wurde */
var DEMO_SEITEN = [
  { key: "demo-1", ordner: "", titel: "Grundlagen-Training (Vorschau)", untertitel: "Einstiegsaufgaben", fach: "mathe", art: "selbstlernen" },
  { key: "demo-2", ordner: "", titel: "Meine Lücken (Vorschau)", untertitel: "Gezielt üben", fach: "mathe", art: "selbstlernen" },
  { key: "demo-3", ordner: "", titel: "Informatik-Mission (Vorschau)", untertitel: "Interaktive Station", fach: "informatik", art: "mission" },
  { key: "demo-4", ordner: "", titel: "Theorie & Beispiele (Vorschau)", untertitel: "Schritt-für-Schritt-Folien", fach: "mathe", art: "folien" }
];

/* Deterministische, strikt fachgetrennte Verteilung echter Klassen-Seiten auf 7 Stationen (3-5 Aufgaben pro Station) */
function verteileAufgabenAufStationen(seitenListe, inselId, opts) {
  opts = opts || {};
  var insel = getInsel(inselId);
  var zielFach = insel && insel.fach ? insel.fach : "mathe";
  var raw = Array.isArray(seitenListe) ? seitenListe : [];
  var fachRaw = raw.filter(function (s) {
    return s && siteFachKey(s) === zielFach;
  });
  var spielbar = fachRaw.filter(function (s) {
    if (!opts.vorschau && s.unsichtbarFuerSchueler) return false;
    if (s.art === "test") return false;
    return true;
  });

  /* Falls eine Klasse in diesem Fach nur Tests hat, diese als Fallback zulassen */
  if (!spielbar.length && fachRaw.length) {
    spielbar = fachRaw.filter(function (s) { return opts.vorschau || !s.unsichtbarFuerSchueler; });
  }
  /* Demo-Seiten nur in Lehrer-Vorschau ohne uebergebene Seitenliste */
  if (!spielbar.length && !raw.length && opts.vorschau) {
    spielbar = DEMO_SEITEN.filter(function (s) { return siteFachKey(s) === zielFach; });
  }
  if (!spielbar.length) {
    return [[], [], [], [], [], [], []];
  }

  /* Deterministische Sortierung: aktive Uebungen zuerst, dann Fach/Sort/Key */
  var sortiert = spielbar.slice().sort(function (a, b) {
    var pa = siteArtInfo(a).prio, pb = siteArtInfo(b).prio;
    if (pa !== pb) return pa - pb;
    var fa = fachLabel(a), fb = fachLabel(b);
    if (fa !== fb) return fa < fb ? -1 : 1;
    var sa = (+a.sort || 0), sb = (+b.sort || 0);
    if (sa !== sb) return sa - sb;
    var ka = String(a.key || a.titel || ""), kb = String(b.key || b.titel || "");
    return ka < kb ? -1 : (ka > kb ? 1 : 0);
  });

  /* Insel-Offset, damit Winterlichter und Aether nicht identisch starten */
  var shift = inselId === "aether" ? Math.min(3, Math.floor(sortiert.length / 2)) : 0;
  var rotiert = sortiert.slice(shift).concat(sortiert.slice(0, shift));

  var buckets = [[], [], [], [], [], [], []];
  var maxProStation = 5;
  var zielProStation = Math.min(maxProStation, Math.max(3, Math.ceil(rotiert.length / 7)));

  if (rotiert.length >= 21) {
    /* Genug Seiten: Blockweise in Themenreihenfolge auf 7 Stationen aufteilen (3-5 pro Station) */
    for (var i = 0; i < rotiert.length; i++) {
      var stIdx = Math.min(6, Math.floor((i * 7) / rotiert.length));
      if (buckets[stIdx].length < maxProStation) buckets[stIdx].push(rotiert[i]);
    }
  } else {
    /* Weniger als 21 Seiten: zuerst jede Seite als Haupt-Mission verteilen, dann je Station auf mind. 3 auffuellen (ohne Duplikate in derselben Station) */
    for (var jIdx = 0; jIdx < rotiert.length; jIdx++) {
      buckets[jIdx % 7].push(rotiert[jIdx]);
    }
    var ziel = Math.min(3, rotiert.length);
    for (var sIdx = 0; sIdx < 7; sIdx++) {
      var cursor = (sIdx * 2 + 1) % rotiert.length;
      var guard = 0;
      while (buckets[sIdx].length < ziel && guard < rotiert.length * 2) {
        var cand = rotiert[cursor % rotiert.length];
        var schonDa = false;
        for (var cIdx = 0; cIdx < buckets[sIdx].length; cIdx++) {
          if ((buckets[sIdx][cIdx].key || buckets[sIdx][cIdx].titel) === (cand.key || cand.titel)) {
            schonDa = true;
            break;
          }
        }
        if (!schonDa) buckets[sIdx].push(cand);
        cursor++;
        guard++;
      }
    }
  }

  /* Sicherstellen, dass keine Station leer bleibt */
  for (var bIdx = 0; bIdx < 7; bIdx++) {
    if (!buckets[bIdx].length && rotiert.length) buckets[bIdx].push(rotiert[bIdx % rotiert.length]);
    if (buckets[bIdx].length > zielProStation && buckets[bIdx].length > maxProStation) {
      buckets[bIdx] = buckets[bIdx].slice(0, maxProStation);
    }
  }
  return buckets;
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
  if (insel.id === "kernel") {
    return '<div class="kfab-fx" aria-hidden="true">'
      + '<span class="kfab-spark kfab-kspark" style="left:48%;top:48%;animation-delay:0s"></span>'
      + '<span class="kfab-spark kfab-kspark" style="left:63%;top:22%;animation-delay:1.5s"></span>'
      + '<span class="kfab-spark kfab-kspark" style="left:47%;top:72%;animation-delay:2.8s"></span>'
      + '<span class="kfab-spark kfab-kspark" style="left:70%;top:50%;animation-delay:3.6s"></span>'
      + '</div>';
  }
  return "";
}

/* ---------- Kern-Renderer (fuer eingebettete Portal-Ansicht UND Lehrer-Modal) ---------- */
function mountAbenteuerView(rootEl, opts) {
  ensureCss();
  opts = opts || {};
  var pref = loadPref();
  var ret = !opts.vorschau ? initialReturn : null;
  var initSeiten = Array.isArray(opts.seiten) ? opts.seiten : [];
  var hatMathe = initSeiten.some(function (s) { return s && siteFachKey(s) === "mathe" && (opts.vorschau || !s.unsichtbarFuerSchueler); });
  var hatInf = initSeiten.some(function (s) { return s && siteFachKey(s) === "informatik" && (opts.vorschau || !s.unsichtbarFuerSchueler); });
  var defaultInsel = (!hatMathe && hatInf) ? "kernel" : "winter";
  var startInsel = opts.insel || (ret && ret.insel) || pref.insel || defaultInsel;
  if (!opts.insel && !(ret && ret.insel) && initSeiten.length) {
    var startObj = getInsel(startInsel);
    if (startObj && !startObj.bald) {
      if (startObj.fach === "informatik" && !hatInf && hatMathe) startInsel = "winter";
      else if (startObj.fach === "mathe" && !hatMathe && hatInf) startInsel = "kernel";
    }
  }
  var startStationIdx = null;
  var startZoom = false;

  if (typeof opts.station === "number" && opts.station >= 1 && opts.station <= 7) {
    startStationIdx = opts.station - 1;
    startZoom = true;
  } else if (ret && ret.station && ret.station >= 1 && ret.station <= 7) {
    startStationIdx = ret.station - 1;
    startZoom = true;
    /* Einmalig uebernehmen, damit spaeteres Navigieren normal bleibt */
    initialReturn = null;
    loescheRueckkehr();
  }

  var state = {
    inselId: startInsel,
    selectedIdx: startStationIdx,
    zoomed: startZoom,
    activeMissionIdx: 0,
    vorschau: !!opts.vorschau || sessInfo().lehrer,
    simPct: typeof opts.simPct === "number" ? opts.simPct : (opts.vorschau ? 50 : null),
    simAvatar: opts.simAvatar || null,
    akaOverride: null,
    isModal: !!opts.isModal,
    seiten: Array.isArray(opts.seiten) ? opts.seiten : [],
    klasse: opts.klasse || "",
    openSite: typeof opts.openSite === "function" ? opts.openSite : null,
    onClose: typeof opts.onClose === "function" ? opts.onClose : null
  };

  var zoomTimer = null;

  function siteHref(s) {
    if (!s || !s.ordner) return "#";
    var vor = state.vorschau && { selbstlernen: 1, mission: 1, karten: 1, test: 1, hausaufgabe: 1 }[s.art];
    var sr = /\/portal(\/|$)/.test(location.pathname || "") ? "../" : "";
    return sr + s.ordner + "/" + (vor ? "?vorschau" : "");
  }

  function handleOpenSite(e, s, inselId, stationNr) {
    if (!s || !s.ordner) {
      e.preventDefault();
      return;
    }
    if (!state.vorschau) {
      var p = loadPref();
      p.besucht[s.ordner] = Date.now();
      p.insel = inselId;
      savePref(p, false);
      speichereRueckkehr(inselId, stationNr, false);
    }
    if (state.openSite) {
      e.preventDefault();
      state.openSite(s, { inselId: inselId, stationNr: stationNr, vorschau: state.vorschau });
    }
  }

  function renderView() {
    var insel = getInsel(state.inselId);
    var g = leseGamiStand(state.simPct, state.simAvatar, insel);
    var aka = state.akaOverride !== null ? state.akaOverride : (state.isModal ? g.aka : false);
    var prog = berechneFortschritt(insel, g.xp);

    if (!insel.bald) {
      if (state.selectedIdx === null || state.selectedIdx < 0 || state.selectedIdx >= insel.stationen.length) {
        state.selectedIdx = prog.currentIdx;
      }
    }

    var buckets = !insel.bald ? verteileAufgabenAufStationen(state.seiten, insel.id, { vorschau: state.vorschau }) : [];
    var selSt = !insel.bald ? insel.stationen[state.selectedIdx] : null;
    var selTasks = !insel.bald ? (buckets[state.selectedIdx] || []) : [];
    if (state.activeMissionIdx >= selTasks.length) state.activeMissionIdx = 0;

    var tabsHtml = INSELN.map(function (it) {
      var sel = it.id === insel.id;
      return '<button type="button" class="kfab-tab' + (it.bald ? " kfab-tab-bald" : "") + '" role="tab" aria-selected="' + (sel ? "true" : "false") + '" data-kfab-tab="' + it.id + '">'
        + '<span aria-hidden="true">' + it.icon + '</span> ' + esc(it.name)
        + ' <span class="kfab-tab-badge">' + esc(it.badge) + '</span></button>';
    }).join("");

    var vorschauBar = state.vorschau ? (
      '<div class="kfab-vorschau-bar">'
      + '<div><b>👁️ Lehrer-Vorschau</b>' + (state.klasse ? ' (Klasse ' + esc(state.klasse) + ')' : '') + ' – Stationen, Zoom & Aufgaben testen (nichts wird gespeichert)</div>'
      + '<div class="kfab-vorschau-grp">'
      + [0, 50, 100].map(function (p) {
          return '<button type="button" class="kfab-vbtn" data-kfab-sim="' + p + '" aria-pressed="' + (state.simPct === p ? "true" : "false") + '">' + p + ' %</button>';
        }).join("")
      + '</div></div>'
    ) : "";

    var bodyHtml = "";
    if (insel.bald) {
      bodyHtml = '<div class="kfab-bald-box">'
        + '<img src="' + BASIS + insel.bild + '" alt="' + esc(insel.name) + ' Vorschau" width="1280" height="720" loading="lazy" decoding="async">'
        + '<div class="kfab-bald-scrim">'
        + '<span class="kfab-pill">' + insel.icon + ' ' + esc(insel.badge) + '</span>'
        + '<h3>' + esc(insel.name) + '</h3>'
        + '<p>' + esc(insel.text) + '</p>'
        + '</div></div>';
    } else {
      var stState = prog.states[state.selectedIdx];
      var avSrc = avatarUrl(g.avatar);

      /* 1) Insel-Uebersicht: 7 Knoten + kollisionsfreier Begleiter */
      var nodesHtml = insel.stationen.map(function (st, idx) {
        var stS = prog.states[idx];
        var isSel = idx === state.selectedIdx;
        var isCurr = idx === prog.currentIdx;
        var taskCnt = (buckets[idx] || []).length;
        var ariaState = stS === "done" ? "Meilenstein erreicht" : (stS === "current" ? "Aktuelle Station" : "Offen zum Üben");
        var pulse = isCurr && !prog.komplett ? '<span class="kfab-pulse-ring" aria-hidden="true"></span>' : "";
        var pos = st.begleiterPos || "br";
        var begleiter = (isCurr && avSrc)
          ? '<span class="kfab-begleiter" data-pos="' + esc(pos) + '" aria-hidden="true"><img src="' + esc(avSrc) + '" alt="" width="36" height="36" decoding="async"></span>'
          : "";
        return '<button type="button" class="kfab-node" style="left:' + st.x + '%;top:' + st.y + '%"'
          + ' data-kfab-st="' + idx + '" data-state="' + stS + '" data-selected="' + (isSel ? "true" : "false") + '"'
          + ' aria-label="Station ' + st.nr + ': ' + esc(st.name) + ' (' + ariaState + ', ' + taskCnt + ' Aufgaben) – zum Hineinzoomen klicken">'
          + pulse + begleiter
          + (stS === "done" ? "✓" : String(st.nr))
          + '</button>';
      }).join("");

      /* 2) Gezoomte Detail-Ansicht: Detailbild (mit Fallback) + 3-5 anklickbare Missions-Pins + Zurueck-Button */
      var pinCoords = PIN_LAYOUTS[Math.min(5, Math.max(1, selTasks.length))] || PIN_LAYOUTS[3];
      var pinsHtml = selTasks.map(function (task, tIdx) {
        var coord = pinCoords[tIdx] || { x: 50, y: 50 };
        var stat = leseSeitenStatus(task, { vorschau: state.vorschau, simPct: state.simPct });
        var info = siteArtInfo(task);
        var active = tIdx === state.activeMissionIdx;
        var shortName = cleanTitle(task);
        if (shortName.length > 26) shortName = shortName.slice(0, 24).trim() + "…";
        return '<button type="button" class="kfab-mpin" style="left:' + coord.x + '%;top:' + coord.y + '%"'
          + ' data-kfab-mpin="' + tIdx + '" data-mstat="' + stat.code + '" data-active="' + (active ? "true" : "false") + '"'
          + ' aria-label="Aufgabe ' + (tIdx + 1) + ': ' + esc(cleanTitle(task)) + ' (' + esc(stat.label) + ')">'
          + '<span class="kfab-mpin-dot" aria-hidden="true">' + (stat.code === "done" ? "✓" : info.icon) + '</span>'
          + '<span class="kfab-mpin-lbl"><b>' + (tIdx + 1) + '.</b> ' + esc(shortName) + '</span>'
          + '</button>';
      }).join("");

      var detailImgHtml = selSt.detailBild
        ? '<img class="kfab-detail-img" src="' + BASIS + selSt.detailBild + '" alt="Detailkarte Station ' + selSt.nr + ': ' + esc(selSt.name) + '" width="1600" height="900" decoding="async">'
        : "";

      var stageHtml = '<div class="kfab-stage-wrap' + (state.zoomed ? " kfab-is-zoomed" : "") + '" data-kfab-zoom="' + (state.zoomed ? "1" : "0") + '">'
        /* Gesamt-Insel-Ebene (zoomt weich auf Station x/y hinein) */
        + '<div class="kfab-island-layer" style="transform-origin:' + selSt.x + '% ' + selSt.y + '%">'
        + '<img class="kfab-map-img" src="' + BASIS + insel.bild + '" alt="Abenteuer-Karte ' + esc(insel.name) + '" width="1600" height="900" fetchpriority="high" decoding="async">'
        + buildFxHtml(insel)
        + buildPathSvg(insel, prog)
        + '<div class="kfab-nodes">' + nodesHtml + '</div>'
        + '<div class="kfab-map-caption">'
        + '<span>' + insel.icon + ' <b>' + esc(insel.name) + '</b></span>'
        + '<span>· Klicke eine Station zum Hineinzoomen &amp; Lernen</span>'
        + '</div>'
        + '</div>'
        /* Gezoomte Stations-Detail-Ebene */
        + '<div class="kfab-detail-layer' + (selSt.detailBild ? "" : " kfab-use-fallback") + '" aria-hidden="' + (state.zoomed ? "false" : "true") + '">'
        + '<div class="kfab-detail-fallback" aria-hidden="true">'
        + '<img class="kfab-detail-fallback-img" src="' + BASIS + insel.bild + '" alt="" style="transform-origin:' + selSt.x + '% ' + selSt.y + '%" width="1600" height="900" decoding="async">'
        + '<div class="kfab-detail-vignette"></div>'
        + '</div>'
        + detailImgHtml
        + '<button type="button" class="kfab-back-island" data-kfab-back="1">← Zurück zur ganzen Insel</button>'
        + '<div class="kfab-detail-badge">' + insel.icon + ' Station ' + selSt.nr + ': <b>' + esc(selSt.name) + '</b></div>'
        + '<div class="kfab-mpins">' + pinsHtml + '</div>'
        + '</div>'
        + '</div>';

      /* 3) Seitenkarte rechts: Stations-Story + direkte Aufgaben-Liste mit "Aufgaben starten" */
      var stateBadge = stState === "done"
        ? '<span class="kfab-badge-st kfab-st-done">✓ Meilenstein erreicht</span>'
        : (stState === "current"
          ? '<span class="kfab-badge-st kfab-st-curr">⭐ Aktuelle Station</span>'
          : '<span class="kfab-badge-st kfab-st-open">🎯 Offen · Ziel ' + zahl(selSt.ab) + ' XP</span>');

      var fehlend = Math.max(0, selSt.ab - g.xp);
      var xpHinweis = stState === "done"
        ? 'Meilenstein freigeschaltet (' + zahl(selSt.ab) + ' XP) · Du kannst hier jederzeit weiterüben!'
        : ('Noch ' + zahl(fehlend) + ' Einsatz-XP bis zum Meilenstein „' + selSt.belohnung + '“.');

      var tasksHtml = selTasks.map(function (task, tIdx) {
        var stat = leseSeitenStatus(task, { vorschau: state.vorschau, simPct: state.simPct });
        var info = siteArtInfo(task);
        var active = tIdx === state.activeMissionIdx;
        var href = siteHref(task);
        var isDemo = !task.ordner;
        return '<li class="kfab-task' + (active ? " kfab-task-active" : "") + '" data-kfab-task-row="' + tIdx + '">'
          + '<div class="kfab-task-top">'
          + '<span class="kfab-task-num" aria-hidden="true">' + (tIdx + 1) + '</span>'
          + '<div class="kfab-task-info">'
          + '<div class="kfab-task-title">' + esc(cleanTitle(task)) + '</div>'
          + '<div class="kfab-task-meta">'
          + '<span class="kfab-chip-fach">' + esc(info.icon + " " + fachLabel(task) + " · " + info.label) + '</span>'
          + '<span class="kfab-chip-stat kfab-mstat-' + stat.code + '">' + esc(stat.label) + '</span>'
          + '<span class="kfab-chip-xp">' + esc(info.xp) + '</span>'
          + '</div>'
          + '</div>'
          + '</div>'
          + (isDemo
            ? '<span class="kfab-task-demo">Vorschau-Aufgabe (im Schüler-Login echte Lernseite)</span>'
            : '<a class="kfab-start-btn" href="' + esc(href) + '" data-kfab-start="' + tIdx + '">Aufgaben starten →</a>')
          + '</li>';
      }).join("");

      var detailHtml = '<aside class="kfab-detail" aria-live="polite">'
        + '<div class="kfab-detail-top">'
        + '<div>'
        + '<div class="kfab-st-label">Station ' + selSt.nr + ' von 7 · Wächter: ' + esc(selSt.waechter) + '</div>'
        + '<h3 class="kfab-st-name">' + esc(selSt.name) + '</h3>'
        + '</div>'
        + stateBadge
        + '</div>'
        + '<p class="kfab-story">' + esc(selSt.story) + '</p>'
        + '<div class="kfab-xp-line">' + esc(xpHinweis) + '</div>'
        + (!state.zoomed
          ? '<button type="button" class="kfab-zoom-cta" data-kfab-zoom-in="1">🔍 In Station ' + selSt.nr + ' hineinzoomen</button>'
          : '')
        + (selTasks.length
          ? ('<div class="kfab-tasks-head">'
            + '<h4>Aufgaben an dieser Station (' + selTasks.length + ')</h4>'
            + '<span class="kfab-tasks-xp">Dein Stand: ' + zahl(g.xp) + ' / ' + zahl(insel.zielXp) + ' XP</span>'
            + '</div>'
            + '<ol class="kfab-task-list">' + tasksHtml + '</ol>')
          : ('<div class="kfab-empty-fach">'
            + '<p>' + (insel.fach === "informatik"
              ? "Für deine Klasse sind aktuell keine Informatik-Aufgaben hinterlegt – wechsle zu Winterlichter für Mathematik."
              : "Für deine Klasse sind aktuell keine Mathematik-Aufgaben hinterlegt – wechsle zu Kernel-Kiez für Informatik.") + '</p>'
            + '<button type="button" class="kfab-switch-fach" data-kfab-tab="' + (insel.fach === "informatik" ? "winter" : "kernel") + '">'
            + (insel.fach === "informatik" ? "❄️ Zu Winterlichter (Mathe) wechseln" : "💻 Zu Kernel-Kiez (Informatik) wechseln")
            + '</button></div>'))
        + '</aside>';

      /* 4) Stations-Leiste unten (1-7) */
      var stripHtml = '<div class="kfab-strip" role="list" aria-label="Alle 7 Stationen">'
        + insel.stationen.map(function (st, idx) {
            var s = prog.states[idx];
            var isSel = idx === state.selectedIdx;
            return '<button type="button" class="kfab-sbtn" data-kfab-strip="' + idx + '" data-state="' + s + '" data-selected="' + (isSel ? "true" : "false") + '">'
              + '<b>' + (s === "done" ? "✓ " : "") + st.nr + '</b>'
              + '<span>' + esc(st.name) + '</span>'
              + '</button>';
          }).join("")
        + '</div>';

      bodyHtml = stageHtml + detailHtml + stripHtml;
    }

    var headRight = (!insel.bald ? '<span class="kfab-pill">' + prog.done + '/7 · ' + prog.pct + ' %</span>' : '')
      + (state.isModal ? '<button type="button" class="kfab-close" aria-label="Abenteuer schließen">✕</button>' : '');

    rootEl.innerHTML = '<div class="kfab-dialog' + (state.isModal ? "" : " kfab-embedded") + '" data-kfab-insel="' + esc(insel.id) + '" data-kfab-aka="' + (aka ? "1" : "0") + '">'
      + '<div class="kfab-head">'
      + '<div class="kfab-head-left">'
      + '<h2 class="kfab-title">' + insel.icon + ' ' + esc(insel.name) + '</h2>'
      + '<div class="kfab-sub">' + esc(insel.untertitel) + (state.klasse ? ' · Klasse ' + esc(state.klasse) : '') + '</div>'
      + '</div>'
      + '<div class="kfab-head-right">' + headRight + '</div>'
      + '</div>'
      + vorschauBar
      + (function () {
          if (state.vorschau) return "";
          var seen = false;
          try { seen = localStorage.getItem("kf_ab_onb_v1") === "1"; } catch (e) {}
          if (seen) return "";
          return '<div class="kfab-onb" role="note" aria-label="Kurze Einführung Abenteuer-Modus">'
            + '<div class="kfab-onb-txt"><strong>🗺️ Neu im Abenteuer-Modus?</strong> '
            + '1. Tippe auf eine Station zum Hineinzoomen · 2. Starte Aufgaben direkt von den Pins · 3. Oben wechselst du jederzeit zum Akademiker-Modus.</div>'
            + '<button type="button" class="kfab-onb-btn" data-kfab-onb-ok="1">Verstanden</button>'
            + '</div>';
        })()
      + '<div class="kfab-tabs" role="tablist" aria-label="Inseln wählen">' + tabsHtml + '</div>'
      + '<div class="kfab-body">' + bodyHtml + '</div>'
      + '</div>';

    /* Detail-Bild Fallback bei fehlendem WebP (kein kaputtes <img>!) */
    var dImg = rootEl.querySelector(".kfab-detail-img");
    var dLayer = rootEl.querySelector(".kfab-detail-layer");
    if (dImg && dLayer) {
      var activateFallback = function () {
        dImg.style.display = "none";
        dLayer.classList.add("kfab-use-fallback");
      };
      dImg.addEventListener("error", activateFallback);
      if (dImg.complete && dImg.naturalWidth === 0) activateFallback();
    }

    var onbBtn = rootEl.querySelector("[data-kfab-onb-ok]");
    if (onbBtn) {
      onbBtn.addEventListener("click", function () {
        try { localStorage.setItem("kf_ab_onb_v1", "1"); } catch (e) {}
        var onbEl = rootEl.querySelector(".kfab-onb");
        if (onbEl) onbEl.remove();
      });
    }
    var closeBtn = rootEl.querySelector(".kfab-close");
    if (closeBtn && state.onClose) closeBtn.addEventListener("click", state.onClose);

    Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-tab]"), function (btn) {
      btn.addEventListener("click", function () {
        state.inselId = btn.getAttribute("data-kfab-tab");
        state.selectedIdx = null;
        state.zoomed = false;
        state.activeMissionIdx = 0;
        var p = loadPref();
        if (!getInsel(state.inselId).bald) { p.insel = state.inselId; savePref(p, state.vorschau); }
        renderView();
      });
    });

    function zoomIntoStation(idx) {
      state.selectedIdx = idx;
      state.activeMissionIdx = 0;
      var stage = rootEl.querySelector(".kfab-stage-wrap");
      var islandLayer = rootEl.querySelector(".kfab-island-layer");
      var stObj = !insel.bald && insel.stationen[idx];
      var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!state.zoomed && stage && islandLayer && stObj && !reduced) {
        islandLayer.style.transformOrigin = stObj.x + "% " + stObj.y + "%";
        stage.classList.add("kfab-zooming");
        clearTimeout(zoomTimer);
        zoomTimer = setTimeout(function () {
          state.zoomed = true;
          renderView();
        }, 320);
      } else {
        state.zoomed = true;
        renderView();
      }
    }

    Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-st]"), function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-kfab-st"), 10) || 0;
        zoomIntoStation(idx);
      });
    });

    Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-strip]"), function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-kfab-strip"), 10) || 0;
        if (state.zoomed) {
          state.selectedIdx = idx;
          state.activeMissionIdx = 0;
          renderView();
        } else {
          zoomIntoStation(idx);
        }
      });
    });

    var zoomCta = rootEl.querySelector("[data-kfab-zoom-in]");
    if (zoomCta) {
      zoomCta.addEventListener("click", function () {
        zoomIntoStation(state.selectedIdx);
      });
    }

    var backBtn = rootEl.querySelector("[data-kfab-back]");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        state.zoomed = false;
        renderView();
      });
    }

    Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-mpin]"), function (pin) {
      pin.addEventListener("click", function () {
        var tIdx = parseInt(pin.getAttribute("data-kfab-mpin"), 10) || 0;
        state.activeMissionIdx = tIdx;
        Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-mpin]"), function (pEl) {
          pEl.setAttribute("data-active", pEl === pin ? "true" : "false");
        });
        Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-task-row]"), function (row) {
          var rIdx = parseInt(row.getAttribute("data-kfab-task-row"), 10);
          row.classList.toggle("kfab-task-active", rIdx === tIdx);
          if (rIdx === tIdx) {
            try { row.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
            var a = row.querySelector(".kfab-start-btn");
            if (a) a.focus();
          }
        });
      });
    });

    Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-start]"), function (link) {
      link.addEventListener("click", function (e) {
        var tIdx = parseInt(link.getAttribute("data-kfab-start"), 10) || 0;
        var task = selTasks[tIdx];
        if (task) handleOpenSite(e, task, insel.id, selSt.nr);
      });
    });

    Array.prototype.forEach.call(rootEl.querySelectorAll("[data-kfab-sim]"), function (btn) {
      btn.addEventListener("click", function () {
        state.simPct = parseInt(btn.getAttribute("data-kfab-sim"), 10);
        if (!state.zoomed) state.selectedIdx = null;
        renderView();
      });
    });
  }

  function onKey(e) {
    var tgt = e.target;
    if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.tagName === "SELECT" || tgt.isContentEditable)) return;
    if (e.key === "Escape") {
      if (state.zoomed) {
        e.preventDefault();
        state.zoomed = false;
        renderView();
      } else if (state.isModal && state.onClose) {
        state.onClose();
      }
      return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      var curInsel = getInsel(state.inselId);
      if (!curInsel || curInsel.bald || !curInsel.stationen || !curInsel.stationen.length) return;
      if (!document.body.contains(rootEl)) return;
      var delta = e.key === "ArrowRight" ? 1 : -1;
      var len = curInsel.stationen.length;
      state.selectedIdx = ((state.selectedIdx || 0) + delta + len) % len;
      state.activeMissionIdx = 0;
      e.preventDefault();
      renderView();
      var focusSel = state.zoomed ? "[data-kfab-strip='" + state.selectedIdx + "']" : "[data-kfab-st='" + state.selectedIdx + "']";
      var focusEl = rootEl.querySelector(focusSel);
      if (focusEl) focusEl.focus();
    }
  }
  document.addEventListener("keydown", onKey);
  rootEl._kfabCleanup = function () {
    clearTimeout(zoomTimer);
    document.removeEventListener("keydown", onKey);
  };

  renderView();
  return rootEl;
}

/* ---------- Modal (weiterhin fuer Lehrer-Vorschau aus dem Dashboard) ---------- */
var activeOverlay = null;

function closeModal() {
  if (activeOverlay) {
    if (activeOverlay._kfabCleanup) activeOverlay._kfabCleanup();
    activeOverlay.remove();
    activeOverlay = null;
  }
}

function open(opts) {
  ensureCss();
  closeModal();
  opts = opts || {};
  var ov = document.createElement("div");
  ov.className = "kfab-overlay";
  ov.id = "kfabModal";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", "KlasseFit Abenteuer-Modus");
  activeOverlay = ov;

  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeModal();
  });

  var merged = {};
  for (var k in opts) merged[k] = opts[k];
  merged.isModal = true;
  merged.onClose = closeModal;

  mountAbenteuerView(ov, merged);
  document.body.appendChild(ov);
  var firstBtn = ov.querySelector(".kfab-close") || ov.querySelector("button");
  if (firstBtn) firstBtn.focus();
}

/* ---------- Prominenter Modus-Umschalter oben im Portal (Abenteuer <-> Akademiker) ---------- */
function modusLeiste(opts) {
  ensureCss();
  opts = opts || {};
  var vorschau = !!opts.vorschau;
  var aktiv = getModus({ vorschau: vorschau });

  var bar = document.createElement("div");
  bar.id = "kfabModeBar";
  bar.className = "kfab-modebar";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Lernmodus wählen");

  bar.innerHTML = '<div class="kfab-modebar-grp" role="tablist" aria-label="Portal-Ansicht">'
    + '<button type="button" class="kfab-modebtn" role="tab" data-kfab-mode="abenteuer" aria-selected="' + (aktiv === "abenteuer" ? "true" : "false") + '">'
    + '<span aria-hidden="true">🗺️</span> Abenteuer-Modus</button>'
    + '<button type="button" class="kfab-modebtn" role="tab" data-kfab-mode="akademiker" aria-selected="' + (aktiv === "akademiker" ? "true" : "false") + '">'
    + '<span aria-hidden="true">📘</span> Akademiker-Modus</button>'
    + '</div>'
    + '<div class="kfab-modebar-hint">'
    + (aktiv === "abenteuer"
      ? "Lerne direkt aus den Stationen – oder wechsle jederzeit zur klassischen Themenliste."
      : "Klassische Themenliste aktiv – wechsle jederzeit mit einem Klick in den Abenteuer-Modus.")
    + '</div>';

  Array.prototype.forEach.call(bar.querySelectorAll("[data-kfab-mode]"), function (btn) {
    btn.addEventListener("click", function () {
      var target = btn.getAttribute("data-kfab-mode");
      if (target === aktiv) return;
      setModus(target, { vorschau: vorschau, onChange: opts.onModeChange });
    });
  });

  return bar;
}

/* ---------- Eingebettete Hauptansicht im Portal (Abenteuer-Modus) ---------- */
var activeEmbedded = null;

function portalAnsicht(opts) {
  ensureCss();
  if (activeEmbedded && activeEmbedded._kfabCleanup) {
    activeEmbedded._kfabCleanup();
    activeEmbedded = null;
  }
  var wrap = document.createElement("section");
  wrap.id = "kfabPortalView";
  wrap.className = "kfab-portal-view";
  wrap.setAttribute("aria-label", "Abenteuer-Modus");
  mountAbenteuerView(wrap, opts || {});
  activeEmbedded = wrap;
  return wrap;
}

/* Rueckwaertskompatible Leiste (falls irgendwo noch direkt aufgerufen) */
function portalLeiste(opts) {
  return modusLeiste(opts);
}

/* ---------- Lehrer-Knopf (im Lehrer-Portal ohne Schuelerlogin testbar) ---------- */
function lehrerKnopf(getSeiten) {
  ensureCss();
  var b = document.createElement("button");
  b.type = "button";
  b.id = "kfabLehrerBtn";
  b.className = "kfab-lehrer-btn";
  b.textContent = "🗺️ Abenteuer-Vorschau (Inseln & Zoom testen)";
  b.addEventListener("click", function () {
    var list = typeof getSeiten === "function" ? getSeiten() : [];
    open({ vorschau: true, simPct: 50, seiten: list });
  });
  return b;
}

window.KFAbenteuer = {
  v: 2,
  open: open,
  close: closeModal,
  modusLeiste: modusLeiste,
  portalAnsicht: portalAnsicht,
  portalLeiste: portalLeiste,
  istAbenteuerModus: istAbenteuerModus,
  getModus: getModus,
  setModus: setModus,
  lehrerKnopf: lehrerKnopf,
  inseln: INSELN,
  _t: {
    berechneFortschritt: berechneFortschritt,
    leseGamiStand: leseGamiStand,
    verteileAufgabenAufStationen: verteileAufgabenAufStationen,
    leseSeitenStatus: leseSeitenStatus,
    leseRueckkehrKontext: leseRueckkehrKontext
  }
};
})();
