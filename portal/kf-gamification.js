/* KlasseFit Gamification Stufe 1 (KM-129, 17.12.2026, VORSCHAU – nicht live). Quelle: _lib/kf-gamification.js, Kopie portal/kf-gamification.js.
   Plan: /workspace/klassefit-hosting/gamification-plan.md (freigegeben 16.12.2026).
   - XP NUR für Einsatz: gelöste Aufgabe/Versuch, Fehler verbessert, Lücke geheilt. Nie Extra-XP für „sofort richtig“.
     Wiederholungen zählen kaum (ab der 13. Aufgabe am Tag nur 1 XP), Tagesdeckel 120 XP.
     Fehlversuch +2 nur EINMAL pro Aufgabe: kf-motiv legt ST.fehl[key] nur an, wenn der Schlüssel noch fehlt
     (kf-motiv.js: if(info.key && !ST.fehl[info.key])); Raten derselben Aufgabe bringt also keine weiteren +2.
   - 6 Wappen (Bronze … Supernova). Wappen fallen nie (Tages-Buch eingefroren, Bestwert bleibt). Privat: nur Kind + Lehrkraft, keine Ranglisten.
   - Liest NUR den vorhandenen Motivationsspeicher kf_motiv_v1:<Hash> (kf-motiv.js) – keine bestehenden Schlüssel/IDs/URLs werden verändert.
   - Eigener neuer Schlüssel: kfgm_v1:<Hash> (gleicher Kurz-Hash wie kf-motiv, keine Namen im Schlüssel).
   - Kein Polling. Optionaler Server-Abgleich (gami_save) nur wenn window.KF_GAMI_SYNC gesetzt ist: höchstens alle 10 min + beim Verlassen,
     mit in-flight-Sperre und Backoff. Ohne Backend läuft alles lokal.
   - Nie auf Tests/KAs (window.TEST_CFG / [data-kf-test]). Keine Namen/Codes in Texten oder Logs. */
(function () {
"use strict";
if (window.KFGami) return;
var TEST = !!window.TEST_CFG || !!document.querySelector("[data-kf-test]");
var LOKAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
var DEMO = LOKAL && /[?&]kfgmdemo/.test(location.search);
var BASIS = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^\/]*$/, "") : ""; })();
function j(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
function js(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function fnv(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
function zahl(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }   /* deutsche Tausenderpunkte */
function p2(n) { return ("0" + n).slice(-2); }
function ymd(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
function heute() { return ymd(new Date()); }
function woche(d) { d = d ? new Date(d) : new Date(); d = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); var t = (d.getDay() + 6) % 7; d.setDate(d.getDate() - t + 3);
  var j1 = new Date(d.getFullYear(), 0, 4, 12); return d.getFullYear() + "-W" + p2(1 + Math.round(((d - j1) / 864e5 - 3 + ((j1.getDay() + 6) % 7)) / 7)); }

var SESS = j("tfgs_portal_v1");
var UID = SESS && SESS.benutzer ? fnv(String(SESS.benutzer).toLowerCase()) : "gast";
var LEHRER = !!(SESS && SESS.rolle === "lehrer") && !(window.TFGS_VORSCHAU && window.TFGS_VORSCHAU.an);
var KEY = "kfgm_v1:" + UID;

/* ---------- Regeln ---------- */
var XP = { aufgabe: 5, aufgabeNachVoll: 1, vollAb: 12, versuch: 2, verbessert: 8, luecke: 15, deckel: 120 };
var STUFEN = [
  { id: "bronze", name: "Bronze", ab: 0 },
  { id: "silber", name: "Silber", ab: 800 },
  { id: "gold", name: "Gold", ab: 2400 },      /* ≈ durchschnittlicher Fleiß im Schuljahr: ~3 Tage/Woche × ~20 XP */
  { id: "platin", name: "Platin", ab: 4800 },
  { id: "diamant", name: "Diamant", ab: 8000 },
  { id: "supernova", name: "Supernova", ab: 12000 }
];
var TEMPO = { ruhig: { name: "Ruhig", ziel: 20, info: "Kleines Tagesziel, keine Effekte" }, normal: { name: "Normal", ziel: 40, info: "Ausgewogen" }, stark: { name: "Herausfordernd", ziel: 70, info: "Größeres Tagesziel" } };
var AVATARE = [{ id: "fuchs", name: "Fuchs" }, { id: "roboter", name: "Roboter" }, { id: "astronaut", name: "Astro-Katze" }, { id: "eule", name: "Eule" }];
var THEMEN = ["akademiker"].concat(STUFEN.map(function (s) { return s.id; }));
function bild(id) { return BASIS + "gami/" + id + ".webp"; }

/* ---------- Speicher ---------- */
function leer() { return { v: 1, buch: {}, best: 0, theme: "auto", tempo: "normal", avatar: "fuchs", gezeigt: 0, tresor: { f: [], tv: {} }, sync: 0 }; }
var ST = (function () { var s = j(KEY); if (!s || s.v !== 1) s = leer(); var l = leer(); for (var k in l) if (s[k] == null) s[k] = l[k]; return s; })();
function speichern() { if (TEST || LEHRER) return; js(KEY, ST); }

/* ---------- XP aus dem vorhandenen Motivationsspeicher (nur lesen) ---------- */
function motiv() {
  if (DEMO) return demoMotiv();
  var k = window.KFMotiv && KFMotiv._t && KFMotiv._t.key ? KFMotiv._t.key : "kf_motiv_v1:" + UID;
  return j(k) || { tage: {}, fehl: {} };
}
function tagesXp(m) {
  var tage = {}, d;
  Object.keys(m.tage || {}).forEach(function (t) { var n = +m.tage[t] || 0; tage[t] = (tage[t] || 0) + Math.min(n, XP.vollAb) * XP.aufgabe + Math.max(0, n - XP.vollAb) * XP.aufgabeNachVoll; });
  Object.keys(m.fehl || {}).forEach(function (k) { var f = m.fehl[k]; if (!f || !f.t) return;
    d = ymd(new Date(f.t)); tage[d] = (tage[d] || 0) + XP.versuch;                     /* falscher Versuch zählt als Einsatz */
    if (f.zu) { var dz = ymd(new Date(f.zu)); tage[dz] = (tage[dz] || 0) + (f.zu - f.t >= 20 * 36e5 ? XP.luecke : XP.verbessert); } });
  Object.keys(tage).forEach(function (t) { tage[t] = Math.min(XP.deckel, tage[t]); });
  return tage;
}
/* Tages-Buch: vergangene Tage werden eingefroren (nur nach oben), damit Aufräumen in kf-motiv nie XP wegnimmt. */
function stand() {
  var h = heute(), neu = tagesXp(motiv()), geaendert = false;
  Object.keys(neu).forEach(function (t) { if (t > h) return; if (!(ST.buch[t] >= neu[t])) { ST.buch[t] = neu[t]; geaendert = true; } });
  var summe = 0; Object.keys(ST.buch).forEach(function (t) { summe += +ST.buch[t] || 0; });
  if (summe > ST.best) { ST.best = summe; geaendert = true; }
  if (geaendert) speichern();
  var xp = ST.best, i = 0; while (i + 1 < STUFEN.length && xp >= STUFEN[i + 1].ab) i++;
  var naechste = STUFEN[i + 1] || null, st = STUFEN[i];
  var tempo = TEMPO[ST.tempo] || TEMPO.normal;
  return { xp: xp, stufe: st, index: i, naechste: naechste, anteil: naechste ? (xp - st.ab) / (naechste.ab - st.ab) : 1,
    heute: Math.min(XP.deckel, ST.buch[h] || 0), ziel: tempo.ziel, deckel: XP.deckel, tempo: ST.tempo };
}
function themeAktiv(s) { s = s || stand(); var t = ST.theme; if (t === "auto" || !t) return s.stufe.id;
  if (t === "akademiker") return t; var idx = STUFEN.map(function (x) { return x.id; }).indexOf(t); return idx >= 0 && idx <= s.index ? t : s.stufe.id; }

/* ---------- Tresor-Codes: Klasse erreicht am Beamer eine Wochenetappe -> Lehrkraft zeigt den Code -> jedes Kind kann ihn im Tresor eingeben.
   Belohnung NUR kosmetisch (Tresor-Sterne, ab 3 Sternen ein Glanzrahmen ums Wappen), keine XP – daher kein Geheimnis nötig. ---------- */
var ALPHA = "ACDEFHJKLMNPRTUVWXY34679";
function tresorCode(wk, etappe) { var h = parseInt(fnv("kfgm-tresor|" + wk + "|" + etappe), 36), s = ""; for (var i = 0; i < 4; i++) { s += ALPHA[h % ALPHA.length]; h = Math.floor(h / ALPHA.length); } return "KF-" + s; }
function vorwoche(wk) { var d = new Date(); d.setDate(d.getDate() - 7); return woche(d); }
function tresorPruefen(eingabe) {
  var h = heute(); ST.tresor.tv = ST.tresor.tv || {}; if (ST.tresor.tv.d !== h) ST.tresor.tv = { d: h, n: 0 };
  if (ST.tresor.tv.n >= 6) return { ok: false, msg: "Für heute genug probiert – morgen wieder." };
  ST.tresor.tv.n++; speichern();
  var c = String(eingabe || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (c.indexOf("KF") === 0) c = c.slice(2); c = "KF-" + c;
  var wks = [woche(), vorwoche()];
  for (var w = 0; w < wks.length; w++) for (var e = 1; e <= 3; e++) if (tresorCode(wks[w], e) === c) {
    var id = wks[w] + ":" + e; if (ST.tresor.f.indexOf(id) >= 0) return { ok: false, msg: "Diesen Tresor hast du schon geöffnet." };
    ST.tresor.f.push(id); speichern(); return { ok: true, msg: "Tresor geöffnet! ⭐ Tresor-Stern " + ST.tresor.f.length + (ST.tresor.f.length === 3 ? " – dein Wappen glänzt jetzt!" : "") };
  }
  return { ok: false, msg: "Der Code passt nicht. Schau nochmal an die Tafel." };
}

/* ---------- Darstellung ---------- */
function wappenImg(id, cls, alt) { return '<img class="' + (cls || "kfgm-wappen") + '" src="' + bild(id) + '" alt="' + esc(alt || "") + '" width="512" height="512" decoding="async">'; }
function balken(anteil, label) { var p = Math.max(0, Math.min(1, anteil)) * 100;
  return '<div class="kfgm-balken" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p) + '" aria-label="' + esc(label) + '"><i style="width:' + p.toFixed(1) + '%"></i></div>'; }
function karteHtml(s) {
  var aka = themeAktiv(s) === "akademiker", rest = s.naechste ? s.naechste.ab - s.xp : 0, glanz = ST.tresor.f.length >= 3;
  var kopf = aka
    ? '<div class="kfgm-aka-stufe" aria-hidden="true">' + (s.index + 1) + '<small>/6</small></div>'
    : '<div class="kfgm-wappen-rahmen' + (glanz ? " kfgm-glanz" : "") + '">' + wappenImg(s.stufe.id, "kfgm-wappen", "Wappen " + s.stufe.name) + '</div>';
  return '<div class="kfgm-karte-innen">' + kopf +
    '<div class="kfgm-info"><div class="kfgm-titel">' + (aka ? "Stufe " + (s.index + 1) + " von 6 · " : "Dein Wappen: ") + '<b>' + esc(s.stufe.name) + '</b></div>' +
    '<div class="kfgm-zeile"><span class="kfgm-xp">' + zahl(s.xp) + ' XP</span>' + (s.naechste ? '<span>noch ' + zahl(rest) + ' XP bis ' + esc(s.naechste.name) + '</span>' : '<span>Höchste Stufe erreicht!</span>') + '</div>' +
    balken(s.anteil, "Fortschritt zum nächsten Wappen") +
    '<div class="kfgm-zeile kfgm-heute"><span>Heute ' + zahl(s.heute) + ' / ' + zahl(s.ziel) + ' XP' + (s.heute >= s.ziel ? " ✅" : "") + '</span></div>' +
    balken(s.heute / s.ziel, "Tagesziel") +
    '<div class="kfgm-tempo"><span class="kfgm-tag">Tempo: ' + esc((TEMPO[s.tempo] || TEMPO.normal).name) + '</span></div></div>' +
    (aka || ST.avatar === "kein" ? "" : '<img class="kfgm-avatar" src="' + bild(ST.avatar) + '" alt="" width="512" height="512" decoding="async">') + '</div>';
}
function portalKarte() {
  css(); var s = stand(), b = document.createElement("button");
  b.type = "button"; b.id = "kfgmKarte"; b.className = "kfgm-root kfgm-karte"; b.setAttribute("data-kfgm-theme", themeAktiv(s));
  b.setAttribute("aria-label", "Mein Wappen und XP – Einstellungen öffnen");
  b.innerHTML = karteHtml(s) + '<span class="kfgm-mehr">Wappen, Farben & Tresor ›</span>';
  b.addEventListener("click", panel); setTimeout(feierPruefen, 400); return b;
}
function auffrischen() { var k = document.getElementById("kfgmKarte"); if (k) k.replaceWith(portalKarte()); }

function panelHtml() {
  var s = stand(), th = themeAktiv(s);
  var stufen = STUFEN.map(function (x, i) { var frei = i <= s.index;
    return '<li class="kfgm-lk' + (frei ? "" : " kfgm-zu") + (i === s.index ? " kfgm-jetzt" : "") + '"><div class="kfgm-lk-bild">' + wappenImg(x.id, "kfgm-wappen-klein", frei ? "" : "noch gesperrt") + (frei ? "" : '<span class="kfgm-schloss" aria-hidden="true">🔒</span>') + '</div><b>' + esc(x.name) + '</b><small>ab ' + zahl(x.ab) + ' XP</small></li>'; }).join("");
  var themen = THEMEN.map(function (t) { var idx = STUFEN.map(function (x) { return x.id; }).indexOf(t), frei = t === "akademiker" || idx <= s.index;
    var name = t === "akademiker" ? "Akademiker (schlicht)" : STUFEN[idx].name;
    if (!frei) name += " (ab " + zahl(STUFEN[idx].ab) + " XP)";
    return '<label class="kfgm-chip' + (frei ? "" : " kfgm-chip-zu") + '"><input type="radio" name="kfgmTheme" value="' + t + '"' + (th === t && ST.theme !== "auto" ? " checked" : "") + (frei ? "" : " disabled") + '><span data-kfgm-swatch="' + t + '"></span>' + esc(name) + (frei ? "" : ' <span aria-label="noch gesperrt">🔒</span>') + '</label>'; }).join("");
  var tempi = Object.keys(TEMPO).map(function (t) { return '<label class="kfgm-chip"><input type="radio" name="kfgmTempo" value="' + t + '"' + (ST.tempo === t ? " checked" : "") + '>' + esc(TEMPO[t].name) + ' <small>(' + TEMPO[t].ziel + ' XP/Tag)</small></label>'; }).join("");
  var avs = AVATARE.map(function (a) { return '<label class="kfgm-av"><input type="radio" name="kfgmAvatar" value="' + a.id + '"' + (ST.avatar === a.id ? " checked" : "") + '><span class="kfgm-av-karte"><img src="' + bild(a.id) + '" alt="" loading="lazy" width="512" height="512"></span><b>' + esc(a.name) + '</b></label>'; }).join("") +
    '<label class="kfgm-av"><input type="radio" name="kfgmAvatar" value="kein"' + (ST.avatar === "kein" ? " checked" : "") + '><span class="kfgm-av-karte kfgm-av-kein"><span aria-hidden="true">∅</span></span><b>Kein Begleiter</b></label>';
  var sterne = ST.tresor.f.length;
  return '<div class="kfgm-panel-kopf"><h2>Mein Wappen</h2><button type="button" class="kfgm-zu-btn" data-kfgm="zu" aria-label="Schließen">✕</button></div>' +
    '<div class="kfgm-root kfgm-karte kfgm-karte-gross" data-kfgm-theme="' + th + '">' + karteHtml(s) + '</div>' +
    '<section><h3>Alle Wappen</h3><ul class="kfgm-lks">' + stufen + '</ul><p class="kfgm-hinweis">Dein Wappen fällt nie wieder zurück. Nur du und deine Lehrkraft sehen es – es gibt keine Rangliste.</p></section>' +
    '<section><h3>So sammelst du XP</h3><ul class="kfgm-regeln"><li>Aufgabe bearbeitet: <b>+' + XP.aufgabe + '</b> (ab der ' + (XP.vollAb + 1) + '. am Tag +' + XP.aufgabeNachVoll + ')</li><li>Falscher Versuch – du hast es probiert: <b>+' + XP.versuch + '</b> (einmal pro Aufgabe)</li><li>Fehler verbessert: <b>+' + XP.verbessert + '</b></li><li>Wissenslücke geschlossen (später richtig): <b>+' + XP.luecke + '</b></li></ul><p class="kfgm-hinweis kfgm-limit">Höchstens ' + XP.deckel + ' XP pro Tag – lieber regelmäßig ein bisschen.</p></section>' +
    '<section><h3>Farben</h3><div class="kfgm-chips"><label class="kfgm-chip"><input type="radio" name="kfgmTheme" value="auto"' + (ST.theme === "auto" ? " checked" : "") + '>Automatisch (mein Wappen)</label>' + themen + '</div></section>' +
    '<section><h3>Tempo</h3><div class="kfgm-chips">' + tempi + '</div></section>' +
    '<section><h3>Begleiter</h3><div class="kfgm-avs">' + avs + '</div></section>' +
    '<section><h3>Tresor</h3><p class="kfgm-hinweis">Schafft deine Klasse eine Wochenetappe, zeigt deine Lehrkraft am Beamer einen Tresor-Code.</p><form class="kfgm-tresor" data-kfgm="tresor"><input name="c" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KF-…" aria-label="Tresor-Code"><button type="submit">Öffnen</button></form><p class="kfgm-tresor-msg" role="status"></p><p class="kfgm-sterne">' + (sterne ? new Array(sterne + 1).join("⭐") + " " + sterne + " Tresor-Stern" + (sterne > 1 ? "e" : "") : "Noch kein Tresor-Stern") + '</p></section>';
}
function panel() {
  if (TEST) return; css(); var alt = document.getElementById("kfgmPanel"); if (alt) alt.remove();
  var p = document.createElement("div"); p.id = "kfgmPanel"; p.className = "kfgm-overlay"; p.setAttribute("role", "dialog"); p.setAttribute("aria-modal", "true"); p.setAttribute("aria-label", "Mein Wappen");
  p.innerHTML = '<div class="kfgm-panel">' + panelHtml() + '</div>'; document.body.appendChild(p);
  function zu() { p.remove(); document.removeEventListener("keydown", taste); auffrischen(); }
  function taste(e) { if (e.key === "Escape") zu(); }
  document.addEventListener("keydown", taste);
  p.addEventListener("click", function (e) { if (e.target === p || (e.target.closest && e.target.closest('[data-kfgm="zu"]'))) zu(); });
  p.addEventListener("change", function (e) { var x = e.target; if (!x || !x.name) return;
    if (x.name === "kfgmTheme") ST.theme = x.value; else if (x.name === "kfgmTempo") ST.tempo = x.value; else if (x.name === "kfgmAvatar") ST.avatar = x.value; else return;
    speichern(); var g = p.querySelector(".kfgm-karte-gross"); if (g) { var s = stand(); g.setAttribute("data-kfgm-theme", themeAktiv(s)); g.innerHTML = karteHtml(s); } });
  p.querySelector('[data-kfgm="tresor"]').addEventListener("submit", function (e) { e.preventDefault(); var r = tresorPruefen(this.c.value), m = p.querySelector(".kfgm-tresor-msg");
    m.textContent = r.msg; m.className = "kfgm-tresor-msg " + (r.ok ? "kfgm-ok" : "kfgm-nein"); if (r.ok) { this.c.value = ""; var st = p.querySelector(".kfgm-sterne"); if (st) st.textContent = new Array(ST.tresor.f.length + 1).join("⭐") + " " + ST.tresor.f.length + (ST.tresor.f.length > 1 ? " Tresor-Sterne" : " Tresor-Stern"); } });
  var f = p.querySelector(".kfgm-zu-btn"); if (f) f.focus();
}

/* ---------- Erfolgskarte beim Aufstieg (genau 1×, nicht in Ruhig/Akademiker mit Effekten) ---------- */
function feierPruefen() {
  if (TEST || LEHRER) return; var s = stand();
  if (!ST.gezeigt) { ST.gezeigt = s.index + 1; speichern(); return; }   /* Erststart: kein nachträgliches Feiern */
  if (s.index + 1 <= ST.gezeigt) return; ST.gezeigt = s.index + 1; speichern();
  var ruhig = ST.tempo === "ruhig" || themeAktiv(s) === "akademiker";
  var d = document.createElement("div"); d.className = "kfgm-overlay kfgm-feier-o"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Neues Wappen");
  d.innerHTML = '<div class="kfgm-root kfgm-erfolg' + (ruhig ? " kfgm-ruhig" : "") + '" data-kfgm-theme="' + themeAktiv(s) + '"><div class="kfgm-erfolg-innen">' + (ruhig ? "" : wappenImg(s.stufe.id, "kfgm-erfolg-wappen", "")) +
    '<div><p class="kfgm-erfolg-klein kfgm-erfolg-schwelle"><span>Ab ' + zahl(s.stufe.ab) + ' XP freigeschaltet</span><br><span>aktuell ' + zahl(s.xp) + ' XP</span></p><p class="kfgm-erfolg-klein">Gesammelt durch deinen Einsatz.</p>' +
    '<button type="button" class="kfgm-ok-btn">Weiter</button></div></div></div>';
  document.body.appendChild(d); var b = d.querySelector(".kfgm-ok-btn"); b.focus();
  d.addEventListener("click", function (e) { if (e.target === d || e.target === b) d.remove(); });
  if (!ruhig && window.KFMotiv && KFMotiv.konfetti) try { KFMotiv.konfetti(); } catch (e) {}
}

/* ---------- Lehrkraft: Link zur Beamer-Ansicht (Klassen-Wappen, anonyme Summe) ---------- */
function lehrerLink(klasse) {
  css(); var a = document.createElement("a"); a.className = "kfgm-lehrer-link"; a.target = "_blank"; a.rel = "noopener";
  a.href = BASIS + "klassen-wappen.html" + (klasse ? "?klasse=" + encodeURIComponent(klasse) : ""); a.innerHTML = wappenImg("klassenwappen", "kfgm-mini", "") + '<span>📽️ Klassen-Wappen am Beamer' + (klasse ? " (" + esc(klasse) + ")" : "") + '</span>'; return a;
}

/* ---------- Optionaler Server-Abgleich (aus, bis das Backend gami_save hat; siehe backend-entwurf) ---------- */
var SYNC = { busy: false, warte: 0, fehler: 0 };
function sync(force) {
  var P = window.KF_GAMI_SYNC; if (!P || !P.api || TEST || LEHRER || !SESS || !SESS.token || SYNC.busy) return;
  var jetzt = Date.now(); if (!force && (jetzt - (ST.sync || 0) < 6e5 || jetzt < SYNC.warte)) return;   /* höchstens alle 10 min */
  var s = stand(); SYNC.busy = true;
  fetch(P.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, keepalive: !!force, body: JSON.stringify(syncDaten()) })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (a) { if (!a || a.ok !== true) throw 0;   /* Server antwortet auch bei Ablehnung mit HTTP 200 + {ok:false} */
      if (a.gedrosselt) { SYNC.warte = Date.now() + 12e4; return; }   /* Server-Ratenlimit: in 2 min erneut, kein Fehler */
      ST.sync = Date.now(); SYNC.fehler = 0; speichern(); })
    .catch(function () { SYNC.fehler++; SYNC.warte = Date.now() + Math.min(36e5, 6e5 * Math.pow(2, SYNC.fehler)); })
    .then(function () { SYNC.busy = false; });
}
/* Nutzdaten von gami_save (Vertrag mit portal.gs gamiSave_): nur Zahlen/Auswahlwerte, nie Name/Benutzer (Konto kommt aus der Sitzung). */
function syncDaten() { var s = stand();
  return { action: "gami_save", token: SESS.token, xp: Math.round(s.xp), stufe: s.stufe.id, woche: woche(), xp_woche: Math.round(wocheXp()),
    begleiter: ST.avatar === "kein" || AVATARE.some(function (a) { return a.id === ST.avatar; }) ? ST.avatar : "fuchs",
    theme: ST.theme === "auto" || THEMEN.indexOf(ST.theme) >= 0 ? ST.theme : "auto", tempo: TEMPO[ST.tempo] ? ST.tempo : "normal",
    tresor: Math.min(300, (ST.tresor && ST.tresor.f || []).length) }; }
function wocheXp() { var wk = woche(), n = 0; Object.keys(ST.buch).forEach(function (t) { if (woche(new Date(t + "T12:00:00")) === wk) n += ST.buch[t]; }); return n; }
document.addEventListener("visibilitychange", function () { if (document.hidden) sync(true); });

/* ---------- Demo (nur localhost + ?kfgmdemo=<xp>) – erfundene Daten, keine Schülerdaten ---------- */
function demoMotiv() {
  var m = /[?&]kfgmdemo=(\d+)/.exec(location.search), ziel = m ? +m[1] : 3100, tage = {}, fehl = {}, d = new Date(), i = 0, summe = 0;
  while (summe < ziel && i < 400) { var t = ymd(d), n = i === 0 ? 4 : 6 + (i % 5); tage[t] = n; summe += Math.min(120, Math.min(n, 12) * 5 + Math.max(0, n - 12)); d.setDate(d.getDate() - (i % 3 === 2 ? 2 : 1)); i++; }
  return { tage: tage, fehl: fehl };
}

/* ---------- CSS ---------- */
function css() { if (document.getElementById("kfgmCss") || document.querySelector('link[href*="portal-bundle.css"]')) return; var l = document.createElement("link"); l.id = "kfgmCss"; l.rel = "stylesheet"; l.href = BASIS + "kf-gamification.css?v=20261217s1"; document.head.appendChild(l); }

/* Start-Abgleich nur bei eingeschaltetem Schalter (einmal je Seitenaufruf, durch 10-min-Sperre in sync() begrenzt). */
if (window.KF_GAMI_SYNC && window.KF_GAMI_SYNC.api) setTimeout(function () { sync(false); }, 2500);
window.KFGami = { v: 1, stand: stand, portalKarte: portalKarte, panel: panel, lehrerLink: lehrerLink, sync: sync, tresorCode: tresorCode, woche: woche, stufen: STUFEN, bild: bild, zahl: zahl,
  _t: { syncDaten: syncDaten, tagesXp: tagesXp, XP: XP, key: KEY, tresorPruefen: tresorPruefen, themeAktiv: themeAktiv, feier: feierPruefen } };
})();
