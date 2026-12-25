/* === config.js === */
/* Adresse der Apps-Script-Web-App "Schüler-Portal" (forbisk@gmail.com), endet auf /exec.
   Leer = Portal noch nicht eingerichtet (zeigt einen Hinweis). Eingetragen am 25.10.2026 nach der Bereitstellung. */
window.PORTAL_API = 'https://script.google.com/macros/s/AKfycbxqHjPyJR4CM8LIGLWnROgLTlNUCUy0-FTChC4f062rOlhnhSCx_S8UXwBwfBO7Iwnl/exec';

/* Kopplung "Karte erst nach Freischaltung durch die Lehrkraft": Schüler sehen die Karte nur, wenn der Test im Selbstlern-Backend
   (Aktion testStatus) freigeschaltet ist (Lehrer-Ansicht der Seite -> „Jetzt freischalten“). Lehrkräfte sehen sie immer. Keine Geheimnisse hier. */
window.PORTAL_KOPPLUNG = {
  "mathe10-testberichtigung-aehnlichkeit": {
    url: 'https://script.google.com/macros/s/AKfycbw9iDp8f4R9eOdrTF2CfHNlv3Xn_u7IjPZUO904wGawIZZGin3M7jXTDHjktZTU3tYTDQ/exec',
    testId: 'mathe10a-testberichtigung-aehnlichkeit'
  }
};

/* Geteilte Geräte: Seiten-Sitzungen beim Abmelden/Kontowechsel beenden (siehe geraet.js). Synchron, vor portal.js. */
document.write('<script src="geraet.js"><\/script>');

/* Selbstlern-Backend Mathe 10a (Fragen/Antworten zu Aufgaben): Hinweis „Neue Antwort von Herrn Kurlavičius“ (antworten.js). Keine Geheimnisse hier. */
window.PORTAL_SL_API = 'https://script.google.com/macros/s/AKfycbw9iDp8f4R9eOdrTF2CfHNlv3Xn_u7IjPZUO904wGawIZZGin3M7jXTDHjktZTU3tYTDQ/exec';
/* 13.12.2026 (KI-Entwürfe mit Freigabe): Fragen der Mathe-9-Gymnasium-Seite (eigenes Backend) im Tab „Fragen“ und in der 🔔-Glocke. */
window.PORTAL_G9_API = 'https://script.google.com/macros/s/AKfycbxB_XsP5YEfFykVwR66JXpBjcL2nddf4BLE8evcfFqFkN5nFkozvof_7Lq-foTOa9KM/exec';

;
/* === meldungen.js === */
/* Portal-Tab „Meldungen“: ALLE ⚑-Fehlermeldungen aus allen Quellen, alte wie neue, jeder Status, nach Aufgabe gruppiert.
   Quellen (18.11.2026):
   1) Selbstlern-Backend, Blatt „Meldungen“ (Prüfungsfit, Mathe-10-Selbstlernseiten): listReports / setReportStatus (Portal-Token = SSO).
   2) Portal-Backend, Blatt „Ereignisse“ (Thema "meldung": Tests, Selbstarbeit, Missionen):
      ab portal-8a admin_meldungen (alle, mit Status) / admin_meldung_status; ältere Backends: admin_hinweise (letzte 14 Tage, ohne Status).
   3) Portal-Backend „Meine Lücken“ (Blatt LueckenMeldungen): admin_luecken / admin_luecken_meldung.
   Passwort-Formular nur als Fallback ohne Portal-Sitzung (nur Quelle 1). Alle Texte nur als textContent. */
(function () {
  var URL = "https://script.google.com/macros/s/AKfycbw9iDp8f4R9eOdrTF2CfHNlv3Xn_u7IjPZUO904wGawIZZGin3M7jXTDHjktZTU3tYTDQ/exec";
  if (window.PF_REPORT_API) URL = window.PF_REPORT_API;
  if (window.PORTAL_SL_API) URL = window.PORTAL_SL_API;
  var M = { mode: "", ptoken: "", pw: "", list: null, err: "", busy: false, open: "", auto: false, src: {}, filt: "", res: {}, pst: false, ctx: null };
  var ST = { "new": "neu", confirmed: "bestätigt", rejected: "abgelehnt", fixed: "behoben" };
  var LK = { neu: "new", "bestätigt": "confirmed", abgelehnt: "rejected", behoben: "fixed" }, LK2 = { "new": "neu", confirmed: "bestätigt", rejected: "abgelehnt", fixed: "behoben" };
  var QN = { sl: "Prüfungsfit/Selbstlernen", portal: "Tests/Selbstarbeit/Missionen", luecken: "Meine Lücken" };
  function api(o) { return fetch(URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(o), redirect: "follow" }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: "Keine Verbindung." }; }); }
  function auth(extra) {
    var o = {}; Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
    if (M.mode === "ptoken" && M.ptoken) o.ptoken = M.ptoken;
    else if (M.pw) o.pw = M.pw;
    return o;
  }
  function papi(o) { var c = M.ctx; if (!c || !c.api || M.mode !== "ptoken") return Promise.resolve({ ok: false, error: "ohne Portal-Sitzung" }); o.token = M.ptoken; return c.api(o); }
  function ms(v) { if (typeof v === "number") return v; var t = Date.parse(v); return isFinite(t) ? t : 0; }
  function istTestSeite(s) { return /(^|-)(test|probetest|probe-ka|ka\d+|nachschreiben)(-|$)/.test(String(s || "")); }
  /* ---- Normalisieren: {uid, q, id, gk, gt, z, grund, kommentar, antwort, erwartet, status, test, klasse, name, info, seite, raw} ---- */
  function vonSL(r) {
    var pf = /^pf:/.test(String(r.task_id || ""));
    return { uid: "sl:" + r.report_id, q: "sl", id: r.report_id, gk: "sl:" + r.task_id, gt: (pf ? "Prüfungsfit · Aufgabe " + String(r.task_id).replace(/^pf:/, "") : String(r.task_id || "")),
      z: ms(r.created_at), grund: r.reason, kommentar: r.comment, antwort: r.given_answer, erwartet: r.expected_answer, status: ST[r.status] ? r.status : "new",
      test: r.test_status === "running" ? "running" : r.test_status === "finished" ? "finished" : "", klasse: r.class_code || "", name: "",
      info: (r.mode || "") + (r.task_variant ? " · Variante " + r.task_variant : "") + (r.seed != null && r.seed !== "" ? " / Seed " + r.seed : "") + (r.test_attempt_id ? " · Versuch " + r.test_attempt_id : ""),
      seite: pf ? "pruefungsfit-mathe" : "", link: taskUrl(r), raw: r };
  }
  function vonPortal(m, mitStatus) {
    var seite = String(m.seite || ""), item = String(m.item || ""), test = (m.art ? m.art === "test" : istTestSeite(seite));
    return { uid: "p:" + (m.id || m.rid || (seite + item + m.z + m.benutzer)), q: "portal", id: m.id || m.rid || "", gk: "p:" + seite + "|" + item, gt: String(m.titel || seite) + " · " + (item.indexOf(":") >= 0 ? item.slice(item.indexOf(":") + 1) : item),
      z: +m.z || 0, grund: m.grund, kommentar: m.kommentar, antwort: m.antwort || "", erwartet: "", status: mitStatus && ST[m.status] ? m.status : "new",
      test: test ? "running" : "", klasse: m.klasse || "", name: m.name || "", info: String(m.titel || seite), seite: seite, link: "", raw: m, ohneStatus: !mitStatus };
  }
  function vonLuecken(m) {
    var st = LK[m.status] || (m.status === "test" ? "test" : "new");
    return { uid: "lk:" + m.id, q: "luecken", id: m.id, gk: "lk:" + m.aufgabe, gt: "Meine Lücken · " + String(m.aufgabe || "").replace(/^lk:/, ""), z: +m.zeit || 0, grund: m.grund, kommentar: m.kommentar,
      antwort: m.antwort, erwartet: m.erwartet, status: st, test: "", klasse: "", name: "", info: "Lücken" + (m.seed ? " · Seed " + m.seed : ""), seite: "mathe10-luecken", link: "", raw: m };
  }
  function load(rr) {
    M.busy = true; M.err = ""; rr();
    var a = api(auth({ action: "listReports" }));
    var b = M.mode === "ptoken" ? papi({ action: "admin_meldungen" }).then(function (r) {
      if (r && r.ok) return { r: r, status: !!r.status };
      return papi({ action: "admin_hinweise", frisch: true }).then(function (r2) { return { r: r2, status: false }; });
    }) : Promise.resolve(null);
    var c = M.mode === "ptoken" ? papi({ action: "admin_luecken" }) : Promise.resolve(null);
    Promise.all([a, b, c]).then(function (x) {
      M.busy = false; var l = [], src = {};
      var r = x[0];
      if (r && r.ok) { (r.reports || []).forEach(function (y) { l.push(vonSL(y)); }); src.sl = { ok: true, n: (r.reports || []).length }; }
      else {
        var e = (r && r.error) || "Fehler";
        if (M.mode === "pw" && /berechtigt/.test(e)) { M.pw = ""; }
        if (M.mode === "ptoken" && /berechtigt|unbekannte/.test(e)) e = "Selbstlern-Backend: Portal-Sitzung nicht freigeschaltet";
        src.sl = { ok: false, err: e };
      }
      if (x[1]) {
        var pr = x[1].r;
        if (pr && pr.ok) { (pr.meldungen || []).forEach(function (y) { l.push(vonPortal(y, x[1].status)); }); src.portal = { ok: true, n: (pr.meldungen || []).length, alt: !x[1].status }; M.pst = x[1].status; }
        else src.portal = { ok: false, err: (pr && pr.error) || "Fehler" };
      }
      if (x[2]) {
        if (x[2].ok) { (x[2].meldungen || []).forEach(function (y) { l.push(vonLuecken(y)); }); src.luecken = { ok: true, n: (x[2].meldungen || []).length }; }
        else src.luecken = { ok: false, err: x[2].error || "Fehler" };
      }
      M.src = src;
      var irgendwas = Object.keys(src).some(function (k) { return src[k].ok; });
      if (irgendwas) M.list = l.sort(function (p, q) { return q.z - p.z; });
      else { M.list = null; M.err = Object.keys(src).map(function (k) { return QN[k] + ": " + src[k].err; }).join(" · ") || "Fehler"; if (M.mode === "pw") M.auto = false; }
      rr();
    });
  }
  function setSt(items, st, rr) {
    var sl = [], po = [], lk = [];
    items.forEach(function (m) { if (m.q === "sl") sl.push(m.id); else if (m.q === "portal" && M.pst && m.id) po.push(m.id); else if (m.q === "luecken") lk.push(m.id); });
    var jobs = [];
    if (sl.length) jobs.push(api(auth({ action: "setReportStatus", ids: sl, status: st })).then(function (r) { return [r, sl, "sl"]; }));
    if (po.length) jobs.push(papi({ action: "admin_meldung_status", ids: po, status: st }).then(function (r) { return [r, po, "portal"]; }));
    lk.forEach(function (id) { jobs.push(papi({ action: "admin_luecken_meldung", id: id, status: LK2[st] }).then(function (r) { return [r, [id], "luecken"]; })); });
    if (!jobs.length) return;
    Promise.all(jobs).then(function (res) {
      M.err = "";
      res.forEach(function (x) { if (x[0] && x[0].ok) M.list.forEach(function (m) { if (m.q === x[2] && x[1].indexOf(m.id) >= 0) m.status = st; }); else M.err = (x[0] && x[0].error) || "Status nicht gespeichert"; });
      rr();
    });
  }
  function taskUrl(r) { var t = String(r.task_id).replace(/^pf:/, ""); return "../pruefungsfit-mathe/#/rv/" + encodeURIComponent(t) + "/" + encodeURIComponent(r.seed) + (/^test/.test(r.task_variant) ? "/t" : ""); }
  /* Aufgabentext + Sprunglink der Portal-Seiten (gleiche Auflösung wie die Glocke) */
  function aufl(m, rr) {
    var G = window.PortalGlocke; if (m.q !== "portal" || !G || !G._aufloesen) return null;
    var k = m.seite + "|" + m.raw.item; if (M.res[k] && M.res[k].fertig) return M.res[k];
    if (!M.res[k]) {
      var p = { item: m.raw.item, seite: m.seite }; M.res[k] = G._aufloesen(p, null);
      if (G._daten && /^[a-z0-9][a-z0-9\-]*$/.test(m.seite)) G._daten(m.seite).then(function (D) { var x = D ? G._aufloesen(p, D) : M.res[k]; x.fertig = true; M.res[k] = x; rr(); });
      else M.res[k].fertig = true;
    }
    return M.res[k];
  }
  function reset() { M.mode = ""; M.ptoken = ""; M.pw = ""; M.list = null; M.err = ""; M.busy = false; M.open = ""; M.auto = false; M.src = {}; M.pst = false; }
  function fdt(z) { return z ? new Date(z).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }) : "–"; }
  window.PortalMeldungen = { state: M, reset: reset, taskUrl: taskUrl, view: function (h, rr, ctx) {
    ctx = ctx || {}; M.ctx = ctx;
    var sess = ctx.sess ? ctx.sess() : null;
    var tok = ctx.token ? ctx.token() : "";
    var portalLehrer = !!(sess && sess.rolle === "lehrer" && tok);

    if (portalLehrer) {
      if (M.mode !== "ptoken" || M.ptoken !== tok) {
        M.mode = "ptoken"; M.ptoken = tok; M.pw = ""; M.list = null; M.err = ""; M.auto = false;
      }
      if (!M.list && !M.busy && !M.auto) { M.auto = true; load(rr); }
    } else if (!M.pw) {
      M.mode = "pw";
      var inp = h("input", { type: "password", placeholder: "Lehrer-Passwort Selbstlernen", autocomplete: "off" });
      return h("form", { class: "glass", style: "padding:16px", onsubmit: function (e) { e.preventDefault(); M.pw = inp.value; M.mode = "pw"; M.list = null; M.auto = false; load(rr); } },
        h("p", { text: "Ohne Portal-Anmeldung lassen sich nur die Prüfungsfit-/Selbstlern-Meldungen laden. Bitte einmal das Lehrer-Passwort eingeben (wird nicht gespeichert)." }), inp, h("button", { class: "btn small", type: "submit", text: "Laden" }), M.err ? h("p", { class: "muted", text: M.err }) : null);
    } else {
      M.mode = "pw";
      if (!M.list && !M.busy && !M.auto) { M.auto = true; load(rr); }
    }

    if (!M.list) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: M.busy ? "Lädt …" : (M.err || "Keine Daten.") }),
      !M.busy && M.mode === "ptoken" ? h("button", { class: "btn ghost small", type: "button", text: "↻ Erneut laden", onclick: function () { load(rr); } }) : null);
    var list = M.list.filter(function (m) { return !M.filt || (M.filt === "offen" ? m.status === "new" : m.status === M.filt); });
    var g = {}, gt = {}; list.forEach(function (r) { (g[r.gk] = g[r.gk] || []).push(r); gt[r.gk] = r.gt; });
    var keys = Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length || g[b][0].z - g[a][0].z || (a < b ? -1 : 1); });
    var quellen = Object.keys(M.src).map(function (k) { var s = M.src[k]; return QN[k] + ": " + (s.ok ? s.n + (s.alt ? " (nur 14 Tage)" : "") : "⚠ " + s.err); }).join(" · ");
    var filt = [["", "Alle"], ["offen", "offen"], ["confirmed", "bestätigt"], ["rejected", "abgelehnt"], ["fixed", "behoben"]].map(function (f) {
      var n = f[0] === "" ? M.list.length : M.list.filter(function (m) { return f[0] === "offen" ? m.status === "new" : m.status === f[0]; }).length;
      return h("button", { class: "btn small" + (M.filt === f[0] ? "" : " ghost"), type: "button", text: f[1] + " (" + n + ")", onclick: function () { M.filt = f[0]; rr(); } }); });
    var top = h("div", { class: "glass", style: "padding:10px 14px" },
      h("div", { style: "display:flex;gap:10px;align-items:center;flex-wrap:wrap" }, h("b", { text: list.length + " Meldungen · " + keys.length + " Aufgaben" }),
        h("button", { class: "btn ghost small", type: "button", text: M.busy ? "Lädt …" : "↻ Aktualisieren", onclick: function () { load(rr); } })),
      h("div", { class: "mbtns" }, filt),
      h("div", { class: "muted", style: "font-size:.85rem;margin-top:4px", text: "Quellen – " + quellen }),
      M.err ? h("div", { class: "muted", text: "⚠ " + M.err }) : null);
    if (!keys.length) return h("div", { class: "meld" }, top, h("div", { class: "glass empty" }, h("p", { class: "muted", text: M.filt ? "Keine Meldungen mit diesem Status." : "Noch keine Meldungen." })));
    return h("div", { class: "meld" }, top, keys.map(function (k) {
      var l = g[k], test = l.filter(function (r) { return r.test === "running"; }).length, offen = l.filter(function (r) { return r.status === "new"; }).length;
      var aendb = l.filter(function (r) { return !(r.q === "portal" && !M.pst) && r.status !== "test"; });
      var det = M.open === k ? h("div", { class: "mdet" }, l.map(function (r) {
        var res = aufl(r, rr), link = r.link || (res && res.link) || "";
        var frage = res && (res.text || res.ort) ? (res.ort ? res.ort : "") + (res.text ? " – „" + res.text + "“" : "") : "";
        var darf = !(r.q === "portal" && !M.pst) && r.status !== "test";
        return h("div", { class: "mrow" },
          h("div", {}, h("b", { text: r.grund || "–" }), r.test === "running" ? h("span", { class: "mbadge", text: "⏱ im laufenden Test" }) : r.test === "finished" ? h("span", { class: "mbadge f", text: "nach Test" }) : null,
            h("span", { class: "mbadge f", text: ST[r.status] || r.status }),
            h("span", { class: "muted", text: " · " + fdt(r.z) + (r.name ? " · " + r.name : "") + " · Klasse " + (r.klasse || "–") })),
          frage ? h("div", { class: "muted", text: "Frage: " + frage }) : null,
          h("div", { class: "muted", text: "Seite: " + (r.info || "–") + " · Quelle: " + QN[r.q] }),
          h("div", { class: "muted", text: "Antwort: " + (r.antwort || "–") + (r.erwartet ? " · erwartet: " + r.erwartet : "") }),
          r.kommentar ? h("div", { class: "mcom", text: "Kommentar: „" + r.kommentar + "“" }) : null,
          h("div", { class: "mbtns" }, link ? h("a", { class: "btn ghost small", href: link, target: "_blank", rel: "noopener", text: r.q === "sl" ? "Aufgabe (genaue Variante) öffnen" : "Aufgabe öffnen" }) : null,
            darf ? Object.keys(ST).map(function (s) { return h("button", { class: "btn small" + (r.status === s ? "" : " ghost"), type: "button", text: ST[s], onclick: function () { setSt([r], s, rr); } }); })
              : h("span", { class: "muted", text: r.status === "test" ? "Testmeldung" : "Status speichern: braucht Portal-Backend portal-8a" })));
      }), aendb.length ? h("div", { class: "mbtns" }, h("span", { class: "muted", text: "Alle dieser Aufgabe: " }), Object.keys(ST).map(function (s) { return h("button", { class: "btn ghost small", type: "button", text: ST[s], onclick: function () { setSt(aendb, s, rr); } }); })) : null) : null;
      return h("div", { class: "glass mgrp" }, h("button", { class: "mhead", type: "button", onclick: function () { M.open = M.open === k ? "" : k; rr(); } },
        h("span", { class: "mcnt", text: String(l.length) }), h("b", { text: gt[k] }), test ? h("span", { class: "mbadge", text: "⏱ " + test + "× im Test" }) : null, h("span", { class: "muted", text: offen + " neu · zuletzt " + fdt(l[0].z) })), det);
    }));
  } };
})();

;
/* === glocke.js === */
/* Lehrerportal-Glocke (10.11.2026, v2 12.11.2026): Hinweis auf neue Schülerfragen (Selbstlern-Backend, listQuestions/answer per Portal-Token)
   und neue ⚑-Meldungen (Selbstlern-Backend listReports; Portal-Seiten über admin_hinweise ab portal-7n).
   v2: Gelesen-Status JE EINTRAG (localStorage kf_lehrer_glocke_v2 {g:{id:zeit}, basis}); gelesen = im geöffneten Panel angezeigt oder Link/Knopf geklickt,
   sofort gespeichert. Badge/Toast nur Ungelesenes. Gelesene, noch unbeantwortete Fragen bleiben eingeklappt erreichbar. Der alte Schlüssel
   kf_lehrer_glocke_v1 (seen) wird gelesen (Startwert) und weiter gepflegt. Erstes Öffnen auf einem Gerät: älter als 3 Tage = gelesen.
   ⚑ von Portal-Seiten: Aufgabentext aus den Aufgaben-Daten der Seite (lazy: Seite holen, mit dem gespeicherten Seiten-Schlüssel tfgs_sc_<ordner>
   im Browser entschlüsseln, Daten-Literal ohne eval parsen, HTML → Text), „Zur Aufgabe ›“ öffnet die Lehrer-Vorschau direkt an der Aufgabe.
   Alles als Text (textContent), keine Daten in Logs.
   14.11.2026 (Backend sl-webhook): Fragen mit Status „missbrauch“ erscheinen als „🚫 Frage · Missbrauch“ (nicht offen). Oben im Panel: gesperrte
   Frage-Funktion (ab 2 Missbrauch-Markierungen) als Drop-down + „Entsperren“ (listLocked/unlock per Portal-Token). Altes Backend: Bereich fehlt einfach.
   19.11.2026: Badge, Toast und Liste nur noch echt offene Fragen (status „offen“). Schon beantwortete, erledigte oder Missbrauch-Fragen zählen nicht mehr
   (vorher zählte jede ungelesene Frage, der Gelesen-Stand lag nur in localStorage – nach Gerätewechsel/Domainwechsel klingelte die Glocke erneut).
   13.12.2026 (KI-Entwürfe mit Freigabe): Fragen mit status „entwurf“ (KI-Antwort wartet auf Freigabe) zählen IMMER im Badge (auch gelesen), bis
   sie freigegeben oder selbst beantwortet sind; im Panel oben mit „✓ Freigeben“ (Text änderbar) und „Im Tab Fragen“. Auch Fragen der Mathe-9-Gymnasium-Seite (PORTAL_G9_API).
   24.11.2026: Auch Einträge aus dem Tab „Wünsche“ (Fehler und Wünsche, Status „neu“) – Laden über admin_wuensche, „Im Tab Wünsche ansehen“, Gelesen wie bei Fragen. */
(function () {
  "use strict";
  var SL = window.PORTAL_SL_API || "", G9 = window.PORTAL_G9_API || "", LS = "kf_lehrer_glocke_v1", LS2 = "kf_lehrer_glocke_v2", EVERY = 120000, D3 = 3 * 86400e3;
  var G = { ctx: null, q: null, r: null, p: null, w: null, zu: null, err: "", busy: false, last: 0, toast: false, timer: null, panel: null, tok: "", shown: {}, known: null, openOld: false };
  function jget(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  /* ---- Gelesen-Status ---- */
  function st() {
    if (G.st) return G.st;
    var o = jget(LS2);
    if (!o || typeof o !== "object" || !o.g) { var v1 = +jget(LS).seen || 0; o = { g: {}, basis: v1 || (Date.now() - D3) }; jset(LS2, o); if (!v1) { var a = jget(LS); a.seen = o.basis; jset(LS, a); } }
    G.st = o; return o;
  }
  function stSave() {
    var o = st(), ks = Object.keys(o.g), cut = Date.now() - 30 * 86400e3;
    ks.forEach(function (k) { if (o.g[k] < cut) delete o.g[k]; });
    ks = Object.keys(o.g); if (ks.length > 1500) ks.sort(function (a, b) { return o.g[a] - o.g[b]; }).slice(0, ks.length - 1500).forEach(function (k) { delete o.g[k]; });
    jset(LS2, o); var a = jget(LS); a.seen = Math.max(+a.seen || 0, o.basis); jset(LS, a);
  }
  function istGelesen(x) { var o = st(); return !!o.g[x.id] || (x.z && x.z <= o.basis); }
  function markiere(ids) { var o = st(), n = 0, t = Date.now(); ids.forEach(function (id) { if (id && !o.g[id]) { o.g[id] = t; n++; } }); if (n) { stSave(); paintBadge(); } }
  /* Fremde Tabs (zweites Portal-Fenster) übernehmen */
  window.addEventListener("storage", function (e) { if (e.key === LS2) { G.st = null; paintBadge(); } });
  function post(url, body) {
    var ctl = window.AbortController ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, 30000);
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), redirect: "follow", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }).then(function (j) { if (t) clearTimeout(t); return j; }, function () { if (t) clearTimeout(t); return { ok: false, error: "Keine Verbindung" }; });
  }
  function url(q) { return q && q.__src === "g9" ? G9 : SL; }
  function lehrer() { var s = G.ctx && G.ctx.sess(); return !!(s && s.rolle === "lehrer" && G.ctx.token()); }
  function ms(v) { return typeof v === "number" ? v : (Date.parse(v) || 0); }
  /* ---- Einträge ---- */
  function alle() {
    var out = [];
    (G.q || []).forEach(function (q) { var en = q.status === "entwurf"; out.push({ art: "frage", id: "frage:" + (q.__src === "g9" ? "g9:" : "") + q.id, z: ms(q.zeit), entw: en, offen: en || (q.status ? q.status === "offen" : (!q.antwort && q.status !== "missbrauch")), q: q }); });
    (G.r || []).forEach(function (r) { out.push({ art: "meldung", id: "meldung:" + r.report_id, z: ms(r.created_at), offen: r.status === "new", r: r }); });
    (G.p || []).forEach(function (m) { out.push({ art: "pmeldung", id: "pmeldung:" + (m.rid || (m.seite + "|" + m.item + "|" + m.z)), z: ms(m.z), offen: false, m: m }); });
    (G.w || []).forEach(function (w) { out.push({ art: "wunsch", id: "wunsch:" + w.id, z: ms(w.zeit), offen: (w.status || "neu") === "neu", w: w }); });
    out.forEach(function (x) { x.gel = istGelesen(x); });
    return out;
  }
  function sortiert(l) { return l.sort(function (a, b) { return (!!b.entw - !!a.entw) || (b.offen && (b.art === "frage" || b.art === "wunsch")) - (a.offen && (a.art === "frage" || a.art === "wunsch")) || (b.z - a.z); }); }
  function listen() {
    var l = alle(), neu = [], alt = [];
    l.forEach(function (x) { if (x.entw) { neu.push(x); return; } if ((x.art === "frage" || x.art === "wunsch") && !x.offen) return; if (!x.gel || G.shown[x.id]) neu.push(x); else if ((x.art === "frage" || x.art === "wunsch") && x.offen) alt.push(x); });
    return { neu: sortiert(neu), alt: sortiert(alt) };
  }
  function counts() { var c = { n: 0, fragen: 0, meld: 0, wu: 0, entw: 0 }; alle().forEach(function (x) { if (x.entw) { c.n++; c.entw++; return; } if (x.gel) return; if ((x.art === "frage" || x.art === "wunsch") && !x.offen) return; c.n++; if (x.art === "frage") c.fragen++; else if (x.art === "wunsch") c.wu++; else c.meld++; }); return c; }
  function paintBadge() {
    var c = counts(), btns = document.querySelectorAll(".kfg-btn");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i], badge = b.querySelector(".kfg-n");
      b.classList.toggle("on", c.n > 0);
      badge.textContent = c.n > 99 ? "99+" : String(c.n); badge.hidden = !c.n;
      var teile = [];
      if (c.entw) teile.push(c.entw + (c.entw === 1 ? " KI-Entwurf zur Freigabe" : " KI-Entwürfe zur Freigabe"));
      if (c.fragen) teile.push(c.fragen + (c.fragen === 1 ? " neue Frage" : " neue Fragen"));
      if (c.wu) teile.push(c.wu + (c.wu === 1 ? " neuer Wunsch/Fehler" : " neue Wünsche/Fehler"));
      if (c.meld) teile.push(c.meld + (c.meld === 1 ? " neue Meldung" : " neue Meldungen"));
      var t = c.n ? teile.join(" und ") + " – ansehen" : (G.err ? "Hinweise: " + G.err : "Keine neuen Fragen, Meldungen oder Wünsche");
      b.title = t; b.setAttribute("aria-label", "🔔 " + t);
    }
  }
  function paint() { paintBadge(); if (G.panel) fillPanel(); }
  function ohnePrefix(t) { t = String(t == null ? "" : t); var v; do { v = t; t = t.replace(/^\s*(?:\[?\s*(?:KI[- ]?)?Entwurf\s*\]?|\(\s*(?:KI[- ]?)?Entwurf\s*\))\s*(?:zu\b[^:\n]{0,80})?\s*[:\-–]\s*/i, ""); } while (t !== v); return t; }   /* 13.12.2026: wie der Server – „KI-Entwurf:“ / „Entwurf:“ / „KI-Entwurf zu:“ am Anfang entfernen */
  function toast(txt) {
    var d = document.createElement("div"); d.className = "kfg-toast"; d.setAttribute("role", "status"); d.textContent = txt;
    d.onclick = function () { d.remove(); openPanel(); }; document.body.appendChild(d); setTimeout(function () { try { d.remove(); } catch (e) {} }, 6000);
    /* 13.12.2026 (Gemini): Der Hinweis verschwindet, sobald gescrollt oder daneben getippt wird – er verdeckt so keine Knöpfe. */
    var weg = function () { try { d.remove(); } catch (e) {} window.removeEventListener("scroll", weg); document.removeEventListener("pointerdown", daneben, true); };
    var daneben = function (ev) { if (ev.target !== d && !(d.contains && d.contains(ev.target))) weg(); };
    setTimeout(function () { window.addEventListener("scroll", weg, { passive: true }); document.addEventListener("pointerdown", daneben, true); }, 300);
  }
  /* ---- Laden ---- */
  function load(force) {
    if (!lehrer() || G.busy) return Promise.resolve();
    if (!force && Date.now() - G.last < 30000) return Promise.resolve();
    G.busy = true; var tok = G.ctx.token();
    var a = SL ? post(SL, { action: "listQuestions", ptoken: tok }) : Promise.resolve({ ok: false });
    var b = SL ? post(SL, { action: "listReports", ptoken: tok }) : Promise.resolve({ ok: false });
    var c = G.ctx.api({ action: "admin_hinweise", token: tok });
    var d = SL ? post(SL, { action: "listLocked", ptoken: tok }) : Promise.resolve({ ok: false });
    var e = G.ctx.api({ action: "admin_wuensche", token: tok });
    var f = G9 ? post(G9, { action: "listQuestions", ptoken: tok }) : Promise.resolve(null);
    return Promise.all([a, b, c, d, e, f]).then(function (r) {
      G.zu = r[3] && r[3].ok ? (r[3].gesperrt || []) : null;   // altes Backend (bis sl-7a): „unbekannte Aktion“ → kein Sperr-Bereich
      G.busy = false; G.last = Date.now(); G.err = "";
      var q9 = r[5] && r[5].ok ? (r[5].questions || []).map(function (q) { q.__src = "g9"; return q; }) : (G.q || []).filter(function (q) { return q.__src === "g9"; });
      if (r[0] && r[0].ok) G.q = (r[0].questions || []).concat(q9); else if (!G.q) G.err = "Fragen nicht ladbar";
      if (r[1] && r[1].ok) G.r = r[1].reports || [];
      if (r[2] && r[2].ok) G.p = r[2].meldungen || [];   // altes Backend (bis portal-7m): „unbekannte Aktion“ → ohne Portal-Meldungen
      if (r[2] && r[2].relogin && G.ctx.relogin) G.ctx.relogin();
      if (r[4] && r[4].ok) G.w = r[4].items || [];   // altes Backend: „unbekannte Aktion“ → ohne Wünsche in der Glocke
      if (r[4] && r[4].relogin && G.ctx.relogin) G.ctx.relogin();
      /* Toast nur für NEUE ungelesene (nicht bei jedem Abruf dieselben) */
      var un = alle().filter(function (x) { return !x.gel && (x.art !== "frage" || x.offen); }), frisch = un.filter(function (x) { return !G.known || !G.known[x.id]; });
      G.known = G.known || {}; un.forEach(function (x) { G.known[x.id] = 1; });
      if (frisch.length && !G.panel) toast("🔔 " + frisch.length + (frisch.length === 1 ? " neuer Hinweis" : " neue Hinweise") + " – tippen zum Ansehen");
      paint();
    });
  }
  function startPoll() {
    if (G.timer) return;
    G.timer = setInterval(function () { if (document.visibilityState === "visible") load(false); }, EVERY);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && Date.now() - G.last > EVERY) load(false); });
  }
  /* ---- Aufgabentext der Portal-Seiten (⚑ über admin_hinweise) ---- */
  var CACHE = {};
  function kurz(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
  function htmlText(s) { try { var d = new DOMParser().parseFromString("<body>" + String(s || "") + "</body>", "text/html"); return (d.body.textContent || "").replace(/\s+/g, " ").trim(); } catch (e) { return String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); } }
  /* Daten-Literal (JSON oder JS-Objekt-Literal mit Schlüsseln ohne Anführungszeichen) lesen – ohne eval */
  function literal(src, i) {
    var n = src.length;
    function ws() { for (;;) { var c = src[i];
      if (c === " " || c === "\n" || c === "\r" || c === "\t") i++;
      else if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; }
      else if (c === "/" && src[i + 1] === "*") { var e = src.indexOf("*/", i + 2); if (e < 0) throw 0; i = e + 2; }
      else return; } }
    function str() { var q = src[i++], out = "";
      while (i < n) { var c = src[i++]; if (c === q) return out;
        if (c === "\\") { var d = src[i++];
          if (d === "n") out += "\n"; else if (d === "t") out += "\t"; else if (d === "r") out += "\r";
          else if (d === "u") { out += String.fromCharCode(parseInt(src.substr(i, 4), 16)); i += 4; }
          else if (d === "x") { out += String.fromCharCode(parseInt(src.substr(i, 2), 16)); i += 2; }
          else if (d === "\n") {} else out += d; }
        else out += c; }
      throw 0; }
    function val() { ws(); var c = src[i], m;
      if (c === "{") { i++; var o = {}; for (;;) { ws(); if (src[i] === "}") { i++; return o; } var k;
          if (src[i] === '"' || src[i] === "'") k = str(); else { m = /^[A-Za-z_$][\w$]*|^\d+/.exec(src.slice(i, i + 80)); if (!m) throw 0; k = m[0]; i += k.length; }
          ws(); if (src[i++] !== ":") throw 0; o[k] = val(); ws(); if (src[i] === ",") i++; else if (src[i] !== "}") throw 0; } }
      if (c === "[") { i++; var a = []; for (;;) { ws(); if (src[i] === "]") { i++; return a; } a.push(val()); ws(); if (src[i] === ",") i++; else if (src[i] !== "]") throw 0; } }
      if (c === '"' || c === "'") return str();
      m = /^(-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|true|false|null)/.exec(src.slice(i, i + 40)); if (!m) throw 0; i += m[0].length;
      return m[0] === "true" ? true : m[0] === "false" ? false : m[0] === "null" ? null : +m[0]; }
    return val();
  }
  function hex(s) { var a = new Uint8Array(s.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(s.substr(i * 2, 2), 16); return a; }
  function entschluesseln(msg, key) {   /* StatiCrypt v3: HMAC(64 hex) + IV(32 hex) + AES-CBC-Chiffretext; Schlüssel = gespeichertes „gehashtes Passwort“ */
    var c = window.crypto && window.crypto.subtle; if (!c || !/^[0-9a-f]{64}$/i.test(key || "")) return Promise.reject(0);
    var body = msg.slice(64), iv = hex(body.slice(0, 32)), ct = hex(body.slice(32));
    return c.importKey("raw", hex(key), "AES-CBC", false, ["decrypt"]).then(function (k) { return c.decrypt({ name: "AES-CBC", iv: iv }, k, ct); })
      .then(function (buf) { return new TextDecoder().decode(buf); });
  }
  function skripte(html, base) {   /* Inline-Skripte; im Quellbaum (unverschlüsselt, lokal) zusätzlich eigene js/*.js nachladen */
    var d = new DOMParser().parseFromString(html, "text/html"), inl = [], src = [];
    Array.prototype.forEach.call(d.querySelectorAll("script"), function (s) { var u = s.getAttribute("src"); if (u) { if (/^js\/[\w.\-]+\.js(\?|$)/.test(u)) src.push(u); } else inl.push(s.textContent || ""); });
    return Promise.all(src.map(function (u) { return fetch(base + u, { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).catch(function () { return ""; }); }))
      .then(function (l) { return inl.concat(l); });
  }
  function datenAus(texte) {
    var out = { themen: null, sets: null, mission: false };
    texte.forEach(function (t) {
      if (/MISSION_CFG\s*=/.test(t)) out.mission = true;
      var re = /window\.([A-Za-z_$][\w$]*)\s*=\s*(?=[{\[])/g, m;
      while ((m = re.exec(t))) {
        if (m[1] === "MISSION_CFG" || /APP$/.test(m[1])) continue;
        var v; try { v = literal(t, re.lastIndex); } catch (e) { continue; }
        if (v && Array.isArray(v.themen) && !out.themen) out.themen = v.themen;
        else if (v && !Array.isArray(v) && !out.sets && /_SETS$/.test(m[1])) out.sets = v;
      }
    });
    return out;
  }
  function seitenDaten(seite) {
    if (CACHE[seite]) return CACHE[seite];
    var base = "../" + seite + "/";
    CACHE[seite] = fetch(base, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (html) {
      var m = /"staticryptEncryptedMsgUniqueVariableName":\s*"([0-9a-f]+)"/.exec(html), key = "";
      if (!m) return skripte(html, base);
      try { key = localStorage.getItem("tfgs_sc_" + seite) || ""; } catch (e) {}
      return entschluesseln(m[1], key).then(function (plain) { return skripte(plain, base); });
    }).then(datenAus).catch(function () { return null; });
    return CACHE[seite];
  }
  function thLabel(th) { return String(th.label || th.name || th.titel || th.id || ""); }
  function alleTasks(th) { var l = []; (th.tasks || []).forEach(function (t) { l.push(t); }); (th.stufen || []).forEach(function (s) { (s.tasks || []).forEach(function (t) { l.push(t); }); }); return l; }
  /* Item → {ort, text, link}. Item-Formen: „<kürzel>:<Thema>-<Aufgabe>“ (Missionen/Selbstarbeit), „<kürzel>:<Aufgabe>“, „<kürzel>:<Gruppe><Nr>“ (Tests) */
  function aufloesen(m, D) {
    var seite = String(m.seite || ""), item = String(m.item || ""), rest = item.indexOf(":") >= 0 ? item.slice(item.indexOf(":") + 1) : item;
    var okSeite = /^[a-z0-9][a-z0-9\-]*$/.test(seite), base = okSeite ? "../" + seite + "/?vorschau" : "";
    var tm = /^([A-Za-z]+\d*)-(.+)$/.exec(rest), res = { ort: "", text: "", link: base, sprung: false };
    if (tm) { res.ort = "Thema " + tm[1] + " · Aufgabe " + tm[2]; res.link = base && base + "#" + encodeURIComponent(tm[1]) + "/" + encodeURIComponent(tm[2]); res.sprung = !!base; }
    else if (rest) res.ort = "Aufgabe " + rest;
    if (!D) return res;
    if (D.themen) {
      var hit = null;
      D.themen.forEach(function (th) { alleTasks(th).forEach(function (t) { if (!hit && (th.id + "-" + t.id === rest)) hit = [th, t, true]; }); });
      if (!hit) D.themen.forEach(function (th) { alleTasks(th).forEach(function (t) { if (!hit && String(t.id) === rest) hit = [th, t, false]; }); });
      if (!hit) D.themen.forEach(function (th) { if (!hit && th.id === rest) hit = [th, null, true]; });
      if (hit) {
        var th = hit[0], t = hit[1];
        res.ort = thLabel(th) + (t ? " · Aufgabe " + (t.folie && /^\d/.test(String(t.folie)) ? t.folie : t.id) : "");
        res.text = t ? kurz(htmlText(t.q || t.text || t.frage || ""), 100) : "";
        if (hit[2] && base) {
          if (t && D.mission) res.link = base + "#frage=" + encodeURIComponent(th.id + "-" + t.id);
          else res.link = base + "#" + encodeURIComponent(th.id) + (t ? "/" + encodeURIComponent(t.id) : "");
          res.sprung = true;
        }
      }
    } else if (D.sets) {
      var gm = /^([A-Z])(.+)$/.exec(rest), set = gm && D.sets[gm[1]];
      var a = set && set.filter ? set.filter(function (x) { return String(x.id) === gm[2]; })[0] : null;
      if (a) { res.ort = "Gruppe " + gm[1] + " · Aufgabe " + a.id + (a.titel ? " · " + a.titel : ""); res.text = kurz(htmlText(a.text || ""), 100); res.link = base && base + "&gruppe=" + gm[1]; }
    }
    return res;
  }
  /* ---- Liste ---- */
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function fdt(z) { return z ? new Date(z).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }) : ""; }
  function linkBtn(x, txt, href, haupt) { var a = el("a", "btn small" + (haupt ? "" : " ghost"), txt); a.href = href; a.target = "_blank"; a.rel = "noopener"; a.addEventListener("click", function () { markiere([x.id]); }); return a; }
  function kopf(x, typ, info) {
    var k = el("div", "kfg-kopf"); k.appendChild(el("span", "kfg-typ", typ)); if (!x.gel || G.shown[x.id] === "neu") k.appendChild(el("span", "kfg-neu", "neu"));
    k.appendChild(el("span", "muted", info)); return k;
  }
  function entwurfRow(x) {
    var q = x.q, e = q.entwurf || {}, art = e.art || "antwort", K = window.KFAntworten, row = el("div", "kfg-it offen kfg-ent");
    row.appendChild(kopf(x, "🤖 KI-Entwurf · wartet auf Freigabe", (q.name ? q.name + " · " : "") + fdt(x.z)));
    row.appendChild(el("div", "kfg-auf", K ? K.aufgabe(q) : String(q.taskId || "")));
    row.appendChild(el("div", "kfg-txt", "„" + kurz(q.frage, 400) + "“"));
    var text = art === "erledigt" ? "" : ohnePrefix(String(e.text || (art === "missbrauch" ? "(Standardantwort)" : "")).replace(/^'/, ""));
    if (art !== "antwort") row.appendChild(el("div", "kfg-txt muted", art === "missbrauch" ? "Vorschlag: als Missbrauch markieren (zählt für die Sperre)." : "Vorschlag: ohne Antwort schließen."));
    var ta = null;
    if (art !== "erledigt") { ta = el("textarea", "kfg-ta"); ta.rows = 4; ta.maxLength = 8000; ta.setAttribute("aria-label", "KI-Entwurf (änderbar)");
      ta.value = G.draft && G.draft["e:" + x.id] != null ? G.draft["e:" + x.id] : text; ta.oninput = function () { (G.draft = G.draft || {})["e:" + x.id] = ta.value; label(); }; row.appendChild(ta);
      row.appendChild(el("div", "kfg-txt muted kfg-frei-hint", "Du kannst den Text hier ändern. Nach dem Freigeben sieht der Schüler die Antwort sofort.")); }
    var acts = el("div", "kfg-acts"), msg = el("span", "muted"), b = el("button", "btn small", "✓ Freigeben"); b.type = "button";
    function geaendert() { return !!ta && ta.value.trim() !== text; }
    function label() { b.textContent = geaendert() ? "✓ Bearbeitet freigeben" : "✓ Freigeben"; }
    label();
    b.onclick = function () {
      var body = { action: "entwurfFreigeben", ptoken: G.ctx.token(), id: q.id }, neu = ta ? ta.value.trim() : "";
      if (ta && !neu) { msg.textContent = "Bitte einen Text schreiben."; return; }
      if (ta && neu !== text) body.text = neu;
      b.disabled = true; msg.textContent = "wird gesendet …"; markiere([x.id]);
      post(url(q), body).then(function (r) {
        b.disabled = false;
        if (r && r.ok) { var t = body.text || text; delete q.entwurf; q.beantwortet = Date.now();
          if (art === "missbrauch") { q.status = "missbrauch"; q.antwort = t; } else if (art === "erledigt") q.status = "erledigt"; else { q.status = "beantwortet"; q.antwort = t; }
          if (G.draft) delete G.draft["e:" + x.id]; msg.textContent = "✓ freigegeben"; paint(); }
        else msg.textContent = "⚠ " + ((r && r.error) || "nicht gesendet");
      });
    };
    acts.appendChild(b);
    var tb = el("button", "btn ghost small", "Im Tab „Fragen“ ›"); tb.type = "button"; tb.onclick = function () { markiere([x.id]); closePanel(); G.ctx.openTab("fragen"); }; acts.appendChild(tb);
    if (K) acts.appendChild(linkBtn(x, "Zur Aufgabe ›", K.link(q, "portal"), false));
    acts.appendChild(msg); row.appendChild(acts);
    return row;
  }
  function frageRow(x) {
    if (x.entw) return entwurfRow(x);
    var q = x.q, K = window.KFAntworten, row = el("div", "kfg-it" + (x.offen ? " offen" : ""));
    var miss = q.status === "missbrauch";
    row.appendChild(kopf(x, miss ? "🚫 Frage · Missbrauch" : x.offen ? "❓ Frage · offen" : "❓ Frage · beantwortet", (q.name ? q.name + " · " : "") + fdt(x.z)));
    row.appendChild(el("div", "kfg-auf", K ? K.aufgabe(q) : String(q.taskId || "")));
    row.appendChild(el("div", "kfg-txt", "„" + kurz(q.frage, 400) + "“"));
    var acts = el("div", "kfg-acts");
    if (K) acts.appendChild(linkBtn(x, "Zur Aufgabe ›", K.link(q, "portal"), true));
    if (q.antwort || miss) { if (q.antwort) row.appendChild(el("div", "kfg-ans", "Antwort: " + String(q.antwort).replace(/^'/, ""))); row.appendChild(acts); return row; }
    var ta = el("textarea", "kfg-ta"); ta.rows = 3; ta.maxLength = 8000; ta.placeholder = "Antwort an die Schülerin / den Schüler …";
    if (G.draft && G.draft[q.id]) ta.value = G.draft[q.id];
    ta.oninput = function () { (G.draft = G.draft || {})[q.id] = ta.value; };
    var msg = el("span", "muted"), send = el("button", "btn small", "Antwort senden"); send.type = "button";
    send.onclick = function () {
      var t = ta.value.trim(); if (!t) { msg.textContent = "Bitte eine Antwort schreiben."; return; }
      send.disabled = true; msg.textContent = "wird gesendet …"; markiere([x.id]);
      post(url(q), { action: "answer", ptoken: G.ctx.token(), id: q.id, answer: t }).then(function (r) {
        send.disabled = false;
        if (r && r.ok) { q.antwort = t; q.status = "beantwortet"; q.beantwortet = Date.now(); delete q.entwurf; if (G.draft) delete G.draft[q.id]; msg.textContent = "✓ gesendet"; paint(); }
        else msg.textContent = "⚠ " + ((r && r.error) || "nicht gesendet");
      });
    };
    row.appendChild(ta); acts.appendChild(send); acts.appendChild(msg); row.appendChild(acts);
    return row;
  }
  function meldRow(x) {
    var r = x.r, row = el("div", "kfg-it" + (x.offen ? " offen" : ""));
    var pf = /^pf:/.test(String(r.task_id || ""));
    row.appendChild(kopf(x, "⚑ Meldung · " + (pf ? "Prüfungsfit Mathe" : "Selbstlernen") + (x.offen ? "" : " · " + String(r.status || "")), fdt(x.z) + (r.class_code ? " · Klasse " + r.class_code : "")));
    row.appendChild(el("div", "kfg-auf", (pf ? "Aufgabe " + String(r.task_id).replace(/^pf:/, "") : String(r.task_id || "")) + (r.task_variant ? " · Variante " + r.task_variant : "")));
    row.appendChild(el("div", "kfg-txt", "Grund: " + String(r.reason || "–") + (r.comment ? " – „" + kurz(r.comment, 300) + "“" : "")));
    var acts = el("div", "kfg-acts");
    if (window.PortalMeldungen && window.PortalMeldungen.taskUrl) acts.appendChild(linkBtn(x, "Zur Aufgabe ›", window.PortalMeldungen.taskUrl(r), true));
    var b = el("button", "btn ghost small", "Im Tab „Meldungen“ bearbeiten"); b.type = "button"; b.onclick = function () { markiere([x.id]); closePanel(); G.ctx.openTab("meldungen"); }; acts.appendChild(b);
    row.appendChild(acts); return row;
  }
  function pmeldRow(x) {
    var m = x.m, row = el("div", "kfg-it");
    row.appendChild(kopf(x, "⚑ " + String(m.titel || m.seite || ""), (m.name ? m.name + " · " : "") + (m.klasse ? m.klasse + " · " : "") + fdt(x.z)));
    var ort = el("div", "kfg-auf"), txt = el("div", "kfg-aufg"), acts = el("div", "kfg-acts");
    var a = el("a", "btn small", "Zur Aufgabe ›"); a.target = "_blank"; a.rel = "noopener"; a.addEventListener("click", function () { markiere([x.id]); });
    function setz(res) { ort.textContent = res.ort || "Aufgabe"; txt.textContent = res.text ? "„" + res.text + "“" : ""; txt.hidden = !res.text;
      if (res.link) { a.href = res.link; a.textContent = res.sprung ? "Zur Aufgabe ›" : "Seite öffnen ›"; a.hidden = false; } else a.hidden = true; }
    setz(aufloesen(m, null));
    if (/^[a-z0-9][a-z0-9\-]*$/.test(String(m.seite || ""))) seitenDaten(m.seite).then(function (D) { if (D) setz(aufloesen(m, D)); });
    row.appendChild(ort); row.appendChild(txt);
    row.appendChild(el("div", "kfg-txt", "Grund: " + String(m.grund || "–") + (m.kommentar ? " – „" + kurz(m.kommentar, 300) + "“" : "")));
    acts.appendChild(a);
    var b = el("button", "btn ghost small", "Im Dashboard ansehen"); b.type = "button"; b.onclick = function () { markiere([x.id]); closePanel(); G.ctx.openTab("dash"); }; acts.appendChild(b);
    row.appendChild(acts); return row;
  }
  /* Gesperrte Frage-Funktion: Drop-down + „Entsperren“ (nur sichtbar, wenn jemand gesperrt ist) */
  function sperrBox() {
    var l = G.zu || []; if (!l.length) return null;
    var box = el("div", "kfg-it kfg-zu");
    box.appendChild(el("div", "kfg-auf", "🔒 Frage-Funktion gesperrt (" + l.length + ")"));
    box.appendChild(el("div", "kfg-txt muted", "Nach 2 Fragen ohne Bezug zur Aufgabe ist der Frage-Knopf gesperrt, bis du ihn wieder freigibst."));
    var acts = el("div", "kfg-acts"), sel = el("select", "kfg-sel"); sel.setAttribute("aria-label", "Gesperrter Schüler");
    l.forEach(function (u) { var o = el("option", "", (u.name || u.user) + " · " + u.n + "×"); o.value = u.user; sel.appendChild(o); });
    var b = el("button", "btn small", "Entsperren"), msg = el("span", "muted"); b.type = "button";
    b.onclick = function () {
      var u = sel.value; if (!u) return; b.disabled = true; msg.textContent = "…";
      post(SL, { action: "unlock", ptoken: G.ctx.token(), user: u }).then(function (r) {
        b.disabled = false;
        if (r && r.ok) { G.zu = (G.zu || []).filter(function (x) { return x.user !== u; }); msg.textContent = "✓ entsperrt"; paint(); }
        else msg.textContent = "⚠ " + ((r && r.error) || "nicht entsperrt");
      });
    };
    acts.appendChild(sel); acts.appendChild(b); acts.appendChild(msg); box.appendChild(acts);
    return box;
  }
  function wunschRow(x) {
    var w = x.w, row = el("div", "kfg-it" + (x.offen ? " offen" : ""));
    var typ = w.typ === "Fehler" ? "🐞 Fehler" : "✨ Wunsch";
    row.appendChild(kopf(x, typ + (x.offen ? " · neu" : " · " + String(w.status || "")), (w.name ? w.name + " · " : "") + (w.klasse ? w.klasse + " · " : "") + fdt(x.z)));
    row.appendChild(el("div", "kfg-auf", "Seite: " + String(w.seite || "–")));
    row.appendChild(el("div", "kfg-txt", "„" + kurz(w.text, 400) + "“"));
    var acts = el("div", "kfg-acts");
    var b = el("button", "btn small", "Im Tab „Wünsche“ ansehen"); b.type = "button";
    b.onclick = function () { markiere([x.id]); closePanel(); G.ctx.openTab("wuensche"); };
    acts.appendChild(b); row.appendChild(acts); return row;
  }
  function row(x) { return x.art === "frage" ? frageRow(x) : x.art === "meldung" ? meldRow(x) : x.art === "wunsch" ? wunschRow(x) : pmeldRow(x); }
  function fillPanel() {
    var body = G.panel.querySelector(".kfg-body"); if (!body) return;
    var keep = document.activeElement && body.contains(document.activeElement) && document.activeElement.tagName === "TEXTAREA";
    if (keep) return;   // nicht neu zeichnen, während getippt wird
    body.textContent = "";
    var sp = sperrBox(); if (sp) body.appendChild(sp);
    var L = listen(), neu = L.neu.slice(0, 60);
    if (!neu.length) body.appendChild(el("p", "muted kfg-leer", G.busy && !G.q ? "Lädt …" : (G.err || "Keine neuen Fragen, Meldungen oder Wünsche. 👍")));
    neu.forEach(function (x) { body.appendChild(row(x)); });
    if (L.alt.length) {
      var det = el("details", "kfg-alt"); if (G.openOld) det.open = true;
      det.addEventListener("toggle", function () { G.openOld = det.open; });
      det.appendChild(el("summary", "", "Gelesen, noch offen (" + L.alt.length + ")"));
      L.alt.slice(0, 60).forEach(function (x) { det.appendChild(row(x)); });
      body.appendChild(det);
    }
    /* Angezeigt = gelesen (sofort speichern); bleiben bis zum Schließen oben mit „neu“ */
    var ids = []; neu.forEach(function (x) { if (!x.gel) { G.shown[x.id] = "neu"; ids.push(x.id); } });
    markiere(ids);
    var stn = G.panel.querySelector(".kfg-stand"); if (stn) stn.textContent = G.last ? "Stand " + new Date(G.last).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : "";
  }
  function openPanel() {
    if (G.panel) return;
    G.shown = {};
    var bg = el("div", "sheet-bg kfg-bg"), sh = el("div", "sheet glass kfg-sheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true"); sh.setAttribute("aria-label", "Neue Fragen, Meldungen und Wünsche");
    var top = el("div", "kfg-top"); top.appendChild(el("h3", "", "🔔 Fragen, Meldungen & Wünsche"));
    var r = el("div", "kfg-topr"); r.appendChild(el("span", "muted kfg-stand", ""));
    var re = el("button", "btn ghost small", "↻"); re.type = "button"; re.title = "Aktualisieren"; re.onclick = function () { load(true); };
    var fb = el("button", "btn ghost small", "Alle Fragen ›"); fb.type = "button"; fb.title = "Übersicht aller Schülerfragen mit Antworten (Tab „Fragen“)"; fb.onclick = function () { closePanel(); G.ctx.openTab("fragen"); };
    var x = el("button", "btn ghost small", "Schließen"); x.type = "button"; x.onclick = function () { closePanel(); }; r.appendChild(re); r.appendChild(fb); r.appendChild(x); top.appendChild(r);
    sh.appendChild(top); sh.appendChild(el("p", "muted kfg-hint", "Hier oben steht nur Neues. Gesehene Einträge findest du danach unten unter „Gelesen, noch offen“."));
    sh.appendChild(el("div", "kfg-body")); bg.appendChild(sh);
    bg.addEventListener("click", function (e) { if (e.target === bg) closePanel(); });
    document.body.appendChild(bg); G.panel = bg; fillPanel();
    if (window.KFZurueck) { try { window.KFZurueck.push(function () { closePanel(true); }); } catch (e) {} }
    load(true);
  }
  function closePanel(fromBack) {
    if (!G.panel) return; try { G.panel.remove(); } catch (e) {} G.panel = null; G.shown = {};
    if (!fromBack && window.KFZurueck) { try { window.KFZurueck.pop(); } catch (e) {} }
    paint();
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && G.panel) closePanel(); });
  window.PortalGlocke = {
    /* ctx: {api, token(), sess(), openTab(name), relogin()} */
    button: function (h, ctx) {
      G.ctx = ctx; if (!lehrer()) return null;
      if (G.tok !== ctx.token()) { G.tok = ctx.token(); G.q = G.r = G.p = G.w = null; G.last = 0; G.toast = false; G.known = null; }
      var b = h("button", { type: "button", class: "btn ghost kfg-btn", onclick: openPanel }, h("span", { "aria-hidden": "true", text: "🔔" }), h("span", { class: "kfg-n", hidden: true }));
      setTimeout(function () { paint(); load(false); startPoll(); }, 0);
      return b;
    },
    reset: function () { G.q = G.r = G.p = G.w = G.zu = null; G.last = 0; G.toast = false; G.tok = ""; G.draft = null; G.known = null; G.st = null; if (G.panel) { try { G.panel.remove(); } catch (e) {} G.panel = null; } },
    _state: G, _items: function () { return listen(); }, entwuerfe: function () { return counts().entw; }, _aufloesen: aufloesen, _daten: seitenDaten, _literal: literal, load: load, open: openPanel
  };
})();

;
/* === aufgaben.js === */
/* „Meine Aufgaben“ im Briefings-Tab (nur Lehrkraft). Enthält KEINE Aufgaben-Daten: alles kommt nach dem Lehrer-Login vom Backend
   (aufgaben_list / aufgaben_update / aufgaben_nachricht, privates Blatt „Aufgaben“). Ausgabe nur per textContent. Kein Löschen: Erledigtes kann wieder geöffnet werden. */
(function () {
  var A = { d: null, err: "", busy: false, open: {}, saving: {} };
  var KATS = [["Beruflich/Schule", "🏫"], ["Services", "🧑‍💻"], ["X", "𝕏"], ["Kinder", "🧒"], ["Familie/Haushalt", "🏠"], ["Steuern & Behörden", "🧾"], ["Finanzen/Trading", "📈"], ["Gesundheit", "🩺"], ["Sonstiges", "📌"]];
  var KAT = {}; KATS.forEach(function (k) { KAT[k[0].toLowerCase()] = k[1]; });
  function katOf(it) { var c = String(it.category || ""); return KAT[c.toLowerCase()] ? KATS.filter(function (k) { return k[0].toLowerCase() === c.toLowerCase(); })[0][0] : "Sonstiges"; }
  function berlin(d) { return new Date(d.toLocaleString("en-US", { timeZone: "Europe/Berlin" })); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function fmt(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" }) : (s || ""); }
  function gruppe(it, heute, woche) { var f = it.due || it.date || ""; if (!f || f <= heute) return 0; return f <= woche ? 1 : 2; }
  function load(ctx) {
    A.busy = true; ctx.render();
    ctx.api({ action: "aufgaben_list", token: ctx.token() }).then(function (r) {
      A.busy = false;
      if (r.ok) { A.d = r; A.err = ""; } else if (r.relogin) return ctx.relogin(); else A.err = r.error === "unbekannte Aktion" ? "Das Backend kennt „Meine Aufgaben“ noch nicht (neue Code.gs-Version fehlt)." : (r.error || "Konnte nicht geladen werden.");
      ctx.render();
    });
  }
  function save(ctx, body, it, after) {
    body.token = ctx.token(); A.saving[it ? it.id : "msg"] = "speichert …"; ctx.render();
    ctx.api(body).then(function (r) {
      var k = it ? it.id : "msg";
      if (r.ok) { A.saving[k] = "✓ gespeichert"; if (after) after(r); } else if (r.relogin) return ctx.relogin(); else A.saving[k] = "⚠ nicht gespeichert: " + (r.error || "Fehler");
      ctx.render();
    });
  }
  function item(h, ctx, it) {
    var done = it.status === "erledigt", open = A.open[it.id];
    var cb = h("input", { type: "checkbox", "aria-label": "erledigt", checked: done, onchange: function () { var st = cb.checked ? "erledigt" : "offen"; save(ctx, { action: "aufgaben_update", id: it.id, status: st }, it, function () { it.status = st; }); } });
    var ta = h("textarea", { rows: "2", placeholder: "Kommentar an Grok Bot …", maxlength: "1500" }); ta.value = it.kommentar || "";
    return h("div", { class: "au-it glass" + (done ? " done" : "") },
      h("div", { class: "au-row" }, cb,
        h("div", { class: "au-tx", onclick: function () { A.open[it.id] = !open; ctx.render(); } },
          h("b", { text: it.title }),
          h("span", { class: "muted", text: [ctx.badge ? ctx.badge(it) : "", it.due ? "fällig " + fmt(it.due) : ""].filter(Boolean).join(" · ") }),
          it.kommentar && !open ? h("span", { class: "au-c", text: "💬 " + it.kommentar }) : null),
        done ? h("button", { class: "btn ghost small", text: "Wieder öffnen", onclick: function () { save(ctx, { action: "aufgaben_update", id: it.id, status: "offen" }, it, function () { it.status = "offen"; }); } }) : null),
      open ? h("div", { class: "au-det" }, it.details ? h("p", { text: it.details }) : null, it.source ? h("p", { class: "muted", text: "Quelle: " + it.source }) : null, ta,
        h("button", { class: "btn small", text: "Kommentar speichern", onclick: function () { var v = ta.value; save(ctx, { action: "aufgaben_update", id: it.id, kommentar: v }, it, function () { it.kommentar = v; }); } })) : null,
      A.saving[it.id] ? h("div", { class: "muted au-s", text: A.saving[it.id] }) : null);
  }
  window.PortalAufgaben = {
    reset: function () { A.d = null; A.err = ""; },
    view: function (h, ctx) {
      if (!A.d && !A.busy && !A.err) load(ctx);
      var head = h("h2", { text: "✅ Meine Aufgaben" });
      if (!A.d) return h("div", { class: "au" }, head, h("div", { class: "glass empty" }, h("p", { class: "muted", text: A.err || "Lade …" }), A.err ? h("button", { class: "btn small", text: "Erneut versuchen", onclick: function () { A.err = ""; load(ctx); } }) : null));
      var now = berlin(new Date()), heute = iso(now), w = new Date(now); w.setDate(w.getDate() + 7); var woche = iso(w);
      var offen = A.d.items.filter(function (x) { return x.status !== "erledigt"; }), erl = A.d.items.filter(function (x) { return x.status === "erledigt"; });
      offen.sort(function (a, b) { return (a.due || a.date || "9") < (b.due || b.date || "9") ? -1 : 1; });
      var B = ["⚠ heute/überfällig", "diese Woche", ""]; ctx.badge = function (x) { return x.status === "erledigt" ? "" : B[gruppe(x, heute, woche)]; };
      var dueSoon = offen.filter(function (x) { return gruppe(x, heute, woche) < 2; }).length;
      var msg = h("textarea", { rows: "3", placeholder: "Nachricht an Grok Bot (lese ich beim nächsten Briefing) …", maxlength: "2000" });
      return h("div", { class: "au" }, head,
        h("p", { class: "muted", text: offen.length + " offen · " + dueSoon + " heute/diese Woche fällig" }),
        KATS.map(function (k) { var l = offen.filter(function (x) { return katOf(x) === k[0]; }); if (!l.length) return null;
          var nah = l.filter(function (x) { return gruppe(x, heute, woche) < 2; }).length;
          return h("details", { class: "au-kat", open: nah > 0 || A.open["k:" + k[0]], ontoggle: function (e) { A.open["k:" + k[0]] = e.target.open; } },
            h("summary", { text: k[1] + " " + k[0] + " (" + l.length + (nah ? ", " + nah + " bald fällig" : "") + ")" }), l.map(function (x) { return item(h, ctx, x); })); }),
        !offen.length ? h("p", { class: "muted", text: "Keine offenen Aufgaben 🎉" }) : null,
        erl.length ? h("details", {}, h("summary", { text: "Erledigt (" + erl.length + ")" }), erl.map(function (x) { return item(h, ctx, x); })) : null,
        h("div", { class: "glass au-msg" }, h("b", { text: "💬 Nachricht an Grok Bot" }), msg,
          h("button", { class: "btn small", text: "Senden", onclick: function () { var t = msg.value.trim(); if (!t) return; save(ctx, { action: "aufgaben_nachricht", text: t }, null, function () { A.d.nachrichten.push({ zeit: Date.now(), text: t }); }); } }),
          A.saving.msg ? h("span", { class: "muted", text: " " + A.saving.msg }) : null,
          (A.d.nachrichten || []).slice(-3).map(function (m) { return h("div", { class: "muted au-c", text: new Date(m.zeit).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }) + ": " + m.text }); })),
        h("button", { class: "btn ghost small", text: A.busy ? "Lädt …" : "↻ Aufgaben aktualisieren", onclick: function () { load(ctx); } }));
    }
  };
})();

;
/* === wuensche.js === */
/* Portal „💡 Fehler / Wunsch“: Knopf + Formular für alle Angemeldeten, Liste für die Lehrkraft (Tab „Wünsche“).
   Daten: Portal-Backend (wunsch_senden, admin_wuensche, admin_wunsch_update). Identität kommt serverseitig aus der Sitzung.
   Der Knopf erscheint nur, wenn das Backend die Funktion meldet (payload.wuensche) – mit älterem Backend bleibt alles wie vorher.
   Getrennt vom „⚑ Fehler melden“ je Aufgabe (meldungen.js / Prüfungsfit). Alle Texte nur per textContent. */
(function () {
  "use strict";
  var MAXT = 1000, MAXB = 2000000;
  var L = { list: null, err: "", busy: false, st: "", typ: "", kl: "", open: {} };

  function el(tag, a, kids) { var e = document.createElement(tag); Object.keys(a || {}).forEach(function (k) { var v = a[k]; if (v == null) return; if (k === "text") e.textContent = v; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); }); return e; }

  /* Bild verkleinern (max. 1600 px, JPEG) -> data-URL, damit Handy-Fotos unter 2 MB bleiben */
  function shrink(file) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type)) return no("typ");
      var fr = new FileReader();
      fr.onerror = function () { no("lesen"); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { no("typ"); };
        img.onload = function () {
          var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          var q = 0.85, d = c.toDataURL("image/jpeg", q);
          while (d.length * 0.75 > MAXB && q > 0.3) { q -= 0.15; d = c.toDataURL("image/jpeg", q); }
          if (d.length * 0.75 > MAXB) return no("gross");
          ok(d);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function close() { var o = document.getElementById("wu-modal"); if (o) o.remove(); document.removeEventListener("keydown", esc); }
  function esc(e) { if (e.key === "Escape") close(); }

  function openForm(ctx) {
    close();
    var sess = ctx.sess(), lehrer = sess.rolle === "lehrer", info = ctx.info() || {}, bildOk = !!info.bild;
    var typ = "", bild = "";
    var tF = el("button", { type: "button", class: "wu-typ", "aria-pressed": "false", text: "🐞 Fehler", "data-typ": "Fehler" });
    var tW = el("button", { type: "button", class: "wu-typ", "aria-pressed": "false", text: "✨ Wunsch", "data-typ": "Wunsch" });
    [tF, tW].forEach(function (b) { b.addEventListener("click", function () { typ = b.getAttribute("data-typ"); tF.setAttribute("aria-pressed", String(typ === "Fehler")); tW.setAttribute("aria-pressed", String(typ === "Wunsch")); }); });
    var sel = el("select", { id: "wu-seite", "aria-label": "Welche Seite?" }, [el("option", { value: "", text: "– bitte wählen –" }), el("option", { value: "portal", text: "Portal allgemein" })]
      .concat((ctx.seiten() || []).filter(function (s) { return s && s.key; }).map(function (s) { return el("option", { value: s.key, text: s.titel || s.key }); }))
      .concat([el("option", { value: "sonstiges", text: "Sonstiges" })]));
    var ta = el("textarea", { id: "wu-text", maxlength: String(MAXT), rows: "5", placeholder: lehrer ? "Was ist aufgefallen / was soll anders werden?" : "Was ist passiert? Oder was wünschst du dir? (Bitte keine Namen, E-Mails oder Telefonnummern eingeben.)" });
    var cnt = el("div", { class: "wu-cnt", text: "0 / " + MAXT });
    ta.addEventListener("input", function () { cnt.textContent = ta.value.length + " / " + MAXT; });
    var prev = el("div", { class: "wu-prev" }), fin = el("input", { type: "file", accept: "image/*", id: "wu-bild" });
    var msg = el("p", { class: "err", role: "alert" });
    fin.addEventListener("change", function () {
      bild = ""; prev.replaceChildren(); msg.textContent = "";
      var f = fin.files && fin.files[0]; if (!f) return;
      shrink(f).then(function (d) { bild = d; var im = el("img", { alt: "Vorschau" }); im.src = d; prev.replaceChildren(im, el("button", { type: "button", class: "btn ghost small", text: "Bild entfernen", onclick: function () { bild = ""; fin.value = ""; prev.replaceChildren(); } })); },
        function (e) { fin.value = ""; msg.textContent = e === "gross" ? "Das Bild ist zu groß (höchstens 2 MB)." : "Das ist leider kein Bild, das wir lesen können."; });
    });
    var send = el("button", { type: "submit", class: "btn", text: "Abschicken" });
    var box = el("form", { class: "wu-box glass", role: "dialog", "aria-modal": "true", "aria-labelledby": "wu-h" }, [
      el("div", { class: "wu-top" }, [el("h3", { id: "wu-h", text: "💡 Fehler / Wunsch" }), el("button", { type: "button", class: "btn ghost small", text: "Schließen", onclick: close })]),
      el("p", { class: "muted small", text: lehrer ? "Landet im Blatt „Wünsche“." : "Hast du einen Fehler gefunden oder eine Idee, was besser werden kann? Schreib es hier – dein Lehrer liest alles." }),
      el("div", { class: "wu-lbl", text: "Was möchtest du melden?" }), el("div", { class: "wu-typs" }, [tF, tW]),
      el("label", { class: "wu-lbl", for: "wu-seite", text: "Wo?" }), sel,
      el("label", { class: "wu-lbl", for: "wu-text", text: "Beschreibung" }), lehrer ? null : el("p", { class: "muted small", text: "Bitte keine Namen, E-Mails oder Telefonnummern eingeben." }), ta, cnt,
      bildOk ? el("label", { class: "wu-lbl", for: "wu-bild", text: "Bildschirmfoto (freiwillig, max. 2 MB)" }) : null, bildOk ? fin : null, bildOk ? prev : null,
      msg, send]);
    box.addEventListener("submit", function (e) {
      e.preventDefault(); msg.textContent = "";
      if (!typ) { msg.textContent = "Bitte wähle „Fehler“ oder „Wunsch“."; return; }
      if (!sel.value) { msg.textContent = "Bitte wähle aus, wo es ist."; return; }
      var t = ta.value.trim(); if (!t) { msg.textContent = "Bitte schreib kurz, worum es geht."; return; }
      send.disabled = true; send.textContent = "Wird gesendet …";
      var body = { action: "wunsch_senden", token: ctx.token(), typ: typ, seite: sel.value, text: t.slice(0, MAXT) };
      if (bild && bildOk) body.bild = { data: bild };
      ctx.api(body).then(function (r) {
        if (r && r.ok) {
          box.replaceChildren(el("div", { class: "wu-done" }, [el("div", { class: "wu-big", text: "✅" }), el("h3", { text: "Danke!" }),
            el("p", { text: lehrer ? "Gespeichert." : "Deine Nachricht ist angekommen. Dein Lehrer schaut sie sich an." }),
            r.max ? el("p", { class: "muted small", text: "Heute: " + r.heute + " von " + r.max }) : null,
            el("button", { type: "button", class: "btn", text: "Fertig", onclick: close })]));
          return;
        }
        send.disabled = false; send.textContent = "Abschicken";
        if (r && r.relogin) { close(); ctx.relogin(); return; }
        msg.textContent = (r && r.error === "unbekannte Aktion") ? "Diese Funktion ist gleich da – bitte versuch es später noch einmal." : ((r && r.error) || "Hat leider nicht geklappt. Bitte später noch einmal versuchen.");
      });
    });
    var bg = el("div", { id: "wu-modal", class: "wu-bg", onclick: function (e) { if (e.target === bg) close(); } }, [box]);
    document.body.appendChild(bg); document.addEventListener("keydown", esc);
    setTimeout(function () { tF.focus(); }, 30);
  }

  function button(h, ctx) {
    if (!ctx.info()) return null;
    return h("button", { class: "btn ghost wu-btn", type: "button", "aria-label": "Fehler oder Wunsch melden", onclick: function () { openForm(ctx); } }, h("span", { text: "💡 " }), h("span", { class: "wu-l", text: "Fehler / Wunsch" }));
  }

  /* ---------- Lehrkraft: Liste ---------- */
  function load(ctx) {
    L.busy = true; L.err = ""; ctx.render();
    ctx.api({ action: "admin_wuensche", token: ctx.token() }).then(function (r) {
      L.busy = false;
      if (r.ok) L.list = r.items || [];
      else if (r.relogin) return ctx.relogin();
      else L.err = r.error === "unbekannte Aktion" ? "Das Portal-Backend kennt „Wünsche“ noch nicht (neue Version portal-7w bereitstellen)." : (r.error || "Fehler beim Laden.");
      ctx.render();
    });
  }
  function upd(ctx, x, patch, done) {
    ctx.api(Object.assign({ action: "admin_wunsch_update", token: ctx.token(), id: x.id }, patch)).then(function (r) {
      if (r.ok) Object.keys(patch).forEach(function (k) { x[k] = patch[k]; }); else L.err = r.error || "Speichern fehlgeschlagen";
      if (done) done(r.ok); ctx.render();
    });
  }
  function fdt(z) { return z ? new Date(z).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""; }
  var STC = { neu: "st-neu", "in Arbeit": "st-arb", erledigt: "st-ok", abgelehnt: "st-no" };
  function view(h, ctx) {
    if (!L.list && !L.busy && !L.err) { setTimeout(function () { load(ctx); }, 0); }
    if (!L.list) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: L.busy || !L.err ? "Wünsche werden geladen …" : L.err }), L.err ? h("div", { style: "margin-top:12px" }, h("button", { class: "btn small", text: "Erneut versuchen", onclick: function () { load(ctx); } })) : null);
    var all = L.list, kls = {}; all.forEach(function (x) { if (x.klasse) kls[x.klasse] = 1; });
    var list = all.filter(function (x) { return (!L.st || x.status === L.st) && (!L.typ || x.typ === L.typ) && (!L.kl || (L.kl === "-" ? !x.klasse : x.klasse === L.kl)); });
    /* 12.11.2026: Filter als Drop-downs (wie Dashboard, „überall Drop-downs“) statt Chip-Reihen; Werte L.st/L.typ/L.kl unverändert */
    var chips = function (opts, cur, pick, lab, cls) { var sel = h("select", { class: "wsel " + cls, "aria-label": lab });
      opts.forEach(function (o) { var op = h("option", { value: o[0], text: o[1] }); if (o[0] === cur) op.selected = true; sel.appendChild(op); });
      sel.value = cur; sel.addEventListener("change", function () { pick(sel.value); ctx.render(); });
      return h("label", { class: "wahl-f f-" + cls }, h("span", { class: "wahl-l", text: lab }), sel); };
    var cntSt = function (s) { return all.filter(function (x) { return x.status === s; }).length; };
    return h("div", { class: "wu-list" },
      h("div", { class: "src" }, all.length + " Einträge · Blatt „Wünsche“ · getrennt von den ⚑-Meldungen je Aufgabe ", h("button", { class: "btn ghost small", disabled: L.busy ? true : null, text: L.busy ? "Lädt …" : "↻ Aktualisieren", onclick: function () { load(ctx); } })),
      L.err ? h("div", { class: "banner", text: L.err }) : null,
      h("div", { class: "wahl", role: "group", "aria-label": "Filter" }, chips([["", "Alle Status"], ["neu", "neu (" + cntSt("neu") + ")"], ["in Arbeit", "in Arbeit (" + cntSt("in Arbeit") + ")"], ["erledigt", "erledigt"], ["abgelehnt", "abgelehnt"]], L.st, function (v) { L.st = v; }, "Status", "wsel-wust"),
      chips([["", "Alle Typen"], ["Fehler", "🐞 Fehler"], ["Wunsch", "✨ Wunsch"]], L.typ, function (v) { L.typ = v; }, "Typ", "wsel-wutyp"),
      chips([["", "Alle Klassen"]].concat(Object.keys(kls).sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); }).map(function (k) { return [k, k]; })).concat([["-", "Lehrkraft"]]), L.kl, function (v) { L.kl = v; }, "Klasse", "wsel-wukl")),
      list.length ? h("div", { class: "list" }, list.map(function (x) {
        var note = h("textarea", { class: "wu-note", rows: "2", placeholder: "Notiz (nur für dich)" }); note.value = x.notiz || "";
        var saved = h("span", { class: "muted small" });
        var stSel = h("select", { "aria-label": "Status", onchange: function (e) { upd(ctx, x, { status: e.target.value }); } }, ["neu", "in Arbeit", "erledigt", "abgelehnt"].map(function (s) { var o = h("option", { value: s, text: s }); if (s === x.status) o.selected = true; return o; }));
        var link = /^https:\/\/drive\.google\.com\//.test(x.bild) ? h("a", { href: x.bild, target: "_blank", rel: "noopener", text: "🖼 Screenshot" }) : (x.bild ? h("span", { class: "muted small", text: x.bild }) : null);
        return h("div", { class: "wu-item glass" },
          h("div", { class: "wu-meta" }, h("span", { class: "tag " + (x.typ === "Fehler" ? "test" : ""), text: x.typ === "Fehler" ? "🐞 Fehler" : "✨ Wunsch" }), h("span", { class: "tag " + (STC[x.status] || ""), text: x.status }),
            h("b", { text: (x.name || x.benutzer) }), h("span", { class: "muted small", text: (x.klasse ? x.klasse + " · " : "") + x.rolle + (x.rolle === "test" ? " (Testkonto)" : "") + " · " + fdt(x.zeit) })),
          h("div", { class: "muted small", text: "Seite: " + x.seite }),
          h("p", { class: "wu-txt", text: x.text }),
          h("div", { class: "wu-act" }, stSel, link, note, h("button", { class: "btn ghost small", text: "Notiz speichern", onclick: function () { upd(ctx, x, { notiz: note.value }, function (ok) { saved.textContent = ok ? "gespeichert" : ""; }); } }), saved));
      })) : h("div", { class: "glass empty" }, h("p", { class: "muted", text: all.length ? "Keine Einträge für diese Auswahl." : "Noch keine Fehler oder Wünsche eingegangen." })));
  }
  window.PortalWuensche = { button: button, open: openForm, view: view, reset: function () { L.list = null; L.err = ""; L.busy = false; close(); }, _state: L };
})();

;
/* === fragen.js === */
/* KM-79 (06.12.2026): Lehrer-Tab „Fragen“ – Übersicht ALLER Schülerfragen aus dem „❓ Frage stellen“-Knopf der Aufgaben:
   wer (Name nur hier, nur mit Lehrer-Sitzung), Klasse, Seite + Aufgabe mit Direktlink, Frage, Datum, Antwort (Datum, von wem) und Status.
   Filter: Klasse, Status (offen / beantwortet / geschlossen), Suche, Testkonten ein/aus.
   Daten: nur LESEN über vorhandene Aktionen – Selbstlern-Backend listQuestions + kiStatus (Portal-Token = SSO, serverseitig geprüft) und Portal-Backend
   admin_uebersicht (Konten -> Klasse). Kein neuer Endpunkt, keine Schreibzugriffe; Beantworten bleibt in der 🔔-Glocke (PortalGlocke).
   13.12.2026 (KI-Entwürfe mit Freigabe): Antworten der KI kommen als Entwurf (status „entwurf“, Feld entwurf {art,text,zeit}); hier mit
   „✓ Freigeben“ / „✏️ Bearbeiten & freigeben“ / „✍️ Selbst antworten“ (Aktionen entwurfFreigeben bzw. answer, nur mit Lehrer-Sitzung) und Filter „Entwürfe“.
   Zusätzlich die Fragen der Mathe-9-Gymnasium-Seite (PORTAL_G9_API, eigenes Backend; Aktionen gehen an das Backend der Frage).
   Verfasser je Frage wird nicht gespeichert. Deshalb kein Anspruch, wer die einzelne Antwort geschrieben hat; sichtbar steht „Verfasser wird nicht
   gespeichert“ und bei aktivem KI-Pfad der Klasse der Schülerhinweis (wie die Klasse ihn sieht), nicht nur als Tooltip.
   Ist ein Feld „klasse“ vom Backend da, hat es Vorrang. Alle Texte nur als Text (kein innerHTML). Keine Geheimnisse, keine Daten in Logs. */
(function () {
  "use strict";
  var SL = window.PORTAL_SL_API || "", G9 = window.PORTAL_G9_API || "", PAGE = 40;
  var F = { edit: {}, selbst: {}, txt: {}, tok: "", list: null, konten: null, ki: null, err: "", busy: false, auto: false, klasse: "", stat: "", q: "", test: false, max: PAGE, at: 0, req: 0 };
  function post(url, body) {
    var ctl = window.AbortController ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, 30000);
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), redirect: "follow", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }).then(function (j) { if (t) clearTimeout(t); return j; }, function () { if (t) clearTimeout(t); return { ok: false, error: "Keine Verbindung" }; });
  }
  function url(q) { return q && q.__src === "g9" ? G9 : SL; }
  function ms(v) { return typeof v === "number" ? v : (Date.parse(v) || 0); }
  function fdt(z) { return z ? new Date(z).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }) : "–"; }
  function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function klSort(a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); }
  function ohnePrefix(t) { t = String(t == null ? "" : t); var v; do { v = t; t = t.replace(/^\s*(?:\[?\s*(?:KI[- ]?)?Entwurf\s*\]?|\(\s*(?:KI[- ]?)?Entwurf\s*\))\s*(?:zu\b[^:\n]{0,80})?\s*[:\-–]\s*/i, ""); } while (t !== v); return t; }   /* 13.12.2026: wie der Server – „KI-Entwurf:“ / „Entwurf:“ / „KI-Entwurf zu:“ am Anfang entfernen */
  function roh(s) { s = String(s == null ? "" : s); return /^'[=+\-@]/.test(s) ? s.slice(1) : s; }   /* Backend schützt Zellen mit führendem ' */
  function kurz(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
  /* ---- Klasse je Frage: Konto-Liste (Portal) -> Klasse. Benutzer des Fragen-Kontos = Portal-Benutzer (bei 10a ohne „.10a“), sonst Name. ---- */
  function kontenKarte(konten) {
    var byU = {}, byN = {}, dup = {}, prim = {};
    (konten || []).forEach(function (k) {
      if (!k || k.rolle === "lehrer") return;
      var kl = String(k.klasse || "").toLowerCase(), u = norm(k.benutzer), u2 = norm(String(k.benutzer || "").replace(/\.10a$/i, "")), n = norm(k.name);
      var test = k.rolle === "test" || /^test\./i.test(String(k.benutzer || ""));
      var v = { klasse: kl, test: test };
      if (u) { byU[u] = v; prim[u] = 1; }
      /* Alias ohne „.10a“ nur, wenn der Kurzname nicht schon ein anderes Konto (andere Klasse) ist. Primärnamen werden nie verdrängt. */
      if (u2 && u2 !== u) {
        if (prim[u2]) { /* Kurzform kollidiert mit fremdem Benutzername – Alias weglassen */ }
        else if (byU[u2] && byU[u2].klasse !== kl) delete byU[u2];
        else if (!byU[u2]) byU[u2] = v;
      }
      if (n) {
        if (byN[n] && byN[n].klasse !== kl) dup[n] = 1;
        else if (byN[n] && byN[n].test && !test) byN[n] = v;   /* gleiches Klasse+Name: Schüler vor Testkonto */
        else if (!(byN[n] && !byN[n].test && test)) byN[n] = v;
      }
    });
    Object.keys(dup).forEach(function (n) { delete byN[n]; });
    return { u: byU, n: byN };
  }
  function normalisiere(list, konten, kiKl) {
    var km = kontenKarte(konten), ki = {};
    (kiKl || []).forEach(function (k) { ki[String(k).toLowerCase()] = 1; });
    return (list || []).map(function (q) {
      var z = km.u[norm(q.user)] || km.n[norm(q.name)] || null;
      var kl = String(q.klasse || (z && z.klasse) || "").toLowerCase();
      var test = /^test\./i.test(String(q.user || "")) || !!(z && z.test);
      var st = q.status === "entwurf" ? "entwurf" : q.status === "missbrauch" ? "missbrauch" : q.status === "erledigt" ? "erledigt" : (q.antwort ? "beantwortet" : "offen");
      return { q: q, id: (q.__src === "g9" ? "g9:" : "") + String(q.id), z: ms(q.zeit), za: ms(q.beantwortet), gel: ms(q.gelesen), name: String(q.name || q.user || ""), klasse: kl, test: test, st: st,
        grp: st === "entwurf" ? "entwurf" : st === "offen" ? "offen" : st === "beantwortet" ? "beantwortet" : "zu", ki: !!(kl && ki[kl]) };
    }).sort(function (a, b) { return (b.st === "entwurf") - (a.st === "entwurf") || b.z - a.z; });
  }
  function load(rr) {
    var c = F.ctx; if (!c || F.busy) return;
    var tok = c.token(), hatte = !!F.list;
    F.busy = true; F.err = ""; F.req = (F.req || 0) + 1; var req = F.req;
    if (hatte && rr) rr();   /* „Lädt …“ sofort; Erstladen zeigt das schon über !F.list (kein verschachteltes render) */
    var a = SL ? post(SL, { action: "listQuestions", ptoken: tok }) : Promise.resolve({ ok: false, error: "Backend nicht eingetragen" });
    var b = c.admin && c.admin() ? Promise.resolve(c.admin()) : c.api({ action: "admin_uebersicht", token: tok });
    var k = SL ? post(SL, { action: "kiStatus", ptoken: tok }) : Promise.resolve({ ok: false });
    var g = G9 ? post(G9, { action: "listQuestions", ptoken: tok }) : Promise.resolve(null);   /* altes gym9-Backend / ohne Adresse: einfach ohne */
    Promise.all([a, b, k, g]).then(function (r) {
      if (req !== F.req || F.tok !== tok) return;   /* veraltet nach reset() / Tokenwechsel */
      F.busy = false; F.at = Date.now();
      if (r[1] && r[1].relogin && c.relogin) return c.relogin();
      if (r[0] && r[0].ok) {
        F.konten = r[1] && r[1].ok ? (r[1].konten || []) : null;
        F.ki = r[2] && r[2].ok ? (r[2].klassen || []) : null;
        F.modus = r[0].modus || (r[2] && r[2].modus) || "";
        F.raw = (r[0].questions || []).concat(r[3] && r[3].ok ? (r[3].questions || []).map(function (q) { q.__src = "g9"; return q; }) : []); F.list = normalisiere(F.raw, F.konten, F.ki); F.err = F.konten ? "" : "Klassen konnten nicht zugeordnet werden (Konten nicht ladbar).";
      } else { F.err = (r[0] && r[0].error === "Nicht berechtigt.") ? "Keine Berechtigung für die Fragen (Portal-Sitzung nicht freigeschaltet)." : "Fragen nicht ladbar: " + ((r[0] && r[0].error) || "Fehler"); }
      if (rr) rr();
    });
  }
  function reset() { F.req = (F.req || 0) + 1; F.tok = ""; F.list = null; F.raw = null; F.konten = null; F.ki = null; F.err = ""; F.busy = false; F.edit = {}; F.selbst = {}; F.txt = {}; F.auto = false; F.max = PAGE; F.at = 0; F.klasse = ""; F.stat = ""; F.q = ""; F.test = false; }
  var STAT = [["", "Alle"], ["entwurf", "🤖 Entwürfe"], ["offen", "Offen"], ["beantwortet", "Beantwortet"], ["zu", "Geschlossen"]];
  var BADGE = { entwurf: ["🤖 KI-Entwurf · wartet auf Freigabe", "e"], offen: ["offen", "o"], beantwortet: ["✓ beantwortet", "b"], erledigt: ["geschlossen", "z"], missbrauch: ["🚫 Missbrauch", "m"] };
  function passtSuche(x, t) {
    if (!t) return true; var K = window.KFAntworten, hay = [x.name, x.klasse, roh(x.q.frage), roh(x.q.antwort), K ? K.aufgabe(x.q) : "", x.q.seite, x.q.taskId].join(" ").toLowerCase();
    return t.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function basis(x) { return (F.test || !x.test) && passtSuche(x, F.q.trim().toLowerCase()); }
  function sichtbar(x) { return basis(x) && (!F.klasse || (F.klasse === "?" ? !x.klasse : x.klasse === F.klasse)) && (!F.stat || x.grp === F.stat); }
  function kartenText(x) { var t = String(x.q.task || ""), p = t.split(" | "); p.shift(); return kurz(p.join(" · ").replace(/✓ gelöst/g, ""), 500); }
  /* ---- 13.12.2026: KI-Entwurf freigeben / bearbeiten / selbst antworten ---- */
  function redraw() { if (F.redraw) F.redraw(); }
  function senden(x, body, fertig, msg, knoepfe) {
    knoepfe.forEach(function (b) { b.disabled = true; }); msg.className = "muted fr-msg"; msg.textContent = "wird gesendet …";
    body.ptoken = F.ctx.token(); body.id = x.q.id;
    post(url(x.q), body).then(function (r) {
      knoepfe.forEach(function (b) { b.disabled = false; });
      if (r && r.ok) {
        fertig(r); delete F.edit[x.id]; delete F.selbst[x.id]; delete F.txt[x.id];
        F.list = normalisiere(F.raw, F.konten, F.ki); redraw();
        if (window.PortalGlocke && window.PortalGlocke.load) window.PortalGlocke.load(true);
      } else { msg.className = "fr-msg fr-err"; msg.textContent = "⚠ " + ((r && r.error) || "nicht gesendet"); }
    });
  }
  function entwurfBox(h, x) {
    var q = x.q, e = q.entwurf || {}, art = e.art || "antwort", edit = !!F.edit[x.id] && art !== "erledigt";
    var msg = h("span", { class: "muted fr-msg", "aria-live": "polite" });
    var info = art === "missbrauch" ? "Vorschlag der KI: als Missbrauch markieren (Frage ohne Bezug zur Aufgabe; zählt für die Sperre). Antwort an den Schüler:" : art === "erledigt" ? "Vorschlag der KI: ohne Antwort schließen." : "";
    var text = art === "erledigt" ? "" : ohnePrefix(roh(e.text || (art === "missbrauch" ? "(Standardantwort)" : "")));
    var ta = null;
    if (edit) {
      ta = h("textarea", { class: "fr-ta", rows: "6", maxlength: "8000", "aria-label": "KI-Entwurf bearbeiten" });
      ta.value = F.txt[x.id] != null ? F.txt[x.id] : text; ta.addEventListener("input", function () { F.txt[x.id] = ta.value; });
      setTimeout(function () { try { ta.focus(); } catch (er) {} }, 0);
    }
    var frei = h("button", { class: "btn small fr-frei", type: "button", text: edit ? "✓ Bearbeitet freigeben" : "✓ Freigeben" });
    var bearb = art === "erledigt" ? null : h("button", { class: "btn ghost small fr-bearb", type: "button", text: edit ? "Abbrechen" : "✏️ Bearbeiten & freigeben" });
    var kn = [frei]; if (bearb) kn.push(bearb);
    frei.addEventListener("click", function () {
      var body = { action: "entwurfFreigeben" }, neu = ta ? ta.value.trim() : "";
      if (ta && !neu) { msg.textContent = "Bitte einen Text schreiben."; return; }
      if (ta && neu !== text) body.text = neu;
      senden(x, body, function (r) {
        var t = body.text || text; delete q.entwurf; q.beantwortet = r.beantwortet || Date.now(); q.gelesen = null;
        if (art === "missbrauch") { q.status = "missbrauch"; q.antwort = t; }
        else if (art === "erledigt") q.status = "erledigt";
        else { q.status = "beantwortet"; q.antwort = t; q.quelle = body.text ? "ki-bearbeitet" : "ki"; }
      }, msg, kn);
    });
    if (bearb) bearb.addEventListener("click", function () { if (F.edit[x.id]) { delete F.edit[x.id]; delete F.txt[x.id]; } else { F.edit[x.id] = 1; F.selbst[x.id] = 0; } redraw(); });
    return h("div", { class: "fr-an fr-ent" },
      h("div", { class: "fr-anh" }, h("b", { text: "🤖 KI-Entwurf" }), h("span", { class: "muted", text: " · " + fdt(ms(e.zeit)) + " · der Schüler sieht ihn erst nach deiner Freigabe" })),
      info ? h("div", { class: "muted fr-info", text: info }) : null,
      edit ? ta : (text ? h("div", { class: "fr-at", text: text }) : null),
      h("div", { class: "fr-act" }, kn, msg));
  }
  function selbstBox(h, x) {
    var q = x.q, msg = h("span", { class: "muted fr-msg", "aria-live": "polite" });
    var ta = h("textarea", { class: "fr-ta", rows: "5", maxlength: "8000", placeholder: "Deine Antwort an die Schülerin / den Schüler …", "aria-label": "Eigene Antwort" });
    ta.value = F.txt["s:" + x.id] || ""; ta.addEventListener("input", function () { F.txt["s:" + x.id] = ta.value; });
    setTimeout(function () { try { ta.focus(); } catch (er) {} }, 0);
    var send = h("button", { class: "btn small fr-send", type: "button", text: "Antwort senden" });
    var ab = h("button", { class: "btn ghost small", type: "button", text: "Abbrechen", onclick: function () { delete F.selbst[x.id]; delete F.txt["s:" + x.id]; redraw(); } });
    send.addEventListener("click", function () {
      var t = ta.value.trim(); if (!t) { msg.textContent = "Bitte eine Antwort schreiben."; return; }
      senden(x, { action: "answer", answer: t }, function (r) { delete q.entwurf; q.status = "beantwortet"; q.antwort = t; q.quelle = "lehrkraft"; q.beantwortet = r.beantwortet || Date.now(); q.gelesen = null; delete F.txt["s:" + x.id]; }, msg, [send, ab]);
    });
    return h("div", { class: "fr-an fr-own" }, h("div", { class: "fr-anh" }, h("b", { text: "✍️ Eigene Antwort" }), q.entwurf ? h("span", { class: "muted", text: " · ersetzt den KI-Entwurf" }) : null), ta, h("div", { class: "fr-act" }, send, ab, msg));
  }
  function card(h, x) {
    var q = x.q, K = window.KFAntworten, b = BADGE[x.st];
    var kopf = h("div", { class: "fr-kopf" }, h("span", { class: "fr-b " + b[1], text: b[0] }),
      h("b", { text: x.name || "–" }), h("span", { class: "muted", text: "Klasse " + (x.klasse || "–") + " · " + fdt(x.z) }), x.test ? h("span", { class: "fr-b t", text: "Testkonto" }) : null);
    var aufg = K ? K.aufgabe(q) : String(q.taskId || ""), ktx = kartenText(x);
    var teile = [kopf,
      h("div", { class: "fr-auf" }, h("span", { text: aufg }), h("span", { class: "muted", text: " · Seite: " + (q.seite || "–") })),
      ktx ? h("details", { class: "fr-task" }, h("summary", { text: "📄 Aufgabentext anzeigen ▾" }), h("div", { class: "muted", text: ktx })) : null,
      h("div", { class: "fr-fr" }, h("b", { text: "Frage: " }), h("span", { text: "„" + roh(q.frage) + "“" }))];
    if (q.antwort) {
      teile.push(h("div", { class: "fr-an" }, h("div", { class: "fr-anh" }, h("b", { text: "Antwort" }),
        h("span", { class: "muted", text: " · " + fdt(x.za) + " · " }),
        h("span", { class: "fr-von", text: x.st === "missbrauch" ? "automatische Standardantwort" : q.quelle === "ki" ? "KI-Entwurf, von dir freigegeben" : q.quelle === "ki-bearbeitet" ? "KI-Entwurf, von dir bearbeitet und freigegeben" : q.quelle === "lehrkraft" ? "von dir geschrieben" : "Verfasser wird nicht gespeichert" }),
        x.st !== "missbrauch" && x.ki ? h("span", { class: "muted", text: " · Schülerhinweis dieser Klasse: mit KI-Hilfe, von der Lehrkraft geprüft" }) : null,
        h("span", { class: "muted", text: x.gel ? " · von Schüler gelesen " + fdt(x.gel) : " · noch nicht gelesen" })),
        h("div", { class: "fr-at", text: roh(q.antwort) })));
    } else if (x.st === "erledigt") teile.push(h("div", { class: "fr-an muted", text: "Ohne Antwort geschlossen." }));
    else if (x.st === "offen") teile.push(h("div", { class: "fr-an muted", text: q.entwurfVerworfen ? "Noch keine Antwort (KI-Entwurf verworfen)." : "Noch keine Antwort." }));
    if (x.st === "entwurf") teile.push(entwurfBox(h, x));
    if ((x.st === "entwurf" || x.st === "offen") && F.selbst[x.id]) teile.push(selbstBox(h, x));
    var acts = [];
    if (K) acts.push(h("a", { class: "btn small", href: K.link(q, "portal"), target: "_blank", rel: "noopener", text: "Zur Aufgabe ›" }));
    if ((x.st === "offen" || x.st === "entwurf") && !F.selbst[x.id]) acts.push(h("button", { class: "btn ghost small fr-selbst", type: "button", text: "✍️ Selbst antworten", onclick: function () { F.selbst[x.id] = 1; F.edit[x.id] = 0; redraw(); } }));
    teile.push(h("div", { class: "fr-act" }, acts));
    return h("div", { class: "glass fr-it" + (x.st === "offen" ? " offen" : x.st === "entwurf" ? " entwurf" : ""), "data-fid": x.id }, teile);
  }
  function view(h, rr, ctx) {
    F.ctx = ctx || {};
    var sess = F.ctx.sess ? F.ctx.sess() : null, tok = F.ctx.token ? F.ctx.token() : "";
    if (!(sess && sess.rolle === "lehrer" && tok)) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Die Fragen-Übersicht ist nur für die Lehrkraft nach der Anmeldung sichtbar." }));
    if (F.tok !== tok) { reset(); F.tok = tok; }
    if (!F.list && !F.busy && !F.auto) { F.auto = true; load(rr); }
    if (!F.list) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: F.busy ? "Lädt …" : (F.err || "Keine Daten.") }),
      !F.busy ? h("button", { class: "btn ghost small", type: "button", text: "↻ Erneut laden", onclick: function () { F.auto = true; load(rr); } }) : null);
    var root = h("div", { class: "fr" }), chipsBox = h("div", {}), listBox = h("div", {}), zaehl = h("b", {});
    var inp = h("input", { type: "search", class: "fr-s", placeholder: "Suchen: Name, Aufgabe, Text …", "aria-label": "Fragen durchsuchen", value: F.q, autocomplete: "off" });
    function chips(label, opts, cur, set) {
      return h("div", { class: "chips fr-chips", role: "group", "aria-label": label }, opts.map(function (o) {
        return h("button", { type: "button", "aria-pressed": cur === o[0] ? "true" : "false", text: o[1] + " (" + o[2] + ")", onclick: function () { set(o[0]); F.max = PAGE; draw(); } }); }));
    }
    function draw() {
      var all = F.list, bas = all.filter(basis);
      var kl = {}, ohne = 0; bas.forEach(function (x) { if (x.klasse) kl[x.klasse] = 1; else ohne++; });
      var kOpts = [["", "Alle Klassen", bas.length]].concat(Object.keys(kl).sort(klSort).map(function (k) { return [k, k, bas.filter(function (x) { return x.klasse === k; }).length]; }));
      if (ohne) kOpts.push(["?", "ohne Zuordnung", ohne]);
      if (F.klasse && !kOpts.some(function (o) { return o[0] === F.klasse; })) F.klasse = "";
      var byK = bas.filter(function (x) { return !F.klasse || (F.klasse === "?" ? !x.klasse : x.klasse === F.klasse); });
      var sOpts = STAT.map(function (s) { return [s[0], s[1], s[0] ? byK.filter(function (x) { return x.grp === s[0]; }).length : byK.length]; });
      chipsBox.replaceChildren(chips("Klasse", kOpts, F.klasse, function (v) { F.klasse = v; }), chips("Status", sOpts, F.stat, function (v) { F.stat = v; }));
      var l = all.filter(sichtbar); zaehl.textContent = l.length + (l.length === 1 ? " Frage" : " Fragen");
      var out = l.slice(0, F.max).map(function (x) { return card(h, x); });
      if (!l.length) out = [h("div", { class: "glass empty" }, h("p", { class: "muted", text: all.length ? "Keine Fragen mit diesen Filtern." : "Noch keine Fragen gestellt." }))];
      if (l.length > F.max) out.push(h("div", { class: "fr-mehr" }, h("button", { class: "btn ghost", type: "button", text: "Mehr anzeigen (" + (l.length - F.max) + " weitere)", onclick: function () { F.max += PAGE; draw(); } })));
      listBox.replaceChildren.apply(listBox, out);
    }
    F.redraw = function () { if (root.isConnected) draw(); };
    inp.addEventListener("input", function () { F.q = inp.value; F.max = PAGE; draw(); });
    var tst = h("input", { type: "checkbox", id: "frTest" }); tst.checked = F.test; tst.addEventListener("change", function () { F.test = tst.checked; F.max = PAGE; draw(); });
    var top = h("div", { class: "glass fr-top" },
      h("div", { class: "fr-row" }, zaehl, h("span", { class: "muted", text: F.at ? "Stand " + new Date(F.at).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "" }),
        h("button", { class: "btn ghost small", type: "button", disabled: F.busy ? true : null, text: F.busy ? "Lädt …" : "↻ Aktualisieren", onclick: function () { if (F.busy) return; F.auto = true; load(rr); } })),
      chipsBox, h("div", { class: "fr-row" }, inp, h("label", { class: "fr-test muted", for: "frTest" }, tst, h("span", { text: " Testkonten zeigen" }))),
      F.err ? h("div", { class: "muted", text: "⚠ " + F.err }) : null,
      h("div", { class: "muted fr-hinweis", text: (F.modus === "direkt" ? "KI-Antworten gehen direkt an die Schüler (Modus „direkt“). " : "KI-Antworten sind Entwürfe: Schüler sehen sie erst nach deiner Freigabe. ") + "„Selbst antworten“ verwirft den KI-Entwurf, und du schreibst eine eigene Antwort. Fehler melden (⚑) und Wünsche stehen in den Tabs „Meldungen“ und „Wünsche“." }));
    root.appendChild(top); root.appendChild(listBox); draw();
    return root;
  }
  window.PortalFragen = { view: view, reset: reset, entwuerfe: function () { return (F.list || []).filter(function (x) { return x.st === "entwurf"; }).length; }, _state: F, _normalisiere: normalisiere, _kontenKarte: kontenKarte };
})();

;
/* === luecken.js === */
/* Portal-Tab „Lücken“ (Meine Lücken 10a): Heatmap Schüler × Thema, Override je Zelle, „Neu berechnen“, Meldungen aus ⚑.
   Daten: Portal-Backend (admin_luecken*, ab portal-7l). Ohne neues Backend: Hinweis „kommt mit dem nächsten Deploy“. Alle Texte per textContent. */
(function () {
  var M = { d: null, err: "", busy: false, sel: "", zeigTest: false };
  var ST = { offen: "offen", naechstes: "als Nächstes", stark: "stark", geschafft: "geschafft ✅", zuWenig: "zu wenig Daten", aus: "aus" };
  /* 24.11.2026 (portal-8f): Hilfe/Abbrüche/Arbeitszeit der letzten 7 Tage je Schüler × Thema (hilfe7) und „übt mit Hilfe“ (zus). Ohne neues Backend fehlt beides einfach. */
  function h7(u, t) { var x = M.d && M.d.hilfe7 && M.d.hilfe7[u] && M.d.hilfe7[u][t]; return x && (x.n || x.abbr) ? x : null; }
  function mmss(sek) { sek = Math.round(+sek || 0); return Math.floor(sek / 60) + ":" + ("0" + (sek % 60)).slice(-2) + " min"; }
  function h7txt(x) { if (!x) return "Letzte 7 Tage: nichts geübt"; return "Letzte 7 Tage: " + x.n + " Aufgabe" + (x.n === 1 ? "" : "n") + " (" + x.sauber + " sauber, " + x.mitTipp + " mit Tipp/Fehlversuch, " + x.loes + "× Lösung angesehen)" +
    (x.abbr ? " · " + x.abbr + "× abgebrochen" : "") + (x.tipps ? " · " + x.tipps + " Tipps" : "") + (x.sek ? " · typische Arbeitszeit " + mmss(x.sek) + " je Aufgabe (nur Info)" : ""); }
  function zusTxt(c) { return c && c.zus === "mitHilfe" ? " · übt mit Hilfe 🤝" : c && c.zus === "neu" && (c.status === "offen") ? " · noch nicht angefangen" : ""; }
  function farbe(c) { if (!c) return "#eee"; if (c.status === "geschafft") return "#bdeccb"; if (c.status === "aus") return "#ddd"; if (c.s === null || c.s === "" || c.s === undefined) return "#f3f0ff";
    var s = Math.max(0, Math.min(1, +c.s)); return "hsl(" + Math.round(120 - 120 * s) + ",75%," + Math.round(88 - 18 * s) + "%)"; }
  function load(ctx, rr, aktion) { M.busy = true; M.err = ""; rr();
    ctx.api({ action: aktion || "admin_luecken", token: ctx.token() }).then(function (r) {
      if (aktion && r && r.ok) return load(ctx, rr);
      M.busy = false; if (r && r.ok) M.d = r; else M.err = r && r.error === "unbekannte Aktion" ? "Das Lücken-Backend ist noch nicht deployt (portal-7l)." : (r && r.error) || "Keine Verbindung."; rr(); }); }
  function ov(ctx, rr, u, t, w) { M.busy = true; rr(); ctx.api({ action: "admin_luecken_override", token: ctx.token(), benutzer: u, thema: t, wert: w }).then(function (r) { if (!r || !r.ok) { M.busy = false; M.err = (r && r.error) || "Fehler"; return rr(); } load(ctx, rr); }); }
  function mst(ctx, rr, id, st) { ctx.api({ action: "admin_luecken_meldung", token: ctx.token(), id: id, status: st }).then(function (r) { if (r && r.ok) M.d.meldungen.forEach(function (m) { if (m.id === id) m.status = st; }); else M.err = (r && r.error) || "Fehler"; rr(); }); }
  /* 12.11.2026 (Paulius): Name anklicken → Detail mit Spinnennetz (inline-SVG, keine Bibliothek). Nur vorhandene admin_luecken-Daten:
     c.s = Schwierigkeit 0..1 (≥ 0,4 = Lücke) → erreicht = (1 − s) · 100 %. Klassen-Schnitt ebenso aus M.d.klasse. */
  var SVG = "http://www.w3.org/2000/svg";
  function sv(tag, a, txt) { var e = document.createElementNS(SVG, tag); Object.keys(a || {}).forEach(function (k) { e.setAttribute(k, a[k]); }); if (txt != null) e.textContent = txt; return e; }
  function erreicht(c) { if (!c) return null; if (c.s === null || c.s === "" || c.s === undefined) return c.status === "geschafft" ? 100 : null; return Math.round(100 * (1 - Math.max(0, Math.min(1, +c.s)))); }
  function art(c) { if (!c || c.status === "zuWenig" || (c.status !== "geschafft" && erreicht(c) === null)) return "grau"; if (c.status === "geschafft") return "gruen"; if (c.status === "aus") return "aus";
    if (c.status === "offen") return "rot"; if (c.status === "naechstes") return "orange"; return "stark"; }
  var FARBE = { rot: "#dc2626", orange: "#f59e0b", gruen: "#16a34a", grau: "#94a3b8", aus: "#94a3b8", stark: "#2563eb" };
  var ORD = { rot: 0, orange: 1, stark: 2, gruen: 3, grau: 4, aus: 5 };
  function kurzT(t, n) { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
  function radar(T, s, kl) {
    var n = T.length, W = 360, Hh = 330, cx = W / 2, cy = Hh / 2 + 4, R = 112, maxL = n > 10 ? 12 : 18;
    var svg = sv("svg", { viewBox: "0 0 " + W + " " + Hh, class: "lk-radar", role: "img", "aria-label": "Spinnennetz: erreichter Anteil je Thema" });
    function pt(i, v) { var a = -Math.PI / 2 + 2 * Math.PI * i / n, r = R * v / 100; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
    [25, 50, 75, 100].forEach(function (g) { var p = T.map(function (t, i) { return pt(i, g).join(","); }).join(" ");
      svg.appendChild(sv("polygon", { points: p, fill: "none", stroke: "currentColor", "stroke-opacity": g === 100 ? ".35" : ".15" }));
      svg.appendChild(sv("text", { x: cx + 3, y: cy - R * g / 100 + 10, "font-size": "9", fill: "currentColor", "fill-opacity": ".55" }, g + "%")); });
    T.forEach(function (t, i) { var c = s.zellen[t.id], k = art(c), e = pt(i, 100), l = pt(i, 100 + (n > 10 ? 16 : 20));
      var ax = sv("line", { x1: cx, y1: cy, x2: e[0], y2: e[1], stroke: FARBE[k], "stroke-width": k === "rot" || k === "orange" ? "2.2" : "1.2", "stroke-opacity": k === "grau" || k === "aus" ? ".7" : ".9" });
      if (k === "grau" || k === "aus") ax.setAttribute("stroke-dasharray", "4 3"); svg.appendChild(ax);
      var anc = Math.abs(l[0] - cx) < 8 ? "middle" : (l[0] > cx ? "start" : "end");
      var tx = sv("text", { x: l[0], y: l[1] + 3, "text-anchor": anc, "font-size": n > 10 ? "9.5" : "11", "font-weight": k === "rot" || k === "orange" ? "700" : "500", fill: k === "stark" ? "currentColor" : FARBE[k] }, kurzT(t.titel, maxL));
      tx.appendChild(sv("title", {}, t.titel + " · " + (erreicht(c) === null ? "zu wenig Daten" : erreicht(c) + " %"))); svg.appendChild(tx); });
    if (kl) { var kp = T.map(function (t, i) { var v = kl[t.id]; return pt(i, v === undefined || v === null || v === "" ? 0 : 100 * (1 - +v)).join(","); }).join(" ");
      svg.appendChild(sv("polygon", { points: kp, fill: "none", stroke: "#64748b", "stroke-width": "1.2", "stroke-dasharray": "3 3", class: "lk-kl" })); }
    var sp = T.map(function (t, i) { var v = erreicht(s.zellen[t.id]); return pt(i, v === null ? 0 : v).join(","); }).join(" ");
    svg.appendChild(sv("polygon", { points: sp, fill: "#6d4aff", "fill-opacity": ".18", stroke: "#6d4aff", "stroke-width": "2", class: "lk-sch" }));
    T.forEach(function (t, i) { var c = s.zellen[t.id], v = erreicht(c); if (v === null) return; var p = pt(i, v);
      var dot = sv("circle", { cx: p[0], cy: p[1], r: "3.6", fill: FARBE[art(c)], stroke: "#fff", "stroke-width": "1" }); dot.appendChild(sv("title", {}, t.titel + ": " + v + " %")); svg.appendChild(dot); });
    return svg;
  }
  var SH = null;
  function schliesse(fromBack) { if (!SH) return; try { SH.remove(); } catch (e) {} SH = null; M.detail = ""; if (!fromBack && window.KFZurueck) { try { window.KFZurueck.pop(); } catch (e) {} } }
  function detail(h, u) {
    schliesse(); var s = M.d && M.d.schueler.filter(function (x) { return x.benutzer === u; })[0]; if (!s) return; M.detail = u;
    var T = M.d.themen.filter(function (t) { var c = s.zellen[t.id]; return !c || c.status !== "aus"; });
    var l = T.map(function (t) { var c = s.zellen[t.id]; return { t: t, c: c, k: art(c), v: erreicht(c) }; })
      .sort(function (a, b) { return (ORD[a.k] - ORD[b.k]) || ((a.c && a.c.rang || 99) - (b.c && b.c.rang || 99)) || ((a.v === null ? 101 : a.v) - (b.v === null ? 101 : b.v)); });
    var nL = l.filter(function (x) { return x.k === "rot"; }).length, nG = l.filter(function (x) { return x.k === "gruen"; }).length;
    var bg = h("div", { class: "sheet-bg lk-bg", onclick: function (e) { if (e.target === bg) schliesse(); } });
    var sh = h("div", { class: "sheet glass lk-sheet", role: "dialog", "aria-modal": "true", "aria-label": "Lücken von " + s.name },
      h("div", { class: "lk-top" }, h("h3", { text: "🕸️ " + s.name }), h("button", { class: "btn ghost small", type: "button", text: "Schließen", onclick: function () { schliesse(); } })),
      h("p", { class: "muted lk-sum", text: nL + (nL === 1 ? " offene Lücke" : " offene Lücken") + " · " + nG + " geschafft · " + T.length + " Themen" }),
      h("div", { class: "lk-chart" }, radar(T, s, M.d.klasse)),
      h("div", { class: "lk-leg" }, [["#6d4aff", "erreicht (" + s.name.split(/\s+/)[0] + ")", ""], ["#64748b", "Klassen-Schnitt", "d"], [FARBE.rot, "offene Lücke", ""], [FARBE.orange, "als Nächstes", ""], [FARBE.gruen, "geschafft", ""], [FARBE.grau, "zu wenig Daten", "d"]].map(function (x) {
        return h("span", {}, h("i", { class: x[2] ? "d" : "", style: "border-color:" + x[0] + ";background:" + (x[2] ? "transparent" : x[0]) }), x[1]); })),
      h("div", { class: "lk-list" }, l.map(function (x) {
        return h("div", { class: "lk-row " + x.k, title: x.t.titel + (x.c && x.c.grund ? " · " + x.c.grund : "") },
          h("div", { class: "lk-rt" }, h("b", { text: x.t.titel }), h("span", { class: "lk-st", text: (x.c && x.c.rang ? "#" + x.c.rang + " " : "") + (x.c ? (ST[x.c.status] || x.c.status) : "noch nicht berechnet") + (x.c && x.c.ov ? " ✋" : "") + (x.c && x.c.zus === "mitHilfe" ? " 🤝" : "") })),
          h("div", { class: "lk-bar" }, h("i", { style: "width:" + (x.v === null ? 0 : x.v) + "%;background:" + FARBE[x.k] })),
          h("span", { class: "lk-pc", text: x.v === null ? "–" : x.v + " %" }),
          h7(s.benutzer, x.t.id) ? h("div", { class: "muted small", style: "grid-column:1/-1;font-size:12px", text: h7txt(h7(s.benutzer, x.t.id)) }) : null);
      })),
      h("p", { class: "muted small", text: "Erreicht = 100 % − Schwierigkeit aus „Meine Lücken“ (ab 40 % Schwierigkeit gilt ein Thema als Lücke). Gestrichelt = Klassen-Schnitt bzw. zu wenig Daten." }));
    bg.appendChild(sh); document.body.appendChild(bg); SH = bg;
    if (window.KFZurueck) { try { window.KFZurueck.push(function () { schliesse(true); }); } catch (e) {} }
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && SH) schliesse(); });
  function dt(ms) { return ms ? new Date(ms).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }) : "–"; }
  window.PortalLuecken = { state: M, view: function (h, ctx, rr) {
    if (!M.d && !M.busy && !M.err) { load(ctx, rr); }
    var top = h("div", { class: "glass", style: "padding:10px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" },
      h("b", { text: "Meine Lücken · 10a" }), M.d ? h("span", { class: "muted", text: "berechnet " + dt(M.d.berechnet) + " · aktiv (7 T.): " + M.d.aktiv7 + " · Antworten: " + M.d.antworten7 + (M.d.zuordnungOffen ? " · ⚠ " + M.d.zuordnungOffen + " Namen ohne Zuordnung (Blatt LueckenZuordnung)" : "") }) : null,
      h("button", { class: "btn small", text: M.busy ? "Rechnet …" : "↻ Neu berechnen", disabled: M.busy ? "disabled" : null, onclick: function () { load(ctx, rr, "admin_luecken_neu"); } }),
      h("label", { class: "muted small" }, h("input", { type: "checkbox", checked: M.zeigTest ? "checked" : null, onchange: function (e) { M.zeigTest = e.target.checked; rr(); } }), " Testkonten zeigen"),
      M.err ? h("span", { class: "muted", text: M.err }) : null);
    if (!M.d) return h("div", {}, top, h("div", { class: "glass empty" }, h("p", { class: "muted", text: M.busy ? "Lädt …" : (M.err || "Keine Daten.") })));
    var T = M.d.themen, L = M.d.schueler.filter(function (s) { return M.zeigTest || !s.test; });
    var head = h("tr", {}, [h("th", { text: "Schüler/in" })].concat(T.map(function (t) { return h("th", { text: t.titel, style: "font-size:12px" }); })));
    var avg = h("tr", {}, [h("td", { text: "Klassen-Schnitt", style: "font-weight:700" })].concat(T.map(function (t) { var s = M.d.klasse[t.id]; return h("td", { text: s === undefined ? "–" : Math.round(s * 100) + " %", style: "text-align:center;background:" + farbe({ s: s }) }); })));
    var rows = L.map(function (s) {
      return h("tr", {}, [h("td", {}, h("button", { class: "lk-name", type: "button", title: "Spinnennetz und Lücken von " + s.name + " anzeigen", text: s.name + (s.test ? " (Test)" : ""), onclick: function () { detail(h, s.benutzer); } }))].concat(T.map(function (t) {
        var c = s.zellen[t.id], key = s.benutzer + "|" + t.id, txt = !c ? "–" : (c.rang ? "#" + c.rang + " " : "") + (c.s === null || c.s === "" ? "" : Math.round(c.s * 100) + "%") + (c.ov ? " ✋" : "") + (c.status === "geschafft" ? " ✅" : "") + (c.zus === "mitHilfe" ? " 🤝" : "") + (h7(s.benutzer, t.id) && (h7(s.benutzer, t.id).loes || h7(s.benutzer, t.id).abbr) ? " ⚠" : "");
        var td = h("td", { text: txt, title: c ? (ST[c.status] || c.status) + zusTxt(c) + " · " + (c.grund || "") + (M.d.hilfe7 ? "\n" + h7txt(h7(s.benutzer, t.id)) : "") : "noch nicht berechnet", style: "text-align:center;cursor:pointer;white-space:nowrap;background:" + farbe(c) + (M.sel === key ? ";outline:2px solid #6d4aff" : ""), onclick: function () { M.sel = M.sel === key ? "" : key; rr(); } });
        return td; })));
    });
    var tab = h("div", { class: "glass", style: "padding:10px;overflow-x:auto" }, h("table", { style: "border-collapse:collapse;width:100%;font-size:13px" }, h("thead", {}, head), h("tbody", {}, [avg].concat(rows))),
      h("p", { class: "muted small", text: "Farbe = Schwierigkeit (grün leicht … rot schwer) · #1–3 = aktive Lücke · ✅ geschafft · ✋ von dir gesetzt · 🤝 übt mit Hilfe (Tipps/Fehlversuche/Lösung bei mehr als der Hälfte der letzten Aufgaben) · ⚠ in den letzten 7 Tagen Lösung angesehen oder abgebrochen. Zelle anklicken zum Ändern · Namen anklicken für das Spinnennetz." }));
    var edit = null;
    if (M.sel) { var p = M.sel.split("|"), s0 = M.d.schueler.filter(function (x) { return x.benutzer === p[0]; })[0], c0 = s0 && s0.zellen[p[1]], t0 = T.filter(function (x) { return x.id === p[1]; })[0];
      if (s0 && t0) edit = h("div", { class: "glass", style: "padding:12px 14px" }, h("b", { text: s0.name + " · " + t0.titel }),
        h("p", { class: "muted", text: c0 ? (ST[c0.status] || c0.status) + " · " + (c0.grund || "") + (c0.ges ? " · geschafft am " + dt(c0.ges) : "") + zusTxt(c0) : "noch kein Profil" }),
        M.d.hilfe7 ? h("p", { class: "muted small", text: h7txt(h7(p[0], p[1])) }) : null,
        h("div", { class: "mbtns", style: "display:flex;gap:8px;flex-wrap:wrap" }, [["", "Automatisch"], ["offen", "Als Lücke setzen"], ["geschafft", "Als geschafft markieren"], ["aus", "Ausblenden"]].map(function (o) {
          return h("button", { class: "btn small" + ((c0 && c0.ov || "") === o[0] ? "" : " ghost"), text: o[1], onclick: function () { ov(ctx, rr, p[0], p[1], o[0]); } }); }))); }
    var ml = (M.d.meldungen || []).filter(function (m) { return M.zeigTest || m.status !== "test"; });
    var meld = h("div", { class: "glass", style: "padding:10px 14px" }, h("h3", { text: "⚑ Gemeldete Aufgaben (" + ml.filter(function (m) { return m.status === "neu"; }).length + " neu)" }),
      ml.length ? ml.slice(0, 50).map(function (m) { return h("div", { class: "mrow", style: "border-top:1px solid #eee;padding:6px 0" },
        h("div", {}, h("b", { text: m.aufgabe.replace(/^lk:/, "") + " · " + m.grund }), h("span", { class: "muted", text: " · " + dt(m.zeit) + " · " + m.status })),
        h("div", { class: "muted", text: "Antwort: " + (m.antwort || "–") + " · erwartet: " + (m.erwartet || "–") + " · Seed " + (m.seed || "–") }), m.kommentar ? h("div", { text: "„" + m.kommentar + "“" }) : null,
        h("div", { style: "display:flex;gap:6px;margin-top:4px" }, ["bestätigt", "abgelehnt", "behoben"].map(function (st) { return h("button", { class: "btn ghost small", text: st, onclick: function () { mst(ctx, rr, m.id, st); } }); }))); }) : h("p", { class: "muted", text: "Keine Meldungen." }));
    return h("div", {}, top, edit, tab, meld);
  }, reset: function () { M.d = null; M.err = ""; M.sel = ""; schliesse(); }, _detail: detail };
})();

;
/* === kf-antworten.js === */
/* KlasseFit – „Neue Antwort von Herrn Kurlavičius“ (gemeinsam: Portal, Selbstlernen 10a, Wiederholung 10a, Fit für die KA 7a über kf-fragen.js, alle Selbstarbeits-/Missions-Apps über kf-fragen-auto.js).
   Quelle: Selbstlern-Backend Aktion myQuestions (Frage/Antwort je Aufgabe). Gelesen-Status:
   - serverseitig, wenn das Backend Feld "gelesen" liefert + Aktion markRead kennt (Code.gs ab 03.11.2026 „Antworten gelesen“),
   - sonst / zusätzlich lokal je Benutzer (localStorage kf-antw-gelesen:<user>).
   Link: ../<ordner>/<seite>#frage=<Aufgaben-ID> – die Zielseite springt zur Aufgabe und markiert sie. Keine Namen/Geheimnisse hier. */
(function(){
"use strict";
if(window.KFAntworten) return;
var SL_SEITEN = {"aufwaermen":"Aufwärmen","gruppenarbeit":"Gruppenarbeit","index":"Start","modul0-wiederholung":"Modul 0 – Wiederholung",
  "modul1-zentrische-streckung":"Modul 1 – Zentrische Streckung","modul2-aehnliche-dreiecke":"Modul 2 – Ähnliche Dreiecke","modul3-strahlensaetze":"Modul 3 – Strahlensätze",
  "modul4-flaeche-volumen":"Modul 4 – Fläche und Volumen","modul5-anwendungen":"Modul 5 – Anwendungen","pruefung":"Prüfungsteil","selbsttest":"Selbsttest","training":"Training","merksaetze":"Merksätze"};
var MOD = {m0:"modul0-wiederholung",m1:"modul1-zentrische-streckung",m2:"modul2-aehnliche-dreiecke",m3:"modul3-strahlensaetze",m4:"modul4-flaeche-volumen",m5:"modul5-anwendungen",gr:"gruppenarbeit"};
var ANDERE = {   /* Präfix der Aufgaben-ID bzw. Seite -> [Ordner, Anzeigename] */
  wdh:["mathe10-wiederholung","Wiederholung Ähnlichkeit"], wiederholung:["mathe10-wiederholung","Wiederholung Ähnlichkeit"],
  pf:["pruefungsfit-mathe","Prüfungsfit Mathe"], pruefungsfit:["pruefungsfit-mathe","Prüfungsfit Mathe"],
  pyth:["mathe10-pythagoras-selbst","Pythagoras – Selbstlernen"], "pythagoras-selbst":["mathe10-pythagoras-selbst","Pythagoras – Selbstlernen"],
  trig:["mathe10-trigonometrie-selbst","Trigonometrie – Selbstlernen"], "trigonometrie-selbst":["mathe10-trigonometrie-selbst","Trigonometrie – Selbstlernen"],
  /* KM-68 (01.12.2026): T8–T12 liegen jetzt auf der gemeinsamen Trigonometrie-Seite */
  trig2:["mathe10-trigonometrie-selbst","Trigonometrie – Selbstlernen"], "trigonometrie-teil2-selbst":["mathe10-trigonometrie-selbst","Trigonometrie – Selbstlernen"],
  sinfkt:["mathe10-sinusfunktion-selbst","Sinusfunktion – Selbstlernen"], "sinusfunktion-selbst":["mathe10-sinusfunktion-selbst","Sinusfunktion – Selbstlernen"],
  ssk:["mathe10-trigonometrie-selbst","Trigonometrie – Selbstlernen"], "ssk-selbst":["mathe10-trigonometrie-selbst","Trigonometrie – Selbstlernen"],
  koerp:["mathe10-koerper-selbst","Körper: Volumen und Oberfläche – Selbstlernen"], "koerper-selbst":["mathe10-koerper-selbst","Körper: Volumen und Oberfläche – Selbstlernen"],
  quad:["mathe10-quadratik-selbst","Quadratische Funktionen und Gleichungen – Selbstlernen"], "quadratik-selbst":["mathe10-quadratik-selbst","Quadratische Funktionen und Gleichungen – Selbstlernen"],
  teil1:["mathe10-teil1-selbst","Prüfung Teil 1: ohne Taschenrechner – Selbstlernen"], "teil1-selbst":["mathe10-teil1-selbst","Prüfung Teil 1: ohne Taschenrechner – Selbstlernen"],
  ka1:["mathe10-ka1-vorbereitung-selbst","KA-Vorbereitung 10a – Selbstarbeit"], "ka1-vorbereitung":["mathe10-ka1-vorbereitung-selbst","KA-Vorbereitung 10a – Selbstarbeit"], vp:["mathe10-vorpruefung-probe-selbst","Probe-KA Vorprüfung 10a – Selbstarbeit"], "vorpruefung-probe":["mathe10-vorpruefung-probe-selbst","Probe-KA Vorprüfung 10a – Selbstarbeit"],
  aehn:["mathe10-aehnlichkeit-abschluss","Ähnlichkeit – Abschluss"], "aehnlichkeit-abschluss":["mathe10-aehnlichkeit-abschluss","Ähnlichkeit – Abschluss"],
  tbk:["mathe10-testberichtigung-aehnlichkeit","Testberichtigung Ähnlichkeit"], "mathe10a-testberichtigung-aehnlichkeit":["mathe10-testberichtigung-aehnlichkeit","Testberichtigung Ähnlichkeit"],
  kk:["mathe10-karteikarten","Karteikarten"],
  sa7:["mathe7-selbstarbeit","Mathe 7a – Fit für die KA"], "mathe7-selbstarbeit":["mathe7-selbstarbeit","Mathe 7a – Fit für die KA"]
};
function ziel(q){
  var id = String(q.taskId||""), seite = String(q.seite||""), pre = id.split(":")[0];
  if(SL_SEITEN[seite]) return {ordner:"mathe10-selbstlernen", datei:seite+".html", name:SL_SEITEN[seite], sprung:true};
  if(ANDERE[seite] || ANDERE[pre]){ var a = ANDERE[seite] || ANDERE[pre]; return {ordner:a[0], datei:"", name:a[1], sprung:a[0]==="mathe10-wiederholung"}; }
  /* 16.11.2026: Selbstarbeits-/Missions-Apps mit kf-fragen-auto.js: Seite = Ordner = Präfix der Aufgaben-ID (z. B. mathe8-gleichungen-selbst:T1-3a) */
  if(pre && pre===seite && /^[a-z0-9]+(-[a-z0-9]+)+$/.test(seite)) return {ordner:seite, datei:"", name:String(q.task||"").split(" | ")[0] || seite, sprung:true};
  if(SL_SEITEN[pre]) return {ordner:"mathe10-selbstlernen", datei:pre+".html", name:SL_SEITEN[pre], sprung:true};
  var m = /^([a-z]{1,2}\d?)-/.exec(id); if(m && MOD[m[1]]) return {ordner:"mathe10-selbstlernen", datei:MOD[m[1]]+".html", name:SL_SEITEN[MOD[m[1]]], sprung:true};
  return {ordner:"mathe10-selbstlernen", datei:"", name:"Mathe 10a – Selbstlernen", sprung:false};
}
function link(q, vonOrdner){
  var z = ziel(q), pfad = (vonOrdner===z.ordner ? "" : "../"+z.ordner+"/") + z.datei;
  return (pfad || "./") + "#frage=" + encodeURIComponent(String(q.taskId||""));
}
function aufgabe(q){   /* lesbarer Aufgaben-Titel: aus dem gespeicherten Aufgabentext (neues Backend), sonst aus der ID */
  var z = ziel(q), t = String(q.task||""), teile = t ? t.split(" | ") : [];
  if(teile.length >= 2){
    var kopf = teile[1].replace(/✓ gelöst/g,"").replace(/\s+/g," ").trim(), lv = /^(.{0,8}?)(MUSS|SOLL|KANN)\s*(.*)$/.exec(kopf);
    if(lv){ var nr = lv[1].replace(/[^0-9a-z.]/gi,""); kopf = lv[3].replace(/^(Abschreiben|Beispiel ins Heft|Nur lesen|Diskutieren|Schriftlich)\s*/,"");
      kopf = (nr ? "Aufgabe " + nr + (kopf ? ": " : "") : "") + kopf; }
    var erster = teile[0].replace(/\s*·.*$/,"").trim();
    if(/^Wiederholung$/.test(erster) && teile[2]) kopf = teile[1] + " · " + teile[2];
    return (erster || z.name) + (kopf ? " · " + kopf.slice(0,90) : "");
  }
  var id = String(q.taskId||""), rest = id.replace(/^[^:]*:/, "");
  var nr = /^m\d-(\d+)/.exec(id); if(nr) return z.name + " · Aufgabe " + nr[1];
  if(rest && rest!==id && !/[A-Za-z0-9]/.test(rest)) return z.name + " · Zufallsaufgabe";
  return z.name + (rest && rest!==id ? " · " + rest.replace(/:(\d+)$/, function(_, n){ return " · Übungsaufgabe " + (+n+1); }) : "");
}
function lsKey(user){ return "kf-antw-gelesen:" + String(user||""); }
function lokal(user){ try{ return JSON.parse(localStorage.getItem(lsKey(user))||"{}") || {}; }catch(e){ return {}; } }
function neu(list, user){
  var l = lokal(user);
  return (list||[]).filter(function(q){ return q && q.antwort && !q.gelesen && !l[q.id]; })
    .sort(function(a,b){ return (b.beantwortet||0) - (a.beantwortet||0); });
}
function gelesen(api, user, token, ids){
  ids = (ids||[]).filter(Boolean); if(!ids.length) return Promise.resolve();
  var l = lokal(user), now = Date.now(); ids.forEach(function(i){ l[i] = now; });
  try{ var ks = Object.keys(l); if(ks.length > 400) ks.sort(function(a,b){ return l[a]-l[b]; }).slice(0, ks.length-400).forEach(function(k){ delete l[k]; });
    localStorage.setItem(lsKey(user), JSON.stringify(l)); }catch(e){}
  try{ window.dispatchEvent(new CustomEvent("kf-antworten-gelesen", {detail:ids})); }catch(e){}
  if(!api || !token) return Promise.resolve();
  return Promise.resolve().then(function(){ return api({action:"markRead", user:user, token:token, ids:ids}); }).catch(function(){});   /* altes Backend: "unbekannte Aktion" -> nur lokal */
}
function kurz(s, n){ s = String(s||"").replace(/\s+/g," ").trim(); return s.length > n ? s.slice(0, n-1) + "…" : s; }
/* Ziel-Seite: #frage=<ID> -> Element finden (finder(id) liefert Element oder null), hinscrollen, hervorheben. */
function springe(finder, onFound){
  var m = /[#&]frage=([^&]+)/.exec(location.hash||""); if(!m) return;
  var id; try{ id = decodeURIComponent(m[1]); }catch(e){ return; }
  if(!document.getElementById("kfAntwCss")){ var c = document.createElement("style"); c.id = "kfAntwCss";
    c.textContent = ".kf-ziel{outline:3px solid #f08c00!important;outline-offset:4px;border-radius:10px;animation:kfZiel 1.2s ease 3}@keyframes kfZiel{50%{outline-color:#ffd43b}}"; document.head.appendChild(c); }
  var tries = 0;
  (function look(){
    var el = null; try{ el = finder(id); }catch(e){}
    if(el){ el.classList.add("kf-ziel"); try{ el.scrollIntoView({behavior:"smooth", block:"start"}); }catch(e){ el.scrollIntoView(); }
      setTimeout(function(){ try{ el.scrollIntoView({block:"start"}); }catch(e){} }, 900);
      if(onFound) try{ onFound(id, el); }catch(e){}
      return; }
    if(++tries < 40) setTimeout(look, 250);
  })();
}
window.KFAntworten = {ziel:ziel, link:link, aufgabe:aufgabe, neu:neu, gelesen:gelesen, kurz:kurz, springe:springe, lokal:lokal};
})();

;
/* === antworten.js === */
/* Portal: „Neue Antwort von Herrn Kurlavičius“ für Schüler (10a, 7a + Testkonten).
   Identität kommt aus der Portal-Sitzung – keine zweite Anmeldung: vorhandene Selbstlern-Sitzung (sl10a_sess) desselben Benutzers wird
   nur gelesen; sonst holt das Portal per Aktion "sso" (Portal-Token, serverseitig geprüft) ein eigenes Selbstlern-Token und merkt es unter
   kf_antw_sess (nie in sl10a_sess, damit Fortschrittsdaten der Seiten unberührt bleiben). Liste: myQuestions; gelesen: kf-antworten.js. */
(function () {
  "use strict";
  var K = function () { return window.KFAntworten; };
  var URL = window.PORTAL_SL_API || "", OWN = "kf_antw_sess";
  var A = { list: null, user: "", token: "", pu: "", busy: false, err: "", offen: true, alle: false };
  function j(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function api(o) { return fetch(URL, { method: "POST", body: JSON.stringify(o), redirect: "follow" }).then(function (r) { return r.json(); }); }
  function passt(slUser, benutzer) { slUser = String(slUser || "").toLowerCase(); benutzer = String(benutzer || "").toLowerCase();
    return !!slUser && (slUser === benutzer || slUser === benutzer.replace(/\.10a$/, "") || slUser === benutzer.replace(/[^a-z0-9._-]/g, "").slice(0, 40)); }
  /* Klassen mit Fragen-Knopf: 10a (Selbstlernseiten) und 7a (Fit für die KA, kf-fragen.js). Lehnt das Backend ab, bleibt die Liste still leer. */
  var KLASSEN = { "10a": 1, "7a": 1 };
  function berechtigt(s) { return !!s && s.rolle !== "lehrer" && (KLASSEN[String(s.klasse || "").toLowerCase()] === 1 || s.rolle === "test" || /^test\./.test(String(s.benutzer || ""))); }
  function kandidaten(s) {
    var out = [], sl = j("sl10a_sess"), own = j(OWN);
    if (sl && sl.token && passt(sl.user, s.benutzer)) out.push({ user: sl.user, token: sl.token });
    if (own && own.token && own.pu === s.benutzer) out.push({ user: own.user, token: own.token });
    return out;
  }
  function holen(s, kand) {
    if (kand.length) { var c = kand.shift();
      return api({ action: "myQuestions", user: c.user, token: c.token }).then(function (r) {
        if (r && r.ok) return { c: c, r: r };
        if (r && /unbekannte Aktion/.test(r.error || "")) return null;
        return holen(s, kand); }); }
    return api({ action: "sso", ptoken: s.token }).then(function (r) {
      if (!r || !r.ok || !r.token) return null;
      var c = { user: r.user, token: r.token }; try { localStorage.setItem(OWN, JSON.stringify({ pu: s.benutzer, user: r.user, token: r.token })); } catch (e) {}
      return api({ action: "myQuestions", user: c.user, token: c.token }).then(function (q) { return q && q.ok ? { c: c, r: q } : null; });
    });
  }
  function load(sess, render) {
    if (!K() || !URL || !berechtigt(sess) || A.busy) return;
    if (A.pu === sess.benutzer && A.list) return;
    A.busy = true; A.pu = sess.benutzer;
    holen(sess, kandidaten(sess)).then(function (x) {
      A.busy = false; if (!x) { A.list = []; return; }
      A.user = x.c.user; A.token = x.c.token; A.list = x.r.questions || []; render();
    }).catch(function () { A.busy = false; A.list = []; });
  }
  function gelesen(ids, render) { K().gelesen(api, A.user, A.token, ids); render(); }
  function view(h, sess, render) {
    if (!sess || !berechtigt(sess)) return null;
    load(sess, render);
    if (!A.list || A.pu !== sess.benutzer) return null;
    var n = K().neu(A.list, A.user); if (!n.length) return null;
    /* 29.11.2026 (KI-Review 03/04): höchstens 2 Antworten sofort, Rest aufklappbar – Themen und Schnellzugriff bleiben im ersten Bildschirm */
    var MAX = (window.innerWidth || 400) < 600 ? 1 : 2, zeige = A.alle ? n : n.slice(0, MAX);
    var items = zeige.map(function (q) {
      return h("div", { class: "kfa-it" },
        h("div", { class: "kfa-ti", text: K().aufgabe(q) }),
        h("div", { class: "kfa-fr" }, h("b", { text: "Deine Frage: " }), K().kurz(q.frage, 160)),
        h("div", { class: "kfa-an" }, h("b", { text: "Antwort: " }), K().kurz(q.antwort, 260)),
        h("div", { class: "kfa-act" },
          h("a", { class: "btn", href: K().link(q, "portal"), text: "Zur Aufgabe ›", onclick: function () { K().gelesen(api, A.user, A.token, [q.id]); } }),
          h("button", { class: "btn ghost", type: "button", text: "Gelesen ✓", onclick: function () { gelesen([q.id], render); } })));
    });
    return h("section", { class: "glass kfa", role: "status" },
      h("div", { class: "kfa-h" }, h("h2", {}, "💬 Neue Antwort von Herrn Kurlavičius ", h("span", { class: "kfa-n", text: String(n.length) })),
        n.length > 1 && h("button", { class: "btn ghost", type: "button", text: "Alle als gelesen", onclick: function () { gelesen(n.map(function (q) { return q.id; }), render); } })),
      items,
      n.length > MAX && h("button", { class: "btn ghost kfa-mehr", type: "button", "aria-expanded": A.alle ? "true" : "false", text: A.alle ? "Weniger anzeigen" : "Alle " + n.length + " Antworten anzeigen", onclick: function () { A.alle = !A.alle; render(); } }),
      /* KM-46 (F7): KI-Hinweis nur bei ki === true vom Server; ohne Feld im Web wie bisher, in der App (KlasseFitAndroid) nicht */
      n.some(function (q) { return q.ki === true || (q.ki == null && !/KlasseFitAndroid/.test(navigator.userAgent || "")); }) && h("p", { class: "kf-ki", style: "color:var(--ink2,#6c757d);font-size:12px;margin:.4rem 0 0", text: "Antworten mit Hilfe von KI erstellt, von der Lehrkraft überprüft." }));
  }
  function reset() { A.list = null; A.user = ""; A.token = ""; A.pu = ""; try { localStorage.removeItem(OWN); } catch (e) {} }
  window.PortalAntworten = { view: view, reset: reset, _state: A };
})();

;
/* === themen-data.js === */
/* Aufgaben-Tagging für Prüfungs-Ring (erzeugt mit gen_themen_data.py – nicht von Hand bearbeiten).
   Enthält Abschnittstitel + Kürzel-Tooltip (kuerzel-tip.js). */
window.THEMEN_DATA = {"sites": {"pyth": {"site": "mathe10-pythagoras-selbst", "tasks": [["A1a", "muss", "pyth", 1, "A"], ["A1b", "muss", "pyth", 1, "A"], ["A1c", "soll", "pyth", 0, "A"], ["A1d", "soll", "pyth", 0, "A"], ["A2a", "muss", "pyth", 1, "A"], ["A2b", "muss", "pyth", 1, "A"], ["A2c", "soll", "pyth", 0, "A"], ["A2d", "soll", "pyth", 0, "A"], ["A3a", "muss", "pyth", 0, "A"], ["A3b", "soll", "pyth", 0, "A"], ["A3c", "soll", "pyth", 0, "A"], ["A3d", "kann", "pyth", 0, "A"], ["A4a", "muss", "pyth", 0, "A"], ["A4b", "muss", "pyth", 0, "A"], ["A4c", "soll", "pyth", 0, "A"], ["A4d", "soll", "pyth", 0, "A"], ["A4e", "kann", "pyth", 0, "A"], ["A4f", "kann", "pyth", 0, "A"], ["P1a", "muss", "pyth", 1, "B"], ["P1b", "muss", "pyth", 1, "B"], ["P1d", "muss", "pyth", 1, "B"], ["P1c", "muss", "pyth", 0, "B"], ["P1e", "soll", "pyth", 0, "B"], ["P1f", "soll", "pyth", 0, "B"], ["P2a", "soll", "pyth", 0, "B"], ["P2b", "soll", "pyth", 0, "B"], ["P2c", "kann", "pyth", 0, "B"], ["C1a", "muss", "pyth", 0, "C"], ["C1b", "muss", "pyth", 0, "C"], ["C1c", "muss", "pyth", 0, "C"], ["C1d", "soll", "pyth", 0, "C"], ["C1e", "soll", "pyth", 0, "C"], ["C1f", "kann", "pyth", 0, "C"], ["A4g", "soll", "pyth", 0, "A"], ["A4h", "kann", "pyth", 0, "A"], ["P2d", "kann", "pyth", 0, "B"]]}, "aehn": {"site": "mathe10-aehnlichkeit-abschluss", "tasks": [["S1a", "muss", "aehn", 1, "S"], ["S1b", "muss", "aehn", 1, "S"], ["S1c", "soll", "aehn", 0, "S"], ["S1d", "kann", "aehn", 0, "S"], ["K1a", "muss", "aehn", 1, "K"], ["K1b", "muss", "aehn", 1, "K"], ["K1c", "muss", "aehn", 1, "K"], ["K1d", "soll", "aehn", 1, "K"], ["K1e", "soll", "aehn", 1, "K"], ["K1f", "soll", "aehn", 0, "K"], ["K1g", "kann", "aehn", 0, "K"], ["K1h", "kann", "aehn", 0, "K"], ["K1i", "kann", "aehn", 0, "K"], ["R1", "soll", "aehn", 1, "R"], ["R2", "soll", "aehn", 1, "R"], ["R3", "kann", "aehn", 0, "R"], ["R4", "kann", "aehn", 0, "R"], ["R5", "kann", "aehn", 0, "R"], ["R6", "kann", "aehn", 0, "R"], ["R7", "soll", "aehn", 0, "R"], ["R8", "soll", "aehn", 0, "R"]]}, "trig": {"site": "mathe10-trigonometrie-selbst", "tasks": [["T1a", "muss", "trig", 1, "T1"], ["T1b", "muss", "trig", 1, "T1"], ["T1c", "soll", "trig", 1, "T1"], ["T1d", "kann", "trig", 0, "T1"], ["T2a", "muss", "trig", 1, "T2"], ["T2b", "muss", "trig", 1, "T2"], ["T2c", "soll", "trig", 1, "T2"], ["T2d", "kann", "trig", 0, "T2"], ["T3a", "muss", "trig", 1, "T3"], ["T3b", "muss", "trig", 1, "T3"], ["T3c", "muss", "trig", 1, "T3"], ["T3d", "soll", "trig", 1, "T3"], ["T3e", "soll", "trig", 1, "T3"], ["T3f", "soll", "trig", 0, "T3"], ["T3g", "kann", "trig", 0, "T3"], ["T4a", "muss", "trig", 1, "T4"], ["T4b", "muss", "trig", 1, "T4"], ["T4c", "soll", "trig", 1, "T4"], ["T4d", "soll", "trig", 1, "T4"], ["T4e", "kann", "trig", 0, "T4"], ["T5a", "muss", "trig", 1, "T5"], ["T5b", "soll", "trig", 1, "T5"], ["T5c", "kann", "trig", 0, "T5"], ["T6a", "muss", "trig", 1, "T6"], ["T6b", "muss", "trig", 1, "T6"], ["T6c", "soll", "trig", 1, "T6"], ["T6d", "soll", "trig", 1, "T6"], ["T6e", "kann", "trig", 0, "T6"], ["T7a", "soll", "trig", 1, "T7"], ["T7b", "soll", "trig", 1, "T7"], ["T7c", "kann", "trig", 1, "T7"], ["T7d", "kann", "trig", 0, "T7"], ["W1a", "muss", "linear", 1, "W"], ["W1b", "soll", "linear", 0, "W"], ["W1c", "kann", "linear", 0, "W"], ["W2a", "muss", "linear", 1, "W"], ["W2b", "soll", "linear", 0, "W"], ["W2c", "kann", "linear", 0, "W"], ["W3a", "muss", "terme", 1, "W"], ["W3b", "muss", "terme", 1, "W"], ["W3c", "soll", "terme", 0, "W"], ["W3d", "soll", "terme", 0, "W"], ["W3e", "soll", "terme", 0, "W"], ["W3f", "kann", "terme", 0, "W"], ["W4a", "muss", "prozent", 1, "W"], ["W4b", "soll", "prozent", 0, "W"], ["W4c", "kann", "prozent", 0, "W"], ["W5a", "muss", "wahrsch", 1, "W"], ["W5b", "soll", "wahrsch", 0, "W"], ["W5c", "kann", "wahrsch", 0, "W"], ["T2e", "muss", "trig", 0, "T2"], ["T2f", "soll", "trig", 0, "T2"], ["T2g", "soll", "trig", 0, "T2"], ["T4f", "muss", "trig", 0, "T4"], ["T4g", "soll", "trig", 0, "T4"], ["T6f", "muss", "trig", 0, "T6"], ["T6g", "soll", "trig", 0, "T6"], ["T6h", "soll", "trig", 0, "T6"], ["T6i", "soll", "trig", 0, "T6"], ["T6j", "kann", "trig", 0, "T6"], ["T6k", "kann", "trig", 0, "T6"]]}, "trig2": {"site": "mathe10-trigonometrie-teil2-selbst", "tasks": [["T8a", "muss", "trig", 1, "T8"], ["T8b", "muss", "trig", 1, "T8"], ["T8c", "muss", "trig", 1, "T8"], ["T8d", "muss", "trig", 1, "T8"], ["T8e", "soll", "trig", 0, "T8"], ["T8f", "kann", "trig", 0, "T8"], ["T8g", "kann", "trig", 0, "T8"], ["T8h", "soll", "trig", 0, "T8"], ["T9a", "muss", "trig", 1, "T9"], ["T9b", "muss", "trig", 1, "T9"], ["T9c", "muss", "trig", 1, "T9"], ["T9d", "soll", "trig", 0, "T9"], ["T9e", "soll", "trig", 1, "T9"], ["T9f", "kann", "trig", 0, "T9"], ["T9g", "soll", "trig", 0, "T9"], ["T10a", "muss", "trig", 1, "T10"], ["T10b", "muss", "trig", 1, "T10"], ["T10c", "muss", "trig", 1, "T10"], ["T10d", "soll", "trig", 0, "T10"], ["T10e", "soll", "trig", 0, "T10"], ["T10f", "kann", "trig", 0, "T10"], ["T10g", "kann", "trig", 0, "T10"], ["T10h", "soll", "trig", 0, "T10"], ["T11a", "muss", "trig", 1, "T11"], ["T11b", "muss", "trig", 1, "T11"], ["T11c", "soll", "trig", 0, "T11"], ["T11d", "soll", "trig", 0, "T11"], ["T11e", "kann", "trig", 0, "T11"], ["T11f", "kann", "trig", 0, "T11"], ["T12a", "soll", "trig", 1, "T12"], ["T12b", "soll", "trig", 0, "T12"], ["T12c", "kann", "trig", 0, "T12"], ["T12d", "kann", "trig", 0, "T12"], ["T12e", "kann", "trig", 0, "T12"]]}, "ssk": {"site": "mathe10-ssk-selbst", "tasks": [["S1a", "muss", "ssk", 1, "S1"], ["S1b", "muss", "ssk", 1, "S1"], ["S2f", "muss", "ssk", 1, "S2"], ["S2a", "muss", "ssk", 1, "S2"], ["S2b", "muss", "ssk", 1, "S2"], ["S2c", "soll", "ssk", 1, "S2"], ["S2d", "soll", "ssk", 1, "S2"], ["S2e", "kann", "ssk", 0, "S2"], ["S3a", "muss", "ssk", 1, "S3"], ["S3b", "soll", "ssk", 1, "S3"], ["S3c", "kann", "ssk", 0, "S3"], ["K1a", "muss", "ssk", 1, "K1"], ["K1b", "muss", "ssk", 1, "K1"], ["K1c", "muss", "ssk", 1, "K1"], ["K2e", "muss", "ssk", 1, "K2"], ["K2a", "soll", "ssk", 1, "K2"], ["K2b", "soll", "ssk", 1, "K2"], ["K2f", "soll", "ssk", 1, "K2"], ["K2c", "kann", "ssk", 0, "K2"], ["K2d", "kann", "ssk", 0, "K2"], ["K2g", "kann", "ssk", 0, "K2"], ["F1a", "muss", "ssk", 1, "F1"], ["F1b", "muss", "ssk", 1, "F1"], ["F1c", "soll", "ssk", 1, "F1"], ["F1d", "soll", "ssk", 1, "F1"], ["F1e", "kann", "ssk", 0, "F1"], ["F1f", "kann", "ssk", 0, "F1"], ["C1a", "muss", "ssk", 1, "C1"], ["C1b", "muss", "ssk", 1, "C1"], ["C1c", "soll", "ssk", 1, "C1"], ["C1d", "kann", "ssk", 0, "C1"], ["W1a", "muss", "ssk", 1, "W1"], ["W1b", "soll", "ssk", 1, "W1"], ["W1c", "kann", "ssk", 0, "W1"]]}, "koerp": {"site": "mathe10-koerper-selbst", "tasks": [["K1a", "muss", "koerper", 0, "S1"], ["K1b", "muss", "koerper", 0, "S1"], ["K1c", "muss", "koerper", 0, "S1"], ["K1d", "muss", "koerper", 0, "S1"], ["K1e", "soll", "koerper", 0, "S1"], ["K1f", "soll", "koerper", 0, "S1"], ["K1g", "kann", "koerper", 0, "S1"], ["K2a", "muss", "koerper", 0, "S2"], ["K2b", "muss", "koerper", 0, "S2"], ["K2c", "muss", "koerper", 0, "S2"], ["K2d", "soll", "koerper", 0, "S2"], ["K2e", "soll", "koerper", 0, "S2"], ["K2f", "kann", "koerper", 0, "S2"], ["K3a", "muss", "koerper", 0, "S3"], ["K3b", "muss", "koerper", 0, "S3"], ["K3c", "muss", "koerper", 0, "S3"], ["K3d", "soll", "koerper", 0, "S3"], ["K3e", "soll", "koerper", 0, "S3"], ["K3f", "kann", "koerper", 0, "S3"], ["K4a", "muss", "koerper", 0, "S4"], ["K4b", "muss", "koerper", 0, "S4"], ["K4c", "muss", "koerper", 0, "S4"], ["K4d", "soll", "koerper", 0, "S4"], ["K4e", "soll", "koerper", 0, "S4"], ["K4f", "kann", "koerper", 0, "S4"], ["K5a", "muss", "koerper", 0, "S5"], ["K5b", "muss", "koerper", 0, "S5"], ["K5c", "muss", "koerper", 0, "S5"], ["K5d", "soll", "koerper", 0, "S5"], ["K5e", "soll", "koerper", 0, "S5"], ["K5f", "kann", "koerper", 0, "S5"], ["K5g", "kann", "koerper", 0, "S5"]]}, "quad": {"site": "mathe10-quadratik-selbst", "tasks": [["Q1a", "muss", "quad", 0, "S1"], ["Q1b", "muss", "quad", 0, "S1"], ["Q1c", "muss", "quad", 0, "S1"], ["Q1d", "soll", "quad", 0, "S1"], ["Q1e", "soll", "quad", 0, "S1"], ["Q1f", "kann", "quad", 0, "S1"], ["Q2a", "muss", "quad", 0, "S2"], ["Q2b", "muss", "quad", 0, "S2"], ["Q2c", "muss", "quad", 0, "S2"], ["Q2e", "muss", "quad", 0, "S2"], ["Q2d", "soll", "quad", 0, "S2"], ["Q2f", "kann", "quad", 0, "S2"], ["Q3a", "muss", "quad", 0, "S3"], ["Q3b", "muss", "quad", 0, "S3"], ["Q3c", "muss", "quad", 0, "S3"], ["Q3e", "muss", "quad", 0, "S3"], ["Q3d", "soll", "quad", 0, "S3"], ["Q3f", "kann", "quad", 0, "S3"], ["Q4a", "muss", "quad", 0, "S4"], ["Q4b", "muss", "quad", 0, "S4"], ["Q4c", "soll", "quad", 0, "S4"], ["Q4d", "soll", "quad", 0, "S4"], ["Q4e", "kann", "quad", 0, "S4"], ["Q5a", "muss", "quad", 0, "S5"], ["Q5b", "muss", "quad", 0, "S5"], ["Q5c", "soll", "quad", 0, "S5"], ["Q5d", "soll", "quad", 0, "S5"], ["Q5e", "kann", "quad", 0, "S5"], ["Q6a", "muss", "quad", 0, "S6"], ["Q6b", "muss", "quad", 0, "S6"], ["Q6c", "muss", "quad", 0, "S6"], ["Q6d", "soll", "quad", 0, "S6"], ["Q6e", "soll", "quad", 0, "S6"], ["Q6f", "kann", "quad", 0, "S6"], ["Q7a", "muss", "quad", 0, "S7"], ["Q7b", "muss", "quad", 0, "S7"], ["Q7c", "muss", "quad", 0, "S7"], ["Q7d", "soll", "quad", 0, "S7"], ["Q7e", "soll", "quad", 0, "S7"], ["Q7f", "kann", "quad", 0, "S7"], ["Q8a", "muss", "quad", 0, "S8"], ["Q8b", "muss", "quad", 0, "S8"], ["Q8c", "soll", "quad", 0, "S8"], ["Q8d", "soll", "quad", 0, "S8"], ["Q8e", "kann", "quad", 0, "S8"], ["Q8f", "kann", "quad", 0, "S8"]]}, "teil1": {"site": "mathe10-teil1-selbst", "tasks": [["Z1a", "muss", "zahl", 0, "S1"], ["Z1b", "muss", "zahl", 0, "S1"], ["Z1c", "muss", "zahl", 0, "S1"], ["Z1d", "soll", "zahl", 0, "S1"], ["Z1e", "soll", "zahl", 0, "S1"], ["Z1f", "kann", "zahl", 0, "S1"], ["Z1g", "kann", "zahl", 0, "S1"], ["Z2a", "muss", "zahl", 0, "S2"], ["Z2b", "muss", "zahl", 0, "S2"], ["Z2c", "muss", "zahl", 0, "S2"], ["Z2d", "soll", "zahl", 0, "S2"], ["Z2e", "soll", "zahl", 0, "S2"], ["Z2f", "kann", "zahl", 0, "S2"], ["Z3a", "muss", "zahl", 0, "S3"], ["Z3b", "muss", "zahl", 0, "S3"], ["Z3c", "muss", "zahl", 0, "S3"], ["Z3d", "soll", "zahl", 0, "S3"], ["Z3e", "soll", "zahl", 0, "S3"], ["Z3f", "kann", "zahl", 0, "S3"], ["Z4a", "muss", "zahl", 0, "S4"], ["Z4b", "muss", "zahl", 0, "S4"], ["Z4c", "muss", "zahl", 0, "S4"], ["Z4d", "soll", "zahl", 0, "S4"], ["Z4e", "soll", "zahl", 0, "S4"], ["Z4f", "kann", "zahl", 0, "S4"], ["Z5a", "muss", "zahl", 0, "S5"], ["Z5b", "muss", "zahl", 0, "S5"], ["Z5c", "muss", "zahl", 0, "S5"], ["Z5d", "soll", "zahl", 0, "S5"], ["Z5e", "soll", "zahl", 0, "S5"], ["Z5f", "kann", "zahl", 0, "S5"], ["Z6a", "muss", "zahl", 0, "S6"], ["Z6b", "muss", "zahl", 0, "S6"], ["Z6c", "muss", "zahl", 0, "S6"], ["Z6d", "soll", "zahl", 0, "S6"], ["Z6e", "soll", "zahl", 0, "S6"], ["Z6f", "kann", "zahl", 0, "S6"], ["Z6g", "kann", "zahl", 0, "S6"]]}, "sinfkt": {"site": "mathe10-sinusfunktion-selbst", "tasks": [["F1a", "muss", "trig", 0, "S1"], ["F1b", "muss", "trig", 0, "S1"], ["F1c", "muss", "trig", 0, "S1"], ["F1d", "soll", "trig", 0, "S1"], ["F1e", "soll", "trig", 0, "S1"], ["F1f", "kann", "trig", 0, "S1"], ["F1g", "kann", "trig", 0, "S1"], ["F2a", "muss", "trig", 0, "S2"], ["F2b", "muss", "trig", 0, "S2"], ["F2c", "muss", "trig", 0, "S2"], ["F2d", "soll", "trig", 0, "S2"], ["F2e", "soll", "trig", 0, "S2"], ["F2f", "kann", "trig", 0, "S2"], ["F2g", "kann", "trig", 0, "S2"]]}, "ka1": {"site": "mathe10-ka1-vorbereitung-selbst", "tasks": [["A1", "muss", "aehn", 1, "A"], ["A2", "muss", "aehn", 1, "A"], ["A3", "soll", "aehn", 0, "A"], ["A4", "soll", "aehn", 0, "A"], ["A5", "kann", "aehn", 0, "A"], ["B1", "muss", "pyth", 1, "B"], ["B2", "muss", "pyth", 1, "B"], ["B3", "soll", "pyth", 0, "B"], ["B4", "soll", "pyth", 0, "B"], ["C1", "muss", "trig", 1, "C"], ["C2", "muss", "trig", 1, "C"], ["C3", "muss", "trig", 1, "C"], ["C4", "soll", "trig", 0, "C"], ["C5", "soll", "trig", 0, "C"], ["C6", "kann", "trig", 0, "C"], ["D1", "muss", "ssk", 1, "D"], ["D2", "muss", "ssk", 1, "D"], ["D3", "soll", "ssk", 0, "D"], ["D4", "muss", "ssk", 1, "D"], ["D5", "soll", "ssk", 0, "D"], ["D6", "kann", "ssk", 0, "D"], ["D7", "soll", "ssk", 0, "D"]]}}, "legacy": {"slk": {"thema": "aehn", "total": 86, "site": "mathe10-selbstlernen", "titel": "Selbstlernen Ähnlichkeit"}, "wdh": {"thema": "aehn", "total": 27, "site": "mathe10-wiederholung", "titel": "Wiederholung Ähnlichkeit"}}, "sections": {"pyth": {"A": "Satz des Pythagoras: Hypotenuse und Katheten", "B": "Streckenlänge im Koordinatensystem", "C": "Mini-Test-Training"}, "aehn": {"S": "Starter: Maßstab", "K": "Fläche und Volumen: k² und k³", "R": "Prüfungsaufgaben: Ähnlichkeit"}, "trig": {"T1": "Die Seiten im rechtwinkligen Dreieck", "T2": "Sinus, Kosinus, Tangens", "T3": "Seiten berechnen", "T4": "Winkel berechnen", "T5": "Pythagoras oder Trigonometrie?", "T6": "Anwendungsaufgaben", "T7": "Prüfungstraining", "W": "Fit für die Prüfung: Schwachstellen"}, "trig2": {"T8": "Der Sinussatz", "T9": "Der Kosinussatz", "T10": "Flächeninhalte von Dreiecken und Vierecken", "T11": "Dreiecke konstruieren und messen", "T12": "Prüfungsaufgaben gemischt"}, "ssk": {"S1": "Einstieg und Notation", "S2": "Sinussatz üben", "S3": "Sinussatz in Sachaufgaben", "K1": "Kosinussatz einführen", "K2": "Kosinussatz üben und Satzwahl", "F1": "Flächensatz", "C1": "Dreiecke konstruieren und nachrechnen", "W1": "Abschluss-Wiederholung"}, "koerp": {"S1": "Stunde 1: Körper kennen, Prisma und Quader", "S2": "Stunde 2: Kreiszylinder", "S3": "Stunde 3: Pyramide und Kegel", "S4": "Stunde 4: Kugel, zusammengesetzte Körper, Restkörper", "S5": "Stunde 5: Masse, Anwendungen und Abschluss-Wiederholung"}, "quad": {"S1": "Stunde 1: Die Normalparabel y = x²", "S2": "Stunde 2: Der Parameter a in y = ax²", "S3": "Stunde 3: Scheitelpunktform", "S4": "Stunde 4: Eigenschaften und Parameter", "S5": "Stunde 5: Normalform und quadratisches Ergänzen", "S6": "Stunde 6: Quadratische Gleichungen: Spezialfälle", "S7": "Stunde 7: Die p-q-Formel und die Diskriminante", "S8": "Stunde 8: Nullstellen, Anwendungen, Abschluss"}, "teil1": {"S1": "Stunde 1: Vorrang, Dezimalzahlen, Brüche", "S2": "Stunde 2: Quadrate, Wurzeln, Zehnerpotenzen", "S3": "Stunde 3: Einheiten und Prozent im Kopf", "S4": "Stunde 4: Terme, Formeln, Gleichungen, Proportionalität", "S5": "Stunde 5: Geometrie ohne Taschenrechner", "S6": "Stunde 6: Graph, Wahrscheinlichkeit und Prüfungs-Mix"}, "sinfkt": {"S1": "Stunde 1: y = sin x: Wertetabelle, Graph, Periode, Nullstellen", "S2": "Stunde 2: y = a · sin x (a > 0): Amplitude und Einfluss von a"}, "ka1": {"A": "Ähnlichkeit und Strahlensätze", "B": "Satz des Pythagoras", "C": "Trigonometrie im rechtwinkligen Dreieck", "D": "Sinussatz und Kosinussatz"}}, "themenNamen": {"linear": "Lineare Funktionen", "terme": "Terme und Gleichungen", "prozent": "Prozent und Wachstum", "wahrsch": "Wahrscheinlichkeit"}};
/* Erklärt Aufgabenkürzel (K1b, R2, S1a, T3a, …) als Klartext.
   Desktop: natives title beim Hovern. Touch: antippbares Mini-Popover (kein Layoutbruch).
   Quelle: unterricht-src/_lib/kuerzel-tip.js – wird von gen_themen_data.py an themen-data.js angehängt.
   Nur wirksam, wo THEMEN_DATA geladen ist (Selbstlernseiten, nicht in den benoteten Tests). */
(function(){
"use strict";
if(window.KFTip) return;
var D = window.THEMEN_DATA || {sites:{}, sections:{}, themenNamen:{}};
var LV = {muss:"MUSS", soll:"SOLL", kann:"KANN"};
var BY = {};
Object.keys(D.sites || {}).forEach(function(k){
  ((D.sites[k] || {}).tasks || []).forEach(function(x){ BY[x[0]] = {id:x[0], lvl:x[1], th:x[2], sec:x[4] || "", k:k}; });
});
var esc = function(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); };
function info(id){
  if(id == null || id === "") return null;
  var raw = String(id), key = raw;
  var m = /^[a-z]+:(.+)$/.exec(raw); if(m) key = m[1];
  return BY[key] || null;
}
function sectionTitle(t){
  var sec = ((D.sections || {})[t.k] || {})[t.sec] || "";
  var sub = (t.sec === "W" && D.themenNamen && D.themenNamen[t.th]) ? " (" + D.themenNamen[t.th] + ")" : "";
  return sec ? sec + sub : "";
}
function text(id){
  var t = info(id); if(!t) return "";
  var tit = sectionTitle(t), lv = LV[t.lvl] || String(t.lvl || "").toUpperCase(), parts = [t.id];
  if(tit) parts.push(tit); if(lv) parts.push(lv);
  return parts.join(" · ");
}
function html(id, inner){
  var t = text(id), label = inner != null ? inner : esc((info(id) || {}).id || id);
  if(!t) return label;
  return '<span class="kf-tid" title="'+esc(t)+'" data-tip="'+esc(t)+'" tabindex="0">'+label+'</span>';
}
function attrs(id){
  var t = text(id);
  return t ? ' class="kf-tid" title="'+esc(t)+'" data-tip="'+esc(t)+'" tabindex="0"' : "";
}
function wrapIds(s){
  return String(s==null?"":s).replace(/\b([A-Z]{1,3}\d+[a-z]?)\b/g, function(all, id){ return BY[id] ? html(id) : all; });
}
function el(id){
  var t = text(id); if(!t) return null;
  var s = document.createElement("span");
  s.className = "kf-tid"; s.title = t; s.setAttribute("data-tip", t); s.tabIndex = 0;
  s.textContent = (info(id) || {}).id || String(id);
  return s;
}

var CSS = ".kf-tid{cursor:help;text-decoration:underline dotted;text-underline-offset:2px}"
  + "#kfTipPop{position:fixed;z-index:100000;max-width:17rem;background:#1c3d5a;color:#fff;padding:.45rem .65rem;border-radius:8px;font:600 13px/1.35 system-ui,sans-serif;box-shadow:0 4px 18px #0006;pointer-events:none;display:none;left:0;top:0}"
  + "#kfTipPop.on{display:block}";
var pop, cur;
function ensure(){
  if(!document.getElementById("kfTipCss")){
    var st = document.createElement("style"); st.id = "kfTipCss"; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  if(!pop || !pop.isConnected){
    pop = document.getElementById("kfTipPop");
    if(!pop){ pop = document.createElement("div"); pop.id = "kfTipPop"; pop.setAttribute("role","tooltip"); }
    (document.body || document.documentElement).appendChild(pop);
  }
}
function hide(){ if(pop) pop.classList.remove("on"); cur = null; }
function place(node){
  var r = node.getBoundingClientRect(), pad = 8, w = pop.offsetWidth, h = pop.offsetHeight;
  var vw = window.innerWidth || 360, vh = window.innerHeight || 640;
  var left = Math.min(Math.max(pad, r.left + r.width/2 - w/2), vw - w - pad);
  var top = r.top - h - 8; if(top < pad) top = Math.min(r.bottom + 8, vh - h - pad);
  pop.style.left = Math.max(pad, left) + "px"; pop.style.top = Math.max(pad, top) + "px";
}
function show(node){
  var t = node.getAttribute("data-tip"); if(!t) return;
  ensure(); pop.textContent = t; pop.classList.add("on"); cur = node; place(node);
}
function onDoc(ev){
  var node = ev.target && ev.target.closest && ev.target.closest(".kf-tid[data-tip]");
  if(!node){ if(ev.type === "click") hide(); return; }
  if(node.closest("a, button, label, input, textarea, select")) return;
  if(ev.type === "keydown" && ev.key !== "Enter" && ev.key !== " ") return;
  if(ev.type === "keydown" || ev.type === "click"){
    ev.preventDefault(); ev.stopPropagation();
    if(cur === node && pop && pop.classList.contains("on")) hide(); else show(node);
  }
}
function bind(){
  if(window.__kfTipBound) return; window.__kfTipBound = 1;
  ensure();
  document.addEventListener("click", onDoc, true);
  document.addEventListener("keydown", onDoc, true);
  document.addEventListener("scroll", hide, true);
  window.addEventListener("resize", hide);
}
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind); else bind();
window.KFTip = {text:text, html:html, attrs:attrs, wrapIds:wrapIds, info:info, el:el, bind:bind, show:show, hide:hide};
})();

;
/* === themen.js === */
/* Prüfungs-Ring "Meine Vorbereitung für die Prüfung" + "Mein Weg zur Prüfung" (Mathe 10a) – zentrale Themenliste, Berechnung und Anzeige.
   Schüler: Knopf unten rechts (nur mit Anmeldung), liest den gespeicherten Stand (localStorage sl10a-*). Lehrer: THEMEN.fromText(Zusammenfassung) + THEMEN.teacherTable().
   Themen, Gewichte, Schwellen: nur HIER ändern. Aufgaben-Zuordnung und Kürzel-Tooltips: themen-data.js (erzeugt aus den Aufgabenquellen, inkl. Abschnittstitel + KFTip). Startwerte (Diagnose): Schlüssel sl10a-start = {v:1, t:{themaId: 0..1}}. */
(function(){
"use strict";
var D = window.THEMEN_DATA || {sites:{}, legacy:{}};
/* Gewicht w = grobe Schätzung der Bedeutung in der Realschulabschlussprüfung (Anpassung durch die Lehrkraft möglich). */
var LIST = [
  {id:"prozent", name:"Prozent und Wachstum", kurz:"Prozent", w:14},
  {id:"linear", name:"Lineare Funktionen", kurz:"Linear", w:14},
  {id:"quad", name:"Quadratische Funktionen", kurz:"Quadrat.", w:14},
  {id:"aehn", name:"Ähnlichkeit", kurz:"Ähnlichk.", w:10},
  {id:"pyth", name:"Pythagoras", kurz:"Pythag.", w:10},
  {id:"trig", name:"Trigonometrie", kurz:"Trigon.", w:12},
  {id:"ssk", name:"Sinussatz, Kosinussatz, Flächensatz", kurz:"Sinus-/Kosinussatz", w:10},
  {id:"koerper", name:"Körper (Volumen, Oberfläche)", kurz:"Körper", w:10},
  {id:"wahrsch", name:"Wahrscheinlichkeit", kurz:"Wahrsch.", w:12},
  {id:"terme", name:"Terme und Gleichungen", kurz:"Terme", w:10},
  {id:"zahl", name:"Prüfung Teil 1: ohne Taschenrechner", kurz:"Teil 1", w:10}
];
var BY = {}; LIST.forEach(function(t){ BY[t.id] = t; });
var LW = {muss:1, soll:1, kann:0.5};
var GRADE = [[93,1],[75,2],[60,3],[40,4],[20,5]];   /* Realschul-Skala wie bei den Mini-Tests */
var T_ROT = 40, T_GELB = 70;
var COL = {n:"#adb5bd", r:"#e03131", y:"#f2b01e", g:"#2f9e44"};
var esc = function(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); };
function cls(p){ return p == null ? "n" : p < T_ROT ? "r" : p < T_GELB ? "y" : "g"; }
function noteOf(p){ for(var i = 0; i < GRADE.length; i++) if(p >= GRADE[i][0]) return GRADE[i][1]; return 6; }

/* ---------- Eingangsdaten ---------- */
function rd(k){ try{ return JSON.parse(localStorage.getItem("sl10a-"+k)); }catch(e){ return null; } }
/* Startwert = Diagnose (sl10a-start) und – falls vorhanden – Ergebnisse geschriebener Tests/Mini-Tests (sl10a-test, gleiche Form {v:1,t:{thema:0..1}}); Test zählt stärker */
function merged(){
  var s = rd("start"), x = rd("test"), a = s && s.t ? s.t : null, b = x && x.t ? x.t : null; if(!a && !b) return null;
  var o = {}; LIST.forEach(function(t){ var p = a && a[t.id] != null ? +a[t.id] : null, q = b && b[t.id] != null ? +b[t.id] : null;
    if(p != null && q != null) o[t.id] = Math.round(100 * (0.4 * p + 0.6 * q)) / 100; else if(p != null) o[t.id] = p; else if(q != null) o[t.id] = q; });
  return o;
}
function fromStorage(){
  var src = {done:{}, slk:0, wdh:0, start:null};
  Object.keys(D.sites).forEach(function(k){ var t = rd(k), o = {}; if(t && t.t) Object.keys(t.t).forEach(function(id){ if(t.t[id] && t.t[id].ok) o[id] = 1; }); src.done[k] = o; });
  var v = rd("v1"); if(v && v.task) src.slk = Object.keys(v.task).filter(function(k){ return v.task[k] && /^m[0-5]-(\d+|c\d|d\d|det|lab.*)$/.test(k); }).length;
  var w = rd("wdh"); if(w && w.a) src.wdh = Object.keys(w.a).filter(function(k){ return w.a[k] && w.a[k].ok; }).length;
  src.start = merged();
  return src;
}
function line(text, tag){ var m = new RegExp("^"+tag+" (\\{.*\\})$", "m").exec(String(text||"")); try{ return m ? JSON.parse(m[1]) : null; }catch(e){ return null; } }
function fromText(text){
  var src = {done:{}, slk:0, wdh:0, start:null};
  [["trig","TRIG"],["trig2","TRIG2"],["pyth","PYTH"],["aehn","AEHN"],["ssk","SSK"],["koerp","KOERP"],["quad","QUAD"],["teil1","TEIL1"],["trig","SINFKT"],["ka1","KA1"]].forEach(function(kk){ var l = line(text, kk[1]), o = {}; if(l && l.d) l.d.forEach(function(id){ o[id] = 1; }); src.done[kk[0]] = Object.assign(src.done[kk[0]]||{}, o); });
  var s = line(text, "SLK"); if(s) src.slk = s.n || 0;
  var w = line(text, "WDH"); if(w && w.d) src.wdh = w.d.length;
  var st = line(text, "START"); if(st && st.t) src.start = st.t;
  return src;
}

/* ---------- Berechnung ---------- */
function compute(src){
  var th = LIST.map(function(t){ return {id:t.id, name:t.name, kurz:t.kurz, w:t.w, done:0, all:0, units:0, left:[], s:null}; });
  var by = {}; th.forEach(function(t){ by[t.id] = t; });
  Object.keys(D.sites).forEach(function(k){
    var dn = (src.done && src.done[k]) || {};
    D.sites[k].tasks.forEach(function(x){ var t = by[x[2]]; if(!t) return; var w = LW[x[1]] || 1; t.all += w; t.units++;
      if(dn[x[0]]) t.done += w; else t.left.push({site:D.sites[k].site, id:x[0], lvl:x[1]}); });
  });
  var lg = D.legacy || {};
  [["slk", src.slk], ["wdh", src.wdh]].forEach(function(kv){ var L = lg[kv[0]]; if(!L || !by[L.thema]) return; var t = by[L.thema], n = Math.min(kv[1] || 0, L.total);
    t.all += L.total; t.units += L.total; t.done += n; if(n < L.total) t.left.push({site:L.site, id:"", lvl:"muss", legacy:true, n:L.total - n}); });
  th.forEach(function(t){
    t.s = src.start && src.start[t.id] != null ? Math.max(0, Math.min(1, +src.start[t.id])) : null;
    t.tp = t.all ? t.done / t.all : null;
    var p = t.tp == null ? t.s : (t.s == null ? t.tp : t.s + (1 - t.s) * t.tp);
    t.p = p == null ? null : Math.round(100 * p);
    /* 29.11.2026 (KI-Review 05): ohne Startwert und ohne gelöste Aufgabe = „noch keine Daten“ (grau), nicht rot 0 %.
       Für den Gesamtstand zählt so ein Thema weiter mit 0 (Wert unverändert), es gilt nur nicht als „erfasst“. */
    t.leer = t.s == null && !(t.done > 0);
    t.c = t.leer ? "n" : cls(t.p);
    var order = {muss:0, soll:1, kann:2}; t.left.sort(function(a, b){ return order[a.lvl] - order[b.lvl]; });
    t.hasTasks = t.all > 0;
  });
  var meas = th.filter(function(t){ return t.p != null; }), W = 0, S = 0; meas.forEach(function(t){ W += t.w; S += t.w * t.p; });
  var erf = th.filter(function(t){ return t.p != null && !t.leer; }).length;
  var g = {n:erf, of:th.length, p:W ? Math.round(S / W) : null};
  g.note = g.p == null ? null : noteOf(g.p);
  g.genug = erf >= 3;   /* Schüleranzeige: Noten-Richtwert erst ab 3 erfassten Themen */
  g.c = g.genug ? cls(g.p) : "n";
  /* nächste Note + schnellste Punkte */
  g.next = null; g.fast = [];
  if(g.p != null && W){
    var nx = null; for(var i = GRADE.length - 1; i >= 0; i--) if(GRADE[i][0] > g.p){ nx = GRADE[i]; break; }
    if(nx) g.next = {note:nx[1], thr:nx[0], gap:nx[0] - g.p};
    var gains = th.filter(function(t){ return t.hasTasks && t.left.length; }).map(function(t){
      var per = (t.w / W) * (1 - (t.s || 0)) * 100 / (t.all || 1); /* Prozentpunkte Gesamtstand je gelöster Aufgabe (Gewicht 1) */
      return {id:t.id, name:t.name, per:per, left:t.left.reduce(function(a, x){ return a + (x.n || 1); }, 0), units:t.units}; }).sort(function(a, b){ return b.per - a.per; });
    g.fast = gains.slice(0, 2);
    if(g.next){ var need = g.next.gap, cnt = 0; for(var j = 0; j < gains.length && need > 0; j++){ var take = Math.min(gains[j].left, Math.ceil(need / gains[j].per)); cnt += take; need -= take * gains[j].per; }
      g.next.tasks = need > 0 ? null : cnt; }
  }
  /* 01.12.2026: Prüfungsthema ssk übt auf Trigonometrie Teil 2.
     mathe10-ssk-selbst bleibt für den vorhandenen Stand (nicht verschoben) und die Lehreransicht. */
  var UEBEN = {ssk: "mathe10-trigonometrie-selbst"};   /* KM-68: T8–T12 jetzt auf der gemeinsamen Trigonometrie-Seite */
  th.forEach(function(t){
    var sb = (typeof document !== "undefined" && document.documentElement && document.documentElement.getAttribute("data-kf") === "portal" && !/\/portal(\/|$)/.test((typeof location !== "undefined" && location.pathname) || "")) ? "" : "../";
    var f = t.left[0]; t.link = f ? (f.legacy ? sb + f.site + "/" : sb + f.site + "/#" + f.id) : null;
    if(UEBEN[t.id] && (t.link || t.hasTasks)) t.link = sb + UEBEN[t.id] + "/";
  });
  return {themen:th, gesamt:g};
}

/* ---------- Anzeige: Balken, Ring, Tabelle ---------- */
var nz = function(x){ return String(Math.round(x*10)/10).replace(".", ","); };
var pct = function(p){ return p == null ? "–" : p + " %"; };
function bar(t, linkOK){
  var a = linkOK && t.link ? '<a href="'+esc(t.link)+'">' : '<span>', b = linkOK && t.link ? '</a>' : '</span>';
  var sub = !t.hasTasks ? (t.p == null ? "noch keine Übungsaufgaben" : "Startwert aus Diagnose, noch keine Übungsaufgaben") : nz(t.done) + " von " + nz(t.all) + " Aufgabenpunkten" + (t.s != null ? " · Startwert " + Math.round(100 * t.s) + " %" : "");
  return '<li class="thrw '+t.c+'">'+a+'<span class="thn">'+esc(t.name)+'</span><span class="thb"><i style="width:'+(t.p||0)+'%"></i></span><span class="thp">'+(t.leer ? "–" : pct(t.p))+'</span>'+b+'<small>'+esc(t.leer && t.hasTasks ? "noch nichts gelöst · " + sub : sub)+(linkOK && t.link ? ' · ▶ weiter üben' : '')+'</small></li>';
}
function ringSvg(res, clickable){
  var C = 170, R = 128, n = res.themen.length, out = '<svg viewBox="0 0 340 340" class="thsvg" role="img" aria-label="Prüfungs-Ring">';
  [0.34, 0.67, 1].forEach(function(f){ out += '<circle cx="'+C+'" cy="'+C+'" r="'+(R*f)+'" fill="none" stroke="#dee2e6" stroke-dasharray="'+(f===1?'':'3 3')+'"/>'; });
  res.themen.forEach(function(t, i){
    var a0 = -Math.PI/2 + i * 2*Math.PI/n + 0.02, a1 = -Math.PI/2 + (i+1) * 2*Math.PI/n - 0.02, r = 14 + (R - 14) * ((t.p||0) / 100);
    var P = function(a, rr){ return (C + rr*Math.cos(a)).toFixed(1) + " " + (C + rr*Math.sin(a)).toFixed(1); };
    var d = "M"+C+" "+C+" L"+P(a0, r)+" A"+r+" "+r+" 0 0 1 "+P(a1, r)+" Z";
    out += '<path d="'+d+'" fill="'+COL[t.c]+'" fill-opacity="'+(t.p==null||t.leer?.35:.85)+'" stroke="#fff" stroke-width="1.5" data-th="'+t.id+'" class="thseg'+(clickable && t.link ? ' lnk':'')+'"><title>'+esc(t.name)+': '+pct(t.p)+'</title></path>';
    var am = (a0 + a1) / 2, lx = C + (R + 22) * Math.cos(am), ly = C + (R + 20) * Math.sin(am);
    out += '<text x="'+lx.toFixed(1)+'" y="'+ly.toFixed(1)+'" text-anchor="middle" font-size="11" font-weight="700" fill="#343a40">'+esc(t.kurz)+'</text><text x="'+lx.toFixed(1)+'" y="'+(ly+12).toFixed(1)+'" text-anchor="middle" font-size="10" fill="#495057">'+(t.leer ? "–" : pct(t.p))+'</text>';
  });
  return out + '</svg>';
}
/* KF-Bot (wie KM-50), eigene Verlaufs-ID damit mehrere Balken und das Motiv-Modul sich nicht in die Quere kommen. */
var WAY_UID = 0;
function wayStern(x, y, r, f){ return '<path d="M'+x+' '+(y-r)+' Q'+(x+r*.22)+' '+(y-r*.22)+' '+(x+r)+' '+y+' Q'+(x+r*.22)+' '+(y+r*.22)+' '+x+' '+(y+r)+' Q'+(x-r*.22)+' '+(y+r*.22)+' '+(x-r)+' '+y+' Q'+(x-r*.22)+' '+(y-r*.22)+' '+x+' '+(y-r)+'Z" fill="'+f+'"/>'; }
function wayBotSvg(st, gr, uid){
  gr = gr || 48; var W = "#fff", gId = "thwG"+uid, aug, mund, extra = "";
  if(st === "freude"){ aug = wayStern(24, 34, 5.2, W) + wayStern(40, 34, 5.2, W); mund = '<path d="M25.5 40.5 Q32 48 38.5 40.5 Z" fill="'+W+'"/>';
    extra = wayStern(55, 13, 3.6, "#ffd43b") + wayStern(59.5, 21, 2, "#ffd43b") + wayStern(6, 47, 2.6, "#ffd43b"); }
  else if(st === "mut"){ aug = '<rect x="21.5" y="29" width="5" height="10" rx="2.5" fill="'+W+'"/><path d="M36 35 Q40 30 44 35" stroke="'+W+'" stroke-width="2.8" fill="none" stroke-linecap="round"/>';
    mund = '<path d="M26.5 41 Q32 45.5 37.5 41" stroke="'+W+'" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    extra = '<path d="M50 48 h6 a2 2 0 0 1 0 4 h-1 a2 2 0 0 1 0 4 h-4 a2 2 0 0 1 -2 -2 v-4 a2 2 0 0 1 1 -2 z" fill="#ffd43b"/><rect x="51.5" y="42" width="3" height="7" rx="1.5" fill="#ffd43b"/>'; }
  else { aug = '<rect x="21.5" y="29" width="5" height="10" rx="2.5" fill="'+W+'"/><rect x="37.5" y="29" width="5" height="10" rx="2.5" fill="'+W+'"/>';
    mund = '<path d="M26.5 41 Q32 45.5 37.5 41" stroke="'+W+'" stroke-width="2.6" fill="none" stroke-linecap="round"/>'; }
  return '<svg viewBox="0 0 64 64" width="'+gr+'" height="'+gr+'" aria-hidden="true" class="thway-svg" data-kf-figur="'+st+'"><defs><linearGradient id="'+gId+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6CC24A"/><stop offset="1" stop-color="#1FA34A"/></linearGradient></defs>'
    + '<g fill="#1FA34A"><rect x="26.5" y="5" width="3" height="4" rx=".8"/><rect x="31" y="2.5" width="3" height="6.5" rx=".8"/><rect x="35.5" y="0" width="3" height="9" rx=".8"/></g><rect x="31" y="8.5" width="2" height="5" fill="#1FA34A"/>'
    + '<rect x="8" y="13" width="48" height="42" rx="15" fill="url(#'+gId+')"/><rect x="13" y="20.5" width="38" height="27" rx="10" fill="#14211a"/>'
    + '<path d="M17 25 Q18.5 22.5 22 22.5 H30" stroke="#fff" stroke-opacity=".22" stroke-width="2" fill="none" stroke-linecap="round"/>'
    + '<path d="M26 57 Q32 61.5 38 57 L36.5 60.5 Q32 63 27.5 60.5 Z" fill="#1FA34A"/><circle cx="32" cy="57.6" r="1.6" fill="#6CC24A"/>'
    + aug + mund + extra + '</svg>';
}
function wayConfetti(uid){
  var F = ["#1FA34A","#6CC24A","#ffd43b","#74c0fc","#ffa94d","#ff8787","#b197fc"], h = "", i;
  for(i = 0; i < 14; i++) h += '<i class="thway-k" style="--i:'+i+';--x:'+(68 + (i * 17) % 28)+'%;--d:'+(0.05 + (i % 6) * 0.1)+'s;--c:'+F[i % F.length]+'"></i>';
  return '<span class="thway-konf" aria-hidden="true">'+h+'</span>';
}
function wayMarks(liste){
  var set = {0:1, 100:1};
  /* KM-66: eigene Skala (z. B. Portal „Mein Stand“ 0/50/100 ohne Notenschwellen); ohne Liste unverändert die Prüfungs-Skala. */
  if(liste) liste.forEach(function(m){ set[m] = 1; }); else GRADE.forEach(function(g){ set[g[0]] = 1; });
  /* Eng liegende Schwellen (75/93/100): Beschriftung auf schmalen Screens ausblenden, Strich bleibt. */
  var tight = liste ? {} : {20:1, 75:1, 93:1};
  return Object.keys(set).map(Number).sort(function(a, b){ return a - b; }).map(function(m){
    var cls = "thway-mk" + (m === 0 ? " thway-mk0" : "") + (m === 93 ? " thway-mk93" : "") + (m === 100 ? " thway-mk100" : "") + (tight[m] ? " thway-mk-sm" : "");
    return '<i class="'+cls+'" style="left:'+m+'%"><span>'+m+' %</span></i>';
  }).join("");
}
function wayWeak(res){
  var best = null;
  res.themen.forEach(function(t){
    if(!t.link) return;
    var p = t.p == null ? 101 : t.p, bp = best && best.p != null ? best.p : 101;
    if(!best || p < bp) best = t;
  });
  return best;
}
function wayExplain(){
  return '<p class="thway-erlaeut">Die Prozentzahl ist der gewichtete Mittelwert deiner erfassten Themen (Startwert aus Diagnose oder Test, falls vorhanden, plus gelöste Übungsaufgaben; KANN-Aufgaben zählen halb). Wie viele Themen erfasst sind, steht getrennt daneben und gehört nicht zur Prozentzahl.</p>';
}
function wayUeben(res){
  var t = wayWeak(res);
  if(!t) return "";
  return '<p><a class="thway-ueben" href="'+esc(t.link)+'">Gezielt weiterüben</a> in <b>'+esc(t.name)+'</b>.</p>';
}
/* o (KM-66, optional): {aria, marks:[…], unit:"Themen"} – ohne o identische Ausgabe wie bisher (Prüfungs-Weg). */
function wayBar(g, o){
  o = o || {};
  var p = g.p == null ? 0 : Math.max(0, Math.min(100, +g.p || 0));
  var has = !(g.p == null || g.n === 0);
  var uid = String(++WAY_UID);
  var pose = p >= 100 ? "freude" : (g.c === "g" ? "freude" : (has ? "mut" : "neutral"));
  var label = p + " %";
  var aria = !has ? "noch keine Daten, 0 Prozent" : (p + " Prozent, gewichteter Mittelwert der erfassten Themen");
  return '<div class="thway-path'+(p >= 100 ? " thway-done" : "")+(has ? "" : " thway-leer")+'">'
    + '<div class="thway-pct '+g.c+'"><b>'+label+'</b><span>'+(has ? g.n+" von "+g.of+" "+(o.unit || "Themen")+" erfasst" : "Noch keine Daten")+'</span></div>'
    + '<div class="thway-main">'
    + '<div class="thway-botslot" aria-hidden="true">'
    + '<span class="thway-bot thway-'+pose+'" style="--p:'+p+'">'+wayBotSvg(pose, 48, uid)+'</span>'
    + (p >= 100 ? wayConfetti(uid) : "")
    + '</div>'
    + '<div class="thway-scale">'
    + '<div class="thway-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+p+'" aria-valuetext="'+esc(aria)+'" aria-label="'+esc(o.aria || "Mein Weg zur Prüfung")+'">'
    + '<span class="thway-fill '+g.c+'" style="--p:'+p+'"></span>'
    + '</div>'
    + '<span class="thway-marks" aria-hidden="true">'+wayMarks(o.marks)+'</span>'
    + '</div></div>'
    + '</div>';
}
function wayHtml(res){
  var g = res.gesamt;
  var h = '<div class="thway">' + wayBar(g) + '<div>' + wayExplain();
  if(g.p == null || g.n === 0){
    h += '<p>Noch keine Daten. Sobald du Aufgaben gelöst hast (oder dein Startwert aus der Diagnose da ist), siehst du hier deinen Stand.</p>'
      + (g.fast.length ? '<p>Guter Start: <b>'+esc(g.fast[0].name)+'</b>.</p>' : '') + wayUeben(res);
    return h + '</div></div>';
  }
  if(g.genug) h += '<p>Das entspricht etwa dem Richtwert <b>Note '+g.note+'</b> nach der Prüfungs-Skala (keine offizielle Note, keine Notenprognose).</p>';
  else h += '<p><b>Noch zu wenig Daten</b> für einen Noten-Richtwert. Übe in mindestens 3 Themen (bisher: '+g.n+').</p>';
  if(!g.genug){ if(g.fast.length) h += '<p>Nächster Schritt: <b>'+esc(g.fast[0].name)+'</b> – jede gelöste Aufgabe zählt.</p>'; return h + wayUeben(res) + '</div></div>'; }
  if(g.next) h += '<p>Nächster Richtwert: <b>Note '+g.next.note+'</b> ab '+g.next.thr+' % – dir fehlen noch <b>'+g.next.gap+' Prozentpunkte</b>'+(g.next.tasks ? ', das sind ungefähr <b>'+g.next.tasks+(g.next.tasks === 1 ? ' Aufgabe' : ' Aufgaben')+'</b>' : '')+'.</p>';
  else h += '<p>🏆 Du bist in der besten Notenstufe. Halte dieses Niveau!</p>';
  if(g.fast.length) h += '<p>Schnellste Punkte: ' + g.fast.map(function(f){ return '<b>'+esc(f.name)+'</b> (jede Aufgabe ≈ +'+(Math.round(f.per*10)/10).toString().replace(".", ",")+' %)'; }).join(" und ") + '.</p>';
  return h + wayUeben(res) + '</div></div>';
}
function teacherCell(t){ return '<td class="thc '+t.c+'" title="'+esc(t.name)+'">'+(t.p == null ? "" : t.p)+'</td>'; }
function teacherTable(list){
  var rows = list.map(function(r){ return {r:r, res:compute(fromText(r.text))}; });
  var h = '<p class="leg">Prüfungs-Ring je Schüler (Stand in % je Thema aus Startwert [Diagnose/Test] + gelösten Aufgaben aller Seiten). <span class="thc g">≥ '+T_GELB+'</span> <span class="thc y">'+T_ROT+'–'+(T_GELB-1)+'</span> <span class="thc r">&lt; '+T_ROT+'</span> <span class="thc n">keine Daten</span>. „Gesamt“ = gewichteter Mittelwert der erfassten Themen, Note nach Skala 93/75/60/40/20 %. Richtwert, keine Notenvergabe.</p>'
    + '<table class="thtab"><thead><tr><th>Name</th>' + LIST.map(function(t){ return '<th class="num" title="'+esc(t.name)+'">'+esc(t.kurz)+'</th>'; }).join("") + '<th class="num">Gesamt</th><th class="num">Note ≈</th></tr></thead><tbody>';
  rows.forEach(function(x){ var g = x.res.gesamt; h += '<tr class="row" data-u="'+esc(x.r.user)+'"><td>'+esc(x.r.name)+'</td>' + x.res.themen.map(teacherCell).join("") + '<td class="thc '+cls(g.p)+'">'+(g.p == null ? "" : g.p)+'</td><td class="num">'+(g.note || "")+'</td></tr>'; });
  var avg = LIST.map(function(t, i){ var v = rows.map(function(x){ return x.res.themen[i].p; }).filter(function(p){ return p != null; }); return {n:v.length, p:v.length ? Math.round(v.reduce(function(a, b){ return a + b; }, 0) / v.length) : null}; });
  h += '<tr class="thavg"><td><b>Klasse Ø</b></td>' + avg.map(function(a){ return '<td class="thc '+cls(a.p)+'" title="'+a.n+' Schüler mit Daten">'+(a.p == null ? "" : a.p)+'</td>'; }).join("") + '<td></td><td></td></tr>'
    + '<tr class="thavg"><td>unter '+T_ROT+' % (rot)</td>' + LIST.map(function(t, i){ return '<td class="num">'+rows.filter(function(x){ var p = x.res.themen[i].p; return p != null && p < T_ROT; }).length+'</td>'; }).join("") + '<td></td><td></td></tr>';
  return h + '</tbody></table>';
}
function detailHtml(text){ var res = compute(fromText(text)); return '<h3>Prüfungs-Ring</h3><div class="thdet">'+wayHtml(res)+'<ul class="thl">'+res.themen.map(function(t){ return bar(t, false); }).join("")+'</ul></div>'; }

var CSS = ".thrw{color:#212529;list-style:none;margin:.2rem 0;padding:.3rem .5rem;border-radius:10px;background:#f8f9fa;display:block}.thrw a,.thrw>span:first-child{display:grid;grid-template-columns:minmax(150px,1.2fr) 2fr 3.2em;gap:.6rem;align-items:center;color:inherit;text-decoration:none}"
  + ".thrw a:hover{background:#edf2ff;border-radius:8px}.thrw small{display:block;color:#6c757d;font-size:.78rem;margin:.1rem 0 0 0}.thn{font-weight:600}.thb{display:block;height:12px;background:#e9ecef;border-radius:99px;overflow:hidden}.thb i{display:block;height:100%;border-radius:99px;background:#adb5bd}"
  + ".thrw.r .thb i{background:#e03131}.thrw.y .thb i{background:#f2b01e}.thrw.g .thb i{background:#2f9e44}.thp{text-align:right;font-weight:700;font-variant-numeric:tabular-nums}.thl{padding:0;margin:.4rem 0}"
  + ".thway{color:#212529;display:flex;flex-direction:column;gap:.55rem;background:#f1f3f5;border-radius:16px;padding:.85rem 1rem .9rem;margin:.4rem 0}.thway p{margin:.25rem 0}.thbig{flex:none;text-align:center;border-radius:14px;padding:.5rem .9rem;color:#fff;background:#adb5bd}.thbig b{display:block;font-size:2rem;line-height:1.1}.thbig span{font-size:.8rem}.thbig.r{background:#e03131}.thbig.y{background:#f2b01e;color:#212529}.thbig.g{background:#2f9e44}"
  + ".thway-path{display:flex;flex-direction:column;align-items:stretch;gap:.45rem;width:100%}@media (min-width:521px){.thway-path{flex-direction:row-reverse;align-items:center;gap:.75rem}}.thway-main{flex:1;min-width:0;position:relative;padding:0 24px 16px}.thway-botslot{position:relative;height:46px;margin:0 -24px -10px}.thway-bot{position:absolute;bottom:-2px;left:calc(24px + (100% - 48px)*var(--p,0)/100);width:48px;height:48px;margin:0;transform:translateX(-50%);transform-origin:50% 100%;z-index:2;filter:drop-shadow(0 2px 3px #0003)}.thway-bot .thway-svg{display:block;width:48px;height:48px}.thway-row{display:flex;align-items:center;gap:.75rem}.thway-scale{position:relative}.thway-track{position:relative;height:18px;background:#e9ecef;border-radius:99px;box-shadow:inset 0 1px 2px #0001;overflow:hidden}.thway-fill{display:block;height:100%;width:min(100%,calc(var(--p,0)*1%));max-width:100%;box-sizing:border-box;border-radius:99px;background:linear-gradient(90deg,#868e96,#adb5bd);box-shadow:inset 0 -1px 0 #0001}.thway-fill.r{background:linear-gradient(90deg,#fa5252,#e03131)}.thway-fill.y{background:linear-gradient(90deg,#ffd43b,#f2b01e)}.thway-fill.g{background:linear-gradient(90deg,#6CC24A,#1FA34A)}.thway-marks{position:absolute;inset:0;pointer-events:none;overflow:visible}.thway-mk{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;background:#fff;border-radius:2px;box-shadow:0 0 0 1px #00000014;opacity:.9}.thway-mk span{position:absolute;top:100%;left:50%;transform:translate(-50%,2px);font:600 9px/1 system-ui,sans-serif;color:#868e96;font-variant-numeric:tabular-nums;white-space:nowrap}.thway-mk0{margin-left:0}.thway-mk0 span{left:0;transform:translate(0,2px)}.thway-mk93 span{left:0;transform:translate(-100%,2px);padding-right:4px}.thway-mk100{margin-left:-2px}.thway-mk100 span{left:0;transform:translate(-100%,2px)}.thway-pct{flex:none;align-self:flex-end;text-align:center;min-width:4.6em;margin:0;padding:.2rem .55rem .3rem;border-radius:12px;background:#adb5bd;color:#fff}@media (min-width:521px){.thway-pct{align-self:auto;margin-bottom:14px}}.thway-pct b{display:block;font-size:1.65rem;line-height:1.1;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.thway-pct span{display:block;font-size:.68rem;line-height:1.2;opacity:.95;max-width:7.5em}.thway-pct.r{background:#e03131}.thway-pct.y{background:#f2b01e;color:#212529}.thway-pct.g{background:#1FA34A}.thway-konf{position:absolute;inset:0;overflow:visible;pointer-events:none}.thway-k{position:absolute;bottom:14px;left:var(--x);width:9px;height:6px;border-radius:1.5px;background:var(--c);opacity:0}@keyframes thwayFill{from{width:0}to{width:min(100%,calc(var(--p,0)*1%))}}@keyframes thwayWalk{from{left:24px}to{left:calc(24px + (100% - 48px)*var(--p,0)/100)}}@keyframes thwayHop{0%,100%{transform:translateX(-50%) translateY(0)}40%{transform:translateX(-50%) translateY(-5px)}70%{transform:translateX(-50%) translateY(-1px)}}@keyframes thwayPop{0%{transform:translateX(-50%) scale(.9)}40%{transform:translateX(-50%) scale(1.12)}70%{transform:translateX(-50%) scale(.98)}100%{transform:translateX(-50%) scale(1)}}@keyframes thwayKonf{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(calc((var(--i) - 6)*7px),-46px) rotate(200deg)}}.thway-path:not(.thway-leer) .thway-fill{animation:thwayFill .9s ease-out both}.thway-path:not(.thway-leer) .thway-bot{animation:thwayWalk .9s ease-out both, thwayHop .9s ease-out both}.thway-done .thway-bot{animation:thwayWalk .9s ease-out both, thwayPop .7s .85s ease-out both}.thway-done .thway-k{animation:thwayKonf 1.1s var(--d,0s) ease-out both}@media (prefers-reduced-motion:reduce){.thway-fill,.thway-bot,.thway-k{animation:none!important}.thway-fill{width:min(100%,calc(var(--p,0)*1%));max-width:100%}.thway-bot{left:calc(24px + (100% - 48px)*var(--p,0)/100);transform:translateX(-50%)}.thway-k{display:none}}.thway p,.thway-erlaeut{margin:.2rem 0;color:#495057;font-size:13px;line-height:1.4}.thway p b{font-size:inherit}.thway-ueben{display:inline-block;margin:.1rem .35rem .1rem 0;padding:.28rem .75rem;border-radius:99px;background:#1FA34A;color:#fff;font-weight:700;font-size:.88rem;text-decoration:none}.thway-ueben:hover,.thway-ueben:focus{background:#178a3e;color:#fff}@media (max-width:900px){.thway-mk93 span{display:none}}@media (max-width:520px){.thway{padding:.7rem .7rem .85rem}.thway-pct b{font-size:1.4rem}.thway-row{gap:.5rem}.thway-mk-sm span{display:none}}"
  + ".thtab{border-collapse:collapse}.thtab th,.thtab td{padding:.25rem .45rem;border-bottom:1px solid #e9ecef}.thc{text-align:center;font-weight:700;min-width:2.3rem}.thc.g{background:#d3f9d8}.thc.y{background:#fff3bf}.thc.r{background:#ffe3e3}.thc.n{background:#f1f3f5;color:#868e96}.thavg td{background:#f8f9fa}"
  + "#thBtn{position:fixed;right:12px;bottom:12px;z-index:8500;border:0;border-radius:999px;background:#1c3d5a;color:#fff;font:700 15px system-ui,sans-serif;padding:.65rem 1rem;box-shadow:0 4px 16px #0006;cursor:pointer}#thBtn:hover{background:#1971c2}"
  + "html:has(#thModal.on) #kfNav{display:none!important}#thModal{position:fixed;inset:0;z-index:99990;background:#000a;display:none;align-items:flex-start;justify-content:center;overflow:auto;padding:1rem;font-family:system-ui,sans-serif}#thModal.on{display:flex}#thModal .thbox{background:#fff;color:#212529;border-radius:16px;max-width:980px;width:100%;padding:1rem 1.3rem 1.4rem;box-shadow:0 10px 40px #0008}"
  + "#thModal h2{margin:.1rem 2rem .2rem 0;font-size:1.3rem}#thModal .thx{float:right;border:0;background:#e9ecef;border-radius:8px;font-size:1.1rem;padding:.2rem .6rem;cursor:pointer}#thModal .thgrid{display:grid;grid-template-columns:minmax(260px,340px) 1fr;gap:1rem;align-items:start}@media(max-width:720px){#thModal .thgrid{grid-template-columns:1fr}}"
  + ".thsvg{width:100%;height:auto}.thseg.lnk{cursor:pointer}.thseg.lnk:hover{filter:brightness(1.1)}#thModal .note{color:#6c757d;font-size:.82rem}.thhome{margin:1rem 0}.thsmall{color:#495057;font-size:.88rem}.thhome form{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}.thpool{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.5rem;margin:.4rem 0}.thpc{background:#f8f9fa;color:#212529;border-radius:10px;padding:.45rem .6rem;border-left:4px solid #adb5bd}.thpc h4{margin:0 0 .25rem;font-size:.92rem;display:flex;justify-content:space-between;gap:.4rem}.thpc ul{margin:0;padding-left:1.1rem}.thpc.r{border-left-color:#e03131}.thpc.y{border-left-color:#f2b01e}.thpc.g{border-left-color:#2f9e44}.thhint{color:#6c757d;font-size:.78rem}.thgrid{display:grid;grid-template-columns:minmax(220px,320px) 1fr;gap:1rem;align-items:start}@media(max-width:720px){.thgrid{grid-template-columns:1fr}}.thsvg text{fill:#343a40}@media screen and (prefers-color-scheme:dark){.thsvg text{fill:#e2e8f0}.thsvg circle{stroke:#64748b}}";

/* ---------- Persönliche Startübersicht (Heimseite): schwächste Themen aus Diagnose/Test, Links zum Üben ---------- */
function homeHtml(){
  var st = rd("start");
  if(!st || !st.t){
    return '<h3>🎯 Deine persönliche Startübersicht</h3><p>Aus dem Diagnosetest und dem Test zur Ähnlichkeit zeigen wir dir, was du <b>zuerst</b> üben solltest. Gib dafür <b>einmal</b> deinen Zugangscode ein (derselbe wie bei der Anmeldung):</p>'
      + '<form id="thLoad"><input type="password" name="c" placeholder="Zugangscode" autocomplete="off" size="20" aria-label="Zugangscode"> <button>Startübersicht laden</button> <span class="thmsg" role="status"></span></form>';
  }
  var res = compute(fromStorage()), meas = res.themen.filter(function(t){ return t.s != null && t.p != null; }).sort(function(a, b){ return a.p - b.p; }), weak = meas.filter(function(t){ return t.p < T_GELB; }).slice(0, 3);
  var h = '<h3>🎯 Deine persönliche Startübersicht</h3>';
  if(!weak.length) h += '<p>Alle Themen mit Startwert sind im grünen oder gelben Bereich – prima! Sieh dir trotzdem „🎯 Meine Vorbereitung für die Prüfung“ an.</p>';
  else h += '<p>Hier lohnt sich das Üben am meisten (nach Diagnosetest und deinem Fortschritt):</p><ul class="thl">' + weak.map(function(t){ return bar(t, true); }).join("") + '</ul>';
  var w = (st.w || []).slice(0, 6);
  if(w.length) h += '<p class="thsmall">Besonders knifflig im Diagnosetest: ' + w.map(function(x){ return esc(x[0]) + ' (' + x[2] + ' %)'; }).join(" · ") + '</p>';
  var tx = rd("test"), wt = tx && tx.wt ? tx.wt.slice(0, 4) : [];
  if(wt.length) h += '<p class="thsmall">Besonders knifflig im Ähnlichkeit-Test: ' + wt.map(function(x){ return esc(x[0]) + ' (' + x[1] + ' %)'; }).join(" · ") + '</p>';
  return h + '<p class="thsmall">Der Startwert ist nur eine Momentaufnahme. Jede gelöste Aufgabe verbessert deinen Stand im Prüfungs-Ring.</p>';
}
function home(){
  var el = document.getElementById("thHome"); if(!el) return;
  var s; try{ s = JSON.parse(localStorage.getItem("sl10a_sess")); }catch(e){} if(!s || !s.token){ el.innerHTML = ""; return; }
  el.className = "card thhome"; el.innerHTML = (window.WOCHE ? '<div class="wkbox">' + WOCHE.html() + '</div>' : '') + homeHtml();
  var f = el.querySelector("#thLoad"); if(f) f.addEventListener("submit", function(ev){ ev.preventDefault(); var m = f.querySelector(".thmsg"); m.textContent = "Lädt …";
    if(!window.SLX || !SLX.startImport){ m.textContent = "Gerade nicht möglich."; return; }
    SLX.startImport(s.user, f.c.value).then(function(ok){ if(ok) home(); else m.textContent = "Der Code passt nicht – oder für dich gibt es keine Diagnose-Werte."; }); });
}
function ensureCss(){
  if(!document.head) return;
  var st = document.getElementById("thStyle");
  if(!st){ st = document.createElement("style"); st.id = "thStyle"; document.head.appendChild(st); }
  if(st.tagName && st.tagName.toLowerCase() === "style") st.textContent = CSS;
}
function ui(){
  ensureCss();
  var b = document.createElement("button"); b.id = "thBtn"; b.type = "button"; b.textContent = "🎯 Meine Vorbereitung für die Prüfung"; document.body.appendChild(b);
  var m = document.createElement("div"); m.id = "thModal"; document.body.appendChild(m);
  function open(){
    var res = compute(fromStorage());
    m.innerHTML = '<div class="thbox"><button class="thx" type="button" aria-label="schließen">✕</button><h2>🎯 Meine Vorbereitung für die Prüfung</h2><p class="note">Realschulabschluss Mathematik am 23.04.2027. Farben: <b style="color:#e03131">rot</b> unter '+T_ROT+' %, <b style="color:#c99200">gelb</b> '+T_ROT+'–'+(T_GELB-1)+' %, <b style="color:#2f9e44">grün</b> ab '+T_GELB+' %, <b style="color:#868e96">grau</b> = noch keine Daten. Klick auf ein Thema führt zu den nächsten offenen Aufgaben.</p>'
      + '<h3 style="margin:.6rem 0 0">Mein Weg zur Prüfung</h3>'+wayHtml(res)+'<div class="thgrid"><div>'+ringSvg(res, true)+'</div><ul class="thl">'+res.themen.map(function(t){ return bar(t, true); }).join("")+'</ul></div>'
      + (window.WOCHE ? WOCHE.mini() : '') + '<p class="note">Stand = Startwert (Diagnose/Test, falls vorhanden) + gelöste Aufgaben auf allen Selbstarbeit-Seiten (KANN-Aufgaben zählen halb). Ungefährer Stand zur Orientierung – keine offizielle Note.</p></div>';
    m.classList.add("on");
    m.querySelectorAll(".thseg.lnk").forEach(function(p){ p.addEventListener("click", function(){ var t = res.themen.filter(function(x){ return x.id === p.dataset.th; })[0]; if(t && t.link) location.href = t.link; }); });
    if (window.KFZurueck) window.KFZurueck.push(hide);
  }
  function hide(){ m.classList.remove("on"); }
  function close(){ if(m.classList.contains("on") && window.KFZurueck){ try{ window.KFZurueck.pop(); }catch(e){} } hide(); }
  b.addEventListener("click", open);
  m.addEventListener("click", function(e){ if(e.target === m || e.target.closest(".thx")) close(); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") close(); });
  window.THEMEN.open = open;
  setInterval(function(){ if(document.body && !b.isConnected){ document.body.appendChild(b); document.body.appendChild(m); } }, 1200);   /* Seiten, die den body neu aufbauen (Wiederholung) */
}

/* ---------- Für Lehrer-Druck / Portal-Dashboard (t137u/t138u): gleiche Berechnung, zusätzliche HTML-Bausteine. Schüler-UI unverändert. ---------- */
function fromRing(o){
  if(!o) return {done:{}, slk:0, wdh:0, start:null};
  if(typeof o === "string") return fromText(o);
  return {done:o.done || {}, slk:o.slk || 0, wdh:o.wdh || 0, start:o.start || null};
}
function poolHtml(res, limit){
  limit = limit || 8;
  var blocks = res.themen.filter(function(t){ return t.left && t.left.length; });
  if(!blocks.length) return '<p class="thsmall">Keine offenen Übungsaufgaben in den erfassten Themen – Stand halten.</p>';
  var h = '<h3>Übungspool (nächste offene Aufgaben)</h3><div class="thpool">';
  blocks.forEach(function(t){
    var items = t.left.slice(0, limit).map(function(x){
      var lab = x.legacy ? ((x.n || 1) + " Aufgaben auf der älteren Übungsseite") : (x.id || "");
      var hint = x.legacy ? (x.site || "") : ((x.site || "") + (x.id ? "/#" + x.id : ""));
      var lvl = x.lvl ? ' <small>'+esc(x.lvl.toUpperCase())+'</small>' : "";
      return '<li><b>'+esc(lab)+'</b>'+lvl+(hint ? ' <span class="thhint">'+esc(hint)+'</span>' : "")+'</li>';
    }).join("");
    var more = t.left.length > limit ? '<li class="thsmall">… '+(t.left.length-limit)+' weitere</li>' : "";
    h += '<div class="thpc '+t.c+'"><h4>'+esc(t.name)+' <span>'+pct(t.p)+'</span></h4><ul>'+items+more+'</ul></div>';
  });
  return h + '</div>';
}
function studentViewHtml(res, opts){
  opts = opts || {};
  var title = opts.title || "Meine Vorbereitung für die Prüfung";
  var note = opts.note || ("Realschulabschluss Mathematik am 23.04.2027. Farben: <b style=\"color:#e03131\">rot</b> unter "+T_ROT+" %, <b style=\"color:#c99200\">gelb</b> "+T_ROT+"–"+(T_GELB-1)+" %, <b style=\"color:#2f9e44\">grün</b> ab "+T_GELB+" %, <b style=\"color:#868e96\">grau</b> = noch keine Daten. Richtwert nach der Prüfungs-Skala, keine Notenvergabe.");
  var links = !!opts.links;
  var h = (opts.heading === false ? "" : "<h2>"+esc(title)+"</h2>") + '<p class="note">'+note+"</p>";
  h += "<h3>Mein Weg zur Prüfung</h3>"+wayHtml(res);
  h += '<div class="thgrid"><div>'+ringSvg(res, links)+'</div><ul class="thl">'+res.themen.map(function(t){ return bar(t, links); }).join("")+"</ul></div>";
  if(opts.pool !== false) h += poolHtml(res, opts.poolLimit);
  if(opts.foot !== false) h += '<p class="note">Stand = Startwert (Diagnose/Test, falls vorhanden) + gelöste Aufgaben auf allen Selbstarbeit-Seiten (KANN-Aufgaben zählen halb). Ungefährer Stand zur Orientierung – keine offizielle Note.</p>';
  return h;
}
var PRINT_CSS = CSS
  + "@page{size:A4;margin:12mm}@media print{.no-print{display:none!important}body{background:#fff;color:#212529}.kfd-page{break-after:page;page-break-after:always}.kfd-page:last-child{break-after:auto;page-break-after:auto}.thgrid{grid-template-columns:62mm 1fr;gap:.5rem}.thsvg{max-width:62mm;max-height:62mm}.thway{padding:.45rem .6rem;gap:.4rem}.thway-path{flex-direction:row-reverse!important;align-items:center!important}.thway-pct{align-self:auto!important;margin-bottom:14px!important}.thway .thbig b,.thway-pct b{font-size:1.35rem}.thway-fill,.thway-bot,.thway-k{animation:none!important}.thway-fill{width:min(100%,calc(var(--p,0)*1%))!important;max-width:100%!important}.thway-bot{left:calc(24px + (100% - 48px)*var(--p,0)/100)!important;transform:translateX(-50%)!important}.thway-konf{display:none!important}.thway-botslot{height:40px}.thway-bot,.thway-bot .thway-svg{width:40px;height:40px}.kfd-head,.thway{break-inside:avoid;page-break-inside:avoid}.thl{margin:0}.thsvg text{fill:#343a40!important}.thway,.thrw,.thpc,#thModal .thbox{color:#212529!important}}";;

window.THEMEN = {merged:merged, home:home, homeHtml:homeHtml, LIST:LIST, compute:compute, fromStorage:fromStorage, fromText:fromText, fromRing:fromRing, teacherTable:teacherTable, detailHtml:detailHtml, wayHtml:wayHtml, wayBar:wayBar, ringSvg:ringSvg, bar:bar, studentViewHtml:studentViewHtml, poolHtml:poolHtml, ensureCss:ensureCss, CSS:CSS, PRINT_CSS:PRINT_CSS, T_ROT:T_ROT, T_GELB:T_GELB, noteOf:noteOf, cls:cls, taskTip:function(id){ return window.KFTip ? KFTip.text(id) : ""; }, tipHtml:function(id, inner){ return window.KFTip ? KFTip.html(id, inner) : String(id==null?"":id); }};
/* Knopf nur auf Schülerseiten mit Anmeldung */

/* Mein Stand (17.11.2026): benachbartes kf-stand.js nachladen – nicht im Portal (liegt schon in index.html). */
var THEMEN_SRC = (document.currentScript && document.currentScript.src) || "";
function loadMeinStand(){
  if(window.KFStand || document.documentElement.getAttribute("data-kf")==="portal" || /\/portal(\/|$)/.test(location.pathname)) return;
  if(document.querySelector("script[data-kf-stand]")) return;
  var src = THEMEN_SRC ? THEMEN_SRC.replace(/themen\.js[^\/]*$/, "kf-stand.js") : "kf-stand.js";
  var s = document.createElement("script"); s.src = src; s.setAttribute("data-kf-stand","1");
  document.head.appendChild(s);
}
loadMeinStand();
/* KM-46 (F19/F14, 28.11.2026): 🎯-Knopf und Speicher-Badge überdecken beim Lesen keinen Text: beim Runterscrollen ausblenden,
   beim Hochscrollen, oben und am Seitenende wieder zeigen. Nur Anzeige, keine Daten. */
function kfFabRuhe(){ if(window.__kfFabRuhe) return; window.__kfFabRuhe = 1;
  var st = document.createElement("style"); st.textContent = "#thBtn,#slBadge{transition:transform .25s ease,opacity .25s ease}#thBtn.kf-weg,#slBadge.kf-weg{transform:translateY(160%)!important;opacity:0;pointer-events:none}@media (prefers-reduced-motion:reduce){#thBtn,#slBadge{transition:none}}";
  document.head.appendChild(st);
  var y0 = window.scrollY || 0, tk = 0;
  function upd(){ tk = 0; var y = window.scrollY || 0, d = y - y0, ende = y + innerHeight >= document.documentElement.scrollHeight - 24, weg = y > 80 && d > 6 && !ende;
    if(Math.abs(d) < 6 && !ende) return; y0 = y;
    ["thBtn", "slBadge"].forEach(function(id){ var e = document.getElementById(id); if(e) e.classList.toggle("kf-weg", weg); }); }
  window.addEventListener("scroll", function(){ if(!tk) tk = requestAnimationFrame(upd); }, {passive: true}); }
function boot(){ ensureCss(); kfFabRuhe(); if(document.documentElement.getAttribute("data-kf")==="portal" || /\/portal(\/|$)/.test(location.pathname)) return; home(); var s; try{ s = JSON.parse(localStorage.getItem("sl10a_sess")); }catch(e){} if(s && s.token && !/lehrer/.test(location.pathname) && !document.getElementById("thBtn")) ui(); }
if(document.head) ensureCss();
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

;
/* === kf-menue.js === */
/* KM-112 (14.12.2026): einheitliches Menü für alle Klassen – Theorie, Selbstlernen, Meine Lücken, Test deutlich erkennbar.
   Nur Darstellung: Typ, Reihenfolge, Farbe + Symbol + Beschriftung (Farbe ist nie das einzige Merkmal). Keine Backend-Aufrufe, kein Polling,
   keine neuen localStorage-Schlüssel. Der Typ kommt generisch aus dem Seiten-Register (Art/Titel), keine Ordner- oder Klassenlisten.
   Reihenfolge je Thema: Theorie → Selbstlernen/Missionen → Karteikarten → Meine Lücken → Neue Zahlen → Hausaufgabe → Test → Prüfung → Weiteres.
   Eingebunden von portal/index.html vor portal.js; portal.js ruft nur KFMenue.* auf (fehlt das Modul, bleibt alles wie vorher). */
(function () {
  "use strict";
  if (window.KFMenue) return;
  var TY = {
    theorie:    { rank: 0, label: "Theorie",       icon: "📘" },
    selbst:     { rank: 1, label: "Selbstlernen",  icon: "✏️" },
    mission:    { rank: 2, label: "Missionen",     icon: "🚀" },
    karten:     { rank: 3, label: "Karteikarten",  icon: "🗂️" },
    luecken:    { rank: 4, label: "Meine Lücken",  icon: "🎯" },
    neuezahlen: { rank: 5, label: "Neue Zahlen",   icon: "🎲" },
    ha:         { rank: 6, label: "Hausaufgabe",   icon: "🏠" },
    test:       { rank: 7, label: "Test",          icon: "📝" },
    pruefung:   { rank: 8, label: "Prüfung",       icon: "🏁" },
    werkzeug:   { rank: 9, label: "Werkzeug",      icon: "🧮" },
    sonst:      { rank: 9, label: "Weiteres",      icon: "📄" }
  };
  var FOLGE = ["theorie", "selbst", "mission", "karten", "luecken", "neuezahlen", "ha", "test", "pruefung"];
  function typ(s, o) {
    o = o || {}; s = s || {};
    var t = String(s.titel || ""), a = String(s.art || "").toLowerCase();
    if (a === "test") return "test";
    if (o.ha || s.__ha || a === "hausaufgabe") return "ha";
    if (/meine\s+l(ü|ue)cken/i.test(t)) return "luecken";
    if (/neue\s+zahlen/i.test(t)) return "neuezahlen";
    if (/pr(ü|ue)fungsfit|probepr(ü|ue)fung/i.test(t)) return "pruefung";
    if (a === "material" || a === "folien") return "theorie";
    if (a === "mission") return "mission";
    if (a === "karten") return "karten";
    if (a === "tool") return "werkzeug";
    if (a === "selbstlernen") return "selbst";
    return "sonst";
  }
  function rank(s, o) { return TY[typ(s, o)].rank; }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function symbolText(k, extra) {   // <span aria-hidden>Symbol</span> + Beschriftung (Symbol wird nicht vorgelesen, der Text trägt die Bedeutung)
    var f = document.createDocumentFragment(), ic = mk("span", "kfm-ic", TY[k].icon); ic.setAttribute("aria-hidden", "true");
    f.appendChild(ic); f.appendChild(document.createTextNode(" " + TY[k].label + (extra || ""))); return f;
  }
  /* Einheitliche Kartennamen im Thema: Folien → „Theorie – Folien“, Üben (…) → „Selbstlernen (…)“, Missionen bleiben Missionen. */
  function umbenennen(k, n) {
    var m;
    if (k === "theorie") { if (n === "Folien") return "Theorie – Folien"; if ((m = /^Folien – (.+)$/.exec(n))) return "Theorie – " + m[1]; }
    if (k === "selbst") { if (n === "Üben (Selbstlernen)") return "Selbstlernen"; if ((m = /^Üben \((.+)\)$/.exec(n))) return "Selbstlernen (" + m[1] + ")"; if ((m = /^Üben – (.+)$/.exec(n))) return "Selbstlernen – " + m[1]; }
    if (k === "mission") { if (n === "Üben (Missionen)") return "Missionen"; if ((m = /^Üben – (.+)$/.exec(n))) return "Missionen – " + m[1]; }
    return n;
  }
  /* Runde 1 (Gemini): Titel und Typ-Tag wiederholten dasselbe Wort („Theorie – Folien“ + „Theorie“). Sichtbarer Titel ohne Typ-Wort; nur wenn danach noch Text bleibt. */
  function kurzTitel(k, n) {
    var m, r = n;
    if (k === "theorie") { if ((m = /^Theorie\s*[–-]\s*(.+)$/.exec(n))) r = m[1]; else if ((m = /^Folien\s*[–-]\s*(.+)$/.exec(n))) r = m[1]; }
    else if (k === "selbst") { if ((m = /^Selbstlernen\s*\((.+)\)$/.exec(n))) r = m[1].charAt(0).toUpperCase() + m[1].slice(1); else if ((m = /^Selbstlernen\s*[–-]\s*(.+)$/.exec(n))) r = m[1]; }
    else if (k === "mission") { if ((m = /^Missionen\s*[–-]\s*(.+)$/.exec(n))) r = m[1]; }
    if (r === n && n === TY[k].label && (k === "selbst" || k === "mission")) r = "Aufgaben";   // Titel = Typ-Wort -> neutraler Inhaltstitel
    return r;
  }
  function istAelter(s) { return /^(ä|ae)ltere\s+fassung/i.test(String((s && s.untertitel) || "").trim()) || /^(ä|ae)ltere\s+fassung/i.test(String((s && s.titel) || "").trim()); }
  /* Karte (a.card) einheitlich kennzeichnen: Farbbalken links, Symbol-Kachel, Typ-Tag mit Beschriftung. Mehrfachaufruf unschädlich. */
  function decorate(el, s, o) {
    if (!el || !el.classList) return el;
    o = o || {};
    var k = typ(s, o);
    if (el.getAttribute("data-kfm") && el.getAttribute("data-kfm") !== k) el.classList.remove("kfm-" + el.getAttribute("data-kfm"));
    el.setAttribute("data-kfm", k); el.classList.add("kfm", "kfm-" + k);
    var ic = el.querySelector(".ico");
    if (ic && !/haupt-/.test(ic.className)) ic.textContent = TY[k].icon;
    if (o.tag !== false) {
      var tags = el.querySelector(".tags"), first = tags && tags.querySelector(".tag");
      if (first && !/ha-badge|ha-due|sv-pc/.test(first.className)) {
        first.className = "tag kfm-tag"; first.textContent = ""; first.appendChild(symbolText(k));
      }
    }
    var tt = el.querySelector(".t");
    if (tt && o.teil) tt.textContent = umbenennen(k, tt.textContent);
    var tags = el.querySelector(".tags"), typTag = tags && tags.querySelector(".kfm-tag");
    if (tt && typTag && !tt.querySelector(".chip")) {   // Typ steht schon im Tag -> nicht noch einmal im Titel
      var vorher = tt.textContent, nachher = kurzTitel(k, vorher);
      if (nachher !== vorher && nachher.trim()) tt.textContent = nachher;
    }
    if (istAelter(s)) {   // ältere Fassung: sichtbar kennzeichnen (nur falls die Seite überhaupt angezeigt wird)
      el.classList.add("kfm-aelter");
      if (tags && !tags.querySelector(".kfm-alt-tag")) { var at = mk("span", "tag kfm-alt-tag", "Ältere Fassung"); tags.appendChild(at); }
    }
    el.querySelectorAll(".tag[role=link]").forEach(function (t) {   // Lehrer-Etikett klarer benennen; Funktion (Klickziel) unverändert
      if (t.textContent.trim() === "normal öffnen") { t.textContent = "Als Schüler öffnen"; if (!t.hasAttribute("title")) t.setAttribute("title", "Öffnet die Seite so, wie Schüler sie sehen"); }
    });
    el.querySelectorAll(".tag").forEach(function (t) {   // Runde 3: kurzer Tooltip, nur title-Attribut
      if (t.textContent.trim() === "👁 Vorschau" && !t.hasAttribute("title")) t.setAttribute("title", "Lehrervorschau: nichts wird gespeichert oder gesendet");
    });
    return el;
  }
  /* Typen, die in einer Seitenliste vorkommen, in Lernreihenfolge. */
  function vorhanden(seiten, ohne) {
    var n = {}; (seiten || []).forEach(function (s) { var k = typ(s); n[k] = (n[k] || 0) + 1; });
    var ks = FOLGE.filter(function (k) { return n[k] && !(ohne && ohne.indexOf(k) >= 0); });
    return { keys: ks, n: n };
  }
  /* Ablauf-Zeile „So gehst du vor: Theorie → Selbstlernen → …“ (nur Typen, die es hier gibt; bei nur einem Typ keine Zeile). */
  function legende(seiten, o) {
    o = o || {};
    var v = vorhanden(seiten, o.ohne); if (v.keys.length < 2) return null;
    var w = mk("div", "kfm-legende"); w.setAttribute("role", "note");
    w.appendChild(mk("span", "kfm-legende-t", o.titel || "So gehst du vor:"));
    var ol = mk("ol", "kfm-folge");
    v.keys.forEach(function (k, i) {
      var li = mk("li", "kfm-chip kfm-" + k); li.appendChild(symbolText(k)); ol.appendChild(li);
      if (i < v.keys.length - 1) { var ar = mk("li", "kfm-pfeil", "→"); ar.setAttribute("aria-hidden", "true"); ol.appendChild(ar); }
    });
    w.appendChild(ol); return w;
  }
  /* Themen-Kachel: Typ-Chips (mit Beschriftung) statt Rollen-Text. o.zaehl = Anzahl je Typ anzeigen (Lehrer). */
  function thema(el, seiten, o) {
    o = o || {};
    var s = el && el.querySelector(".s"); if (!s) return el;
    var v = vorhanden(seiten, o.ohne); if (!v.keys.length) return el;
    var kopf = o.zaehl ? "" : (seiten.length + (seiten.length === 1 ? " Seite" : " Seiten"));
    s.textContent = kopf;
    var row = mk("span", "kfm-chips");
    v.keys.forEach(function (k) { var c = mk("span", "kfm-chip kfm-" + k); c.appendChild(symbolText(k, o.zaehl ? " " + v.n[k] : "")); row.appendChild(c); });
    s.appendChild(row); return el;
  }
  /* Startseite: Ablauf-Zeile direkt unter der ersten „Themen · Fach“-Überschrift (nur Typen der Themenseiten, ohne Tests/Hausaufgaben). */
  function legendeNachThemen(box, seiten) {
    if (!box || !box.querySelectorAll) return;
    var h2 = null; box.querySelectorAll("h2").forEach(function (x) { if (!h2 && /^Themen\s*·/.test(x.textContent)) h2 = x; });
    var lg = legende(seiten, { titel: "In den Themen:", ohne: ["ha", "test", "pruefung", "werkzeug", "sonst", "luecken", "neuezahlen"] });
    if (h2 && lg) h2.parentNode.insertBefore(lg, h2);   // Runde 1: einmalig ÜBER allen Themenbereichen, nicht nur über dem ersten Fach
  }
  /* Geöffnetes Thema: Fach-Fortschritt (KF-Bot-Balken) hinter die Karten schieben – gleiche Elemente, nur andere Reihenfolge. */
  function standNachUnten(box) {
    var w = box && box.querySelector && box.querySelector("#kfStandFach"); if (w && w.parentNode === box) box.appendChild(w);
  }
  var ERSATZ = { "📘": "📖", "🗂️": "📁", "🗂": "📁", "✏️": "📐", "✏": "📐", "📝": "🗒️", "🎯": "🧭", "🚀": "🛸", "🏠": "🏡", "🏁": "🚩", "🎲": "🎰", "🧮": "🔢" };
  function typIcons() { var o = {}; Object.keys(TY).forEach(function (k) { o[TY[k].icon] = 1; o[TY[k].icon.replace(/\uFE0F/g, "")] = 1; }); return o; }
  /* Themen-Symbol darf kein Typ-Symbol sein (z. B. 📘 = Theorie). Nur Anzeige. */
  function themenIcons(root) {
    if (!root || !root.querySelectorAll) return;
    var ti = typIcons();
    /* Runde 2: Themen mit nur einer Seite stehen auf der Startseite als direkte Seitenkarte (ohne .themacard) – kennzeichnen, damit ihr linker Rand wie bei den Themen-Kacheln neutral ist. */
    [].forEach.call(root.children, function (hd) {
      if (!(hd.tagName === "H2" && /^Themen\s*·/.test(hd.textContent.trim()))) return;
      var liste = hd.nextElementSibling;
      if (!liste || !liste.classList.contains("list")) return;
      [].forEach.call(liste.children, function (c) { if (c.matches("a.card") && !c.classList.contains("themacard")) c.classList.add("kfm-einzelthema"); });
    });
    root.querySelectorAll(".themacard .ico, h2.thema-titel").forEach(function (e) {
      if (e.classList.contains("ico")) { var t = e.textContent.trim(); if (ERSATZ[t]) e.textContent = ERSATZ[t]; return; }
      var tx = e.textContent, mm = /^(\S+)\s/.exec(tx);
      if (mm && ERSATZ[mm[1]]) e.textContent = ERSATZ[mm[1]] + tx.slice(mm[1].length);
    });
  }
  /* Teile ohne Theorie-Karte (z. B. 10a Ähnlichkeit „Module 0–5“: die Theorie steckt in den Selbstlern-Modulen): Hinweis, damit „So gehst du vor: Theorie → …“ nicht widersprüchlich wirkt. Nur wenn das Thema überhaupt eine Theorie-Seite hat. */
  function teilHinweise(box) {
    if (!box || !box.querySelectorAll) return;
    var alle = box.querySelectorAll(".smenu .list > a.card[data-kfm], .lmenu .list > a.card[data-kfm]");
    var hatTheorie = [].some.call(alle, function (c) { return c.getAttribute("data-kfm") === "theorie" && !c.classList.contains("kfm-aelter"); });
    if (!hatTheorie) return;
    var kinder = [].slice.call(box.children);
    kinder.forEach(function (k, i) {
      var kopf = k.matches("h2.teil-kopf") ? k : (k.classList.contains("teil-kopf-block") ? k.querySelector("h2.teil-kopf") : null);
      if (!kopf || kopf.parentNode.querySelector(".kfm-teilhinweis") || k.querySelector(".kfm-teilhinweis")) return;
      var liste = null; for (var j = i + 1; j < kinder.length; j++) { if (kinder[j].classList.contains("list")) { liste = kinder[j]; break; } if (kinder[j].matches("h2, .teil-kopf-block")) break; }
      if (!liste) return;
      var karten = [].slice.call(liste.querySelectorAll(":scope > a.card[data-kfm]"));
      if (!karten.length || karten.some(function (c) { return c.getAttribute("data-kfm") === "theorie"; })) return;
      if (!karten.some(function (c) { return /^(selbst|mission)$/.test(c.getAttribute("data-kfm")); })) return;
      var p = mk("p", "kfm-teilhinweis", "📘 In diesem Teil gibt es keine eigene Theorie-Seite.");
      liste.parentNode.insertBefore(p, liste);
    });
  }
  /* Lehrer-Überschriften je Typ im geöffneten Thema einfärben (Symbol am Anfang des Textes bestimmt den Typ). */
  function koepfe(box) {
    if (!box || !box.querySelectorAll) return;
    box.querySelectorAll("h2.rolle").forEach(function (h2) {
      var tx = h2.textContent;
      Object.keys(TY).some(function (k) { if (tx.indexOf(TY[k].icon) === 0) { h2.className = "rolle kfm-kopf kfm-" + k; return true; } return false; });
    });
  }
  /* Überschrift (Lehrer) je Typ – Rang + Text wie bisher rolleT. */
  function kopfText(k, fach) {
    var t = TY[k];
    if (k === "test") return t.icon + " Tests (Schüler sehen sie nur nach Freigabe)";
    if (k === "ha") return t.icon + " Hausaufgaben";
    if (k === "selbst" && fach === "informatik") return t.icon + " Selbstlernen (Üben)";
    return t.icon + " " + t.label;
  }
  
  /* KM-140 Welle 1: Instant-Schnellsuche & Live-Filter im Portal (Akademiker-Modus & Lehrermenue).
     Rein darstellungsbasiert (hidden-Toggle), 0 Backend-Aufrufe, 0 localStorage-Aenderungen, 0 Fortschritts-Risiko. */
  var _sucheKeyBound = false;
  function suche(box, opts) {
    if (!box || !box.querySelectorAll) return;
    opts = opts || {};
    var karten = [].slice.call(box.querySelectorAll(".list > .card"));
    var minKarten = opts.min || 6;
    if (karten.length < minKarten) return;
    if (box.querySelector(".kfm-suche")) return;

    var wrap = mk("div", "kfm-suche");
    wrap.setAttribute("role", "search");
    wrap.setAttribute("aria-label", "Themen und Seiten filtern");
    var ic = mk("span", "kfm-suche-ic", "🔍"); ic.setAttribute("aria-hidden", "true");
    var inp = document.createElement("input");
    inp.type = "search";
    inp.className = "kfm-suche-inp";
    inp.placeholder = opts.placeholder || "Thema oder Aufgabe suchen … (Taste /)";
    inp.setAttribute("aria-label", "Themen und Seiten durchsuchen");
    inp.autocomplete = "off";
    inp.spellcheck = false;
    var cnt = mk("span", "kfm-suche-cnt", "");
    cnt.setAttribute("aria-live", "polite");
    var clr = mk("button", "kfm-suche-clr", "✕");
    clr.type = "button";
    clr.setAttribute("aria-label", "Suche leeren");
    clr.hidden = true;
    wrap.appendChild(ic); wrap.appendChild(inp); wrap.appendChild(cnt); wrap.appendChild(clr);

    var leer = mk("div", "glass kfm-suche-leer");
    var leerP = mk("p", "", "");
    var leerBtn = mk("button", "btn ghost small", "Filter zurücksetzen");
    leerBtn.type = "button";
    leer.appendChild(leerP); leer.appendChild(leerBtn);
    leer.hidden = true;

    /* Einfuegen direkt nach wahlLeiste / kfStandPortal oder ganz oben in box */
    var anker = box.querySelector(".wahl") || box.querySelector("#kfStandPortal");
    if (anker && anker.parentNode === box) box.insertBefore(wrap, anker.nextSibling);
    else box.insertBefore(wrap, box.firstChild);
    box.appendChild(leer);

    var listen = [].slice.call(box.querySelectorAll(".list"));
    function applyFilter() {
      var raw = (inp.value || "").trim();
      var q = raw.toLowerCase().split(/\s+/).filter(Boolean);
      var treffer = 0;
      karten.forEach(function (c) {
        if (!q.length) { c.hidden = false; c.classList.remove("kfm-hidden"); treffer++; return; }
        var txt = (c.textContent || "").toLowerCase();
        var ok = q.every(function (w) { return txt.indexOf(w) >= 0; });
        c.hidden = !ok;
        c.classList.toggle("kfm-hidden", !ok);
        if (ok) treffer++;
      });
      listen.forEach(function (l) {
        var visible = [].some.call(l.querySelectorAll(":scope > .card"), function (c) { return !c.hidden; });
        l.hidden = !visible;
        l.classList.toggle("kfm-hidden", !visible);
        var prev = l.previousElementSibling;
        if (prev && prev.tagName === "H2") { prev.hidden = !visible; prev.classList.toggle("kfm-hidden", !visible); }
      });
      clr.hidden = !raw;
      cnt.textContent = raw ? (treffer + " / " + karten.length) : "";
      if (raw && treffer === 0) {
        leerP.textContent = "Keine Themen oder Seiten für „" + raw + "“ gefunden.";
        leer.hidden = false;
      } else {
        leer.hidden = true;
      }
    }
    inp.addEventListener("input", applyFilter);
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && inp.value) { e.preventDefault(); inp.value = ""; applyFilter(); }
    });
    function resetFilter() { inp.value = ""; applyFilter(); inp.focus(); }
    clr.addEventListener("click", resetFilter);
    leerBtn.addEventListener("click", resetFilter);

    if (!_sucheKeyBound) {
      _sucheKeyBound = true;
      document.addEventListener("keydown", function (e) {
        if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
        var t = e.target;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
        var activeInp = document.querySelector(".kfm-suche-inp");
        if (activeInp && activeInp.offsetParent !== null) { e.preventDefault(); activeInp.focus(); }
      });
    }
  }

  window.KFMenue = { TY: TY, FOLGE: FOLGE, typ: typ, rank: rank, decorate: decorate, legende: legende, thema: thema, koepfe: koepfe, legendeNachThemen: legendeNachThemen, standNachUnten: standNachUnten, kopfText: kopfText, vorhanden: vorhanden, themenIcons: themenIcons, teilHinweise: teilHinweise, kurzTitel: kurzTitel, suche: suche };
})();

;
/* === portal-druck.js === */
/* Lehrer-Druck und Prüfungsansicht im Portal-Dashboard (t137u, t138u).
   Nur für die Lehrkraft. Baut A4-Druckansichten aus den Dashboard-Daten (admin_fortschritt,
   inkl. ring falls das Backend sie liefert). Keine Schülerseite, kein Download-Link für Schüler. */
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var deDate = function (ms) {
    return new Date(ms || Date.now()).toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  function isExamKlasse(kl) { return /^10/i.test(String(kl || "")); }

  function ringSrc(dash, id) {
    if (!dash || !dash.ring) return null;
    return dash.ring[id] || null;
  }
  function ringRes(dash, id) {
    if (!window.THEMEN) return null;
    var src = ringSrc(dash, id);
    if (!src) return null;
    return THEMEN.compute(THEMEN.fromRing(src));
  }
  function hasExamView(dash, sch) {
    return !!(sch && isExamKlasse(sch.klasse) && ringRes(dash, sch.id));
  }

  function ampCls(c, helpers) {
    if (helpers && helpers.cls) return helpers.cls(c);
    if (!c) return "c0";
    var p = c.pct;
    if (c.skala === "pct" && p != null) return p >= 85 ? "c4" : p >= 66 ? "c3" : p >= 33 ? "c2" : "c1";
    if (c.status === "fertig") return "c4";
    if (c.zwischenstand) return "cz";
    return p == null ? (c.wert != null ? "cn" : "c1") : p >= 66 ? "c3" : p >= 33 ? "c2" : "c1";
  }
  function cellText(c, helpers) {
    if (helpers && helpers.ctext) return helpers.ctext(c);
    if (!c) return "–";
    if (c.skala === "pct") return c.pct != null ? String(Math.round(c.pct)) : "·";
    if (c.status === "fertig") return "✓";
    if (c.pct != null) return String(Math.round(c.pct));
    return c.wert != null ? String(c.wert) : "·";
  }
  function cellDesc(c, helpers) {
    if (helpers && helpers.cdesc) return helpers.cdesc(c);
    if (!c) return "nicht begonnen";
    if (c.zwischenstand) return "Test begonnen, noch nicht abgegeben";
    if (c.pct != null) return Math.round(c.pct) + " %" + (c.note ? " · Note " + c.note : "");
    return c.status || "";
  }

  function css() {
    var th = (window.THEMEN && THEMEN.PRINT_CSS) || (window.THEMEN && THEMEN.CSS) || "";
    return th + [
      "#kfdPrint{position:fixed;inset:0;z-index:100000;background:#e9ecef;color:#212529;overflow:auto;font:15px/1.45 system-ui,sans-serif}",
      "#kfdPrint .kfd-bar{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;justify-content:space-between;padding:.7rem 1rem;background:#1c3d5a;color:#fff;box-shadow:0 2px 10px #0004}",
      "#kfdPrint .kfd-bar h2{margin:0;font-size:1.05rem;font-weight:700}",
      "#kfdPrint .kfd-bar .btns{display:flex;gap:.5rem;flex-wrap:wrap}",
      "#kfdPrint .kfd-bar button{font:700 14px system-ui,sans-serif;border:0;border-radius:10px;padding:.45rem .9rem;cursor:pointer;background:#fff;color:#1c3d5a}",
      "#kfdPrint .kfd-bar button.ghost{background:transparent;color:#fff;border:1px solid #fff8}",
      "#kfdPrint .kfd-doc{max-width:210mm;margin:1rem auto 2rem;padding:0 8px}",
      "#kfdPrint .kfd-page{background:#fff;color:#212529;padding:12mm;margin:0 0 1rem;box-shadow:0 2px 14px #0002;min-height:277mm;box-sizing:border-box}",
      "#kfdPrint .kfd-head{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;border-bottom:2px solid #1c3d5a;padding-bottom:.4rem;margin-bottom:.7rem}",
      "#kfdPrint .kfd-head h1{margin:0;font-size:1.25rem}",
      "#kfdPrint .kfd-head .meta{text-align:right;color:#495057;font-size:.85rem}",
      "#kfdPrint table.kfd-tab{border-collapse:collapse;width:100%;font-size:.82rem;margin:.4rem 0 0.8rem}",
      "#kfdPrint table.kfd-tab th,#kfdPrint table.kfd-tab td{border:1px solid #dee2e6;padding:.2rem .35rem;text-align:center}",
      "#kfdPrint table.kfd-tab th.l,#kfdPrint table.kfd-tab td.l{text-align:left;font-weight:600}",
      "#kfdPrint .c0{background:#f1f3f5;color:#868e96}.c1{background:#ffe3e3}.c2{background:#fff3bf}.c3{background:#d3f9d8}.c4{background:#8ce99a}.cz{background:#d0ebff}.cn{background:#e7f5ff}",
      "#kfdPrint .leg{display:flex;flex-wrap:wrap;gap:.4rem .8rem;font-size:.78rem;color:#495057;margin:.3rem 0 .6rem}",
      "#kfdPrint .leg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:4px;vertical-align:-1px;border:1px solid #0002}",
      "#kfdPrint .kfd-foot{margin-top:1rem;font-size:.78rem;color:#6c757d;border-top:1px solid #dee2e6;padding-top:.4rem}",
      "#kfdPrint .kfd-tests h3{margin:.8rem 0 .3rem;font-size:1rem}",
      "#kfdPrint .kfd-tests .row{display:flex;justify-content:space-between;gap:.6rem;padding:.25rem 0;border-bottom:1px solid #f1f3f5}",
      "@media print{html,body{background:#fff!important;margin:0}#kfdPrint{position:static;background:#fff;overflow:visible}#kfdPrint .kfd-bar,.no-print,[data-kfd-ignore]{display:none!important}#kfdPrint .kfd-doc{max-width:none;margin:0;padding:0}#kfdPrint .kfd-page{box-shadow:none;margin:0;min-height:0;padding:0;break-after:page;page-break-after:always}#kfdPrint .kfd-page:last-child{break-after:auto;page-break-after:auto}body.kfd-printing > *:not(#kfdPrint){display:none!important}}",
      "@page{size:A4;margin:12mm}"
    ].join("");
  }

  function pageHead(title, sub, stand) {
    return '<div class="kfd-head"><div><h1>' + esc(title) + "</h1>" + (sub ? '<div class="meta" style="text-align:left">' + sub + "</div>" : "") + '</div><div class="meta">Stand ' + esc(stand) + "<br>KlasseFit · nur für die Lehrkraft</div></div>";
  }

  function legend() {
    return '<div class="leg"><span><i class="c0"></i>nicht begonnen</span><span><i class="c1"></i>&lt; 33 %</span><span><i class="c2"></i>33–66 %</span><span><i class="c3"></i>&gt; 66 %</span><span><i class="c4"></i>fertig / Test ≥ 85 %</span><span><i class="cz"></i>Test nur begonnen</span></div>';
  }

  function testsTable(dash, schList, pages, helpers) {
    if (!pages || !pages.length || !schList.length) return "";
    var h = '<table class="kfd-tab"><thead><tr><th class="l">Schüler</th>';
    pages.forEach(function (p) { h += "<th>" + esc(p.titel) + "</th>"; });
    h += "<th>Ø</th></tr></thead><tbody>";
    schList.forEach(function (s) {
      var z = (dash.zellen && dash.zellen[s.id]) || {};
      h += '<tr><td class="l">' + esc(s.anzeige) + (s.klasse && !helpers.hideKlasse ? ' <small>' + esc(s.klasse) + "</small>" : "") + "</td>";
      var sum = 0, n = 0;
      pages.forEach(function (p) {
        var c = z[p.key + "|gesamt"] || z[p.key + "|ergebnis"] || z[p.key + "|pt1"] || null;
        if (!c) {
          var th = (dash.themen || []).filter(function (t) { return t.seite === p.key; });
          var ps = [];
          th.forEach(function (t) { var x = z[p.key + "|" + t.thema]; if (x && x.pct != null) ps.push(x.pct); });
          if (ps.length) c = { pct: ps.reduce(function (a, b) { return a + b; }, 0) / ps.length, skala: "pct" };
        }
        if (c && c.pct != null) { sum += c.pct; n++; }
        h += '<td class="' + ampCls(c, helpers) + '" title="' + esc(cellDesc(c, helpers)) + '">' + esc(cellText(c, helpers)) + "</td>";
      });
      h += "<td>" + (n ? Math.round(sum / n) : "–") + "</td></tr>";
    });
    return h + "</tbody></table>";
  }

  function testBlock(dash, sch, pages, helpers) {
    var z = (dash.zellen && dash.zellen[sch.id]) || {};
    var rows = [];
    (pages || dash.seiten || []).forEach(function (p) {
      var themen = (dash.themen || []).filter(function (t) { return t.seite === p.key; });
      var any = themen.some(function (t) { return z[p.key + "|" + t.thema]; });
      if (!any) return;
      themen.forEach(function (t) {
        var c = z[p.key + "|" + t.thema];
        if (!c) return;
        rows.push('<div class="row"><span>' + esc(p.titel) + " · " + esc(t.label) + '</span><span class="' + ampCls(c, helpers) + '" style="padding:0 .4rem;border-radius:6px">' + esc(cellDesc(c, helpers)) + "</span></div>");
      });
    });
    if (!rows.length) return "";
    return '<div class="kfd-tests"><h3>Ergebnisse auf der Plattform</h3>' + rows.join("") + "</div>";
  }

  function overviewHtml(dash, schList, pages, klasse, helpers, stand) {
    var title = "Klassenübersicht" + (klasse ? " · Klasse " + klasse : "");
    var h = pageHead(title, "Bewertungen zum Ausdrucken (ein Blatt je Schüler folgt).", stand) + legend();
    var withRing = schList.filter(function (s) { return hasExamView(dash, s); });
    if (withRing.length && window.THEMEN) {
      h += "<h3>Prüfungs-Ring (Mathe 10a)</h3>";
      h += THEMEN.teacherTable(withRing.map(function (s) {
        return { user: s.id, name: s.anzeige, text: "", res: ringRes(dash, s.id) };
      }).map(function (x) {
        /* teacherTable expects {user,name,text} and computes fromText. If we have structured ring, feed a synthetic text? */
        return x;
      }));
    }
    /* teacherTable uses fromText on r.text. If we pass rows with empty text it will be empty.
       Build a compatible table ourselves if we have res, or temporarily patch.
       Better: build rows using compute results via a small local table if teacherTable needs text.
       We'll render our own ring table when we have res. */
    if (withRing.length && window.THEMEN) {
      /* replace the possibly empty teacherTable if we called it with empty text – don't call it. Redo: */
    }
    return { start: pageHead(title, "Bewertungen zum Ausdrucken (ein Blatt je Schüler folgt).", stand) + legend(), withRing: withRing, klasse: klasse };
  }

  function ringTable(dash, schList) {
    if (!window.THEMEN || !schList.length) return "";
    var LIST = THEMEN.LIST;
    var rows = schList.map(function (s) { return { s: s, res: ringRes(dash, s.id) }; }).filter(function (x) { return x.res; });
    if (!rows.length) return "";
    var h = '<h3>Prüfungs-Ring (Mathe 10a) – Ampel je Thema</h3><p class="note">Stand in % je Thema aus Startwert (Diagnose/Test) + gelösten Aufgaben. Gesamt = gewichteter Mittelwert, Note nach Skala 93/75/60/40/20 %. Richtwert, keine Notenvergabe.</p>';
    h += '<table class="kfd-tab thtab"><thead><tr><th class="l">Schüler</th>' + LIST.map(function (t) { return '<th title="' + esc(t.name) + '">' + esc(t.kurz) + "</th>"; }).join("") + "<th>Gesamt</th><th>Note ≈</th></tr></thead><tbody>";
    rows.forEach(function (x) {
      var g = x.res.gesamt;
      h += '<tr><td class="l">' + esc(x.s.anzeige) + "</td>" + x.res.themen.map(function (t) {
        return '<td class="thc ' + t.c + '">' + (t.p == null ? "" : t.p) + "</td>";
      }).join("") + '<td class="thc ' + g.c + '">' + (g.p == null ? "" : g.p) + '</td><td>' + (g.note || "") + "</td></tr>";
    });
    var avg = LIST.map(function (t, i) {
      var v = rows.map(function (x) { return x.res.themen[i].p; }).filter(function (p) { return p != null; });
      return { n: v.length, p: v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null };
    });
    function clsP(p) { return window.THEMEN.cls ? THEMEN.cls(p) : (p == null ? "n" : p < 40 ? "r" : p < 70 ? "y" : "g"); }
    h += '<tr class="thavg"><td class="l"><b>Klasse Ø</b></td>' + avg.map(function (a) { return '<td class="thc ' + clsP(a.p) + '">' + (a.p == null ? "" : a.p) + "</td>"; }).join("") + "<td></td><td></td></tr>";
    h += '<tr class="thavg"><td class="l">unter 40 % (rot)</td>' + LIST.map(function (t, i) {
      return "<td>" + rows.filter(function (x) { var p = x.res.themen[i].p; return p != null && p < 40; }).length + "</td>";
    }).join("") + "<td></td><td></td></tr>";
    return h + "</tbody></table>";
  }

  function studentPage(dash, sch, pages, helpers, stand) {
    var sub = "Klasse " + esc(sch.klasse);
    var h = pageHead(sch.anzeige, sub, stand);
    var res = ringRes(dash, sch.id);
    if (res && window.THEMEN) {
      h += THEMEN.studentViewHtml(res, { links: false, heading: true, title: "Vorbereitung für die Prüfung", pool: true, poolLimit: 5 });
    } else {
      h += '<p class="note">Einzelübersicht der vorliegenden Ergebnisse. (Die Prüfungsansicht mit Ring und Richtwert-Note gibt es für Klassen mit „Meine Vorbereitung für die Prüfung“, sobald die Ring-Daten vom Backend vorliegen.)</p>';
    }
    h += testBlock(dash, sch, pages, helpers);
    h += '<div class="kfd-foot">Dieses Blatt ist für die Lehrkraft zum Ausdrucken (z. B. für ein Elterngespräch). Die Schülerinnen und Schüler sehen auf der Plattform nur ihr eigenes Ergebnis. Orientierung, keine offizielle Note. Links auf Übungsseiten sind Lernhinweise.</div>';
    return h;
  }

  function docHtml(dash, schList, pages, helpers) {
    var stand = deDate(dash && dash.erzeugt);
    var byK = {}, klassen = [];
    schList.forEach(function (s) {
      var k = s.klasse || "";
      if (!byK[k]) { byK[k] = []; klassen.push(k); }
      byK[k].push(s);
    });
    klassen.sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10) || (a < b ? -1 : 1); });
    var parts = [];
    klassen.forEach(function (k) {
      var list = byK[k];
      var ov = pageHead("Klassenübersicht" + (k ? " · Klasse " + k : ""), "Eine Datei: Übersicht plus ein Blatt je Schüler.", stand) + legend();
      var exam = list.filter(function (s) { return hasExamView(dash, s); });
      if (exam.length) ov += ringTable(dash, exam);
      ov += "<h3>Ergebnisse (sichtbare Seiten / Tests)</h3>" + testsTable(dash, list, pages, Object.assign({}, helpers, { hideKlasse: true }));
      ov += '<div class="kfd-foot">Ampel: rot / gelb / grün nach den Schwellen der jeweiligen Ansicht. Nur für die Lehrkraft.</div>';
      parts.push('<section class="kfd-page kfd-ov">' + ov + "</section>");
      list.forEach(function (s) {
        parts.push('<section class="kfd-page kfd-st">' + studentPage(dash, s, pages, helpers, stand) + "</section>");
      });
    });
    return parts.join("");
  }

  function detailExamHtml(dash, sch) {
    var res = ringRes(dash, sch.id);
    if (!res || !window.THEMEN) return "";
    return '<div class="kfd-exam">' + THEMEN.studentViewHtml(res, { links: false, title: "Meine Vorbereitung für die Prüfung", pool: true }) + "</div>";
  }

  function closePrint() {
    var el = document.getElementById("kfdPrint");
    if (el) el.remove();
    document.body.classList.remove("kfd-printing");
    var st = document.getElementById("kfdPrintStyle");
    if (st) st.remove();
  }

  function openDoc(inner, title) {
    closePrint();
    if (window.THEMEN && THEMEN.ensureCss) THEMEN.ensureCss();
    var st = document.createElement("style");
    st.id = "kfdPrintStyle";
    st.textContent = css();
    document.head.appendChild(st);
    var wrap = document.createElement("div");
    wrap.id = "kfdPrint";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", title || "Druckansicht");
    wrap.innerHTML = '<div class="kfd-bar no-print"><h2>' + esc(title || "Druckansicht") + '</h2><div class="btns">'
      + '<button type="button" id="kfdDoPrint">Drucken / Als PDF speichern</button>'
      + '<button type="button" class="ghost" id="kfdClose">Schließen</button></div></div>'
      + '<div class="kfd-doc">' + inner + "</div>";
    document.body.appendChild(wrap);
    document.getElementById("kfdDoPrint").addEventListener("click", function () {
      document.body.classList.add("kfd-printing");
      window.print();
      setTimeout(function () { document.body.classList.remove("kfd-printing"); }, 500);
    });
    document.getElementById("kfdClose").addEventListener("click", closePrint);
    wrap.addEventListener("click", function (e) { if (e.target === wrap) closePrint(); });
    if (window.KFZurueck) window.KFZurueck.push(closePrint);
    wrap.scrollTop = 0;
    return wrap;
  }

  function printAll(dash, view, helpers) {
    if (!dash || !view || !view.sch || !view.sch.length) {
      window.alert("Keine Schüler in der aktuellen Auswahl.");
      return;
    }
    var html = docHtml(dash, view.sch, view.pages || dash.seiten || [], helpers || {});
    openDoc(html, "Alle Bewertungen ausdrucken");
  }

  function printOne(dash, sch, view, helpers) {
    if (!dash || !sch) return;
    var stand = deDate(dash.erzeugt);
    var pages = (view && view.pages) || dash.seiten || [];
    var html = '<section class="kfd-page kfd-st">' + studentPage(dash, sch, pages, helpers || {}, stand) + "</section>";
    openDoc(html, "Als PDF speichern · " + sch.anzeige);
  }

  window.KFDruck = {
    printAll: printAll,
    printOne: printOne,
    hasExamView: hasExamView,
    ringRes: ringRes,
    detailExamHtml: detailExamHtml,
    documentHtml: docHtml,
    studentPage: studentPage,
    close: closePrint,
    css: css
  };
})();

;
/* === kf-stand.js === */
/* KlasseFit „Mein Stand“: Wochenziel, Ampel-Selbsteinschätzung, Sterne 1–5 je Bereich, Barometer.
   Liest vorhandene Aufgabenstände (Schlüssel unverändert). Eigener Schlüssel nur kf_stand_v1 (Ziel + Ampel + Sterne-Cache).
   „Fehler melden“ fließt nicht ein. Quelle: unterricht-src/_lib/ (Kopien per sync.py, nicht nach pruefungsfit-mathe). */
(function (root) {
"use strict";
var KEY = "kf_stand_v1";
var AMP = { kann: "kann ich", unsicher: "unsicher", nicht: "kann ich nicht" };
var AREAS = [
  { id: "pyth", name: "Pythagoras", sl: ["sl10a-pyth"], re: /pyth/i },
  { id: "aeh",  name: "Ähnlichkeit", sl: ["sl10a-aehn", "sl10a-v1"], re: /aehn|ähnlich|\baeh\b/i },
  { id: "trig", name: "Trigonometrie", sl: ["sl10a-trig"], re: /trig/i },
  { id: "proz", name: "Prozent", re: /proz/i },
  { id: "fkt",  name: "Funktionen", re: /funk|lin\b|fkt/i },
  { id: "term", name: "Terme und Gleichungen", re: /term|gleich/i },
  { id: "baum", name: "Wahrscheinlichkeit", re: /baum|wahrsch/i },
  { id: "pot",  name: "Potenzen", re: /potenz/i },
  { id: "qfk",  name: "Quadratische Funktionen", re: /qfunk|quadrat/i },
  { id: "koe",  name: "Körper", re: /\bk[89]skoe-/ },  /* 14.12.2026: Mathe 8/9 Sek (Prismen und Zylinder / Pyramide, Kegel, Kugel) */
  { id: "stat", name: "Statistik", re: /statistik|haeufig/i },
  { id: "erw", name: "Erwartungswert", re: null },
  { id: "zgr", name: "Zufallsgrößen", re: null },
  { id: "skp", name: "Skalar- und Vektorprodukt", re: null },
  { id: "vek", name: "Vektoren", re: null },
  { id: "exs", name: "Exponential und Sinus", re: null },
  { id: "fkp", name: "Funktionen und Parameter", re: null },
  { id: "vie", name: "Vierecke", re: null },
  { id: "kon", name: "Konstruieren", re: null },
  { id: "dri", name: "Dreiecke", re: null },
  { id: "win", name: "Winkel", re: null },
  { id: "mit", name: "Mittelwert", re: null },
  { id: "pro", name: "Proportionalität", re: null },
  { id: "gbr", name: "Gebrochene Zahlen", re: null },
  { id: "bru", name: "Brüche", re: null },
  { id: "fla", name: "Flächen und Körper", re: null },
  { id: "geo", name: "Geometrie", re: null },
  { id: "groe", name: "Größen", re: null },
  { id: "teil", name: "Teilbarkeit", re: null },
  { id: "nat", name: "Natürliche Zahlen", re: null }
];
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function jget(k) { try { return JSON.parse((root.localStorage && localStorage.getItem(k)) || "null"); } catch (e) { return null; } }
function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

/* ISO-Kalenderwoche (Donnerstagsregel), wie _lib/wochen.js */
function weekKey(ts) {
  var d = ts ? new Date(ts) : new Date();
  var day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var dow = (day.getDay() + 6) % 7;
  var mon = new Date(day); mon.setDate(day.getDate() - dow);
  var th = new Date(mon); th.setDate(mon.getDate() + 3);
  var y = th.getFullYear();
  var jan4 = new Date(y, 0, 4);
  var w1 = new Date(jan4); w1.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7));
  var w = 1 + Math.round((mon.getTime() - w1.getTime()) / 604800000);
  return y + "-W" + ("0" + w).slice(-2);
}
function inWeek(ts, kw) { return !!ts && weekKey(ts) === (kw || weekKey()); }

/* Qualität wie Meine Lücken / lkSammeln_. a: {ok,n,h,l,f1,ok1,w,c,z} */
function quality(a) {
  if (!a) return 0;
  var ok = !!(a.ok || a.c);
  if (!ok) return 0;
  var h = +a.h || 0, l = !!(a.l);
  var n = a.n != null ? +a.n : ((+a.w || 0) + 1);
  if (l) return 0;
  if ((a.c || a.f1 || a.ok1 || n <= 1) && h === 0 && n <= 1) return 1;
  if (n <= 1 && h === 0) return 1;
  return Math.max(0.25, 1 - 0.25 * Math.max(0, n - 1) - 0.15 * h);
}
function starsOf(a) {
  if (!a || !(a.ok || a.c)) return 0;
  var q = quality(a);
  if (q >= 1) return 5;
  if (q >= 0.75) return 4;
  if (q >= 0.5) return 3;
  if (q >= 0.25) return 2;
  return 1;
}
function starsForArea(list) {
  var sol = (list || []).filter(function (a) { return a && (a.ok || a.c); });
  if (!sol.length) return { s: 0, n: 0, sauber: 0, avg: 0 };
  var sum = 0, sauber = 0;
  sol.forEach(function (a) { var st = starsOf(a); sum += st; if (st === 5) sauber++; });
  var avg = sum / sol.length;
  return { s: Math.max(1, Math.round(avg)), n: sol.length, sauber: sauber, avg: avg };
}

function areaOf(id, hint) {
  var s = String(id || "") + " " + String(hint || "");
  for (var i = 0; i < AREAS.length; i++) if (AREAS[i].re && AREAS[i].re.test(s)) return AREAS[i];
  return null;
}
/* Portal-Themen kommen als fach|slug (z. B. mathe|pythagoras) – auf Bereichs-IDs (pyth) abbilden. */
var SLUG_NAME = {
  pruefungswissen: "Prüfungswissen", werkzeuge: "Werkzeuge", aehnlichkeit: "Ähnlichkeit",
  pythagoras: "Satz des Pythagoras", trigonometrie: "Trigonometrie",
  terme: "Terme & binomische Formeln", quadratisch: "Quadratische Funktionen",
  gleichungen: "Gleichungen lösen", rationale: "Rationale Zahlen", kommutativ: "Kommutativgesetz",
  daten: "Bits, Bytes & Sicherheit", binaer: "Binärcode, Pixel & Speicher",
  ordner: "Ordner und Dateien", medien: "Informationen und Medien", klasse: "Klasse & Lernen",
  studium: "Studium"
};
/* Nur bekannte Bereiche/Themen — keine Speicher-Schlüssel (kf_sync_meta_v1, kf_*, *_meta, …). */
var EXTRA_NAME = { kreis: "Kreise", komm: "Kommutativgesetz", mathe7: "Mathematik 7", inf: "Informatik", qgl: "Quadratische Gleichungen" };
function topicSlug(id) {
  var s = String(id || "").trim();
  var i = s.indexOf("|");
  return i >= 0 ? s.slice(i + 1) : s;
}
function isKnownArea(id, hint) {
  if (areaOf(id, hint)) return true;
  var raw = String(id || "").trim(), slug = topicSlug(raw);
  if (!slug) return false;
  if (areaOf(slug, hint)) return true;
  if (SLUG_NAME[slug] || EXTRA_NAME[slug]) return true;
  for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === slug) return true;
  /* Offizielles Portal-Thema fach|slug mit lesbarem Namen, das noch nicht in der Liste steht. */
  var h = String(hint || "").trim();
  if (h && /\|/.test(raw) && /^[a-z][a-z0-9]+$/i.test(raw.split("|")[0]) && /^[a-z][a-z0-9_-]+$/i.test(slug) && h !== raw && h !== slug) return true;
  return false;
}
function areaIdOf(id, hint) {
  if (!isKnownArea(id, hint)) return "";
  var a = areaOf(id, hint);
  if (a) return a.id;
  var slug = topicSlug(id);
  a = areaOf(slug, hint);
  if (a) return a.id;
  return slug.slice(0, 40);
}
function areaName(id, hint) {
  var canon = areaIdOf(id, hint);
  for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === canon) return AREAS[i].name;
  if (SLUG_NAME[canon]) return SLUG_NAME[canon];
  if (EXTRA_NAME[canon]) return EXTRA_NAME[canon];
  if (hint) return String(hint);
  if (SLUG_NAME[id]) return SLUG_NAME[id];
  return canon || id;
}

/* Aufgabenstände aus bekannten (unveränderten) Schlüsseln sammeln. */
function collect(store) {
  var get, names = [];
  if (!store) {
    get = function (k) { return jget(k); };
    if (root.localStorage) try { for (var i = 0; i < localStorage.length; i++) names.push(localStorage.key(i)); } catch (e) {}
    /* Lehrer-Vorschau (vorschau.js): Speicher liegt unter vs~…, key() ist nicht umgeleitet → nur Vorschau-Schlüssel, ohne Präfix */
    if (root.TFGS_VORSCHAU && root.TFGS_VORSCHAU.an) names = names.filter(function (k) { return k && k.indexOf("vs~") === 0; }).map(function (k) { return k.slice(3); });
  } else if (typeof store === "function") {
    get = store;
  } else {
    get = function (k) { return store.get ? store.get(k) : store[k]; };
    names = store.keys ? store.keys() : Object.keys(store);
  }
  var by = {}, out = [];
  function add(area, rec, meta) {
    area = isKnownArea(area) ? (areaIdOf(area) || area) : "";
    if (!area) return;
    rec = rec || {};
    var ts = 0, cands = [rec.z, rec.t, rec.s, rec.ok, rec.rk];
    cands.forEach(function (x) { if (!ts && typeof x === "number" && x > 1e11) ts = x; });
    var a = { ok: !!(rec.ok || rec.c), n: rec.n, h: rec.h, l: rec.l, f1: rec.f1, ok1: rec.ok1, w: rec.w, c: rec.c, z: ts, kern: !!(meta && meta.kern), id: meta && meta.id };
    (by[area] = by[area] || []).push(a);
    out.push(a);
  }
  function walkSl(obj, areaHint) {
    if (!obj || typeof obj !== "object") return;
    var t = obj.t;
    if (t && typeof t === "object") {
      Object.keys(t).forEach(function (id) {
        var rec = t[id], ar = areaHint || (areaOf(id) || {}).id;
        if (/^st:/.test(id)) { var m = /^st:([^:]+):/.exec(id); ar = (areaOf(m && m[1], id) || {}).id || ar; }
        add(ar, rec, { id: id });
      });
    }
    if (obj.att && typeof obj.att === "object") {
      Object.keys(obj.att).forEach(function (id) { add((areaOf(id, "aeh") || { id: "aeh" }).id, obj.att[id], { id: id }); });
    }
    ["ev", "log", "out", "e"].forEach(function (k) {
      if (Array.isArray(obj[k])) obj[k].forEach(function (e) { if (e && (e.t || e.c || e.ok)) add((areaOf(e.t) || {}).id || e.t, e, { id: e.a }); });
    });
  }
  /* sl10a-* (Selbstarbeit 10a, PF, Selbstlernen) – Schlüssel unverändert, nur lesen */
  names.forEach(function (k) {
    if (!k || k === KEY) return;
    var val = get(k);
    if (!val || typeof val !== "object") return;
    if (k.indexOf("sl10a-") === 0) {
      var short = k.slice(6);
      var preset = null;
      AREAS.forEach(function (A) { if (A.sl && A.sl.indexOf(k) >= 0) preset = A.id; });
      if (short === "pf" || short === "v1" || short === "wdh" || short === "merk" || short === "away" || short === "start" || short === "tbk" || short === "test") preset = preset;
      if (short === "pyth") preset = "pyth";
      if (short === "trig") preset = "trig";
      if (short === "aehn" || short === "aeh") preset = "aeh";
      walkSl(val, preset);
    } else if (k.indexOf("lk10a-v1|") === 0 || k.indexOf("lk10a-v1") === 0) {
      walkSl(val);
      if (val.e || val.ev) (val.e || val.ev || []).forEach(function (e) { add(e.t, e, { id: e.a }); });
    } else if (k === "m9g-st" || k === "m9g-st-vorschau") {
      walkSl(val, "qgl");
    } else if (val.t && typeof val.t === "object" && !val.seite) {
      /* app.js-Familien: gl8b-*, kr8-*, kg5-*, sa7-*, bg7-*, gt8-*, Prefix+Benutzer.
         Keine Meta-/Sync-Schlüssel (kf_sync_meta_v1 hat ebenfalls ein Feld t). */
      var looks = false;
      Object.keys(val.t).some(function (id) {
        var sample = val.t[id];
        looks = !!(sample && typeof sample === "object" && (sample.ok || sample.n || sample.h || sample.f1 || sample.ok1 || sample.c));
        return looks;
      });
      /* Selbstarbeit-Seite (kf-stand-seite.js): nur Schlüssel des angemeldeten Benutzers (Prefix+Benutzer), Benutzername nicht als Themen-Hinweis */
      if (looks && userFilter) {
        if (k.length <= userFilter.length || k.slice(-userFilter.length) !== userFilter || !/[-_]$/.test(k.slice(0, -userFilter.length))) looks = false;
      }
      if (looks) {
        var hint = userFilter ? k.slice(0, -userFilter.length) : k;
        Object.keys(val.t).forEach(function (id) {
          var rec = val.t[id];
          var ar = (areaOf(id, hint) || areaOf(hint) || {}).id || guessPageArea(hint) || areaIdOf(id, hint);
          add(ar, rec, { id: id, kern: !!(rec && rec.kern) });
        });
      }
    }
  });
  var areas = {};
  Object.keys(by).forEach(function (id) { areas[id] = Object.assign({ id: id, name: areaName(id) }, starsForArea(by[id]), { tasks: by[id] }); });
  return { by: by, areas: areas, all: out };
}
function guessPageArea(k) {
  k = String(k || "");
  /* Gym 8/9 (GT8-Familie, Schlüssel MT.key + Benutzer) */
  if (/^g8lf-/.test(k)) return "fkt";
  if (/^g8gl-/.test(k)) return "term";
  if (/^g9pl-/.test(k)) return "pot";
  if (/^g9qf-/.test(k)) return "qfk";
  /* Mathe 9 Sekundarschule (14.12.2026, GT8-Familie, Schlüssel MT.key + Benutzer) */
  if (/^k9spot-/.test(k)) return "pot";
  if (/^k9slgs-/.test(k)) return "term";
  if (/^k9swac-/.test(k)) return "fkt";
  if (/^k9skoe-/.test(k)) return "koe";
  if (/^k9sdat-/.test(k)) return "baum";
  /* Gym 9 Trigonometrie/Statistik (14.12.2026) */
  if (/^g9tr-/.test(k)) return "trig";
  if (/^g9st-/.test(k)) return "stat";
  /* Mathe 8 Sekundarschule (14.12.2026, GT8-Familie, Schlüssel MT.key + Benutzer) */
  if (/^k8sfun-/.test(k)) return "fkt";
  if (/^k8skoe-/.test(k)) return "koe";
  if (/^k8szuf-/.test(k)) return "baum";
  if (/^k8spyt-/.test(k)) return "pyth";
  if (/^k8sfor-/.test(k)) return "term";
  /* P9 Gym 10 */
  if (/^g10fun-/.test(k)) return "fkp";
  if (/^g10exp-/.test(k)) return "exs";
  if (/^g10vek-/.test(k)) return "vek";
  if (/^g10ska-/.test(k)) return "skp";
  if (/^g10zuf-/.test(k)) return "zgr";
  if (/^g10erw-/.test(k)) return "erw";
  /* KlasseFit 5–10 */
  if (/^k6bru-/.test(k)) return "bru";
  if (/^k6rec-/.test(k)) return "gbr";
  if (/^k6dre-/.test(k)) return "pro";
  if (/^k6mit-/.test(k)) return "mit";
  if (/^k6win-/.test(k)) return "win";
  if (/^k6dri-/.test(k)) return "dri";
  if (/^k6kon-/.test(k)) return "kon";
  if (/^k6vie-/.test(k)) return "vie";
  /* Mathe 5 Teil B (P2, 15.12.2026) */
  if (/^k5geo-/.test(k)) return "geo";
  if (/^k5fla-/.test(k)) return "fla";
  if (/^k5glg-/.test(k)) return "term";
  if (/^k5dat-/.test(k)) return "stat";
  /* Mathe 5 Teil A (P1, 15.12.2026) */
  if (/^k5zah-/.test(k)) return "nat";
  if (/^k5rec-/.test(k)) return "nat";
  if (/^k5tei-/.test(k)) return "teil";
  if (/^k5gro-/.test(k)) return "groe";
  /* KlasseFit 5–10 */
  if (/^k7dat-/.test(k)) return "stat";
  if (/^k7term-/.test(k)) return "term";
  /* Mathe 7 Prozent/Zinsen (P1*, 15.12.2026) */
  if (/^k7proz-/.test(k)) return "proz";
  if (/^k7zins-/.test(k)) return "proz";
  /* 8b-Vorlauf 16.12.2026 */
  if (/^k8sgra-/.test(k)) return "fkt";
  if (/^k8sger-/.test(k)) return "fkt";
  if (/^k8spfk-/.test(k)) return "fkt";   /* 8b-Vorlauf: Probe-KA Lineare Funktionen */
  if (/gl8|gleich/.test(k)) return "term";
  if (/kr8|kreis/.test(k)) return "kreis";
  if (/kg5|komm/.test(k)) return "komm";
  if (/sa7|bg7/.test(k)) return "mathe7";
  if (/gt8|terme/.test(k)) return "term";
  if (/potenz/.test(k)) return "pot";
  if (/qfunk/.test(k)) return "qfk";
  if (/inf|daten|binaer/.test(k)) return "inf";
  return null;
}

function overall(col, themenPct) {
  if (themenPct != null && isFinite(themenPct)) return { pct: Math.round(themenPct), quelle: "ring" };
  var ids = Object.keys(col.areas || {}), sum = 0, n = 0, st = 0, stn = 0;
  ids.forEach(function (id) {
    var a = col.areas[id];
    if (a.n) { sum += a.avg * 20; n++; st += a.s; stn++; }
  });
  return { pct: n ? Math.round(sum / n) : 0, sterne: stn ? Math.round(st / stn) : 0, n: n, quelle: "sterne" };
}

function defaultGoals(col, opts) {
  opts = opts || {};
  var list = [
    { typ: "sauber", n: 5, label: "5 Aufgaben sauber lösen (ohne Hilfe, 1. Versuch)" },
    { typ: "sauber", n: 10, label: "10 Aufgaben sauber lösen" }
  ];
  Object.keys(col.areas || {}).sort().forEach(function (id) {
    if (!isKnownArea(id)) return;
    var a = col.areas[id];
    list.push({ typ: "thema", thema: id, n: 4, label: (a.name || areaName(id)) + " sicher machen (mindestens 4 von 5 Sternen)" });
  });
  if ((opts.klasse || "").toLowerCase() === "10a" || opts.luecken) {
    list.push({ typ: "luecken", n: 1, label: "1 offene Lücke schließen" });
    list.push({ typ: "luecken", n: 3, label: "3 offene Lücken schließen" });
  }
  var kern = (col.all || []).filter(function (t) { return t.kern; }).length;
  if (kern) list.push({ typ: "kern", n: 5, label: "5 Kernaufgaben lösen" });
  return list;
}
function closedLuecken(col, kw) {
  /* Events mit c und Statuswechsel können wir lokal nur grob zählen: saubere Serien je Thema diese Woche. */
  var byT = {}, n = 0;
  (col.all || []).forEach(function (a) {
    if (!a.c || !inWeek(a.z, kw)) return;
    byT[a.id || "x"] = (byT[a.id || "x"] || 0) + 1;
  });
  /* Fallback: Anzahl sauberer Aufgaben / 5, nach unten gerundet, max. Themen */
  var sauber = (col.all || []).filter(function (a) { return starsOf(a) === 5 && inWeek(a.z, kw); }).length;
  n = Math.floor(sauber / 5);
  return n;
}
function goalProgress(ziel, col, opts) {
  opts = opts || {};
  var kw = (ziel && ziel.kw) || weekKey();
  if (!ziel || !ziel.typ) return { ist: 0, soll: 1, pct: 0, done: false, text: "Noch kein Wochenziel gewählt." };
  var ist = 0, soll = +ziel.n || 1, text;
  if (ziel.typ === "sauber") {
    ist = (col.all || []).filter(function (a) { return starsOf(a) === 5 && inWeek(a.z, kw); }).length;
    text = ist + " von " + soll + " Aufgaben sauber gelöst";
  } else if (ziel.typ === "thema") {
    var a = (col.areas || {})[ziel.thema] || { s: 0, n: 0 };
    soll = 1;
    ist = (a.s >= 4 && a.n >= 5) ? 1 : 0;
    var teil = Math.min(1, (a.n / 5) * (a.s / 4) || 0);
    return { ist: ist, soll: 1, pct: Math.round(100 * (ist ? 1 : teil)), done: !!ist, text: (a.n ? a.s + " von 5 Sternen · " + a.n + " Aufgabe" + (a.n === 1 ? "" : "n") : "noch keine Aufgaben") + (ist ? " – sicher!" : "") };
  } else if (ziel.typ === "luecken") {
    ist = Math.min(soll, (opts.lueckenClosed != null ? opts.lueckenClosed : closedLuecken(col, kw)));
    text = ist + " von " + soll + " Lücke" + (soll === 1 ? "" : "n") + " geschlossen";
  } else if (ziel.typ === "kern") {
    ist = (col.all || []).filter(function (a) { return a.kern && a.ok && inWeek(a.z, kw); }).length;
    text = ist + " von " + soll + " Kernaufgaben";
  } else {
    text = ziel.label || "Wochenziel";
  }
  var pct = soll ? Math.min(100, Math.round(100 * ist / soll)) : 0;
  return { ist: ist, soll: soll, pct: pct, done: ist >= soll, text: text };
}

function blank() { return { v: 1, ziel: null, ampel: {}, sterne: {}, gesamt: null, z: 0 }; }
function cleanState(s) {
  s = s || {};
  var o = { v: 1, z: +s.z || Date.now(), ampel: {}, sterne: {} };
  if (s.ziel && typeof s.ziel === "object") {
    var thema = areaIdOf(s.ziel.thema || "", s.ziel.label);
    o.ziel = { kw: String(s.ziel.kw || "").slice(0, 16), typ: String(s.ziel.typ || "").slice(0, 20), n: +s.ziel.n || 0, thema: thema, label: String(s.ziel.label || "").slice(0, 160), z: +s.ziel.z || 0 };
    if (o.ziel.typ === "thema" && !thema) o.ziel = null;
  } else o.ziel = null;
  if (s.ampel && typeof s.ampel === "object") {
    Object.keys(s.ampel).slice(0, 80).forEach(function (k) {
      var a = s.ampel[k]; if (!a || typeof a !== "object") return;
      var w = String(a.w || ""); if (w !== "kann" && w !== "unsicher" && w !== "nicht") return;
      var id = areaIdOf(k);
      if (!id) return;
      var rec = { w: w, z: +a.z || 0 };
      if (!o.ampel[id] || rec.z >= (+o.ampel[id].z || 0)) o.ampel[id] = rec;
    });
  }
  if (s.sterne && typeof s.sterne === "object") {
    Object.keys(s.sterne).slice(0, 80).forEach(function (k) {
      var a = s.sterne[k]; if (!a || typeof a !== "object") return;
      var id = areaIdOf(k);
      if (!id) return;
      var rec = { s: Math.max(0, Math.min(5, +a.s || 0)), n: +a.n || 0, sauber: +a.sauber || 0, z: +a.z || 0 };
      if (!o.sterne[id] || rec.z >= (+o.sterne[id].z || 0)) o.sterne[id] = rec;
    });
  }
  if (s.gesamt && typeof s.gesamt === "object") o.gesamt = { pct: s.gesamt.pct == null ? null : +s.gesamt.pct, sterne: +s.gesamt.sterne || 0, n: +s.gesamt.n || 0 };
  return o;
}
function loadLocal(user) {
  var raw = jget(KEY);
  if (!raw || typeof raw !== "object") return blank();
  if (raw.u && user && String(raw.u) !== String(user)) return blank();
  return cleanState(raw.s || raw.state || raw);
}
function saveLocal(user, state) { jset(KEY, { u: user || "", s: cleanState(state), z: Date.now() }); }

function mergeState(local, remote, remoteZ) {
  local = cleanState(local); remote = remote ? cleanState(remote) : null;
  if (!remote) return local;
  var lz = +local.z || 0, rz = +remoteZ || +remote.z || 0;
  var out = lz >= rz ? local : remote;
  /* Ampel je Thema: neuerer Zeitstempel gewinnt */
  var ampel = {};
  function take(src) {
    Object.keys(src.ampel || {}).forEach(function (k) {
      var a = src.ampel[k]; if (!ampel[k] || (+a.z || 0) >= (+ampel[k].z || 0)) ampel[k] = a;
    });
  }
  take(remote); take(local);
  out.ampel = ampel;
  if (local.ziel && remote.ziel && local.ziel.kw === remote.ziel.kw) {
    out.ziel = (lz >= rz ? local.ziel : remote.ziel);
  } else if (local.ziel && local.ziel.kw === weekKey()) out.ziel = local.ziel;
  else if (remote.ziel && remote.ziel.kw === weekKey()) out.ziel = remote.ziel;
  else out.ziel = lz >= rz ? local.ziel : remote.ziel;
  return cleanState(out);
}

function deviation(ampelW, stars, pct) {
  var p = pct != null ? pct : (stars ? stars * 20 : null);
  if (!ampelW || p == null) return null;
  if (ampelW === "kann" && p < 40) return "sicherer";
  if (ampelW === "nicht" && p >= 70) return "bescheiden";
  if (ampelW === "unsicher" && p >= 85) return "bescheiden";
  if (ampelW === "unsicher" && p < 25) return "sicherer";
  return null;
}

/* ---------- Darstellung ---------- */
function starsHtml(n, opts) {
  opts = opts || {};
  n = +n || 0;
  var h = "";
  for (var i = 1; i <= 5; i++) h += '<span class="' + (i <= n ? "on" : "off") + '">★</span>';
  return '<span class="kf-st-stars" title="' + (opts.title || (n ? n + " von 5 Sternen" : "noch keine Daten")) + '" aria-label="' + (n ? n + " von 5 Sternen" : "keine Sterne") + '">' + h + "</span>";
}
function gaugeSvg(pct, size) {
  pct = Math.max(0, Math.min(100, +pct || 0));
  size = size || 140;
  var col = pct >= 70 ? "#2f9e44" : pct >= 40 ? "#c99200" : "#e03131";
  var r = 48, c = Math.PI * r, d = c * pct / 100;
  return '<svg class="kf-st-gauge" width="' + size + '" height="' + Math.round(size * 0.72) + '" viewBox="0 0 120 88" role="img" aria-label="Stand ' + pct + ' Prozent">'
    + '<path d="M12 70 A 48 48 0 0 1 108 70" fill="none" stroke="#e9ecef" stroke-width="10" stroke-linecap="round"/>'
    + (pct > 0 ? '<path d="M12 70 A 48 48 0 0 1 108 70" fill="none" stroke="' + col + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + d.toFixed(1) + ' ' + (c + 2).toFixed(1) + '"/>' : "")   /* 29.11.2026 (KI-Review): bei 0 % kein roter Punkt */
    + '<text x="60" y="62" text-anchor="middle" font-size="22" font-weight="800" fill="#212529">' + pct + '%</text>'
    + '<text x="60" y="78" text-anchor="middle" font-size="8" fill="#6c757d">Mein Stand</text></svg>';
}
function bar(pct) {
  pct = Math.max(0, Math.min(100, +pct || 0));
  return '<div class="kf-st-bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div>';
}
function ampelBtns(cur, areaId) {
  return '<div class="kf-st-ampel" data-area="' + esc(areaId) + '" role="group" aria-label="Selbsteinschätzung">'
    + [["kann", "kann ich"], ["unsicher", "unsicher"], ["nicht", "kann ich nicht"]].map(function (x) {
      return '<button type="button" class="kf-st-am ' + x[0] + (cur === x[0] ? " on" : "") + '" data-w="' + x[0] + '">' + x[1] + "</button>";
    }).join("") + "</div>";
}

function ensureCss() {
  if (document.getElementById("kfStandCss")) return;
  var href = "kf-stand.css";
  var cur = document.currentScript || document.querySelector("script[src*='kf-stand.js']");
  if (cur && cur.src) href = cur.src.replace(/kf-stand\.js.*$/, "kf-stand.css");
  else if (document.documentElement.getAttribute("data-kf") === "portal" || /\/portal(\/|$)/.test(location.pathname)) href = /\/portal(\/|$)/.test(location.pathname) ? "kf-stand.css" : "portal/kf-stand.css";
  var l = document.createElement("link"); l.id = "kfStandCss"; l.rel = "stylesheet"; l.href = href;
  document.head.appendChild(l);
}

var apiFn = null, tokenFn = null, userFn = null, onChange = null, lastCol = null, lastState = null, userFilter = "";

function ctxUser() { try { return userFn && userFn(); } catch (e) { return ""; } }
function refreshCol() {
  lastCol = collect();
  var thPct = null;
  try { if (root.THEMEN && THEMEN.fromStorage) { var r = THEMEN.fromStorage(); if (r && r.gesamt && r.gesamt.p != null) thPct = r.gesamt.p; } } catch (e) {}
  lastCol.gesamt = overall(lastCol, thPct);
  return lastCol;
}
function stampSterne(state, col) {
  state = cleanState(state);
  state.sterne = {};
  Object.keys(col.areas).forEach(function (id) {
    if (!isKnownArea(id)) return;
    var a = col.areas[id];
    state.sterne[id] = { s: a.s, n: a.n, sauber: a.sauber, z: Date.now() };
  });
  state.gesamt = { pct: col.gesamt.pct, sterne: col.gesamt.sterne || 0, n: col.gesamt.n || 0 };
  state.z = Date.now();
  return state;
}
var loadState = "idle"; /* idle | loading | ready */
var queuedSave = false;

function configure(opts) {
  opts = opts || {};
  if (opts.api) apiFn = opts.api;
  if (opts.token) tokenFn = opts.token;
  if (opts.user) userFn = opts.user;
  if (opts.nurBenutzer != null) userFilter = String(opts.nurBenutzer || "");
}
function resetSync() {
  loadState = "idle";
  queuedSave = false;
  lastState = null;
  lastCol = null;
  apiFn = tokenFn = userFn = null;
  userFilter = "";
}
function beginStandLoad() { loadState = "loading"; queuedSave = false; }
function localIsNewer(local, remote, remoteZ) {
  local = cleanState(local || blank());
  var has = !!(local.ziel || Object.keys(local.ampel || {}).length);
  if (!remote) return has;
  remote = cleanState(remote);
  if (local.ziel && (!remote.ziel || (+local.ziel.z || 0) > (+remote.ziel.z || 0))) return true;
  var keys = Object.keys(local.ampel || {}), i, k;
  for (i = 0; i < keys.length; i++) {
    k = keys[i];
    if (!remote.ampel[k] || (+local.ampel[k].z || 0) > (+remote.ampel[k].z || 0)) return true;
  }
  return false;
}
function pushStand(state) {
  if (!apiFn || !tokenFn) return;
  var tok = tokenFn(); if (!tok) return;
  apiFn({ action: "stand_save", token: tok, state: cleanState(state) }).then(function () {}, function () {});
}
function standLoadFinished(remote, updated) {
  var local = lastState || loadLocal(ctxUser());
  var merged = mergeState(local, remote, updated);
  lastState = merged;
  saveLocal(ctxUser(), merged);
  var shouldPush = queuedSave || localIsNewer(local, remote, updated);
  queuedSave = false;
  loadState = "ready";
  if (shouldPush) pushStand(merged);
  return merged;
}
function persist(state, push) {
  lastState = cleanState(state);
  saveLocal(ctxUser(), lastState);
  if (push === false) return;
  if (loadState === "loading") { queuedSave = true; return; }
  pushStand(lastState);
}

function sheetHtml(state, col, opts) {
  opts = opts || {};
  var kw = weekKey();
  var ziel = state.ziel && state.ziel.kw === kw ? state.ziel : null;
  var gp = goalProgress(ziel, col, opts);
  var ov = col.gesamt || { pct: 0 };
  var h = '<div class="kf-st-sheet" role="dialog" aria-label="Mein Stand">';
  h += '<div class="kf-st-head"><h2>Mein Stand</h2><button type="button" class="kf-st-x" aria-label="schließen">✕</button></div>';
  h += '<div class="kf-st-hero">' + gaugeSvg(ov.pct, 180) + '<div><p class="kf-st-lead">Das Barometer zeigt deinen Stand über die Themen, an denen du schon gearbeitet hast. Die Sterne sagen, wie selbstständig du die Aufgaben gelöst hast (weniger Hilfe = mehr Sterne). Das ist eine Orientierung, keine Note.</p>';
  h += '<p class="kf-st-meta">' + (ov.n ? ov.n + " Bereich" + (ov.n === 1 ? "" : "e") + " mit Aufgaben" : "Noch keine gelösten Aufgaben auf diesem Gerät.") + '</p></div></div>';
  h += '<section class="kf-st-block"><h3>Wochenziel <span class="kf-st-kw">KW ' + kw.slice(6) + "</span></h3>";
  if (ziel) {
    h += '<p>' + esc(ziel.label || "Wochenziel") + "</p>" + bar(gp.pct) + '<p class="kf-st-meta">' + esc(gp.text) + (gp.done ? " ✔" : "") + '</p><p><button type="button" class="kf-st-chg" data-act="ziel-aendern">Anderes Ziel wählen</button></p>';
  } else {
    h += '<p>Wähle ein Ziel für diese Woche – du siehst am Balken, wie weit du bist.</p><div class="kf-st-goals">';
    defaultGoals(col, opts).forEach(function (g, i) {
      h += '<button type="button" class="kf-st-goal" data-act="ziel" data-i="' + i + '">' + esc(g.label) + "</button>";
    });
    h += "</div>";
  }
  h += "</section>";
  h += '<section class="kf-st-block"><h3>Bereiche</h3><p class="kf-st-meta">Sterne: wie viel Hilfe du gebraucht hast. Ampel: wie sicher du dich fühlst. Wenn beides nicht zusammenpasst, lohnt sich ein Blick in die Aufgaben.</p>';
  var ids = Object.keys(col.areas).filter(isKnownArea).sort(function (a, b) { return (col.areas[b].n || 0) - (col.areas[a].n || 0); });
  if (!ids.length) {
    /* Ampel trotzdem anbieten, falls Themenliste bekannt */
    var extra = (opts.themen || []).map(function (t) { return areaIdOf(t.id, t.name || t.titel); }).filter(Boolean);
    ids = extra.length ? extra : [];
  }
  /* Union: areas with data + ampel + themen opts */
  var seen = {};
  function row(id, a) {
    id = areaIdOf(id, a && a.name);
    if (!id || seen[id]) return "";
    seen[id] = 1;
    a = a || { s: 0, n: 0, sauber: 0, name: areaName(id) };
    var w = (state.ampel[id] || {}).w || "";
    var dev = deviation(w, a.s, a.n ? a.s * 20 : null);
    return '<div class="kf-st-row" data-area="' + esc(id) + '"><div class="kf-st-rn"><b>' + esc(a.name || areaName(id)) + "</b>"
      + starsHtml(a.s, { title: a.n ? a.s + " von 5 · " + a.n + " gelöst" + (a.n < 3 ? " (noch wenig Daten)" : "") + " · " + a.sauber + " sauber" : "noch keine Daten" })
      + (a.n && a.n < 3 ? '<small class="kf-st-wenig">noch wenig Daten</small>' : (a.n ? '<small>' + a.n + " gelöst</small>" : '<small>noch keine Aufgaben</small>'))
      + (dev ? '<small class="kf-st-dev">' + (dev === "sicherer" ? "Dein Gefühl ist sicherer als die Ergebnisse." : "Die Ergebnisse sind stärker als dein Gefühl.") + "</small>" : "")
      + "</div>" + ampelBtns(w, id) + "</div>";
  }
  var rows = "";
  ids.forEach(function (id) { rows += row(id, col.areas[id]); });
  Object.keys(state.ampel || {}).forEach(function (id) { rows += row(id, col.areas[id]); });
  (opts.themen || []).forEach(function (t) {
    var id = areaIdOf(t.id, t.name || t.titel);
    rows += row(id, col.areas[id] || { s: 0, n: 0, name: areaName(id, t.name || t.titel) });
  });
  h += (rows || '<p class="kf-st-meta">Sobald du Aufgaben löst, erscheinen hier Sterne je Thema.</p>') + "</section>";
  h += '<p class="kf-st-zeit">KlasseFit merkt sich, wie lange du an einer Seite arbeitest. So sieht dein Lehrer, wo er dir helfen kann.</p>';
  h += "</div>";
  return h;
}
/* KM-66 (Paulius 01.12.2026): KF-Bot-Balken im Portal – „Mein Stand“ gesamt auf der Startseite, je Fach im geöffneten Thema.
   Wiederverwendet THEMEN.wayBar (KM-55) und dieselbe Zahl wie bisher das Barometer (Ø Sterne × 20 der Bereiche mit gelösten Aufgaben);
   je Fach nur die Bereiche dieses Fachs (Fach aus den Portal-Themen „fach|slug“, sonst inf → Informatik, Rest Mathematik).
   Nur lesen: keine neuen Schlüssel, keine Daten geändert. */
var OHNE_WEG = { werkzeuge: 1, pruefungswissen: 1, klasse: 1, studium: 1 };
var FACH_NAME = { mathe: "Mathematik", informatik: "Informatik" };
function fachMap(themen) {
  var m = {};
  (themen || []).forEach(function (t) {
    var raw = String((t && t.id) || ""), i = raw.indexOf("|"), f = i > 0 ? raw.slice(0, i) : String((t && t.fach) || "");
    if (!FACH_NAME[f]) return;
    var nm = t.name || t.titel, slug = topicSlug(raw);
    if (OHNE_WEG[slug]) return;
    /* gleiche Bereichs-ID wie die gesammelten Aufgaben (z. B. „Kreise“ → kreis, „Bits, Bytes“ → inf), sonst Portal-Slug */
    var id = (areaOf(raw, nm) || {}).id || guessPageArea(slug) || areaIdOf(raw, nm);
    if (!id || OHNE_WEG[id] || m[id]) return;
    m[id] = f;
  });
  return m;
}
function fachOfArea(id, map) { return (map && map[id]) || (id === "inf" ? "informatik" : "mathe"); }
function wegIds(col, map) {
  var ids = {};
  Object.keys(map).forEach(function (id) { ids[id] = 1; });
  Object.keys((col && col.areas) || {}).forEach(function (id) { if (col.areas[id].n) ids[id] = 1; });
  return Object.keys(ids);
}
function wegFaecher(col, themen) {
  /* Fächer des Kontos = Fächer seiner Portal-Themen; nur ohne Themenliste aus den gespeicherten Aufgaben geraten. */
  var map = fachMap(themen), f = {}, ids = Object.keys(map);
  if (ids.length) ids.forEach(function (id) { f[map[id]] = 1; });
  else wegIds(col, map).forEach(function (id) { f[fachOfArea(id, map)] = 1; });
  return ["mathe", "informatik"].filter(function (k) { return f[k]; });
}
function wegStand(col, themen, fach) {
  col = col || { areas: {} };
  var map = fachMap(themen), sum = 0, n = 0, of = 0;
  wegIds(col, map).forEach(function (id) {
    if (fach && fachOfArea(id, map) !== fach) return;
    of++;
    var a = col.areas[id];
    if (a && a.n) { sum += a.avg * 20; n++; }
  });
  var p = n ? Math.round(sum / n) : null;
  if (!fach && col.gesamt && col.gesamt.quelle === "ring" && col.gesamt.pct != null) p = col.gesamt.pct;   /* gleiche Zahl wie das Barometer */
  return { p: p, n: n, of: of, c: p == null || !n ? "n" : p < 40 ? "r" : p < 70 ? "y" : "g" };
}
function wegTitel(col, opts) {
  opts = opts || {};
  if (opts.fach) return "Mein Stand · " + (FACH_NAME[opts.fach] || opts.fach);
  var f = wegFaecher(col, opts.themen);
  return "Mein Stand" + (f.length > 1 ? " · alle Fächer" : f.length ? " · " + FACH_NAME[f[0]] : "");
}
function wegHtml(col, opts) {
  opts = opts || {};
  var g = wegStand(col, opts.themen, opts.fach), titel = wegTitel(col, opts), T = root.THEMEN;
  var inner = T && T.wayBar ? T.wayBar(g, { aria: titel, marks: [50], unit: g.of === 1 ? "Thema" : "Themen" }) : bar(g.p || 0);
  return '<div class="kf-st-weg" data-fach="' + esc(opts.fach || "alle") + '">' + inner + "</div>";
}
/* Fach-Balken im geöffneten Thema (nur Schüler; Lehrer-Vorschau ruft das nicht auf). */
function fachHtml(col, opts) {
  opts = opts || {};
  var titel = wegTitel(col, opts);
  return '<section class="kf-st-card kf-st-fachcard" aria-label="' + esc(titel) + '"><h2 class="kf-st-wegh">' + esc(titel) + "</h2>" + wegHtml(col, opts)
    + '<p class="kf-st-meta">Gesamtstand aller Themen aus ' + esc(FACH_NAME[opts.fach] || opts.fach || "diesem Fach") + " (nicht nur dieses Thema). Die Zahl zeigt, wie selbstständig du gelöst hast – eine Orientierung, keine Note.</p></section>";
}
function mountFach(el, opts) {
  opts = opts || {};
  if (!el || !FACH_NAME[opts.fach]) return null;
  ensureCss();
  function paint() { refreshCol(); el.innerHTML = fachHtml(lastCol, opts); }
  paint();
  return { refresh: paint };
}
/* KM-66b (Paulius 01.12.2026): Schalter Alle / Mathe / Informatik auf der Portal-Karte – nur Fächer, die das Konto hat, Standard „Alle“.
   Wahl nur im Speicher (kein localStorage-Schlüssel): neu laden = wieder „Alle“; anderer Benutzer = „Alle“. */
var WEG_WAHL = { u: "", f: "" };
function wegWahlGet(user) { return WEG_WAHL.u === String(user || "") ? WEG_WAHL.f : ""; }
function wegWahlSet(user, f) { WEG_WAHL = { u: String(user || ""), f: FACH_NAME[f] ? f : "" }; }
function wegSchalterHtml(col, opts) {
  var f = wegFaecher(col, opts.themen);
  if (f.length < 2) return "";
  var cur = FACH_NAME[opts.fach] && f.indexOf(opts.fach) >= 0 ? opts.fach : "";
  return '<div class="kf-st-wegwahl" role="group" aria-label="Fach für den Balken">' + [["", "Alle"]].concat(f.map(function (k) { return [k, k === "mathe" ? "Mathe" : FACH_NAME[k]]; })).map(function (x) {
    return '<button type="button" class="kf-st-wegf' + (x[0] === cur ? " on" : "") + '" data-weg-fach="' + (x[0] || "alle") + '" aria-pressed="' + (x[0] === cur) + '">' + esc(x[1]) + "</button>";
  }).join("") + "</div>";
}
function cardHtml(state, col, opts) {
  var kw = weekKey();
  var ziel = state.ziel && state.ziel.kw === kw ? state.ziel : null;
  var gp = goalProgress(ziel, col, opts);
  var ov = col.gesamt || { pct: 0 };
  var mean = 0, nst = 0;
  Object.keys(col.areas).forEach(function (id) { if (col.areas[id].n) { mean += col.areas[id].s; nst++; } });
  mean = nst ? Math.round(mean / nst) : 0;
  var weg = !!(opts && opts.weg), leer = !ov.pct && !nst;
  return '<section class="kf-st-card' + (weg ? " kf-st-card-weg" : "") + '" aria-label="Mein Stand">'
    + '<div class="kf-st-cardin">' + (weg ? "" : gaugeSvg(ov.pct, 120))
    + '<div class="kf-st-cardtxt"><h2' + (weg ? ' class="kf-st-wegh"' : "") + ">" + (weg ? esc(wegTitel(col, opts)) : "Mein Stand") + "</h2>"
    + (weg ? (opts.schalter ? wegSchalterHtml(col, opts) : "") + wegHtml(col, opts) + "<p>" + (leer ? "Noch nicht gestartet – nach deiner ersten Aufgabe läuft KF-Bot los." : (nst ? "Sterne im Schnitt: " + starsHtml(mean) : "noch keine Sterne")) + "</p>"
      : "<p>" + (leer ? "Noch nicht gestartet – nach deiner ersten Aufgabe siehst du hier deinen Stand." : ov.pct + " % · " + (nst ? starsHtml(mean) : "noch keine Sterne")) + "</p>")
    + (ziel ? '<p class="kf-st-zline">Diese Woche: ' + esc(ziel.label) + "</p>" + bar(gp.pct) + '<p class="kf-st-meta">' + esc(gp.text) + (gp.done ? " ✔" : "") + "</p>"
      : '<p class="kf-st-zline">Wochenziel festlegen – damit du siehst, woran du diese Woche arbeitest.</p>')
    + '<p><button type="button" class="kf-st-open">' + (ziel ? "Mein Stand öffnen" : "Wochenziel festlegen") + '</button></p>'
    + '<p class="kf-st-zeit">KlasseFit merkt sich, wie lange du an einer Seite arbeitest. So sieht dein Lehrer, wo er dir helfen kann.</p>' + '</div></div></section>';
}

function bindSheet(box, opts) {
  box.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-act], .kf-st-x, .kf-st-am, .kf-st-open");
    if (!t || !box.contains(t)) return;
    if (t.classList.contains("kf-st-x") || ev.target === box) { box.classList.remove("on"); box.innerHTML = ""; return; }
    if (t.classList.contains("kf-st-am")) {
      var id = t.parentNode.getAttribute("data-area"), w = t.getAttribute("data-w");
      lastState = lastState || blank();
      lastState.ampel[id] = { w: w, z: Date.now() };
      lastState.z = Date.now();
      persist(lastState);
      openSheet(opts);
      return;
    }
    var act = t.getAttribute("data-act");
    if (act === "ziel-aendern") {
      lastState.ziel = null; lastState.z = Date.now(); persist(lastState); openSheet(opts); return;
    }
    if (act === "ziel") {
      var list = defaultGoals(lastCol, opts), g = list[+t.getAttribute("data-i")];
      if (!g) return;
      lastState.ziel = { kw: weekKey(), typ: g.typ, n: g.n, thema: g.thema || "", label: g.label, z: Date.now() };
      lastState.z = Date.now();
      persist(lastState);
      openSheet(opts);
    }
  });
}

var sheetEl = null;
function openSheet(opts) {
  opts = opts || {};
  ensureCss();
  refreshCol();
  lastState = stampSterne(lastState || loadLocal(ctxUser()), lastCol);
  if (!sheetEl) {
    sheetEl = document.createElement("div");
    sheetEl.id = "kfStandOverlay";
    sheetEl.className = "kf-st-ov";
    document.body.appendChild(sheetEl);
    sheetEl.addEventListener("click", function (ev) { if (ev.target === sheetEl) { sheetEl.classList.remove("on"); sheetEl.innerHTML = ""; } });
    bindSheet(sheetEl, opts);
  }
  sheetEl.innerHTML = sheetHtml(lastState, lastCol, opts);
  sheetEl.classList.add("on");
  var x = sheetEl.querySelector(".kf-st-x"); if (x) x.focus();
}

function mountPortal(el, opts) {
  opts = opts || {};
  ensureCss();
  apiFn = opts.api || apiFn;
  tokenFn = opts.token || tokenFn;
  userFn = opts.user || function () { return opts.sess && opts.sess.benutzer; };
  var klasse = opts.sess && opts.sess.klasse;
  function paint() {
    refreshCol();
    lastState = stampSterne(mergeState(loadLocal(ctxUser()), lastState, lastState && lastState.z), lastCol);
    if (lastState.ziel && lastState.ziel.kw !== weekKey()) lastState.ziel = null;
    var wf = wegWahlGet(ctxUser());
    if (wf && wegFaecher(lastCol, opts.themen).indexOf(wf) < 0) wf = "";
    el.innerHTML = cardHtml(lastState, lastCol, { klasse: klasse, weg: opts.weg !== false, themen: opts.themen, schalter: opts.weg !== false, fach: wf });
    Array.prototype.forEach.call(el.querySelectorAll(".kf-st-wegf"), function (x) {
      x.onclick = function () { var f = x.getAttribute("data-weg-fach"); wegWahlSet(ctxUser(), f === "alle" ? "" : f); paint();
        var n = el.querySelector('.kf-st-wegf[data-weg-fach="' + f + '"]'); if (n) try { n.focus(); } catch (e) {} };
    });
    var b = el.querySelector(".kf-st-open");
    if (b) b.onclick = function () { openSheet({ klasse: klasse, themen: opts.themen }); };
  }
  var tok = tokenFn && tokenFn();
  if (apiFn && tok) beginStandLoad();
  paint();
  if (apiFn && tok) {
    apiFn({ action: "stand_load", token: tok }).then(function (r) {
      if (r && r.ok) standLoadFinished(r.state, r.updated);
      else standLoadFinished(null, 0);
      paint();
    }, function () { standLoadFinished(null, 0); paint(); });
  } else loadState = "ready";
  return { refresh: paint, open: function () { openSheet({ klasse: klasse, themen: opts.themen }); } };
}

function teacherHtml(entry, ctx) {
  ctx = ctx || {};
  var st = cleanState((entry && entry.state) || entry || {});
  var sterne = st.sterne || {}, ampel = st.ampel || {};
  var ids = {};
  Object.keys(sterne).forEach(function (k) { var id = areaIdOf(k); if (id) ids[id] = 1; });
  Object.keys(ampel).forEach(function (k) { var id = areaIdOf(k); if (id) ids[id] = 1; });
  var rows = Object.keys(ids).map(function (id) {
    var s = sterne[id] || { s: 0, n: 0 };
    var w = (ampel[id] || {}).w || "";
    var pct = null;
    if (ctx.zellen && ctx.themen) {
      ctx.themen.forEach(function (t) { if (areaIdOf(t.thema, t.label) === id || t.thema === id) {
        var c = ctx.zellen[t.seite + "|" + t.thema]; if (c && c.pct != null) pct = c.pct;
      } });
    }
    var dev = deviation(w, s.s, pct != null ? pct : (s.n ? s.s * 20 : null));
    return '<div class="kf-st-trow' + (dev ? " dev" : "") + '"><b>' + esc(areaName(id)) + "</b> " + starsHtml(s.s)
      + (w ? ' <span class="kf-st-am ' + w + ' on">' + AMP[w] + "</span>" : " <span class=\"kf-st-meta\">keine Ampel</span>")
      + (pct != null ? " · " + Math.round(pct) + " %" : "")
      + (dev ? ' <em class="kf-st-dev">' + (dev === "sicherer" ? "zu sicher (Gefühl stärker als Ergebnis)" : "zu bescheiden (Ergebnis stärker als Gefühl)") + "</em>" : "")
      + "</div>";
  }).join("");
  var ziel = st.ziel && st.ziel.kw === weekKey() ? st.ziel : null;
  var devN = 0;
  Object.keys(ids).forEach(function (id) { if (deviation((ampel[id] || {}).w, (sterne[id] || {}).s, (sterne[id] && sterne[id].n) ? sterne[id].s * 20 : null)) devN++; });
  return '<div class="kf-st-teacher"><div class="dh"><b>Mein Stand</b>'
    + (devN ? ' <span class="tag hot">' + devN + " Abweichung" + (devN === 1 ? "" : "en") + "</span>" : "") + "</div>"
    + (ziel ? "<p>Wochenziel: " + esc(ziel.label) + "</p>" : "<p class=\"muted\">Kein Wochenziel in dieser Woche.</p>")
    + (rows || "<p class=\"muted\">Noch keine Sterne oder Ampel gespeichert.</p>")
    + '<p class="note">Ampel = Selbsteinschätzung. Sterne = Hilfeverbrauch (5 = sauber ohne Tipp/Lösung). Fehler melden zählt nicht.</p></div>';
}
function mountTeacher(el, entry, ctx) {
  ensureCss();
  el.innerHTML = teacherHtml(entry, ctx);
}

/* Vorbereitung (themen.js-Modal) anreichern, ohne die untere Navigation zu ändern */
function enhanceVorbereitung(rootEl) {
  if (!rootEl || rootEl.querySelector(".kf-st-prep")) return;
  ensureCss();
  refreshCol();
  lastState = stampSterne(mergeState(loadLocal(ctxUser()), lastState, lastState && lastState.z), lastCol);
  var kw = weekKey();
  var ziel = lastState.ziel && lastState.ziel.kw === kw ? lastState.ziel : null;
  var gp = goalProgress(ziel, lastCol, {});
  var ov = lastCol.gesamt || { pct: 0 };
  var box = document.createElement("div");
  box.className = "kf-st-prep";
  /* 29.11.2026 (KI-Review 05): im Prüfungs-Fenster nur EINE Prozentzahl (Mein Weg zur Prüfung) – hier nur das Wochenziel, kein zweiter Tacho. */
  box.innerHTML = '<h3>Mein Wochenziel</h3><div class="kf-st-prepgrid kf-st-nogauge">'
    + '<div>' + (ziel ? "<p>" + esc(ziel.label) + "</p>" + bar(gp.pct) + '<p class="kf-st-meta">' + esc(gp.text) + "</p>" : "<p>Lege fest, woran du diese Woche arbeitest.</p>")
    + '<p><button type="button" class="kf-st-open">' + (ziel ? "Mein Stand öffnen" : "Wochenziel festlegen") + '</button></p>'
    + '<p class="kf-st-zeit">KlasseFit merkt sich, wie lange du an einer Seite arbeitest. So sieht dein Lehrer, wo er dir helfen kann.</p>' + '</div></div>';
  var host = rootEl.querySelector(".thbox") || rootEl;
  var h2 = host.querySelector("h2");
  if (h2 && h2.nextSibling) host.insertBefore(box, h2.nextSibling); else host.insertBefore(box, host.firstChild);
  box.querySelector(".kf-st-open").onclick = function () { openSheet({}); };
  /* Sterne + Ampel an vorhandene Themenbalken setzen */
  host.querySelectorAll(".thl > li, li.thitem, .thl li").forEach(function (li) {
    if (li.querySelector(".kf-st-mini")) return;
    var label = (li.textContent || "").slice(0, 80);
    var ar = areaOf(label, label);
    if (!ar) return;
    var a = lastCol.areas[ar.id];
    var w = (lastState.ampel[ar.id] || {}).w || "";
    var mini = document.createElement("div");
    mini.className = "kf-st-mini";
    mini.innerHTML = (a && a.n ? starsHtml(a.s) : "") + (w ? '<span class="kf-st-am ' + w + ' on">' + AMP[w] + "</span>" : "");
    li.appendChild(mini);
  });
}

function boot() {
  ensureCss();
  lastState = loadLocal(ctxUser());
  /* Modal „Meine Vorbereitung“ beobachten */
  var obs = new MutationObserver(function () {
    document.querySelectorAll(".thbox, #thModal, .thway").forEach(function (n) {
      var box = n.classList && n.classList.contains("thbox") ? n.parentNode || n : n.closest && n.closest(".thbox") || n;
      if (box && (box.querySelector("h2") || box.querySelector(".thway")) && !box.querySelector(".kf-st-prep")) enhanceVorbereitung(box);
    });
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });
}

var KFStand = {
  KEY: KEY, weekKey: weekKey, quality: quality, starsOf: starsOf, starsForArea: starsForArea,
  collect: collect, overall: overall, defaultGoals: defaultGoals, goalProgress: goalProgress,
  cleanState: cleanState, mergeState: mergeState, deviation: deviation, loadLocal: loadLocal, saveLocal: saveLocal,
  areaOf: areaOf, areaIdOf: areaIdOf, areaName: areaName, isKnownArea: isKnownArea,
  persist: persist, beginStandLoad: beginStandLoad, standLoadFinished: standLoadFinished,
  localIsNewer: localIsNewer, resetSync: resetSync, configure: configure,
  gaugeSvg: gaugeSvg, starsHtml: starsHtml, cardHtml: cardHtml, sheetHtml: sheetHtml, teacherHtml: teacherHtml,
  mountPortal: mountPortal, mountFach: mountFach, wegSchalterHtml: wegSchalterHtml, wegStand: wegStand, wegHtml: wegHtml, fachHtml: fachHtml, wegFaecher: wegFaecher, mountTeacher: mountTeacher, openSheet: openSheet, enhanceVorbereitung: enhanceVorbereitung,
  boot: boot, AMP: AMP, AREAS: AREAS
};
if (typeof module !== "undefined" && module.exports) module.exports = KFStand;
else {
  root.KFStand = KFStand;
  if (root.document) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
}
})(typeof window !== "undefined" ? window : global);

;
/* === eltern-admin.js === */
/* Portal-Tab „Eltern“ (nur Lehrkraft, 21.11.2026): Eltern-Codes je Kind erzeugen/widerrufen, Verknüpfungen sehen/trennen,
   Testergebnisse je Test+Klasse für Eltern freigeben, Elternansicht als Vorschau öffnen.
   Backend: /api/kf/konto (eltern_admin_*, nur auf klassefit.de/Hetzner). Der Klartext-Code steht nur einmal in der Antwort und
   nur im Browser der Lehrkraft (Anzeige + Elternbrief zum Drucken); er wird nirgends gespeichert. Alle Texte nur als textContent. */
(function () {
  var API = "/api/kf/konto";
  var E = { data: null, err: "", busy: false, klasse: "", neu: null, ctx: null };
  function api(o) {
    return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(o) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: "Keine Verbindung oder Elternbereich hier nicht verfügbar (nur klassefit.de)." }; });
  }
  function dat(ms) { return ms ? new Date(ms).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "–"; }
  function laden(render) {
    var c = E.ctx; if (!c) return; E.busy = true; E.err = "";
    api({ action: "eltern_admin_liste", token: c.token() }).then(function (r) { E.busy = false; if (r && r.ok) E.data = r; else E.err = (r && r.error) || "Fehler"; render(); });
  }
  function brief(neu) {
    var w = window.open("", "_blank"); if (!w) { alert("Bitte Pop-ups für den Elternbrief erlauben."); return; }
    var d = w.document; d.open(); d.write("<!DOCTYPE html><html lang=\"de\"><head><meta charset=\"utf-8\"><title>Elternbrief</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:640px;margin:32px auto;padding:0 20px;color:#111}h1{font-size:20px}.code{font:700 26px/1.2 ui-monospace,monospace;letter-spacing:.08em;border:2px dashed #555;padding:12px 16px;display:inline-block;margin:6px 0 12px}ol li{margin:4px 0}small{color:#555}</style></head><body></body></html>"); d.close();
    var b = d.body, add = function (tag, txt, cls) { var e = d.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; b.appendChild(e); return e; };
    add("h1", "KlasseFit – Zugang zum Elternbereich");
    add("p", "Für: " + neu.kind.name + " (Klasse " + neu.kind.klasse + ")");
    add("p", "Liebe Eltern, im Elternbereich von KlasseFit sehen Sie den Lernfortschritt Ihres Kindes: bearbeitete Themen, Lernzeit und Lerntage. Der Zugang ist freiwillig und nur lesend.");
    add("p", "Ihr persönlicher Eltern-Code (gilt einmal, bis " + dat(neu.gueltig_bis) + "):");
    add("div", neu.code, "code");
    var ol = add("ol"); ["klassefit.de/eltern aufrufen (oder in der KlasseFit-App bei der Anmeldung Ihre E-Mail-Adresse eingeben).", "„Eltern-Code einlösen“ wählen, den Code eingeben.", "E-Mail-Adresse als Anmeldenamen und ein eigenes Passwort festlegen.", "Für ein Geschwisterkind: mit dem weiteren Code „Weiteres Kind verknüpfen“."].forEach(function (t) { var li = d.createElement("li"); li.textContent = t; ol.appendChild(li); });
    add("p", "Bitte bewahren Sie den Code sicher auf und geben Sie ihn nicht weiter. Für einen zweiten Elternteil gibt es auf Wunsch einen eigenen Code.");
    add("small", "Informationen zum Datenschutz: klassefit.de/datenschutz");
    setTimeout(function () { try { w.print(); } catch (e) {} }, 300);
  }
  function smInfo(r) { return (r.neu ? r.neu + " Eltern-Code(s) für die Schulmanager-Zustellung vorbereitet. " : "Kein neuer Code nötig. ") + (r.schonWartend ? r.schonWartend + " wartete(n) schon. " : "") + (r.voll ? r.voll + " übersprungen (schon 3 offene Codes). " : "") + (r.bereit ? "Die Nachricht an die Eltern geht automatisch über Schulmanager raus." : "Die automatische Zustellung ist noch nicht eingerichtet – die Codes warten so lange."); }
  function view(h, render, ctx) {
    E.ctx = ctx; if (!E.data && !E.busy && !E.err) laden(render);
    var box = h("div", {});
    box.appendChild(h("p", { class: "muted small", style: "margin:8px 6px 10px", text: "Eltern bekommen je Kind einen Eltern-Code (einmalig, 30 Tage gültig) – als private Schulmanager-Nachricht an die Eltern oder als gedruckter Elternbrief – und legen damit ihren eigenen Zugang an. Sie sehen nur ihr Kind, nur lesend: Fortschritt, Lernzeit, Selbsteinschätzung, Anzahl der Fragen. Testergebnisse und Noten nur, wenn Sie sie unten freigeben. Das Kind sieht in „Mein Konto“, dass Eltern verknüpft sind, und kann widersprechen (Zugang pausiert, bis Sie es klären)." }));
    if (E.neu) {
      var n = E.neu;
      box.appendChild(h("div", { class: "glass", style: "padding:14px 16px;margin:0 0 12px;border:2px solid var(--acc)" },
        h("p", { style: "font-weight:700", text: "Neuer Eltern-Code für " + n.kind.name + " (" + n.kind.klasse + ")" }),
        h("p", { style: "font:700 24px ui-monospace,monospace;letter-spacing:.08em;margin:8px 0", text: n.code }),
        h("p", { class: "muted small", text: "Gültig bis " + dat(n.gueltig_bis) + ". Der Code wird nur jetzt angezeigt und nirgends gespeichert." }),
        h("div", { style: "display:flex;gap:8px;margin-top:10px;flex-wrap:wrap" },
          h("button", { class: "btn small", text: "Elternbrief drucken", onclick: function () { brief(n); } }),
          h("button", { class: "btn ghost", text: "Schließen", onclick: function () { E.neu = null; render(); } }))));
    }
    if (E.err) box.appendChild(h("div", { class: "banner", text: E.err }));
    if (E.busy && !E.data) { box.appendChild(h("div", { class: "spin" })); return box; }
    if (!E.data) return box;
    var sf = ctx.schulform ? ctx.schulform() : "", by = {};
    E.data.schueler.forEach(function (s) { if (sf && (/^\d+g$/i.test(s.klasse) ? "gym" : "sek") !== sf) return; (by[s.klasse] = by[s.klasse] || []).push(s); });
    var ks = Object.keys(by).sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); });
    if (!E.klasse || !by[E.klasse]) E.klasse = ks[0] || "";
    var sel = h("select", { class: "wsel el-kl", "aria-label": "Klasse" }); ks.forEach(function (k) { var o = h("option", { value: k, text: "Klasse " + k }); if (k === E.klasse) o.selected = true; sel.appendChild(o); });
    sel.addEventListener("change", function () { E.klasse = sel.value; render(); });
    var nL = 0, nS = 0; (by[E.klasse] || []).forEach(function (s) { if (s.eltern.length) nS++; nL += s.eltern.length; });
    box.appendChild(h("div", { class: "wahl" }, h("label", { class: "wahl-f" }, h("span", { class: "wahl-l", text: "Klasse" }), sel),
      h("span", { class: "muted small", style: "align-self:center", text: nS + " von " + (by[E.klasse] || []).length + " Kindern mit Eltern-Zugang (" + nL + " Zugänge)" }),
      h("button", { class: "btn ghost", text: "↻", title: "Neu laden", onclick: function () { laden(render); } })));
    var sm = E.data.schulmanager || {}, ohne = (by[E.klasse] || []).filter(function (s) { return !s.test && !s.eltern.length && !s.codes.some(function (c) { return c.offen && !c.abgelaufen; }); }).length;
    box.appendChild(h("div", { class: "glass el-sm", style: "padding:10px 14px;margin:0 0 10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" },
      h("span", { class: "small", style: "flex:1;min-width:220px", text: (sm.bereit ? "📨 Zustellung per Schulmanager ist eingerichtet." : "📨 Automatische Schulmanager-Zustellung ist noch nicht eingerichtet – Codes warten, bis sie aktiv ist (oder Elternbrief drucken).") + (sm.wartet ? " " + sm.wartet + " Code(s) warten auf Zustellung." : "") }),
      ohne ? h("button", { class: "btn small", text: "Alle " + ohne + " ohne Eltern-Zugang/Code per Schulmanager", onclick: function (ev) {
        if (!confirm("Für " + ohne + " Kinder der Klasse " + E.klasse + " ohne Eltern-Zugang je einen Eltern-Code erzeugen und als private Schulmanager-Nachricht an die Eltern schicken lassen?")) return;
        var b = ev.currentTarget; b.disabled = true; api({ action: "eltern_admin_schulmanager", token: ctx.token(), klasse: E.klasse }).then(function (r) { b.disabled = false; if (!r.ok) alert(r.error || "Fehler"); else E.info = smInfo(r); laden(render); }); } }) : null));
    if (E.info) box.appendChild(h("div", { class: "banner", style: "margin-bottom:10px", role: "status", text: E.info }));
    var list = h("div", { class: "list" });
    (by[E.klasse] || []).sort(function (a, b) { return a.name < b.name ? -1 : 1; }).forEach(function (s) {
      var zeilen = [];
      s.eltern.forEach(function (l) { zeilen.push(h("div", { class: "small", style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px" },
        h("span", { text: "👤 " + l.login + " · seit " + dat(l.seit) + (l.zuletzt ? " · zuletzt " + dat(l.zuletzt) : "") + (l.kindGesehen ? " · Kind informiert" : "") }),
        l.pausiert ? h("span", { class: "chip", style: "background:rgba(255,159,10,.2)", text: "⏸ Kind hat widersprochen (" + dat(l.widerspruch) + ")" }) : null,
        l.pausiert ? h("button", { class: "btn ghost small", text: "Wieder freigeben", onclick: function () { if (!confirm("Nur nach Klärung mit dem Kind und den Eltern: Eltern-Zugang wieder freigeben?")) return; api({ action: "eltern_admin_link_fortsetzen", token: ctx.token(), id: l.id }).then(function (r) { if (!r.ok) alert(r.error || "Fehler"); laden(render); }); } }) : null,
        h("button", { class: "btn ghost small", text: "Trennen", onclick: function () { if (!confirm("Verknüpfung trennen? Dieser Eltern-Zugang sieht das Kind dann nicht mehr.")) return; api({ action: "eltern_admin_link_widerrufen", token: ctx.token(), id: l.id }).then(function (r) { if (!r.ok) alert(r.error || "Fehler"); laden(render); }); } }))); });
      s.codes.forEach(function (c) { zeilen.push(h("div", { class: "small muted", style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px" },
        h("span", { text: !c.offen ? "⚠ Schulmanager-Zustellung nicht möglich – bitte Elternbrief drucken" : "🔑 Code offen" + (c.weg === "schulmanager" ? (c.zustellung === "gesendet" ? " · per Schulmanager gesendet " + dat(c.zugestellt) : " · wartet auf Schulmanager-Zustellung") : " · Brief") + (c.abgelaufen ? " (abgelaufen)" : " bis " + dat(c.bis)) }),
        !c.offen ? null : h("button", { class: "btn ghost small", text: "Widerrufen", onclick: function () { api({ action: "eltern_admin_code_widerrufen", token: ctx.token(), id: c.id }).then(function (r) { if (!r.ok) alert(r.error || "Fehler"); laden(render); }); } }))); });
      list.appendChild(h("div", { class: "glass", style: "padding:12px 14px" },
        h("div", { style: "display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap" },
          h("div", {}, h("b", { text: s.name }), s.test ? h("span", { class: "chip", text: "Testkonto" }) : null,
            h("div", { class: "small muted", text: s.eltern.length ? s.eltern.length + " Eltern-Zugang" + (s.eltern.length > 1 ? "e" : "") : "kein Eltern-Zugang" })),
          h("div", { style: "display:flex;gap:6px;flex-wrap:wrap" },
            h("button", { class: "btn ghost small", text: "Vorschau", title: "Elternansicht dieses Kindes ansehen", onclick: function () { try { sessionStorage.setItem("kf_eltern_vorschau", s.benutzer); } catch (e) {} location.href = "/eltern/?vorschau=1"; } }),
            h("button", { class: "btn ghost small", text: "Per Schulmanager", title: "Eltern-Code als private Schulmanager-Nachricht an die Eltern", onclick: function (ev) { var b = ev.currentTarget; b.disabled = true; api({ action: "eltern_admin_schulmanager", token: ctx.token(), benutzer: s.benutzer }).then(function (r) { b.disabled = false; if (!r.ok) alert(r.error || "Fehler"); else E.info = smInfo(r); laden(render); }); } }),
            h("button", { class: "btn small", text: "Elternbrief", title: "Eltern-Code jetzt anzeigen und Elternbrief drucken", onclick: function (ev) { var b = ev.currentTarget; b.disabled = true; api({ action: "eltern_admin_code", token: ctx.token(), benutzer: s.benutzer }).then(function (r) { b.disabled = false; if (r.ok) { E.neu = r; laden(render); try { window.scrollTo(0, 0); } catch (e) {} } else alert(r.error || "Fehler"); }); } }))),
        zeilen));
    });
    box.appendChild(list);
    // Testergebnisse für Eltern freigeben (je Test + Klasse)
    var fr = {}; E.data.freigaben.forEach(function (f) { fr[f.seite + "|" + f.klasse] = 1; });
    var tests = E.data.tests.filter(function (t) { return (t.klassen || []).indexOf(E.klasse) >= 0; });
    box.appendChild(h("h2", { text: "Testergebnisse für Eltern (Klasse " + E.klasse + ")" }));
    if (!tests.length) box.appendChild(h("p", { class: "muted small", style: "margin:0 6px", text: "Keine Tests für diese Klasse." }));
    tests.forEach(function (t) {
      var on = !!fr[t.key + "|" + E.klasse.toLowerCase()];
      var cb = h("input", { type: "checkbox" }); cb.checked = on;
      cb.addEventListener("change", function () { cb.disabled = true; api({ action: "eltern_admin_freigabe", token: ctx.token(), seite: t.key, klasse: E.klasse, aktiv: cb.checked }).then(function (r) { if (!r.ok) alert(r.error || "Fehler"); laden(render); }); });
      box.appendChild(h("label", { class: "glass", style: "display:flex;gap:10px;align-items:center;padding:10px 14px;margin-bottom:6px;font-size:14px" }, cb, h("span", { text: t.titel + " – Ergebnis (Punkte, %, Note) für Eltern sichtbar" })));
    });
    return box;
  }
  window.PortalEltern = { view: view, reset: function () { E.data = null; E.err = ""; E.neu = null; E.info = ""; } };
})();

;
/* === hefter-fotos.js === */
/* KlasseFit Portal (Lehrkraft) – Hefter-Fotos der Berichtigungen im Schüler-Detail (21.11.2026).
   Eigenständiges Modul: portal.js ruft nur KFHefterFotos.box(benutzer, token) im Detail-Blatt auf.
   Lädt die Liste per POST /api/gas/hefter {action:"liste", benutzer} (nur Rolle lehrer), Bilder per POST {action:"bild"} als Blob (keine öffentlichen Adressen).
   Vorschaubilder je Seite und Aufgabe mit Uhrzeit, Klick = groß. Ohne Fotos bleibt der Abschnitt weg. */
(function () {
  "use strict";
  var API = "/api/gas/hefter", L = {}, URLS = {};
  var TITEL = { "mathe7-ka1-berichtigung": "Berichtigung KA 1 (7a)", "mathe8b-test-gleichungen-berichtigung": "Berichtigung Test Gleichungen (8b)", "mathe8b-ka1-berichtigung": "Berichtigung KA 1 (8b)" };
  function post(b) { return fetch(API, { method: "POST", cache: "no-store", body: JSON.stringify(b), headers: { "Content-Type": "text/plain;charset=utf-8" } }); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function zeit(z) { try { return new Date(z).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
  function css() { if (document.getElementById("hfpCss")) return; var s = document.createElement("style"); s.id = "hfpCss";
    s.textContent = ".hfp-seite{margin:.35rem 0 .6rem}.hfp-a{display:flex;flex-wrap:wrap;align-items:flex-start;gap:.45rem;margin:.3rem 0}.hfp-nr{min-width:5.5rem;font-weight:700;font-size:.85rem;padding-top:.2rem}"
      + ".hfp-t{margin:0;width:92px}.hfp-t button{display:block;width:92px;height:92px;padding:0;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#fff;cursor:zoom-in}.hfp-t img{width:100%;height:100%;object-fit:cover;display:block}"
      + ".hfp-t figcaption{font-size:.7rem;opacity:.8;margin-top:.1rem}.hf-lb{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.9);display:flex;align-items:center;justify-content:center;padding:1rem}"
      + ".hf-lb img{max-width:100%;max-height:100%;border-radius:6px;background:#fff}.hf-lb .hf-x{position:absolute;top:.6rem;right:.6rem;width:44px;height:44px;border-radius:50%;border:0;font-size:1.3rem;background:#fff;cursor:pointer}";
    document.head.appendChild(s); }
  function bild(id, token) { if (URLS[id]) return Promise.resolve(URLS[id]);
    return post({ action: "bild", token: token, id: id }).then(function (r) { if (!r.ok) throw new Error("http"); return r.blob(); }).then(function (b) { return (URLS[id] = URL.createObjectURL(b)); }); }
  function zoom(id, token) { bild(id, token).then(function (u) { var o = el("div", "hf-lb"); o.setAttribute("role", "dialog");
    var i = el("img"); i.alt = "Foto Heftseite"; i.src = u; var x = el("button", "hf-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Schließen"); o.appendChild(i); o.appendChild(x);
    function zu(e) { if (e) e.stopPropagation(); o.remove(); document.removeEventListener("keydown", k, true); } function k(e) { if (e.key === "Escape") { e.stopPropagation(); zu(); } }
    o.addEventListener("click", zu); document.addEventListener("keydown", k, true); document.body.appendChild(o); }); }
  function fuelle(box, fotos, token) {
    box.innerHTML = ""; if (!fotos.length) { box.style.display = "none"; return; } box.style.display = "";
    var dh = el("div", "dh"); dh.appendChild(el("b", null, "📷 Hefter-Fotos (" + fotos.length + ")")); box.appendChild(dh);
    var by = {}; fotos.forEach(function (f) { var s = by[f.seite] = by[f.seite] || {}; (s[f.a] = s[f.a] || []).push(f); });
    Object.keys(by).forEach(function (seite) {
      var sec = el("div", "hfp-seite"); sec.appendChild(el("div", "muted", TITEL[seite] || seite));
      Object.keys(by[seite]).sort(function (a, b) { return a.charAt(0) === b.charAt(0) ? ((parseInt(a.slice(1), 10) || 0) - (parseInt(b.slice(1), 10) || 0)) || (a < b ? -1 : a > b ? 1 : 0) : a < b ? -1 : 1; })   /* 14.12.2026: auch „B2b“ (KA1 8b) */.forEach(function (a) {
        var row = el("div", "hfp-a"); row.appendChild(el("span", "hfp-nr", "Aufgabe " + a.slice(1) + " · Satz " + a.charAt(0)));
        by[seite][a].forEach(function (f) { var fig = el("figure", "hfp-t"), b = el("button"); b.type = "button"; b.setAttribute("aria-label", "Foto vergrößern"); b.textContent = "…";
          b.onclick = function (ev) { ev.stopPropagation(); zoom(f.id, token); };
          bild(f.id, token).then(function (u) { b.textContent = ""; var i = el("img"); i.alt = "Foto Aufgabe " + a; i.src = u; b.appendChild(i); }).catch(function () { b.textContent = "⚠"; });
          fig.appendChild(b); fig.appendChild(el("figcaption", null, zeit(f.z))); row.appendChild(fig); });
        sec.appendChild(row); });
      box.appendChild(sec); });
  }
  function box(benutzer, token) {
    css(); var b = el("div", "dsec hfp"); b.style.display = "none"; if (!benutzer || !token) return b;
    var c = L[benutzer];
    if (c && c.fotos && Date.now() - c.at < 60000) { fuelle(b, c.fotos, token); return b; }
    post({ action: "liste", token: token, benutzer: benutzer }).then(function (r) { return r.json(); }).then(function (r) {
      if (r && r.ok) { L[benutzer] = { fotos: r.fotos || [], at: Date.now() }; fuelle(b, L[benutzer].fotos, token); }
    }).catch(function () {});
    return b;
  }
  window.KFHefterFotos = { box: box };
})();

;
/* === kf-hilfe.js === */
/* KlasseFit Portal – „Wie gelöst?“ (21.11.2026, nur Lehrkraft-Dashboard).
   Quelle: Backend-Aktion admin_hilfe (portal-8b, nur lesend aus AppStand: Zähler + Zeitstempel, keine Antworten).
   Status je Aufgabe:  sofort = 1. Versuch richtig, ohne Tipp · versuche = mehrere Prüfen-Versuche, ohne Tipp ·
                       tipp = Tipp geöffnet (vor dem Richtig) · loesung = Lösung angezeigt (zählt NICHT als gelöst) · offen / leer.
   Altdaten ohne Tipp-Zeitstempel: Tipp zählt als „mit Tipp“, Zeitpunkt unbekannt (Hinweis „~“).
   Schüleransicht unverändert. Ältere Backends ohne admin_hilfe: Funktion bleibt unsichtbar. */
(function () {
  "use strict";
  var TZ = "Europe/Berlin";
  /* Seiten mit automatisch sichtbarem Lösungsweg ab dem 2. Fehlversuch (showL = ok || n >= 2 || l) */
  var AUTO2 = ["mathe8g-gleichungen-selbst", "informatik8-binaer-missionen", "mathe8-gleichungen-selbst", "mathe5-kommutativ-selbst", "mathe8g-terme-selbst",
    "mathe8g-funktionen-selbst", "mathe9g-qfunktionen-selbst", "mathe8-gleichungen-ha", "informatik67-daten-missionen", "mathe8-kreise-selbst", "mathe9g-potenzen-selbst",
    "mathe9s-potenzen-selbst", "mathe9s-gleichungssysteme-selbst", "mathe9s-wachstum-selbst", "mathe9s-koerper-selbst", "mathe9s-daten-selbst",

    "mathe8s-formeln-selbst", "mathe8s-funktionen-selbst", "mathe8s-koerper-selbst", "mathe8s-zufall-selbst", "mathe10g-erwartungswert-selbst", "mathe10g-zufallsgroessen-selbst", "mathe10g-skalarprodukt-selbst", "mathe10g-vektoren-selbst", "mathe10g-exponential-selbst", "mathe10g-funktionen-selbst", "mathe6-vierecke-selbst", "mathe6-konstruktion-selbst", "mathe6-dreiecke-selbst", "mathe6-winkel-selbst", "mathe6-mittelwert-selbst", "mathe6-dreisatz-selbst", "mathe6-rechnen-selbst", "mathe6-brueche-selbst", "mathe5-daten-selbst", "mathe5-gleichungen-selbst", "mathe5-flaechen-selbst", "mathe5-geometrie-selbst", "mathe5-groessen-selbst", "mathe5-teilbarkeit-selbst", "mathe5-rechnen-selbst", "mathe5-zahlen-selbst", "mathe7-zinsen-selbst", "mathe7-prozent-selbst", "mathe8s-pythagoras-selbst", "mathe7-terme-selbst", "mathe7-daten-selbst", "mathe8s-geraden-selbst", "mathe8s-graphen-selbst"];
  /* Seiten, auf denen ein Tipp auch NACH dem Richtig noch die Stufe h erhöht (Altdaten: Zeitpunkt unbekannt) */
  var HNACH = /-berichtigung$|^mathe7-selbstarbeit$|^mathe7-begabte$/;
  var ST = {
    sofort: { c: "#16a34a", l: "sofort richtig", k: "✅" },
    versuche: { c: "#eab308", l: "selbst nach Versuchen", k: "🟡" },
    tipp: { c: "#f97316", l: "mit Tipp", k: "🟠" },
    loesung: { c: "#9ca3af", l: "Lösung angezeigt", k: "⚪" },
    offen: { c: "rgba(148,163,184,.28)", l: "noch offen", k: "·" }
  };
  var ORDER = ["sofort", "versuche", "tipp", "loesung", "offen"];
  var state = { sort: "name", viel: false };

  function profil(seite) { return { auto2: AUTO2.indexOf(seite) >= 0, hNach: HNACH.test(seite), ber: /-berichtigung$/.test(seite) }; }
  function status(x, seite) {
    x = x || {}; var p = profil(seite), ok = +x.ok > 0, n = +x.n || 0, h = +x.h || 0, r = { st: "", unsicher: false, sichtbar: false };
    /* Nur eine AKTIV geöffnete Lösung (Knopf „Lösungsweg zeigen“, l/lz) zählt als „Lösung angezeigt“.
       Automatisch sichtbarer Lösungsweg ab dem 2. Fehlversuch (la) zählt laut Paulius (21.11.2026) als selbst gelöst -> nur Hinweis. */
    var lsg = !!x.l && !(ok && x.lz && x.lz > x.ok);
    if (p.auto2 && (x.la || (n >= 2 && (!ok || n >= 3)))) r.sichtbar = true;
    if (lsg) { r.st = "loesung"; return r; }
    if (ok) {
      if (h >= 1) {
        if (x.t1) { if (x.t1 <= x.ok) { r.st = "tipp"; return r; } }      // Tipp erst nach dem Richtig -> zählt nicht
        else if (p.hNach) { r.st = "tipp"; r.unsicher = true; return r; }
        else { r.st = "tipp"; return r; }
      }
      r.st = n <= 1 ? "sofort" : "versuche"; return r;
    }
    r.st = (n > 0 || x.b || h > 0) ? "offen" : "";
    return r;
  }
  function liste(e, seite) {   // -> [{k, x, st, unsicher}]
    var t = (e && e.t) || {}, keys = e && Array.isArray(e.soll) ? e.soll.slice() : Object.keys(t).filter(function (k) { return status(t[k], seite).st; });
    keys.sort(function (a, b) { var na = parseInt(String(a).replace(/^\D+/, ""), 10), nb = parseInt(String(b).replace(/^\D+/, ""), 10); return (na - nb) || (a < b ? -1 : a > b ? 1 : 0); });
    return keys.map(function (k) { var s = status(t[k], seite); return { k: k, x: t[k] || {}, st: s.st || "offen", unsicher: s.unsicher, sichtbar: s.sichtbar }; });
  }
  function summe(e, seite) {
    var L = liste(e, seite), c = { sofort: 0, versuche: 0, tipp: 0, loesung: 0, offen: 0 }, tipps = 0, unsicher = 0, fo = 0, sichtbar = 0;
    L.forEach(function (a) { c[a.st]++; tipps += Math.min(2, +a.x.h || 0); if (a.unsicher) unsicher++; if (a.sichtbar && a.st === "versuche") sichtbar++; fo += +a.x.fo || 0; });
    var n = L.length, pc = function (v) { return n ? Math.round(100 * v / n) : 0; };
    return { n: n, c: c, tipps: tipps, fo: fo, unsicher: unsicher, sichtbar: sichtbar, erledigt: pc(c.sofort + c.versuche + c.tipp), selbst: pc(c.sofort + c.versuche),
      hilfe: pc(c.tipp + c.loesung), tpa: n ? tipps / n : 0, viel: n > 0 && (c.tipp + c.loesung) / n > 0.5, soll: !!(e && Array.isArray(e.soll)) };
  }
  function countsText(s) {
    var selbst = (s.c.sofort || 0) + (s.c.versuche || 0);
    return selbst + " selbst · " + (s.c.tipp || 0) + " mit Tipp · " + (s.c.loesung || 0) + " Lösung · " + (s.c.offen || 0) + " offen";
  }
  function satzText(s) {
    return s.erledigt + " % erledigt · " + s.selbst + " % selbstständig · " + s.tipps + (s.tipps === 1 ? " Tipp" : " Tipps") + " · " + s.c.loesung + "× Lösung" + (s.sichtbar ? " · bei " + s.sichtbar + " davon war der Lösungsweg nach dem 2. Fehlversuch sichtbar" : "") +
      (s.unsicher ? " · ~ bei " + s.unsicher + (s.unsicher === 1 ? " Aufgabe" : " Aufgaben") + " Tipp-Zeitpunkt unbekannt (vor dem neuen Logging, evtl. erst nach dem Richtig geöffnet)" : "") + (s.soll ? "" : " · Basis: " + s.n + " bearbeitete Aufgaben");
  }
  function fz(ms) { return ms ? new Date(ms).toLocaleString("de-DE", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""; }
  function dauer(a, b) { if (!a || !b || b < a) return ""; var m = Math.round((b - a) / 60000); return m < 1 ? "< 1 min" : m < 90 ? m + " min" : Math.round(m / 6) / 10 + " h"; }
  /* KM-60 (01.12.2026): Tipp-Challenge je Thema aus admin_hilfe (Backend portal-8h, e.ch = {Thema:{w,n,b,u,st,z}}). Ältere Backends: nichts angezeigt. */
  function chSumme(e) { var c = e && e.ch, r = { w: 0, n: 0, themen: 0 }; if (!c || typeof c !== "object") return r;
    Object.keys(c).forEach(function (k) { var x = c[k] || {}; r.w += +x.w || 0; r.n += +x.n || 0; if (+x.w || +x.n) r.themen++; }); return r; }
  function chZelle(c) { return c.w ? c.w + "× 🏅" : c.n ? c.n + "× versucht" : "–"; }
  function chZeilen(e) { var c = (e && e.ch) || {};
    return Object.keys(c).sort().map(function (k) { var x = c[k] || {}, t = k + ": ";
      t += x.w ? x.w + "× geschafft" : "noch nicht geschafft"; if (+x.n) t += " (" + x.n + "× gestartet)";
      if (x.st) t += " · zuletzt " + (x.st === "win" ? "geschafft" : x.st === "ende" ? "abgebrochen" : "offen") + " mit " + (+x.u || 0) + " von " + (+x.b || 0) + " Tipp" + ((+x.b || 0) === 1 ? "" : "s") + (x.z ? " (" + fz(x.z) + ")" : "");
      return t; }); }
  function css() {
    if (document.getElementById("kfHilfeCss")) return;
    var s = document.createElement("style"); s.id = "kfHilfeCss";
    s.textContent = ".kfh-bar{display:flex;height:6px;border-radius:4px;overflow:hidden;background:rgba(148,163,184,.25);min-width:40px}.kfh-bar i{display:block;height:100%}" +
      ".heat td .kfh-bar{margin:4px auto 0;width:100%;max-width:none;height:8px;border-radius:5px}.kfh-t .kfh-bar{width:100%;height:9px;margin:0}.kfh-box h3{margin:0 0 4px}.kfh-box{padding:14px;margin-top:14px}" +
      ".kfh-leg{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12px;color:var(--ink2);margin:6px 0 10px}.kfh-leg span{display:inline-flex;align-items:center;gap:5px}.kfh-leg i{width:12px;height:8px;border-radius:3px;display:inline-block}" +
      ".kfh-tools{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:13px;margin-bottom:8px}.kfh-tools label{display:inline-flex;gap:6px;align-items:center;cursor:pointer}" +
      ".kfh-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}.kfh-t{border-collapse:collapse;width:100%;font-size:13px}.kfh-t th,.kfh-t td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}" +
      ".kfh-t th{font-size:12px;color:var(--ink2);font-weight:700}.kfh-t .l{text-align:left}.kfh-t th button{font:inherit;background:none;border:0;color:inherit;cursor:pointer;padding:0;text-decoration:underline dotted}" +
      ".kfh-t td.kfh-bc{min-width:90px;width:30%}.kfh-t tr.viel td.l b::after{content:' ⚠';color:#f97316}.kfh-t tbody tr{cursor:pointer}" +
      ".kfh-chip{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;color:#0b1220}.kfh-chip.loesung{text-decoration:line-through;color:#374151}" +
      ".kfh-det .kfh-t{table-layout:auto}.kfh-det .kfh-t td:last-child{min-width:120px}.kfh-chip{white-space:nowrap}.kfh-chip.offen{background:rgba(148,163,184,.3)!important;color:var(--ink2)}.kfh-det .kfh-t td{white-space:normal}.kfh-det .kfh-t td.l{white-space:nowrap}.kfh-sum{font-size:13px;margin:4px 0 8px}";
    s.textContent += ".kfh-einfach{margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#e5e7eb)}.kfh-e1{font-size:14px;margin:0 0 6px}.kfh-e2{font-size:12px;color:var(--ink2,#6b7280);margin:6px 0 0}.kfh-einfach .kfh-bar{height:8px}.kf-hilfe-seite .kfh-einfach{border-top:0;margin-top:0;padding-top:0}.kfh-einfach .kfh-leg{margin:6px 0 4px;color:var(--ink2,#6b7280)}" +
      ".kfh-ov{padding:14px;margin-top:14px}.kfh-ov h3{margin:0 0 4px}.kfh-ov-list{display:flex;flex-direction:column;gap:10px;margin-top:8px}.kfh-ov-row{display:grid;grid-template-columns:minmax(8rem,1.2fr) minmax(7rem,1.4fr) minmax(9rem,1.6fr);gap:8px 12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line,#e5e7eb);cursor:pointer;background:none;border-left:0;border-right:0;border-top:0;width:100%;text-align:left;font:inherit;color:inherit}.kfh-ov-row:last-child{border-bottom:0}.kfh-ov-row:hover,.kfh-ov-row:focus{background:rgba(15,118,110,.06)}.kfh-ov-row b{font-size:14px;line-height:1.25}.kfh-ov-row .kfh-bar{height:12px;min-width:70px}.kfh-cnt{font-size:13px;font-weight:700;color:var(--ink,#0b1220);line-height:1.3;white-space:normal}.kfh-box .kfh-cnt{margin:6px 0 2px;font-size:14px}@media(max-width:520px){.kfh-ov-row{grid-template-columns:1fr;gap:4px}.kfh-cnt{font-size:12px}}" +
      ".kfh-auf summary{cursor:pointer;font-size:13px;color:var(--ink2,#6b7280);margin-top:4px}.kfh-al{display:grid;gap:4px;margin-top:6px}.kfh-ar{display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:13px}.kfh-ar .kfh-chip.offen{background:rgba(148,163,184,.3)!important}";
    document.head.appendChild(s);
  }
  function bar(h, s, title) {
    return h("div", { class: "kfh-bar", title: title || (countsText(s) + " · " + satzText(s)), role: "img", "aria-label": title || (countsText(s) + " · " + satzText(s)) },
      ORDER.map(function (k) { var v = s.c[k]; return v ? h("i", { style: "width:" + (100 * v / s.n) + "%;background:" + ST[k].c }) : null; }));
  }
  function legende(h) {
    return h("div", { class: "kfh-leg" }, ORDER.map(function (k) { return h("span", {}, h("i", { style: "background:" + ST[k].c }), ST[k].l); }));
  }
  function eintrag(daten, seite, id) { return daten && daten[seite] ? daten[seite][id] || null : null; }
  /* Mini-Balken in der Dashboard-Zelle */
  function zelle(h, daten, seite, id) {
    var e = eintrag(daten, seite, id); if (!e) return null; var s = summe(e, seite); if (!s.n || s.c.offen === s.n) return null; css();   // nichts begonnen -> Zelle bleibt wie bisher
    return bar(h, s);
  }
  /* Klassen-Box unter der Tabelle: je Schüler Balken + Kennzahlen, sortierbar, Filter „viel Hilfe“ */
  function klassenBox(h, daten, seite, titel, schueler, opts) {
    if (!daten || !daten[seite]) return null; css();
    var rows = schueler.map(function (s) { var e = eintrag(daten, seite, s.id); return e ? { s: s, z: summe(e, seite), ch: chSumme(e) } : null; }).filter(function (r) { return r && r.z.n; });
    if (!rows.length) return null;
    var mitCh = rows.some(function (r) { return r.ch.w || r.ch.n; }), chW = rows.filter(function (r) { return r.ch.w; }).length;
    var nViel = rows.filter(function (r) { return r.z.viel; }).length;
    if (state.viel) rows = rows.filter(function (r) { return r.z.viel; });
    var srt = state.sort;
    rows.sort(function (a, b) {
      var d = srt === "tpa" ? b.z.tpa - a.z.tpa : srt === "selbst" ? a.z.selbst - b.z.selbst : srt === "hilfe" ? b.z.hilfe - a.z.hilfe : 0;
      return d || (a.s.anzeige < b.s.anzeige ? -1 : a.s.anzeige > b.s.anzeige ? 1 : 0);
    });
    function sb(key, text, tip) { return h("th", { title: tip }, h("button", { type: "button", text: text + (srt === key ? " ▾" : ""), onclick: function (ev) { ev.stopPropagation(); state.sort = srt === key ? "name" : key; opts.rerender(); } })); }
    return h("div", { class: "kfh-box glass", "data-seite": seite },
      h("h3", { text: "Wie gelöst? · " + titel }),
      h("p", { class: "szhint", text: "Nur für dich sichtbar. Grün + Gelb = selbstständig. Tipp-Zeitpunkte, Lösungs-Zeitpunkte und Folien werden erst ab dem neuen Stand mitgeschrieben (nicht rückwirkend); bei älteren Einträgen ist nur bekannt, DASS ein Tipp geöffnet wurde (~)." }),
      legende(h),
      h("p", { class: "kfh-cnt", text: countsText(klasseSumme(daten, seite, schueler)) }),
      h("div", { class: "kfh-tools" },
        h("label", {}, h("input", { type: "checkbox", checked: state.viel ? true : null, onchange: function (ev) { state.viel = !!ev.target.checked; opts.rerender(); } }), "nur „viel Hilfe“ (> 50 % mit Tipp oder Lösung) · " + nViel),
        h("span", { class: "muted", text: "Sortieren: Spaltenkopf antippen" })),
      h("div", { class: "kfh-scroll" }, h("table", { class: "kfh-t" },
        h("thead", {}, h("tr", {}, h("th", { class: "l" }, h("button", { type: "button", text: "Schüler" + (srt === "name" ? " ▾" : ""), onclick: function (ev) { ev.stopPropagation(); state.sort = "name"; opts.rerender(); } })),
          h("th", { class: "l", text: "Wie gelöst" }), h("th", { text: "erledigt" }), sb("selbst", "selbstständig", "aufsteigend: wenig selbstständig zuerst"), sb("tpa", "Tipps/Aufgabe", "absteigend"), h("th", { text: "Lösung" }), sb("hilfe", "Hilfe-Anteil", "Anteil Aufgaben mit Tipp oder Lösung, absteigend"), mitCh ? h("th", { title: "Tipp-Challenge: neue Zahlen mit halbem Tipp-Budget (freiwillig)", text: "💪 Challenge" }) : null)),
        h("tbody", {}, rows.map(function (r) {
          return h("tr", { class: r.z.viel ? "viel" : null, onclick: function () { opts.open(r.s.id, seite); }, title: satzText(r.z) },
            h("td", { class: "l" }, h("b", { text: r.s.anzeige })), h("td", { class: "kfh-bc" }, bar(h, r.z)),
            h("td", { text: r.z.erledigt + " %" }), h("td", { text: r.z.selbst + " %" }), h("td", { text: String(Math.round(r.z.tpa * 10) / 10).replace(".", ",") + (r.z.unsicher ? " ~" : "") }),
            h("td", { text: r.z.c.loesung ? r.z.c.loesung + "×" : "–" }), h("td", { text: r.z.hilfe + " %" }), mitCh ? h("td", { text: chZelle(r.ch), title: chZeilen(eintrag(daten, seite, r.s.id)).join(" · ") }) : null);
        })))),
      mitCh ? h("p", { class: "kfh-sum", text: "💪 Tipp-Challenge: " + chW + (chW === 1 ? " Schüler hat" : " Schüler haben") + " mindestens eine Challenge geschafft (freiwillig, zählt nicht in die Prozente)." }) : null,
      h("p", { class: "note", text: rows.length + " Schüler mit Einträgen. Klick auf eine Zeile öffnet die Aufgabenliste mit Zeitstempeln." }));
  }
  function aufgLabel(k, seite) { var m = /-berichtigung$/.test(seite) && /^([A-E])(.+)$/.exec(k); return m ? "Aufgabe " + m[2] + " (Satz " + m[1] + ")" : k; }
  /* Detail je Schüler und Seite: Aufgabenliste mit Status + Zeitstempeln */
  function detail(h, daten, seite, id) {
    var e = eintrag(daten, seite, id); if (!e) return null; var L = liste(e, seite); if (!L.length) return null; css();
    var s = summe(e, seite);
    return h("div", { class: "kfh-det", "data-seite": seite },
      h("div", { class: "dh" }, h("b", { text: "Wie gelöst?" })),
      bar(h, s), h("p", { class: "kfh-cnt", text: countsText(s) }), h("p", { class: "kfh-sum", text: satzText(s) }),
      chZeilen(e).length ? h("p", { class: "kfh-sum kfh-ch", text: "💪 Tipp-Challenge · " + chZeilen(e).join(" · ") }) : null,
      h("div", { class: "kfh-scroll" }, h("table", { class: "kfh-t" },
        h("thead", {}, h("tr", {}, h("th", { class: "l", text: "Aufgabe" }), h("th", { class: "l", text: "Status" }), h("th", { text: "Prüfen" }), h("th", { class: "l", text: "Tipps" }), h("th", { class: "l", text: "Zeit" }))),
        h("tbody", {}, L.map(function (a) {
          var x = a.x, tp = [], zt = [];
          if (x.h) tp.push("Tipp " + (x.h >= 2 ? "1+2" : "1") + (x.t1 ? " (" + fz(x.t1) + (x.t2 ? " / " + fz(x.t2) : "") + ")" : a.unsicher ? " ~" : ""));
          if (x.fo) tp.push("📖 Folie " + x.fo + "×" + (x.fz ? " (" + fz(x.fz) + ")" : ""));
          if (x.l) tp.push("Lösung gezeigt" + (x.lz ? " (" + fz(x.lz) + ")" : ""));
          if (+x.ok > 0) zt.push("richtig " + fz(x.ok)); else if (x.zt || x.z) zt.push("letzter Versuch " + fz(x.zt || x.z));
          if (x.t1 && x.ok && x.t1 <= x.ok) zt.push("Tipp → richtig: " + dauer(x.t1, x.ok));
          if (x.lz && x.ok && x.lz <= x.ok) zt.push("Lösung → richtig: " + dauer(x.lz, x.ok));
          return h("tr", {}, h("td", { class: "l", text: aufgLabel(a.k, seite) }),
            h("td", { class: "l" }, h("span", { class: "kfh-chip " + a.st, style: "background:" + ST[a.st].c, text: ST[a.st].l + (a.unsicher ? " ~" : "") }), a.sichtbar ? h("small", { class: "muted", text: " Lösungsweg war sichtbar" + (x.la ? " (" + fz(x.la) + ")" : "") }) : null),
            h("td", { text: x.n ? String(x.n) : "–" }), h("td", { class: "l", text: tp.join(" · ") || "–" }), h("td", { class: "l", text: zt.join(" · ") || "–" }));
        })))));
  }
  /* Einfache Ansicht für Schüler („So hast du gelöst“) und Eltern („So wurde gelöst“): Balken, Zähler, Aufgaben einzeln aufklappbar.
     Keine Uhrzeiten, kein „~“, keine Vergleiche. opts.du = Schüler-Anrede. */
  function einfach(h, e, seite, opts) {
    opts = opts || {}; if (!e) return null; var s = summe(e, seite); if (!s.n || s.c.offen === s.n) return null; css();
    var du = !!opts.du, L = liste(e, seite), selbst = s.c.sofort + s.c.versuche;
    var lab = { sofort: "sofort richtig", versuche: "nach Versuchen", tipp: "mit Tipp", loesung: du ? "Lösung angesehen" : "Lösung angezeigt", offen: "offen" };
    var teile = ORDER.filter(function (k) { return s.c[k]; }).map(function (k) { return h("span", {}, h("i", { style: "background:" + ST[k].c }), s.c[k] + " " + lab[k]); });
    return h("div", { class: "kfh-einfach" },
      h("p", { class: "kfh-e1" }, h("b", { text: du ? "So hast du gelöst" : "So wurde gelöst" }), " · " + selbst + " von " + s.n + (s.soll ? "" : " bearbeiteten") + " Aufgaben selbstständig"),
      bar(h, s, (du ? "So hast du gelöst: " : "So wurde gelöst: ") + selbst + " von " + s.n + " selbstständig"),
      h("div", { class: "kfh-leg" }, teile),
      h("details", { class: "kfh-auf" }, h("summary", { text: "Aufgaben einzeln" }),
        h("div", { class: "kfh-al" }, L.map(function (a) { return h("div", { class: "kfh-ar" }, h("span", { text: aufgLabel(a.k, seite) }),
          h("span", { class: "kfh-chip " + a.st, style: "background:" + ST[a.st].c, text: lab[a.st] })); }))),
      opts.hinweis ? h("p", { class: "kfh-e2", text: opts.hinweis }) : null);
  }
  function klasseSumme(daten, seite, schueler) {
    var c = { sofort: 0, versuche: 0, tipp: 0, loesung: 0, offen: 0 }, n = 0, tipps = 0, unsicher = 0, sichtbar = 0, fo = 0, mit = 0, chMit = 0;
    (schueler || []).forEach(function (s) {
      var e = eintrag(daten, seite, s.id); if (!e) return;
      var z = summe(e, seite); if (!z.n) return;
      if (chSumme(e).w) chMit++;
      mit++; n += z.n; tipps += z.tipps; unsicher += z.unsicher; sichtbar += z.sichtbar; fo += z.fo;
      ORDER.forEach(function (k) { c[k] += z.c[k] || 0; });
    });
    var pc = function (v) { return n ? Math.round(100 * v / n) : 0; };
    return { n: n, c: c, tipps: tipps, fo: fo, unsicher: unsicher, sichtbar: sichtbar, mit: mit, chMit: chMit,
      erledigt: pc(c.sofort + c.versuche + c.tipp), selbst: pc(c.sofort + c.versuche),
      hilfe: pc(c.tipp + c.loesung), tpa: n ? tipps / n : 0, viel: n > 0 && (c.tipp + c.loesung) / n > 0.5, soll: true };
  }
  /* Kompakte Klassen-Übersicht: ein Balken + Zähler je Seite (wenn mehr als 3 Seiten Daten haben). Antippen öffnet die Seite. */
  function seitenUeberblick(h, daten, seiten, schueler, opts) {
    opts = opts || {};
    var rows = (seiten || []).map(function (p) {
      var z = klasseSumme(daten, p.key, schueler);
      return z.n ? { p: p, z: z } : null;
    }).filter(Boolean);
    if (!rows.length) return null; css();
    return h("div", { class: "kfh-box kfh-ov glass" },
      h("h3", { text: "Wie gelöst? · " + rows.length + (rows.length === 1 ? " Seite" : " Seiten") }),
      h("p", { class: "szhint", text: "Grün + Gelb = selbst gelöst. Orange = mit Tipp. Grau = Lösungsweg angezeigt. Seite antippen für die Übersicht je Schüler." }),
      legende(h),
      h("div", { class: "kfh-ov-list" }, rows.map(function (r) {
        var title = r.p.titel + " · " + countsText(r.z) + " · " + r.z.mit + (r.z.mit === 1 ? " Schüler" : " Schüler") + " · " + satzText(r.z);
        return h("button", { type: "button", class: "kfh-ov-row", title: title, "aria-label": title, onclick: function () { if (opts.openSeite) opts.openSeite(r.p.key); } },
          h("b", { text: r.p.titel }),
          bar(h, r.z, title),
          h("span", { class: "kfh-cnt", text: countsText(r.z) + (r.z.chMit ? " · 💪 " + r.z.chMit + " Challenge geschafft" : "") }));
      })),
      h("p", { class: "note", text: "Zähler = Aufgaben aller Schüler dieser Seite. In der Tabelle steht derselbe Balken im Kästchen je Schüler (Tooltip: genaue Zahlen)." }));
  }
  window.KFHilfe = { einfach: einfach, status: status, liste: liste, summe: summe, satzText: satzText, countsText: countsText, zelle: zelle, klassenBox: klassenBox, detail: detail, klasseSumme: klasseSumme, seitenUeberblick: seitenUeberblick, chSumme: chSumme, chZeilen: chZeilen, state: state, ST: ST };
})();

;
/* === kf-lernzeit.js === */
/* KlasseFit – Lernzeit-Diagramme „In der Schule“ / „Zuhause“ (24.11.2026, portal-8d).
   EIN Baustein für das Lehrer-Dashboard (portal.js) UND den Elternbereich (/eltern/), damit beide gleich aussehen und gleich rechnen.
   Nur Anzeige: bekommt fertige Minuten je Tag {tag:"yyyy-MM-dd", a, s, z, o, offen?, frei?} vom Server (portal.gs lzTage_).
   Regel (Server): Schultag Mo–Fr vor 13 Uhr (Europe/Berlin) = Schule, sonst Zuhause; Wochenende/Ferien/Feiertage = Zuhause.
   o = nicht zuordenbar (vor Messbeginn oder nachgereicht). Alle Texte nur als textContent. Keine Namen, keine Vergleiche. */
(function (root) {
  "use strict";
  var WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  function el(tag, a) {
    var e = document.createElement(tag); a = a || {};
    Object.keys(a).forEach(function (k) { var v = a[k]; if (v == null || v === false) return;
      if (k === "text") e.textContent = v; else if (k === "class") e.className = v; else if (k === "style") e.setAttribute("style", v); else e.setAttribute(k, v === true ? "" : v); });
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue;
      (Array.isArray(c) ? c : [c]).forEach(function (x) { if (x != null && x !== false) e.appendChild(x.nodeType ? x : document.createTextNode(String(x))); }); }
    return e;
  }
  function css() {
    if (document.getElementById("kfLzCss")) return;
    var s = document.createElement("style"); s.id = "kfLzCss";
    s.textContent = [
      ".lz{--lz-s:#6366f1;--lz-z:#14b8a6;--lz-o:rgba(120,120,128,.38);--lz-off:rgba(10,132,255,.13)}",
      ".lz-bars{display:flex;align-items:flex-end;gap:4px;height:120px;margin:8px 0 4px}",
      ".lz-bars .b{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:0;height:100%}",
      ".lz-bars .st{position:relative;width:100%;max-width:28px;height:100%;display:flex;flex-direction:column;justify-content:flex-end}",
      ".lz-bars.w .st{max-width:64px}",
      ".lz-bars .st i{display:block;width:100%;flex:none}",
      ".lz-bars .st i:last-child{border-radius:0 0 3px 3px}",
      ".lz-bars .st i.lz-top{border-radius:6px 6px 0 0;margin:0}.lz-bars .st i.lz-top:last-child{border-radius:6px 6px 3px 3px}",
      ".lz-bars .st .off{position:absolute;left:0;right:0;bottom:0;background:var(--lz-off);border-radius:6px 6px 3px 3px}",
      ".lz-bars .b span{font-size:10px;color:var(--ink2);margin-top:4px;white-space:nowrap}",
      ".lz-bars .b.fr span{opacity:.6}",
      ".lz-bars .b.leer .st::after{content:'';position:absolute;left:20%;right:20%;bottom:0;height:2px;border-radius:2px;background:var(--line)}",
      ".lz i.s{background:var(--lz-s)}.lz i.z{background:var(--lz-z)}.lz i.o{background:var(--lz-o)}",
      ".lz-leg{display:flex;gap:6px 14px;font-size:12px;color:var(--ink2);flex-wrap:wrap;margin-top:4px}",
      ".lz-leg span{white-space:nowrap}.lz-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}",
      ".lz-leg i.off{background:var(--lz-off);border:1px solid rgba(10,132,255,.35)}",
      ".lz-split{display:flex;height:12px;border-radius:99px;overflow:hidden;background:var(--line);margin:8px 0 6px}",
      ".lz-split i{display:block;height:100%}",
      ".lz-sum{display:flex;gap:4px 14px;flex-wrap:wrap;font-size:13px}.lz-sum b{font-weight:800}",
      ".lz-rule{font-size:12px;color:var(--ink2);margin-top:6px;line-height:1.4}"
    ].join("\n");
    document.head.appendChild(s);
  }
  function dauer(min) { min = Math.round(min || 0); if (min < 60) return min + " min"; var h = Math.floor(min / 60), m = min % 60; return h + " h" + (m ? " " + m + " min" : ""); }
  function wt(t) { var p = String(t).split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }
  function pct(x, mx) { return mx > 0 ? Math.max(0, Math.min(100, 100 * x / mx)) : 0; }
  /* Tagesbalken: tage = [{tag, a, s, z, o, offen?, frei?}] (alt -> neu). opts: {aria, offen:true = „geöffnet“ als Hintergrund, min: Mindest-Skala} */
  function balken(tage, opts) {
    css(); opts = opts || {};
    var mx = Math.max(opts.min || 10, Math.max.apply(null, tage.map(function (x) { return Math.max(x.a || 0, opts.offen ? (x.offen || 0) : 0); }).concat([0])));
    return el("div", { class: "lz lz-bars", role: "img", "aria-label": opts.aria || "Lernzeit je Tag" }, tage.map(function (x) {
      var p = String(x.tag).split("-"), segs = [["o", x.o], ["z", x.z], ["s", x.s]].filter(function (q) { return q[1] > 0; });
      var tip = WT[wt(x.tag)] + " " + p[2] + "." + p[1] + ".: " + (x.a ? dauer(x.a) + (x.s ? " · Schule " + dauer(x.s) : "") + (x.z ? " · Zuhause " + dauer(x.z) : "") + (x.o ? " · ohne Zuordnung " + dauer(x.o) : "") : "keine Lernzeit") +
        (opts.offen && x.offen > x.a ? " · geöffnet " + dauer(x.offen) : "") + (x.frei ? " · schulfrei" : "");
      return el("div", { class: "b" + (x.frei ? " fr" : "") + (x.a ? "" : " leer"), title: tip },
        el("div", { class: "st" }, opts.offen && x.offen > x.a ? el("i", { class: "off", style: "height:" + pct(x.offen, mx).toFixed(1) + "%" }) : null,
          segs.map(function (q, i) { return el("i", { class: q[0] + (i === 0 ? " lz-top" : ""), style: "height:" + pct(q[1], mx).toFixed(1) + "%;position:relative" }); })),
        el("span", { text: opts.labels ? opts.labels(x) : WT[wt(x.tag)] }));
    }));
  }
  /* Wochenbalken: wochen = [{label, aktiv, schule, zuhause}] */
  function wochen(wo, opts) {
    css(); opts = opts || {};
    var mx = Math.max(30, Math.max.apply(null, wo.map(function (x) { return x.aktiv || 0; }).concat([0])));
    return el("div", { class: "lz lz-bars w", role: "img", "aria-label": opts.aria || "Lernzeit je Woche" }, wo.map(function (x) {
      var s = x.schule || 0, z = x.zuhause || 0, o = Math.max(0, (x.aktiv || 0) - s - z), segs = [["o", o], ["z", z], ["s", s]].filter(function (q) { return q[1] > 0; });
      return el("div", { class: "b" + (x.aktiv ? "" : " leer"), title: x.label + ": " + dauer(x.aktiv) + (s ? " · Schule " + dauer(s) : "") + (z ? " · Zuhause " + dauer(z) : "") + (x.tage != null ? " · " + x.tage + " Lerntage" : "") },
        el("div", { class: "st" }, segs.map(function (q, i) { return el("i", { class: q[0] + (i === 0 ? " lz-top" : ""), style: "height:" + pct(q[1], mx).toFixed(1) + "%" }); })),
        el("span", { text: String(x.label).replace("vor ", "−").replace(" Wochen", " Wo.") }));
    }));
  }
  /* Anteil Schule/Zuhause als 100-%-Balken + Zahlen */
  function anteil(s, z, o, opts) {
    css(); opts = opts || {}; s = s || 0; z = z || 0; o = o || 0; var t = s + z + o;
    if (!t) return el("p", { class: "lz-rule", text: opts.leer || "Noch keine Lernzeit in diesem Zeitraum." });
    var pc = function (x) { return Math.round(100 * x / t); };
    return el("div", { class: "lz" },
      el("div", { class: "lz-split", role: "img", "aria-label": "In der Schule " + pc(s) + " Prozent, zu Hause " + pc(z) + " Prozent" },
        s ? el("i", { class: "s", style: "width:" + pct(s, t).toFixed(1) + "%" }) : null, z ? el("i", { class: "z", style: "width:" + pct(z, t).toFixed(1) + "%" }) : null, o ? el("i", { class: "o", style: "width:" + pct(o, t).toFixed(1) + "%" }) : null),
      el("div", { class: "lz-sum" },
        el("span", {}, "🏫 In der Schule ", el("b", { text: dauer(s) }), " (" + pc(s) + " %)"),
        el("span", {}, "🏠 Zuhause ", el("b", { text: dauer(z) }), " (" + pc(z) + " %)"),
        o ? el("span", { class: "muted" }, "ohne Zuordnung " + dauer(o)) : null));
  }
  function legende(opts) {
    css(); opts = opts || {};
    return el("div", { class: "lz lz-leg" }, el("span", {}, el("i", { class: "s" }), "in der Schule"), el("span", {}, el("i", { class: "z" }), "zu Hause"),
      opts.o ? el("span", {}, el("i", { class: "o" }), "ohne Zuordnung") : null, opts.offen ? el("span", {}, el("i", { class: "off" }), "geöffnet (auch Pausen)") : null);
  }
  function regel(grenze, seit) {
    var g = grenze || 13, s = /^(\d{4})-(\d{2})-(\d{2})$/.exec(seit || "");
    return "In der Schule = Schultag Mo–Fr vor " + g + " Uhr. Zuhause = ab " + g + " Uhr, Wochenende, Ferien und Feiertage." +
      (s ? " Schule/Zuhause wird seit " + s[3] + "." + s[2] + "." + s[1] + " erfasst; ältere Schultage erscheinen grau (ohne Zuordnung)." : " Schule/Zuhause wird ab jetzt erfasst; ältere Schultage erscheinen grau (ohne Zuordnung).");
  }
  /* Summen über Tage [{a,s,z,o}] */
  function summe(tage) { var r = { a: 0, s: 0, z: 0, o: 0, tage: 0 }; (tage || []).forEach(function (x) { r.a += x.a || 0; r.s += x.s || 0; r.z += x.z || 0; r.o += x.o || 0; if ((x.a || 0) >= 1) r.tage++; }); return r; }
  /* Server-Format lernzeit {tage:[t], frei:[0/1], u:{id:{a:[],s:[],z:[],o:[]}}} -> Tagesliste für einen Schüler oder Ø über mehrere */
  function tageFuer(lz, ids, schnitt) {
    if (!lz || !lz.tage) return [];
    var n = Math.max(1, schnitt ? ids.length : 1);
    return lz.tage.map(function (t, i) { var x = { tag: t, a: 0, s: 0, z: 0, o: 0, frei: lz.frei ? lz.frei[i] : 0 };
      ids.forEach(function (id) { var u = lz.u && lz.u[id]; if (!u) return; x.a += u.a[i] || 0; x.s += u.s[i] || 0; x.z += u.z[i] || 0; x.o += u.o[i] || 0; });
      if (schnitt) { x.a = x.a / n; x.s = x.s / n; x.z = x.z / n; x.o = x.o / n; }
      return x; });
  }
  root.KFLernzeit = { v: 1, balken: balken, wochen: wochen, anteil: anteil, legende: legende, regel: regel, summe: summe, tageFuer: tageFuer, dauer: dauer, css: css };
})(window);

;
/* === kf-motiv.js === */
/* KlasseFit – Motivation (KM-50, 29.11.2026, VORSCHAU – noch nicht live). Quelle: _lib/kf-motiv.js, Kopien per sync.py.
   Töne (richtig / falsch / Mission fertig), Konfetti, Maskottchen-Blase, Lernserie mit Joker (1 je Woche) und Pause an Wochenenden/Ferien
   (Sachsen-Anhalt), Tagesziel-Ring, Wochenmission aus eigenen Lücken (falsch beantwortete Aufgaben), Abzeichen je Thema, Klassenziel (Summe, nie Rangliste),
   Erinnerung 16–18 Uhr (nur mit Zustimmung; Android-App: lokale Benachrichtigung, Web: Push erst mit Server-Teil, siehe Plan).
   Nur Zusatz: liest das Ergebnis aus der Seite (.task + .b-check/.b-self → .fb.good/.ok/.bad bzw. .solved), ändert KEINE bestehenden
   Speicher-Schlüssel, keinen Fortschritt und keine Meldungen der Apps. Neue Schlüssel: kf_ton_v1 (Töne an/aus/auto) und
   kf_motiv_v1:<Kurz-Hash des Benutzers> (keine Namen im Schlüssel). Nie auf Tests/KAs (window.TEST_CFG). Lehrer-Vorschau: vorschau.js
   leitet den Speicher in den Sandkasten. Keine Namen/Codes in Texten, Logs oder Benachrichtigungen. */
(function(){
"use strict";
if(window.KFMotiv) return;
var TEST = !!window.TEST_CFG || !!document.querySelector("[data-kf-test]");
var LOKAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
function j(k){ try{ return JSON.parse(localStorage.getItem(k) || "null"); }catch(e){ return null; } }
function js(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
function fnv(s){ var h = 2166136261; for(var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); }
var SESS = j("tfgs_portal_v1");
var UID = SESS && SESS.benutzer ? fnv(String(SESS.benutzer).toLowerCase()) : "gast";
var KEY = "kf_motiv_v1:" + UID, TON = "kf_ton_v1";
var LEHRER = !!(SESS && SESS.rolle === "lehrer") && !(window.TFGS_VORSCHAU && window.TFGS_VORSCHAU.an);
var ORDNER = (function(){ var p = location.pathname.split("/").filter(Boolean); if(p.length && /\.html?$/.test(p[p.length-1])) p.pop(); return p[p.length-1] || ""; })();

/* ---------- Kalender: Tage, ISO-Woche, Ferien/Feiertage Sachsen-Anhalt ---------- */
function p2(n){ return ("0" + n).slice(-2); }
function ymd(d){ return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
function dat(s){ var a = s.split("-"); return new Date(+a[0], +a[1] - 1, +a[2], 12); }
function plus(s, n){ var d = dat(s); d.setDate(d.getDate() + n); return ymd(d); }
function woche(s){ var d = dat(s), t = (d.getDay() + 6) % 7; d.setDate(d.getDate() - t + 3); var j1 = new Date(d.getFullYear(), 0, 4, 12);
  return d.getFullYear() + "-W" + p2(1 + Math.round(((d - j1) / 864e5 - 3 + ((j1.getDay() + 6) % 7)) / 7)); }
/* Ferienregelung LSA (RdErl. MB, Ferienregelung 2024/25–2029/30); erster und letzter Ferientag */
var FERIEN = [["2025-10-13","2025-10-25"],["2025-12-22","2026-01-05"],["2026-01-31","2026-02-06"],["2026-03-30","2026-04-04"],["2026-05-26","2026-05-29"],
  ["2026-07-04","2026-08-14"],["2026-10-19","2026-10-30"],["2026-12-21","2027-01-02"],["2027-02-01","2027-02-06"],["2027-03-22","2027-03-27"],
  ["2027-05-15","2027-05-22"],["2027-07-10","2027-08-20"],["2027-10-18","2027-10-23"],["2027-12-20","2027-12-31"]];
var OSTERN = {};
function ostern(y){ if(OSTERN[y]) return OSTERN[y]; var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
  g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
  mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return (OSTERN[y] = ymd(new Date(y, mo - 1, da, 12))); }
function feiertag(s){ var md = s.slice(5), y = +s.slice(0, 4);
  if(["01-01","01-06","05-01","10-03","10-31","12-25","12-26"].indexOf(md) >= 0) return true;
  var o = ostern(y); return [-2, 1, 39, 50].some(function(n){ return plus(o, n) === s; }); }
function ferien(s){ return FERIEN.some(function(f){ return s >= f[0] && s <= f[1]; }) || feiertag(s); }
function wochenende(s){ var t = dat(s).getDay(); return t === 0 || t === 6; }
function schultag(s){ return !wochenende(s) && !ferien(s); }

/* ---------- Speicher ---------- */
function laden(){ var s = j(KEY) || {}; s.v = 1; s.tage = s.tage || {}; s.abz = s.abz || {}; s.fehl = s.fehl || {};
  s.ein = s.ein || {}; if(s.ein.we == null) s.ein.we = true; if(s.ein.ferien == null) s.ein.ferien = true; if(!s.ein.ziel) s.ein.ziel = 3; return s; }
var ST = laden();
function speichern(){ js(KEY, ST); }
function heute(){ return ymd(new Date()); }

/* ---------- Lernserie: Lerntag = mind. 1 gelöste Aufgabe. Pause (zählt nicht, bricht nicht): Wochenende/Ferien, wenn eingeschaltet.
   Verpasster Tag: 1 Joker je ISO-Woche wird automatisch benutzt. Heute noch nichts = Serie läuft weiter („gefährdet“). ---------- */
function serie(tage, ein, h){
  var erste = Object.keys(tage).filter(function(k){ return tage[k] > 0; }).sort()[0];
  var r = {n:0, heute:(tage[h] || 0) > 0, joker:{}, pause:false};
  if(!erste) return r;
  var d = r.heute ? h : plus(h, -1), offen = {};   /* offen: Joker, die erst zählen, wenn davor wieder ein Lerntag kommt */
  for(var i = 0; i < 800 && d >= erste; i++, d = plus(d, -1)){
    if((tage[d] || 0) > 0){ r.n++; Object.keys(offen).forEach(function(w){ r.joker[w] = offen[w]; }); offen = {}; continue; }
    if((ein.we && wochenende(d)) || (ein.ferien && ferien(d))) continue;
    var w = woche(d); if(!r.joker[w] && !offen[w]){ offen[w] = d; continue; }
    break;
  }
  r.jokerWoche = !!r.joker[woche(h)];
  r.pause = !r.heute && ((ein.we && wochenende(h)) || (ein.ferien && ferien(h)));
  return r;
}
function zielJe(){ var z = ST.ein.ziel; return !!ST.abz["tagesziel:1"] || Object.keys(ST.tage).some(function(d){ return ST.tage[d] >= z; }); }
function stand(){ var h = heute(), s = serie(ST.tage, ST.ein, h); s.tag = ST.tage[h] || 0; s.ziel = ST.ein.ziel; s.best = Math.max(ST.best || 0, s.n); return s; }

/* ---------- Töne (WebAudio, selbst erzeugt, keine Dateien) ---------- */
function tonModus(){ try{ var v = localStorage.getItem(TON); return v === "an" || v === "aus" ? v : "auto"; }catch(e){ return "auto"; } }
function unterricht(){ var d = new Date(), h = d.getHours() + d.getMinutes() / 60; return schultag(ymd(d)) && h >= 7.5 && h < 13; }
function tonAn(){ if(TEST) return false; var m = tonModus(); return m === "an" || (m === "auto" && !unterricht()); }
var AC = null, MASTER = null;
function ctx(){ var C = window.AudioContext || window.webkitAudioContext; if(!C) return null;
  if(!AC){ try{ AC = new C(); MASTER = AC.createGain(); MASTER.gain.value = 0.9; MASTER.connect(AC.destination); }catch(e){ AC = null; return null; } }
  if(AC.state === "suspended" && AC.resume) AC.resume(); return AC; }
function note(c, f, t0, dur, typ, vol){ var o = c.createOscillator(), g = c.createGain(); o.type = typ || "sine"; o.frequency.setValueAtTime(f, t0);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(MASTER); o.start(t0); o.stop(t0 + dur + 0.05); }
var KLANG = {
  richtig: function(c, t){ note(c, 659.25, t, 0.22, "sine", 0.16); note(c, 987.77, t + 0.085, 0.42, "sine", 0.15); note(c, 1975.5, t + 0.085, 0.25, "sine", 0.02); },
  falsch: function(c, t){ note(c, 392.0, t, 0.2, "triangle", 0.07); note(c, 349.23, t + 0.13, 0.32, "triangle", 0.06); },
  fertig: function(c, t){ [523.25, 659.25, 783.99, 1046.5].forEach(function(f, i){ note(c, f, t + i * 0.1, 0.35, "sine", 0.13); note(c, f * 2, t + i * 0.1, 0.2, "sine", 0.015); });
    [523.25, 659.25, 783.99].forEach(function(f){ note(c, f, t + 0.45, 0.9, "sine", 0.06); }); }
};
var letzterKlang = {};
function spiel(name){ if(!tonAn()) return false; var c = ctx(); if(!c) return false; var now = Date.now(); if(letzterKlang[name] && now - letzterKlang[name] < 250) return false; letzterKlang[name] = now;
  try{ KLANG[name](c, c.currentTime + 0.02); window.__kfMotivKlang = (window.__kfMotivKlang || []).concat([name]); return true; }catch(e){ return false; } }

/* ---------- Konfetti (aus bei „Bewegung reduzieren“) ---------- */
function ruhig(){ try{ return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } }
function konfetti(){ if(TEST || ruhig()) return false;
  var cv = document.createElement("canvas"), W = innerWidth, H = innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.setAttribute("aria-hidden", "true"); cv.className = "kfm-konfetti";
  document.body.appendChild(cv); var g = cv.getContext("2d"); if(!g){ cv.remove(); return false; } g.scale(dpr, dpr);
  var F = ["#1FA34A","#6CC24A","#ffd43b","#ff8787","#74c0fc","#b197fc","#ffa94d"], P = [];
  for(var i = 0; i < 130; i++) P.push({x:W / 2 + (Math.random() - .5) * W * .3, y:H * .35, vx:(Math.random() - .5) * 11, vy:-Math.random() * 11 - 3, r:Math.random() * 6.28, vr:(Math.random() - .5) * .3, w:5 + Math.random() * 6, h:3 + Math.random() * 5, c:F[i % F.length]});
  var t0 = performance.now();
  (function step(t){ var dt = t - t0; g.clearRect(0, 0, W, H);
    P.forEach(function(p){ p.vy += 0.28; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - dt / 2200); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); });
    if(dt < 2200) requestAnimationFrame(step); else cv.remove(); })(t0);
  return true; }

/* ---------- Maskottchen „KF-Bot“ (Paulius 30.11.2026: final). Zustände: neutral, freude (Erfolg), mut (ermutigt), erinnerung ---------- */
function stern(x, y, r, f){ return '<path d="M'+x+' '+(y-r)+' Q'+(x+r*.22)+' '+(y-r*.22)+' '+(x+r)+' '+y+' Q'+(x+r*.22)+' '+(y+r*.22)+' '+x+' '+(y+r)+' Q'+(x-r*.22)+' '+(y+r*.22)+' '+(x-r)+' '+y+' Q'+(x-r*.22)+' '+(y-r*.22)+' '+x+' '+(y-r)+'Z" fill="'+f+'"/>'; }
function kfBotSvg(st, gr, ohneMarke){ gr = gr || 56; var W = "#fff", aug, mund, extra = "";
  if(st === "freude"){ aug = stern(24, 34, 5.2, W) + stern(40, 34, 5.2, W); mund = '<path d="M25.5 40.5 Q32 48 38.5 40.5 Z" fill="'+W+'"/>';
    extra = stern(55, 13, 3.6, "#ffd43b") + stern(59.5, 21, 2, "#ffd43b") + stern(6, 47, 2.6, "#ffd43b"); }
  else if(st === "mut"){ aug = '<rect x="21.5" y="29" width="5" height="10" rx="2.5" fill="'+W+'"/><path d="M36 35 Q40 30 44 35" stroke="'+W+'" stroke-width="2.8" fill="none" stroke-linecap="round"/>';
    mund = '<path d="M26.5 41 Q32 45.5 37.5 41" stroke="'+W+'" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    extra = '<path d="M50 48 h6 a2 2 0 0 1 0 4 h-1 a2 2 0 0 1 0 4 h-4 a2 2 0 0 1 -2 -2 v-4 a2 2 0 0 1 1 -2 z" fill="#ffd43b"/><rect x="51.5" y="42" width="3" height="7" rx="1.5" fill="#ffd43b"/>'; }
  else if(st === "erinnerung"){ aug = '<rect x="22" y="28" width="5" height="9" rx="2.5" fill="'+W+'"/><rect x="38" y="28" width="5" height="9" rx="2.5" fill="'+W+'"/>';
    mund = '<ellipse cx="32" cy="42.5" rx="2.6" ry="2.2" fill="'+W+'"/>';
    extra = '<g transform="rotate(-14 9 13)"><path d="M4 17 Q4 9 9 8 Q14 9 14 17 L15.5 18.5 H2.5 Z" fill="#ffd43b"/><circle cx="9" cy="20" r="1.6" fill="#ffd43b"/><rect x="8.2" y="5.6" width="1.6" height="2.6" rx=".8" fill="#ffd43b"/></g>'; }
  else { aug = '<rect x="21.5" y="29" width="5" height="10" rx="2.5" fill="'+W+'"/><rect x="37.5" y="29" width="5" height="10" rx="2.5" fill="'+W+'"/>';
    mund = '<path d="M26.5 41 Q32 45.5 37.5 41" stroke="'+W+'" stroke-width="2.6" fill="none" stroke-linecap="round"/>'; }
  return '<svg viewBox="0 0 64 64" width="'+gr+'" height="'+gr+'" aria-hidden="true" class="kfm-bot"'+(ohneMarke ? '' : ' data-kf-figur="'+st+'"')+'><defs><linearGradient id="kfmG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6CC24A"/><stop offset="1" stop-color="#1FA34A"/></linearGradient></defs>'
    + '<g fill="#1FA34A"><rect x="26.5" y="5" width="3" height="4" rx=".8"/><rect x="31" y="2.5" width="3" height="6.5" rx=".8"/><rect x="35.5" y="0" width="3" height="9" rx=".8"/></g><rect x="31" y="8.5" width="2" height="5" fill="#1FA34A"/>'
    + '<rect x="8" y="13" width="48" height="42" rx="15" fill="url(#kfmG)"/><rect x="13" y="20.5" width="38" height="27" rx="10" fill="#14211a"/>'
    + '<path d="M17 25 Q18.5 22.5 22 22.5 H30" stroke="#fff" stroke-opacity=".22" stroke-width="2" fill="none" stroke-linecap="round"/>'
    + '<path d="M26 57 Q32 61.5 38 57 L36.5 60.5 Q32 63 27.5 60.5 Z" fill="#1FA34A"/><circle cx="32" cy="57.6" r="1.6" fill="#6CC24A"/>'
    + aug + mund + extra + '</svg>'; }
/* ---------- Eigene Figur (30.11.2026): einzelne, serverseitig freigeschaltete Konten dürfen statt KF-Bot eine eigene Figur wählen.
   Welche Figuren, ihre Beschriftungen und Bilder kommen NUR vom Server (POST /api/gas/kfmaske mit der Portal-Sitzung); im Code steht keine Figur.
   Alle anderen Konten: höchstens alle 24 h eine kleine info-Anfrage (Antwort an:false), sonst bleibt alles wie bisher (KF-Bot).
   Neuer Schlüssel kf_maske_v1:<Kurz-Hash> (Wahl + Bild der Wahl als data:-URL, nur auf diesem Gerät). Jede KF-Bot-Grafik trägt data-kf-figur="<Pose>";
   ist eine eigene Figur gewählt, werden diese Grafiken (auch fremde, z. B. „Mein Weg“) durch das Bild ersetzt; zurück zu KF-Bot stellt sie wieder her. ---------- */
var MASKE_API = window.KF_MASKE_API || "/api/gas/kfmaske", MKEY = "kf_maske_v1:" + UID;
var MZ = (function(){ var z = j(MKEY); return z && typeof z === "object" ? z : null; })(), MOBS = null, MT2 = null, MTHUMB = {};
function mDarf(){ return !!(SESS && SESS.token && SESS.benutzer) && !LEHRER && !(window.TFGS_VORSCHAU && window.TFGS_VORSCHAU.an); }
function mAktiv(){ return mDarf() && !!(MZ && MZ.an && MZ.wahl && MZ.wahl !== "kf" && MZ.bild && MZ.bild.id === MZ.wahl && /^data:image\/(webp|png);base64,/.test(MZ.bild.src || "")); }
function mImg(st, gr){ gr = gr || 56; return '<span class="kf-figur kf-figur-'+esc(st)+'" data-kf-figur="'+esc(st)+'" data-gr="'+gr+'" style="width:'+gr+'px;height:'+gr+'px" aria-hidden="true"><img src="'+esc(MZ.bild.src)+'" alt="" width="'+gr+'" height="'+gr+'" draggable="false"></span>'; }
function maskSvg(st, gr){ return mAktiv() ? mImg(st, gr) : kfBotSvg(st, gr); }
function mCss(){ if(document.getElementById("kfFigurCss")) return; var s = document.createElement("style"); s.id = "kfFigurCss";
  s.textContent = ".kf-figur{position:relative;display:inline-block;flex:none;vertical-align:middle;line-height:0}.thway-bot .kf-figur{display:block}.kf-figur img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 1px 1px #0003)}"
    + ".kf-figur::after{position:absolute;right:-6%;top:-8%;font-size:max(10px,38%);line-height:1}.kf-figur-freude::after{content:'\u2728'}.kf-figur-mut::after{content:'\uD83D\uDCAA'}.kf-figur-erinnerung::after{content:'\uD83D\uDD14'}"
    + ".kfm-figur{border:0;margin:.4rem 0 0;padding:0}.kfm-figur legend{font-weight:700;margin-bottom:.3rem}.kfm-figur-w{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:.45rem}"
    + ".kfm-figur label{display:flex!important;flex-direction:column;align-items:center;gap:.2rem;margin:0!important;padding:.45rem .3rem;border:2px solid #dee2e6;border-radius:12px;cursor:pointer;text-align:center;font-size:.85rem;min-height:44px;background:#fff}"
    + ".kfm-figur label:has(input:checked){border-color:#1FA34A;background:#ebfbee}.kfm-figur input{position:absolute;opacity:0;pointer-events:none}.kfm-figur input:focus-visible+span{outline:3px solid #1971c2;outline-offset:2px}"
    + ".kfm-figur .kfm-th{display:block;width:48px;height:48px}.kfm-figur .kfm-th img{width:48px;height:48px;object-fit:contain}";
  document.head.appendChild(s); }
function mOrig(el){ var st = el.getAttribute("data-kf-figur") || "neutral", gr = +el.getAttribute("width") || +el.getAttribute("data-gr") || 48; return {st:st, gr:gr}; }
function mTausch(){ if(!mAktiv()) return; mCss();
  Array.prototype.forEach.call(document.querySelectorAll("svg[data-kf-figur]"), function(svg){ var o = mOrig(svg), t = document.createElement("span"); t.innerHTML = mImg(o.st, o.gr);
    var n = t.firstChild; n.__kfOrig = svg; if(svg.getAttribute("class")) n.className += " " + svg.getAttribute("class").replace(/kfm-bot/, ""); svg.parentNode.replaceChild(n, svg); });
  Array.prototype.forEach.call(document.querySelectorAll("span.kf-figur img"), function(im){ if(im.getAttribute("src") !== MZ.bild.src) im.setAttribute("src", MZ.bild.src); }); }
function mZurueck(){ Array.prototype.forEach.call(document.querySelectorAll("span.kf-figur"), function(s){ if(s.closest && s.closest(".kfm-figur")) return;
  var o = s.__kfOrig; if(!o){ var t = document.createElement("span"); t.innerHTML = kfBotSvg(s.getAttribute("data-kf-figur") || "neutral", +s.getAttribute("data-gr") || 48); o = t.firstChild; }
  s.parentNode.replaceChild(o, s); }); }
function mAnwenden(){ if(mAktiv()){ mTausch(); if(!MOBS && window.MutationObserver && document.body){ MOBS = new MutationObserver(function(){ if(MT2) return; MT2 = setTimeout(function(){ MT2 = null; mTausch(); }, 20); }); MOBS.observe(document.body, {childList:true, subtree:true}); } }
  else { if(MOBS){ MOBS.disconnect(); MOBS = null; } mZurueck(); } }
function mPost(o){ o.token = SESS.token; return fetch(MASKE_API, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(o), credentials:"same-origin", cache:"no-store"}); }
function mBild(id){ return mPost({action:"bild", vid:id}).then(function(r){ if(!r.ok || !/^image\/(webp|png)/.test(r.headers.get("content-type") || "")) throw new Error("bild"); return r.blob(); })
  .then(function(b){ return new Promise(function(res, rej){ var f = new FileReader(); f.onload = function(){ res(String(f.result).replace(/^data:image\/(webp|png)[^;,]*;/, "data:image/$1;")); }; f.onerror = rej; f.readAsDataURL(b); }); }); }
function mSpeichern(){ try{ localStorage.setItem(MKEY, JSON.stringify(MZ)); }catch(e){ try{ var k = {}; for(var x in MZ) k[x] = MZ[x]; delete k.bild; localStorage.setItem(MKEY, JSON.stringify(k)); }catch(e2){} } }
function mLaden(neu){ if(!mDarf() || !window.fetch) return Promise.resolve(null);
  if(!neu && MZ && MZ.t && Date.now() - MZ.t < (MZ.an ? 6 : 24) * 36e5 && (!MZ.an || MZ.wahl === "kf" || mAktiv())) return Promise.resolve(MZ);
  return mPost({action:"info"}).then(function(r){ return r.json().catch(function(){ return {ok:false}; }); }).then(function(i){
    if(!i || !i.ok){ if(i && i.relogin){ MZ = null; try{ localStorage.removeItem(MKEY); }catch(e){} }
      else { MZ = {t:Date.now() - 18 * 36e5, an:false, wahl:"kf", opts:[], bild:null}; mSpeichern(); }   /* Server ohne Funktion/Fehler: 6 h nicht erneut fragen */
      mAnwenden(); return null; }
    var alt = MZ && MZ.bild || null; MZ = {t:Date.now(), an:!!i.an, wahl:i.an ? String(i.wahl || "kf") : "kf", opts:i.an && Array.isArray(i.opts) ? i.opts.slice(0, 8) : [], bild:i.an ? alt : null};
    if(MZ.an && MZ.wahl !== "kf" && !(alt && alt.id === MZ.wahl)) return mBild(MZ.wahl).then(function(src){ MZ.bild = {id:MZ.wahl, src:src}; mSpeichern(); mAnwenden(); return MZ; });
    mSpeichern(); mAnwenden(); return MZ; }).catch(function(){ return null; }); }
function mWaehlen(id){ return mPost({action:"waehlen", wahl:id}).then(function(r){ return r.json(); }).then(function(r){ if(!r || !r.ok) throw new Error("wahl");
    if(id === "kf"){ MZ.wahl = "kf"; mSpeichern(); mAnwenden(); return true; }
    var fertig = function(src){ MZ.wahl = id; MZ.bild = {id:id, src:src}; mSpeichern(); mAnwenden(); return true; };
    return MTHUMB[id] ? fertig(MTHUMB[id]) : mBild(id).then(fertig); }); }
function mWahlHtml(){ if(!mDarf() || !MZ || !MZ.an || !MZ.opts || !MZ.opts.length) return "";
  var w = MZ.wahl || "kf", o = [{id:"kf", label:"KF-Bot"}].concat(MZ.opts);
  return '<fieldset class="kfm-figur"><legend>Deine Figur</legend><div class="kfm-figur-w">' + o.map(function(x){ var id = String(x.id).replace(/[^a-z0-9]/g, "");
    var th = id === "kf" ? kfBotSvg("neutral", 48, true) : (MTHUMB[id] ? '<img src="'+esc(MTHUMB[id])+'" alt="">' : (MZ.bild && MZ.bild.id === id ? '<img src="'+esc(MZ.bild.src)+'" alt="">' : ""));
    return '<label><input type="radio" name="kfmFigur" data-e="figur" value="'+id+'"'+(w === id ? " checked" : "")+'><span class="kfm-th" data-th="'+id+'">'+th+'</span><span>'+esc(x.label)+'</span></label>'; }).join("")
    + '</div><p class="kfm-mut" id="kfmFigurInfo" aria-live="polite">Nur für dich sichtbar.</p></fieldset>'; }
function mThumbs(p){ if(!MZ || !MZ.opts) return; MZ.opts.forEach(function(x){ var id = String(x.id).replace(/[^a-z0-9]/g, ""), slot = p.querySelector('.kfm-th[data-th="'+id+'"]'); if(!slot || slot.firstChild) return;
  (MTHUMB[id] ? Promise.resolve(MTHUMB[id]) : mBild(id).then(function(src){ MTHUMB[id] = src; return src; })).then(function(src){ if(!slot.firstChild) slot.innerHTML = '<img src="'+esc(src)+'" alt="">'; }).catch(function(){}); }); }
var SPR = {
  erfolg:["Richtig! 💪","Stark gelöst!","Genau so!","Super – weiter so!","Klasse gemacht!","Sauber gerechnet!"],
  fehler:["Fast! Schau dir den Tipp an. 💡","Fehler gehören zum Lernen – nochmal?","Kein Problem – prüf deinen Rechenweg.","Du schaffst das! Versuch’s nochmal.","Ruhig bleiben – Schritt für Schritt."]
};
function zufall(a){ return a[Math.floor(Math.random() * a.length)]; }
/* ---------- Meldungen (Paulius 30.11. 06:38): EINE Warteschlange für KF-Bot-Blase, Level-Aufstieg (kf-feier), Abzeichen-/App-Hinweise
   (toast() der Apps). Nacheinander, kurz, nie über Eingabe/Knöpfen der gerade bearbeiteten Aufgabe: oben unter dem Kopf, sonst unten über der
   Leiste – je nachdem, wo weniger von der Aufgabe verdeckt wird. „Bewegung reduzieren“: ohne Hüpfen/Gleiten. ---------- */
var MQ = [], MCUR = null, MT = null, AKT = {k:"", t:0};
function poseVon(art, text){ if(art === "fehler") return "mut"; if(art === "lob" || art === "gross" || art === "level" || art === "info") return "freude";
  return /^\s*(🏅|🎉|⭐|☀️|🎯|🏆|🔥|✅|🧩|💪|👏|🌟)/.test(text) ? "freude" : "neutral"; }
function melde(text, art, opt){ if(TEST) return false; text = String(text == null ? "" : text).trim(); if(!text) return false; art = art || "app";
  if((MCUR && MCUR.text === text) || MQ.some(function(m){ return m.text === text; })) return false;
  if(art === "lob" && (MCUR || MQ.length)) return false;                     /* allgemeines Lob nur, wenn sonst nichts ansteht */
  MQ = MQ.filter(function(m){ return m.art !== "lob"; });
  var m = {text:text, art:art, pose:(opt && opt.pose) || poseVon(art, text), dauer:art === "lob" ? 1500 : art === "fehler" ? 2000 : 2300};
  MQ.push(m); if(MQ.length > 4) MQ.splice(0, MQ.length - 4);
  if(!MCUR) naechste(); return true; }
function blase(st, text){ melde(text, st === "mut" ? "fehler" : "lob", {pose:st}); }
function sichtbar(r){ return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; }
function kopfUnten(){ var h = document.querySelector("#app header.top, header.top, #app .top, .kfa-top, #app > header, body > header"), u = 0;
  if(h){ var r = h.getBoundingClientRect(); if(sichtbar(r)) u = r.bottom; } var e = document.getElementById("kfmHud"); if(e && e.className === "kfm-oben") u = Math.max(u, e.getBoundingClientRect().bottom);
  return Math.min(Math.max(u, 0), innerHeight * 0.4); }
function leisteOben(){ var o = innerHeight; Array.prototype.forEach.call(document.querySelectorAll(".ap-nav, .kfa-nav, nav.bnav, .bottom-nav, #selbNav"), function(n){
  var r = n.getBoundingClientRect(), cs = getComputedStyle(n); if(sichtbar(r) && cs.position === "fixed" && r.bottom >= innerHeight - 2) o = Math.min(o, r.top); }); return o; }
function aktiveAufgabe(){ var el = AKT.k && Date.now() - AKT.t < 20000 ? finde(AKT.k) : null; if(el) return el;
  var f = document.activeElement; return f && f.closest ? f.closest(".task") : null; }
function flaechen(el){ if(!el) return {s:[], a:null}; var s = [];
  Array.prototype.forEach.call(el.querySelectorAll("input, textarea, select, button, [contenteditable=true], .b-check, .b-self"), function(x){ var r = x.getBoundingClientRect(); if(sichtbar(r)) s.push(r); });
  var a = el.getBoundingClientRect(); return {s:s, a:sichtbar(a) ? a : null}; }
function ueber(r, q, m){ m = m || 6; var w = Math.min(r.right, q.right + m) - Math.max(r.left, q.left - m), h = Math.min(r.bottom, q.bottom + m) - Math.max(r.top, q.top - m); return w > 0 && h > 0 ? w * h : 0; }
function platz(b){ var fl = flaechen(aktiveAufgabe()), oben = kopfUnten() + 8, unten = innerHeight - leisteOben() + 8, best = null;
  [["top", oben], ["bottom", unten]].forEach(function(c){ b.style.top = c[0] === "top" ? c[1] + "px" : "auto"; b.style.bottom = c[0] === "bottom" ? c[1] + "px" : "auto";
    var r = b.getBoundingClientRect(), k = 0; fl.s.forEach(function(q){ k += ueber(r, q) * 100; }); if(fl.a) k += ueber(r, fl.a, 0);
    if(!best || k < best.k) best = {c:c, k:k}; });
  b.style.top = best.c[0] === "top" ? best.c[1] + "px" : "auto"; b.style.bottom = best.c[0] === "bottom" ? best.c[1] + "px" : "auto"; b.setAttribute("data-ort", best.c[0]); b.setAttribute("data-deckt", best.k ? "1" : "0"); }
function naechste(){ clearTimeout(MT); var m = MQ.shift(); MCUR = m || null; var b = document.getElementById("kfmBlase");
  if(!m){ if(b) b.className = ""; return; } css();
  if(!b){ b = document.createElement("div"); b.id = "kfmBlase"; b.setAttribute("role", "status"); b.setAttribute("aria-live", "polite"); document.body.appendChild(b); }
  b.innerHTML = '<span class="kfm-mask kfm-'+m.pose+'">'+maskSvg(m.pose, 40)+'</span><span class="kfm-txt">'+esc(m.text)+'</span>';
  b.className = "mess"; platz(b); void b.offsetWidth; b.className = "show" + (ruhig() ? " ruhig" : "");
  window.__kfmMeldungen = (window.__kfmMeldungen || []).concat([{text:m.text, art:m.art, ort:b.getAttribute("data-ort"), deckt:b.getAttribute("data-deckt")}]);
  MT = setTimeout(function(){ b.className = ruhig() ? "ruhig" : ""; MCUR = null; MT = setTimeout(naechste, MQ.length ? 200 : 0); }, m.dauer); }
if(window.addEventListener) window.addEventListener("scroll", function(){ var b = document.getElementById("kfmBlase"); if(b && MCUR && /show/.test(b.className)) platz(b); }, {passive:true});

/* ---------- Abzeichen ---------- */
function abzeichen(id, i, name){ if(ST.abz[id]) return false; ST.abz[id] = {t:Date.now(), i:i, n:String(name).slice(0, 80)}; return true; }
function serienAbz(n){ [[3,"🔥","3 Tage Lernserie"],[7,"⚡","7 Tage Lernserie"],[14,"🌟","14 Tage Lernserie"],[30,"🏆","30 Tage Lernserie"]].forEach(function(x){ if(n >= x[0]) abzeichen("serie:" + x[0], x[1], x[2]); }); }

/* ---------- Wochenmission „Lücken schließen“: 3 Aufgaben, die du diese oder letzte Woche falsch hattest ---------- */
function mission(){ var wk = woche(heute());
  if(!ST.wm || ST.wm.wk !== wk) ST.wm = {wk:wk, ids:[], zu:[]};
  var grenze = Date.now() - 21 * 864e5;
  Object.keys(ST.fehl).sort(function(a, b){ return ST.fehl[a].t - ST.fehl[b].t; }).forEach(function(k){
    var f = ST.fehl[k]; if(ST.wm.ids.length >= 3 || ST.wm.ids.indexOf(k) >= 0 || f.zu || f.t < grenze) return; ST.wm.ids.push(k); });
  return ST.wm; }
function aufraeumen(){ var g = Date.now() - 60 * 864e5; Object.keys(ST.fehl).forEach(function(k){ if(ST.fehl[k].t < g) delete ST.fehl[k]; });
  var ks = Object.keys(ST.tage).sort(); if(ks.length > 400) ks.slice(0, ks.length - 400).forEach(function(k){ delete ST.tage[k]; }); }

/* ---------- Ereignisse ---------- */
function naechstesZiel(){ var s = stand(); return s; }
function erfolg(info){ info = info || {}; var h = heute(), vor = stand(), neuTag = !ST.tage[h];
  ST.tage[h] = (ST.tage[h] || 0) + 1; var s = stand(); ST.best = s.best;
  var msg = zufall(SPR.erfolg), st2 = "freude", gross = false;
  if(info.key && ST.fehl[info.key] && !ST.fehl[info.key].zu){ ST.fehl[info.key].zu = Date.now(); var wm = mission();
    if(wm.ids.indexOf(info.key) >= 0 && wm.zu.indexOf(info.key) < 0){ wm.zu.push(info.key); msg = "🧩 Lücke geschlossen (" + wm.zu.length + "/3)!";
      if(wm.zu.length >= Math.min(3, wm.ids.length) && wm.ids.length >= 3 && abzeichen("woche:" + wm.wk, "🧩", "Wochenmission " + wm.wk.slice(5) + " geschafft")){ msg = "🧩 Wochenmission geschafft!"; gross = true; } }
    var nz = Object.keys(ST.fehl).filter(function(k){ return ST.fehl[k].zu; }).length;
    [[1,"Erste Lücke geschlossen"],[10,"10 Lücken geschlossen"],[25,"25 Lücken geschlossen"]].forEach(function(x){ if(nz >= x[0]) abzeichen("luecke:" + x[0], "🧩", x[1]); }); }
  if(neuTag && s.n > vor.n){ msg = s.n > 1 ? "🔥 " + s.n + " Tage Lernserie!" : "🔥 Deine Lernserie startet!"; serienAbz(s.n); }
  if(ST.tage[h] === ST.ein.ziel){ msg = "🎯 Tagesziel geschafft!"; gross = true; abzeichen("tagesziel:1", "🎯", "Erstes Tagesziel geschafft"); }
  if(info.fertig){ var tn = info.fertig; if(abzeichen("thema:" + tn.id, "🏅", tn.name || "Thema geschafft")){ msg = "🏅 " + (tn.name ? tn.name + " – alles gelöst!" : "Thema geschafft!"); gross = true; } }
  aufraeumen(); speichern();
  try{ if(!TEST && !ruhig() && navigator && typeof navigator.vibrate === "function") navigator.vibrate(gross ? 20 : 10); }catch(e){} if(gross){ spiel("fertig"); konfetti(); } else spiel("richtig");
  melde(msg, gross ? "gross" : (SPR.erfolg.indexOf(msg) >= 0 ? "lob" : "info"), {pose:"freude"}); hud(); alteSerieBald(); nativ(); return {msg:msg, gross:gross}; }
function fehler(info){ info = info || {}; if(info.key && !ST.fehl[info.key]){ ST.fehl[info.key] = {t:Date.now(), l:String(info.label || "").slice(0, 80), u:info.url || ""}; mission(); speichern(); }
  spiel("falsch"); blase("mut", zufall(SPR.fehler)); }

/* ---------- Erkennung in Selbstarbeit/Missionen: Klick auf Prüfen / „Im Heft erledigt“ ---------- */
function gut(el){ if(!el) return false; if(el.classList.contains("solved")) return true; var fb = el.querySelector(".fb"); return !!(fb && (fb.classList.contains("good") || fb.classList.contains("ok"))); }
function schlecht(el){ var fb = el && el.querySelector(".fb"); return !!(fb && fb.classList.contains("bad")); }
function keyOf(el){ return el.getAttribute("data-k") || el.getAttribute("data-id") || ""; }
function finde(k){ var all = document.querySelectorAll(".task"); for(var i = 0; i < all.length; i++) if(keyOf(all[i]) === k) return all[i]; return null; }
function label(el){ var t = el.querySelector(".tid") || el.querySelector("header"); var h1 = document.querySelector("#app h1, main h1");
  return ((h1 ? h1.textContent.trim() + " · " : "") + (t ? t.textContent.replace(/\s+/g, " ").trim() : "")).slice(0, 80); }
function themaFertig(){ var ts = Array.prototype.filter.call(document.querySelectorAll("#app .task, main .task"), function(e){ return e.offsetParent !== null; });
  if(ts.length < 3 || !ts.every(gut)) return null; var h1 = document.querySelector("#app h1, main h1");
  return {id:ORDNER + (location.hash || "#"), name:h1 ? h1.textContent.replace(/\s+/g, " ").trim().slice(0, 60) : ""}; }
if(!TEST) document.addEventListener("click", function(ev){
  var b = ev.target && ev.target.closest && ev.target.closest(".b-check, .b-self"); if(!b) return;
  var el = b.closest(".task"); if(!el) return; var k = keyOf(el); if(!k) return; AKT = {k:k, t:Date.now()};
  var vorher = gut(el), fbVor = (el.querySelector(".fb") || {}).className || "";
  setTimeout(function(){ var e2 = finde(k) || el, gk = ORDNER + ":" + k;
    if(gut(e2) && !vorher) erfolg({key:gk, fertig:themaFertig()});
    else if(!gut(e2) && schlecht(e2)) fehler({key:gk, label:label(e2), url:location.pathname.split("/").slice(-2).join("/") + (location.hash || "")});
    hud(); }, 140);
}, true);

/* ---------- Erinnerung 16–18 Uhr (nur mit Zustimmung) ---------- */
var ERINN_TEXTE = ["🔥 Deine Lernserie wartet – eine Aufgabe reicht schon.","Kurz üben? Dein Tagesziel ist schnell geschafft. 🎯","Heute schon gelernt? 5 Minuten halten deine Serie am Leben."];
function nativ(){ var N = window.KlasseFitNative; if(!N || typeof N.erinnerung !== "function") return false;
  try{ N.erinnerung(JSON.stringify({an:!!ST.ein.erinn, von:"16:00", bis:"18:00", heuteGelernt:(ST.tage[heute()] || 0) > 0, tag:heute(),
    pause:{wochenende:!!ST.ein.we, ferien:!!ST.ein.ferien}, ferien:FERIEN, titel:"KlasseFit", texte:ERINN_TEXTE})); return true; }catch(e){ return false; } }
function appBruecke(){ var N = window.KlasseFitNative; return !!(N && typeof N.erinnerung === "function"); }
/* Paulius 30.11.2026: Erinnerungen vorerst NUR über die Android-App (lokale Benachrichtigung). Im Browser kein Push, keine Erlaubnis-Abfrage. */
function erinnerungSetzen(an){ if(!appBruecke()){ ST.ein.erinn = false; speichern(); return Promise.resolve("nur-app"); }
  ST.ein.erinn = !!an; speichern(); nativ(); return Promise.resolve(an ? "app" : "aus"); }

/* ---------- Klassenziel (nur Summe der Klasse, nie Namen/Rangliste). Server-Teil fehlt noch: ohne Daten unsichtbar. ---------- */
var KLZ = null;
function klassenziel(cb){ if(KLZ) return cb(KLZ);
  if(LOKAL && /[?&]kfmotivdemo/.test(location.search)){ KLZ = {klasse:(SESS && SESS.klasse) || "10a", n:312, ziel:400, woche:woche(heute())}; return cb(KLZ); }
  var P = window.KF_MOTIV_KLASSE; if(!P || !P.api || !SESS || !SESS.token) return cb(null);
  fetch(P.api, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({action:"motiv_klasse", token:SESS.token})})
    .then(function(r){ return r.json(); }).then(function(r){ KLZ = r && r.ok ? r : null; cb(KLZ); }, function(){ cb(null); }); }

/* ---------- Anzeige ---------- */
function ring(v, max, gr){ gr = gr || 34; var r = gr / 2 - 4, u = 2 * Math.PI * r, p = Math.max(0, Math.min(1, max ? v / max : 0));
  return '<svg class="kfm-ring" viewBox="0 0 '+gr+' '+gr+'" width="'+gr+'" height="'+gr+'" aria-hidden="true"><circle cx="'+gr/2+'" cy="'+gr/2+'" r="'+r+'" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="4"/>'
    + '<circle cx="'+gr/2+'" cy="'+gr/2+'" r="'+r+'" fill="none" stroke="'+(p >= 1 ? "#1FA34A" : "#ffa94d")+'" stroke-width="4" stroke-linecap="round" stroke-dasharray="'+(u * p).toFixed(1)+' '+u.toFixed(1)+'" transform="rotate(-90 '+gr/2+' '+gr/2+')"/></svg>'; }
var CSS_TXT = [
  "#kfmHud{display:inline-flex;align-items:center;gap:2px;border-radius:999px;font:700 14px/1 Fredoka,Nunito,system-ui,sans-serif;white-space:nowrap;flex:0 0 auto}",
  "#kfmHud.kfm-inkopf{background:#ffffff33;color:inherit;padding:0 2px;flex-wrap:wrap;justify-content:flex-end;max-width:100%}.kfm-hudort{min-width:0;max-width:100%}#kfmHud.kfm-inkopf .kfm-ring circle:first-child{stroke:#fff;stroke-opacity:.35}",
  "#kfmHud.kfm-oben{position:fixed;right:max(8px,env(safe-area-inset-right,0px));top:calc(8px + env(safe-area-inset-top,0px));z-index:9500;padding:2px 4px;background:rgba(255,255,255,.94);color:#1f2937;box-shadow:0 4px 16px rgba(0,0,0,.14);border:1px solid rgba(0,0,0,.06)}",
  "#kfmHud button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;min-height:32px;min-width:32px;justify-content:center;padding:0 6px;border-radius:999px;box-sizing:border-box}#kfmHud button:focus-visible{outline:3px solid #ffd43b;outline-offset:1px}",
  "#kfmHud span,#kfmHud small{background:transparent;padding:0;margin:0;border-radius:0;box-shadow:none;white-space:nowrap}",
  "#kfmHud .kfm-z{font-size:12px;opacity:.85}#kfmHud .kfm-fl.aus{filter:grayscale(1);opacity:.6}#kfmHud .kfm-ring{flex:0 0 auto}",
  "#kfmBlase{position:fixed;left:50%;top:72px;transform:translateX(-50%);z-index:9600;display:flex;align-items:center;gap:8px;max-width:min(92vw,420px);box-sizing:border-box;padding:6px 14px 6px 6px;border-radius:18px;background:#fff;color:#14211a;box-shadow:0 8px 26px rgba(0,0,0,.18);font:700 15px/1.3 Fredoka,Nunito,system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .18s}",
  "#kfmBlase.mess{visibility:hidden;transition:none}#kfmBlase.show{opacity:1}#kfmBlase.ruhig{transition:none}#kfmBlase .kfm-mask{flex:0 0 auto;display:inline-flex}",
  "@media (prefers-reduced-motion:no-preference){#kfmBlase.show .kfm-freude{animation:kfmHop .5s ease}#kfmBlase.show .kfm-mut{animation:kfmNick .7s ease}}",
  "@keyframes kfmHop{0%{transform:translateY(0)}40%{transform:translateY(-8px) rotate(-6deg)}100%{transform:translateY(0)}}@keyframes kfmNick{0%,100%{transform:rotate(0)}30%{transform:rotate(-8deg)}60%{transform:rotate(6deg)}}",
  ".kfm-konfetti{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9700}",
  "#kfmPanel{position:fixed;inset:0;z-index:9800;display:flex;align-items:flex-end;justify-content:center;background:rgba(15,23,42,.45)}",
  "#kfmPanel .kfm-sheet{width:min(100%,560px);max-height:88vh;overflow:auto;background:#fff;color:#1f2937;border-radius:22px 22px 0 0;padding:16px 18px calc(18px + env(safe-area-inset-bottom,0px));font:15px/1.45 Nunito,system-ui,sans-serif;box-shadow:0 -10px 40px rgba(0,0,0,.25)}",
  "@media (min-width:700px){#kfmPanel{align-items:center}#kfmPanel .kfm-sheet{border-radius:22px}}",
  ".kfm-kopf{display:flex;align-items:center;gap:12px}.kfm-kopf h2{margin:0;font:700 20px/1.2 Fredoka,Nunito,system-ui,sans-serif}.kfm-kopf .kfm-x{margin-left:auto;min-width:44px;min-height:44px;border:0;background:#f1f5f9;border-radius:999px;font-size:20px;cursor:pointer}",
  ".kfm-kacheln{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.kfm-k{background:#f8fafc;border:1px solid #e5e7eb;border-radius:14px;padding:10px;text-align:center}.kfm-k b{display:block;font:700 22px/1.1 Fredoka,Nunito,system-ui,sans-serif}.kfm-k small{color:#64748b}",
  ".kfm-sec{margin:14px 0 0}.kfm-sec h3{margin:0 0 6px;font:700 16px/1.2 Fredoka,Nunito,system-ui,sans-serif}.kfm-mut{color:#64748b;font-size:13px}",
  ".kfm-wm{display:flex;flex-direction:column;gap:6px}.kfm-wm a,.kfm-wm span.kfm-slot{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:#f8fafc;border:1px dashed #cbd5e1;color:inherit;text-decoration:none;min-height:24px}.kfm-wm .zu{background:#ecfdf3;border-style:solid;border-color:#86efac}",
  ".kfm-abz{display:flex;flex-wrap:wrap;gap:6px}.kfm-abz span{display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border-radius:999px;background:#fff7e6;border:1px solid #ffd8a8;font-size:13px}",
  ".kfm-bar{height:10px;border-radius:999px;background:#e5e7eb;overflow:hidden}.kfm-bar i{display:block;height:100%;background:linear-gradient(90deg,#6CC24A,#1FA34A)}",
  ".kfm-erinn-app{display:flex;align-items:center;gap:8px}.kfm-erinn-app svg{flex:0 0 auto}",
  ".kfm-ein label{display:flex;align-items:center;gap:10px;min-height:40px}.kfm-ein select{min-height:36px;border-radius:10px;border:1px solid #cbd5e1;padding:0 8px;font:inherit}.kfm-ein input{width:20px;height:20px}",
  ".kfm-karte{margin:0 0 14px;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.8);border:1px solid rgba(0,0,0,.06);box-shadow:0 4px 18px rgba(0,0,0,.06);display:flex;align-items:center;gap:12px;color:#1f2937;cursor:pointer;font:15px/1.35 Nunito,system-ui,sans-serif;width:100%;text-align:left}",
  ".kfm-karte b{font:700 17px/1.2 Fredoka,Nunito,system-ui,sans-serif}.kfm-karte .kfm-mut{display:block}",
  "@media (prefers-color-scheme:dark){#kfmHud.kfm-oben{background:rgba(17,24,39,.9);color:#f9fafb;border-color:rgba(255,255,255,.1)}#kfmPanel .kfm-sheet{background:#111827;color:#f9fafb}.kfm-k,.kfm-wm a,.kfm-wm span.kfm-slot{background:#1f2937;border-color:#374151}.kfm-kopf .kfm-x{background:#1f2937;color:#fff}.kfm-abz span{background:#3b2f14;border-color:#7c5a1d}.kfm-karte{background:rgba(17,24,39,.75);color:#f9fafb;border-color:rgba(255,255,255,.08)}}"
].join("\n");
function css(){ if(document.getElementById("kfmCss")) return; var s = document.createElement("style"); s.id = "kfmCss"; s.textContent = CSS_TXT; document.head.appendChild(s); }
/* Anzeige 🔥 Serie + Tagesziel-Ring + Töne (Paulius 30.11. 06:38): im Kopf der Seite (statt schwebend unten rechts). Ersetzt dort den alten
   „🔥 n“-Chip (nur ausgeblendet, nicht gelöscht). Ohne Kopf: kleine feste Anzeige oben rechts. */
function hudOrt(){ return document.querySelector("#app .tstat, header .tstat, .tstat, header .kfa-tstat, .kfa-tstat") || document.querySelector("#app header.top, header.top, header.kfa-top"); }
function altChip(x){ return /^\s*🔥/.test(x.textContent || ""); }   /* nur der alte „🔥 n“-Chip, nicht ⭐/🏅 mit gleichem title */
var HUD_HTML = "";
function hud(){ if(TEST) return; var ort = hudOrt(); if(!ort && !document.querySelector(".task") && !document.getElementById("kfmHud")) return; css();
  var e = document.getElementById("kfmHud"); if(!e){ e = document.createElement("div"); e.id = "kfmHud";
    e.addEventListener("click", function(ev){ var t = ev.target.closest("button"); if(!t) return; ev.preventDefault(); ev.stopPropagation(); if(t.dataset.a === "ton"){ tonWechsel(); hud(); } else panel(); }); }
  if(ort){ if(ort.firstChild !== e) ort.insertBefore(e, ort.firstChild); if(e.className !== "kfm-inkopf") e.className = "kfm-inkopf"; if(ort.classList && !ort.classList.contains("kfm-hudort")) ort.classList.add("kfm-hudort");
    Array.prototype.forEach.call(ort.querySelectorAll('[title^="Lernserie"]'), function(x){ if(x !== e && !e.contains(x) && altChip(x) && x.style.display !== "none"){ x.style.display = "none"; x.setAttribute("data-kfm-alt", "1"); } }); }
  else { if(e.parentNode !== document.body) document.body.appendChild(e); if(e.className !== "kfm-oben") e.className = "kfm-oben"; }
  var s = stand(), m = tonModus(), an = tonAn();
  var html = '<button type="button" data-a="panel" title="Deine Lernserie: '+tageTxt(s.n)+' (alle Seiten) · heute '+Math.min(s.tag, s.ziel)+'/'+s.ziel+'" aria-label="Lernserie '+s.n+' Tage, heute '+s.tag+' von '+s.ziel+' Aufgaben – Übersicht öffnen">'
    + '<span class="kfm-fl'+(s.heute || s.pause ? "" : " aus")+'">🔥</span>'+s.n+' '+ring(s.tag, s.ziel, 24)+'<span class="kfm-z">'+Math.min(s.tag, s.ziel)+'/'+s.ziel+'</span></button>'
    + '<button type="button" data-a="ton" aria-label="Töne: '+(m === "auto" ? "automatisch (im Unterricht stumm), gerade " + (an ? "an" : "aus") : m)+'" title="Töne '+(m === "auto" ? "automatisch" : m)+'">'+(an ? "🔊" : "🔇")+(m === "auto" ? '<small class="kfm-z">A</small>' : "")+'</button>';
  if(html !== HUD_HTML || e.innerHTML === ""){ HUD_HTML = html; e.innerHTML = html; } }
function tonWechsel(){ var m = tonModus(), n = m === "auto" ? (tonAn() ? "aus" : "an") : m === "an" ? "aus" : "auto"; try{ if(n === "auto") localStorage.removeItem(TON); else localStorage.setItem(TON, n); }catch(e){} if(n === "an" || (n === "auto" && tonAn())) spiel("richtig"); }
function panelHtml(){ var s = stand(), wm = mission(), abz = Object.keys(ST.abz).map(function(k){ return ST.abz[k]; }).sort(function(a, b){ return b.t - a.t; });
  var slots = [0, 1, 2].map(function(i){ var k = wm.ids[i]; if(!k) return '<span class="kfm-slot kfm-mut">➕ Noch frei – füllt sich, wenn du eine Aufgabe falsch hast</span>';
    var sb = (document.documentElement.getAttribute("data-kf") === "portal" && !/\/portal(\/|$)/.test(location.pathname || "")) ? "" : "../";
    var f = ST.fehl[k] || {}, zu = wm.zu.indexOf(k) >= 0, href = f.u ? sb + f.u : "#";
    return '<a class="'+(zu ? "zu" : "")+'" href="'+esc(href)+'">'+(zu ? "✅" : "🧩")+' <span>'+esc(f.l || "Aufgabe")+'</span></a>'; }).join("");
  var m = tonModus();
  return '<div class="kfm-sheet" role="dialog" aria-modal="true" aria-labelledby="kfmT"><div class="kfm-kopf">'+maskSvg(s.heute ? "freude" : (s.pause ? "neutral" : "erinnerung"), 52)+'<h2 id="kfmT">Deine Lernserie</h2><button type="button" class="kfm-x" data-a="zu" aria-label="Schließen">✕</button></div>'
    + '<div class="kfm-kacheln"><div class="kfm-k"><b>🔥 '+s.n+'</b><small>Tage Serie</small></div><div class="kfm-k">'+ring(s.tag, s.ziel, 44)+'<small>heute '+Math.min(s.tag, s.ziel)+'/'+s.ziel+'</small></div><div class="kfm-k"><b>'+(s.jokerWoche ? "🧊 0" : "🧊 1")+'</b><small>Joker diese Woche</small></div></div>'
    + '<p class="kfm-mut">'+(s.heute ? "Heute schon gelernt – stark!" : s.pause ? "Heute ist Pause (Wochenende/Ferien) – deine Serie bleibt." : s.n ? "Löse heute eine Aufgabe, damit deine Serie weiterläuft." : "Löse eine Aufgabe, dann startet deine Serie.")
    + ' Verpasst du einen Schultag, rettet dich einmal pro Woche ein Joker 🧊.'+(s.best > s.n ? " Beste Serie: " + s.best + " Tage." : "")+'</p>'
    + '<div class="kfm-sec" id="kfmKlz" hidden></div>'
    + '<div class="kfm-sec"><h3>🧩 Wochenmission: 3 Lücken schließen</h3><div class="kfm-wm">'+slots+'</div><p class="kfm-mut">Aufgaben, die du falsch hattest, kommen hierher. Löst du sie später richtig, ist die Lücke geschlossen.</p></div>'
    + '<div class="kfm-sec"><h3>🏅 Abzeichen ('+abz.length+')</h3><div class="kfm-abz">'+(abz.length ? abz.slice(0, 24).map(function(a){ return '<span>'+esc(a.i)+' '+esc(a.n)+'</span>'; }).join("") : '<span class="kfm-mut">Noch keine – schließ ein Thema ab oder halte 3 Tage Serie.</span>')+'</div></div>'
    + '<div class="kfm-sec kfm-ein"><h3>⚙️ Einstellungen</h3>'
    + '<label>Töne <select data-e="ton"><option value="auto"'+(m === "auto" ? " selected" : "")+'>automatisch (im Unterricht stumm)</option><option value="an"'+(m === "an" ? " selected" : "")+'>an</option><option value="aus"'+(m === "aus" ? " selected" : "")+'>aus</option></select></label>'
    + '<label>Tagesziel <select data-e="ziel">'+[3, 5, 10].map(function(z){ return '<option value="'+z+'"'+(ST.ein.ziel === z ? " selected" : "")+'>'+z+' Aufgaben</option>'; }).join("")+'</select></label>'
    + mWahlHtml()
    + '<label><input type="checkbox" data-e="we"'+(ST.ein.we ? " checked" : "")+'> Wochenende pausiert die Serie</label>'
    + '<label><input type="checkbox" data-e="ferien"'+(ST.ein.ferien ? " checked" : "")+'> Ferien und Feiertage (Sachsen-Anhalt) pausieren die Serie</label>'
    + (appBruecke() ? '<label><input type="checkbox" data-e="erinn"'+(ST.ein.erinn ? " checked" : "")+'> Erinnerung zwischen 16 und 18 Uhr, wenn ich heute noch nicht gelernt habe</label>'
      + '<p class="kfm-mut" id="kfmErinn">Freiwillig. Die Nachricht enthält keinen Namen. Abschalten jederzeit hier.</p>'
      : '<p class="kfm-mut kfm-erinn-app">'+maskSvg("erinnerung", 30)+' Lern-Erinnerungen (16–18 Uhr) gibt es in der KlasseFit-App für Android.</p>')
    + '</div></div>'; }
function panel(){ css(); var p = document.getElementById("kfmPanel"); if(p) p.remove(); p = document.createElement("div"); p.id = "kfmPanel"; p.innerHTML = panelHtml(); document.body.appendChild(p);
  var zu = function(){ p.remove(); document.removeEventListener("keydown", esc2); hud(); var k = document.getElementById("kfmKarte"); if(k) k.replaceWith(portalKarte()); };
  function esc2(e){ if(e.key === "Escape") zu(); }
  document.addEventListener("keydown", esc2);
  p.addEventListener("click", function(e){ if(e.target === p || (e.target.closest("[data-a]") && e.target.closest("[data-a]").dataset.a === "zu")) zu(); });
  p.addEventListener("change", function(e){ var x = e.target, k = x.getAttribute("data-e"); if(!k) return;
    if(k === "figur"){ var inf = p.querySelector("#kfmFigurInfo"); if(inf) inf.textContent = "Wird gespeichert …";
      mWaehlen(x.value).then(function(){ if(inf) inf.textContent = "Gespeichert. Nur für dich sichtbar."; }, function(){ if(inf) inf.textContent = "Das hat nicht geklappt. Bitte später nochmal."; var c = p.querySelector('input[data-e="figur"][value="'+(MZ && MZ.wahl || "kf")+'"]'); if(c) c.checked = true; }); return; }
    if(k === "ton"){ try{ if(x.value === "auto") localStorage.removeItem(TON); else localStorage.setItem(TON, x.value); }catch(er){} if(tonAn()) spiel("richtig"); }
    else if(k === "ziel"){ ST.ein.ziel = +x.value; speichern(); }
    else if(k === "we" || k === "ferien"){ ST.ein[k] = x.checked; speichern(); nativ(); }
    else if(k === "erinn"){ var hinweis = p.querySelector("#kfmErinn"); erinnerungSetzen(x.checked).then(function(r){ x.checked = !!ST.ein.erinn;
      hinweis.textContent = {app:"In der KlasseFit-App eingestellt: zufällige Zeit zwischen 16 und 18 Uhr, nur wenn du heute noch nichts gelöst hast.", aus:"Erinnerung ist aus.", "nur-app":"Erinnerungen gibt es nur in der KlasseFit-App."}[r] || ""; }); }
    var kop = p.querySelector(".kfm-kacheln"); if(kop && (k === "ziel")){ var tmp = document.createElement("div"); tmp.innerHTML = panelHtml(); kop.replaceWith(tmp.querySelector(".kfm-kacheln")); } hud(); });
  klassenziel(function(z){ var b = p.querySelector("#kfmKlz"); if(!z || !b) return; var pc = Math.min(100, Math.round(100 * z.n / Math.max(1, z.ziel)));
    b.hidden = false; b.innerHTML = '<h3>🤝 Klassenziel '+esc(z.klasse)+'</h3><div class="kfm-bar"><i style="width:'+pc+'%"></i></div><p class="kfm-mut">Diese Woche hat eure Klasse zusammen <b>'+z.n+'</b> von '+z.ziel+' Aufgaben gelöst. Jede Aufgabe von dir zählt mit – ohne Namen, ohne Rangliste.</p>'; });
  if(MZ && MZ.an){ mCss(); mThumbs(p); }
  mLaden(false).then(function(z){ if(!z || !z.an || p.querySelector(".kfm-figur") || !p.parentNode) return; var e = p.querySelector(".kfm-ein"); if(!e) return; mCss(); var t = document.createElement("div"); t.innerHTML = mWahlHtml(); var f = t.firstChild; if(f){ var ref = e.querySelector('label input[data-e="we"]'); e.insertBefore(f, ref ? ref.parentNode : null); mThumbs(p); } });
  var x = p.querySelector(".kfm-x"); if(x) x.focus(); }
/* Portal-Startseite (Schüler): kleine Karte über den Seiten */
function portalKarte(){ css(); var s = stand(), b = document.createElement("button"); b.type = "button"; b.className = "kfm-karte"; b.id = "kfmKarte";
  b.innerHTML = maskSvg(s.heute ? "freude" : (s.pause ? "neutral" : "erinnerung"), 48) + '<span><b>🔥 '+s.n+' '+(s.n === 1 ? "Tag" : "Tage")+' Lernserie</b><span class="kfm-mut">'+(s.heute ? "Heute geschafft: " + s.tag + " Aufgaben" : s.pause ? "Heute Pause – deine Serie bleibt" : "Heute noch keine Aufgabe – eine reicht für die Serie")+' · Wochenmission '+mission().zu.length+'/3</span></span>'
    + '<span style="margin-left:auto">'+ring(s.tag, s.ziel, 44)+'</span>';
  b.setAttribute("aria-label", "Lernserie " + s.n + " Tage, heute " + s.tag + " von " + s.ziel + " Aufgaben. Übersicht öffnen"); b.onclick = panel; return b; }

/* ---------- Startwert aus dem bisherigen Lernverlauf auf diesem Gerät (Paulius 30.11.2026). Nur LESEN der vorhandenen Schlüssel:
   app.js-Familie (Präfix + Benutzer, z. B. gl8b-…): Feld act {Tag: Anzahl}; 10a-Seiten (sl10a-*), Meine Lücken (lk10a-v1…), m9g-st: Zeitstempel ok/z.
   Nur Schlüssel des angemeldeten Benutzers (wie Mein Stand). Einmal komplett (Merker seed im neuen Schlüssel), danach je Seitenaufruf die letzten
   14 Tage nachziehen, damit auch Seiten ohne dieses Modul (Selbstlernen, Prüfungsfit, Lücken) in die eine Serie zählen. Zählt mit max(), nie doppelt. ---------- */
function tagVon(ts){ return typeof ts === "number" && ts > 1.5e12 && ts < Date.now() + 864e5 ? ymd(new Date(ts)) : ""; }
function verlauf(){ var VS = !!(window.TFGS_VORSCHAU && window.TFGS_VORSCHAU.an), kurz = SESS && SESS.benutzer ? String(SESS.benutzer).toLowerCase().replace(/[^a-z0-9._\-]/g, "") : "";
  var names = [], tage = {}; try{ for(var i = 0; i < localStorage.length; i++) names.push(localStorage.key(i)); }catch(e){}
  if(VS){ kurz = "__vorschau"; names = names.filter(function(k){ return k && k.indexOf("vs~") === 0; }).map(function(k){ return k.slice(3); }); }
  else names = names.filter(function(k){ return k && k.indexOf("vs~") !== 0; });
  function add(d, n){ if(d) tage[d] = (tage[d] || 0) + (n || 1); }
  names.forEach(function(k){ if(/^(kf_|tfgs_)/.test(k)) return;
    var eigen = /^sl10a-|^lk10a-v1|^m9g-st$/.test(k) || (!!kurz && k.length > kurz.length && k.slice(-kurz.length) === kurz && /[-_]$/.test(k.slice(0, -kurz.length)));
    if(!eigen) return; var v = j(k); if(!v || typeof v !== "object") return;
    if(v.act && typeof v.act === "object") Object.keys(v.act).forEach(function(d){ if(/^\d{4}-\d{2}-\d{2}$/.test(d) && +v.act[d] > 0) add(d, +v.act[d]); });
    else if(v.t && typeof v.t === "object") Object.keys(v.t).forEach(function(id){ var r = v.t[id]; if(r && typeof r === "object" && r.ok) add(tagVon(r.ok)); });
    ["log", "e", "ev"].forEach(function(f){ if(Array.isArray(v[f])) v[f].forEach(function(e){ if(e && typeof e === "object" && (e.ok || e.c)) add(tagVon(e.z)); }); });
  });
  return tage; }
function startwert(){ if(TEST || LEHRER) return; var t = verlauf(), h = heute(), grenze = ST.seed ? plus(h, -14) : plus(h, -400), neu = false;
  Object.keys(t).forEach(function(d){ if(d < grenze || d > h) return; if((ST.tage[d] || 0) < t[d]){ ST.tage[d] = t[d]; neu = true; } });
  if(!ST.seed){ ST.seed = {t:Date.now(), tage:Object.keys(t).length}; neu = true; }
  if(neu){ var s = stand(); ST.best = Math.max(ST.best || 0, s.n); serienAbz(s.n); speichern(); } }

/* ---------- EINE Serie überall (Paulius 30.11.2026): alte 🔥-Zähler der Apps zeigen die gemeinsame Serie. Nur Anzeige – die alten
   Speicher (act/t) bleiben unverändert. Erkennt die vorhandenen Muster: „🔥 3“, „Lernserie 3 🔥“, „🔥 Lernserie: 3 Tage in Folge“,
   Kachel „🔥 Lernserie/Serie“ + „3 Tage (in Folge)“, title="Lernserie …". Abzeichen-Texte („3 Lerntage in Folge“) bleiben. ---------- */
function tageTxt(n){ return n + " Tag" + (n === 1 ? "" : "e"); }
var ALT_BUSY = false;
function alteSerie(){ if(TEST || ALT_BUSY || ORDNER === "portal" || LEHRER || !document.createTreeWalker) return; ALT_BUSY = true;
  try{ var n = stand().n, wurzel = document.getElementById("app") || document.body, w = document.createTreeWalker(wurzel, 4, null), x, liste = [];
    while((x = w.nextNode())) liste.push(x);
    liste.forEach(function(x){ var t = x.nodeValue, p = x.parentNode; if(!t || !p || (p.closest && p.closest("#kfmHud,#kfmPanel,#kfmBlase,#kfmKarte"))) return;
      var neu = t;
      if(t.indexOf("🔥") >= 0){ neu = t.replace(/^(\s*🔥\s?)\d+(\s*)$/, "$1" + n + "$2").replace(/Lernserie \d+ 🔥/, "Lernserie " + n + " 🔥")
        .replace(/(🔥 Lernserie: )\d+ Tage?( in Folge)/, "$1" + tageTxt(n) + "$2"); }
      else if(/^\s*\d+ Tage?( in Folge)?\s*$/.test(t)){ var vor = p.previousElementSibling; if(vor && /🔥/.test(vor.textContent) && /Serie/.test(vor.textContent)) neu = t.replace(/\d+ Tage?/, tageTxt(n)); }
      if(neu !== t) x.nodeValue = neu; });
    /* ein Tagesziel überall: alter Chip „☀️ Tagesziel x / 5“ der Apps zeigt gemeinsames Ziel + gemeinsamen Tageszähler */
    var st = stand(), zt = Math.min(st.tag, st.ziel) + " / " + st.ziel + " Aufgaben heute", pz = Math.round(100 * Math.min(st.tag, st.ziel) / st.ziel);
    Array.prototype.forEach.call(wurzel.querySelectorAll(".chip, .kfa-chip"), function(c){ var b = c.querySelector("b"); if(!b || b.textContent.indexOf("Tagesziel") < 0) return;
      var sp = c.querySelector("span"); if(sp && sp.textContent !== zt) sp.textContent = zt; var i = c.querySelector(".pbar i, .bar i, [role=progressbar] i");
      if(i && i.style.width !== pz + "%") i.style.width = pz + "%"; var pb = c.querySelector("[role=progressbar]"); if(pb && pb.getAttribute("aria-valuenow") !== String(pz)) pb.setAttribute("aria-valuenow", String(pz)); });
    Array.prototype.forEach.call(wurzel.querySelectorAll('[title^="Lernserie"]'), function(e){ if(e.closest && e.closest("#kfmHud")) return;
      var tt = e.title.replace(/^Lernserie( \(alle Seiten\))?(:? \d+ Tag(\(e\)|e)?)?( \(alle Seiten\))?/, "Lernserie " + tageTxt(n) + " (alle Seiten)"); if(e.title !== tt) e.title = tt; });
  } finally { ALT_BUSY = false; } }
var altT = null; function alteSerieBald(){ if(altT) return; altT = setTimeout(function(){ altT = null; alteSerie(); }, 30); }

var hudT = null; function hudBald(){ if(hudT) return; hudT = setTimeout(function(){ hudT = null; hud(); alteSerie(); }, 30); }
function start(){ TEST = TEST || !!window.TEST_CFG || !!document.querySelector("[data-kf-test]"); if(TEST) return; startwert(); if(mAktiv()) mAnwenden(); mLaden(false); if(hudOrt() || document.querySelector(".task")) hud(); alteSerie();
  var mo = new MutationObserver(function(){ var e = document.getElementById("kfmHud"), o = hudOrt();
    if((o && (!e || o.firstChild !== e || Array.prototype.some.call(o.querySelectorAll('[title^="Lernserie"]:not([data-kfm-alt])'), altChip))) || (!o && !e && document.querySelector(".task"))) hud(); alteSerieBald(); });
  mo.observe(document.body, {childList:true, subtree:true, characterData:true}); nativ(); }
startwert();   /* schon beim Laden (vor dem ersten Zeichnen der App), damit Abzeichen/Ziel gleich stimmen */
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

/* KM-60: Abzeichen von außen (z. B. Tipp-Challenge in kf-neue-zahlen.js); true = neu */
function abzVonAussen(id, i, name){ if(TEST) return false; var n = abzeichen(String(id).slice(0, 120), i, name); if(n){ speichern(); hud(); } return n; }
window.KFMotiv = {v:2, abz:abzVonAussen, erfolg:erfolg, fehler:fehler, stand:stand, melde:melde, zielJe:zielJe, panel:panel, portalKarte:portalKarte, spiel:spiel, konfetti:konfetti, maskSvg:maskSvg, figur:{aktiv:mAktiv, laden:mLaden, waehlen:mWaehlen, anwenden:mAnwenden},
  tonAn:tonAn, erinnerungSetzen:erinnerungSetzen, _t:{platz:platz, verlauf:verlauf, alteSerie:alteSerie, serie:serie, ferien:ferien, feiertag:feiertag, woche:woche, plus:plus, schultag:schultag, key:KEY}};
})();

/* === KlasseFit App Quick-Win: Offline-Indikator + Funkloch-Queue (Übungsseiten, nie Tests/Folien) + Android Theme-Sync === */
(function(){
"use strict";
if(window.__kfAppQuickWins) return; window.__kfAppQuickWins = 1;

// 1. Android WebView Dark-Mode-Sync (KFNative.setTheme)
function syncNativeTheme(){
  try{
    if(!window.KFNative || typeof window.KFNative.setTheme !== "function") return;
    var r = document.documentElement, b = document.body;
    var dark = r.getAttribute("data-th") === "dark" || r.getAttribute("data-theme") === "dark" || (b && b.classList.contains("dark"));
    window.KFNative.setTheme(!!dark);
  }catch(e){}
}
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncNativeTheme); else syncNativeTheme();
try{
  if(window.MutationObserver){
    new MutationObserver(syncNativeTheme).observe(document.documentElement, {attributes:true, attributeFilter:["data-th","data-theme","class"]});
    if(document.body) new MutationObserver(syncNativeTheme).observe(document.body, {attributes:true, attributeFilter:["class"]});
  }
}catch(e){}

// 2. Offline-Indikator + Funkloch-Queue (strikt NIE auf Tests/KAs oder Folien-Decks)
function istTestOderFolie(){
  if(window.TEST_CFG || window.KF_IST_TEST || document.getElementById("stage")) return true;
  if(document.querySelector('script[src*="test-engine"],script[src*="sicher-senden"]')) return true;
  if(/(-test|probepruefung|abschluss|nachschreiben)\//i.test(String(location.pathname || ""))) return true;
  return false;
}
if(istTestOderFolie()) return;

var QKEY = "kf_offline_queue_v1", MAX_Q = 50, MAX_AGE = 86400000;
var ALLOW_ACT = {stand_save:1, stand_setzen:1, melde:1, events:1, luecken_antwort:1, gami_save:1, motiv_save:1, spiel_save:1, lernzeit:1};
var bar = null, flushing = false, retryT = 0, retryErr = 0, hideOkT = 0;

function readQ(){
  try{
    var a = JSON.parse(localStorage.getItem(QKEY) || "[]");
    if(!Array.isArray(a)) return [];
    var now = Date.now();
    return a.filter(function(x){ return x && x.url && x.body && (now - (+x.ts || 0)) < MAX_AGE; }).slice(-MAX_Q);
  }catch(e){ return []; }
}
function writeQ(a){ var list = (a || []).slice(-MAX_Q); try{ localStorage.setItem(QKEY, JSON.stringify(list)); }catch(e){ try{ localStorage.setItem(QKEY, JSON.stringify(list.slice(-10))); }catch(e2){} } }

function ensureBar(){
  if(bar && bar.isConnected) return bar;
  if(!document.body) return null;
  if(!document.getElementById("kf-offline-css")){
    var st = document.createElement("style"); st.id = "kf-offline-css";
    st.textContent = "#kfOfflineBar{position:fixed;left:50%;transform:translateX(-50%);top:8px;z-index:2147482500;max-width:min(94vw,540px);box-sizing:border-box;padding:8px 14px;border-radius:12px;font:600 13.5px/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 6px 20px rgba(15,23,42,.18);transition:opacity .2s ease}"
      + "#kfOfflineBar.warn{background:#fef3c7;color:#78350f;border:1.5px solid #f59e0b}"
      + "#kfOfflineBar.ok{background:#dcfce7;color:#14532d;border:1.5px solid #22c55e}"
      + "#kfOfflineBar[hidden]{display:none!important}";
    (document.head || document.documentElement).appendChild(st);
  }
  bar = document.createElement("div");
  bar.id = "kfOfflineBar";
  bar.setAttribute("role", "status");
  bar.setAttribute("aria-live", "polite");
  bar.hidden = true;
  document.body.appendChild(bar);
  return bar;
}
function showBar(kind, txt){
  var el = ensureBar(); if(!el) return;
  clearTimeout(hideOkT);
  el.className = kind;
  el.textContent = txt;
  el.hidden = false;
}
function hideBar(){ if(bar) bar.hidden = true; }

function updateOfflineUi(){
  var n = readQ().length;
  if(typeof navigator !== "undefined" && navigator.onLine === false){
    showBar("warn", "📡 Offline – Übungsfortschritt wird zwischengespeichert" + (n ? " (" + n + " ausstehend)" : "") + ".");
  } else if(n > 0){
    showBar("warn", "🔄 Verbindung zurück – sende " + n + " gespeicherte Fortschritts-Meldung" + (n === 1 ? "" : "en") + " …");
  }
}

var origFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
function istSyncPost(input, init){
  if(!init || String(init.method || "GET").toUpperCase() !== "POST") return false;
  if(typeof init.body !== "string" || init.body.length > 65536) return false;
  try{
    var j = JSON.parse(init.body);
    if(!j || typeof j !== "object") return false;
    if(j.art === "zwischenstand" || j.action === "abgabe" || j.action === "testStatus") return false;
    return !!(j.action && ALLOW_ACT[j.action]);
  }catch(e){ return false; }
}

if(origFetch){
  window.fetch = function(input, init){
    var syncable = !istTestOderFolie() && istSyncPost(input, init);
    if(!syncable) return origFetch(input, init);
    var url = typeof input === "string" ? input : (input && input.url ? input.url : "");
    var body = init.body;
    var ct = (init.headers && (init.headers["Content-Type"] || init.headers["content-type"])) || "text/plain;charset=utf-8";
    return origFetch(input, init).catch(function(err){
      var q = readQ();
      q.push({url: url, body: body, ct: ct, ts: Date.now()});
      writeQ(q);
      updateOfflineUi();
      throw err;
    });
  };
}

function flushQueue(){
  if(flushing || !origFetch || (typeof navigator !== "undefined" && navigator.onLine === false) || document.hidden) return;
  var q = readQ();
  if(!q.length){ if(typeof navigator === "undefined" || navigator.onLine !== false) hideBar(); return; }
  flushing = true;
  var item = q[0];
  origFetch(item.url, {method:"POST", headers:{"Content-Type": item.ct || "text/plain;charset=utf-8"}, body: item.body, redirect:"follow"})
    .then(function(r){
      if(!r.ok) throw new Error("http " + r.status);
      var cur = readQ();
      cur.shift();
      writeQ(cur);
      retryErr = 0; flushing = false;
      if(cur.length){ updateOfflineUi(); flushQueue(); }
      else { showBar("ok", "✓ Wieder online – Fortschritt synchronisiert."); hideOkT = setTimeout(hideBar, 2500); }
    })
    .catch(function(){
      flushing = false;
      retryErr = Math.min(retryErr + 1, 4);
      clearTimeout(retryT);
      retryT = setTimeout(flushQueue, Math.min(30000, 2000 * Math.pow(2, retryErr - 1)));
    });
}

window.addEventListener("offline", updateOfflineUi);
window.addEventListener("online", function(){ retryErr = 0; clearTimeout(retryT); updateOfflineUi(); flushQueue(); if(!readQ().length) hideBar(); });
document.addEventListener("visibilitychange", function(){ if(!document.hidden && navigator.onLine !== false && readQ().length) flushQueue(); });
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ updateOfflineUi(); if(navigator.onLine !== false && readQ().length) flushQueue(); });
else { updateOfflineUi(); if(navigator.onLine !== false && readQ().length) flushQueue(); }

window.KFOffline = { queueCount: function(){ return readQ().length; }, flush: flushQueue, update: updateOfflineUi };
})();

;
/* === kf-motiv-lehrer.js === */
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

;
/* === KF_GAMI_SYNC === */
window.KF_GAMI_SYNC = { api: window.PORTAL_API };
;
/* === kf-gamification.js === */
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

;
/* === kf-abenteuer.js === */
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

;
/* === lehrer-toolkit.js === */
/* KM-153 (23.12.2026): 5-teiliges Lehrer-Toolkit & aufgeraeumtes Lehrer-Menue
   1. Stolperstein-Radar (RO_AKTIONEN, keine Schreibtransaktion, kein Polling)
   2. 1-Klick-Vertretungspaket (Modal + kopierbarer Ablauf + 48h DSGVO-Link ohne Schuelerdaten)
   3. Aufgaben-Fristen & Erledigt-Liste (frist_get/status/set/del, 403 fuer Schueler)
   4. Differenzierungs-Schalter (Basis / Standard / Profi, niveau_get/set + Druck/Selbstlernen)
   5. 1-Klick-Export (UTF-8 BOM CSV + A4 Klassenbericht PDF/Druck, rein clientseitig) */
(function () {
  "use strict";

  var NIVEAUS = [
    { id: "basis", label: "Basis", kurz: "Basis" },
    { id: "standard", label: "Standard", kurz: "Standard" },
    { id: "profi", label: "Profi", kurz: "Profi" }
  ];

  var NAV_GROUPS = [
    { id: "unterricht", ico: "📚", label: "Unterricht", tabs: [["menue", "Seiten"], ["ka", "KA / Test"], ["ha", "Hausaufgaben"], ["briefings", "Briefings"], ["schueler", "Schülersicht"]] },
    { id: "cockpit", ico: "📊", label: "Cockpit", tabs: [["dash", "Übersicht & Radar"], ["fristen", "Fristen & Niveau"], ["luecken", "Lücken"]] },
    { id: "verwaltung", ico: "⚙️", label: "Verwaltung", tabs: [["freigaben", "Freigaben"], ["konten", "Sitzungen"], ["eltern", "Eltern"]] },
    { id: "eingang", ico: "📬", label: "Eingang", tabs: [["fragen", "Fragen"], ["meldungen", "Meldungen"], ["wuensche", "Wünsche"]] }
  ];

  var openPopId = "";
  var expandedFrist = {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toast(msg) {
    var old = document.getElementById("kftToast");
    if (old) old.remove();
    var el = document.createElement("div");
    el.id = "kftToast";
    el.className = "kft-toast";
    el.setAttribute("role", "status");
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 2400);
  }

  function fmtDateDE(ymd) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return String(ymd || "");
    var p = String(ymd).split("-");
    return p[2] + "." + p[1] + "." + p[0];
  }

  function todayYmd() {
    var d = new Date();
    var y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), dd = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + dd;
  }

  function daysUntil(ymd) {
    if (!ymd) return 999;
    var a = Date.parse(todayYmd() + "T12:00:00Z");
    var b = Date.parse(ymd + "T12:00:00Z");
    if (!isFinite(a) || !isFinite(b)) return 999;
    return Math.round((b - a) / 86400000);
  }

  function groupForTab(tabId) {
    for (var i = 0; i < NAV_GROUPS.length; i++) {
      var ts = NAV_GROUPS[i].tabs;
      for (var j = 0; j < ts.length; j++) if (ts[j][0] === tabId) return NAV_GROUPS[i];
    }
    return NAV_GROUPS[0];
  }

  /* ---------- Aufgeraeumte 2-stufige Lehrer-Navigation ---------- */
  function navBar(h, activeTab, onSelect) {
    var curGrp = groupForTab(activeTab);
    var grpRow = h("div", { class: "kft-groups glass", role: "tablist", "aria-label": "Lehrerbereiche" },
      NAV_GROUPS.map(function (g) {
        var sel = g.id === curGrp.id;
        return h("button", {
          type: "button",
          class: "kft-gbtn",
          role: "tab",
          "aria-selected": sel ? "true" : "false",
          "data-kft-group": g.id,
          onclick: function () { if (!sel) onSelect(g.tabs[0][0]); }
        }, h("span", { class: "kft-gico", text: g.ico, "aria-hidden": "true" }), h("span", { class: "kft-glbl", text: g.label }));
      })
    );
    var subRow = h("div", { class: "kft-subbar", role: "tablist", "aria-label": curGrp.label + " Unterbereiche" },
      curGrp.tabs.map(function (t) {
        var sel = t[0] === activeTab;
        return h("button", {
          type: "button",
          class: "kft-sbtn",
          role: "tab",
          "aria-selected": sel ? "true" : "false",
          "data-kft-tab": t[0],
          text: t[1],
          onclick: function () { onSelect(t[0]); }
        });
      })
    );
    return h("div", { class: "kft-nav-wrap", id: "kftTeacherNav" }, grpRow, subRow);
  }

  /* ---------- Dezente Frist- & Niveau-Badges fuer Karten (Lehrer & Schueler) ---------- */
  function findFrist(fristen, seiteId, klasse) {
    if (!Array.isArray(fristen) || !seiteId) return null;
    var sid = String(seiteId).toLowerCase(), kl = String(klasse || "").toLowerCase();
    for (var i = 0; i < fristen.length; i++) {
      var f = fristen[i];
      if (!f || String(f.seite_id || "").toLowerCase() !== sid) continue;
      if (kl && String(f.klasse || "").toLowerCase() !== kl) continue;
      return f;
    }
    return null;
  }

  function fristBadgeEl(h, seiteId, klasse, fristen) {
    var f = findFrist(fristen, seiteId, klasse);
    if (!f || !f.bis) return null;
    var diff = daysUntil(f.bis);
    var cls = "kft-badge kft-badge-frist" + (diff < 0 ? " vorbei" : diff <= 2 ? " bald" : "");
    var lbl = diff === 0 ? "⏰ Heute fällig" : (diff === 1 ? "⏰ Bis morgen" : "📅 Bis " + fmtDateDE(f.bis));
    if (!klasse && f.klasse) lbl += " (" + f.klasse + ")";
    return h("span", { class: cls, title: f.notiz ? (lbl + " · " + f.notiz) : lbl, text: lbl });
  }

  function getNiveau(niveauMap, klasse, seiteId) {
    if (!niveauMap || !seiteId) return "standard";
    var sid = String(seiteId).toLowerCase(), kl = String(klasse || "").toLowerCase();
    if (kl && niveauMap[kl + "|" + sid]) return niveauMap[kl + "|" + sid];
    if (!kl) {
      var keys = Object.keys(niveauMap);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].slice(-sid.length - 1) === "|" + sid) return niveauMap[keys[i]];
      }
    }
    return "standard";
  }

  function niveauBadgeEl(h, klasse, seiteId, niveauMap) {
    var nv = getNiveau(niveauMap, klasse, seiteId);
    if (nv === "standard") return null;
    var lbl = nv === "basis" ? "🎯 Niveau: Basis" : "🎯 Niveau: Profi";
    return h("span", { class: "kft-badge kft-badge-niv" + (nv === "profi" ? " profi" : ""), text: lbl });
  }

  function syncNiveauStorage(niveauMap, klasse) {
    try {
      localStorage.setItem("kf_niveau_v1", JSON.stringify({ map: niveauMap || {}, klasse: klasse || "", at: Date.now() }));
    } catch (e) {}
  }

  /* ---------- Differenzierungs-Pill-Schalter (nur Lehrkraft) ---------- */
  function niveauPickerEl(h, klasse, seiteId, curStufe, onChange) {
    var cur = curStufe || "standard";
    return h("div", { class: "kft-niv-seg", role: "group", "aria-label": "Differenzierungs-Niveau" },
      NIVEAUS.map(function (nv) {
        return h("button", {
          type: "button",
          class: "nv-" + nv.id,
          "aria-pressed": cur === nv.id ? "true" : "false",
          text: nv.kurz,
          onclick: function (e) {
            e.preventDefault(); e.stopPropagation();
            if (cur === nv.id) return;
            onChange(nv.id);
          }
        });
      })
    );
  }

  /* ---------- Kompaktes "..." Aktionen-Menue an Themenkarten (STRIKT nur Lehrkraft) ---------- */
  function closePop() {
    if (!openPopId) return;
    openPopId = "";
    var old = document.querySelectorAll(".kft-pop");
    for (var i = 0; i < old.length; i++) old[i].remove();
    var btns = document.querySelectorAll(".kft-more-btn[aria-expanded='true']");
    for (var j = 0; j < btns.length; j++) btns[j].setAttribute("aria-expanded", "false");
  }
  document.addEventListener("click", function (e) {
    if (openPopId && (!e.target || !e.target.closest(".kft-more-box"))) closePop();
  });

  function cardActionsEl(h, s, opts) {
    if (!opts || !opts.isTeacher) return null;
    var kl = opts.klasse || ((s.klassen || []).filter(function (k) { return k && k !== "*"; })[0] || "");
    var sid = String(s.ordner || s.key || "").toLowerCase();
    var wrap = h("div", { class: "kft-more-box", "data-kft-card": sid });
    var btn = h("button", {
      type: "button",
      class: "kft-more-btn",
      title: "Lehrer-Aktionen (Vertretung, Frist, Differenzierung, Druck)",
      "aria-label": "Aktionen für " + (s.titel || sid),
      "aria-expanded": "false",
      text: "⋯",
      onclick: function (e) {
        e.preventDefault(); e.stopPropagation();
        var wasOpen = openPopId === sid;
        closePop();
        if (wasOpen) return;
        openPopId = sid;
        btn.setAttribute("aria-expanded", "true");
        var pop = h("div", { class: "kft-pop", role: "menu" });
        if (opts.vor) {
          pop.appendChild(h("button", { type: "button", class: "kft-pop-item", text: "🔗 Normal öffnen (Schülermodus)", onclick: function () { closePop(); opts.setGate(); location.href = opts.siteRoot + s.ordner + "/"; } }));
        }
        (opts.werkzeuge || []).forEach(function (w) {
          pop.appendChild(h("button", { type: "button", class: "kft-pop-item", text: w[0], onclick: function () { closePop(); opts.setGate(); location.href = opts.siteRoot + s.ordner + "/" + w[1]; } }));
        });
        if (opts.vor || (opts.werkzeuge && opts.werkzeuge.length)) pop.appendChild(h("div", { class: "kft-pop-sep" }));
        pop.appendChild(h("button", { type: "button", class: "kft-pop-item", "data-kft-act": "vertretung", text: "📋 Vertretungspaket erstellen", onclick: function () { closePop(); openVertretungModal(s, opts.ctx); } }));
        pop.appendChild(h("button", { type: "button", class: "kft-pop-item", "data-kft-act": "frist", text: "📅 Aufgaben-Frist setzen", onclick: function () { closePop(); openFristModal(s, kl, opts.ctx); } }));
        var curNv = getNiveau(opts.ctx.niveauMap(), kl, sid);
        if (s.art === "selbstlernen" || s.art === "mission" || s.art === "material") {
          pop.appendChild(h("button", { type: "button", class: "kft-pop-item", "data-kft-act": "druck", text: "🖨️ Drucken (" + (curNv === "basis" ? "Basis" : curNv === "profi" ? "Profi" : "Standard") + ")", onclick: function () {
            closePop(); opts.setGate();
            location.href = opts.siteRoot + s.ordner + "/?vorschau&niveau=" + encodeURIComponent(curNv);
          } }));
        }
        if (kl) {
          pop.appendChild(h("div", { class: "kft-pop-sep" }));
          pop.appendChild(h("div", { class: "kft-pop-lbl", text: "Differenzierung (" + kl + ")" }));
          var nvRow = h("div", { style: "padding:4px 8px 6px" }, niveauPickerEl(h, kl, sid, curNv, function (stufe) {
            opts.ctx.setNiveau(kl, sid, stufe);
            closePop();
          }));
          pop.appendChild(nvRow);
        }
        wrap.appendChild(pop);
      }
    });
    wrap.appendChild(btn);
    return wrap;
  }

  /* ---------- 1. Stolperstein-Radar (Cockpit, rein lesend) ---------- */
  function findFolienSibling(seiten, ordner) {
    if (!ordner) return null;
    var base = String(ordner).replace(/-(selbst|missionen|test|uebung|training)$/i, "");
    for (var i = 0; i < seiten.length; i++) {
      var s = seiten[i];
      if (s.art === "folien" && s.ordner && (s.ordner === base + "-folien" || s.ordner.indexOf(base) === 0)) return s;
    }
    return null;
  }

  function radarSection(h, ctx) {
    var data = ctx.radar();
    var loading = ctx.radarLoading();
    var seiten = ctx.seiten() || [];
    var byOrdner = {};
    seiten.forEach(function (s) { if (s.ordner) byOrdner[s.ordner] = s; if (s.key) byOrdner[s.key] = s; });

    var hd = h("div", { class: "kft-radar-hd" },
      h("div", {},
        h("h3", {}, "🧭 Stolperstein-Radar", ctx.klasse ? h("span", { class: "kft-badge kft-badge-frist", text: "Klasse " + ctx.klasse }) : null),
        h("div", { class: "kft-radar-sub", text: "Hebt je Thema die 1–2 Aufgaben mit den meisten Fehlern, offenen Versuchen oder Hilfeklicks hervor." })
      ),
      h("button", { type: "button", class: "kft-btn", disabled: loading ? true : null, text: loading ? "Lädt …" : "↻ Radar prüfen", onclick: function () { ctx.loadRadar(true); } })
    );

    if (loading && !data) {
      return h("section", { class: "kft-radar glass", id: "kftStolpersteinRadar" }, hd, h("p", { class: "muted", style: "margin:4px 0 0", text: "Stolpersteine werden aus den Fortschrittsdaten ermittelt …" }));
    }
    var map = (data && data.seiten) || {};
    var keys = Object.keys(map).filter(function (k) { return map[k] && map[k].top && map[k].top.length; });
    keys.sort(function (a, b) {
      var sa = (map[a].top[0] && map[a].top[0].score) || 0;
      var sb = (map[b].top[0] && map[b].top[0].score) || 0;
      return sb - sa;
    });

    if (!keys.length) {
      return h("section", { class: "kft-radar glass", id: "kftStolpersteinRadar" }, hd,
        h("p", { class: "muted", style: "margin:4px 0 0", text: "Aktuell keine auffälligen Stolpersteine in dieser Auswahl – alle laufenden Aufgaben sehen unauffällig aus." }));
    }

    var cards = keys.slice(0, 6).map(function (ord) {
      var info = map[ord];
      var s = byOrdner[ord];
      var fol = findFolienSibling(seiten, ord);
      var titel = s ? s.titel : ord;
      return h("div", { class: "kft-radar-card" },
        h("div", { class: "kft-radar-stitle", text: titel }),
        info.top.map(function (t) {
          var high = t.fehlerquote >= 50 || t.hilfequote >= 60;
          var jumpHref = fol
            ? (ctx.siteRoot + fol.ordner + "/?vorschau")
            : (ctx.siteRoot + ord + "/?vorschau#" + encodeURIComponent(t.aufgabe));
          return h("div", { class: "kft-radar-row" + (high ? " high" : "") },
            h("div", { class: "kft-radar-meta" },
              h("span", { class: "kft-radar-task", text: "Aufgabe " + t.aufgabe }),
              h("span", { class: "kft-radar-stats", text: "Fehler/offen " + t.fehlerquote + " % · Hilfe " + t.hilfequote + " % (" + t.versuche + "×)" })
            ),
            h("a", { class: "kft-btn", href: jumpHref, target: "_blank", rel: "noopener", title: fol ? "Passende Folien im Beamer öffnen" : "Aufgabe in Lehrervorschau öffnen", text: "📽️ Besprechen" })
          );
        })
      );
    });

    return h("section", { class: "kft-radar glass", id: "kftStolpersteinRadar" }, hd, h("div", { class: "kft-radar-grid" }, cards));
  }

  /* ---------- 2. 1-Klick-Vertretungspaket (Modal + 48h DSGVO-Link) ---------- */
  function b64uEncode(obj) {
    var json = JSON.stringify(obj);
    var bytes = new TextEncoder().encode(json);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64uDecode(str) {
    var b64 = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function buildVertretungData(s, ctx) {
    var seiten = ctx.seiten() || [];
    var origin = location.origin || "https://klassefit.de";
    var ord = s.ordner || "";
    var base = ord.replace(/-(folien|selbst|missionen|test)$/i, "");
    var fol = s.art === "folien" ? s : findFolienSibling(seiten, ord);
    var selb = s.art === "selbstlernen" || s.art === "mission" ? s : null;
    if (!selb) {
      for (var i = 0; i < seiten.length; i++) {
        var x = seiten[i];
        if ((x.art === "selbstlernen" || x.art === "mission") && x.ordner && x.ordner.indexOf(base) === 0) { selb = x; break; }
      }
    }
    var kl = ctx.klasse || ((s.klassen || []).filter(function (k) { return k && k !== "*"; })[0] || "");
    var nv = getNiveau(ctx.niveauMap(), kl, selb ? selb.ordner : ord);
    var fr = findFrist(ctx.fristen(), selb ? selb.ordner : ord, kl);
    var folStand = null;
    if (fol && ctx.folienStand) {
      var stAll = ctx.folienStand() || {};
      var arr = stAll[fol.ordner] || [];
      for (var j = 0; j < arr.length; j++) if (!kl || String(arr[j].klasse).toLowerCase() === kl.toLowerCase()) { folStand = arr[j]; break; }
    }
    var folUrl = fol ? (origin + "/" + fol.ordner + "/?vorschau" + (folStand && folStand.folie_nr ? "#" + folStand.folie_nr : "")) : "";
    var selbUrl = selb ? (origin + "/" + selb.ordner + "/") : (origin + "/" + ord + "/");
    var druckUrl = (selb ? (origin + "/" + selb.ordner) : (origin + "/" + ord)) + "/?vorschau&niveau=" + encodeURIComponent(nv);
    var nvLbl = nv === "basis" ? "Basis" : nv === "profi" ? "Profi" : "Standard";
    var lines = [
      "VERTRETUNGSPAKET · KlasseFit",
      "Thema: " + (s.titel || ord) + (kl ? " (Klasse " + kl + ")" : ""),
      "Niveau: " + nvLbl + (fr ? " · Frist: bis " + fmtDateDE(fr.bis) : ""),
      "",
      "Kurz-Stundenablauf (45 Min.):",
      "1. Einstieg (10 Min.): Gemeinsamer Start am Beamer" + (folStand ? " ab Folie " + folStand.folie_nr + (folStand.notiz ? " (" + folStand.notiz + ")" : "") : "") + ".",
      "   Folien-Vorschau: " + (folUrl || selbUrl),
      "2. Erarbeitung (25 Min.): Selbstständiges Üben am Laptop/Tablet auf KlasseFit (Lösungsweg ins Heft, Ergebnis prüfen).",
      "   Selbstlernseite: " + selbUrl,
      "3. Sicherung / Druck-AB (10 Min.): Besprechung offener Fragen; alternativ A4-Arbeitsblatt (mit QR-Code) austeilen.",
      "   A4-Druckansicht (" + nvLbl + "): " + druckUrl,
      "",
      "Datenschutz-Hinweis: Dieses Paket enthält keinerlei Schülerdaten oder Zugangscodes."
    ];
    return {
      titel: s.titel || ord,
      klasse: kl,
      niveau: nvLbl,
      frist: fr ? fmtDateDE(fr.bis) : "",
      folUrl: folUrl,
      selbUrl: selbUrl,
      druckUrl: druckUrl,
      text: lines.join("\n")
    };
  }

  function openVertretungModal(s, ctx) {
    var old = document.getElementById("kftModalBg");
    if (old) old.remove();
    var pkg = buildVertretungData(s, ctx);
    var expMs = Date.now() + 48 * 3600 * 1000;
    var shareObj = { t: pkg.titel, k: pkg.klasse, n: pkg.niveau, f: pkg.frist, fu: pkg.folUrl, su: pkg.selbUrl, du: pkg.druckUrl, exp: expMs };
    var shareUrl = (location.origin || "https://klassefit.de") + "/#/vertretung/" + b64uEncode(shareObj);

    var bg = document.createElement("div");
    bg.id = "kftModalBg";
    bg.className = "kft-modal-bg";
    bg.innerHTML =
      '<div class="kft-modal" role="dialog" aria-modal="true" aria-label="Vertretungspaket">' +
        '<div class="kft-modal-hd">' +
          '<div><h3>📋 1-Klick-Vertretungspaket</h3><div class="kft-radar-sub">' + esc(pkg.titel) + (pkg.klasse ? " · Klasse " + esc(pkg.klasse) : "") + ' · DSGVO-konform (0 Schülerdaten)</div></div>' +
          '<button type="button" class="kft-modal-x" id="kftModalClose" aria-label="Schließen">✕</button>' +
        '</div>' +
        '<div class="kft-links">' +
          (pkg.folUrl ? '<a class="kft-btn" target="_blank" rel="noopener" href="' + esc(pkg.folUrl) + '">📽️ Folien-Vorschau</a>' : "") +
          '<a class="kft-btn" target="_blank" rel="noopener" href="' + esc(pkg.selbUrl) + '">📘 Selbstlernseite</a>' +
          '<a class="kft-btn" target="_blank" rel="noopener" href="' + esc(pkg.druckUrl) + '">🖨️ A4-Druckansicht (' + esc(pkg.niveau) + ')</a>' +
        '</div>' +
        '<pre class="kft-pre" id="kftVertText">' + esc(pkg.text) + '</pre>' +
        '<div class="kft-links">' +
          '<button type="button" class="kft-btn pri" id="kftCopyPlan">📋 Ablauf kopieren</button>' +
          '<button type="button" class="kft-btn" id="kftCopyLink">🔗 48h-Vertretungs-Link kopieren</button>' +
          '<button type="button" class="kft-btn" id="kftDlTxt">📄 Als .txt laden</button>' +
        '</div>' +
      '</div>';
    bg.addEventListener("click", function (e) { if (e.target === bg) bg.remove(); });
    document.body.appendChild(bg);
    document.getElementById("kftModalClose").onclick = function () { bg.remove(); };
    document.getElementById("kftCopyPlan").onclick = function () {
      copyText(pkg.text, "Vertretungs-Ablauf kopiert");
    };
    document.getElementById("kftCopyLink").onclick = function () {
      copyText(shareUrl, "48h-Vertretungs-Link kopiert (0 Schülerdaten)");
    };
    document.getElementById("kftDlTxt").onclick = function () {
      downloadFile("vertretung-" + (s.ordner || "thema") + ".txt", pkg.text, "text/plain;charset=utf-8");
      toast("Vertretungspaket als .txt gespeichert");
    };
  }

  function copyText(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(okMsg); }).catch(function () { fallbackCopy(txt, okMsg); });
    } else {
      fallbackCopy(txt, okMsg);
    }
  }
  function fallbackCopy(txt, okMsg) {
    var ta = document.createElement("textarea");
    ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); toast(okMsg); } catch (e) { toast("Bitte Text manuell kopieren"); }
    ta.remove();
  }
  function downloadFile(name, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 300);
  }

  /* Oeffentliche Leseansicht fuer 48h-Vertretungs-Link (#/vertretung/<payload>, 0 Schuelerdaten) */
  function renderVertretungHash(appEl) {
    var m = /^#\/vertretung\/([A-Za-z0-9_-]+)$/.exec(location.hash || "");
    if (!m) return false;
    var data = null;
    try { data = b64uDecode(m[1]); } catch (e) { data = null; }
    if (!data || !data.t) {
      appEl.innerHTML = '<div class="glass empty" style="max-width:560px;margin:40px auto"><h2>Vertretungspaket ungültig</h2><p class="muted">Dieser Link ist unvollständig.</p><a class="kft-btn pri" href="/">Zum KlasseFit-Portal</a></div>';
      return true;
    }
    if (data.exp && Date.now() > data.exp) {
      appEl.innerHTML = '<div class="glass empty" style="max-width:560px;margin:40px auto"><h2>Vertretungs-Link abgelaufen</h2><p class="muted">Dieser zeitlich begrenzte Vertretungs-Link ist nicht mehr gültig.</p><a class="kft-btn pri" href="/">Zum KlasseFit-Portal</a></div>';
      return true;
    }
    var bisStr = data.exp ? new Date(data.exp).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
    appEl.innerHTML =
      '<div class="glass" style="max-width:680px;margin:24px auto;padding:20px 22px;border-radius:20px">' +
        '<div style="font:700 12px/1.2 system-ui,sans-serif;color:#1c5d99;text-transform:uppercase;letter-spacing:.04em">KlasseFit · Vertretungspaket</div>' +
        '<h1 style="margin:6px 0 4px;font-size:22px">' + esc(data.t) + (data.k ? " · Klasse " + esc(data.k) : "") + '</h1>' +
        '<p class="muted" style="margin:0 0 14px">Niveau: <b>' + esc(data.n || "Standard") + '</b>' + (data.f ? " · Frist: bis " + esc(data.f) : "") + (bisStr ? " · Link gültig bis " + esc(bisStr) : "") + '</p>' +
        '<ol style="line-height:1.65;padding-left:20px;margin:0 0 16px">' +
          '<li><b>Einstieg (10 Min.):</b> Gemeinsamer Start über die Folien-Vorschau am Beamer.</li>' +
          '<li><b>Erarbeitung (25 Min.):</b> Schüler arbeiten selbstständig auf der Selbstlernseite (Lösungsweg ins Heft).</li>' +
          '<li><b>Sicherung (10 Min.):</b> Offene Fragen klären oder A4-Arbeitsblatt drucken/austeilen.</li>' +
        '</ol>' +
        '<div class="kft-links">' +
          (data.fu ? '<a class="kft-btn pri" href="' + esc(data.fu) + '">📽️ Folien-Vorschau</a>' : "") +
          (data.su ? '<a class="kft-btn" href="' + esc(data.su) + '">📘 Selbstlernseite</a>' : "") +
          (data.du ? '<a class="kft-btn" href="' + esc(data.du) + '">🖨️ A4-Druckansicht</a>' : "") +
          '<a class="kft-btn" href="/">🏠 Portal-Startseite</a>' +
        '</div>' +
        '<p class="muted" style="margin:14px 0 0;font-size:12px">DSGVO-konform: Dieser Link enthält keine Schülerdaten und keine Zugangscodes.</p>' +
      '</div>';
    return true;
  }

  /* ---------- 3 & 4. Fristen, Erledigt-Liste & Differenzierungs-Tab ---------- */
  function openFristModal(s, klasse, ctx) {
    var old = document.getElementById("kftModalBg");
    if (old) old.remove();
    var kl = klasse || ((s.klassen || []).filter(function (k) { return k && k !== "*"; })[0] || "");
    var sid = String(s.ordner || s.key || "").toLowerCase();
    var ex = findFrist(ctx.fristen(), sid, kl);
    var curNv = getNiveau(ctx.niveauMap(), kl, sid);
    var defDate = ex ? ex.bis : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    var bg = document.createElement("div");
    bg.id = "kftModalBg";
    bg.className = "kft-modal-bg";
    bg.innerHTML =
      '<div class="kft-modal" role="dialog" aria-modal="true" aria-label="Frist & Differenzierung">' +
        '<div class="kft-modal-hd">' +
          '<div><h3>📅 Frist & Differenzierung</h3><div class="kft-radar-sub">' + esc(s.titel || sid) + '</div></div>' +
          '<button type="button" class="kft-modal-x" id="kftModalClose" aria-label="Schließen">✕</button>' +
        '</div>' +
        '<div class="kft-field"><label for="kftFmKl">Klasse</label><input id="kftFmKl" type="text" value="' + esc(kl) + '" placeholder="z. B. 8b"></div>' +
        '<div class="kft-field"><label for="kftFmBis">Frist (bis Datum)</label><input id="kftFmBis" type="date" value="' + esc(defDate) + '"></div>' +
        '<div class="kft-field"><label for="kftFmNotiz">Kurzer Hinweis (optional, für Schüler sichtbar)</label><input id="kftFmNotiz" type="text" maxlength="120" value="' + esc(ex ? ex.notiz : "") + '" placeholder="z. B. Aufgaben 1–4 ins Heft"></div>' +
        '<div class="kft-field"><label for="kftFmNv">Differenzierungs-Niveau</label><select id="kftFmNv">' +
          '<option value="basis"' + (curNv === "basis" ? " selected" : "") + '>Basis</option>' +
          '<option value="standard"' + (curNv === "standard" ? " selected" : "") + '>Standard</option>' +
          '<option value="profi"' + (curNv === "profi" ? " selected" : "") + '>Profi</option>' +
        '</select></div>' +
        '<div class="kft-links">' +
          '<button type="button" class="kft-btn pri" id="kftFmSave">Speichern</button>' +
          (ex ? '<button type="button" class="kft-btn danger" id="kftFmDel">Frist entfernen</button>' : "") +
        '</div>' +
      '</div>';
    bg.addEventListener("click", function (e) { if (e.target === bg) bg.remove(); });
    document.body.appendChild(bg);
    document.getElementById("kftModalClose").onclick = function () { bg.remove(); };
    document.getElementById("kftFmSave").onclick = function () {
      var kVal = document.getElementById("kftFmKl").value.trim();
      var bVal = document.getElementById("kftFmBis").value.trim();
      var nVal = document.getElementById("kftFmNotiz").value.trim();
      var nvVal = document.getElementById("kftFmNv").value;
      if (!kVal || !bVal) { toast("Bitte Klasse und Datum angeben"); return; }
      ctx.saveFrist(kVal, sid, bVal, nVal).then(function (ok) {
        if (ok && nvVal !== curNv) return ctx.setNiveau(kVal, sid, nvVal);
      }).then(function () { bg.remove(); });
    };
    var delBtn = document.getElementById("kftFmDel");
    if (delBtn) delBtn.onclick = function () {
      var kVal = document.getElementById("kftFmKl").value.trim() || kl;
      ctx.delFrist(kVal, sid).then(function () { bg.remove(); });
    };
  }

  function fristenView(h, ctx) {
    var fristen = ctx.fristen() || [];
    var statusMap = ctx.fristStatus() || {};
    var niveauMap = ctx.niveauMap() || {};
    var seiten = (ctx.seiten() || []).filter(function (s) { return s.ordner && s.art !== "folien"; });
    var byOrdner = {};
    (ctx.seiten() || []).forEach(function (s) { if (s.ordner) byOrdner[s.ordner] = s; });
    var klassen = ctx.klassen || [];
    var selKl = ctx.klasse || klassen[0] || "";

    var klSelect = h("select", { id: "kftNewKl", "aria-label": "Klasse" },
      klassen.map(function (k) { return h("option", { value: k, selected: k === selKl ? true : null, text: "Klasse " + k }); }));
    var seiteSelect = h("select", { id: "kftNewSeite", "aria-label": "Thema" },
      seiten.filter(function (s) { return !selKl || (s.klassen || []).indexOf(selKl) >= 0 || (s.klassen || []).indexOf("*") >= 0; })
        .slice(0, 120)
        .map(function (s) { return h("option", { value: s.ordner, text: s.titel + " (" + s.art + ")" }); }));
    klSelect.addEventListener("change", function () {
      var nk = klSelect.value;
      var opts = seiten.filter(function (s) { return !nk || (s.klassen || []).indexOf(nk) >= 0 || (s.klassen || []).indexOf("*") >= 0; }).slice(0, 120);
      seiteSelect.replaceChildren.apply(seiteSelect, opts.map(function (s) { return h("option", { value: s.ordner, text: s.titel + " (" + s.art + ")" }); }));
    });
    var dateInp = h("input", { id: "kftNewBis", type: "date", value: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) });
    var nivSelect = h("select", { id: "kftNewNv", "aria-label": "Niveau" },
      NIVEAUS.map(function (nv) { return h("option", { value: nv.id, selected: nv.id === "standard" ? true : null, text: nv.label }); }));
    var notizInp = h("input", { id: "kftNewNotiz", type: "text", maxlength: "120", placeholder: "z. B. Aufgaben 1–3" });

    var form = h("div", { class: "kft-form glass", id: "kftFristForm" },
      h("div", { class: "kft-field" }, h("label", { for: "kftNewKl", text: "Klasse" }), klSelect),
      h("div", { class: "kft-field" }, h("label", { for: "kftNewSeite", text: "Thema / Seite" }), seiteSelect),
      h("div", { class: "kft-field" }, h("label", { for: "kftNewBis", text: "Frist bis" }), dateInp),
      h("div", { class: "kft-field" }, h("label", { for: "kftNewNv", text: "Differenzierung" }), nivSelect),
      h("div", { class: "kft-field" }, h("label", { for: "kftNewNotiz", text: "Hinweis (optional)" }), notizInp),
      h("button", {
        type: "button", class: "kft-btn cta", id: "kftAddFristBtn", text: "+ Frist speichern",
        onclick: function () {
          var k = klSelect.value, s = seiteSelect.value, b = dateInp.value, nv = nivSelect.value, nz = notizInp.value.trim();
          if (!k || !s || !b) { toast("Bitte Klasse, Thema und Datum wählen"); return; }
          ctx.saveFrist(k, s, b, nz).then(function (ok) {
            if (ok && nv !== "standard") return ctx.setNiveau(k, s, nv);
          });
        }
      })
    );

    var filtered = fristen.filter(function (f) { return !ctx.klasse || String(f.klasse).toLowerCase() === String(ctx.klasse).toLowerCase(); });
    var listEl;
    if (!filtered.length) {
      listEl = h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Noch keine Aufgaben-Fristen gesetzt. Oben kannst du eine Frist anlegen – Schüler sehen dann ein dezentes „Bis Datum“-Badge auf ihrer Themenkarte." }));
    } else {
      listEl = h("div", { class: "kft-frist-list" }, filtered.map(function (f) {
        var key = String(f.klasse).toLowerCase() + "|" + String(f.seite_id).toLowerCase();
        var s = byOrdner[f.seite_id];
        var st = statusMap[key];
        var nv = getNiveau(niveauMap, f.klasse, f.seite_id);
        var exp = !!expandedFrist[key];
        var tot = st ? Math.max(1, st.gesamt) : 1;
        var pOk = st ? Math.round(100 * st.fertig / tot) : 0;
        var pMid = st ? Math.round(100 * st.angefangen / tot) : 0;

        var detailEl = null;
        if (exp && st && st.liste) {
          detailEl = h("div", { class: "kft-erledigt-box" },
            [
              ["🟢 Fertig (" + st.fertig + ")", st.liste.fertig || []],
              ["🟡 Angefangen (" + st.angefangen + ")", st.liste.angefangen || []],
              ["⚪ Noch offen (" + st.offen + ")", st.liste.offen || []]
            ].map(function (col) {
              return h("div", { class: "kft-erledigt-col" },
                h("h4", { text: col[0] }),
                col[1].length
                  ? h("ul", {}, col[1].map(function (x) { return h("li", {}, h("span", { text: x.label }), h("span", { class: "muted", text: x.prozent + " %" })); }))
                  : h("div", { class: "muted", style: "font-size:12px", text: "–" })
              );
            })
          );
        }

        return h("div", { class: "kft-frist-card glass", "data-kft-frist": key },
          h("div", { class: "kft-frist-top" },
            h("div", {},
              h("div", { class: "kft-frist-title", text: (s ? s.titel : f.seite_id) + " · Klasse " + f.klasse }),
              h("div", { class: "kft-frist-sub", text: "Frist: bis " + fmtDateDE(f.bis) + (f.notiz ? " · " + f.notiz : "") })
            ),
            h("div", { class: "kft-bar-grp" },
              niveauPickerEl(h, f.klasse, f.seite_id, nv, function (stufe) { ctx.setNiveau(f.klasse, f.seite_id, stufe); }),
              h("button", { type: "button", class: "kft-btn danger", text: "Entfernen", onclick: function () { ctx.delFrist(f.klasse, f.seite_id); } })
            )
          ),
          st ? h("div", {},
            h("div", { class: "kft-progbar", title: st.fertig + " fertig · " + st.angefangen + " angefangen · " + st.offen + " offen" },
              h("i", { class: "ok", style: "width:" + pOk + "%" }),
              h("i", { class: "mid", style: "width:" + pMid + "%" })
            ),
            h("div", { class: "kft-stat-row", style: "margin-top:8px" },
              h("button", { type: "button", class: "kft-pill ok", text: "🟢 Fertig: " + st.fertig, onclick: function () { expandedFrist[key] = !expandedFrist[key]; ctx.render(); } }),
              h("button", { type: "button", class: "kft-pill mid", text: "🟡 Angefangen: " + st.angefangen, onclick: function () { expandedFrist[key] = !expandedFrist[key]; ctx.render(); } }),
              h("button", { type: "button", class: "kft-pill off", text: "⚪ Noch offen: " + st.offen, onclick: function () { expandedFrist[key] = !expandedFrist[key]; ctx.render(); } }),
              h("span", { class: "muted", style: "font-size:12px", text: exp ? "▲ Liste ausblenden" : "▼ Schülerstatus anzeigen" })
            )
          ) : h("div", { class: "muted", style: "font-size:12.5px", text: ctx.fristStatusLoading() ? "Erledigt-Status wird geladen …" : "Noch keine Statusdaten geladen." }),
          detailEl
        );
      }));
    }

    return h("div", { id: "kftFristenView" },
      h("div", { class: "kft-radar-hd", style: "margin-bottom:8px" },
        h("div", {}, h("h3", { text: "📅 Aufgaben-Fristen & Differenzierung" }), h("div", { class: "kft-radar-sub", text: "Fristen erscheinen dezent auf den Schülerkarten; Niveau (Basis / Standard / Profi) gilt für Selbstlernseite und A4-Druck." })),
        h("button", { type: "button", class: "kft-btn", text: "↻ Status aktualisieren", onclick: function () { ctx.loadFristen(true); } })
      ),
      form,
      listEl
    );
  }

  /* ---------- 5. 1-Klick-Export (CSV UTF-8 BOM + A4 Klassenbericht PDF/Druck) ---------- */
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[;"\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCols(d, v) {
    var sMap = {};
    ((d && d.seiten) || []).forEach(function (s) { sMap[s.key] = s; });
    var th = (v && v.themen) || (d && d.themen) || [];
    return th.map(function (t) {
      var s = sMap[t.seite];
      return { key: t.seite + "|" + t.thema, title: (s ? s.titel : t.seite) + (t.label && t.label !== "Gesamt" ? " · " + t.label : "") };
    });
  }

  function exportCsv(d, v, helpers) {
    var cols = exportCols(d, v);
    var zellen = (d && d.zellen) || {};
    var head = ["Schüler", "Klasse", "Aktiv (7 Tage)"].concat(cols.map(function (c) { return c.title; }));
    var rows = [head.map(csvCell).join(";")];
    (v.sch || []).forEach(function (sch) {
      var act = helpers.aktiv7 ? (helpers.aktiv7(d, sch) ? "ja" : "nein") : "";
      var line = [sch.anzeige || sch.name || sch.id, sch.klasse || "", act];
      var z = zellen[sch.id] || {};
      cols.forEach(function (col) {
        var c = z[col.key] || null;
        if (!c) { line.push(""); return; }
        if (c.pct != null) {
          var txt = Math.round(c.pct) + " %";
          if (c.note) txt += " (Note " + c.note + ")";
          line.push(txt);
        } else if (c.status === "fertig") {
          line.push("fertig");
        } else if (c.wert != null) {
          line.push(String(c.wert));
        } else {
          line.push("");
        }
      });
      rows.push(line.map(csvCell).join(";"));
    });
    var klTag = (v && v.klasse) || "alle-klassen";
    var fname = "klassefit-export-" + String(klTag).replace(/[^a-z0-9_-]/gi, "_") + "-" + todayYmd() + ".csv";
    var content = "\uFEFF" + rows.join("\r\n");
    downloadFile(fname, content, "text/csv;charset=utf-8");
    toast("CSV-Export erstellt (" + (v.sch || []).length + " Zeilen)");
    return { filename: fname, rows: rows.length - 1, content: content };
  }

  function openKlassenbericht(d, v, helpers, radarData) {
    var old = document.getElementById("kftPrintOverlay");
    if (old) old.remove();
    var klLbl = (v && v.klasse) ? "Klasse " + v.klasse : "Alle Klassen";
    var nowStr = new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    var cols = exportCols(d, v).slice(0, 10);
    var zellen = (d && d.zellen) || {};
    var headHtml = "<th>Schüler</th><th>Kl.</th>" + cols.map(function (c) { return "<th>" + esc(String(c.title).slice(0, 24)) + "</th>"; }).join("");
    var bodyHtml = (v.sch || []).map(function (sch) {
      var z = zellen[sch.id] || {};
      var tds = cols.map(function (col) {
        var c = z[col.key] || null;
        if (!c) return "<td>–</td>";
        if (c.pct != null) return "<td>" + Math.round(c.pct) + " %" + (c.note ? " · N" + esc(c.note) : "") + "</td>";
        return "<td>" + esc(c.status === "fertig" ? "✓" : (c.wert != null ? c.wert : "·")) + "</td>";
      }).join("");
      return "<tr><td><b>" + esc(sch.anzeige || sch.name || sch.id) + "</b></td><td>" + esc(sch.klasse || "") + "</td>" + tds + "</tr>";
    }).join("");

    var ov = document.createElement("div");
    ov.id = "kftPrintOverlay";
    ov.innerHTML =
      '<div class="kft-pbar">' +
        '<div><b>Klassenbericht · ' + esc(klLbl) + '</b> (' + (v.sch || []).length + ' Schüler)</div>' +
        '<div class="kft-bar-grp">' +
          '<button type="button" class="kft-btn pri" id="kftDoPrint">🖨️ Drucken / Als PDF speichern</button>' +
          '<button type="button" class="kft-btn" id="kftClosePrint">Schließen</button>' +
        '</div>' +
      '</div>' +
      '<div class="kft-pdoc">' +
        '<h1>KlasseFit · Klassenbericht (' + esc(klLbl) + ')</h1>' +
        '<div class="kft-pmeta">Stand: ' + esc(nowStr) + ' · ' + (v.sch || []).length + ' Schüler · ' + cols.length + ' angezeigte Themen/Tests</div>' +
        '<table><thead><tr>' + headHtml + '</tr></thead><tbody>' + bodyHtml + '</tbody></table>' +
      '</div>';
    document.body.appendChild(ov);
    document.body.classList.add("kft-printing");
    document.getElementById("kftDoPrint").onclick = function () { try { window.print(); } catch (e) {} };
    document.getElementById("kftClosePrint").onclick = function () {
      document.body.classList.remove("kft-printing");
      ov.remove();
    };
  }

  function cockpitBar(h, d, v, ctx, helpers) {
    var kl = ctx.klasse || "";
    var seiten = (ctx.seiten() || []).filter(function (s) { return !kl || (s.klassen || []).indexOf(kl) >= 0 || (s.klassen || []).indexOf("*") >= 0; });
    return h("div", { class: "kft-bar glass", id: "kftCockpitBar" },
      h("div", { class: "kft-bar-grp" },
        h("button", { type: "button", class: "kft-btn pri", id: "kftExportCsv", text: "📊 CSV-Export", title: "Klassenfortschritt & Testergebnisse als Excel/LibreOffice-CSV (UTF-8 BOM, Semikolon)", onclick: function () { exportCsv(d, v, helpers); } }),
        h("button", { type: "button", class: "kft-btn", id: "kftExportPdf", text: "🖨️ Klassenbericht (A4/PDF)", title: "Kompakter A4-Klassenbericht zum Drucken oder Speichern als PDF", onclick: function () { openKlassenbericht(d, v, helpers, ctx.radar()); } }),
        window.KFDruck ? h("button", { type: "button", class: "kft-btn", id: "kfdPrintAll", text: "📄 Einzelblätter", title: "Einzelbewertungen je Schüler ausdrucken", onclick: function () { window.KFDruck.printAll(d, v, helpers); } }) : null
      ),
      h("div", { class: "kft-bar-grp" },
        seiten.length ? h("button", { type: "button", class: "kft-btn", id: "kftVertQuick", text: "📋 Vertretungspaket", onclick: function () { openVertretungModal(seiten[0], ctx); } }) : null,
        ctx.beamerHref ? h("a", { class: "kft-btn", id: "kbLink", target: "_blank", rel: "noopener", href: ctx.beamerHref, text: "📽️ Klassen-Beamer" + (kl ? " (" + kl + ")" : "") }) : null,
        ctx.gamiEl || null,
        ctx.abenteuerEl || null
      )
    );
  }

  /* Falls #/vertretung/<payload> direkt aufgerufen wird, sofort nach Skript-Laden rendern */
  function bootVertretungHash() {
    if (/^#\/vertretung\//.test(location.hash || "")) {
      var el = document.getElementById("app");
      if (el) renderVertretungHash(el);
    }
  }
  window.addEventListener("hashchange", bootVertretungHash);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootVertretungHash);
  else bootVertretungHash();

  window.LehrerToolkit = {
    NIVEAUS: NIVEAUS,
    navBar: navBar,
    groupForTab: groupForTab,
    fristBadgeEl: fristBadgeEl,
    niveauBadgeEl: niveauBadgeEl,
    niveauPickerEl: niveauPickerEl,
    getNiveau: getNiveau,
    syncNiveauStorage: syncNiveauStorage,
    cardActionsEl: cardActionsEl,
    radarSection: radarSection,
    openVertretungModal: openVertretungModal,
    renderVertretungHash: renderVertretungHash,
    openFristModal: openFristModal,
    fristenView: fristenView,
    cockpitBar: cockpitBar,
    exportCsv: exportCsv,
    toast: toast
  };
})();

;
/* === ka-generator.js === */
/* KM-156 (23.12.2026): Klassenarbeit- & Test-Generator aus vorgeprueften Themen-Pools
   Strikt nur fuer Lehrkraft/Superuser (istLehrkraft() && !S.sv), niemals fuer Schueler sichtbar.
   Rein clientseitig auf Basis von portal/ka-pools.js (lazy-loaded) + Live-Folien-Stand (folien_stand_get, KM-155). */
(function () {
  "use strict";

  var GRADES_BY_FACH = {
    mathe: ["7", "8", "9", "10"],
    informatik: ["6", "7", "8"]
  };
  var DURATIONS = [
    { id: "15", label: "15 Min. Mini-Test", count: 4, formP: 0 },
    { id: "45", label: "45 Min. Klassenarbeit", count: 8, formP: 2 },
    { id: "90", label: "90 Min. Arbeit", count: 12, formP: 2 }
  ];
  var MIXES = {
    ausgewogen: { label: "Ausgewogen (35 / 45 / 20)", basis: 0.35, standard: 0.45, profi: 0.20 },
    basis: { label: "Basis-stark (50 / 35 / 15)", basis: 0.50, standard: 0.35, profi: 0.15 },
    anspruch: { label: "Anspruchsvoll (20 / 45 / 35)", basis: 0.20, standard: 0.45, profi: 0.35 }
  };
  var LEVEL_LBL = { basis: "Basis", standard: "Standard", profi: "Profi" };
  var VER_LETTERS = ["A", "B", "C", "D", "E"];

  var poolsState = { loading: false, loaded: false, err: "" };
  var ST = {
    fach: "mathe",
    jahrgang: "8",
    schulklasse: "",
    format: "papier",       // "papier" | "online"
    dauer: "45",            // "15" | "45" | "90"
    mix: "ausgewogen",
    schule: "Theodor Fontane Gemeinschaftsschule",
    titel: "Klassenarbeit Mathematik",
    datum: fmtTodayDE(),
    hilfsmittel: "Taschenrechner, Geodreieck, Formelsammlung",
    selectedTopics: {},     // topicId -> true
    items: [],              // [{ topicId, taskId, vOffset }]
    standMsg: "",
    onlineVer: 0,           // 0..4 (A..E)
    inited: false
  };

  function fmtTodayDE() {
    var d = new Date();
    return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear();
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function ensurePools(onDone) {
    if (window.KF_KA_POOLS && Array.isArray(window.KF_KA_POOLS.themen)) {
      poolsState.loaded = true;
      return;
    }
    if (poolsState.loading) return;
    poolsState.loading = true;
    poolsState.err = "";
    var sc = document.createElement("script");
    sc.src = "portal/ka-pools.js?v=20261223a";
    sc.onload = function () {
      poolsState.loading = false;
      poolsState.loaded = !!(window.KF_KA_POOLS && Array.isArray(window.KF_KA_POOLS.themen));
      if (!poolsState.loaded) poolsState.err = "Aufgaben-Pools konnten nicht geladen werden.";
      if (onDone) onDone();
    };
    sc.onerror = function () {
      poolsState.loading = false;
      poolsState.err = "Fehler beim Laden von portal/ka-pools.js.";
      if (onDone) onDone();
    };
    document.head.appendChild(sc);
  }

  function getThemen(fach, jahrgang) {
    if (!window.KF_KA_POOLS || !Array.isArray(window.KF_KA_POOLS.themen)) return [];
    return window.KF_KA_POOLS.themen.filter(function (t) {
      return t.fach === fach && String(t.klasse) === String(jahrgang);
    });
  }

  function findTopic(topicId) {
    var all = (window.KF_KA_POOLS && window.KF_KA_POOLS.themen) || [];
    for (var i = 0; i < all.length; i++) if (all[i].id === topicId) return all[i];
    return null;
  }

  function findTask(topicId, taskId) {
    var th = findTopic(topicId);
    if (!th) return null;
    for (var i = 0; i < th.aufgaben.length; i++) if (th.aufgaben[i].id === taskId) return th.aufgaben[i];
    return null;
  }

  function durCfg() {
    for (var i = 0; i < DURATIONS.length; i++) if (DURATIONS[i].id === ST.dauer) return DURATIONS[i];
    return DURATIONS[1];
  }

  function folienStandForTopic(th, folienStand, schulklasse) {
    if (!th || !folienStand) return [];
    var hits = [];
    (th.folienIds || []).forEach(function (fid) {
      var list = folienStand[String(fid).toLowerCase()] || [];
      list.forEach(function (st) {
        if (!st || !st.klasse) return;
        if (schulklasse && String(st.klasse).toLowerCase() !== String(schulklasse).toLowerCase()) return;
        if (!schulklasse && String(parseInt(st.klasse, 10)) !== String(th.klasse)) return;
        hits.push(st);
      });
    });
    return hits;
  }

  function initSelectionForGrade() {
    var list = getThemen(ST.fach, ST.jahrgang);
    ST.selectedTopics = {};
    for (var i = 0; i < Math.min(3, list.length); i++) ST.selectedTopics[list[i].id] = true;
    ST.standMsg = "";
    ST.titel = (ST.dauer === "15" ? "Mini-Test " : "Klassenarbeit ") + (ST.fach === "mathe" ? "Mathematik" : "Informatik");
    ST.hilfsmittel = ST.fach === "mathe" ? "Taschenrechner, Geodreieck, Formelsammlung" : "ohne Hilfsmittel (Füller/Stift)";
    rebuildItems();
  }

  function rebuildItems() {
    var themen = getThemen(ST.fach, ST.jahrgang).filter(function (t) { return ST.selectedTopics[t.id]; });
    if (!themen.length) { ST.items = []; return; }
    var target = durCfg().count;
    var mix = MIXES[ST.mix] || MIXES.ausgewogen;
    var nBasis = Math.max(1, Math.round(target * mix.basis));
    var nProfi = Math.max(1, Math.round(target * mix.profi));
    var nStd = Math.max(1, target - nBasis - nProfi);
    while (nBasis + nStd + nProfi > target) {
      if (nStd > 1) nStd--; else if (nBasis > 1) nBasis--; else nProfi--;
    }
    var quotas = { basis: nBasis, standard: nStd, profi: nProfi };
    var chosen = [];
    var used = {};
    ["basis", "standard", "profi"].forEach(function (lv) {
      var need = quotas[lv];
      var pool = [];
      themen.forEach(function (th) {
        th.aufgaben.forEach(function (t) {
          if (t.level === lv) pool.push({ topicId: th.id, taskId: t.id });
        });
      });
      // Round-robin across selected topics for balanced coverage
      var byTopic = {};
      pool.forEach(function (p) { (byTopic[p.topicId] = byTopic[p.topicId] || []).push(p); });
      var tids = Object.keys(byTopic);
      var idx = 0, safety = 0;
      while (need > 0 && tids.length && safety < 200) {
        safety++;
        var tid = tids[idx % tids.length];
        var arr = byTopic[tid];
        if (arr && arr.length) {
          var pick = arr.shift();
          if (!used[pick.taskId]) {
            used[pick.taskId] = true;
            chosen.push({ topicId: pick.topicId, taskId: pick.taskId, vOffset: 0 });
            need--;
          }
        }
        idx++;
        if (tids.every(function (k) { return !byTopic[k].length; })) break;
      }
    });
    // Fill remaining slots if fewer tasks in one level
    if (chosen.length < target) {
      themen.forEach(function (th) {
        th.aufgaben.forEach(function (t) {
          if (chosen.length < target && !used[t.id]) {
            used[t.id] = true;
            chosen.push({ topicId: th.id, taskId: t.id, vOffset: 0 });
          }
        });
      });
    }
    ST.items = chosen;
  }

  function swapTask(index) {
    var cur = ST.items[index];
    if (!cur) return;
    var th = findTopic(cur.topicId);
    var curT = findTask(cur.topicId, cur.taskId);
    if (!th || !curT) return;
    var used = {};
    ST.items.forEach(function (it, i) { if (i !== index) used[it.taskId] = true; });
    // Prefer same topic & same level, then same topic any level, then other selected topics same level
    var candidates = th.aufgaben.filter(function (t) { return t.id !== cur.taskId && t.level === curT.level && !used[t.id]; });
    if (!candidates.length) candidates = th.aufgaben.filter(function (t) { return t.id !== cur.taskId && !used[t.id]; });
    if (!candidates.length) {
      getThemen(ST.fach, ST.jahrgang).forEach(function (oth) {
        if (!ST.selectedTopics[oth.id]) return;
        oth.aufgaben.forEach(function (t) {
          if (t.id !== cur.taskId && !used[t.id]) candidates.push({ _tid: oth.id, t: t });
        });
      });
      if (candidates.length) {
        ST.items[index] = { topicId: candidates[0]._tid, taskId: candidates[0].t.id, vOffset: cur.vOffset };
        return true;
      }
      return false;
    }
    ST.items[index] = { topicId: cur.topicId, taskId: candidates[0].id, vOffset: cur.vOffset };
    return true;
  }

  function rotateNumbers(index) {
    var cur = ST.items[index];
    if (!cur) return;
    cur.vOffset = (cur.vOffset + 1) % 5;
  }

  function calcNotenschluessel(gesamtP) {
    // Skill papier-klassenarbeit: 93 / 75 / 60 / 40 / 20 %, auf halbe Punkte aufgerundet
    var pcts = [
      { note: 1, label: "sehr gut", p: 0.93 },
      { note: 2, label: "gut", p: 0.75 },
      { note: 3, label: "befriedigend", p: 0.60 },
      { note: 4, label: "ausreichend", p: 0.40 },
      { note: 5, label: "mangelhaft", p: 0.20 },
      { note: 6, label: "ungenügend", p: 0 }
    ];
    var rows = [];
    var prevMin = gesamtP + 0.5;
    for (var i = 0; i < pcts.length; i++) {
      var minP = pcts[i].p > 0 ? Math.ceil(gesamtP * pcts[i].p * 2) / 2 : 0;
      var maxP = i === 0 ? gesamtP : Math.max(0, prevMin - 0.5);
      rows.push({
        note: pcts[i].note,
        label: pcts[i].label,
        prozent: pcts[i].p > 0 ? Math.round(pcts[i].p * 100) + " %" : "< 20 %",
        von: minP,
        bis: maxP
      });
      prevMin = minP;
    }
    return rows;
  }

  function fmtP(n) {
    return String(n).replace(".", ",");
  }

  function totalStats() {
    var sum = 0, byLv = { basis: 0, standard: 0, profi: 0 };
    ST.items.forEach(function (it) {
      var t = findTask(it.topicId, it.taskId);
      if (t) { sum += t.punkte; byLv[t.level] = (byLv[t.level] || 0) + 1; }
    });
    var formP = ST.format === "papier" ? durCfg().formP : 0;
    return { aufgabenP: sum, formP: formP, gesamtP: sum + formP, byLv: byLv };
  }

  /* ==================== A4 DRUCK / PDF-EXPORT ==================== */
  function buildStudentSheetHtml(satzLabel, verDelta, stats) {
    var klAnz = ST.schulklasse || ("Klasse " + ST.jahrgang);
    var headCols = ST.items.map(function (_, idx) { return "<th>A" + (idx + 1) + "</th>"; }).join("");
    var maxCols = ST.items.map(function (it) {
      var t = findTask(it.topicId, it.taskId);
      return "<td>" + (t ? t.punkte : 0) + "</td>";
    }).join("");
    var emptyCols = ST.items.map(function () { return "<td>&nbsp;</td>"; }).join("");

    var tasksHtml = ST.items.map(function (it, idx) {
      var th = findTopic(it.topicId);
      var t = findTask(it.topicId, it.taskId);
      if (!t) return "";
      var v = t.varianten[(it.vOffset + verDelta) % 5];
      var karoMm = Math.max(20, Math.min(45, t.punkte * 7));
      return '<div class="kfk-task-blk">'
        + '<div class="kfk-task-hdr">'
        + '<span>Aufgabe ' + (idx + 1) + ' · ' + esc(t.titel) + ' <small style="font-weight:600;color:#475569">(' + esc(th ? th.titel : "") + ')</small></span>'
        + '<span class="kfk-pbox">[ &nbsp;&nbsp;&nbsp; / ' + t.punkte + ' P ]</span>'
        + '</div>'
        + '<div class="kfk-task-q">' + esc(v.frage) + '</div>'
        + '<div class="kfk-karo" style="height:' + karoMm + 'mm"></div>'
        + '<div class="kfk-erg-row"><span><strong>Ergebnis A' + (idx + 1) + ':</strong></span><span class="kfk-erg-box"></span>'
        + (v.einheit ? '<span>' + esc(v.einheit) + '</span>' : '')
        + '</div>'
        + '</div>';
    }).join("");

    return '<section class="kfk-sheet" data-satz="' + esc(satzLabel) + '">'
      + '<span class="kfk-pass tl"></span><span class="kfk-pass tr"></span><span class="kfk-pass bl"></span><span class="kfk-pass br"></span>'
      + '<div class="kfk-phead">'
      + '<div class="kfk-phead-l"><h1>' + esc(ST.titel) + '</h1><div class="sub">' + esc(ST.schule) + ' · ' + esc(klAnz) + ' · ' + esc(durCfg().label) + '</div></div>'
      + '<div class="kfk-satz-box">Satz ' + esc(satzLabel) + '</div>'
      + '</div>'
      + '<div class="kfk-meta-grid">'
      + '<div class="kfk-meta-line"><strong>Name:</strong> ______________________________</div>'
      + '<div class="kfk-meta-line"><strong>Klasse:</strong> ' + esc(klAnz) + '</div>'
      + '<div class="kfk-meta-line"><strong>Datum:</strong> ' + esc(ST.datum) + '</div>'
      + '</div>'
      + '<div style="font-size:9pt;margin-bottom:6px"><strong>Hilfsmittel:</strong> ' + esc(ST.hilfsmittel) + ' &nbsp;|&nbsp; <strong>Gesamtpunkte:</strong> ' + stats.gesamtP + ' P' + (stats.formP ? ' (inkl. ' + stats.formP + ' P Darstellung/Form)' : '') + '</div>'
      + '<ul class="kfk-hinweise"><li>Schreibe deinen vollständigen Lösungsweg übersichtlich in das Karofeld.</li><li>Trage dein Endergebnis gut lesbar in den Ergebnis-Kasten ein und achte auf Einheiten.</li><li>Bei Rundungen: sofern nicht anders angegeben, auf zwei Nachkommastellen runden.</li></ul>'
      + '<table class="kfk-bew-tbl"><thead><tr><th>Aufgabe</th>' + headCols + (stats.formP ? '<th>Form</th>' : '') + '<th>Summe</th><th>Note</th></tr></thead>'
      + '<tbody><tr><td><strong>möglich</strong></td>' + maxCols + (stats.formP ? '<td>' + stats.formP + '</td>' : '') + '<td><strong>' + stats.gesamtP + '</strong></td><td rowspan="2" style="width:14mm"></td></tr>'
      + '<tr><td><strong>erreicht</strong></td>' + emptyCols + (stats.formP ? '<td>&nbsp;</td>' : '') + '<td>&nbsp;</td></tr></tbody></table>'
      + tasksHtml
      + '<div class="kfk-pfoot"><span>KA|' + esc(klAnz) + '|Satz ' + esc(satzLabel) + '</span><span>KlasseFit · Satz ' + esc(satzLabel) + '</span></div>'
      + '</section>';
  }

  function buildEhSheetHtml(stats) {
    var klAnz = ST.schulklasse || ("Klasse " + ST.jahrgang);
    var noten = calcNotenschluessel(stats.gesamtP);
    var ehRows = ST.items.map(function (it, idx) {
      var t = findTask(it.topicId, it.taskId);
      if (!t) return "";
      var vA = t.varianten[it.vOffset % 5];
      var vB = t.varianten[(it.vOffset + 1) % 5];
      return '<div class="kfk-eh-item">'
        + '<h4><span>A' + (idx + 1) + ' · ' + esc(t.titel) + ' (' + esc(LEVEL_LBL[t.level]) + ')</span><span>' + t.punkte + ' P</span></h4>'
        + '<div class="kfk-eh-grid">'
        + '<div><div class="kfk-eh-ans">Satz A: ' + esc(vA.antwort) + '</div><ol class="kfk-eh-steps">' + vA.schritte.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + '</ol></div>'
        + '<div><div class="kfk-eh-ans">Satz B: ' + esc(vB.antwort) + '</div><ol class="kfk-eh-steps">' + vB.schritte.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + '</ol></div>'
        + '</div></div>';
    }).join("");

    var noteRows = noten.map(function (n) {
      return "<tr><td><strong>Note " + n.note + "</strong> (" + n.label + ")</td><td>" + n.prozent + "</td><td>" + fmtP(n.von) + " – " + fmtP(n.bis) + " P</td></tr>";
    }).join("");

    return '<section class="kfk-sheet" data-satz="EH">'
      + '<div class="kfk-phead">'
      + '<div class="kfk-phead-l"><h1>Erwartungshorizont &amp; Notenschlüssel</h1><div class="sub">' + esc(ST.titel) + ' · ' + esc(klAnz) + ' · ' + esc(ST.datum) + '</div></div>'
      + '<div class="kfk-satz-box">Lehrkraft</div>'
      + '</div>'
      + '<div style="font-size:9pt;margin-bottom:8px;padding:6px 8px;background:#f8fafc;border:1px solid #94a3b8">'
      + '<strong>Bewertungsgrundsätze:</strong> Folgefehler werden voll berücksichtigt. Alternative mathematisch/fachlich korrekte Lösungswege erhalten volle Punktzahl. Fehlende Einheit: −0,5 P. '
      + '<strong>Niveau-Verteilung:</strong> Basis ' + stats.byLv.basis + ' · Standard ' + stats.byLv.standard + ' · Profi ' + stats.byLv.profi + ' · Gesamt ' + stats.gesamtP + ' P.'
      + '</div>'
      + ehRows
      + '<h3 style="margin:10px 0 4px;font-size:11pt">Notenschlüssel (Standard 93 / 75 / 60 / 40 / 20 %, auf halbe Punkte aufgerundet)</h3>'
      + '<table class="kfk-note-tbl"><thead><tr><th>Note</th><th>Mindestanteil</th><th>Punktebereich (von ' + stats.gesamtP + ' P)</th></tr></thead><tbody>' + noteRows + '</tbody></table>'
      + '<div class="kfk-pfoot"><span>Erwartungshorizont · Vertraulich (nur Lehrkraft)</span><span>KlasseFit · Satz A &amp; B</span></div>'
      + '</section>';
  }

  function openPrintOverlay() {
    var stats = totalStats();
    if (!ST.items.length) return;
    var old = document.getElementById("kfKaPrintHost");
    if (old) old.remove();
    var host = document.createElement("div");
    host.id = "kfKaPrintHost";
    host.innerHTML = '<div class="kfk-print-bar">'
      + '<div><strong>Druckvorschau A4:</strong> Satz A · Satz B · Erwartungshorizont &amp; Notenschlüssel (' + stats.gesamtP + ' P)</div>'
      + '<div style="display:flex;gap:8px">'
      + '<button type="button" class="pb-ok" id="kfkDoPrint">🖨️ Jetzt drucken / Als PDF speichern</button>'
      + '<button type="button" class="pb-cl" id="kfkClosePrint">✕ Zurück</button>'
      + '</div></div>'
      + buildStudentSheetHtml("A", 0, stats)
      + buildStudentSheetHtml("B", 1, stats)
      + buildEhSheetHtml(stats);
    document.body.appendChild(host);
    document.body.classList.add("kfk-printing");
    document.getElementById("kfkDoPrint").onclick = function () { try { window.print(); } catch (e) {} };
    document.getElementById("kfkClosePrint").onclick = function () {
      document.body.classList.remove("kfk-printing");
      host.remove();
    };
  }

  /* ==================== 5-VERSIONEN ONLINE-TEST JSON ==================== */
  function buildOnlineTestJson() {
    var stats = totalStats();
    var gruppen = {};
    VER_LETTERS.forEach(function (letter, vIdx) {
      var aufg = ST.items.map(function (it, idx) {
        var th = findTopic(it.topicId);
        var t = findTask(it.topicId, it.taskId);
        var v = t.varianten[(it.vOffset + vIdx) % 5];
        return {
          id: letter + (idx + 1),
          poolId: t.id,
          thema: th ? th.titel : "",
          level: t.level,
          punkte: t.punkte,
          titel: t.titel,
          frage: v.frage,
          loesung: v.antwort,
          num: v.num,
          tol: v.tol,
          einheit: v.einheit || "",
          schritte: v.schritte
        };
      });
      gruppen[letter] = {
        version: letter,
        gesamtPunkte: stats.aufgabenP,
        aufgaben: aufg
      };
    });
    return {
      format: "klassefit-online-test-5v",
      version: "1.0",
      erstelltAm: new Date().toISOString(),
      meta: {
        fach: ST.fach,
        jahrgang: ST.jahrgang,
        klasse: ST.schulklasse || ("Klasse " + ST.jahrgang),
        schule: ST.schule,
        titel: ST.titel,
        datum: ST.datum,
        dauerMin: parseInt(ST.dauer, 10),
        hilfsmittel: ST.hilfsmittel,
        gesamtPunkte: stats.aufgabenP
      },
      notenschluessel: calcNotenschluessel(stats.aufgabenP),
      gruppen: gruppen
    };
  }

  function downloadOnlineJson() {
    if (!ST.items.length) return;
    var data = buildOnlineTestJson();
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var fn = "klassefit-test-" + ST.fach + "-kl" + (ST.schulklasse || ST.jahrgang) + "-5versionen.json";
    a.href = url;
    a.download = fn.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 300);
  }

  /* ==================== HAUPT-VIEW (STRIKT LEHRER-ONLY) ==================== */
  function view(h, ctx) {
    if (!ctx || !ctx.istLehrkraft || !ctx.istLehrkraft()) return null;

    if (!poolsState.loaded) {
      ensurePools(ctx.render);
      return h("div", { class: "kfk-wrap", id: "kfKaGenerator" },
        h("div", { class: "kfk-card" },
          h("h2", { text: "📝 Klassenarbeit- & Test-Generator" }),
          h("p", { class: "kfk-sub", text: poolsState.err || "Aufgaben-Pools werden geladen…" })
        )
      );
    }

    if (!ST.inited) {
      ST.inited = true;
      initSelectionForGrade();
    }

    var rerender = ctx.render || function () {};
    var grades = GRADES_BY_FACH[ST.fach] || ["7", "8", "9", "10"];
    if (grades.indexOf(ST.jahrgang) < 0) { ST.jahrgang = grades[0]; initSelectionForGrade(); }

    var allKlassen = (ctx.klassen || []).filter(function (k) {
      return String(parseInt(k, 10)) === String(ST.jahrgang);
    });
    if (ST.schulklasse && allKlassen.indexOf(ST.schulklasse) < 0) ST.schulklasse = "";

    var themen = getThemen(ST.fach, ST.jahrgang);
    var folienStand = (ctx.folienStand && ctx.folienStand()) || {};
    var stats = totalStats();
    var noten = calcNotenschluessel(stats.gesamtP);

    // ---------- SCHRITT 1: AUSWAHL ----------
    var fachSelect = h("select", {
      id: "kfkFach",
      "aria-label": "Fach wählen",
      onchange: function (e) {
        ST.fach = e.target.value;
        ST.jahrgang = (GRADES_BY_FACH[ST.fach] || ["7"])[0];
        ST.schulklasse = "";
        initSelectionForGrade();
        rerender();
      }
    }, [
      h("option", { value: "mathe", text: "📐 Mathematik", selected: ST.fach === "mathe" ? true : null }),
      h("option", { value: "informatik", text: "💻 Informatik", selected: ST.fach === "informatik" ? true : null })
    ]);

    var jgSelect = h("select", {
      id: "kfkJahrgang",
      "aria-label": "Jahrgangsstufe wählen",
      onchange: function (e) {
        ST.jahrgang = e.target.value;
        ST.schulklasse = "";
        initSelectionForGrade();
        rerender();
      }
    }, grades.map(function (g) {
      return h("option", { value: g, text: "Klasse " + g, selected: ST.jahrgang === g ? true : null });
    }));

    var klSelect = h("select", {
      id: "kfkSchulklasse",
      "aria-label": "Schulklasse für Folien-Stand",
      onchange: function (e) {
        ST.schulklasse = e.target.value;
        ST.standMsg = "";
        rerender();
      }
    }, [h("option", { value: "", text: "Alle Klassen (Jg. " + ST.jahrgang + ")", selected: !ST.schulklasse ? true : null })]
      .concat(allKlassen.map(function (k) {
        return h("option", { value: k, text: "Klasse " + k, selected: ST.schulklasse === k ? true : null });
      })));

    var standKlLabel = ST.schulklasse || ("Klasse " + ST.jahrgang);
    var standBtn = h("button", {
      type: "button",
      class: "kfk-stand-btn",
      id: "kfkStandBtn",
      text: "📌 Alles bis zu meinem Folien-Stand in " + standKlLabel,
      onclick: function () {
        var matched = [];
        themen.forEach(function (th) {
          var hits = folienStandForTopic(th, folienStand, ST.schulklasse);
          if (hits.length) matched.push(th.id);
        });
        if (matched.length) {
          ST.selectedTopics = {};
          matched.forEach(function (id) { ST.selectedTopics[id] = true; });
          ST.standMsg = matched.length + " Thema/Themen aus deinem Folien-Stand (" + standKlLabel + ") markiert.";
          rebuildItems();
        } else {
          ST.standMsg = "Noch kein Folien-Lesezeichen für " + standKlLabel + " in diesem Fach gesetzt – wähle Themen unten direkt aus.";
        }
        rerender();
      }
    });

    var topicsGrid = h("div", { class: "kfk-topics" }, themen.map(function (th) {
      var on = !!ST.selectedTopics[th.id];
      var hits = folienStandForTopic(th, folienStand, ST.schulklasse);
      var chip = hits.length ? h("span", {
        class: "kfk-chip-flz",
        text: "📌 Folie " + hits[0].folie_nr + " · " + hits[0].klasse
      }) : null;
      return h("label", { class: "kfk-topic" + (on ? " on" : "") },
        h("input", {
          type: "checkbox",
          checked: on ? true : null,
          onchange: function (e) {
            if (e.target.checked) ST.selectedTopics[th.id] = true;
            else delete ST.selectedTopics[th.id];
            rebuildItems();
            rerender();
          }
        }),
        h("div", { class: "kfk-topic-body" },
          h("span", { class: "kfk-topic-t", text: th.titel }),
          h("span", { class: "kfk-topic-m", text: th.aufgaben.length + " Aufgaben · 3 Niveaus · 5 Varianten" }),
          chip
        )
      );
    }));

    var step1 = h("section", { class: "kfk-card" },
      h("div", { class: "kfk-hd" },
        h("div", {},
          h("h2", {}, h("span", { class: "kfk-step", text: "1" }), "Fach, Klasse & Themen wählen"),
          h("p", { class: "kfk-sub", text: "Vorgeprüfte, deterministische Themen-Pools (0 KI-Wartezeit, 100 % nachgerechnet)." })
        )
      ),
      h("div", { class: "kfk-row" },
        h("div", { class: "kfk-field" }, h("label", { for: "kfkFach", text: "Fach" }), fachSelect),
        h("div", { class: "kfk-field" }, h("label", { for: "kfkJahrgang", text: "Jahrgang" }), jgSelect),
        h("div", { class: "kfk-field" }, h("label", { for: "kfkSchulklasse", text: "Schulklasse (für Folien-Stand & Kopf)" }), klSelect)
      ),
      h("div", { class: "kfk-stand-bar" },
        standBtn,
        ST.standMsg ? h("span", { class: "kfk-stand-msg", id: "kfkStandMsg", text: ST.standMsg }) : null
      ),
      topicsGrid
    );

    // ---------- SCHRITT 2: PARAMETER & FORMAT ----------
    var step2 = h("section", { class: "kfk-card" },
      h("div", { class: "kfk-hd" },
        h("h3", {}, h("span", { class: "kfk-step", text: "2" }), "Format, Dauer & Kopfdaten")
      ),
      h("div", { class: "kfk-row" },
        h("div", { class: "kfk-field" },
          h("label", { text: "Ausgabeformat" }),
          h("div", { class: "kfk-seg" },
            h("button", {
              type: "button",
              "aria-pressed": ST.format === "papier" ? "true" : "false",
              text: "📄 Papier-KA (Satz A & B + EH)",
              onclick: function () { ST.format = "papier"; rerender(); }
            }),
            h("button", {
              type: "button",
              "aria-pressed": ST.format === "online" ? "true" : "false",
              text: "💻 Online-Test (5 Ver. A–E)",
              onclick: function () { ST.format = "online"; rerender(); }
            })
          )
        ),
        h("div", { class: "kfk-field" },
          h("label", { for: "kfkDauer", text: "Ziel-Dauer & Umfang" }),
          h("select", {
            id: "kfkDauer",
            onchange: function (e) { ST.dauer = e.target.value; rebuildItems(); rerender(); }
          }, DURATIONS.map(function (d) {
            return h("option", { value: d.id, text: d.label.replace("Klassenarbeit", "KA") + " (" + d.count + " Aufg.)", selected: ST.dauer === d.id ? true : null });
          }))
        ),
        h("div", { class: "kfk-field" },
          h("label", { for: "kfkMix", text: "Schwierigkeits-Mix" }),
          h("select", {
            id: "kfkMix",
            onchange: function (e) { ST.mix = e.target.value; rebuildItems(); rerender(); }
          }, Object.keys(MIXES).map(function (k) {
            return h("option", { value: k, text: MIXES[k].label, selected: ST.mix === k ? true : null });
          }))
        )
      ),
      h("div", { class: "kfk-row kfk-row-2" },
        h("div", { class: "kfk-field" },
          h("label", { for: "kfkSchule", text: "Schule" }),
          h("input", { id: "kfkSchule", type: "text", value: ST.schule, oninput: function (e) { ST.schule = e.target.value; } })
        ),
        h("div", { class: "kfk-field" },
          h("label", { for: "kfkTitel", text: "Titel der Arbeit" }),
          h("input", { id: "kfkTitel", type: "text", value: ST.titel, oninput: function (e) { ST.titel = e.target.value; } })
        ),
        h("div", { class: "kfk-field" },
          h("label", { for: "kfkDatum", text: "Datum" }),
          h("input", { id: "kfkDatum", type: "text", value: ST.datum, oninput: function (e) { ST.datum = e.target.value; } })
        ),
        h("div", { class: "kfk-field" },
          h("label", { for: "kfkHilf", text: "Erlaubte Hilfsmittel" }),
          h("input", { id: "kfkHilf", type: "text", value: ST.hilfsmittel, oninput: function (e) { ST.hilfsmittel = e.target.value; } })
        )
      )
    );

    // ---------- SCHRITT 3: FEINSCHLIFF & AUSGABE ----------
    var vTabs = ST.format === "online" ? h("div", { class: "kfk-vtabs", role: "tablist" }, VER_LETTERS.map(function (ltr, idx) {
      return h("button", {
        type: "button",
        role: "tab",
        "aria-selected": ST.onlineVer === idx ? "true" : "false",
        text: "Version " + ltr,
        onclick: function () { ST.onlineVer = idx; rerender(); }
      });
    })) : null;

    var itemsList = ST.items.length ? h("div", { class: "kfk-list" }, ST.items.map(function (it, idx) {
      var th = findTopic(it.topicId);
      var t = findTask(it.topicId, it.taskId);
      if (!t) return null;
      var vA = t.varianten[it.vOffset % 5];
      var vB = t.varianten[(it.vOffset + 1) % 5];
      var vOn = t.varianten[(it.vOffset + ST.onlineVer) % 5];

      var previewEl = ST.format === "papier"
        ? h("div", { class: "kfk-ab" },
            h("div", { class: "kfk-ab-box" },
              h("div", { class: "kfk-ab-lbl", text: "Satz A (Var. " + VER_LETTERS[it.vOffset % 5] + ")" }),
              h("div", { text: vA.frage }),
              h("div", { class: "kfk-ab-ans", text: "Lösung: " + vA.antwort })
            ),
            h("div", { class: "kfk-ab-box" },
              h("div", { class: "kfk-ab-lbl", text: "Satz B (Var. " + VER_LETTERS[(it.vOffset + 1) % 5] + ")" }),
              h("div", { text: vB.frage }),
              h("div", { class: "kfk-ab-ans", text: "Lösung: " + vB.antwort })
            )
          )
        : h("div", { class: "kfk-ab-box" },
            h("div", { class: "kfk-ab-lbl", text: "Online-Version " + VER_LETTERS[ST.onlineVer] }),
            h("div", { text: vOn.frage }),
            h("div", { class: "kfk-ab-ans", text: "Lösung: " + vOn.antwort + " · " + vOn.schritte.join(" → ") })
          );

      return h("div", { class: "kfk-item", "data-kfk-idx": String(idx) },
        h("div", { class: "kfk-item-top" },
          h("div", { class: "kfk-item-meta" },
            h("span", { class: "kfk-item-nr", text: "Aufgabe " + (idx + 1) + " · " + t.titel }),
            h("span", { class: "kfk-pill " + t.level, text: LEVEL_LBL[t.level] }),
            h("span", { class: "kfk-pill", style: "background:#f1f5f9;color:#334155", text: t.punkte + " P" }),
            h("span", { class: "kfk-sub", style: "margin:0", text: th ? th.titel : "" })
          ),
          h("div", { class: "kfk-item-acts" },
            h("button", {
              type: "button",
              class: "kfk-sbtn",
              "data-kfk-swap": String(idx),
              text: "🔄 Andere Aufgabe",
              onclick: function () { swapTask(idx); rerender(); }
            }),
            h("button", {
              type: "button",
              class: "kfk-sbtn",
              "data-kfk-rot": String(idx),
              text: "🎲 Neue Zahlen",
              onclick: function () { rotateNumbers(idx); rerender(); }
            }),
            h("button", {
              type: "button",
              class: "kfk-sbtn del",
              title: "Aufgabe entfernen",
              text: "✕",
              onclick: function () { ST.items.splice(idx, 1); rerender(); }
            })
          )
        ),
        previewEl
      );
    })) : h("p", { class: "kfk-sub", text: "Bitte wähle oben mindestens ein Thema aus." });

    var step3 = h("section", { class: "kfk-card" },
      h("div", { class: "kfk-hd" },
        h("h3", {}, h("span", { class: "kfk-step", text: "3" }), "Feinschliff, Vorschau & Export"),
        h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center" },
          h("button", {
            type: "button",
            class: "kfk-btn-ghost",
            text: "🎲 Alle neu würfeln",
            onclick: function () {
              ST.items.forEach(function (it) { it.vOffset = (it.vOffset + 1) % 5; });
              rerender();
            }
          }),
          h("button", {
            type: "button",
            class: "kfk-btn-pri",
            style: "padding:8px 13px;font-size:13px",
            disabled: !ST.items.length ? true : null,
            text: "🖨️ Drucken / PDF",
            onclick: openPrintOverlay
          }),
          h("button", {
            type: "button",
            class: "kfk-btn-sec",
            style: "padding:8px 13px;font-size:13px",
            disabled: !ST.items.length ? true : null,
            text: "⬇️ 5-V JSON",
            onclick: downloadOnlineJson
          })
        )
      ),
      h("div", { class: "kfk-summary" },
        h("span", { text: ST.items.length + " Aufgaben · " + stats.gesamtP + " Punkte" + (stats.formP ? " (inkl. " + stats.formP + " P Form)" : "") }),
        h("span", { class: "kfk-pill basis", text: "Basis: " + stats.byLv.basis }),
        h("span", { class: "kfk-pill standard", text: "Standard: " + stats.byLv.standard }),
        h("span", { class: "kfk-pill profi", text: "Profi: " + stats.byLv.profi }),
        stats.gesamtP > 0 ? h("span", { class: "kfk-sub", style: "margin:0", text: "Notenschlüssel: 1 ab " + fmtP(noten[0].von) + " P · 4 ab " + fmtP(noten[3].von) + " P" }) : null
      ),
      vTabs,
      itemsList,
      h("div", { class: "kfk-actions" },
        h("button", {
          type: "button",
          class: "kfk-btn-pri",
          id: "kfkPrintBtn",
          disabled: !ST.items.length ? true : null,
          text: "🖨️ Drucken / Als PDF speichern (Satz A, B, EH & Notenschlüssel)",
          onclick: openPrintOverlay
        }),
        h("button", {
          type: "button",
          class: "kfk-btn-sec",
          id: "kfkJsonBtn",
          disabled: !ST.items.length ? true : null,
          text: "⬇️ 5-Versionen-Test (JSON)",
          onclick: downloadOnlineJson
        })
      )
    );

    return h("div", { class: "kfk-wrap", id: "kfKaGenerator" }, step1, step2, step3);
  }

  window.KFKAGenerator = {
    view: view,
    buildOnlineTestJson: buildOnlineTestJson,
    calcNotenschluessel: calcNotenschluessel
  };
})();

;
/* === portal.js === */
/* Schüler-Portal – Oberfläche (reines JavaScript, keine Fremdbibliotheken).
   - Anmeldung einmal (Benutzername + Code), Sitzung bleibt auf dem Gerät (localStorage), Abmelden-Knopf.
   - Menü nur mit den Seiten der eigenen Klasse; Klassenpasswörter kommen erst nach dem Login vom Server (als StatiCrypt-Schlüssel)
     und werden in den "Angemeldet bleiben"-Speicher der jeweiligen Seite geschrieben (tfgs_sc_<ordner>) – die Schüler tippen sie nie.
   - Lehrer (Superuser): alle Klassen/Seiten, Freigaben für Tests, Sitzungen widerrufen, Fortschritts-Dashboard (echte Daten, nur Lehrer). */
(function () {
  /* 29.11.2026 (KI-Review „Als App speichern“): in der Android-WebView (KlasseFit-App) ist der Hinweis sinnlos → Klasse für portal.css */
  try { if (/; wv\)/.test(navigator.userAgent || "")) document.documentElement.classList.add("kf-wv"); } catch (e) {}

  "use strict";
  var SITE_ROOT = /\/portal(\/|$)/.test(location.pathname || "") ? "../" : "";
  var PORTAL_BASE = SITE_ROOT ? "" : "portal/";
  var LS = "tfgs_portal_v1", LSC = "tfgs_portal_cache", LSG = "tfgs_portal_gates";
  var API = window.PORTAL_API || "";
  var FACH = { mathe: "Mathe", informatik: "Informatik", klasse: "Klasse", privat: "Sonstiges" };
  var ART = { material: ["Material", "📘"], mission: ["Missionen", "🚀"], selbstlernen: ["Selbstlernen", "🧠"], karten: ["Karteikarten", "🗂️"], tool: ["Werkzeug", "🧮"], folien: ["Folien", "🎞️"], test: ["Test", "📝"], hausaufgabe: ["Hausaufgabe", "📝"] };
  var app = document.getElementById("app");
  var S = { kop: {}, br: null, brErr: "", brLoading: false, deckId: "", deckCtl: null, sess: null, seiten: [], offline: false, tab: "menue", klasse: "", admin: null, dash: null, dashKlasse: "", dashSeite: "", dashSort: "name", dashDetail: "", dashLoading: false, dashErr: "", dashAt: 0, busy: false, schulform: "", thema: "", fach: "", lthema: "", fthema: "", dauerWahl: "", dashTyp: "", dashThema: "", folienStand: {}, folienStandLoading: false, folienStandLoaded: false, ntaMap: {}, ntaLoading: false, ntaLoaded: false, ntaSaving: {}, fristen: [], fristenLoaded: false, fristenLoading: false, fristStatus: {}, fristStatusLoading: false, niveauMap: {}, niveauLoaded: false, niveauLoading: false, radar: null, radarKlasse: null, radarLoading: false };
  /* Lehrkraft: Bereich Gymnasium / Sekundarschule (07.11.2026). Gymnasium = Klassen mit Endung "g" (8g, 9g). Wahl gilt nur in diesem Tab (sessionStorage),
     nach jeder neuen Anmeldung wird neu gefragt. Schüler-Logins sind davon nicht betroffen.
     21.11.2026: Demo-Klasse "play" (Store-Prüfung) zählt nicht für die Bereichszuordnung – sonst erscheinen Gym-Seiten mit „8g, play“ fälschlich unter Sekundarschule. */
  var SF_KEY = "kf_lehrer_schulform";
  function isGymKl(k) { return /^\d+g$/i.test(String(k || "")); }
  function isBereichKl(k) { k = String(k || ""); return !!k && k !== "*" && !/^play$/i.test(k); }
  /* 15.12.2026 (Klassen 5–10 s/g): eine gemeinsame Seite mit Klassenangabe „5s, 5g“ gehört in BEIDE Bereiche (Sek und Gym), eine reine …g-Seite nur zu Gym,
     alles andere (auch ohne Klassen, nur play/*) zu Sek. formsOfPage = alle Bereiche der Seite; formOfPage bleibt der Hauptbereich (wie bisher:
     Gym nur, wenn alle Schulklassen …g sind) für Altaufrufer; inFormOf prüft einen Bereich. Schüler-Menüs sind davon nicht betroffen. */
  function formsOfPage(s) { var kl = (s.klassen || []).filter(isBereichKl), sek = false, gym = false; kl.forEach(function (k) { if (isGymKl(k)) gym = true; else sek = true; }); if (!kl.length) sek = true; return (sek ? ["sek"] : []).concat(gym ? ["gym"] : []); }
  function formOfPage(s) { var kl = (s.klassen || []).filter(isBereichKl); return kl.length && kl.every(isGymKl) ? "gym" : "sek"; }   /* unverändert (Test test-portal-bereich.js liest diese Funktion einzeln) */
  function inFormOf(s, f) { return formsOfPage(s).indexOf(f) >= 0; }
  function sfGet() { try { var v = sessionStorage.getItem(SF_KEY); return v === "gym" || v === "sek" ? v : ""; } catch (e) { return ""; } }
  function sfSet(v) { S.schulform = v; try { if (v) sessionStorage.setItem(SF_KEY, v); else sessionStorage.removeItem(SF_KEY); } catch (e) {} }
  S.schulform = sfGet();
  /* 09.11.2026 (t18u): danach Fachwahl Mathematik / Informatik (+ „Weiteres“ für fachübergreifende Seiten). Nur Tab-Dauer (sessionStorage),
     wird bei Anmelden/Abmelden und beim Bereichswechsel gelöscht. */
  var FW_KEY = "kf_lehrer_fach", FWAHL = { mathe: ["Mathematik", "📐"], informatik: ["Informatik", "💻"], weiteres: ["Weiteres · Klasse & Lernen", "🤝"] };
  function fachWahlOf(s) { var f = fachKey(s.fach); return f === "mathe" || f === "informatik" ? f : "weiteres"; }
  function fwGet() { try { var v = sessionStorage.getItem(FW_KEY); return FWAHL[v] ? v : ""; } catch (e) { return ""; } }
  function fwSet(v) { S.fach = v; S.lthema = ""; try { if (v) sessionStorage.setItem(FW_KEY, v); else sessionStorage.removeItem(FW_KEY); } catch (e) {} }
  S.fach = fwGet();
  /* 10.11.2026 (t34u): /portal/?start=1 (schwebender Start auf Unterseiten) = echte Startseite: gespeicherten Bereich/Fach verwerfen, Parameter entfernen. */
  (function () {
    if (!/[?&]start=1(&|$)/.test(location.search)) return;
    sfSet(""); fwSet("");
    try { var q = location.search.replace(/([?&])start=1(&|$)/, "$1").replace(/[?&]$/, ""); history.replaceState(null, "", location.pathname + q + location.hash); } catch (e) {}
  })();

  /* ---------- Hilfen ---------- */
  function h(tag, attrs) {
    var e = document.createElement(tag), a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k]; if (v == null || v === false) return;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
    });
    (function add(list) { for (var i = 0; i < list.length; i++) { var c = list[i]; if (c == null || c === false) continue;
      if (Array.isArray(c)) add(c); else e.appendChild(c.nodeType ? c : document.createTextNode(String(c))); } })(Array.prototype.slice.call(arguments, 2));
    return e;
  }
  function tipId(id) {
    if (!id) return null;
    if (window.KFTip && KFTip.el) { var n = KFTip.el(id); if (n) return n; }
    var tx = window.KFTip && KFTip.text(id);
    return tx ? h("span", { class: "kf-tid", title: tx, "data-tip": tx, tabindex: "0", text: String(id).replace(/^[a-z]+:/, "") }) : null;
  }
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function okFolder(o) { return /^[a-z0-9][a-z0-9\-]*$/.test(String(o)); }
  function fachKey(f) { f = String(f || "").toLowerCase(); return FACH[f] ? f : "privat"; }
  function api(body) {
    if (!API) return Promise.resolve({ ok: false, error: "Das Portal ist noch nicht eingerichtet." });
    var ctl = window.AbortController ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, 25000);
    return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }).then(function (j) { if (t) clearTimeout(t); return j; })
      .catch(function () { if (t) clearTimeout(t); return { ok: false, network: true, error: "Keine Verbindung. Bitte Internet prüfen." }; });
  }

  /* ---------- Kopplung "Karte nur nach Freischaltung" (z. B. Testberichtigung) ----------
     Seiten, die ihre Freischaltung selbst im Selbstlern-Backend verwalten (testStatus), stehen in config.js unter PORTAL_KOPPLUNG:
     { "<Seiten-Key>": { url: "<Web-App-Adresse>", testId: "<Test-Kennung>" } }. Schüler sehen die Karte erst, wenn die Lehrkraft dort
     „Jetzt freischalten“ geklickt hat (Prüfung beim Öffnen, beim Zurückkehren und alle 30 s); Lehrkräfte sehen sie immer, mit Statusmarke.
     Unbekannter Status (kein Netz/Fehler) = Karte bleibt unsichtbar. Die Seite selbst ist zusätzlich gesperrt, solange nicht freigeschaltet. */
  var KOP = window.PORTAL_KOPPLUNG || {};
  function kopStatus(c) {
    var ctl = window.AbortController ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(c.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "testStatus", testId: c.testId }), redirect: "follow", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }).then(function (j) { if (t) clearTimeout(t); return (j && j.ok) ? (j.open === true) : undefined; })
      .catch(function () { if (t) clearTimeout(t); return undefined; });
  }
  function kopPruefen() {
    if (!S.sess) return;
    var keys = S.seiten.map(function (s) { return s.key; }).filter(function (k) { return KOP[k] && KOP[k].url && KOP[k].testId; });
    if (!keys.length) return;
    Promise.all(keys.map(function (k) { return kopStatus(KOP[k]).then(function (v) { return [k, v]; }); })).then(function (res) {
      var changed = false;
      res.forEach(function (r) { if (r[1] === undefined) return; if (S.kop[r[0]] !== r[1]) { S.kop[r[0]] = r[1]; changed = true; } });
      S.kopDone = true;
      if (changed && S.sess) render();
    });
  }
  function kopSichtbar(s) { return !KOP[s.key] || S.kop[s.key] === true; }
  /* Schüleransicht: zusätzlich zur Server-Filterung nur Seiten der eigenen Klasse (oder "*") – nie Reste eines anderen Kontos. */
  function eigeneKlasse(s) { var k = String((S.sess && S.sess.klasse) || "").toLowerCase(); if (!k) return true; var l = (s.klassen || []).map(function (x) { return String(x).toLowerCase(); }); return l.indexOf(k) >= 0 || l.indexOf("*") >= 0; }
  setInterval(function () { if (!document.hidden && S.sess) kopPruefen(); loadFolienStand(); }, 30000);

  /* ---------- Klassenpasswort-Schlüssel der Seiten (StatiCrypt "Angemeldet bleiben") ---------- */
  function gateKeyName(o) { return "tfgs_sc_" + o; }
  /* Befristete Konten (z. B. Vertretung): Gate nur bis Freigaben-Bis; tfgs_sc_exp_<ordner>.
     Quelle (B3, ab portal-7o): profil.gateBis vom Backend (aus Blatt „Freigaben“, Spalte Bis). GATE_BIS nur noch Fallback für ältere Backends –
     gleicher Wert steht in unterricht-build/template*.html (build.py check_gate_bis bricht ab, wenn die Stellen nicht übereinstimmen). */
  var GATE_BIS = { vertretung: Date.parse("2026-11-24T07:00:00+01:00") };
  function gateBisFor(profil) {
    if (!profil) return 0;
    var g = +profil.gateBis || 0;
    if (g > 0) return g;
    var u = String(profil.benutzer || "").toLowerCase();
    return GATE_BIS[u] || 0;
  }
  /* Spalte "Gate-Key" im Blatt: entweder nur der Schlüssel der eigenen Seite, oder "schluessel;ordner=schluessel;…" (zusätzliche Ordner,
     die von dieser Seite aus verlinkt sind bzw. dasselbe Klassenpasswort haben). Nur 64 Hex-Zeichen und gültige Ordnernamen werden übernommen. */
  function parseGate(own, g) {
    var m = {}; String(g || "").split(";").forEach(function (p, i) {
      p = p.trim(); var e = p.indexOf("="), f = own, k = p;
      if (e > 0) { f = p.slice(0, e); k = p.slice(e + 1); } else if (i > 0) return;
      if (okFolder(f) && /^[0-9a-f]{64}$/.test(k) && !m[f]) m[f] = k;
    });
    return m;
  }
  function gatesOf(seiten) {
    var all = {};
    seiten.forEach(function (s) { if (!s.gate || !okFolder(s.ordner)) return; var m = parseGate(s.ordner, s.gate); Object.keys(m).forEach(function (f) { if (!all[f] || f === s.ordner) all[f] = m[f]; }); });
    return all;
  }
  function applyGates(all, bis) {
    var old = lsGet(LSG) || {}, now = {};
    bis = +bis || 0;
    Object.keys(all).forEach(function (o) {
      try {
        localStorage.setItem(gateKeyName(o), all[o]); now[o] = all[o];
        if (bis) localStorage.setItem("tfgs_sc_exp_" + o, String(bis));
        else localStorage.removeItem("tfgs_sc_exp_" + o);
      } catch (e) {}
    });
    Object.keys(old).forEach(function (o) {   // nicht mehr sichtbare Seiten: nur entfernen, wenn der Schlüssel vom Portal stammt
      if (!now[o] && okFolder(o)) {
        try {
          if (localStorage.getItem(gateKeyName(o)) === old[o]) localStorage.removeItem(gateKeyName(o));
          localStorage.removeItem("tfgs_sc_exp_" + o);
        } catch (e) {}
      }
    });
    lsSet(LSG, now);
  }
  function clearGates() {
    var old = lsGet(LSG) || {};
    Object.keys(old).forEach(function (o) {
      if (!okFolder(o)) return;
      try {
        if (localStorage.getItem(gateKeyName(o)) === old[o]) localStorage.removeItem(gateKeyName(o));
        localStorage.removeItem("tfgs_sc_exp_" + o);
      } catch (e) {}
    });
    lsDel(LSG);
  }

  /* ---------- Sitzung ---------- */
  function takePayload(p) {
    S.sess = { token: (p.token || (S.sess && S.sess.token)), benutzer: p.profil.benutzer, name: p.profil.name, klasse: p.profil.klasse, rolle: p.profil.rolle, wuensche: (p.wuensche && typeof p.wuensche === "object") ? p.wuensche : null, nta: (p.nta && typeof p.nta === "object") ? { aktiv: !!p.nta.aktiv, bei_tests: !!p.nta.bei_tests } : null, gateBis: gateBisFor(p.profil) || undefined };
    S.seiten = p.seiten || []; S.offline = false; S.bestaetigt = true;
    S.gates = gatesOf(S.seiten);
    applyGates(S.gates, gateBisFor(p.profil));
    lsSet(LS, S.sess);
    lsSet(LSC, { benutzer: S.sess.benutzer, seiten: S.seiten.map(function (s) { var c = {}; Object.keys(s).forEach(function (k) { if (k !== "gate") c[k] = s[k]; }); return c; }) });
  }
  /* Identität/Sitzungen räumen – Lernfortschritt (sl10a-*, kg5-*, lk10a-*, Missionen-Antworten o. ä.) bleibt erhalten. */
  function clearIdentity() {
    clearGates(); lsDel(LS); lsDel(LSC); lsDel(LSG);
    ["sl10a_sess", "inf6_missionen_sitzung", "kf_antw_sess", "m9g_sess", "m9g_portal"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (/^tfgs_sc(_exp)?_/.test(k) || /^tfgs_ok_/.test(k)) localStorage.removeItem(k);
      });
    } catch (e) {}
    try { sessionStorage.removeItem("sl10a_fresh"); sessionStorage.removeItem("slx_skip"); } catch (e) {}
  }
  function dropSession(msg) {
    deckStop(); S.br = null;
    clearIdentity(); S.sess = null; if (window.PortalAufgaben) window.PortalAufgaben.reset(); if (window.PortalWuensche) window.PortalWuensche.reset(); if (window.PortalGlocke) window.PortalGlocke.reset(); if (window.PortalAntworten) window.PortalAntworten.reset(); if (window.PortalMeldungen && window.PortalMeldungen.reset) window.PortalMeldungen.reset(); if (window.PortalFragen) window.PortalFragen.reset(); S.seiten = []; S.kop = {}; S.kopDone = false; S.bestaetigt = false; S.admin = null; S.dash = null; S.sv = null; S.svLk = null; S.dashDetail = ""; S.dashKlasse = ""; S.dashSeite = ""; S.tab = "menue"; S.klasse = ""; S.thema = ""; sfSet(""); fwSet(""); S.dashTyp = ""; S.dashThema = ""; S.folienStand = {}; S.folienStandLoading = false; S.folienStandLoaded = false; S.ntaMap = {}; S.ntaLoading = false; S.ntaLoaded = false; S.ntaSaving = {}; S.fristen = []; S.fristenLoaded = false; S.fristenLoading = false; S.fristStatus = {}; S.fristStatusLoading = false; S.niveauMap = {}; S.niveauLoaded = false; S.niveauLoading = false; S.radar = null; S.radarKlasse = null; S.radarLoading = false;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    renderLogin(msg || "");
  }
  function logout() {
    /* SEC-20261121 M4: erst die Sitzung auf dem Server beenden (max. 4 s warten), dann lokal abmelden */
    var tok = S.sess && S.sess.token, fertig = false;
    var weiter = function () { if (fertig) return; fertig = true; dropSession("Du bist abgemeldet."); };
    if (!tok) return weiter();
    setTimeout(weiter, 4000);
    try { Promise.resolve(api({ action: "logout", token: tok })).then(weiter, weiter); } catch (e) { weiter(); }
  }
  /* Rücksprung von einer verschlüsselten Seite: ?weiter=<ordner>/<datei> -> nach der Anmeldung dorthin (Schlüssel liegen dann schon im Speicher). */
  function weiterZiel() {
    var m = /[?&]weiter=([^&#]*)/.exec(location.search); if (!m) return "";
    var w; try { w = decodeURIComponent(m[1]); } catch (e) { return ""; }
    /* Passwort-Fix 17.12.2026: strenge Allowlist – nur relativer Pfad <ordner>/<datei>, kein //, kein http:, kein .. */
    var p = /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/.exec(w);
    return p && w.indexOf("..") < 0 && w.indexOf("//") < 0 ? SITE_ROOT + w : "";
  }
  function gehWeiter() { var z = weiterZiel(); if (z) { try { history.replaceState(null, "", location.pathname); } catch (e) {} location.replace(z + "?kf_retry=1"); return true; } return false; }   /* kf_retry: Schleifenschutz der Zielseite (Passwort-Fix 17.12.2026) */
  /* 09.11.2026: Nichts aus dem Speicher anzeigen, bevor der Server Sitzung + klassengefilterte Liste bestätigt hat (vorher blitzte die
     Liste vom letzten Mal auf – bei geteilten Geräten auch die eines anderen Kontos). Bis dahin nur ein neutraler Ladezustand.
     Der Cache dient nur noch als Offline-Notanzeige und nur für genau dasselbe Konto. */
  function cacheFuer(sess) {
    var c = lsGet(LSC); if (!c || !c.seiten || !sess || !c.benutzer) return null;
    return String(c.benutzer).toLowerCase() === String(sess.benutzer || "").toLowerCase() ? c.seiten : null;
  }
  function renderLaden() {
    app.className = "";
    app.replaceChildren(h("div", { class: "laden", role: "status", "aria-live": "polite" }, h("div", { class: "spin", "aria-hidden": "true" }), h("p", { class: "muted", text: "Deine Seiten werden geladen …" })));
  }
  function boot() {
    var s = lsGet(LS);
    if ((!s || !s.token) && elternSitzung()) { location.replace("/eltern/"); return; }   // 21.11.2026: Eltern-Zugang auf diesem Gerät -> Elternbereich
    if (!s || !s.token) { lsDel(LSC); return renderLogin(""); }
    S.sess = s; S.seiten = []; S.kop = {}; S.bestaetigt = false;
    renderLaden();
    refresh();
  }
  /* 21.11.2026 Elternbereich: Eltern melden sich mit ihrer E-Mail-Adresse an (Schüler-Benutzernamen enthalten nie „@“) und landen unter /eltern/.
     Eigene Sitzung (localStorage kf_eltern_v1), Schüler-Sitzung/-Speicher bleiben unberührt. Nur auf klassefit.de (Backend /api/kf/konto). */
  function elternSitzung() { var e = lsGet("kf_eltern_v1"); return !!(e && e.token); }
  function elternLogin(mail, pw) {
    return fetch("/api/kf/konto", { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "eltern_login", login: mail, passwort: pw, geraet: (navigator.userAgent || "").replace(/\(.*?\)/g, "").slice(0, 50) }) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: "Der Elternbereich ist nur auf klassefit.de erreichbar." }; });
  }
  function refresh() {
    if (!S.sess) return;
    api({ action: "sitzung", token: S.sess.token }).then(function (r) {
      if (r.ok) { takePayload(r); if (gehWeiter()) return; render(); kopPruefen(); loadFolienStand(); loadToolkitMeta(false); }
      else if (r.relogin) dropSession("Bitte melde dich neu an.");
      else {
        if (!S.bestaetigt) { var c = cacheFuer(S.sess); S.seiten = c || []; }
        S.offline = true;
        if (S.bestaetigt || S.seiten.length) render(); else renderLogin(r.error || "Keine Verbindung. Bitte Internet prüfen.");
      }
    });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && S.sess && Date.now() - (S.last || 0) > 300000) { S.last = Date.now(); refresh(); } });
  /* Zurück-Taste / bfcache: ohne gültige Portal-Sitzung im Speicher nicht als alter Nutzer weiterlaufen. */
  window.addEventListener("pageshow", function (ev) {
    var stored = null; try { stored = JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) {}
    if (!stored || !stored.token) { if (S.sess) dropSession(""); return; }
    if (S.sess && stored.benutzer && S.sess.benutzer && stored.benutzer !== S.sess.benutzer) location.reload();
    if (ev.persisted && S.sess && stored.token !== S.sess.token) location.reload();
  });

  /* ---------- Ansichten ---------- */
  function renderLogin(msg) {
    if (window.LehrerToolkit && window.LehrerToolkit.renderVertretungHash(app)) return;
    var user = h("input", { id: "u", type: "text", autocomplete: "username", autocapitalize: "none", autocorrect: "off", spellcheck: "false", required: true });
    var code = h("input", { id: "c", type: "password", autocomplete: "current-password", autocapitalize: "none", autocorrect: "off", spellcheck: "false", required: true });
    var err = h("div", { class: "err", role: "alert", text: msg || "" });
    var btn = h("button", { class: "btn", type: "submit", text: "Anmelden" });
    var form = h("form", { class: "glass login", onsubmit: function (e) {
      e.preventDefault(); if (!user.value.trim() || !code.value.trim()) return;
      if (user.value.indexOf("@") >= 0) { btn.disabled = true; err.textContent = ""; elternLogin(user.value.trim(), code.value).then(function (r) {
          if (r && r.ok && r.token) { lsSet("kf_eltern_v1", { token: r.token, login: r.profil && r.profil.login }); location.replace("/eltern/"); }
          else { btn.disabled = false; err.textContent = (r && r.error) || "Anmeldung fehlgeschlagen."; code.value = ""; code.focus(); } }); return; }
      btn.disabled = true; err.textContent = ""; S.seiten = []; S.kop = {}; S.kopDone = false; S.thema = ""; S.bestaetigt = false; lsDel(LSC);
      api({ action: "login", user: user.value.trim(), code: code.value, geraet: (navigator.userAgent || "").replace(/\(.*?\)/g, "").slice(0, 50) }).then(function (r) {
        if (r.ok) { sfSet(""); fwSet(""); takePayload(r); S.tab = "menue"; if (gehWeiter()) return; render(); kopPruefen(); loadFolienStand(); loadToolkitMeta(false); }
        else { btn.disabled = false; err.textContent = r.error || "Anmeldung fehlgeschlagen."; code.value = ""; code.focus(); }
      });
    } },
      h("div", { class: "logo kf" }, h("img", { src: SITE_ROOT + "fp/brand/klassefit-icon.svg", alt: "", width: "76", height: "76" })), h("h1", { class: "kf-wm" }, h("img", { src: "../fp/brand/klassefit-wordmark.svg", alt: "KlasseFit", width: "220", height: "41" })),
      h("p", { class: "sub muted", text: "Melde dich einmal an. Danach bleibst du auf diesem Gerät angemeldet." }),
      h("label", { class: "field" }, h("span", { text: "Benutzername" }), user),
      h("label", { class: "field" }, h("span", { text: "Code" }), h("span", { class: "pw-wrap" }, code, h("button", { type: "button", class: "pw-eye", "aria-label": "Code anzeigen", "aria-pressed": "false", text: "👁", onclick: function (e) { e.preventDefault(); var zeig = code.type === "password"; code.type = zeig ? "text" : "password"; this.setAttribute("aria-pressed", zeig ? "true" : "false"); this.setAttribute("aria-label", zeig ? "Code verbergen" : "Code anzeigen"); code.focus(); } }))),
      btn, err,
      h("p", { class: "note", text: "Benutzername und Code stehen auf deinem Zettel von Herrn Kurlavičius. Auf fremden Geräten bitte danach abmelden." }),
      h("p", { class: "note eltern-link" }, h("a", { href: "/eltern/", text: "Für Eltern: Elternbereich ›" })));
    app.replaceChildren(form);
    /* 29.11.2026 (KI-Review 01): am Handy kein Autofokus – sonst springt sofort die Tastatur auf */
    var grob = false; try { grob = window.matchMedia && matchMedia("(pointer:coarse)").matches; } catch (e) {}
    if (!grob) user.focus();
  }

  function istLehrkraft() { return !!(S.sess && (S.sess.rolle === "lehrer" || S.sess.rolle === "superuser")); }   // 07.12.2026: Superuser sieht dieselben Lehrkraft-Werkzeuge (Beamer-Ansicht)
  var LEHRER_WERKZEUG = { "informatik6-stationen": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "informatik6-programmier-werkstatt": [["📽️ Beamer-Ansicht", "beamer.html"]],
    "informatik6-medien-detektive": [["📽️ Beamer-Ansicht", "beamer.html"]],
    "informatik6-ki-labor": [["📽️ Beamer-Ansicht", "beamer.html"]],
    "informatik7-programmieren": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "informatik7-stationen": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "informatik8-programmieren-missionen": [["📽️ Beamer-Ansicht (8a)", "beamer.html?klasse=8a"], ["📽️ Beamer-Ansicht (8b)", "beamer.html?klasse=8b"]],
    "informatik8-netz-missionen": [["📽️ Beamer-Ansicht (8a)", "beamer.html?klasse=8a"], ["📽️ Beamer-Ansicht (8b)", "beamer.html?klasse=8b"]],
    "informatik8-tabelle-missionen": [["📽️ Beamer-Ansicht (8a)", "beamer.html?klasse=8a"], ["📽️ Beamer-Ansicht (8b)", "beamer.html?klasse=8b"]],
    "mathe7-weihnachtsspiel": [["📽️ Beamer-Ansicht", "beamer.html"], ["👀 Vorschau (Schüleransicht)", "?vorschau"], ["🎮 Demo (erfundene Daten)", "beamer.html?demo"]],   /* 16.12.2026: Weihnachtsspiel 7a (Grinch + Tannenbaum) */
    "mathe8-weihnachtsspiel": [["📽️ Beamer-Ansicht", "beamer.html"], ["👀 Vorschau (Schüleransicht)", "?vorschau"], ["🎮 Demo (erfundene Daten)", "beamer.html?demo"]],   /* 16.12.2026: Weihnachtsspiel 8b (Grinch + Tannenbaum + Escape) */
    "informatik6-weihnachtsspiel": [["📽️ Beamer 6a", "beamer.html?klasse=6a"], ["📽️ Beamer 6b", "beamer.html?klasse=6b"], ["👀 Vorschau (Schüleransicht)", "?vorschau"], ["🎮 Demo (erfundene Daten)", "beamer.html?demo"]],   /* 17.12.2026: Weihnachtsspiel Informatik 6a/6b (je Klasse eigener Spielstand) */
    "mathe10-weihnachtsspiel": [["📽️ Beamer-Ansicht", "beamer.html"], ["👀 Vorschau (Schüleransicht)", "?vorschau"], ["🎮 Demo (erfundene Daten)", "beamer.html?demo"]],   /* 16.12.2026: Weihnachts-Showdown 10a (allgemeines Teamspiel, 18.12.) */
    "informatik8-programmieren": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 10.12.2026: gleiche Programmier-Stationen für die 8. Klasse (8a) */
    "mathe10-ka1-vorbereitung-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10-ka1-verbesserung-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 11.12.2026: KA1 verbessern 10a (individuelle Themen, Foto-Pflicht) */
    "mathe10-vorpruefung-probe-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 17.12.2026: Probe-KA Vorprüfung 10a */
    "mathe8-kreise-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe9s-potenzen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 14.12.2026: Mathe 9 Sekundarschule (allgemein, Klasse 9s) */
    "mathe9s-gleichungssysteme-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe9s-wachstum-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe9s-koerper-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe9s-daten-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe8s-formeln-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 14.12.2026: Mathe 8 Sekundarschule (Klassen 8s, play; Formeln auch 8b) */
    "mathe8s-funktionen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 14.12.2026: Mathe 8 Sekundarschule (Klasse 8b) */
    "mathe8s-koerper-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe8s-zufall-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10g-erwartungswert-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* P9 Gym 10 */
    "mathe10g-zufallsgroessen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* P9 Gym 10 */
    "mathe10g-skalarprodukt-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* P9 Gym 10 */
    "mathe10g-vektoren-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* P9 Gym 10 */
    "mathe10g-exponential-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* P9 Gym 10 */
    "mathe10g-funktionen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* P9 Gym 10 */
    "mathe6-vierecke-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe6-konstruktion-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe6-dreiecke-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe6-winkel-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe6-mittelwert-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe6-dreisatz-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe6-rechnen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe6-brueche-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe5-daten-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil B (P2, 15.12.2026) */
    "mathe5-gleichungen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil B (P2, 15.12.2026) */
    "mathe5-flaechen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil B (P2, 15.12.2026) */
    "mathe5-geometrie-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil B (P2, 15.12.2026) */
    "mathe5-groessen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil A (P1, 15.12.2026) */
    "mathe5-teilbarkeit-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil A (P1, 15.12.2026) */
    "mathe5-rechnen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil A (P1, 15.12.2026) */
    "mathe5-zahlen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 5 Teil A (P1, 15.12.2026) */
    "mathe7-terme-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe7-daten-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* KlasseFit 5–10 */
    "mathe7-zinsen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* Mathe 7 Prozent/Zinsen (P1*, 15.12.2026) */
    "mathe7-prozent-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
"mathe7-selbstarbeit": [["📽️ Beamer-Ansicht", "beamer.html"]],   /* Mathe 7a Fit für die KA: Beamer-Ansicht nachgerüstet */   /* Mathe 7 Prozent/Zinsen (P1*, 15.12.2026) */
    "mathe8s-geraden-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 8b-Vorlauf 16.12.2026 */
    "mathe8s-graphen-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 8b-Vorlauf 16.12.2026 */
    "mathe8s-pythagoras-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe8b-probe-ka": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   // 03.12.2026: Mathe-Selbstarbeit mit Beamer-Ansicht (Muster: KF_BEAMER); weitere Seiten = eine Zeile hier + "beamer": true in js/selb-cfg.js
    "mathe10-sinusfunktion-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],   /* 14.12.2026: Klasse 10 Rest – Beamer-Ansicht nachgerüstet */
    "mathe10-quadratik-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10-koerper-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10-pythagoras-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10-ssk-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10-teil1-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10-trigonometrie-selbst": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]],
    "mathe10-aehnlichkeit-abschluss": [["📽️ Beamer-Ansicht", "beamer.html"], ["📋 Lehrkraft-Übersicht", "lehrer.html"]] };   // 03.12.2026: Mathe-Selbstarbeit mit Beamer-Ansicht (Muster: KF_BEAMER); weitere Seiten = eine Zeile hier + "beamer": true in js/selb-cfg.js
  var VORSCHAU_ART = { selbstlernen: 1, mission: 1, karten: 1, test: 1, hausaufgabe: 1 };   // Seiten mit Schüler-Anmeldung/Abgabe: Lehrkraft öffnet sie als Vorschau (?vorschau, nichts wird gespeichert/gesendet)
  /* KM-150: Lehrer-only Doppeljahrgang-Trennung Informatik (strikt NUR für Lehrkräfte/Superuser, niemals für Schüler oder Schülersicht) */
  function istLehrkraftOhneSv() { return istLehrkraft() && !S.sv; }
  /* KM-153 (23.12.2026): Lehrer-Toolkit Meta-Loader (Fristen, Differenzierung/Niveau, Stolperstein-Radar).
     Rein 1-shot Leseaktionen (RO_AKTIONEN, kein Polling); Schreibaktionen strikt nur fuer Lehrkraft/Superuser. */
  function loadToolkitMeta(force) {
    if (!S.sess || !S.sess.token) return;
    if (!S.fristenLoading && (!S.fristenLoaded || force)) {
      S.fristenLoading = true;
      api({ action: "frist_get", token: S.sess.token }).then(function (r) {
        S.fristenLoading = false;
        if (r && r.ok) { S.fristen = r.fristen || []; S.fristenLoaded = true; render(); }
      }).catch(function () { S.fristenLoading = false; });
    }
    if (!S.niveauLoading && (!S.niveauLoaded || force)) {
      S.niveauLoading = true;
      api({ action: "niveau_get", token: S.sess.token }).then(function (r) {
        S.niveauLoading = false;
        if (r && r.ok) {
          S.niveauMap = (r.map && typeof r.map === "object") ? r.map : {};
          S.niveauLoaded = true;
          if (window.LehrerToolkit) window.LehrerToolkit.syncNiveauStorage(S.niveauMap, S.sess && S.sess.klasse);
          render();
        }
      }).catch(function () { S.niveauLoading = false; });
    }
  }
  function loadFristStatus(force) {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token || S.fristStatusLoading) return;
    S.fristStatusLoading = true;
    api({ action: "frist_status", token: S.sess.token, klasse: S.klasse || "" }).then(function (r) {
      S.fristStatusLoading = false;
      if (r && r.ok) { S.fristStatus = r.status || {}; if (S.tab === "fristen") render(); }
    }).catch(function () { S.fristStatusLoading = false; });
  }
  function loadRadar(force) {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token || S.radarLoading) return;
    var kl = S.dashKlasse || "";
    if (!force && S.radar && S.radarKlasse === kl) return;
    S.radarLoading = true;
    api({ action: "stolperstein_get", token: S.sess.token, klasse: kl }).then(function (r) {
      S.radarLoading = false;
      if (r && r.ok) { S.radar = r; S.radarKlasse = kl; if (S.tab === "dash") render(); }
    }).catch(function () { S.radarLoading = false; });
  }
  function saveFrist(kl, sid, bis, notiz) {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token) return Promise.resolve(false);
    return api({ action: "frist_set", token: S.sess.token, klasse: kl, seite_id: sid, bis: bis, notiz: notiz || "" }).then(function (r) {
      if (r && r.ok) {
        if (window.LehrerToolkit) window.LehrerToolkit.toast("Frist gespeichert");
        loadToolkitMeta(true); loadFristStatus(true);
        return true;
      }
      if (window.LehrerToolkit) window.LehrerToolkit.toast((r && r.error) || "Speichern fehlgeschlagen");
      return false;
    });
  }
  function delFrist(kl, sid) {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token) return Promise.resolve(false);
    return api({ action: "frist_del", token: S.sess.token, klasse: kl, seite_id: sid }).then(function (r) {
      if (r && r.ok) {
        if (window.LehrerToolkit) window.LehrerToolkit.toast("Frist entfernt");
        loadToolkitMeta(true); loadFristStatus(true);
        return true;
      }
      return false;
    });
  }
  function setNiveau(kl, sid, stufe) {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token) return Promise.resolve(false);
    return api({ action: "niveau_set", token: S.sess.token, klasse: kl, seite_id: sid, stufe: stufe }).then(function (r) {
      if (r && r.ok) {
        var key = String(kl).toLowerCase() + "|" + String(sid).toLowerCase();
        if (stufe === "standard") delete S.niveauMap[key]; else S.niveauMap[key] = stufe;
        if (window.LehrerToolkit) {
          window.LehrerToolkit.syncNiveauStorage(S.niveauMap, S.sess && S.sess.klasse);
          window.LehrerToolkit.toast("Niveau auf " + (stufe === "basis" ? "Basis" : stufe === "profi" ? "Profi" : "Standard") + " gesetzt");
        }
        render();
        return true;
      }
      if (window.LehrerToolkit) window.LehrerToolkit.toast((r && r.error) || "Niveau konnte nicht gespeichert werden");
      return false;
    });
  }
  function tkCtx(klasseOverride) {
    return {
      klasse: klasseOverride != null ? klasseOverride : (S.tab === "dash" ? S.dashKlasse : S.klasse),
      klassen: klassenNamen(),
      siteRoot: SITE_ROOT,
      seiten: function () { return S.seiten.filter(kopSichtbar); },
      fristen: function () { return S.fristen; },
      fristStatus: function () { return S.fristStatus; },
      fristStatusLoading: function () { return S.fristStatusLoading; },
      niveauMap: function () { return S.niveauMap; },
      radar: function () { return S.radar; },
      radarLoading: function () { return S.radarLoading; },
      folienStand: function () { return S.folienStand; },
      loadFristen: function (f) { loadToolkitMeta(!!f); loadFristStatus(!!f); },
      loadRadar: loadRadar,
      saveFrist: saveFrist,
      delFrist: delFrist,
      setNiveau: setNiveau,
      render: render
    };
  }
  /* KM-155 (23.12.2026): Serverseitige Folien-Lesezeichen pro Klasse (strikt nur Lehrkraft/Superuser, nie Schueler/S.sv; kein Polling) */
  function loadFolienStand() {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token || S.folienStandLoading) return;
    S.folienStandLoading = true;
    api({ action: "folien_stand_get", token: S.sess.token }).then(function (r) {
      S.folienStandLoading = false;
      if (!r || !r.ok || !Array.isArray(r.staende)) return;
      var m = {};
      r.staende.forEach(function (st) {
        if (!st || !st.seite_id || !st.klasse) return;
        var sid = String(st.seite_id).toLowerCase();
        (m[sid] = m[sid] || []).push(st);
      });
      S.folienStand = m;
      S.folienStandLoaded = true;
      if (istLehrkraftOhneSv() && (S.tab === "menue" || S.tab === "ka")) render();
    });
  }
  function setGateFor(s) {
    if (!s || !(S.gates && S.gates[s.ordner])) return;
    try {
      localStorage.setItem(gateKeyName(s.ordner), S.gates[s.ordner]);
      var bis = (S.sess && S.sess.gateBis) || 0;
      if (bis) localStorage.setItem("tfgs_sc_exp_" + s.ordner, String(bis));
      else localStorage.removeItem("tfgs_sc_exp_" + s.ordner);
    } catch (e) {}
  }
  function folienChipsEl(seitenListe) {
    if (!istLehrkraftOhneSv() || !S.folienStand) return null;
    var items = [];
    (seitenListe || []).forEach(function (s) {
      if (!s || !okFolder(s.ordner)) return;
      var sid = String(s.ordner || "").toLowerCase();
      var list = S.folienStand[sid] || S.folienStand[String(s.key || "").toLowerCase()] || [];
      list.forEach(function (st) {
        if (S.klasse && String(st.klasse).toLowerCase() !== String(S.klasse).toLowerCase()) return;
        items.push({ s: s, st: st });
      });
    });
    if (!items.length) return null;
    items.sort(function (a, b) { return klSort(a.st.klasse, b.st.klasse); });
    return h("div", { class: "flz-chips" }, items.map(function (it) {
      var st = it.st, s = it.s;
      var url = SITE_ROOT + s.ordner + "/?klasse=" + encodeURIComponent(st.klasse) + "&folie=" + st.folie_nr + "#" + st.folie_nr;
      var tip = st.klasse + ": Weiter ab Folie " + st.folie_nr + (st.folie_gesamt ? (" / " + st.folie_gesamt) : "") + (st.notiz ? (" — " + st.notiz) : "");
      var goChip = function (e) { e.preventDefault(); e.stopPropagation(); setGateFor(s); location.href = url; };
      return h("span", {
        class: "flz-chip",
        role: "link",
        tabindex: "0",
        title: tip,
        "data-flz-klasse": st.klasse,
        "data-flz-seite": s.ordner,
        "data-flz-folie": String(st.folie_nr),
        onclick: goChip,
        onkeydown: function (e) { if (e.key === "Enter" || e.key === " ") goChip(e); }
      },
        h("span", { class: "flz-main", text: "📌 " + st.klasse + ": Weiter ab Folie " + st.folie_nr }),
        st.notiz ? h("span", { class: "flz-note", text: st.notiz }) : null
      );
    }));
  }
  function infEmpf(s) {
    if (!s || fachWahlOf(s) !== "informatik") return null;
    var k = String(s.key || s.ordner || "").toLowerCase();
    if (/^informatik67-/.test(k)) return { grp: "67", badges: [{ cls: "jg-6", text: "Empfohlen: Kl. 6" }, { cls: "jg-7", text: "Empfohlen: Kl. 7" }] };
    if (/^informatik6-/.test(k)) return { grp: "6", badges: [{ cls: "jg-6", text: "Empfohlen: Kl. 6" }] };
    if (/^informatik7-/.test(k)) return { grp: "7", badges: [{ cls: "jg-7", text: "Empfohlen: Kl. 7" }] };
    if (/^informatik8-/.test(k)) return { grp: "8", badges: [{ cls: "jg-8", text: "Empfohlen: Kl. 8" }] };
    if (/^informatik5-/.test(k)) return { grp: "5", badges: [{ cls: "jg-5", text: "Empfohlen: Kl. 5" }] };
    return { grp: "x", badges: [] };
  }
  var INF_GRP_META = {
    "6":  { ord: 1, titel: "Jahrgang 6", badge: "Empfohlen: Kl. 6", cls: "jg-6" },
    "67": { ord: 2, titel: "Doppeljahrgang 6/7 (gemeinsam)", badge: "Empfohlen: Kl. 6 & Kl. 7", cls: "jg-67" },
    "7":  { ord: 3, titel: "Jahrgang 7", badge: "Empfohlen: Kl. 7", cls: "jg-7" },
    "8":  { ord: 4, titel: "Jahrgang 8", badge: "Empfohlen: Kl. 8", cls: "jg-8" },
    "5":  { ord: 5, titel: "Jahrgang 5", badge: "Empfohlen: Kl. 5", cls: "jg-5" },
    "x":  { ord: 6, titel: "Weitere Informatik-Seiten", badge: "", cls: "jg-x" }
  };
  function infBadgesEl(s) {
    if (!istLehrkraftOhneSv()) return [];
    var e = infEmpf(s);
    return e && e.badges.length ? e.badges.map(function (b) { return h("span", { class: "tag jg-empf " + b.cls, text: b.text }); }) : [];
  }
  function card(s) {
    var f = fachKey(s.fach), isTest = s.art === "test", a = ART[s.art] || ART.material;
    var vor = !!(istLehrkraft() && VORSCHAU_ART[s.art] && okFolder(s.ordner));
    if (S.sv) return deco(svCard(s, vor), s);
    var setGate = function () {
      if (!(S.gates && S.gates[s.ordner])) return;
      try {
        localStorage.setItem(gateKeyName(s.ordner), S.gates[s.ordner]);
        var bis = (S.sess && S.sess.gateBis) || 0;
        if (bis) localStorage.setItem("tfgs_sc_exp_" + s.ordner, String(bis));
        else localStorage.removeItem("tfgs_sc_exp_" + s.ordner);
      } catch (e) {}
    };
    var isLk = istLehrkraftOhneSv();
    var cardKl = isLk ? S.klasse : (S.sess && S.sess.klasse) || "";
    var frBadge = window.LehrerToolkit ? window.LehrerToolkit.fristBadgeEl(h, s.ordner, cardKl, S.fristen) : null;
    var nvBadge = window.LehrerToolkit ? window.LehrerToolkit.niveauBadgeEl(h, cardKl, s.ordner, S.niveauMap) : null;
    var werkzeugeRaw = (isLk && LEHRER_WERKZEUG[s.key] && okFolder(s.ordner)) ? LEHRER_WERKZEUG[s.key] : [];
    var tags = h("div", { class: "tags" },
      h("span", { class: "tag" + (isTest ? " test" : ""), text: a[0] }),
      s.unsichtbarFuerSchueler && isLk && h("span", { class: "tag test", text: "(unsichtbar für Schüler)" }),
      isDuplikatVersteckt(s) && isLk && h("span", { class: "tag test", text: dupText(s) }),
      vor && h("span", { class: "tag", text: "👁 Vorschau" }),
      !!(isLk && KOP[s.key]) && h("span", { class: "tag" + (S.kop[s.key] === true ? "" : " test"), text: S.kop[s.key] === true ? "🔓 freigeschaltet" : (S.kop[s.key] === false ? "🔒 gesperrt" : "Status …") }),
      frBadge, nvBadge, infBadgesEl(s));
    var link = h("a", { class: "card glass", href: okFolder(s.ordner) ? SITE_ROOT + s.ordner + "/" + (vor ? "?vorschau" : "") : "#",
      onclick: setGate },
      h("div", { class: "ico " + (isTest ? "test" : f), text: a[1], "aria-hidden": "true" }),
      h("div", {}, h("div", { class: "t", text: s.titel }), s.untertitel && h("div", { class: "s", text: isLk ? s.untertitel : String(s.untertitel).replace(/\s*\(Prototyp\)/i, "") }), tags, folienChipsEl([s])),
      h("div", { class: "chev", text: "›", "aria-hidden": "true" }));
    var decorated = deco(link, s);
    if (isLk && okFolder(s.ordner) && window.LehrerToolkit) {
      var actEl = window.LehrerToolkit.cardActionsEl(h, s, { isTeacher: true, klasse: S.klasse, vor: vor, werkzeuge: werkzeugeRaw, setGate: setGate, siteRoot: SITE_ROOT, ctx: tkCtx(S.klasse) });
      if (actEl) return h("div", { class: "kft-card-wrap" }, decorated, actEl);
    }
    return decorated;
  }
  function groups(list) {
    var by = {}, order = [];
    list.forEach(function (s) { var f = fachKey(s.fach); if (!by[f]) { by[f] = []; order.push(f); } by[f].push(s); });
    var box = h("div", {});
    var tests = list.filter(function (s) { return s.art === "test"; });
    order.forEach(function (f) {
      var items = by[f].filter(function (s) { return s.art !== "test"; }); if (!items.length) return;
      box.appendChild(h("h2", { text: FACH[f] })); box.appendChild(h("div", { class: "list" }, items.map(card)));
    });
    if (tests.length) { box.appendChild(h("h2", { text: "Tests – vom Lehrer freigegeben" })); box.appendChild(h("div", { class: "list" }, tests.map(card))); }
    if (!list.length) box.appendChild(h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Für dich sind gerade keine Seiten freigeschaltet." })));
    return box;
  }
  /* ---------- Schüler-Menü nach Themen (07.11.2026) ----------
     Oben: „Meine Lücken“ und „Prüfungsfit“ – nur wenn die Klasse eine passende Seite hat (seit 09.11.2026 sonst ganz unsichtbar).
     Darunter Themen-Kacheln je Fach; ein Thema öffnet alle passenden Seiten gebündelt (Theorie/Folien → Üben/Selbstarbeit → Weiteres).
     Sichtbarkeit kommt unverändert vom Server (Blatt „Seiten“: Klasse, Aktiv, Standard sichtbar, Freigaben) – hier wird nur gruppiert.
     Zuordnung über Titel/Untertitel (keine Ordnernamen im öffentlichen Code); unbekannte Seiten: „Folien X“/„Selbstarbeit X“ → Thema „X“. */
  var HAUPT = [
    { id: "luecken", re: /meine\s+l(ü|ue)cken/i, titel: "Meine Lücken", sub: "Deine wichtigsten Themen – gezielt üben", ico: "🎯" },
    { id: "pruefungsfit", re: /pr(ü|ue)fungsfit/i, titel: "Prüfungsfit", sub: "Training für die Prüfung", ico: "🏁" }];
  var THEMEN = [
    ["weihnachtsspiel", "Weihnachtsspiel", "🎄", /^🎄\s*weihnachtsspiel/i],   // 15.12.2026 (KM-119): eigenes Thema – sonst landet die Seite wegen „Rationale Zahlen“/„Gleichungen“ im Untertitel versteckt in einem Untermenü
    ["aehnlichkeit", "Ähnlichkeit", "📐", /ähnlichkeit/i],
    ["pythagoras", "Satz des Pythagoras", "📏", /pythagoras/i],
    /* 29.11.2026: eine Kachel „Trigonometrie“ – Teil 1, Teil 2, Sinussatz/Kosinussatz, Sinusfunktion als Untermenü (kein zweites „Trigonometrie“ im Hauptmenü). */
    ["trigonometrie", "Trigonometrie", "🔺", /trigonometrie|sinussatz|kosinussatz|fl(ä|ae)chensatz|sinusfunktion|\bsinus\b|\bkosinus\b|\btangens\b/i],
    ["koerper", "Körper", "📦", /k(ö|oe)rper|volumen und oberfl(ä|ae)che/i],
    ["teil1", "Prüfung Teil 1: ohne Taschenrechner", "✏️", /pr(ü|ue)fung\s*teil\s*1|rechnen ohne hilfsmittel|ohne taschenrechner|pflichtteil\s*1/i],
    ["pruefungswissen", "Prüfungswissen", "🗂️", /merkkarten|realschulabschluss|diagnosetest/i],
    ["terme", "Terme & binomische Formeln", "🧩", /terme|binomisch|ausmultiplizieren\s+und\s+ausklammern/i],
    ["quadratisch", "Quadratische Funktionen", "📈", /quadratisch/i],
    ["gleichungen", "Gleichungen lösen", "⚖️", /gleichungen/i],
    ["rationale", "Rationale Zahlen", "➗", /rationale\s+zahlen|multiplizieren\s+und\s+dividieren/i],
    ["kommutativ", "Kommutativgesetz", "🔁", /kommutativ/i],
    ["daten", "Bits, Bytes & Sicherheit", "💾", /bits,?\s+bytes/i],          // Informatik 6/7 (10.11.2026) – vor „ordner“, weil dort /missionen/ greift
    ["binaer", "Binärcode, Pixel & Speicher", "🔢", /bin(ä|ae)rcode/i],      // Informatik 8 (10.11.2026)
    ["studium", "Studium", "🎓", /studium\s*:\s*modellierung/i],             // persönliche Studien-Folien, nur Lehrkraft (10.11.2026)
    ["programmieren", "Programmieren & Spiele", "🤖", /programmieren|robo-spiele|blockcode|agenten-stationen.*programmieren/i],
    ["praesentation", "Präsentation", "🎤", /pr(ä|ae)sentieren|pr(ä|ae)sentation/i],
    ["netzwerke", "Netzwerke & Medienethik", "🌐", /netzwerk|medienethik|sicher\s*&\s*schlau|medien-detektive/i],
    ["ki", "Künstliche Intelligenz", "🧠", /k(ü|ue)nstliche\s+intelligenz|ki-labor|medien\s*&\s*ki/i],
    ["tabellen", "Tabellen & Bilder", "📊", /tabellen\s*&\s*bilder|daten\s*&\s*bild|daten-labor/i],
    ["ordner", "Ordner und Dateien", "🗂️", /ordner\s+und\s+dateien|missionen/i],
    ["medien", "Informationen und Medien", "📰", /informationen\s+und\s+medien/i],
    ["klasse", "Klasse & Lernen", "🤝", /klassenregeln|warum\s+lernen|\bki\b/i],
    ["werkzeuge", "Werkzeuge", "🧮", /taschenrechner-anleitung/i]];
  var ROLLE = { material: [0, "Theorie & Folien"], folien: [0, "Theorie & Folien"], selbstlernen: [1, "Üben & Selbstarbeit"], mission: [1, "Üben & Selbstarbeit"], karten: [1, "Üben & Selbstarbeit"], hausaufgabe: [1, "Üben & Selbstarbeit"], tool: [2, "Weiteres"] };
  function hauptOf(s) { var t = s.titel || ""; for (var i = 0; i < HAUPT.length; i++) if (HAUPT[i].re.test(t)) return HAUPT[i].id; return ""; }
  function themaOf(s) {
    var txt = (s.titel || "") + " · " + (s.untertitel || "");
    for (var i = 0; i < THEMEN.length; i++) if (THEMEN[i][3].test(s.titel || "")) return THEMEN[i];
    for (var j = 0; j < THEMEN.length; j++) if (THEMEN[j][3].test(txt)) return THEMEN[j];
    var base = String(s.titel || "Weitere Seiten").replace(/^(folien|selbstarbeit|selbstlernen|wiederholung|übungen|uebungen)\s+/i, "").replace(/\s*\(.*?\)\s*$/, "").trim() || "Weitere Seiten";
    return ["t-" + base.toLowerCase().replace(/[^a-z0-9äöüß]+/g, "-"), base, "📘", null];
  }
  function themenListe(list) {   // [{id,titel,ico,fach,sort,seiten:[]}] in Sortierreihenfolge
    var by = {}, out = [];
    list.forEach(function (s) { var t = themaOf(s), f = fachKey(s.fach), k = f + "|" + t[0];
      if (!by[k]) { by[k] = { id: k, titel: t[1], ico: t[2], fach: f, sort: 1e9, seiten: [] }; out.push(by[k]); }
      by[k].seiten.push(s); by[k].sort = Math.min(by[k].sort, +s.sort || 0); });
    out.forEach(function (t) { t.seiten.sort(function (a, b) { return (rk(a) - rk(b)) || ((+a.sort || 0) - (+b.sort || 0)); }); });
    var spaet = function (t) { return /\|werkzeuge$/.test(t.id) ? 1 : 0; };   // Werkzeuge (Taschenrechner) ans Ende
    out.sort(function (a, b) { return (spaet(a) - spaet(b)) || (a.sort - b.sort); });
    return out;
  }
  /* 09.11.2026 (t18u): Karten nur, wenn die Klasse wirklich eine passende Seite hat – sonst ganz weg (nicht ausgegraut). */
  function hauptKarten(all, ohnePruefungsfit) {
    var cards = HAUPT.map(function (m) {
      if (ohnePruefungsfit && m.id === "pruefungsfit") return null;
      var s = all.filter(function (x) { return hauptOf(x) === m.id && x.art !== "test"; })[0];
      if (s) { var c = card(s); c.classList.add("hauptcard"); c.setAttribute("data-haupt", m.id); var ic = c.querySelector(".ico"); if (ic) { ic.textContent = m.ico; ic.className = "ico haupt-" + m.id; } return c; }
      return null;
    }).filter(Boolean);
    return cards.length ? h("div", { class: "list haupt" }, cards) : null;
  }
  function immerDabei(all) {
    var k = hauptKarten(all, hatTeil1(all));
    var out = k ? [h("h2", { text: "Immer dabei" }), k] : [];
    pruefVorbBlock(all, false).forEach(function (x) { out.push(x); });
    return out;
  }
  /* Werkzeuge (Merkkarten, Taschenrechner-Anleitung, art=tool) gehören nicht ins Themen-Menü – eigener Block nahe Schnellzugriff. */
  function isWerkzeug(s) {
    if (!s || s.art === "test" || hauptOf(s) || isHA(s)) return false;
    if (String(s.art || "").toLowerCase() === "tool") return true;
    return /merkkarten|karteikarten/i.test(s.titel || "") || /taschenrechner-anleitung/i.test(s.titel || "");
  }
  function werkzeugKarten(list) {
    var items = (list || []).filter(isWerkzeug).sort(function (a, b) { return (+a.sort || 0) - (+b.sort || 0); });
    if (!items.length) return null;
    return h("div", { class: "list haupt" }, items.map(function (s) { var c = card(s); c.classList.add("hauptcard"); return c; }));
  }
  function werkzeugBlock(list) {
    var k = werkzeugKarten(list);
    return k ? [h("h2", { text: "Werkzeuge" }), k] : [];
  }
  /* Teil 1 ist Prüfungsvorbereitung, kein Thema. Liegt neben Prüfungsfit; Titel „Prüfung Teil 1: ohne Taschenrechner“. */
  function isTeil1(s) {
    if (!s || s.art === "test" || hauptOf(s) || isHA(s) || isWerkzeug(s)) return false;
    var txt = (s.titel || "") + " " + (s.untertitel || "");
    return /pr(ü|ue)fung\s*teil\s*1|rechnen ohne hilfsmittel|ohne taschenrechner|pflichtteil\s*1/i.test(txt);
  }
  function hatTeil1(list) { return (list || []).some(isTeil1); }
  function teil1Thema(list, lehrer) {
    var seiten = (list || []).filter(isTeil1);
    if (!seiten.length) return null;
    var t = themaOf(seiten[0]), fach = fachKey(seiten[0].fach);
    var thema = { id: lehrer ? t[0] : fach + "|" + t[0], titel: "Prüfung Teil 1: ohne Taschenrechner", ico: t[2] || "✏️", fach: fach, seiten: seiten };
    thema.seiten.sort(function (a, b) { return (rk(a) - rk(b)) || ((+a.sort || 0) - (+b.sort || 0)); });
    return thema;
  }
  /* KM-67b: Probeprüfung gehört unter Prüfungsvorbereitung, nicht als Kachel „Prüfungswissen“
     (ihr Untertitel enthält „Realschulabschluss“, was sonst themaOf trifft). */
  function isProbepruefung(s) {
    if (!s || s.art === "test" || hauptOf(s) || isHA(s) || isWerkzeug(s) || isTeil1(s)) return false;
    return /probepr(ü|ue)fung/i.test(s.titel || "");
  }
  function pruefVorbKarten(list, lehrer) {
    var cards = [];
    var pf = (list || []).filter(function (x) { return hauptOf(x) === "pruefungsfit" && x.art !== "test"; })[0];
    var t1 = teil1Thema(list, lehrer);
    var pp = (list || []).filter(isProbepruefung).sort(function (a, b) { return (+a.sort || 0) - (+b.sort || 0); });
    if (!t1 && !pp.length) return null;
    /* Prüfungsfit bleibt im Schnellzugriff; nur neben Teil 1 noch einmal in diesem Block (wie bisher). */
    if (pf && t1) {
      var c = card(pf); c.classList.add("hauptcard"); c.setAttribute("data-haupt", "pruefungsfit");
      var ic = c.querySelector(".ico"); if (ic) { ic.textContent = "🏁"; ic.className = "ico haupt-pruefungsfit"; }
      cards.push(c);
    }
    pp.forEach(function (s) { var k = card(s); k.classList.add("hauptcard"); cards.push(k); });
    if (t1) {
      var k = t1.seiten.length === 1 ? card(t1.seiten[0]) : (lehrer ? themaKarteT(t1) : themaKarte(t1));
      k.classList.add("hauptcard");
      cards.push(k);
    }
    return cards.length ? h("div", { class: "list haupt" }, cards) : null;
  }
  function pruefVorbBlock(list, lehrer) {
    var k = pruefVorbKarten(list, lehrer);
    return k ? [h("h2", { text: "Prüfungsvorbereitung" }), k] : [];
  }
  function themaKarte(t) {
    var arten = {}; t.seiten.forEach(function (s) { arten[(ROLLE[s.art] || [3, "Weiteres"])[1]] = 1; });
    var kk = h("a", { class: "card glass themacard", href: "#", "data-thema": t.id, onclick: function (e) { e.preventDefault(); oeffneThema(t.id); } },
      h("div", { class: "ico " + t.fach, text: t.ico, "aria-hidden": "true" }),
      h("div", {}, h("div", { class: "t", text: t.titel }), h("div", { class: "s", text: t.seiten.length + (t.seiten.length === 1 ? " Seite" : " Seiten") + " · " + Object.keys(arten).join(" · ") })),
      h("div", { class: "chev", text: "›", "aria-hidden": "true" }));
    return window.KFMenue ? KFMenue.thema(kk, t.seiten.map(function (s) { return Object.assign({}, s, { __ha: isHA(s) }); })) : kk;
  }
  /* Im geöffneten Thema nur Merkkarten verlinken (Prüfungsfit bleibt unter „Immer dabei“, keine Doppelung). */
  var EXTRA_THEMEN = { aehnlichkeit: 1, trigonometrie: 1, pythagoras: 1, koerper: 1, teil1: 1, quadratisch: 1 };
  /* KM-163 (24.12.2026, Paulius: „KA-Vorbereitung gehört nicht zwischen Themen. Sortiere sinnvoll“):
     Themen-Kacheln im Schüler- und Lehrkraft-Menü in drei Abschnitte:
       1. Unterrichtsthemen (reguläre Lehrplanthemen, nach Klassenstufe und Lehrplan-Reihenfolge)
       2. Klassenarbeiten, Vorbereitung & Prüfung (KA-Vorbereitung, KA verbessern, Berichtigungen, Probe-KA, Prüfungswissen, Meine Lücken …)
       3. Extras & Spiele (Weihnachtsspiel, Wichtel-Werkstatt, Für Profis, Klasse & Lernen)
     Nur Darstellung/Reihenfolge: IDs (data-thema/data-lthema), URLs, Sichtbarkeit und Speicher-Schlüssel bleiben unverändert.
     Einordnung über Titel der Kachel bzw. ihrer Seiten (nur Titel, nicht Untertitel – z. B. „Folien Terme … / KA-Vorbereitung: Klammern“ bleibt Thema). */
  var KM163_EXTRA = /weihnacht|wichtel/i;
  var KM163_PRUEF = /(^|[^a-zäöü])ka(\s*\d|\b|-)|klassenarbeit|verbesser|berichtigung|nachschreib|probe-?\s*(ka|test|prüfung|pruefung)|probetest|fit für die ka|kurzkontrolle|(^|\s)kk\b|prüfungswissen|pruefungswissen|diagnosetest|meine\s+l(ü|ue)cken|^\s*hausaufgabe/i;
  function km163GruppeSeite(s) {
    var t = String((s && s.titel) || ""), k = String((s && s.key) || "");
    if (KM163_EXTRA.test(t) || KM163_EXTRA.test(k) || /^informatik7-weihnachten$/.test(k)) return 3;
    if (s && (hauptOf(s) || isProbepruefung(s) || isTeil1(s))) return 2;
    if (KM163_PRUEF.test(t)) return 2;
    return 1;
  }
  function km163Gruppe(t) {
    var ids = String(t.id || "").split("|").filter(function (x) { return !/^jg/.test(x); });
    var id = ids.length ? ids[ids.length - 1] : "";   // Lehrkraft Informatik: Themen-ID trägt „|jg6“ usw.
    if (id === "weihnachtsspiel" || id === "klasse" || id === "studium") return 3;
    if (id === "haupt" || id === "pruefungswissen" || id === "teil1") return 2;
    if (/für profis/i.test(t.titel || "")) return 3;
    var ss = t.seiten || [];
    if (ss.length && ss.every(function (s) { return km163GruppeSeite(s) === 3; })) return 3;
    if (KM163_PRUEF.test(t.titel || "")) return 2;
    if (ss.length && ss.every(function (s) { return km163GruppeSeite(s) === 2 || isHA(s); })) return 2;
    return 1;
  }
  /* Lehrplan-Reihenfolge je Klassenstufe (Titel-Muster, erste Übereinstimmung zählt). Unbekannte Themen: bisherige Reihenfolge danach. */
  var KM163_LP = {
    5: [/natürliche zahlen/i, /rechnen mit natürlichen/i, /teilbarkeit/i, /^größen/i, /kommutativ/i, /geometrie|symmetrie/i, /rechteck|quader/i, /gleichungen/i, /daten|diagramme/i],
    6: [/brüche/i, /gebrochen/i, /dreisatz|proportionalität/i, /winkel/i, /dreiecke berechnen/i, /konstruieren/i, /vierecke/i, /mittelwert|kenngrößen/i, /daten|diagramme/i],
    7: [/rationale/i, /terme/i, /vierecke/i, /prozentrechnung/i, /zinsen/i, /daten|diagramme/i, /gleichungen/i],
    8: [/terme|binom/i, /ausmultiplizieren|ausklammern/i, /beweisen/i, /gleichungen/i, /verhältnis/i, /kreise|tangent/i, /zuordnungen|graphen/i, /lineare funktionen/i, /geraden/i, /formeln umstellen/i, /pythagoras/i, /prismen|zylinder|körper/i, /zufall|wahrscheinlichkeit/i],
    9: [/potenzen/i, /quadratisch/i, /gleichungssystem/i, /pythagoras/i, /trigonometrie/i, /wachstum|exponential/i, /körper|pyramide|kegel|kugel/i, /häufigkeitsverteilung|statistik/i, /daten|zufall/i],
    10: [/ähnlichkeit/i, /pythagoras/i, /trigonometrie|sinus/i, /körper/i, /quadratisch/i, /funktionen und parameter/i, /exponential/i, /vektoren im raum/i, /skalar/i, /zufallsgrößen/i, /erwartungswert/i],
    inf: [/schnupper/i, /ordner|dateien|missionen am pc/i, /informationen und medien/i, /bits|bytes/i, /binär/i, /tabellen/i, /netzwerk|medienethik/i, /künstliche intelligenz|ki-labor/i, /präsent/i, /programmier|stationen|robo/i]
  };
  function km163Stufe(t) {
    var best = 0;
    (t.seiten || []).forEach(function (s) {
      var key = String(s.key || s.ordner || "");
      if (/^informatik/i.test(key)) return;   // Informatik: Jahrgangsgruppen bzw. Fach-Liste bleiben zusammen, Reihenfolge nur nach Lehrplan
      var m = /^[a-zäöü]+?(\d{1,2})(?=[a-z]?(?:-|$))/i.exec(key);
      var n = m ? +m[1] : 0;
      if (!n) { var ks = (s.klassen || []).map(stufeVon).filter(Boolean); if (ks.length) n = Math.min.apply(null, ks); }
      if (n && (!best || n < best)) best = n;
    });
    return best || 99;
  }
  function km163Rang(t) {
    var fach = t.fach || (t.seiten && t.seiten[0] ? fachKey(t.seiten[0].fach) : "");
    var inf = fach === "informatik" || (t.seiten || []).some(function (s) { return fachKey(s.fach) === "informatik"; });
    var lp = inf ? KM163_LP.inf : (KM163_LP[km163Stufe(t)] || []);
    var txt = String(t.titel || "");
    if (!inf && km163Stufe(t) === 10 && (t.seiten || []).some(function (s) { return /^mathe10g-/.test(String(s.key || "")); })) {
      lp = [/funktionen und parameter/i, /exponential|sinus|trigonometrie/i, /vektoren im raum/i, /skalar/i, /zufallsgrößen/i, /erwartungswert/i];   // Gymnasium Kl. 10
    }
    for (var i = 0; i < lp.length; i++) if (lp[i].test(txt)) return i;
    for (var j = 0; j < lp.length; j++) for (var q = 0; q < (t.seiten || []).length; q++) if (lp[j].test(String(t.seiten[q].titel || ""))) return j;
    return 500;
  }
  function km163SortThemen(arr) {
    return arr.map(function (t, i) { return [t, i]; }).sort(function (a, b) {
      return (km163Stufe(a[0]) - km163Stufe(b[0])) || (km163Rang(a[0]) - km163Rang(b[0])) || (a[1] - b[1]);
    }).map(function (x) { return x[0]; });
  }
  var KM163_TITEL = { 2: "Klassenarbeiten, Vorbereitung & Prüfung", 3: "Extras & Spiele" };
  function themaIdKern(id) { var m = String(id || "").split("|"); return m.length > 1 ? m[m.length - 1] : id; }
  function extraSeiten(all, themeId, schon) {
    var kern = themaIdKern(themeId);
    if (!EXTRA_THEMEN[kern]) return [];
    var seen = {}, out = [];
    (schon || []).forEach(function (s) { if (s && s.key) seen[s.key] = 1; });
    all.forEach(function (s) {
      if (!s || seen[s.key]) return;
      if (/merkkarten|karteikarten/i.test(s.titel || "")) { seen[s.key] = 1; out.push(s); }
    });
    return out;
  }
  /* Teile eines Themas (29.11.2026, vereinheitlicht KM-67 01.12.2026): ALLE Themen mit mehr als einer Seite zeigen dasselbe Format wie Trigonometrie –
     je Teil „Folien“ und „Üben“ nebeneinander, einheitliche Tags. Teilnamen kommen aus TEILE (Titel/Untertitel); Seiten ohne Teilnamen bilden einen
     eigenen unbenannten Teil (bei nur einem Teil ohne Überschrift). Gibt es in einem Teil mehrere Seiten derselben Art, trägt jede ihren echten
     Seitennamen („Üben – …“); die frühere Altersmarkierung ist entfernt (KM-67). */
  var TEILE = [
    /* KM-67 (01.12.2026): Ähnlichkeit – drei verschiedene Teile mit echten Namen (keine Altersmarkierung). */
    [/selbstlernen\s+(ä|ae)hnlichkeit/i, "Module 0–5"],
    [/wiederholung\s+(ä|ae)hnlichkeit/i, "Wiederholung"],
    [/(ä|ae)hnlichkeit.*abschluss/i, "Abschluss: Fläche, Volumen, Prüfung"],
    [/trigonometrie\s+teil\s*2/i, "Trigonometrie Teil 2"],
    [/sinussatz|kosinussatz|fl(ä|ae)chensatz/i, "Sinussatz, Kosinussatz, Flächensatz"],
    [/sinusfunktion/i, "Sinusfunktion"],
    [/trigonometrie/i, "Trigonometrie", "Sinus, Kosinus, Tangens"],   // KM-68: Paulius 01.12 20:11 – Überschrift + Unterschrift sin/cos/tan
    /* KM-67b: 8g Ausmultiplizieren/Ausklammern ist ein Teil unter „Terme & binomische Formeln“, kein eigenes Thema. */
    /* 07.12.2026: „Beweisen mit Termen“ (8g) ist ein eigener Teil – steht vor /terme/, sonst landet es im Teil „Terme & binomische Formeln“. */
    [/beweisen\s+mit\s+termen/i, "Beweisen mit Termen"],
    /* 08.12.2026: „Folien Verhältnisgleichungen“ (8g) steht im Thema „Gleichungen lösen“ (Titel enthält „gleichungen“) – eigener Teil mit Namen. */
    [/verh(ä|ae)ltnisgleichung/i, "Verhältnisgleichungen", "Über Kreuz multiplizieren"],
    [/terme|binomisch/i, "Terme & binomische Formeln"],
    [/ausmultiplizieren\s+und\s+ausklammern/i, "Ausmultiplizieren und Ausklammern"]];
  /* 01.12.2026: KM-47-Seiten „Sinussatz, Kosinussatz, Flächensatz“ sind Duplikate von Trigonometrie Teil 2.
     Für Schüler aus dem Menü ausblenden (URL und Fortschritt bleiben). Lehrkraft/Vorschau behält beide, markiert als Duplikat. */
  function isSskDuplikat(s) {
    var txt = (s.titel || "") + " " + (s.untertitel || "");
    if (/trigonometrie\s+teil\s*2/i.test(txt)) return true;   // KM-68 (01.12.2026): Teil 2 ist in „Trigonometrie“ (Folien + Selbstarbeit T1–T12) aufgegangen; alte Seiten leiten weiter, Fortschritt bleibt
    return /sinussatz|kosinussatz|fl(ä|ae)chensatz/i.test(txt);
  }
  /* KM-67b (01.12.2026): ältere 9g-Selbstlernseite „Mathe 9 – Selbstlernen (Gymnasium)“ ist Dublette
     von „Selbstarbeit Quadratische Funktionen“. Für Schüler aus dem Menü ausblenden (URL und Fortschritt bleiben). */
  function isMathe9GymnasiumDuplikat(s) {
    return /mathe\s*9\s*[–\-—]\s*selbstlernen\s*\(\s*gymnasium\s*\)/i.test(s.titel || "");
  }
  function dupText(s) { return /trigonometrie\s+teil\s*2/i.test((s.titel || "") + " " + (s.untertitel || "")) ? "in „Trigonometrie“ zusammengelegt · für Schüler versteckt" : "Duplikat · für Schüler versteckt"; }   // KM-68
  function isDuplikatVersteckt(s) { return isSskDuplikat(s) || isMathe9GymnasiumDuplikat(s); }
  function teilName(s) {   // Teilname aus TEILE; sonst "" (unbenannter Teil)
    var t = s.titel || "", u = s.untertitel || "", i;
    for (i = 0; i < TEILE.length; i++) if (TEILE[i][0].test(t)) return TEILE[i][1];
    for (i = 0; i < TEILE.length; i++) if (TEILE[i][0].test(u)) return TEILE[i][1];
    return "";
  }
  function teilUnter(name) {   // optionale Unterschrift unter der Teilüberschrift (z. B. „Sinus, Kosinus, Tangens“)
    var i; if (!name) return "";
    for (i = 0; i < TEILE.length; i++) if (TEILE[i][1] === name && TEILE[i][2]) return TEILE[i][2];
    return "";
  }
  function hatTeile(seiten) { return seiten.length > 1; }
  function rolleNr(s) { return rk(s); }
  function teileListe(seiten) {
    var by = {}, out = [];
    seiten.forEach(function (s) { var n = teilName(s); if (!by[n]) { by[n] = { titel: n, unter: teilUnter(n), seiten: [], sort: 1e9 }; out.push(by[n]); } by[n].seiten.push(s); by[n].sort = Math.min(by[n].sort, +s.sort || 0); });
    out.forEach(function (tl) {
      tl.seiten.sort(function (a, b) { return (rolleNr(a) - rolleNr(b)) || ((+a.sort || 0) - (+b.sort || 0)); });
      var cnt = {}; tl.seiten.forEach(function (s) { var r = TEIL_TAG[s.art] || "x"; cnt[r] = (cnt[r] || 0) + 1; });
      tl.seiten.forEach(function (s) { s.__mehrere = cnt[TEIL_TAG[s.art] || "x"] > 1; });   // mehrere Seiten derselben Art im Teil → echter Seitenname
    });
    out.forEach(function (tl) { tl.ord = tl.titel === "" ? 2 : (tl.titel === "Wiederholung" ? 1 : 0); });   // Wiederholung hinter den Lernteilen, unbenannter Teil ganz zuletzt
    out.sort(function (a, b) { return (a.ord - b.ord) || (a.sort - b.sort); });   // unbenannter Teil („Weiteres“) zuletzt, wenn es benannte gibt
    return out;
  }
  var TEIL_TAG = { material: "Folien", folien: "Folien", selbstlernen: "Üben", mission: "Üben", hausaufgabe: "Üben", karten: "Karten", tool: "Werkzeug" };
  function seitenBasis(s) {   // echter Seitenname ohne Vorsilbe „Folien/Selbstarbeit/…“ und ohne Klammerzusatz „(Selbstarbeit)“
    var b = String(s.titel || "").replace(/^(folien|selbstarbeit|selbstlernen|wiederholung|missionen)\s+/i, "").replace(/\s*\((selbstarbeit|selbstlernen)\)\s*$/i, "").trim();
    return b || String(s.titel || "");
  }
  function ueberName(s) {   // Standardname der Üben-Karte nach Art der Seite
    var t = s.titel || "";
    if (/^\s*selbstlernen\b/i.test(t)) return "Üben (Selbstlernen)";
    if (/^\s*wiederholung\b/i.test(t)) return "Üben (Wiederholung)";
    if (s.art === "mission") return "Üben (Missionen)";
    return "Üben (Selbstarbeit)";
  }
  function teilKarte(s, umbenennen) {
    var c = card(s), tags = c.querySelector(".tags"), first = tags && tags.querySelector(".tag");
    var rolle = TEIL_TAG[s.art];
    if (first && rolle) first.textContent = rolle;
    if (umbenennen && (rolle === "Folien" || rolle === "Üben")) {   // einheitliche Namen: „Folien“ / „Üben (…)“; bei mehreren Seiten derselben Art im Teil der echte Seitenname
      var tt = c.querySelector(".t"), ic = c.querySelector(".ico");
      var name = rolle === "Folien" ? "Folien" : ueberName(s);
      if (s.__mehrere) name = (rolle === "Folien" ? "Folien" : "Üben") + " – " + seitenBasis(s);
      if (tt) tt.textContent = name;
      if (ic && !ic.classList.contains("test")) ic.textContent = rolle === "Folien" ? "🎞️" : "🧠";
    }
    deco(c, s, { teil: !!umbenennen }); return c;
  }
  function oeffneThema(id) {
    S.thema = id; render(); try { window.scrollTo(0, 0); } catch (e) {}
    if (window.KFZurueck) window.KFZurueck.push(function () { S.thema = ""; render(); });
  }
  function schliesseThema() { if (window.KFZurueck) { try { window.KFZurueck.pop(); } catch (e) {} } S.thema = ""; render(); }
  /* ---------- Hausaufgaben (09.11.2026) ----------
     Eine Seite gilt als Hausaufgabe, wenn im Blatt „Seiten“ Art = „hausaufgabe“ ist ODER der Titel mit „Hausaufgabe“ oder „(Test)berichtigung“ beginnt (KM-67b: Testberichtigung Ähnlichkeit, ohne Änderung der Art in der Tabelle).
     Klassen/Sichtbarkeit wie bei allen Seiten (Server). Reihenfolge: offene zuerst, neueste (höchste „Sortierung“) oben; die oberste offene = „Aktuell“.
     Fälligkeit optional im Untertitel oder Titel: „bis 13.11.“, „bis Fr 13.11.2026“, „fällig am 13.11.“ (nach dem Tag gilt sie als „früher“). */
  var WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  function isHA(s) { return s && s.art !== "test" && (String(s.art || "").toLowerCase() === "hausaufgabe" || /^\s*hausaufgabe/i.test(s.titel || "") || /^\s*(test)?berichtigung\b/i.test(s.titel || "")); }
  function haFaellig(s) {
    var m = /(?:bis|f(?:ä|ae)llig(?:\s+am)?|abgabe(?:\s+am)?)\s*(?:(?:mo|di|mi|do|fr|sa|so)\.?,?\s*)?(\d{1,2})\.\s?(\d{1,2})\.(\d{2,4})?/i.exec((s.untertitel || "") + " " + (s.titel || ""));
    if (!m) return null;
    var now = new Date(), y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : now.getFullYear(), d = new Date(y, +m[2] - 1, +m[1], 23, 59, 59);
    if (!m[3] && d.getTime() < now.getTime() - 200 * 864e5) d.setFullYear(y + 1);
    return isNaN(d.getTime()) ? null : d;
  }
  function haListe(list) {   // [{s, due, offen, aktuell}]
    var now = Date.now(), out = list.filter(isHA).map(function (s) { var d = haFaellig(s); return { s: s, due: d, offen: !d || d.getTime() >= now }; });
    out.sort(function (a, b) { return (b.offen - a.offen) || ((+b.s.sort || 0) - (+a.s.sort || 0)); });
    if (out.length && out[0].offen) out[0].aktuell = true;
    return out;
  }
  function dueTxt(d) { return d ? "bis " + WT[d.getDay()] + " " + ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." : ""; }
  function haKarte(x) {
    var c = card(x.s); c.classList.add("hacard"); if (x.aktuell) c.classList.add("aktuell"); if (!x.offen) c.classList.add("frueher");
    var tags = c.querySelector(".tags"), lab = x.aktuell ? "⭐ Aktuell" : (x.offen ? "offen" : "frühere Hausaufgabe");
    if (tags) { tags.insertBefore(h("span", { class: "tag ha-badge" + (x.aktuell ? " akt" : x.offen ? "" : " alt"), text: lab }), tags.firstChild); if (x.due) tags.appendChild(h("span", { class: "tag ha-due", text: "📅 " + dueTxt(x.due) })); }
    if (S.sess && S.sess.rolle === "lehrer") { var t = c.querySelector(".t"); if (t && x.s.klassen) t.appendChild(h("span", { class: "chip", style: "margin-left:6px", text: (x.s.klassen || []).join(", ") })); }
    return c;
  }
  function haHauptKarte(all) {
    var l = haListe(all), akt = l.filter(function (x) { return x.aktuell; })[0], n = l.filter(function (x) { return x.offen; }).length;
    var sub = akt ? "Aktuell: " + akt.s.titel + (akt.due ? " · " + dueTxt(akt.due) : "") : (l.length ? "Keine offene Hausaufgabe – frühere findest du hier." : "Gerade keine Hausaufgaben – schön!");
    return h("a", { class: "card glass hauptcard ha-haupt" + (akt ? " hat-akt" : ""), href: "#", "data-haupt": "hausaufgaben", onclick: function (e) { e.preventDefault(); oeffneThema("__ha"); } },
      h("div", { class: "ico haupt-ha", text: "📝", "aria-hidden": "true" }),
      h("div", {}, h("div", { class: "t", text: "Hausaufgaben" }), h("div", { class: "s", text: sub }), h("div", { class: "tags" }, n ? h("span", { class: "tag ha-badge akt", text: n + " offen" }) : null)),
      h("div", { class: "chev", text: "›", "aria-hidden": "true" }));
  }
  function haAnsicht(all, zurueck) {
    var box = h("div", { class: "smenu" }), l = haListe(all);
    box.appendChild(h("div", { class: "thema-kopf" }, zurueck ? h("button", { class: "btn ghost small", text: zurueck, onclick: schliesseThema }) : null, h("h2", { class: "thema-titel", text: "📝 Hausaufgaben" })));
    if (!l.length) { box.appendChild(h("div", { class: "glass empty" }, h("p", { text: "🎉 Gerade keine Hausaufgaben." }), h("p", { class: "muted", text: "Sobald dein Lehrer eine Hausaufgabe freischaltet, erscheint sie hier ganz oben." }))); return box; }
    var offen = l.filter(function (x) { return x.offen; }), alt = l.filter(function (x) { return !x.offen; });
    if (offen.length) { box.appendChild(h("h2", { text: "Offen" })); box.appendChild(h("div", { class: "list" }, offen.map(haKarte))); }
    else box.appendChild(h("div", { class: "glass empty" }, h("p", { text: "✅ Keine offene Hausaufgabe." })));
    if (alt.length) { box.appendChild(h("h2", { text: "Frühere Hausaufgaben" })); box.appendChild(h("div", { class: "list" }, alt.map(haKarte))); }
    return box;
  }
  function teacherHA() {
    var list = S.seiten.filter(function (s) { return inForm(s) && isHA(s) && (!S.klasse || (s.klassen || []).indexOf(S.klasse) >= 0); });
    var box = h("div", {}, wahlLeiste(bereichSel(), klasseSel(klassenNamen(), S.klasse, function (k) { S.klasse = k; render(); })));
    var kl = {}; list.forEach(function (s) { (s.klassen || []).forEach(function (k) { if (k && k !== "*" && (!S.klasse || k === S.klasse)) (kl[k] = kl[k] || []).push(s); }); });
    var ks = Object.keys(kl).sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); });
    if (!ks.length) box.appendChild(h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Keine Hausaufgaben für diese Auswahl. Neue Hausaufgabe: Seite im Blatt „Seiten“ mit Titel „Hausaufgabe …“ (oder Art „hausaufgabe“), Fälligkeit optional im Untertitel („bis 13.11.“)." })));
    ks.forEach(function (k) { box.appendChild(h("h2", { text: "Klasse " + k })); box.appendChild(h("div", { class: "list" }, haListe(kl[k]).map(haKarte))); });
    return box;
  }
  /* ---------- Klassenstufen-Wahl (13.11.2026) ----------
     Nur für Schüler, deren sichtbare Seiten zu MEHR als einer Jahrgangsstufe gehören (z. B. 7a mit persönlich freigeschalteten 10a-Materialien):
     oben ein Drop-down „Klasse 7 / Klasse 10“, darunter nur die Seiten dieser Stufe (Themen, Folien, Übungen, Hausaufgaben, Tests, Prüfungsfit/Lücken).
     Alle anderen Schüler (eine Stufe): kein Drop-down, Menü genau wie vorher.
     Zuordnungsregel je Seite (Stufe = führende Zahl der Klasse, „10a“ → 10; eigene Klasse K mit Stufe g):
       1. Stehen in „Klassen“ nur Klassen der Stufe g (oder „*“/leer) → Stufe g.
       2. Teilt K die Seite mit einer anderen Klasse derselben Stufe g (z. B. 6a+6b) → Stufe g (echte gemeinsame Seite).
       3. Sonst Zahl im Key-Präfix (mathe10-… → 10, mathe7-… → 7, mathe8g-… → 8): ist sie HÖHER als g und steht eine Klasse dieser Stufe
          in der Liste, gehört die Seite zu dieser Stufe (K steht dort nur technisch für die Sichtbarkeit, Freigabe läuft über @benutzer).
          Präfix = g oder niedriger → Stufe g (z. B. informatik6-… für 7b bleibt bei 7).
       4. Ohne Zahl im Key (z. B. Prüfungsfit): genau EINE andere, höhere Stufe in der Liste UND diese Stufe ist schon über Regel 3 belegt → diese Stufe; sonst g.
     Seiten mit „unsichtbar für Schüler“ (nur Testkonten) bleiben immer bei Stufe g – Testkonten zeigen das normale Klassenmenü.
     Die Sichtbarkeit selbst kommt unverändert vom Server; hier wird nur sortiert. Gemerkt wird die zuletzt gewählte Stufe im NEUEN Schlüssel
     „kf_portal_stufe_v1“ ({u: benutzer, s: stufe}); bestehende Schlüssel bleiben unberührt. Lehrer-Schülersicht: gleiche Regel, nichts gespeichert. */
  var LS_STUFE = "kf_portal_stufe_v1";
  /* KM-112: einheitliche Typ-Kennzeichnung (portal/kf-menue.js: Theorie / Selbstlernen / Lücken / Test) – nur Darstellung. */
  function deco(c, s, o) { o = o || {}; o.ha = isHA(s); return window.KFMenue ? KFMenue.decorate(c, s, o) : c; }
  function rk(s) { return window.KFMenue ? KFMenue.rank(s, { ha: isHA(s) }) : (ROLLE[s.art] || [3])[0]; }
  function stufeVon(k) { var m = /^(\d{1,2})/.exec(String(k || "")); return m ? +m[1] : 0; }
  function seitenStufen(all, eigene) {   // → { key: stufe }
    var g = stufeVon(eigene), ek = String(eigene || "").toLowerCase(), out = {}, offen = [], belegt = {};
    all.forEach(function (s) {
      out[s.key] = g; if (!g || s.unsichtbarFuerSchueler) return;   // Testkonten: für die Klasse gesperrte Seiten bleiben bei der eigenen Stufe (Testkonto = normales Klassenmitglied)
      var kl = (s.klassen || []).map(function (x) { return String(x).toLowerCase(); }).filter(function (x) { return x && x !== "*"; });
      var andere = kl.filter(function (x) { return stufeVon(x) !== g; });
      if (!andere.length || kl.indexOf(ek) < 0 || kl.filter(function (x) { return stufeVon(x) === g; }).length !== 1) return;
      var m = /^[a-zäöü]+?(\d{1,2})(?=[a-z]?(?:-|$))/i.exec(String(s.key || "")), n = m ? +m[1] : 0;
      if (n) { if (n > g && andere.some(function (x) { return stufeVon(x) === n; })) { out[s.key] = n; belegt[n] = 1; } return; }
      var hs = {}; andere.forEach(function (x) { hs[stufeVon(x)] = 1; }); hs = Object.keys(hs).map(Number);
      if (hs.length === 1 && hs[0] > g) offen.push([s.key, hs[0]]);
    });
    offen.forEach(function (x) { if (belegt[x[1]]) out[x[0]] = x[1]; });
    return out;
  }
  /* all = sichtbare Seiten, eigene = Klasse des Kontos; get/set = gewählte Stufe (Schüler: localStorage, Schülersicht: nur Speicher) */
  function stufenMenu(all, eigene, get, set) {
    var map = seitenStufen(all, eigene), g = stufeVon(eigene), st = {};
    all.forEach(function (s) { st[map[s.key]] = 1; });
    var stufen = Object.keys(st).map(Number).filter(Boolean).sort(function (a, b) { return a - b; });
    if (stufen.length < 2) return studentMenu(all);
    var cur = +get() || g; if (stufen.indexOf(cur) < 0) cur = stufen.indexOf(g) >= 0 ? g : stufen[0];
    var box = studentMenu(all.filter(function (s) { return map[s.key] === cur; }));
    var wahl = wahlLeiste(wahlSel("Klasse", "wsel-stufe", stufen.map(function (n) { return [String(n), "Klasse " + n]; }), String(cur), function (v) {
      if (+v === cur) return; set(+v);
      if (S.thema) { if (window.KFZurueck) { try { window.KFZurueck.pop(); } catch (e) {} } S.thema = ""; }
      render(); try { window.scrollTo(0, 0); } catch (e) {} }));
    wahl.classList.add("stufenwahl"); box.insertBefore(wahl, box.firstChild);
    return box;
  }
  function eigeneStufeGet() { var v = lsGet(LS_STUFE); return v && S.sess && String(v.u || "").toLowerCase() === String(S.sess.benutzer || "").toLowerCase() ? v.s : 0; }
  function eigeneStufeSet(n) { if (S.sess) lsSet(LS_STUFE, { u: S.sess.benutzer, s: n }); }

  /* 22.12.2026 (App-Quick-Win): „3-Minuten-Quickfix“ aus „Meine Lücken“ direkt auf der Schüler-Startseite.
     Liest lokalen Lücken-Cache oder holt luecken_profil einmalig pro Sitzung (kein Polling). Unsichtbar ohne offene Lücken. */
  function quickfixKarte(all) {
    if (!S.sess) return null;
    var isPreview = S.sess.rolle === "lehrer" && !!S.sv;
    if (S.sess.rolle === "lehrer" && !isPreview) return null;
    var lkSeite = (all || []).filter(function (s) { return hauptOf(s) === "luecken" && s.art !== "test"; })[0];
    var lkOrdner = lkSeite && (lkSeite.ordner || lkSeite.key); if (!lkOrdner) return null;
    var user = isPreview ? S.sv.benutzer : S.sess.benutzer;
    var prof = null;
    if (isPreview && S.svLk && S.svLk.ok) {
      var me = (S.svLk.schueler || []).filter(function (x) { return x.benutzer === user; })[0];
      if (me && me.zellen) {
        var T = {}; (S.svLk.themen || []).forEach(function (t) { T[t.id] = t.titel; });
        prof = { themen: Object.keys(me.zellen).map(function (id) { return Object.assign({ id: id, titel: T[id] || id }, me.zellen[id]); }) };
      }
    } else if (!isPreview) {
      if (S.lkQuick && S.lkQuick.user === user && S.lkQuick.prof) prof = S.lkQuick.prof;
      else {
        try {
          var loc = JSON.parse(localStorage.getItem("lk10a-v1|" + user) || "null");
          if (loc && loc.prof && Array.isArray(loc.prof.themen)) prof = loc.prof;
        } catch (e) {}
        if (!S.lkQuick || S.lkQuick.user !== user) {
          S.lkQuick = { user: user, busy: true, prof: prof };
          api({ action: "luecken_profil", token: S.sess.token }).then(function (r) {
            if (S.lkQuick && S.lkQuick.user === user) {
              S.lkQuick.busy = false;
              if (r && r.ok && Array.isArray(r.themen)) { S.lkQuick.prof = r; if (!S.thema) render(); }
            }
          });
        }
      }
    }
    if (!prof || !Array.isArray(prof.themen)) return null;
    var offen = prof.themen.filter(function (t) { return t && t.status === "offen"; })
      .sort(function (a, b) { return (+a.rang || 99) - (+b.rang || 99); });
    if (!offen.length) return null;
    var top = offen[0];
    var titel = top.titel || top.name || top.id;
    var href = SITE_ROOT + encodeURIComponent(lkOrdner) + "/" + (isPreview ? "?vorschau" : "") + "#/t/" + encodeURIComponent(top.id);
    return h("a", { class: "kf-quickfix glass", href: href, "data-quickfix": top.id },
      h("div", { class: "qf-left" },
        h("span", { class: "qf-badge", text: "⚡ 3-Minuten-Quickfix" }),
        h("div", { class: "qf-title", text: "Dringendste Lücke: " + titel }),
        h("div", { class: "qf-sub", text: offen.length + (offen.length === 1 ? " offene Lücke" : " offene Lücken") + " · 1–2 kurze Aufgaben starten" })
      ),
      h("span", { class: "qf-cta", text: "Starten →" })
    );
  }

  function studentMenu(all) {
    if (!(S.sess && S.sess.rolle === "lehrer")) all = (all || []).filter(function (s) { return !isDuplikatVersteckt(s); });
    var box = h("div", { class: "smenu" });
    if (S.thema === "__ha") { var hb = haAnsicht(all, "‹ Zurück"); immerDabei(all).forEach(function (x) { hb.appendChild(x); }); return hb; }
    var rest = all.filter(function (s) { return s.art !== "test" && !hauptOf(s) && !isHA(s) && !isWerkzeug(s) && !isTeil1(s) && !isProbepruefung(s); });
    var tests = all.filter(function (s) { return s.art === "test"; });
    /* 15.12.2026 (KM-119, Paulius): Mathe-Weihnachtsspiel 7a/8b für Schüler als eigener Block GANZ UNTEN (wie das Informatik-Weihnachtsspiel leicht zu finden); Lehrkräfte sehen es unverändert im Thema „Weihnachtsspiel“ */
    var xmSpiel = (S.sess && S.sess.rolle === "lehrer") ? [] : rest.filter(function (s) { return /^(mathe|informatik)\d+-weihnachtsspiel$/.test(String(s.key || ""));   /* 17.12.2026: + Informatik 6a/6b */ });
    if (xmSpiel.length) rest = rest.filter(function (s) { return xmSpiel.indexOf(s) < 0; });
    var themen = themenListe(rest);
    var t1 = teil1Thema(all, false);
    var offen = S.thema && themen.concat(t1 ? [t1] : []).filter(function (t) { return t.id === S.thema; })[0];
    if (S.thema && !offen) S.thema = "";
    if (offen) {
      box.appendChild(h("div", { class: "thema-kopf" }, h("button", { class: "btn ghost small", text: "‹ Alle Themen", onclick: schliesseThema }), h("h2", { class: "thema-titel", text: offen.ico + " " + offen.titel })));
      if (window.KFMenue) { var lgT = KFMenue.legende(offen.seiten.map(function (s) { return Object.assign({}, s, { __ha: isHA(s) }); })); if (lgT) box.appendChild(lgT); }   // KM-112: Ablauf Theorie → Selbstlernen → …
      /* KM-66 (Paulius 01.12.2026): im geöffneten Thema der KF-Bot-Balken nur für das Fach dieses Themas (Startseite: gesamt). Nur Schüler. */
      if (S.sess && S.sess.rolle !== "lehrer" && !S.sv && window.KFStand && KFStand.mountFach) {
        var fachWrap = h("div", { id: "kfStandFach" }); box.appendChild(fachWrap);
        try { KFStand.mountFach(fachWrap, { fach: offen.fach, themen: themen.concat(t1 ? [t1] : []).map(function (t) { return { id: t.id, name: t.titel }; }) }); } catch (e) {}
      }
      /* 29.11.2026 (KI-Review 21): Untermenü nach Teilen – je Teil „Folien“ und „Üben“ nebeneinander, einheitliche Tags,
         keine globalen Blöcke (Lücken, Prüfungsfit, Prüfung Teil 1, Merkkarten stehen nur im Hauptmenü). */
      if (hatTeile(offen.seiten)) {
        var tlist = teileListe(offen.seiten), mehrTeile = tlist.length > 1;
        tlist.forEach(function (tl) {
          if (mehrTeile) {
            var kopf = h("h2", { class: "teil-kopf", text: tl.titel || "Weiteres" });
            if (tl.unter) box.appendChild(h("div", { class: "teil-kopf-block" }, kopf, h("p", { class: "teil-unter", text: tl.unter })));
            else box.appendChild(kopf);
          }
          box.appendChild(h("div", { class: "list" }, tl.seiten.map(function (s) { return teilKarte(s, true); })));
        });
      } else {
        box.appendChild(h("div", { class: "list" }, offen.seiten.map(function (s) { return teilKarte(s, false); })));   // genau eine Seite: Karte unverändert
      }
      if (window.KFMenue) { KFMenue.teilHinweise(box); KFMenue.themenIcons(box); }   // KM-112 Runde 1
      if (window.KFMenue) KFMenue.standNachUnten(box);   // KM-112: erst die Karten, dann der Fach-Fortschritt (auf dem Handy sonst unter dem Bildschirmrand)
      return box;
    }
    if (S.sess && S.sess.rolle !== "lehrer" && window.KFStand) {
      var standWrap = h("div", { id: "kfStandPortal" });
      box.appendChild(standWrap);
      try { KFStand.mountPortal(standWrap, { api: api, token: function () { return S.sess && S.sess.token; }, sess: S.sess, themen: themen.concat(t1 ? [t1] : []).map(function (t) { return { id: t.id, name: t.titel }; }) }); } catch (e) {}
    }
    box.appendChild(h("h2", { text: "Schnellzugriff" })); box.appendChild(h("div", { class: "list haupt" }, haHauptKarte(all))); var hk = hauptKarten(all, hatTeil1(all)); if (hk) box.appendChild(hk);
    werkzeugBlock(all).forEach(function (x) { box.appendChild(x); });   /* KM-163: Prüfungsvorbereitung steht jetzt nach den Unterrichtsthemen */
    /* KM-163: 1. Unterrichtsthemen (je Fach, Lehrplan-Reihenfolge) → 2. Klassenarbeiten, Vorbereitung & Prüfung → 3. Extras & Spiele */
    var kmKarte = function (t) { return t.seiten.length === 1 ? card(t.seiten[0]) : themaKarte(t); };   // 12.11.2026: Thema mit nur einer Seite → direkt die Seite (keine Zwischenebene)
    var kmG = { 1: [], 2: [], 3: [] }; themen.forEach(function (t) { kmG[km163Gruppe(t)].push(t); });
    var fo = [], byF = {}; kmG[1].forEach(function (t) { if (!byF[t.fach]) { byF[t.fach] = []; fo.push(t.fach); } byF[t.fach].push(t); });
    fo.forEach(function (f) { box.appendChild(h("h2", { text: "Themen · " + FACH[f] })); box.appendChild(h("div", { class: "list" }, km163SortThemen(byF[f]).map(kmKarte))); });
    var kmPv = pruefVorbKarten(all, false), kmP2 = km163SortThemen(kmG[2]);
    if (kmP2.length || kmPv) {
      box.appendChild(h("h2", { text: KM163_TITEL[2] }));
      if (kmP2.length) box.appendChild(h("div", { class: "list" }, kmP2.map(kmKarte)));
      if (kmPv) box.appendChild(kmPv);
    }
    /* 29.11.2026 (KI-Review 19/20): unter „freigegeben“ nur wirklich freigegebene Tests. Echte Schüler bekommen gesperrte Tests gar nicht (Server);
       Testkonten sehen sie getrennt und ohne roten Badge in einem eingeklappten Block. */
    var testsFrei = tests.filter(function (s) { return !s.unsichtbarFuerSchueler; }), testsVor = tests.filter(function (s) { return s.unsichtbarFuerSchueler; });
    if (testsFrei.length) { box.appendChild(h("h2", { text: "Tests – vom Lehrer freigegeben" })); box.appendChild(h("div", { class: "list" }, testsFrei.map(card))); }
    if (testsVor.length) box.appendChild(h("details", { class: "glass testkonto-vor" }, h("summary", { text: "Nur im Testkonto: noch nicht freigegebene Tests (" + testsVor.length + ")" }), h("div", { class: "list" }, testsVor.map(card))));
    if (xmSpiel.length || kmG[3].length) {   /* KM-163: Extras & Spiele ganz unten (Weihnachts-Karte unverändert gestaltet) */
      box.appendChild(h("h2", { text: KM163_TITEL[3] }));
      if (kmG[3].length) box.appendChild(h("div", { class: "list" }, km163SortThemen(kmG[3]).map(kmKarte)));
      if (xmSpiel.length) box.appendChild(h("div", { class: "list haupt" }, xmSpiel.map(function (s) { var c = card(s); try { c.classList.add("km163-xmas");   /* KM-163: Rahmen/Hintergrund per CSS statt Inline-Stil, damit der Dunkelmodus greift */ var ic = c.querySelector(".ico"); if (ic) ic.textContent = "🎄"; } catch (e) {} return c; })));
    }
    if (!all.length) box.appendChild(h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Für dich sind gerade keine Seiten freigeschaltet." })));
    if (window.KFMenue) KFMenue.themenIcons(box);   // KM-112 Runde 1
    if (window.KFMenue) KFMenue.legendeNachThemen(box, rest.map(function (s) { return Object.assign({}, s, { __ha: isHA(s) }); }));
    if (window.KFMenue && KFMenue.suche) KFMenue.suche(box);
    return box;
  }
  /* Portal-Kopf: Start immer, Zurück eine Ebene (PWA ohne Browser-Chrom). history.back() hier nie – sonst about:blank. */
  function canPortalBack() {
    if (!S.sess) return false;
    if (briefingId()) return true;
    if (S.sess.rolle === "lehrer") {
      if (S.sv) return true;
      if (S.lthema) return true;
      if (S.tab !== "menue") return true;
      if (!S.schulform) return false;
      return true;                       // Themenliste → Bereichswahl (Fach/Klasse sind seit 12.11.2026 Drop-downs, keine eigene Ebene)
    }
    return !!S.thema;                    // Schüler: Thema oder Hausaufgaben (__ha)
  }
  /* Start = echte Startseite (10.11.2026, t34u): Lehrkraft → Bereichswahl (wie nach dem Login, ohne Abmelden), Schüler → „Meine Seiten“.
     Bereich/Fach werden auch im sessionStorage gelöscht, damit nichts die alte Wahl sofort wiederherstellt. */
  function goPortalStart() {
    if (!S.sess) return;
    if (briefingId()) {
      deckStop();
      try { history.pushState(null, "", location.pathname + location.search); } catch (e) { try { location.hash = ""; } catch (e2) {} }
    }
    if (window.KFZurueck) { try { window.KFZurueck.clear(); } catch (e) {} }
    S.thema = ""; S.lthema = ""; S.fthema = ""; S.sv = null;
    if (S.sess.rolle === "lehrer") {
      S.tab = "menue"; sfSet(""); fwSet(""); S.klasse = ""; S.dashKlasse = ""; S.dashSeite = ""; S.dashDetail = "";
      var n = { gym: 0, sek: 0 }; S.seiten.forEach(function (s) { formsOfPage(s).forEach(function (f) { n[f]++; }); });
      if (n.gym && !n.sek) sfSet("gym"); else if (n.sek && !n.gym) sfSet("sek");   // nur ein Bereich → nächste Ebene (Fachwahl bzw. einziges Fach)
    }
    render();
    try { window.scrollTo(0, 0); } catch (e) {}
    try { var f = document.querySelector(".top h1"); if (f) { f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); } } catch (e) {}
  }
  function goPortalBack() {
    if (!S.sess || !canPortalBack()) return;
    if (briefingId()) { leaveBriefing(); return; }
    if (S.sess.rolle === "lehrer") {
      if (S.sv) { if (S.thema) schliesseThema(); else svBeenden(); return; }
      if (S.lthema) { schliesseThemaT(); return; }
      if (S.tab === "freigaben" && S.admin) {   // Freigaben: Thema → Fach → Seiten-Tab
        var tf = {}; S.admin.seiten.forEach(function (s) { if (s.art === "test" && inForm(s)) tf[fachWahlOf(s)] = 1; });
        var nT = 0; if (S.fthema) S.admin.seiten.forEach(function (s) { if (s.art === "test" && inForm(s) && fachWahlOf(s) === S.fach) { var id = freigThema(s).id; if (!tf["t:" + id]) { tf["t:" + id] = 1; nT++; } } });
        if (S.fthema && nT > 1) { S.fthema = ""; render(); try { window.scrollTo(0, 0); } catch (e) {} return; }
      }
      if (S.tab !== "menue") { S.tab = "menue"; S.fthema = ""; render(); try { window.scrollTo(0, 0); } catch (e) {} return; }
      sfSet(""); fwSet(""); S.klasse = ""; S.dashKlasse = ""; S.dashSeite = ""; render(); try { window.scrollTo(0, 0); } catch (e) {}
      return;
    }
    if (S.thema) schliesseThema();
  }
  function header() {
    var s = S.sess, lehrer = s.rolle === "lehrer", showBack = canPortalBack();
    return h("div", { class: "top" },
      h("div", { class: "top-main" },
        /* 29.11.2026 (KI-Review 19/20): Schüler auf der Startseite selbst – kein „Start“-Knopf (man ist schon dort) */
        (lehrer || showBack) ? h("div", { class: "navrow", role: "navigation", "aria-label": "Portal-Navigation" },
          showBack ? h("button", { type: "button", class: "btn ghost small nav-back", onclick: goPortalBack, "aria-label": "Zurück", text: "← Zurück" }) : null,
          h("button", { type: "button", class: "btn ghost small nav-start", onclick: goPortalStart, "aria-label": "Start – Übersicht", text: "⌂ Start" })) : null,
        h("div", { class: "hello angemeldet", title: "Du bleibst angemeldet, bis du auf „Abmelden“ tippst." }, h("span", { class: "als", text: "👤 Angemeldet als " }), h("b", { class: "wer", text: s.name || s.benutzer || "" }), !lehrer && s.klasse && h("span", { class: "chip", text: "Klasse " + s.klasse }), lehrer && h("span", { class: "chip", text: "Lehrkraft" })),
        h("h1", { text: lehrer && S.sv ? "Meine Seiten" : lehrer ? (S.schulform === "gym" ? "Gymnasium" : S.schulform === "sek" ? "Sekundarschule" : "Bereich wählen") : "Meine Seiten" })),
      h("div", { class: "acts" }, lehrer ? glockeButton() : null, wunschButton(), h("button", { class: "btn ghost", onclick: logout, "aria-label": "Abmelden", text: "Abmelden" })));
  }
  function wunschCtx() { return { api: api, token: function () { return S.sess && S.sess.token; }, sess: function () { return S.sess; }, info: function () { return S.sess && S.sess.wuensche; }, seiten: function () { return S.seiten.filter(kopSichtbar); }, render: function () { if (S.tab === "wuensche") render(); }, relogin: function () { dropSession("Bitte melde dich neu an."); } }; }
  /* 10.11.2026: Glocke (neue Schülerfragen/Meldungen) – glocke.js */
  function glockeButton() {
    if (!window.PortalGlocke) return null;
    return window.PortalGlocke.button(h, { api: api, token: function () { return S.sess && S.sess.token; }, sess: function () { return S.sess; },
      relogin: function () { dropSession("Bitte melde dich neu an."); },
      openTab: function (t) { if (!S.schulform) { S.schulform = "sek"; try { sfSet("sek"); } catch (e) {} } S.tab = t; if (t === "dash" && typeof loadDash === "function" && !S.dash) loadDash(false); render(); try { window.scrollTo(0, 0); } catch (e) {} } });
  }
  function wunschButton() { return window.PortalWuensche ? window.PortalWuensche.button(h, wunschCtx()) : null;
  }

  /* Hinweis 6b: neue Grundlagen-Missionen (20.11.–21.11.2026, nur Schüler 6b, frontend-only). */
  var KF_GRUND_POP = { from: "2026-11-20", until: "2026-11-21", href: "/informatik6-missionen-grundlagen/", ls: "kf_popup_6b_grundlagen_tag", ss: "kf_popup_6b_grundlagen_shown" };
  function kfBerlinYmd(override) {
    if (override) return String(override);
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
    catch (e) { var d = new Date(); var y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,"0"), da = String(d.getDate()).padStart(2,"0"); return y+"-"+m+"-"+da; }
  }
  function kfGrundlagenPopupShouldShow(opts) {
    opts = opts || {};
    var sess = opts.sess, today = kfBerlinYmd(opts.today || (typeof window !== "undefined" && window.KF_POPUP_TODAY) || null);
    if (!sess || sess.rolle === "lehrer") return false;
    if (String(sess.klasse || "").toLowerCase() !== "6b") return false;
    if (today < KF_GRUND_POP.from || today > KF_GRUND_POP.until) return false;
    try { if (localStorage.getItem(KF_GRUND_POP.ls) === today) return false; } catch (e) {}
    try { if (sessionStorage.getItem(KF_GRUND_POP.ss) === today) return false; } catch (e2) {}
    return true;
  }
  function kfGrundlagenPopupDismiss(foreverToday) {
    var today = kfBerlinYmd((typeof window !== "undefined" && window.KF_POPUP_TODAY) || null);
    try { sessionStorage.setItem(KF_GRUND_POP.ss, today); } catch (e) {}
    if (foreverToday) { try { localStorage.setItem(KF_GRUND_POP.ls, today); } catch (e2) {} }
    var el = document.getElementById("kfGrundPop"); if (el) el.remove();
  }
  function maybe6bGrundlagenPopup() {
    if (document.getElementById("kfGrundPop")) return;
    if (!kfGrundlagenPopupShouldShow({ sess: S.sess })) return;
    var today = kfBerlinYmd((typeof window !== "undefined" && window.KF_POPUP_TODAY) || null);
    try { sessionStorage.setItem(KF_GRUND_POP.ss, today); } catch (e) {}
    var wrap = document.createElement("div");
    wrap.id = "kfGrundPop";
    wrap.className = "kf-grund-pop";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "kfGrundPopTitel");
    wrap.innerHTML = '<div class="kf-grund-pop-card">'
      + '<button type="button" class="kf-grund-pop-x" aria-label="Schließen">×</button>'
      + '<h2 id="kfGrundPopTitel">Neue Missionen für den 20.11.</h2>'
      + '<p>Für Informatik 6b gibt es neue Missionen: <b>Ordner und Dateien – Grundlagen</b>. Dort übst du Ordner, Pfade, Kopieren und Verschieben.</p>'
      + '<p>Engagement und aktive Mitarbeit fließen in die Mitarbeitsnote ein. Dinge, die nichts mit dem Unterricht zu tun haben (zum Beispiel Spielen oder ständiges Fensterwechseln), wirken sich negativ aus.</p>'
      + '<div class="kf-grund-pop-btns">'
      + '<a class="kf-grund-pop-go" href="' + KF_GRUND_POP.href + '">Zu den Missionen</a>'
      + '<button type="button" class="kf-grund-pop-ok">Verstanden</button>'
      + '</div></div>';
    document.body.appendChild(wrap);
    wrap.querySelector(".kf-grund-pop-x").addEventListener("click", function () { kfGrundlagenPopupDismiss(false); });
    wrap.querySelector(".kf-grund-pop-ok").addEventListener("click", function () { kfGrundlagenPopupDismiss(true); });
    wrap.querySelector(".kf-grund-pop-go").addEventListener("click", function () { kfGrundlagenPopupDismiss(true); });
  }
  window.kfGrundlagenPopupShouldShow = kfGrundlagenPopupShouldShow;
  window.kfBerlinYmd = kfBerlinYmd;

  function render() {
    if (window.LehrerToolkit && window.LehrerToolkit.renderVertretungHash(app)) return;
    if (!S.sess) return renderLogin("");
    tabFromHash();
    var bid = briefingId();
    if (bid) return S.sess.rolle === "lehrer" ? showBriefing(bid) : briefingDenied();
    deckStop();
    var abAktiv = !!(window.KFAbenteuer && KFAbenteuer.istAbenteuerModus && ((S.sess.rolle !== "lehrer" && KFAbenteuer.istAbenteuerModus()) || (S.sess.rolle === "lehrer" && S.sv && KFAbenteuer.istAbenteuerModus({ vorschau: true }))));
    app.className = ((S.sess.rolle === "lehrer" && S.tab === "dash") || abAktiv) ? "wide" : "";
    var kids = [header()];
    if (S.offline) kids.push(h("div", { class: "banner", text: "Offline – Anzeige vom letzten Mal. Zum Öffnen der Seiten brauchst du Internet." }));
    if (S.sess.rolle === "lehrer" && S.sv) { kids.push.apply(kids, schuelersichtView()); app.replaceChildren.apply(app, kids); return; }
    if (S.sess.rolle === "lehrer" && !S.schulform) kids.push(schulformWahl()); else if (S.sess.rolle === "lehrer") kids.push(teacherTabs()); else {
      var eigeneSeiten = S.seiten.filter(kopSichtbar).filter(eigeneKlasse);
      var openFromAb = function (s) {
        if (!s || !okFolder(s.ordner)) return;
        if (S.gates && S.gates[s.ordner]) {
          try {
            localStorage.setItem(gateKeyName(s.ordner), S.gates[s.ordner]);
            var bis = (S.sess && S.sess.gateBis) || 0;
            if (bis) localStorage.setItem("tfgs_sc_exp_" + s.ordner, String(bis));
            else localStorage.removeItem("tfgs_sc_exp_" + s.ordner);
          } catch (e) {}
        }
        location.href = SITE_ROOT + s.ordner + "/";
      };
      var antw = window.PortalAntworten ? window.PortalAntworten.view(h, S.sess, function () { if (S.sess && S.sess.rolle !== "lehrer") render(); }) : null;
      if (antw) kids.push(antw);
      if (window.KFMotiv && KFMotiv.portalKarte) { try { kids.push(KFMotiv.portalKarte()); } catch (e) {} } /* KM-50: Lernserie-Karte (nur eigene Daten) */
      if (window.KFGami && KFGami.portalKarte) { try { kids.push(KFGami.portalKarte()); } catch (e) {} } /* KM-129: Wappen/XP (privat, nur eigene Daten) */
      var qfCard = quickfixKarte(eigeneSeiten); if (qfCard) kids.push(qfCard); /* 22.12.2026: 3-Minuten-Quickfix aus Meine Lücken */
      if (window.KFAbenteuer && KFAbenteuer.modusLeiste) {
        try { kids.push(KFAbenteuer.modusLeiste({ onModeChange: render })); } catch (e) {}
      }
      if (abAktiv && window.KFAbenteuer && KFAbenteuer.portalAnsicht) {
        try { kids.push(KFAbenteuer.portalAnsicht({ seiten: eigeneSeiten, klasse: S.sess.klasse, openSite: openFromAb })); } catch (e) {}
        var freiTests = eigeneSeiten.filter(function (s) { return s.art === "test" && !s.unsichtbarFuerSchueler; });
        if (freiTests.length) {
          kids.push(h("h2", { text: "Tests – vom Lehrer freigegeben" }));
          kids.push(h("div", { class: "list" }, freiTests.map(card)));
        }
        kids.push(h("details", { class: "glass kfab-alle-themen" },
          h("summary", { text: "📘 Alle Themen & Lernseiten anzeigen (klassische Liste) ▾" }),
          stufenMenu(eigeneSeiten, S.sess.klasse, eigeneStufeGet, eigeneStufeSet)));
      } else {
        kids.push(stufenMenu(eigeneSeiten, S.sess.klasse, eigeneStufeGet, eigeneStufeSet));
      }
    }
    app.replaceChildren.apply(app, kids);
    maybe6bGrundlagenPopup();
  }

/* ---------- Briefings als Lernfolien (nur Lehrkraft) ----------
   Liste (Tab "Briefings") und Folien-Ansicht (#/briefing/<id>): Inhalt kommt erst nach dem Lehrer-Login vom Backend (briefing_list / briefing_open),
   der Renderer (briefing.js/.css) wird erst dann nachgeladen. Das Öffnen der Liste öffnet kein Briefing; erst der Klick auf einen Eintrag (=erster Aufruf,
   startet die 60 Minuten). Im öffentlichen Code steht kein Briefing-Inhalt. */
  var BR_RE = /^#\/briefing\/([a-f0-9]{8,40})$/;
  function briefingId() { var m = BR_RE.exec(location.hash || ""); return m ? m[1] : ""; }
  function deckStop() { if (S.deckCtl) { try { S.deckCtl.destroy(); } catch (e) {} } S.deckCtl = null; S.deckId = ""; }
  function loadBriefingLib() {
    if (window.PortalBriefing) return Promise.resolve();
    return new Promise(function (ok, no) {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "briefing.css"; document.head.appendChild(l);
      var sc = document.createElement("script"); sc.src = "briefing.js"; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc);
    });
  }
  function leaveBriefingCore() { deckStop(); try { history.pushState(null, "", location.pathname + location.search); } catch (e) { location.hash = ""; } S.tab = "briefings"; loadBriefings(); render(); }
  function leaveBriefing() { if (window.KFZurueck) { try { window.KFZurueck.pop(); } catch (e) {} } leaveBriefingCore(); }
  function showBriefing(id) {
    if (S.deckId === id) return;   // schon geöffnet oder wird gerade geladen (z. B. Sitzungs-Auffrischung): nicht neu laden/öffnen
    deckStop(); S.deckId = id; app.className = "deckmode";
    app.replaceChildren(h("div", { class: "spin", "aria-label": "Folien werden geladen" }));
    loadBriefingLib().then(function () {
      if (S.deckId !== id || !S.sess) return;
      S.deckCtl = window.PortalBriefing.mount(app, { id: id, token: S.sess.token, api: api, onExit: leaveBriefing, onRelogin: function () { dropSession("Bitte melde dich neu an."); } });
      if (window.KFZurueck) window.KFZurueck.push(leaveBriefingCore);
    }, function () { if (S.deckId === id) { app.replaceChildren(h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Die Folien-Ansicht konnte nicht geladen werden (keine Verbindung?)." }), h("div", { style: "margin-top:12px" }, h("button", { class: "btn small", text: "Zurück", onclick: leaveBriefing })))); } });
  }
  function briefingDenied() {
    deckStop(); app.className = "";
    app.replaceChildren(h("div", { class: "glass empty", style: "margin-top:20vh" }, h("p", { text: "Kein Zugriff." }), h("div", { style: "margin-top:12px" }, h("button", { class: "btn small", text: "Zum Portal", onclick: function () { try { history.pushState(null, "", location.pathname + location.search); } catch (e) { location.hash = ""; } render(); } }))));
  }
  function tabFromHash() { if (location.hash === "#/briefings" && S.sess && S.sess.rolle === "lehrer" && S.tab !== "briefings") { S.tab = "briefings"; loadBriefings(); } }
  window.addEventListener("hashchange", function () { tabFromHash(); if (S.sess) render(); });
  function loadBriefings() {
    if (!S.sess || S.brLoading) return;
    S.brLoading = true; S.brErr = ""; if (S.tab === "briefings" && !briefingId()) render();
    api({ action: "briefing_list", token: S.sess.token }).then(function (r) {
      S.brLoading = false;
      if (r.ok) S.br = r; else if (r.relogin) return dropSession("Bitte melde dich neu an."); else S.brErr = r.error === "unbekannte Aktion" ? "Das Backend kennt Briefings noch nicht (neue Code.gs-Version fehlt, siehe DEPLOY-briefing.md)." : (r.error || "Konnte nicht geladen werden.");
      if (S.tab === "briefings" && !briefingId()) render();
    });
  }
  function brLabel(b) {
    var m;
    if (b.typ === "weekly") { m = /^(\d{4})-W(\d{2})$/.exec(b.periodKey); return "Wochenbriefing · KW " + (m ? +m[2] + " / " + m[1] : b.periodKey); }
    m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b.periodKey);
    return (b.typ === "afternoon" ? "Nachmittagsbriefing · " : "Tagesbriefing · ") + (m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }) : b.periodKey);
  }
  function aufgabenView() { return window.PortalAufgaben ? window.PortalAufgaben.view(h, { api: api, token: function () { return S.sess.token; }, render: function () { if (S.tab === "briefings" && !briefingId()) render(); }, relogin: function () { dropSession("Bitte melde dich neu an."); } }) : null; }
  function teacherBriefings() { return h("div", {}, aufgabenView(), teacherBriefingsList()); }
  function teacherBriefingsList() {
    if (!S.br) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: S.brErr || "Lade …" }), S.brErr ? h("div", { style: "margin-top:12px" }, h("button", { class: "btn small", text: "Erneut versuchen", onclick: loadBriefings })) : null);
    var list = S.br.briefings || [], now = Date.now();
    return h("div", {},
      h("p", { class: "note", text: "Briefings als Lernfolien. Die Folien löschen sich 60 Minuten nach dem ersten Öffnen; nie geöffnete verfallen nach 7 (Tag/Nachmittag) bzw. 14 (Woche) Tagen. Ein Klick öffnet das Briefing und startet die Uhr." }),
      h("div", { class: "list" }, list.map(function (b) {
        var st = b.status === "geoeffnet" ? "geöffnet · noch " + (b.minLeft != null ? b.minLeft : "?") + " Min." : "neu · nicht geöffnet · verfällt " + new Date(b.loeschenAb).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
        return h("a", { class: "card glass", href: "#/briefing/" + b.id },
          h("div", { class: "ico " + (b.typ === "weekly" ? "informatik" : "mathe"), text: b.typ === "weekly" ? "🗂️" : b.typ === "afternoon" ? "🌤️" : "🗓️", "aria-hidden": "true" }),
          h("div", {}, h("div", { class: "t", text: brLabel(b) }), h("div", { class: "s", text: st }), h("div", { class: "tags" }, h("span", { class: "tag" + (b.status === "neu" ? " test" : ""), text: b.status === "neu" ? "Neu" : "Offen" }))),
          h("div", { class: "chev", text: "›", "aria-hidden": "true" }));
      })), !list.length ? h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Keine aktiven Briefings. Das nächste erscheint mit dem nächsten Tages-, Nachmittags- oder Wochenbriefing." })) : null,
      h("div", { style: "margin-top:12px" }, h("button", { class: "btn ghost small", text: "↻ Aktualisieren", onclick: loadBriefings })));
  }

  /* ---------- Schülersicht (12.11.2026, Paulius t81u) ----------
     Lehrkraft sieht die Schüler-Startseite GENAU wie ein bestimmter Schüler – ohne dessen Login/Token. Nur lesen:
     Sichtbarkeit wie im Backend (seiten_: Seite aktiv · Klasse passt oder „*“ · Freigabe @benutzer vor Klassen-Freigabe vor „Standard sichtbar“, abgelaufene Freigaben = aus),
     Daten aus admin_uebersicht (Konten, Freigaben), admin_fortschritt (Fortschritt) und admin_luecken (Lücken 10a). Karten öffnen die Lehrer-Vorschau (?vorschau, Tests mit
     &gruppe= der letzten Abgabe). Nichts wird an das Backend geschrieben, kein Schüler-Speicher (localStorage) wird gelesen oder geändert, keine Melde-Aufrufe. */
  function svKonten() { return ((S.admin && S.admin.konten) || []).filter(function (k) { return k.rolle !== "lehrer" && k.rolle !== "test" && !/^test[._]/i.test(k.benutzer) && k.aktiv !== false && k.klasse; }); }
  function svFrei(s, k) {
    var now = Date.now(), f, fu; ((S.admin && S.admin.freigaben) || []).forEach(function (x) {
      var kk = String(x.klasse || "").toLowerCase(), ok = !!x.aktiv && !(x.bis && now > x.bis); if (x.seite !== s.key) return;
      if (kk === "@" + String(k.benutzer).toLowerCase()) fu = ok; else if (kk === String(k.klasse).toLowerCase()) f = ok; });
    return fu !== undefined ? fu : (f !== undefined ? f : !!s.standardSichtbar);
  }
  function svSeiten() {
    var k = S.sv, kl = String(k.klasse).toLowerCase();
    return S.seiten.filter(function (s) { var l = (s.klassen || []).map(function (x) { return String(x).toLowerCase(); }); return (l.indexOf(kl) >= 0 || l.indexOf("*") >= 0) && svFrei(s, k); }).filter(kopSichtbar);
  }
  function svZelle(key) {   // Fortschritt des Schülers auf einer Seite (wie Dashboard: gesamt/ergebnis, sonst Ø der Themen)
    var d = S.dash, z = d && d.zellen && d.zellen[S.sv.benutzer]; if (!z) return null;
    var g = z[key + "|gesamt"] || z[key + "|ergebnis"]; if (g) return { pct: g.status === "fertig" && g.pct == null ? 100 : g.pct, note: g.note, gruppe: g.gruppe || "", test: !!z[key + "|ergebnis"] };
    var ps = []; (d.themen || []).forEach(function (t) { var c = z[key + "|" + t.thema]; if (t.seite === key && c && c.pct != null) ps.push(c.pct); });
    return ps.length ? { pct: ps.reduce(function (a, b) { return a + b; }, 0) / ps.length } : null;
  }
  function svCard(s, vor) {
    var f = fachKey(s.fach), isTest = s.art === "test", a = ART[s.art] || ART.material, z = svZelle(s.key);
    var href = okFolder(s.ordner) ? SITE_ROOT + s.ordner + "/" + (vor ? "?vorschau" + (isTest && z && /^[A-E]$/.test(z.gruppe) ? "&gruppe=" + z.gruppe : "") : "") : "#";
    var tags = h("div", { class: "tags" }, h("span", { class: "tag" + (isTest ? " test" : ""), text: a[0] }), /* KM-69: Tag „eigener Login“ entfällt (Portal-Sitzung gilt überall). */       isDuplikatVersteckt(s) && h("span", { class: "tag test", text: dupText(s) }),
      z && z.pct != null ? h("span", { class: "tag sv-pc", title: "Fortschritt laut Dashboard (nur für dich sichtbar)", text: "📊 " + Math.round(z.pct) + " %" + (z.note ? " · Note " + z.note : "") }) : null);
    return h("a", { class: "card glass", href: href, target: "_blank", rel: "noopener" },
      h("div", { class: "ico " + (isTest ? "test" : f), text: a[1], "aria-hidden": "true" }),
      h("div", {}, h("div", { class: "t", text: s.titel }), s.untertitel && h("div", { class: "s", text: s.untertitel }), tags),
      h("div", { class: "chev", text: "›", "aria-hidden": "true" }));
  }
  function svStart(k) {
    S.sv = { benutzer: k.benutzer, name: k.name || k.benutzer, klasse: k.klasse }; S.thema = ""; S.svStufe = 0;
    if (!S.dash) loadDash(false);
    if (String(k.klasse).toLowerCase() === "10a" && !S.svLk) { S.svLk = { busy: true }; api({ action: "admin_luecken", token: S.sess.token }).then(function (r) { S.svLk = r && r.ok ? r : { err: true }; if (S.sv) render(); }); }
    render(); try { window.scrollTo(0, 0); } catch (e) {}
  }
  function svBeenden() { S.sv = null; S.thema = ""; S.tab = "schueler"; render(); try { window.scrollTo(0, 0); } catch (e) {} }
  function svVorname() { return String(S.sv.name || "").split(/\s+/)[0] || S.sv.benutzer; }
  function schuelersichtView() {
    var k = S.sv, all = svSeiten(), out = [];
    var mitKl = svKonten().filter(function (x) { return x.klasse === k.klasse; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    out.push(h("div", { class: "sv-banner", role: "status" },
      h("div", { class: "sv-bt" }, h("b", { text: "👁 Schülersicht: " + svVorname() + " – nur Ansicht" }), h("span", { class: "muted", text: "Klasse " + k.klasse + " · so sieht die Startseite für dieses Konto aus. Nichts wird gespeichert oder gesendet." })),
      h("div", { class: "sv-act" }, mitKl.length > 1 ? wahlSel("Schüler", "wsel-sv", mitKl.map(function (x) { return [x.benutzer, x.name || x.benutzer]; }), k.benutzer, function (u) { var n = mitKl.filter(function (x) { return x.benutzer === u; })[0]; if (n) svStart(n); }) : null,
        h("button", { class: "btn small", type: "button", text: "Beenden", onclick: svBeenden }))));
    /* „Meine Vorbereitung“: Fortschritt + Lücken dieses Schülers (Lehrer-Info aus Dashboard/Lücken – im echten Portal sieht der Schüler das in den jeweiligen Seiten) */
    var d = S.dash, info = [];
    if (d && d.zellen) {
      var ps = all.filter(function (s) { return s.art !== "test"; }).map(function (s) { var z = svZelle(s.key); return z && z.pct != null ? z.pct : null; }).filter(function (x) { return x !== null; });
      info.push(h("div", { class: "sv-kpi" }, h("b", { text: ps.length ? Math.round(ps.reduce(function (a, b) { return a + b; }, 0) / ps.length) + " %" : "–" }), h("span", { text: "Ø Fortschritt auf " + ps.length + (ps.length === 1 ? " genutzter Lernseite" : " genutzten Lernseiten") })));
    } else info.push(h("div", { class: "sv-kpi" }, h("b", { text: "…" }), h("span", { text: S.dashErr || "Fortschritt wird geladen" })));
    if (S.svLk && S.svLk.schueler && String(k.klasse).toLowerCase() === "10a") {
      var me = S.svLk.schueler.filter(function (x) { return x.benutzer === k.benutzer; })[0], T = {}; (S.svLk.themen || []).forEach(function (t) { T[t.id] = t.titel; });
      var off = me ? Object.keys(me.zellen || {}).filter(function (t) { return me.zellen[t].status === "offen"; }).sort(function (a, b) { return (me.zellen[a].rang || 99) - (me.zellen[b].rang || 99); }) : [];
      info.push(h("div", { class: "sv-kpi" }, h("b", { text: String(off.length) }), h("span", { text: off.length ? "offene Lücken: " + off.slice(0, 4).map(function (t) { return T[t] || t; }).join(", ") : "keine offene Lücke" })));
      if (me && window.PortalLuecken && window.PortalLuecken.state) { window.PortalLuecken.state.d = window.PortalLuecken.state.d || S.svLk;
        info.push(h("button", { class: "btn ghost small", type: "button", text: "🕸️ Spinnennetz", onclick: function () { window.PortalLuecken._detail(h, k.benutzer); } })); }
    }
    out.push(h("details", { class: "glass sv-info", open: true }, h("summary", { text: "📊 Meine Vorbereitung (Lehrer-Info)" }), h("div", { class: "sv-kpis" }, info)));
    if (window.KFAbenteuer && KFAbenteuer.modusLeiste) {
      try { out.push(KFAbenteuer.modusLeiste({ vorschau: true, onModeChange: render })); } catch (e) {}
    }
    if (window.KFAbenteuer && KFAbenteuer.istAbenteuerModus && KFAbenteuer.istAbenteuerModus({ vorschau: true }) && KFAbenteuer.portalAnsicht) {
      var openSvAb = function (s) {
        if (!s || !okFolder(s.ordner)) return;
        if (S.gates && S.gates[s.ordner]) { try { localStorage.setItem(gateKeyName(s.ordner), S.gates[s.ordner]); } catch (e) {} }
        var vor = !!VORSCHAU_ART[s.art];
        location.href = SITE_ROOT + s.ordner + "/" + (vor ? "?vorschau" : "");
      };
      try { out.push(KFAbenteuer.portalAnsicht({ vorschau: true, seiten: all, klasse: k.klasse, openSite: openSvAb })); } catch (e) {}
      out.push(h("details", { class: "glass kfab-alle-themen" },
        h("summary", { text: "📘 Alle Themen & Lernseiten anzeigen (klassische Liste) ▾" }),
        stufenMenu(all, k.klasse, function () { return S.svStufe; }, function (n) { S.svStufe = n; })));
    } else {
      out.push(stufenMenu(all, k.klasse, function () { return S.svStufe; }, function (n) { S.svStufe = n; }));
    }
    return out;
  }
  function teacherSchuelersicht() {
    if (!S.admin) { loadAdminOnce(); return h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Konten werden geladen …" })); }
    var ks = svKonten().filter(function (x) { return !S.schulform || (isGymKl(x.klasse) ? "gym" : "sek") === S.schulform; });
    var kls = {}; ks.forEach(function (x) { kls[x.klasse] = 1; });
    var namen = Object.keys(kls).sort(klSort); if (S.svKlasse && !kls[S.svKlasse]) S.svKlasse = "";
    var inK = ks.filter(function (x) { return x.klasse === S.svKlasse; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    return h("div", { class: "svwahl" },
      wahlLeiste(bereichSel(), wahlSel("Klasse", "wsel-svkl", [["", "Klasse wählen …"]].concat(namen.map(function (x) { return [x, x]; })), S.svKlasse || "", function (v) { S.svKlasse = v; render(); }),
        S.svKlasse ? wahlSel("Schüler", "wsel-sv", [["", "Schüler wählen …"]].concat(inK.map(function (x) { return [x.benutzer, x.name || x.benutzer]; })), "", function (u) { var n = inK.filter(function (x) { return x.benutzer === u; })[0]; if (n) svStart(n); }) : null),
      h("p", { class: "note", text: "Zeigt die Portal-Startseite genau so, wie dieses Konto sie sieht (sichtbare Seiten, Freigaben, Hausaufgaben, Meine Lücken/Prüfungsfit). Kein Login als Schüler, nichts wird gespeichert oder gesendet. Karten öffnen die Lehrer-Vorschau." }));
  }
  var adminLaedt = false;
  function loadAdminOnce() { if (adminLaedt) return; adminLaedt = true; api({ action: "admin_uebersicht", token: S.sess.token }).then(function (r) { adminLaedt = false; if (r.ok) { S.admin = r; render(); } else if (r.relogin) dropSession("Bitte melde dich neu an."); }); }

  /* ---------- Lehrer ---------- */
  function teacherTabs() {
    var onSelect = function (tid) {
      S.tab = tid;
      if (tid === "freigaben" || tid === "konten") loadAdmin();
      if (tid === "dash") { loadDash(false); loadRadar(false); }
      if (tid === "fristen") { loadToolkitMeta(false); loadFristStatus(true); }
      if (tid === "ka") { loadAdminOnce(); loadFolienStand(); }
      if (tid === "schueler") { loadAdminOnce(); loadDash(false); }
      if (tid === "wuensche" && window.PortalWuensche) window.PortalWuensche.reset();
      if (tid === "luecken" && window.PortalLuecken) window.PortalLuecken.reset();
      if (tid === "eltern" && window.PortalEltern) window.PortalEltern.reset();
      if (tid === "meldungen" && window.PortalMeldungen && window.PortalMeldungen.reset) window.PortalMeldungen.reset();
      if (tid === "fragen" && window.PortalFragen) window.PortalFragen.reset();
      if (tid === "briefings") { loadBriefings(); if (window.PortalAufgaben) window.PortalAufgaben.reset(); }
      render();
    };
    var navEl = window.LehrerToolkit ? window.LehrerToolkit.navBar(h, S.tab, onSelect) : h("div", {});
    var body = h("div", {});
    if (S.tab === "menue") body = teacherMenu();
    else if (S.tab === "ka") body = (istLehrkraftOhneSv() && window.KFKAGenerator) ? window.KFKAGenerator.view(h, { istLehrkraft: istLehrkraftOhneSv, klassen: klassenNamen(), folienStand: function () { return S.folienStand; }, render: render }) : h("p", { text: "Nur für Lehrkräfte." });
    else if (S.tab === "ha") body = teacherHA();
    else if (S.tab === "fristen") body = window.LehrerToolkit ? window.LehrerToolkit.fristenView(h, tkCtx(S.klasse)) : h("p", { text: "Toolkit fehlt." });
    else if (S.tab === "freigaben") body = teacherFreigaben();
    else if (S.tab === "konten") body = teacherKonten();
    else if (S.tab === "briefings") body = teacherBriefings();
    else if (S.tab === "schueler") body = teacherSchuelersicht();
    else if (S.tab === "wuensche") body = window.PortalWuensche ? window.PortalWuensche.view(h, wunschCtx()) : h("p", { text: "Wünsche-Modul fehlt." });
    else if (S.tab === "luecken") body = window.PortalLuecken ? window.PortalLuecken.view(h, { api: api, token: function () { return S.sess && S.sess.token; } }, render) : h("p", { text: "Lücken-Modul fehlt." });
    else if (S.tab === "eltern") body = window.PortalEltern ? window.PortalEltern.view(h, render, { token: function () { return S.sess && S.sess.token; }, schulform: function () { return S.schulform; } }) : h("p", { text: "Eltern-Modul fehlt." });
    else if (S.tab === "fragen") body = window.PortalFragen ? window.PortalFragen.view(h, render, { api: api, token: function () { return S.sess && S.sess.token; }, sess: function () { return S.sess; }, admin: function () { return S.admin; }, relogin: function () { dropSession("Bitte melde dich neu an."); } }) : h("p", { text: "Fragen-Modul fehlt." });
    else if (S.tab === "meldungen") body = window.PortalMeldungen ? window.PortalMeldungen.view(h, render, { api: api, token: function () { return S.sess && S.sess.token; }, sess: function () { return S.sess; } }) : h("p", { text: "Meldungen-Modul fehlt." });
    else body = teacherDash();
    return h("div", {}, navEl, body);
  }
  function klSort(a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); }
  function klassenNamen() {
    var ks = (S.admin && Object.keys(S.admin.klassen)) || []; var seen = {}; ks.forEach(function (k) { seen[k] = 1; });
    S.seiten.forEach(function (s) { (s.klassen || []).forEach(function (k) { if (k && k !== "*") seen[k] = 1; }); });
    return Object.keys(seen).filter(function (k) { return !S.schulform || (isGymKl(k) ? "gym" : "sek") === S.schulform; }).sort(klSort);
  }
  /* 12.11.2026 (Paulius: „lieber alles als Drop-down-Liste“): Bereich · Fach · Klasse als EINE kompakte Zeile nativer <select>.
     Gleiche Zustände/Logik wie vorher (sfSet, fwSet, S.klasse bzw. S.dashKlasse); sessionStorage-Schlüssel und Hash-Routen unverändert. */
  function wahlSel(lab, cls, opts, cur, onpick, dis) {
    var sel = h("select", { class: "wsel " + cls, "aria-label": lab, disabled: dis ? true : null });
    opts.forEach(function (o) { var op = h("option", { value: o[0], text: o[1] }); if (o[0] === cur) op.selected = true; sel.appendChild(op); });
    sel.value = cur; sel.addEventListener("change", function () { onpick(sel.value); });
    return h("label", { class: "wahl-f f-" + cls }, h("span", { class: "wahl-l", text: lab }), sel);
  }
  function wahlLeiste() { return h("div", { class: "wahl", role: "group", "aria-label": "Auswahl" }, Array.prototype.slice.call(arguments)); }
  function bereichSel() {
    return wahlSel("Bereich", "wsel-sf", [["sek", "🏫 Sekundarschule"], ["gym", "🎓 Gymnasium"]], S.schulform, function (v) {
      if (!v || v === S.schulform) return;
      sfSet(v); fwSet(""); S.klasse = ""; S.dashKlasse = ""; S.dashSeite = ""; S.dashThema = ""; S.dashFach = ""; S.fthema = ""; render(); kopPruefen(); loadFolienStand(); try { window.scrollTo(0, 0); } catch (e) {} });
  }
  function fachSel(keys, onpick) {
    return wahlSel("Fach", "wsel-fach", keys.map(function (k) { return [k, FWAHL[k][1] + " " + FWAHL[k][0]]; }), S.fach, onpick || function (v) { if (v === S.fach) return; fwSet(v); S.klasse = ""; render(); try { window.scrollTo(0, 0); } catch (e) {} }, keys.length < 2);
  }
  function klasseSel(names, cur, onpick) { return wahlSel("Klasse", "wsel-kl", [["", "Alle Klassen"]].concat(names.map(function (k) { return [k, k]; })), cur || "", onpick); }
  function schulformWahl() {
    var n = { gym: 0, sek: 0 }, kl = { gym: {}, sek: {} };
    S.seiten.forEach(function (s) { formsOfPage(s).forEach(function (f) { n[f]++; (s.klassen || []).forEach(function (k) { if (k && k !== "*" && (isGymKl(k) ? "gym" : "sek") === f) kl[f][k] = 1; }); }); });
    var srt = function (o) { return Object.keys(o).sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); }).join(", "); };
    var opt = function (f, ico, t) { return h("a", { class: "card glass sfw", href: "#", "data-sf": f, onclick: function (e) { e.preventDefault(); sfSet(f); fwSet(""); S.tab = "menue"; S.klasse = ""; S.dashKlasse = ""; S.dashSeite = ""; render(); kopPruefen(); loadFolienStand(); } },
      h("div", { class: "ico " + (f === "gym" ? "mathe" : "informatik"), text: ico, "aria-hidden": "true" }),
      h("div", {}, h("div", { class: "t", text: t }), h("div", { class: "s", text: (srt(kl[f]) ? "Klassen " + srt(kl[f]) + " · " : "") + n[f] + " Seiten" })),
      h("div", { class: "chev", text: "›", "aria-hidden": "true" })); };
    return h("div", { class: "sfwahl" }, h("h2", { text: "Welcher Bereich?" }), h("div", { class: "list" }, opt("gym", "🎓", "Gymnasium"), opt("sek", "🏫", "Sekundarschule")),
      h("p", { class: "note", text: "Die Auswahl gilt, bis du dich abmeldest oder den Tab schließt. Wechseln geht jederzeit oben über die Auswahlliste „Bereich“." }));
  }

  function inForm(s) { return !S.schulform || inFormOf(s, S.schulform); }
  /* ---------- Lehrer-Seiten: Bereich → Fach → Themen → Theorie/Folien, Missionen bzw. Selbstarbeit, Hausaufgaben, Tests (09.11.2026, t18u) ---------- */
  function rolleT(s) {
    if (window.KFMenue) { var kt = KFMenue.typ(s, { ha: isHA(s) }); return [KFMenue.TY[kt].rank, KFMenue.kopfText(kt, fachWahlOf(s))]; }   // KM-112: gleiche Typen/Reihenfolge wie im Schülermenü
    if (s.art === "test") return [4, "📝 Tests (Schüler sehen sie nur nach Freigabe)"];
    if (isHA(s)) return [3, "🏠 Hausaufgaben"];
    if (s.art === "material" || s.art === "folien") return [0, "🎞️ Theorie & Folien"];
    if (s.art === "mission") return [1, "🚀 Missionen"];
    if (s.art === "selbstlernen" || s.art === "karten") return [2, fachWahlOf(s) === "informatik" ? "🧠 Üben" : "🧠 Selbstarbeit & Üben"];
    return [5, "🧮 Weiteres"];
  }
  function themaOfT(s) { var hp = hauptOf(s); return hp ? ["haupt", "Meine Lücken & Prüfungsfit", "🎯", null] : themaOf(s); }
  function themenT(list) {
    var by = {}, out = [], splitInf = istLehrkraftOhneSv() && S.fach === "informatik";
    list.forEach(function (s) { var t = themaOfT(s), ie = splitInf ? infEmpf(s) : null, grp = ie ? ie.grp : "", k = splitInf && grp ? (t[0] + "|jg" + grp) : t[0];
      if (!by[k]) { by[k] = { id: k, titel: t[1], ico: t[2], sort: 1e9, seiten: [], infGrp: grp }; out.push(by[k]); }
      by[k].seiten.push(s); if (s.art !== "test" && !isHA(s)) by[k].sort = Math.min(by[k].sort, +s.sort || 0); });
    out.forEach(function (t) { if (t.sort === 1e9) t.sort = Math.min.apply(null, t.seiten.map(function (s) { return +s.sort || 0; })) + 1000;
      t.seiten.sort(function (a, b) { return (rolleT(a)[0] - rolleT(b)[0]) || ((+a.sort || 0) - (+b.sort || 0)); }); });
    var spaet = function (t) { return t.id === "werkzeuge" ? 2 : t.id === "haupt" ? 1 : 0; };
    out.sort(function (a, b) { return (spaet(a) - spaet(b)) || (a.sort - b.sort); });
    return out;
  }
  function seitenForm() { return S.seiten.filter(inForm); }
  function faecherForm() { var f = {}; seitenForm().forEach(function (s) { f[fachWahlOf(s)] = (f[fachWahlOf(s)] || 0) + 1; }); return f; }
  var FACH_ORD = ["mathe", "informatik", "weiteres"];
  function oeffneThemaT(id) { S.lthema = id; render(); try { window.scrollTo(0, 0); } catch (e) {} if (window.KFZurueck) window.KFZurueck.push(function () { S.lthema = ""; render(); }); }
  function schliesseThemaT() { if (window.KFZurueck) { try { window.KFZurueck.pop(); } catch (e) {} } S.lthema = ""; render(); }
  function themaKarteT(t) {
    var n = {}; t.seiten.forEach(function (s) { var r = rolleT(s); n[r[0]] = n[r[0]] || [r[1], 0]; n[r[0]][1]++; });
    var kl = {}; t.seiten.forEach(function (s) { (s.klassen || []).forEach(function (x) { if (isBereichKl(x)) kl[x] = 1; }); });
    var parts = Object.keys(n).sort().map(function (k) { var lab = n[k][0].replace(/^\S+\s/, "").replace(/\s*\(.*\)$/, ""); return n[k][1] + " " + lab; });
    var kk = h("a", { class: "card glass themacard", href: "#", "data-lthema": t.id, onclick: function (e) { e.preventDefault(); oeffneThemaT(t.id); } },
      h("div", { class: "ico " + (S.fach === "informatik" ? "informatik" : S.fach === "mathe" ? "mathe" : "klasse"), text: t.ico, "aria-hidden": "true" }),
      h("div", {}, h("div", { class: "t", text: t.titel }), h("div", { class: "s", text: parts.join(" · ") }),
        h("div", { class: "tags" }, Object.keys(kl).sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); }).map(function (x) { return h("span", { class: "tag", text: x }); }),
          (istLehrkraftOhneSv() && t.infGrp && t.seiten[0] ? infBadgesEl(t.seiten[0]) : null), t.seiten.some(isHA) ? h("span", { class: "tag ha-badge", text: "🏠 HA" }) : null, t.seiten.some(function (s) { return s.art === "test"; }) ? h("span", { class: "tag test", text: "📝 Test" }) : null), folienChipsEl(t.seiten)),
      h("div", { class: "chev", text: "›", "aria-hidden": "true" }));
    return window.KFMenue ? KFMenue.thema(kk, t.seiten.map(function (s) { return Object.assign({}, s, { __ha: isHA(s) }); }), { zaehl: true }) : kk;
  }
  function teacherMenu() {
    var f = faecherForm(), keys = Object.keys(f);
    if (S.fach && !f[S.fach]) fwSet("");
    keys = FACH_ORD.filter(function (k) { return f[k]; });
    if (!S.fach && keys.length) fwSet(keys[0]);   // 12.11.2026: keine Fach-Karten mehr – erstes Fach vorgewählt, Wechsel über die Liste „Fach“
    if (!S.fach) return h("div", {}, wahlLeiste(bereichSel()), h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Keine Seiten in diesem Bereich." })));
    var inF = seitenForm().filter(function (s) { return fachWahlOf(s) === S.fach; });
    var kls = {}; inF.forEach(function (s) { (s.klassen || []).forEach(function (k) { if (isBereichKl(k)) kls[k] = 1; }); });
    if (S.klasse && !kls[S.klasse]) S.klasse = "";
    var list = inF.filter(function (s) { return !S.klasse || (s.klassen || []).indexOf(S.klasse) >= 0; });
    var kchips = klasseSel(Object.keys(kls).sort(klSort), S.klasse, function (k) { S.klasse = k; S.lthema = ""; render(); });
    var t1ok = hatTeil1(list);
    var themen = themenT(list.filter(function (s) { return !isWerkzeug(s) && !isTeil1(s) && !isProbepruefung(s) && !(t1ok && hauptOf(s) === "pruefungsfit"); }));
    themen.forEach(function (t) { if (t.id === "haupt" && t.seiten.every(function (s) { return hauptOf(s) === "luecken"; })) t.titel = "Meine Lücken"; });
    var t1 = teil1Thema(list, true);
    var offen = S.lthema && themen.concat(t1 ? [t1] : []).filter(function (t) { return t.id === S.lthema; })[0];
    if (S.lthema && !offen) S.lthema = "";
    var box = h("div", { class: "lmenu" }, wahlLeiste(bereichSel(), fachSel(keys), kchips));
    if (offen) {
      box.appendChild(h("div", { class: "thema-kopf" }, h("button", { class: "btn ghost small", text: "‹ Alle Themen", onclick: schliesseThemaT }), h("h2", { class: "thema-titel", text: offen.ico + " " + offen.titel })));
      var grp = {}, ord = [], hm = {}; haListe(offen.seiten).forEach(function (x) { hm[x.s.key] = x; });
      offen.seiten.forEach(function (s) { var r = rolleT(s)[1]; if (!grp[r]) { grp[r] = []; ord.push(r); } grp[r].push(s); });
      ord.forEach(function (r) { var items = grp[r]; if (/Hausaufgaben/.test(r)) items = haListe(items).map(function (x) { return x.s; });
        box.appendChild(h("h2", { class: "rolle", text: r })); box.appendChild(h("div", { class: "list" }, items.map(function (s) { return hm[s.key] ? haKarte(hm[s.key]) : card(s); }))); });
      if (window.KFMenue) { KFMenue.koepfe(box); KFMenue.teilHinweise(box); KFMenue.themenIcons(box); }
      /* 29.11.2026: Merkkarten sind ein Werkzeug (Hauptmenü), nicht mehr im Thema wiederholt. */
      return box;
    }
    /* KM-163: 1. Unterrichtsthemen (Lehrplan-Reihenfolge) → 2. Klassenarbeiten, Vorbereitung & Prüfung (inkl. bisheriger Block „Prüfungsvorbereitung“) → Werkzeuge → 3. Extras & Spiele */
    var kmG = { 1: [], 2: [], 3: [] }; themen.forEach(function (t) { kmG[km163Gruppe(t)].push(t); });
    var kmT1 = km163SortThemen(kmG[1]);
    if (!themen.length || kmT1.length) box.appendChild(h("h2", { text: "Themen · " + FWAHL[S.fach][0] + (S.klasse ? " · Klasse " + S.klasse : "") }));   // KM-163: keine leere Themen-Überschrift, wenn nur Prüfungs-/Extra-Kacheln da sind
    if (!themen.length) box.appendChild(h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Keine Seiten für diese Auswahl." })));

    else if (istLehrkraftOhneSv() && S.fach === "informatik") {
      var byG = {};
      kmT1.forEach(function (t) { var g = t.infGrp || "x"; (byG[g] = byG[g] || []).push(t); });
      Object.keys(byG).sort(function (a, b) { return ((INF_GRP_META[a] && INF_GRP_META[a].ord) || 99) - ((INF_GRP_META[b] && INF_GRP_META[b].ord) || 99); }).forEach(function (g) {
        var meta = INF_GRP_META[g] || INF_GRP_META.x;
        box.appendChild(h("div", { class: "jg-trenner " + meta.cls, "data-jg-trenner": g },
          h("span", { class: "jg-trenner-t", text: meta.titel }),
          meta.badge ? h("span", { class: "tag jg-empf " + meta.cls, text: meta.badge }) : null));
        box.appendChild(h("div", { class: "list" }, byG[g].map(themaKarteT)));
      });
    } else box.appendChild(h("div", { class: "list" }, kmT1.map(themaKarteT)));
    var kmPv = pruefVorbKarten(list, true), kmP2 = km163SortThemen(kmG[2]);
    if (kmP2.length || kmPv) {
      box.appendChild(h("h2", { text: KM163_TITEL[2] }));
      if (kmP2.length) box.appendChild(h("div", { class: "list" }, kmP2.map(themaKarteT)));
      if (kmPv) box.appendChild(kmPv);
    }
    werkzeugBlock(list).forEach(function (x) { box.appendChild(x); });
    if (kmG[3].length) { box.appendChild(h("h2", { text: KM163_TITEL[3] })); box.appendChild(h("div", { class: "list" }, km163SortThemen(kmG[3]).map(themaKarteT))); }
    if (window.KFMenue) KFMenue.themenIcons(box);   // KM-112 Runde 1
    if (window.KFMenue && KFMenue.suche) KFMenue.suche(box);
    box.appendChild(h("p", { class: "note", text: "Tests und Hausaufgaben stehen im jeweiligen Thema. Alle Hausaufgaben auf einen Blick: Tab „Hausaufgaben“; Tests freischalten: Tab „Freigaben“." }));
    return box;
  }
  function groupsTeacher(list) {   // Lehrer sehen Tests immer, gekennzeichnet
    var box = groups(list.filter(function (s) { return s.art !== "test"; })), tests = list.filter(function (s) { return s.art === "test"; });
    if (tests.length) { box.appendChild(h("h2", { text: "Tests (Schüler sehen sie nur nach Freigabe)" })); box.appendChild(h("div", { class: "list" }, tests.map(card))); }
    return box;
  }
  function loadAdmin() { api({ action: "admin_uebersicht", token: S.sess.token }).then(function (r) { if (r.ok) { S.admin = r; render(); } else if (r.relogin) dropSession("Bitte melde dich neu an."); }); }
  /* ---------- Freigaben: Fach → Thema → Test (10.11.2026, t35u) ----------
     Nur Darstellung/Gruppierung: Schalter, API-Aufruf admin_freigabe (seite, klasse, aktiv, bis) und Werte unverändert.
     Fach = kf_lehrer_fach (wie Tab „Seiten“), Thema aus Titel/Untertitel (THEMEN), sonst „Ohne Thema“.
     Datum: nur wenn im Titel/Untertitel ein Datum steht (z. B. 11.11.) – nichts erfinden. Einzel-Freigaben (@benutzer) unter dem Test, eingeklappt. */
  function testDatum(s) {
    var m = /(^|[^\d])(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?!\d)/.exec((s.titel || "") + " · " + (s.untertitel || ""));
    if (!m) return "";
    var d = +m[2], mo = +m[3]; if (d < 1 || d > 31 || mo < 1 || mo > 12) return "";
    return (d < 10 ? "0" : "") + d + "." + (mo < 10 ? "0" : "") + mo + "." + (m[4] ? (m[4].length === 2 ? "20" + m[4] : m[4]) : "");
  }
  function freigThema(s) { var t = themaOf(s); return t[3] ? { id: t[0], titel: t[1], ico: t[2], ord: THEMEN.indexOf(t) } : { id: "ohne", titel: "Ohne Thema", ico: "📄", ord: 1e6 }; }
  function freigSwitch(s, k, f, dauer, label) {
    var on = !!(f && f.aktiv && !(f.bis && Date.now() > f.bis));
    var sw = h("button", { class: "sw", role: "switch", "aria-checked": on ? "true" : "false", "aria-label": s.titel + " für " + label, onclick: function () {
      var want = sw.getAttribute("aria-checked") !== "true", bis = 0, d = dauer.value;
      if (want && d === "hour") bis = Date.now() + 3600e3; if (want && d === "day") { var e = new Date(); e.setHours(23, 59, 59, 0); bis = e.getTime(); }
      sw.setAttribute("aria-checked", want ? "true" : "false");
      api({ action: "admin_freigabe", token: S.sess.token, seite: s.key, klasse: k, aktiv: want, bis: bis }).then(function (r) { if (!r.ok) sw.setAttribute("aria-checked", want ? "false" : "true"); else loadAdmin(); });
    } });
    var nvEl = (window.LehrerToolkit && k && String(k).charAt(0) !== "@" && s.ordner) ? window.LehrerToolkit.niveauPickerEl(h, k, s.ordner, window.LehrerToolkit.getNiveau(S.niveauMap, k, s.ordner), function (st) { setNiveau(k, s.ordner, st); }) : null;
    return { on: on, row: h("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, h("div", { class: "grow" }, h("div", { class: "t", text: label }), !!(on && f.bis) && h("div", { class: "s", text: "bis " + new Date(f.bis).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) })), nvEl, sw) };
  }
  function freigTest(s, fr, einzel, dauer) {
    var dat = testDatum(s), nOn = 0;
    var g = h("div", { class: "ftest", "data-ftest": "1" }, h("div", { class: "ftest-hd" }, h("span", { class: "ftest-name", text: s.titel }), dat ? h("small", { class: "ftest-datum", text: dat }) : null,
      s.untertitel ? h("div", { class: "ftest-sub", text: s.untertitel }) : null));
    (s.klassen || []).forEach(function (k) { var x = freigSwitch(s, k, fr[s.key + "|" + k.toLowerCase()], dauer, "Klasse " + k); if (x.on) nOn++; g.appendChild(x.row); });
    var ez = einzel[s.key] || [];
    if (ez.length) {
      var nm = {}; (S.admin.konten || []).forEach(function (k) { nm[String(k.benutzer).toLowerCase()] = k.name || k.benutzer; });
      var aktivN = ez.filter(function (f) { return f.aktiv && !(f.bis && Date.now() > f.bis); }).length;
      var d = h("details", { class: "feinzel" }, h("summary", { text: "Einzel-Freigaben · " + ez.length + (ez.length === 1 ? " Person" : " Personen") + (aktivN ? " (" + aktivN + " an)" : "") }));
      ez.forEach(function (f) { var b = String(f.klasse).replace(/^@/, ""); d.appendChild(freigSwitch(s, f.klasse, f, dauer, nm[b.toLowerCase()] || b).row); });
      g.appendChild(d);
    }
    return { el: g, on: nOn };
  }
  function oeffneFThema(id) { S.fthema = S.fthema === id ? "" : id; render(); }
  function teacherFreigaben() {
    if (!S.admin) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Lade …" }));
    var dauer = h("select", { id: "dauer", "aria-label": "Dauer der Freigabe" }, h("option", { value: "0", text: "bis ich ausschalte" }), h("option", { value: "day", text: "nur heute" }), h("option", { value: "hour", text: "1 Stunde" }));
    if (S.dauerWahl) dauer.value = S.dauerWahl; dauer.addEventListener("change", function () { S.dauerWahl = dauer.value; });
    var box = h("div", { class: "freig" });
    var tests = S.admin.seiten.filter(function (s) { return s.art === "test" && inForm(s); });
    var fr = {}, einzel = {}; S.admin.freigaben.forEach(function (f) { var k = String(f.klasse || ""); if (k.charAt(0) === "@") (einzel[f.seite] = einzel[f.seite] || []).push(f); else fr[f.seite + "|" + k.toLowerCase()] = f; });
    var ff = {}; tests.forEach(function (s) { ff[fachWahlOf(s)] = (ff[fachWahlOf(s)] || 0) + 1; });
    var fk = ["mathe", "informatik", "weiteres"].filter(function (k) { return ff[k]; });
    if (!tests.length) { box.appendChild(h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Keine Test-Seiten vorhanden." }))); return box; }
    if (S.fach && !ff[S.fach]) { if (fk.length === 1) fwSet(fk[0]); else fwSet(""); }
    if (!S.fach) fwSet(fk[0]);   // 12.11.2026: keine Fach-Karten mehr – erstes Fach vorgewählt
    box.appendChild(wahlLeiste(bereichSel(), fachSel(fk, function (k) { if (S.fach !== k) { fwSet(k); S.fthema = ""; render(); } })));
    box.appendChild(h("div", { class: "row glass", style: "margin-top:8px;border-radius:18px" }, h("div", { class: "grow" }, h("div", { class: "t", text: "Dauer beim Einschalten" }), h("div", { class: "s", text: "Tests sind für Schüler standardmäßig unsichtbar." })), dauer));
    var by = {}, th = [];
    tests.filter(function (s) { return fachWahlOf(s) === S.fach; }).forEach(function (s) { var t = freigThema(s); if (!by[t.id]) { by[t.id] = t; t.tests = []; th.push(t); } by[t.id].tests.push(s); });
    th.sort(function (a, b) { return a.ord - b.ord; });
    th.forEach(function (t) { t.tests.sort(function (a, b) { return ((+a.sort || 0) - (+b.sort || 0)) || (a.titel < b.titel ? -1 : 1); }); });
    if (S.fthema && !by[S.fthema]) S.fthema = "";
    if (!S.fthema && th.length === 1) S.fthema = th[0].id;
    box.appendChild(h("h2", { text: "Themen · " + FWAHL[S.fach][0] }));
    th.forEach(function (t) {
      var open = S.fthema === t.id, items = t.tests.map(function (s) { return freigTest(s, fr, einzel, dauer); }), nOn = items.reduce(function (a, x) { return a + x.on; }, 0);
      var kl = {}; t.tests.forEach(function (s) { (s.klassen || []).forEach(function (x) { if (x && x !== "*") kl[x] = 1; }); });
      var g = h("div", { class: "group glass fthema" + (open ? " open" : ""), "data-fthema": t.id },
        h("button", { class: "fthema-hd", "aria-expanded": open ? "true" : "false", onclick: function () { oeffneFThema(t.id); } },
          h("span", { class: "fthema-ico", text: t.ico, "aria-hidden": "true" }),
          h("span", { class: "fthema-t" }, h("span", { class: "t", text: t.titel }), h("span", { class: "s", text: t.tests.length + (t.tests.length === 1 ? " Test" : " Tests") + (Object.keys(kl).length ? " · " + Object.keys(kl).sort().join(", ") : "") })),
          nOn ? h("span", { class: "tag ok", text: nOn + " frei" }) : null,
          h("span", { class: "chev", text: open ? "▾" : "›", "aria-hidden": "true" })));
      if (open) items.forEach(function (x) { g.appendChild(x.el); });
      box.appendChild(g);
    });
    return box;
  }
  /* KM-154 (23.12.2026): Pro-Schueler Hilfsmittel-/Nachteilsausgleich-Setting (strikt nur Lehrkraft/Superuser, nie in S.sv). */
  function loadNtaMap(force) {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token || S.ntaLoading) return;
    if (S.ntaLoaded && !force) return;
    S.ntaLoading = true;
    api({ action: "nta_get", token: S.sess.token }).then(function (r) {
      S.ntaLoading = false;
      if (r && r.ok) {
        S.ntaMap = (r.map && typeof r.map === "object") ? r.map : {};
        S.ntaLoaded = true;
        if (istLehrkraftOhneSv() && S.tab === "konten") render();
      }
    }).catch(function () { S.ntaLoading = false; });
  }
  function saveNta(benutzer, aktiv, beiTests) {
    if (!istLehrkraftOhneSv() || !S.sess || !S.sess.token) return;
    var key = String(benutzer || "").trim().toLowerCase();
    if (!key || S.ntaSaving[key]) return;
    var prev = S.ntaMap[key] ? { aktiv: !!S.ntaMap[key].aktiv, bei_tests: !!S.ntaMap[key].bei_tests } : null;
    S.ntaSaving[key] = true;
    if (aktiv) S.ntaMap[key] = { aktiv: true, bei_tests: !!beiTests, updated_at: Date.now() };
    else delete S.ntaMap[key];
    render();
    api({ action: "nta_set", token: S.sess.token, schueler_key: key, aktiv: !!aktiv, bei_tests: !!(aktiv && beiTests) }).then(function (r) {
      delete S.ntaSaving[key];
      if (r && r.ok && r.nta) {
        if (r.nta.aktiv) S.ntaMap[key] = { aktiv: true, bei_tests: !!r.nta.bei_tests, updated_at: r.nta.updated_at || Date.now() };
        else delete S.ntaMap[key];
      } else {
        if (prev) S.ntaMap[key] = prev; else delete S.ntaMap[key];
        if (r && r.relogin) dropSession("Bitte melde dich neu an.");
        else alert((r && r.error) || "Einstellung konnte nicht gespeichert werden.");
      }
      if (istLehrkraftOhneSv() && S.tab === "konten") render();
    }).catch(function () {
      delete S.ntaSaving[key];
      if (prev) S.ntaMap[key] = prev; else delete S.ntaMap[key];
      if (istLehrkraftOhneSv() && S.tab === "konten") render();
    });
  }
  function teacherKonten() {
    if (!istLehrkraftOhneSv()) return null;
    if (!S.admin) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Lade …" }));
    if (!S.ntaLoaded && !S.ntaLoading) loadNtaMap();
    var box = h("div", {}, h("p", { class: "note", text: "Widerrufen beendet alle angemeldeten Geräte einer Person (verlorenes Handy). Mit dem Code kann sie sich danach wieder anmelden. Über „Hilfsmittel (Nachteilsausgleich)“ schaltest du die einklappbare Werkzeugleiste pro Schüler frei – für andere Schüler unsichtbar." }));
    var by = {}; S.admin.konten.forEach(function (k) { if (k.rolle === "lehrer" || k.rolle === "superuser") return; if (S.schulform && (isGymKl(k.klasse) ? "gym" : "sek") !== S.schulform) return; (by[k.klasse] = by[k.klasse] || []).push(k); });
    Object.keys(by).sort().forEach(function (kl) {
      var g = h("div", { class: "group glass" }, h("div", { class: "hd", text: "Klasse " + kl + " · " + by[kl].length + " Konten" }));
      by[kl].forEach(function (k) {
        var uk = String(k.benutzer || "").trim().toLowerCase();
        var nta = S.ntaMap[uk] || { aktiv: false, bei_tests: false };
        var busy = !!S.ntaSaving[uk];
        var swBtn = h("button", {
          type: "button",
          class: "sw nta-sw",
          role: "switch",
          "aria-checked": nta.aktiv ? "true" : "false",
          "aria-label": "Hilfsmittel (Nachteilsausgleich) für " + (k.name || k.benutzer),
          "data-nta-user": uk,
          disabled: busy ? true : null,
          onclick: function () { saveNta(uk, !nta.aktiv, nta.aktiv ? false : nta.bei_tests); }
        });
        var testsChk = h("input", {
          type: "checkbox",
          class: "nta-tests-chk",
          "data-nta-tests": uk,
          checked: (nta.aktiv && nta.bei_tests) ? true : null,
          disabled: (!nta.aktiv || busy) ? true : null,
          onchange: function (ev) { saveNta(uk, true, !!ev.target.checked); }
        });
        var ntaBox = h("div", { class: "nta-ctrl" + (nta.aktiv ? " is-on" : "") },
          h("span", { class: "nta-lbl", text: "Hilfsmittel (Nachteilsausgleich)" }),
          swBtn,
          h("label", { class: "nta-tests" + (nta.aktiv ? "" : " is-off") }, testsChk, h("span", { text: "auch bei Tests" }))
        );
        g.appendChild(h("div", { class: "row konto-row" },
          h("div", { class: "grow" },
            h("div", { class: "t", text: k.name || k.benutzer }),
            h("div", { class: "s", text: k.sitzungen + " Gerät(e)" + (k.zuletzt ? " · zuletzt " + new Date(k.zuletzt).toLocaleDateString("de-DE") : "") + (k.aktiv ? "" : " · gesperrt") })
          ),
          ntaBox,
          h("button", { class: "btn ghost small", disabled: k.sitzungen ? null : true, text: "Widerrufen", onclick: function () { api({ action: "admin_widerrufen", token: S.sess.token, benutzer: k.benutzer }).then(loadAdmin); } })
        ));
      });
      box.appendChild(g);
    });
    box.appendChild(h("div", { style: "margin:14px 0" }, h("button", { class: "btn ghost", text: "Alle Schüler-Sitzungen beenden", onclick: function () { if (confirm("Wirklich alle Schüler auf allen Geräten abmelden?")) api({ action: "admin_widerrufen", token: S.sess.token, alle: true }).then(loadAdmin); } })));
    return box;
  }

  /* ---------- Dashboard (Lehrer): echte Daten aus admin_fortschritt (Portal + alte Backends, nur lesend) ---------- */
  var INFO = [["logins", "Anmeldungen"], ["aufgaben", "Aufgaben gelöst"], ["quote", "1. Versuch richtig (%)"], ["lernzeitMin", "Lernzeit (Min.)"], ["aufwaermen", "Aufwärmen gelöst"],
    ["training", "Training richtig"], ["pruefung", "Prüfungsaufgaben bearbeitet"], ["beispiele", "Beispiele angesehen"], ["zuletztSeite", "Zuletzt auf"]];
  function loadDash(frisch) {
    if (!S.sess || S.dashLoading) return;
    if (!frisch && S.dash && Date.now() - (S.dashAt || 0) < 60000) return;
    S.dashLoading = true; S.dashErr = ""; if (S.tab === "dash") render();
    api({ action: "admin_fortschritt", token: S.sess.token, frisch: !!frisch }).then(function (r) {
      S.dashLoading = false;
      if (r.ok) { S.dash = r; S.dashAt = Date.now(); S.dashErr = ""; loadHilfe(); }
      else if (r.relogin) return dropSession("Bitte melde dich neu an.");
      else S.dashErr = r.error || "Daten konnten nicht geladen werden.";
      if (S.tab === "dash" || S.sv) render();
    });
  }
  /* 21.11.2026: „Wie gelöst?“ – Hilfe-Status je Aufgabe (admin_hilfe, Backend portal-8b, nur lesend). Ältere Backends: S.hilfe bleibt leer, nichts wird angezeigt. */
  function loadHilfe() {
    if (!S.sess || !window.KFHilfe || S.hilfeLoading) return;
    S.hilfeLoading = true;
    api({ action: "admin_hilfe", token: S.sess.token }).then(function (r) {
      S.hilfeLoading = false; S.hilfe = r && r.ok && r.seiten ? r.seiten : null;
      if (S.hilfe && (S.tab === "dash" || S.dashDetail)) render();
    });
  }
  function hilfeBoxes(d, v) {
    if (!window.KFHilfe || !S.hilfe) return null;
    var pg = v.pages.filter(function (p) { return S.hilfe[p.key]; });
    if (!pg.length) return null;
    var opts = { rerender: render, open: function (id, seite) { openDetail(id, seite); } };
    if (S.dashSeite && S.hilfe[S.dashSeite]) {
      var fokus = pg.filter(function (p) { return p.key === S.dashSeite; })[0];
      if (fokus) return KFHilfe.klassenBox(h, S.hilfe, fokus.key, fokus.titel, v.sch, opts);
    }
    if (pg.length > 3) return KFHilfe.seitenUeberblick(h, S.hilfe, pg, v.sch, {
      openSeite: function (key) { S.dashSeite = key; if (typeof tabSave === "function") tabSave(); render(); }
    });
    return pg.map(function (p) { return KFHilfe.klassenBox(h, S.hilfe, p.key, p.titel, v.sch, opts); });
  }
  /* portal-7: Detail je Schüler (Verlauf, Meldungen) – lädt nach; ältere Backends antworten ohne Daten -> Abschnitt bleibt still weg */
  function loadDetail(id, frisch) {
    S.dd = S.dd || {}; if (!S.sess || (!frisch && S.dd[id])) return;
    S.dd[id] = { loading: true };
    api({ action: "admin_schueler", token: S.sess.token, benutzer: id, frisch: !!frisch }).then(function (r) {
      if (r && r.relogin) return dropSession("Bitte melde dich neu an.");
      S.dd[id] = r && r.ok && r.verlauf ? r : { none: true }; if (S.dashDetail === id) render();
    });
  }
  function openDetail(id, fokus) { S.dashDetail = id; S.dashFokus = typeof fokus === "string" ? fokus : ""; loadDetail(id); render();
    if (window.KFZurueck) window.KFZurueck.push(function () { S.dashDetail = ""; render(); }); }
  function meldOf(id) { var m = S.dash && S.dash.meldungen; return m ? (m[id] || { gesamt: 0, offen: 0 }) : null; }
  var MST = { "new": "neu", confirmed: "bestätigt", rejected: "abgelehnt", fixed: "behoben" };
  function ago(ms) {
    if (!ms) return "–"; var m = (Date.now() - ms) / 60000;
    if (m < 2) return "gerade eben"; if (m < 60) return "vor " + Math.round(m) + " Min."; var hh = m / 60; if (hh < 24) return "vor " + Math.round(hh) + " Std.";
    var dd = hh / 24; if (dd < 14) return "vor " + Math.round(dd) + " Tg."; return new Date(ms).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
  }
  function fdt(ms) { return ms ? new Date(ms).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "–"; }
  function r1(n) { return String(Math.round(n * 10) / 10).replace(".", ","); }
  function cls(c) {
    if (!c) return "c0"; var p = c.pct;
    if (c.skala === "pct" && p != null) return p >= 85 ? "c4" : p >= 66 ? "c3" : p >= 33 ? "c2" : "c1";
    if (c.status === "fertig") return "c4"; if (c.zwischenstand) return "cz";
    return p == null ? (c.wert != null ? "cn" : "c1") : p >= 66 ? "c3" : p >= 33 ? "c2" : "c1";
  }
  function zvText(c) { var v = c.vorlaeufig; return v ? (v.pc != null ? "≈" + Math.round(v.pc) : v.b != null ? v.b + "/" + v.n : "·") : "·"; }   // 11.11.2026: vorläufig (nicht abgegeben)
  function ctext(c) {
    if (!c) return "–"; if (c.zwischenstand) return zvText(c); if (c.skala === "pct") return c.pct != null ? String(Math.round(c.pct)) : "·";
    if (c.status === "fertig") return "✓"; if (c.pct != null) return String(Math.round(c.pct)); return c.wert != null ? String(c.wert) : "·";
  }
  function cdesc(c) {   // Klartext für Tooltip und Detail
    if (!c) return "nicht begonnen";
    if (c.zwischenstand) { var v = c.vorlaeufig; if (!v) return "Test begonnen, noch nicht abgegeben (Zwischenstand)";
      return "NICHT abgegeben – vorläufig" + (v.p != null ? " " + r1(v.p) + " von " + r1(v.mx) + " P. (" + r1(v.pc) + " %, nur automatisch bewertete Aufgaben)" : "") +
        (v.b != null ? " · " + v.b + "/" + v.n + " Aufgaben bearbeitet" : "") + (v.gr ? " · Version " + v.gr : "") + " · letzter Zwischenstand " + fdt(v.z); }
    var s = [];
    if (c.skala === "pct") { if (c.wert != null && c.max) s.push(r1(c.wert) + " von " + r1(c.max) + " P."); if (c.pct != null) s.push(r1(c.pct) + " %"); if (c.note) s.push((c.endnote ? "Endnote " : "Note ") + c.note); if (c.endnote && (c.autoNote || c.autoP != null)) s.push("(automatisch: " + (c.autoP != null ? r1(c.autoP) + " von " + r1(c.autoMx) + " P." : "") + (c.autoNote ? ", Note " + c.autoNote : "") + ")"); if (c.gruppe) s.push("Version " + c.gruppe); if (c.versuche > 1) s.push(c.versuche + " Abgaben (letzte gezählt)"); }
    else if (c.max === 100) s.push(r1(c.wert) + " %"); else if (c.max) s.push(c.wert + " von " + c.max + (c.pct != null ? " (" + r1(c.pct) + " %)" : "")); else if (c.wert != null) s.push(String(c.wert));
    s.push(c.status === "fertig" && c.skala !== "pct" ? "fertig" : c.status === "begonnen" && c.skala !== "pct" ? "begonnen" : "");
    return s.filter(Boolean).join(" · ");
  }
  /* sichtbare Seiten/Spalten/Schüler nach den Filtern */
  /* 10.11.2026 (t39u): Aktivität = Ø aktive Lernminuten pro Tag, letzte 7 Tage (Backend portal-7n, Feld aktivMin; ältere Backends: „noch keine Daten“).
     Messbeginn d.aktivMin.seit: vorher gibt es keine Werte – dann grau statt rot. Farben rot (0) → gelb → grün (≥ AK_ZIEL). Trend gegen Tag -13…-7. */
  var AK_ZIEL = 15;
  function akDays(a, b) { var x = Date.parse(a + "T12:00:00"), y = Date.parse(b + "T12:00:00"); return isFinite(x) && isFinite(y) ? Math.round((y - x) / 86400e3) : NaN; }
  function akInfo(d, id) {
    var A = d && d.aktivMin; if (!A || !A.seit || !A.heute) return { st: "none" };
    var lauf = akDays(A.seit, A.heute) + 1; if (!(lauf >= 1)) return { st: "none" };
    var cov = Math.min(7, lauf), covP = Math.max(0, Math.min(7, lauf - 7)), x = (A.u || {})[id] || { m7: 0, m14: 0, t7: 0, letzte: "" };
    var avg = x.m7 / cov, o = { id: id, st: cov >= 3 ? "ok" : "warm", avg: avg, cov: cov, t7: x.t7 || 0, letzte: x.letzte || "", seit: A.seit, heute: A.heute, arrow: "" };
    if (covP >= 3) { var pv = x.m14 / covP, df = avg - pv; o.prev = pv;
      o.arrow = (Math.abs(df) >= 2 && (pv === 0 ? avg >= 2 : Math.abs(df) / pv >= 0.2)) ? (df > 0 ? "up" : "down") : "eq"; }
    return o;
  }
  function akColor(avg) { var f = Math.max(0, Math.min(1, avg / AK_ZIEL)), hue = Math.round(f * 125); return "hsl(" + hue + ",72%," + (f > 0.4 && f < 0.75 ? 36 : 40) + "%)"; }
  function akFmtDay(t) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ""); return m ? m[3] + "." + m[2] + "." : t; }
  function akTip(o) {
    if (o.st === "none") return "Aktivität: noch keine Daten (Messung startet mit dem neuen Backend). Ø Minuten pro Tag, letzte 7 Tage, Ziel " + AK_ZIEL + ".";
    var l = ["Ø " + (Math.round(o.avg * 10) / 10).toString().replace(".", ",") + " min pro Tag, letzte " + (o.cov < 7 ? o.cov + " Tage (Messung seit " + akFmtDay(o.seit) + ")" : "7 Tage") + ", Ziel " + AK_ZIEL];
    l.push("aktive Tage: " + o.t7 + "/" + o.cov);
    if (o.letzte) { var n = akDays(o.letzte, o.heute); l.push("zuletzt aktiv " + (n <= 0 ? "heute" : n === 1 ? "gestern" : "vor " + n + " Tagen")); } else l.push("seit Messbeginn nicht aktiv");
    if (lzOk(S.dash) && o.id) { var lt = KFLernzeit.summe(lzTage(S.dash, o.id).slice(-7)); if (lt.a) l.push("7 Tage: Schule " + KFLernzeit.dauer(lt.s) + ", Zuhause " + KFLernzeit.dauer(lt.z) + (lt.o ? ", ohne Zuordnung " + KFLernzeit.dauer(lt.o) : "")); }
    if (o.prev != null) l.push("davor: Ø " + (Math.round(o.prev * 10) / 10).toString().replace(".", ",") + " min/Tag");
    else l.push("Trend: noch kein Vergleichszeitraum");
    if (o.st === "warm") l.push("noch wenig Daten – aussagekräftig ab " + akFmtDay(new Date(Date.parse(o.seit + "T12:00:00") + 2 * 86400e3).toISOString().slice(0, 10)));
    return l.join(" · ");
  }
  function akChip(d, id) {
    var o = akInfo(d, id), ar = { up: "↑", down: "↓", eq: "→" }[o.arrow] || "";
    if (o.st === "none") return h("span", { class: "akw", title: akTip(o), "aria-label": akTip(o) }, h("span", { class: "akt ak0", text: "–" }));
    var v = Math.round(o.avg);
    return h("span", { class: "akw", title: akTip(o), "aria-label": akTip(o) },
      h("span", { class: "akt" + (o.st === "warm" ? " ak0" : ""), style: o.st === "ok" ? "background:" + akColor(o.avg) : null }, h("b", { text: String(v) }), h("i", { text: "min" })),
      ar ? h("em", { class: "akp ak-" + o.arrow, text: ar }) : null, h("small", { class: "akd", text: o.t7 + "/" + o.cov }));
  }
  function akSortVal(d, id) { var o = akInfo(d, id); return o.st === "none" ? -1 : o.avg; }

  function szTitle(d, key) {
    var base = String(key || "").split("#")[0], hash = String(key || "").indexOf("#") >= 0 ? String(key).split("#")[1] : "";
    var titel = base;
    (d && d.seiten || []).forEach(function (pg) { if (pg.key === base) titel = pg.titel || base; });
    if (hash === "medien") titel += " · Medien im Alltag";
    else if (hash === "ordner") titel += " · Ordner und Dateien";
    else if (hash) titel += " · " + hash;
    return titel;
  }
  function szMin(sec) { var m = Math.round(Math.max(0, +sec || 0) / 60); return m + " min"; }
  function szPct(a, o) { if (!(+o > 0)) return "–"; return Math.round(100 * (+a || 0) / o) + " %"; }
  var SZ_HINWEIS = "Messung erst ab dem Start dieser Funktion, nicht rückwirkend. Die Zeiten sind eine Orientierung für die Lernbegleitung, keine alleinige Notenbasis.";
  function szTable(d, entries, withN) {
    if (!entries.length) return h("p", { class: "muted", text: "Noch keine Zeiten (Messung beginnt mit dem nächsten Unterricht)." });
    var head = [h("th", { class: "l", text: "Seite" }), h("th", { text: "Gesamt" }), h("th", { text: "Aktiv" }), h("th", { text: "Weg" }), h("th", { text: "Aktiv/Gesamt" })];
    if (withN) head.push(h("th", { text: "Schüler" }));
    return h("div", { class: "szscroll" }, h("table", { class: "sztable" },
      h("thead", {}, h("tr", {}, head)),
      h("tbody", {}, entries.map(function (e) {
        var cells = [h("td", { class: "l", text: szTitle(d, e.key) }), h("td", { text: szMin(e.offen) }), h("td", { text: szMin(e.aktiv) }), h("td", { text: szMin(e.weg) }), h("td", { text: szPct(e.aktiv, e.offen) })];
        if (withN) cells.push(h("td", { text: String(e.n || 0) }));
        return h("tr", {}, cells);
      }))));
  }
  function szEntries(map) {
    return Object.keys(map || {}).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }).map(function (k) {
      var p = map[k] || {};
      return { key: k, aktiv: p.aktiv || 0, weg: p.weg || 0, offen: p.offen || 0, n: p.n || 0 };
    });
  }
  function szClassBox(d, v, eingebettet) {
    var sz = d && d.seitenzeit;
    var ids = {}; (v && v.sch || []).forEach(function (s) { ids[s.id] = 1; });
    var agg = {}, seen = {};
    if (sz && sz.u) Object.keys(sz.u).forEach(function (uid) {
      if (!ids[uid]) return;
      var pages = (sz.u[uid] && sz.u[uid].s) || {};
      Object.keys(pages).forEach(function (k) {
        var p = pages[k], g = agg[k] = agg[k] || { aktiv: 0, weg: 0, offen: 0, n: 0 };
        g.aktiv += p.aktiv || 0; g.weg += p.weg || 0; g.offen += p.offen || 0;
        var sk = k + "|" + uid; if (!seen[sk]) { seen[sk] = 1; g.n++; }
      });
    });
    return h("div", { class: eingebettet ? "szbox lzk-in" : "szbox glass" },
      eingebettet ? null : h("h3", { text: "Lernzeit je Mission / Selbstlernseite" }),
      h("p", { class: "szhint", text: SZ_HINWEIS + (sz && sz.seit ? " Erste Messung: " + akFmtDay(sz.seit) : "") }),
      szTable(d, szEntries(agg), true));
  }
  function szStudentBox(d, id, eingebettet) {
    var sz = d && d.seitenzeit, u = sz && sz.u && sz.u[id], pages = u && u.s || {}, sum = u && u.sum;
    return h("div", { class: eingebettet ? "szbox lzk-in" : "dsec szbox" },
      eingebettet ? null : h("div", { class: "dh" }, h("b", { text: "Lernzeit je Seite" })),
      h("p", { class: "szhint", text: SZ_HINWEIS + (sz && sz.seit ? " Erste Messung: " + akFmtDay(sz.seit) : "") }),
      sum && (sum.offen || sum.aktiv) ? h("p", { class: "muted", text: "Summe: " + szMin(sum.offen) + " Gesamt · " + szMin(sum.aktiv) + " aktiv · " + szPct(sum.aktiv, sum.offen) }) : null,
      szTable(d, szEntries(pages), false));
  }

  /* 24.11.2026 (portal-8d): Klassenüberblick + Lernzeit „in der Schule“ / „zu Hause“ (Daten d.lernzeit aus lzDash_, Diagramme kf-lernzeit.js).
     Ersetzt die vier Kacheln + die Aktivitäts-Zeile über der Tabelle und die Kacheln im Schüler-Detail. Ältere Backends (ohne d.lernzeit): alte Ansicht. */
  function lzOk(d) { return !!(window.KFLernzeit && d && d.lernzeit && d.lernzeit.tage && d.lernzeit.u); }
  function lzTage(d, id) { return KFLernzeit.tageFuer(d.lernzeit, [id], false); }
  function aktiv7(d, s) {   // EINE Definition von „aktiv (7 Tage)“: ≥ 1 aktive Lernminute in den letzten 7 Tagen (ohne Lernzeit-Daten: letzte Aktivität)
    if (lzOk(d)) { var u = d.lernzeit.u[s.id]; return !!(u && u.a.slice(-7).some(function (m) { return m >= 1; })); }
    return !!(s._last && Date.now() - s._last < 7 * 86400e3);
  }
  function seitenWert(d, z, key) { var g = z[key + "|gesamt"] || z[key + "|ergebnis"];   // wie dashView/classCards
    if (g) return g.status === "fertig" && g.pct == null ? 100 : g.pct;
    var ps = []; d.themen.forEach(function (t) { var c = z[key + "|" + t.thema]; if (t.seite === key && c && c.pct != null) ps.push(c.pct); });
    return ps.length ? ps.reduce(function (x, y) { return x + y; }, 0) / ps.length : null; }
  function lzKachel(wert, label, sub) { return h("div", { class: "tile glass" }, h("b", { text: String(wert) }), h("span", { text: label }), sub ? h("small", { class: "lzk-sub", text: sub }) : null); }
  function lzKlassenBox(d, v) {
    var L = window.KFLernzeit, n = v.sch.length, ids = v.sch.map(function (s) { return s.id; });
    var akt = v.sch.filter(function (s) { return aktiv7(d, s); }).length, mitF = v.sch.filter(function (s) { return s._any; }).length;
    var tage = L.tageFuer(d.lernzeit, ids, true), w7 = L.summe(tage.slice(-7));
    var lp = d.lernzeit, titelKl = S.dashKlasse ? "Klasse " + S.dashKlasse : "Auswahl";
    /* Fortschritt je Lernseite (ohne Tests): Ø der ausgewählten Schüler, wie die Lernbereiche im Elternbereich */
    var seiten = v.pages.filter(function (p) { return p.art !== "test"; }).map(function (p) {
      var sum = 0, fertig = 0, beg = 0; v.sch.forEach(function (s) { var w = seitenWert(d, d.zellen[s.id] || {}, p.key); if (w != null) { sum += w; beg++; if (w >= 100) fertig++; } });
      return { p: p, avg: n ? sum / n : 0, fertig: fertig, beg: beg }; }).filter(function (x) { return x.beg > 0; });
    var mehr = Math.max(0, seiten.length - 8), avgF = seiten.length ? seiten.reduce(function (a, x) { return a + x.avg; }, 0) / seiten.length : 0;   // wie Klassenkarte: Ø über die genutzten Lernseiten (ohne Tests)
    return h("div", { class: "lzk glass" },
      h("div", { class: "lzk-h" }, h("h3", { text: "Überblick " + titelKl }), h("span", { class: "muted", text: n + " Schüler · alle Fächer der Klasse (unabhängig vom Fach-Filter) · Lernzeit = aktive Minuten auf den Lernseiten" })),
      h("div", { class: "tiles lzk-t" },
        lzKachel(akt + " / " + n, "aktiv (7 Tage)"),
        lzKachel(L.dauer(w7.a), "Ø Lernzeit je Schüler (7 Tage)", "🏫 " + L.dauer(w7.s) + " · 🏠 " + L.dauer(w7.z)),
        lzKachel(mitF + " / " + n, "mit Fortschritt"),
        lzKachel(seiten.length ? Math.round(avgF) + " %" : "–", "Ø Fortschritt", "genutzte Lernseiten, ohne Tests")),
      h("div", { class: "lzk-g" },
        h("div", { class: "lzk-c" }, h("h4", { text: "Lernzeit: Ø Minuten je Schüler und Tag (14 Tage)" }),
          L.balken(tage, { min: 5, aria: "Durchschnittliche Lernzeit je Schüler und Tag, in der Schule und zu Hause" }), L.legende({ o: tage.some(function (x) { return x.o > 0.5; }) }),
          h("h4", { style: "margin-top:12px", text: "Letzte 7 Tage: in der Schule und zu Hause" }), L.anteil(w7.s, w7.z, w7.o)),
        h("div", { class: "lzk-c" }, h("h4", { text: "Fortschritt je Lernseite (Ø " + titelKl + ")" }),
          seiten.length ? seiten.slice(0, 8).map(function (x) { return h("div", { class: "lzk-p", title: x.p.titel + ": Ø " + Math.round(x.avg) + " % · " + x.fertig + " von " + n + " fertig · " + x.beg + " begonnen" },
            h("span", { class: "t", text: x.p.titel }), h("span", { class: "v", text: Math.round(x.avg) + " %" }),
            h("span", { class: "bar" }, h("i", { class: cls({ pct: x.avg, skala: "pct" }), style: "width:" + Math.max(2, Math.min(100, x.avg)) + "%" })),
            h("span", { class: "s muted", text: x.fertig + " von " + n + " fertig · " + x.beg + " begonnen" })); }) : h("p", { class: "muted", text: "Auf den gezeigten Lernseiten noch kein Fortschritt." }),
          mehr ? h("p", { class: "muted small", text: "+ " + mehr + " weitere Seiten in der Tabelle unten." }) : null)),
      h("p", { class: "lz-rule", text: L.regel(lp.grenze, lp.seit) + " In der Tabelle: Ø min/Tag der letzten 7 Tage (Ziel " + AK_ZIEL + "), Pfeil = Trend zur Woche davor, x/7 = aktive Tage." }),
      h("details", { class: "lzk-d" }, h("summary", { text: "Lernzeit je Mission / Selbstlernseite (Tabelle)" }), szClassBox(d, v, true)));
  }
  function lzSchuelerBox(d, st) {
    var L = window.KFLernzeit, tage = lzTage(d, st.id), w7 = L.summe(tage.slice(-7));
    return h("div", { class: "dsec" }, h("div", { class: "dh" }, h("b", { text: "Lernzeit (14 Tage)" }), h("span", { class: "tag", text: "🏫 Schule · 🏠 Zuhause" })),
      L.balken(tage, { aria: "Lernzeit der letzten 14 Tage, in der Schule und zu Hause" }), L.legende({ o: tage.some(function (x) { return x.o > 0; }) }),
      h("p", { class: "muted small", style: "margin-top:8px", text: "Letzte 7 Tage:" }), L.anteil(w7.s, w7.z, w7.o),
      h("p", { class: "lz-rule", text: L.regel(d.lernzeit.grenze, d.lernzeit.seit) }),
      h("details", { class: "lzk-d" }, h("summary", { text: "Lernzeit je Seite (Tabelle)" }), szStudentBox(d, st.id, true)));
  }
  /* 07.12.2026 (KM-82): Spalte „Gesamtzeit“ am Ende der Dashboard-Tabelle. Nur Anzeige – Quelle ist d.seitenzeit (Server: Seitenzeit-Tabelle, Sekunden, je Schüler und Seite;
     Unterseiten „seite#teil“ zählen zur Hauptseite). Ohne Typ-/Thema-/Seitenfilter = alle gemessenen Seiten, mit Filter = nur die gefilterten Seiten. Keine neuen Daten, kein Backend. */
  function szOk(d) { return !!(d && d.seitenzeit && d.seitenzeit.u && typeof d.seitenzeit.u === "object"); }
  function szDauer(sec) {
    sec = Math.max(0, +sec || 0); if (!sec) return "–";
    var m = Math.round(sec / 60); if (m < 1) return "< 1 min";
    if (m < 60) return m + " min";
    var hh = Math.floor(m / 60), mm = m % 60; return hh + " h" + (mm ? " " + mm + " min" : "");
  }
  function zeitScope(pages, byKey, ohneTab) {
    var f = !ohneTab && !!(S.dashFach || S.dashTyp || S.dashThema || S.dashSeite), sc = { filter: f, keys: {}, label: "alle gemessenen Seiten", full: "alle gemessenen Seiten" };
    if (!f) return sc;
    pages.forEach(function (p) { sc.keys[p.key] = 1; });
    var TYP = { themen: "Themen", tests: "Tests", ha: "Hausaufgaben" };
    var n = pages.length, nTxt = n ? " (" + n + (n === 1 ? " Seite" : " Seiten") + ")" : "";
    if (S.dashSeite) {
      sc.label = sc.full = "Seite: " + ((byKey[S.dashSeite] && byKey[S.dashSeite].titel) || S.dashSeite);
    } else if (S.dashThema) {
      var thName = pages.length ? dashThemaOf(pages[0])[1] : S.dashThema;
      var typ = S.dashTyp ? " · " + TYP[S.dashTyp] : "";
      sc.label = "Thema: " + thName + typ;
      sc.full = sc.label + nTxt;
    } else {
      sc.label = TYP[S.dashTyp] || (S.dashFach && FWAHL[S.dashFach] ? FWAHL[S.dashFach][0] : "Auswahl");
      sc.full = (S.dashTyp ? "Art: " : S.dashFach ? "Fach: " : "Art: ") + sc.label + nTxt;
    }
    return sc;
  }
  function szTag(t) {   // Datum mit Jahr, nur für die Gesamtzeit-Hinweiszeile (akFmtDay bleibt unverändert)
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || "");
    return m ? m[3] + "." + m[2] + "." + m[1] : t;
  }
  function szHinweis(d, zSc) {
    var teile = [];
    if (d && d.seitenzeit && d.seitenzeit.seit) teile.push("seit " + szTag(d.seitenzeit.seit) + " (gespeichert werden die letzten 35 Tage)");
    teile.push("gezählt: " + zSc.full);
    teile.push(tabSchmal() ? "aktive Lernzeit: in den Schüler-Details (Name antippen)" : "aktive Lernzeit: im Tooltip der Zeit-Zelle oder in den Schüler-Details");
    teile.push("– = noch keine Zeit erfasst");
    return teile.join(" · ");
  }
  function zeitSek(d, id, sc) {   // -> {o: Sekunden Gesamt (Seite geöffnet), a: Sekunden aktiv}
    var u = d && d.seitenzeit && d.seitenzeit.u && d.seitenzeit.u[id], o = 0, a = 0;
    if (u && u.s) Object.keys(u.s).forEach(function (k) {
      if (sc.filter && !sc.keys[String(k).split("#")[0]]) return;
      var p = u.s[k] || {}; o += Math.max(+p.offen || 0, (+p.aktiv || 0) + (+p.weg || 0)); a += +p.aktiv || 0; });
    return { o: o, a: a };
  }
  function dashView(ohneTab) {   // 24.11.2026: ohneTab = ohne Tabellenfilter (Typ/Thema/Seite) – für den Klassenüberblick über der Tabelle
    var d = S.dash, sites = d.seiten || [], byKey = {}; sites.forEach(function (s) { byKey[s.key] = s; });
    var fSeite = ohneTab ? "" : S.dashSeite, fTyp = function (s) { return ohneTab || dashTypOk(s); }, fThema = function (s) { return ohneTab || dashThemaOk(s); };
    var klassen = []; d.schueler.forEach(function (s) { if (s.klasse && klassen.indexOf(s.klasse) < 0 && (!S.schulform || (isGymKl(s.klasse) ? "gym" : "sek") === S.schulform)) klassen.push(s.klasse); });
    sites = sites.filter(inForm);
    klassen.sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); });
    var pages = sites.filter(function (s) { return fSeite ? s.key === fSeite : ((!S.dashKlasse || (s.klassen || []).indexOf(S.dashKlasse) >= 0) && (ohneTab || dashFachOk(s)) && fTyp(s) && fThema(s)); });
    var keep = {}; pages.forEach(function (s) { keep[s.key] = 1; });
    var th = d.themen.filter(function (t) { return keep[t.seite]; });
    var sch = d.schueler.filter(function (s) {
      if (S.schulform && (isGymKl(s.klasse) ? "gym" : "sek") !== S.schulform) return false;
      if (S.dashKlasse) return s.klasse === S.dashKlasse;
      if (fSeite && byKey[fSeite]) return (byKey[fSeite].klassen || []).indexOf(s.klasse) >= 0;
      return true;
    });
    var zSc = zeitScope(pages, byKey, ohneTab);
    sch.forEach(function (s) { var z = d.zellen[s.id] || {}, sum = 0, any = false, last = s.zuletzt || 0;
      pages.forEach(function (p) { var g = z[p.key + "|gesamt"] || z[p.key + "|ergebnis"], v = null;
        if (g) v = g.status === "fertig" && g.pct == null ? 100 : g.pct;
        else { var ps = []; th.forEach(function (t) { if (t.seite === p.key && z[p.key + "|" + t.thema] && z[p.key + "|" + t.thema].pct != null) ps.push(z[p.key + "|" + t.thema].pct); }); if (ps.length) v = ps.reduce(function (a, b) { return a + b; }, 0) / ps.length; }
        if (v != null) sum += v; });
      th.forEach(function (t) { var c = z[t.seite + "|" + t.thema]; if (c && (c.status === "begonnen" || c.status === "fertig")) any = true; });
      s._score = pages.length ? sum / pages.length : 0; s._any = any; s._last = last; s._zeit = zeitSek(d, s.id, zSc); });
    sch.sort(function (a, b) {
      if (S.dashSort === "zuletzt") return (b._last - a._last) || (a.anzeige < b.anzeige ? -1 : 1);
      if (S.dashSort === "fortschritt") return (b._score - a._score) || (a.anzeige < b.anzeige ? -1 : 1);
      if (S.dashSort === "aktiv") return (akSortVal(d, b.id) - akSortVal(d, a.id)) || (a.anzeige < b.anzeige ? -1 : 1);
      if (S.dashSort === "zeit") return (S.dashZeitAuf ? a._zeit.o - b._zeit.o : b._zeit.o - a._zeit.o) || (a.anzeige < b.anzeige ? -1 : 1);
      return (parseInt(a.klasse) - parseInt(b.klasse)) || (a.klasse < b.klasse ? -1 : a.klasse > b.klasse ? 1 : (a.anzeige < b.anzeige ? -1 : a.anzeige > b.anzeige ? 1 : 0));
    });
    return { klassen: klassen, pages: pages, th: th, sch: sch, byKey: byKey, zSc: zSc };
  }
  /* 09.11.2026 (t18u): Dashboard-Filter Themen (Lernseiten) / Tests / Hausaufgaben + Thema. Nur Anzeige – Datenquelle admin_fortschritt unverändert. */
  function dashFull(p) { var x = null; S.seiten.forEach(function (s) { if (s.key === p.key) x = s; }); return x ? Object.assign({}, p, { untertitel: x.untertitel, art: p.art || x.art, titel: p.titel || x.titel }) : p; }
  function dashTypOf(p) { p = dashFull(p); return p.art === "test" ? "tests" : isHA(p) ? "ha" : "themen"; }
  function dashTypOk(p) { return !S.dashTyp || dashTypOf(p) === S.dashTyp; }
  function dashThemaOf(p) { return themaOfT(dashFull(p)); }
  function dashThemaOk(p) { return !S.dashThema || dashThemaOf(p)[0] === S.dashThema; }
  /* 14.12.2026 (t640u): Fach-Filter im Dashboard (Mathematik / Informatik / Weiteres) – nur Anzeige, gleiche Daten; Standard „Alle Fächer“. */
  function dashFachOf(p) { return fachWahlOf(dashFull(p)); }
  function dashFachOk(p) { return !S.dashFach || dashFachOf(p) === S.dashFach; }
  function dashFilterLeiste(d) {
    var basis0 = d.seiten.filter(inForm).filter(function (s) { return !S.dashKlasse || (s.klassen || []).indexOf(S.dashKlasse) >= 0; });
    var fc = {}, fcn = 0; basis0.forEach(function (s) { var k = dashFachOf(s); if (!fc[k]) { fc[k] = 0; fcn++; } fc[k]++; });
    if (S.dashFach && !fc[S.dashFach]) S.dashFach = "";
    var FKURZ = { mathe: "Mathe", informatik: "Informatik", weiteres: "Weiteres" };
    var fachSelEl = fcn > 1 ? h("div", { class: "wahl-f f-dfach" }, h("span", { class: "wahl-l", text: "Fach" }),
      h("div", { class: "seg dfach", role: "group", "aria-label": "Fach" }, [["", "Alle"]].concat(FACH_ORD.filter(function (k) { return fc[k]; }).map(function (k) { return [k, FKURZ[k]]; })).map(function (o) {
        return h("button", { type: "button", class: "seg-b" + ((S.dashFach || "") === o[0] ? " on" : ""), "data-fach": o[0] || "alle", "aria-pressed": (S.dashFach || "") === o[0] ? "true" : "false",
          title: o[0] ? "Nur " + (FWAHL[o[0]] ? FWAHL[o[0]][0] : o[1]) + " zeigen" : "Alle Fächer zeigen", text: o[1],
          onclick: function () { if ((S.dashFach || "") === o[0]) return; S.dashFach = o[0]; S.dashSeite = ""; S.dashThema = ""; tabSave(); render(); } }); }))) : null;
    var basis = basis0.filter(dashFachOk);
    /* Zähler = Seiten MIT Spalte in der aktuellen Auswahl (Fach + Thema) – gleiche Zahl wie „n Seiten“ unter den Filtern */
    var hasC = {}; (d.themen || []).forEach(function (t) { hasC[t.seite] = 1; });
    var cnt = { "": 0, themen: 0, tests: 0, ha: 0 }; basis.filter(dashThemaOk).forEach(function (s) { if (!hasC[s.key]) return; cnt[""]++; cnt[dashTypOf(s)]++; });
    var typ = chipRow([["", "Alles (" + cnt[""] + (cnt[""] === 1 ? " Seite" : " Seiten") + ")"], ["themen", "📚 Themen (" + cnt.themen + ")"], ["tests", "📝 Tests (" + cnt.tests + ")"], ["ha", "🏠 Hausaufgaben (" + cnt.ha + ")"]], S.dashTyp, function (k) { S.dashTyp = k; S.dashSeite = ""; S.dashThema = ""; tabSave(); render(); }, "Seiten-Art", "dtyp");
    var th = {}, tho = []; basis.filter(dashTypOk).forEach(function (s) { var t = dashThemaOf(s); if (!th[t[0]]) { th[t[0]] = t; tho.push(t); } });
    if (S.dashThema && !th[S.dashThema]) S.dashThema = "";
    var them = tho.length > 1 ? chipRow([["", "Alle Themen"]].concat(tho.map(function (t) { return [t[0], t[2] + " " + t[1]]; })), S.dashThema, function (k) { S.dashThema = k; S.dashSeite = ""; tabSave(); render(); }, "Thema", "dthema") : null;
    return [[fachSelEl, typ], them];
  }
  /* portal-7: Übersicht je Klasse (Karten) – klick = Klasse filtern */
  function classCards(d, v) {
    var g = {}, now = Date.now(), pv = function (z, key) { var gg = z[key + "|gesamt"] || z[key + "|ergebnis"];   // Seitenwert wie in dashView
        if (gg) return gg.status === "fertig" && gg.pct == null ? 100 : gg.pct; var ps = []; d.themen.forEach(function (t) { var c = z[key + "|" + t.thema]; if (t.seite === key && c && c.pct != null) ps.push(c.pct); });
        return ps.length ? ps.reduce(function (x, y) { return x + y; }, 0) / ps.length : null; };
    var used = {}; v.sch.forEach(function (s) { var z = d.zellen[s.id] || {}; Object.keys(z).forEach(function (k) { used[s.klasse + "|" + k.split("|")[0]] = 1; }); });
    v.sch.forEach(function (s) { var k = g[s.klasse] = g[s.klasse] || { n: 0, sum: 0, act: 0, any: 0, m: 0, low: 0 }, z = d.zellen[s.id] || {}, ps = d.seiten.filter(function (p) { return used[s.klasse + "|" + p.key] && p.art !== "test"; }), sm = 0;
      ps.forEach(function (p) { sm += pv(z, p.key) || 0; });
      k.n++; k.sum += ps.length ? sm / ps.length : 0; if (aktiv7(d, s)) k.act++; if (s._any) k.any++; else k.low++; var m = meldOf(s.id); if (m) k.m += m.offen; });
    var FACH = { "5": "Mathe", "6a": "Informatik", "6b": "Informatik", "7a": "Mathe", "8b": "Mathe", "10a": "Mathe", "9g": "Mathe (Gym)", "8g": "Mathe (Gym)" };
    /* 14.12.2026 (t640u): Fächer der Klassenkarte aus den für die Klasse registrierten Seiten (statt fester Liste „8b = Mathe“); feste Liste nur noch Rückfall. */
    var FNAME = { mathe: "Mathe", informatik: "Informatik" };
    function fachLabel(kl) { var f = {}; d.seiten.forEach(function (p) { if ((p.klassen || []).indexOf(kl) >= 0) { var k = dashFachOf(p); if (FNAME[k]) f[k] = 1; } });
      var l = ["mathe", "informatik"].filter(function (k) { return f[k]; }).map(function (k) { return FNAME[k]; });
      if (!l.length) return FACH[kl] || "";
      return l.map(function (n, i) { return h("span", { class: "nw", text: (i ? "· " : "") + n + (i === l.length - 1 && isGymKl(kl) ? " (Gym)" : "") }); }).reduce(function (acc, e, i) { if (i) acc.push(" "); acc.push(e); return acc; }, []); }
    return h("div", { class: "klcards" }, v.klassen.map(function (kl) { var k = g[kl]; if (!k) return null; var avg = k.n ? k.sum / k.n : 0;
      return h("button", { class: "klc glass", type: "button", onclick: function () { S.dashKlasse = kl; render(); } },
        h("div", { class: "kt" }, h("b", { text: kl }), h("span", { class: "muted" }, fachLabel(kl))),
        h("div", { class: "ring", title: "Ø Fortschritt auf den genutzten Lernseiten (ohne Tests)", style: "--p:" + Math.round(avg) }, h("span", { text: Math.round(avg) + " %" })),
        h("div", { class: "ks" }, h("span", { text: k.n + " Schüler" }), h("span", { text: k.act + " aktiv (7 T.)" }), h("span", { text: k.any + " mit Fortschritt" }), d.meldungen ? h("span", { class: k.m ? "hot" : "", text: "⚑ " + k.m + " offen" }) : null));
    }));
  }
  /* 12.11.2026: Dashboard-Auswahlreihen (Typ, Thema, Seite/Test, Sortierung) als <select> statt Chip-Reihe – gleiche Werte und Callbacks. */
  function chipRow(list, cur, onpick, lab, cls) {
    return wahlSel(lab || "Auswahl", cls || "", list, cur || "", onpick);
  }

  function reopenAbgabe(benutzer, seite, titel) {
    if (!S.sess || S.reopenBusy) return;
    if (!window.confirm("Abgabe für „" + (titel || "diesen Test") + "“ wieder öffnen?\n\nDie alte Abgabe bleibt gespeichert. Der Schüler kann auf dem Gerät, auf dem er abgegeben hat, weiterarbeiten und erneut abgeben. Gewertet wird die letzte Abgabe.")) return;
    S.reopenBusy = true; S.reopenErr = ""; render();
    api({ action: "admin_reopen", token: S.sess.token, benutzer: benutzer, seite: seite }).then(function (r) {
      S.reopenBusy = false;
      if (r && r.ok) {
        S.dash = S.dash || {}; S.dash.reopen = S.dash.reopen || {};
        S.dash.reopen[benutzer] = S.dash.reopen[benutzer] || {};
        S.dash.reopen[benutzer][seite] = { status: "offen", z: r.z || Date.now(), verbraucht: 0, label: "geoeffnet" };
      } else S.reopenErr = (r && r.error) || "Nachfreigabe nicht gespeichert. Bitte später erneut versuchen.";
      render();
    });
  }
  function detailSheet(v) {
    var d = S.dash, st = null; d.schueler.forEach(function (s) { if (s.id === S.dashDetail) st = s; }); if (!st) return null;
    var z = d.zellen[st.id] || {}, inf = d.info[st.id] || {}, body = [], ohneDaten = [];
    d.seiten.forEach(function (p) {
      var rows = d.themen.filter(function (t) { return t.seite === p.key; }), has = rows.some(function (t) { return z[p.key + "|" + t.thema]; }) || inf[p.key];
      if (!has && (p.klassen || []).indexOf(st.klasse) < 0) return;
      if (!has && !(window.KFHilfe && S.hilfe && S.hilfe[p.key])) { ohneDaten.push(p.titel); return; }   // 24.11.2026: Seiten ohne Daten als eine Zeile statt je ein leerer Kasten
      var box = h("div", { class: "dsec" }, h("div", { class: "dh" }, h("b", { text: p.titel }), !has && h("span", { class: "tag", text: "keine Daten" })));
      rows.forEach(function (t) {
        var c = z[p.key + "|" + t.thema]; if (!c && !has) return;
        var w = c ? (c.pct != null ? c.pct : c.vorlaeufig && c.vorlaeufig.pc != null ? c.vorlaeufig.pc : (c.status === "fertig" ? 100 : 0)) : 0;
        box.appendChild(h("div", { class: "drow" }, h("span", { class: "dl", text: t.label }),
          h("span", { class: "bar" }, h("i", { class: cls(c), style: "width:" + Math.max(c ? 4 : 0, Math.min(100, w)) + "%" })), h("span", { class: "dv", text: cdesc(c) })));
      });
      var i = inf[p.key];
      if (i) {
        var kv = [];
        if (i.zuletzt) kv.push(["Letzte Aktivität", fdt(i.zuletzt)]); if (i.erste) kv.push(["Erste Aktivität", fdt(i.erste)]);
        if (i.felder && i.felder[1]) kv.push(["Felder ausgefüllt", i.felder[0] + " von " + i.felder[1]]);
        INFO.forEach(function (k) { if (i[k[0]] != null && i[k[0]] !== "") kv.push([k[1], String(i[k[0]])]); });
        if (kv.length) box.appendChild(h("div", { class: "kv" }, kv.map(function (x) { return h("span", {}, h("em", { text: x[0] }), " " + x[1]); })));
      }

      rows.forEach(function (t) { var c = z[p.key + "|" + t.thema]; if (c && c.abgaben && c.abgaben.length) box.appendChild(h("div", { class: "abg" }, h("em", { text: "Abgaben" }),
        c.abgaben.slice().reverse().map(function (a) { return h("span", { class: "ab" }, fdt(a.z) + " · " + (a.gruppe ? "Version " + a.gruppe + " · " : "") + (a.p != null ? r1(a.p) + "/" + r1(a.mx) + " P." : "") + (a.pc != null ? " (" + r1(a.pc) + " %)" : "") + (a.note ? " · Note " + a.note : "")); }))); });
      if (p.art === "test") {
        var rg = d.reopen && d.reopen[st.id] && d.reopen[st.id][p.key], abgs = [], fertig = false, lastAb = 0;
        rows.forEach(function (t) { var c = z[p.key + "|" + t.thema]; if (!c) return;
          if (c.status === "fertig" || (c.abgaben && c.abgaben.length)) fertig = true;
          (c.abgaben || []).forEach(function (a) { abgs.push(a); if (a.z > lastAb) lastAb = a.z; }); });
        var stLabel = "";
        if (rg && rg.status === "offen") stLabel = "geöffnet – der Schüler kann auf seinem Gerät weiterarbeiten (Seite neu laden oder kurz warten).";
        else if (rg && rg.status === "verbraucht" && lastAb && rg.verbraucht && lastAb >= rg.verbraucht - 5000) stLabel = "wieder abgegeben";
        else if (rg && rg.status === "verbraucht") stLabel = "geöffnet (vom Schüler übernommen)";
        if (fertig || (rg && rg.status === "offen")) {
          box.appendChild(h("div", { class: "reopen-box" },
            stLabel ? h("p", { class: "muted reopen-st", text: stLabel }) : null,
            (fertig && (!rg || rg.status !== "offen")) ? h("button", { class: "btn small", type: "button", disabled: S.reopenBusy ? true : null, text: S.reopenBusy ? "Wird geöffnet …" : "Abgabe wieder öffnen", onclick: function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); reopenAbgabe(st.id, p.key, p.titel); } }) : null,
            S.reopenErr ? h("p", { class: "muted", text: S.reopenErr }) : null));
        }
      }
      if (window.KFHilfe && S.hilfe) { var hd = KFHilfe.detail(h, S.hilfe, p.key, st.id); if (hd) box.appendChild(hd); }
      body.push(box);
    });
    if (ohneDaten.length) body.push(h("div", { class: "dsec" }, h("div", { class: "dh" }, h("b", { text: "Noch ohne Daten (" + ohneDaten.length + ")" })), h("p", { class: "muted small", text: ohneDaten.join(" · ") })));
    if (!body.length) body.push(h("p", { class: "muted", text: "Keine Daten vorhanden." }));
    if (window.KFDruck && window.THEMEN && KFDruck.hasExamView(d, st)) {
      if (THEMEN.ensureCss) THEMEN.ensureCss();
      else {
        var ths = document.getElementById("thStyle");
        if (!ths) { ths = document.createElement("style"); ths.id = "thStyle"; document.head.appendChild(ths); }
        ths.textContent = THEMEN.CSS || "";
      }
      var exam = h("div", { class: "kfd-exam dsec" }); exam.innerHTML = KFDruck.detailExamHtml(d, st); body.unshift(exam);
    }
    var dd = (S.dd || {})[st.id], mo = meldOf(st.id), ak = d.aktivitaet ? d.aktivitaet[st.id] : null;
    var sc = 0, n = 0; v.sch.forEach(function (x) { if (x.id === st.id) { sc = x._score; n = 1; } });
    var lzD = lzOk(d) ? KFLernzeit.summe(lzTage(d, st.id).slice(-7)) : null;
    var top = h("div", { class: "tiles dt" }, (lzD ? [[n ? Math.round(sc) + " %" : "–", "Ø Fortschritt"], [KFLernzeit.dauer(lzD.a), "Lernzeit (7 Tage)"], [lzD.tage + " / 7", "aktive Tage"]] : [[n ? Math.round(sc) + " %" : "–", "Ø Fortschritt"], [ak ? String(ak.tage7 || 0) : "–", "aktive Tage (7)"], [ak ? String(ak.n7 || 0) : "–", "Aktionen (7 Tage)"]]).concat([ mo ? [String(mo.offen) + (mo.gesamt > mo.offen ? " / " + mo.gesamt : ""), "⚑ Meldungen offen"] : null]).filter(Boolean).map(function (t) { return h("div", { class: "tile glass" }, h("b", { text: t[0] }), h("span", { text: t[1] })); }));
    body.unshift(top);
    if (window.KFStand && d.stand && d.stand[st.id]) {
      var stBox = h("div", { class: "dsec", id: "kfStandDash" });
      try { KFStand.mountTeacher(stBox, d.stand[st.id], { zellen: z, seiten: d.seiten, themen: d.themen }); } catch (e) {}
      body.splice(1, 0, stBox);
    }
    body.splice((window.KFStand && d.stand && d.stand[st.id]) ? 2 : 1, 0, lzOk(d) ? lzSchuelerBox(d, st) : szStudentBox(d, st.id));
    if (window.KFHefterFotos && S.sess) body.push(KFHefterFotos.box(st.id, S.sess.token));   /* 21.11.2026 Hefter-Fotos (hefter-fotos.js) */
    if (dd && dd.loading) body.push(h("p", { class: "muted", text: "Verlauf wird geladen …" }));
    else if (dd && dd.verlauf) {
      var ml = dd.meldungen || [];
      if (ml.length) body.push(h("div", { class: "dsec" }, h("div", { class: "dh" }, h("b", { text: "⚑ Fehler gemeldet (" + ml.length + ")" })), ml.map(function (m) {
        return h("div", { class: "mrow2" }, h("div", {}, h("b", { text: m.grund || "Meldung" }), h("span", { class: "tag" + (m.status === "new" ? " hot" : ""), text: MST[m.status] || m.status || "neu" }), h("span", { class: "muted" }, " · " + fdt(m.z) + " · " + (m.seite || ""), m.aufgabe ? [" · ", tipId(m.aufgabe) || m.aufgabe] : null)),
          m.kommentar ? h("div", { class: "mcom", text: "„" + m.kommentar + "“" }) : null); })));
      var byDay = {}, days = []; dd.verlauf.forEach(function (e) { var k = new Date(e.z).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" }); if (!byDay[k]) { byDay[k] = []; days.push(k); } byDay[k].push(e); });
      var tt = {}; d.themen.forEach(function (t) { tt[t.seite + "|" + t.thema] = t.label; });
      var ttl = {}; d.seiten.forEach(function (p) { ttl[p.key] = p.titel; });
      body.push(h("div", { class: "dsec" }, h("div", { class: "dh" }, h("b", { text: "Verlauf (Portal-Seiten)" }), h("span", { class: "tag", text: dd.verlaufGesamt + " Einträge" })),
        days.length ? days.slice(0, 14).map(function (k) { return h("div", { class: "tlday" }, h("em", { text: k }), byDay[k].slice(0, 12).map(function (e) {
          return h("div", { class: "tl" }, h("span", { class: "tm", text: new Date(e.z).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) }),
            h("span", {}, (ttl[e.seite] || e.seite) + " · " + (tt[e.seite + "|" + e.thema] || e.thema || ""), e.item ? [" · ", tipId(e.item) || e.item] : null),
            h("span", { class: "tv", text: e.typ === "fertig" ? "✓ fertig" : e.wert != null ? (e.max ? e.wert + "/" + e.max : String(e.wert)) : e.typ })); }), byDay[k].length > 12 ? h("div", { class: "muted", text: "… " + (byDay[k].length - 12) + " weitere" }) : null); })
        : h("p", { class: "muted", text: "Noch keine Einträge auf den neuen Portal-Seiten (Altdaten siehe oben)." })));
    }
    if (S.dashFokus) { var fk = S.dashFokus; setTimeout(function () { var el = document.querySelector('.sheet .kfh-det[data-seite="' + fk + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" }); }, 30); }
    function close() { if (window.KFZurueck) { try { window.KFZurueck.pop(); } catch (e) {} } S.dashDetail = ""; render(); }
    return h("div", { class: "sheet-bg", onclick: function (e) { if (e.target === e.currentTarget) close(); } },
      h("div", { class: "sheet glass", role: "dialog", "aria-modal": "true", "aria-label": "Details " + st.anzeige },
        h("div", { class: "sh-top" }, h("div", {}, h("h3", { text: st.anzeige }), h("div", { class: "s muted", text: "Klasse " + st.klasse + " · zuletzt aktiv: " + (st.zuletzt ? fdt(st.zuletzt) + " (" + ago(st.zuletzt) + ")" : "noch nie") })),
          h("div", { class: "sh-actions" },
            window.KFDruck ? h("button", { class: "btn small", type: "button", id: "kfdPrintOne", text: "Als PDF speichern",
              onclick: function (ev) { ev.stopPropagation(); KFDruck.printOne(d, st, v, { cls: cls, ctext: ctext, cdesc: cdesc, r1: r1, fdt: fdt }); } }) : null,
            h("button", { class: "btn ghost small", text: "Schließen", onclick: close }))), body));
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && S.dashDetail) { S.dashDetail = ""; render(); } });
  /* 24.11.2026 (t390u): Tabellen-Leiste direkt an der Tabelle – Spalten (Typ/Thema/Seite), Ansicht kurz (1 Spalte je Seite) oder alle Teilspalten,
     Schülersuche, Schnellfilter, Sortierung. Merkt sich Spalten-Auswahl + Ansicht je Klasse (localStorage LS_TAB, neuer Schlüssel; nur Anzeige-Einstellungen,
     keine Schülerdaten). Kopfzeile und Namensspalte bleiben beim Scrollen stehen; die Tabelle scrollt in ihrem Kasten. */
  var LS_TAB = "kf_dash_tabelle_v1";
  function tabAll() { var o = lsGet(LS_TAB); return o && typeof o === "object" && o.k && typeof o.k === "object" ? o : { v: 1, k: {} }; }
  function tabKey() { return (S.schulform || "-") + "|" + (S.dashKlasse || "*"); }
  function tabSave() { var o = tabAll(); o.k[tabKey()] = { typ: S.dashTyp || "", fach: S.dashFach || "", thema: S.dashThema || "", seite: S.dashSeite || "", ansicht: S.dashAnsicht || "kurz" }; lsSet(LS_TAB, o); }
  function tabRestore() {
    var key = tabKey() + "|" + (S.sess && S.sess.token || ""); if (S._tabKey === key) return; S._tabKey = key;
    var x = tabAll().k[tabKey()] || {}, d = S.dash;
    S.dashTyp = { themen: 1, tests: 1, ha: 1 }[x.typ] ? x.typ : ""; S.dashThema = x.thema || ""; S.dashFach = FWAHL[x.fach] ? x.fach : ""; S.dashAnsicht = x.ansicht === "alle" ? "alle" : "kurz";
    var ok = (d.seiten || []).some(function (p) { return p.key === x.seite && inForm(p) && (!S.dashKlasse || (p.klassen || []).indexOf(S.dashKlasse) >= 0); });
    S.dashSeite = ok ? x.seite : ""; S.dashSuche = ""; S.dashZeige = "";
  }
  function tabSchmal() { try { return window.matchMedia("(max-width:520px)").matches; } catch (e) { return false; } }
  function tabNorm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function tabSeiteZelle(d, z, p, th) {   // eine Spalte je Seite: Gesamt/Ergebnis-Zelle, sonst Ø der Teilspalten
    var g = z[p.key + "|gesamt"] || z[p.key + "|ergebnis"]; if (g) return g;
    var ps = [], beg = 0, n = 0; th.forEach(function (t) { if (t.seite !== p.key) return; n++; var c = z[p.key + "|" + t.thema]; if (!c) return; beg++; if (c.pct != null) ps.push(c.pct); else if (c.status === "fertig") ps.push(100); });
    if (!beg) return null;
    var avg = ps.length ? ps.reduce(function (a, b) { return a + b; }, 0) / ps.length : null;
    return avg == null ? { status: "begonnen" } : { pct: avg, skala: "pct", _txt: beg + " von " + n + " Teilen bearbeitet" };
  }
  function tabZeigeOk(d, s) {
    if (S.dashZeige === "u50") return !s._any || s._score < 50;
    if (S.dashZeige === "ohne") return !s._any;
    if (S.dashZeige === "meld") { var m = meldOf(s.id); return !!(m && m.offen); }
    if (S.dashZeige === "inaktiv") return !aktiv7(d, s);
    return true;
  }
  function tabSucheAnwenden(box) {
    var q = tabNorm(S.dashSuche).trim(), rows = box.querySelectorAll("tbody tr.rw"), n = 0;
    Array.prototype.forEach.call(rows, function (r) { var hit = !q || r.getAttribute("data-nm").indexOf(q) >= 0; r.hidden = !hit; if (hit) n++; });
    var c = box.querySelector(".tb-n"); if (c) c.textContent = n + " von " + box.getAttribute("data-gesamt") + " Schülern";
    var e = box.querySelector(".tb-leer"); if (e) e.hidden = n > 0;
  }
  /* Spaltenköpfe der Kurz-Ansicht: weiche Trennstellen (Silben V-K-V + häufige Wortanfänge), damit lange Titel schmal umbrechen */
  var TAB_PRE = /^(Selbst|Wieder|Diagnose|Realschul|Prüfungs|Nach|Haus|Test|Mini)(?=[a-zäöüß]{3,})/i;
  function tabKurzTitel(t) { return String(t || "").replace(/[A-Za-zÄÖÜäöüß]{8,}/g, function (w) {
    var m = TAB_PRE.exec(w), pre = m ? m[1] : "", rest = w.slice(pre.length);
    rest = rest.replace(/([a-zäöüß]{3,})(keit|heit|schaft|karten|abschluss|aufgaben)$/i, "$1\u00ad$2").replace(/([aeiouäöüy])([bdfgklmnprstvwzß])(?=[aeiouäöüy][a-zäöüß])/gi, "$1\u00ad$2");
    return pre ? pre + "\u00ad" + rest : rest; }); }
  function dashTabelle(d, v) {
    var fokus = !!S.dashSeite, kurz = !fokus && S.dashAnsicht !== "alle";
    var seitenListe = (S.dashKlasse ? d.seiten.filter(function (s) { return inForm(s) && (s.klassen || []).indexOf(S.dashKlasse) >= 0; }) : d.seiten.filter(inForm)).filter(function (s) { return dashFachOk(s) && dashTypOk(s) && dashThemaOk(s); });
    var fl = dashFilterLeiste(d);
    var seiteSel = chipRow([["", "Alle Seiten"]].concat(seitenListe.map(function (s) { return [s.key, s.titel]; })), S.dashSeite, function (k) { S.dashSeite = k; tabSave(); render(); }, "Seite / Test", "dseite");
    var meld = !!d.meldungen;
    var mehrTxt = (function () {   /* 14.12.2026: aktive Filter im eingeklappten Bereich mit Wert nennen */
      var a = [], ZL = { u50: "Ø unter 50 %", ohne: "ohne Fortschritt", inaktiv: "7 Tage nicht aktiv", meld: "mit Meldung" }, SL = { zuletzt: "Zuletzt aktiv", fortschritt: "Fortschritt", aktiv: "Aktivität", zeit: "Gesamtzeit" };
      if (S.dashThema) { var tn = ""; d.seiten.forEach(function (x) { if (!tn && dashThemaOf(x)[0] === S.dashThema) tn = dashThemaOf(x)[1]; }); a.push("Thema " + (tn || S.dashThema)); }
      if (S.dashSeite) a.push("Seite " + (v.byKey[S.dashSeite] ? v.byKey[S.dashSeite].titel : S.dashSeite));
      if (S.dashZeige) a.push(ZL[S.dashZeige] || S.dashZeige);
      if (S.dashSort && S.dashSort !== "name") a.push("sortiert: " + (SL[S.dashSort] || S.dashSort));
      return "Weitere Filter" + (a.length ? " (aktiv: " + a.join(" · ") + ")" : "");
    })();
    var zeigeSel = wahlSel("Schüler zeigen", "dzeige", [["", "Alle"], ["u50", "Ø unter 50 %"], ["ohne", "noch ohne Fortschritt"], ["inaktiv", "7 Tage nicht aktiv"]].concat(meld ? [["meld", "mit offener Meldung"]] : []), S.dashZeige || "", function (k) { S.dashZeige = k; render(); });
    var sortSel = chipRow([["name", "Name"], ["zuletzt", "Zuletzt aktiv"], ["fortschritt", "Fortschritt"], ["aktiv", "Aktivität"]].concat(szOk(d) ? [["zeit", "Gesamtzeit"]] : []), S.dashSort, function (k) { S.dashSort = k; S.dashZeitAuf = false; render(); }, "Sortieren", "dsort");
    var such = h("input", { type: "search", class: "tb-such", placeholder: "Name suchen …", "aria-label": "Schüler suchen", value: S.dashSuche || "", autocomplete: "off" });
    var ansicht = fokus ? h("div", { class: "wahl-f f-dans" }, h("span", { class: "wahl-l", text: "Ansicht" }),
        h("button", { class: "btn small tb-zur", type: "button", text: "← Alle Seiten", title: "Zurück zur Übersicht aller Seiten", onclick: function () { S.dashSeite = ""; tabSave(); render(); } }))
      : h("div", { class: "wahl-f f-dans" }, h("span", { class: "wahl-l", text: "Ansicht" }), h("div", { class: "seg", role: "group", "aria-label": "Ansicht" },
        [["kurz", "Kurz", "Eine Spalte je Seite (Klick auf eine Seite zeigt ihre Teilspalten)"], ["alle", "Alle Spalten", "Alle Teilspalten nebeneinander"]].map(function (o) {
          return h("button", { type: "button", class: "seg-b" + ((kurz ? "kurz" : "alle") === o[0] ? " on" : ""), "aria-pressed": (kurz ? "kurz" : "alle") === o[0] ? "true" : "false", title: o[2], text: o[1], onclick: function () { S.dashAnsicht = o[0]; tabSave(); render(); } }); })));
    var rows = v.sch.filter(function (s) { return tabZeigeOk(d, s); });
    var FBADGE = { mathe: ["Ma", "Mathematik"], informatik: ["Inf", "Informatik"], weiteres: ["Allg", "Weiteres · Klasse & Lernen"] };
    var mixF = {}; v.pages.forEach(function (p) { mixF[dashFachOf(p)] = 1; }); var mixed = Object.keys(mixF).length > 1;
    var fbadge = function (p) { var b = FBADGE[dashFachOf(p)]; return mixed && b ? h("span", { class: "fb fb-" + dashFachOf(p), title: b[1], text: b[0] }) : null; };
    var hasM = meld, firstTh = {}; v.th.forEach(function (t) { if (!firstTh[t.seite]) firstTh[t.seite] = t; });
    var pagesMit = v.pages.filter(function (p) { return v.th.some(function (t) { return t.seite === p.key; }); });
    var head1 = [h("th", { class: "l", rowspan: kurz ? null : "2", title: "Aktivität: Ø Minuten pro Tag, letzte 7 Tage, Ziel " + AK_ZIEL + " · Pfeil = Trend gegen die 7 Tage davor · x/7 = aktive Tage" }, "Schüler ", h("span", { class: "akh", text: "· Ø min/Tag" }))], head2 = [];
    var fokusBtn = function (p, txt, extra) { return h("button", { type: "button", class: "pgb", title: (fokus ? "" : "Nur diese Seite mit allen Teilspalten zeigen · ") + p.titel, text: txt, onclick: function (e) { e.stopPropagation(); S.dashSeite = fokus ? "" : p.key; tabSave(); render(); } }, extra); };
    if (kurz) pagesMit.forEach(function (p) { head1.push(h("th", { class: "pg kz" }, fbadge(p), fokusBtn(p, tabKurzTitel(p.titel)))); });
    else {
      pagesMit.forEach(function (p) { var n = v.th.filter(function (t) { return t.seite === p.key; }).length; head1.push(h("th", { class: "pg", colspan: String(n) }, fbadge(p), fokus ? h("span", { text: p.titel, title: p.key }) : fokusBtn(p, p.titel))); });
      v.th.forEach(function (t) { var pt = v.byKey[t.seite]; head2.push(h("th", { title: (pt ? pt.titel + " · " : "") + t.label }, !fokus && pt ? h("small", { class: "pgl", text: pt.titel }) : null, t.label)); });
    }
    var rs = kurz ? null : "2";
    head1.push(h("th", { rowspan: rs, text: "Ø", title: "Durchschnitt der sichtbaren Seiten" })); if (hasM) head1.push(h("th", { rowspan: rs, text: "⚑", title: "Fehler-Meldungen offen" }));
    head1.push(h("th", { rowspan: rs, title: "Letzte Aktivität auf allen Seiten – alle Fächer, unabhängig vom Fach-Filter" }, "Zuletzt", S.dashFach ? h("small", { class: "zl-all", text: "alle Fächer" }) : null));
    var zOk = szOk(d), zSc = v.zSc || zeitScope(v.pages, v.byKey, false);
    if (zOk) {   // KM-82: letzte Spalte „Gesamtzeit“ (sortierbar per Klick auf den Kopf; Zusatzzeile = welche Seite/welches Thema gezählt wird)
      var zAkt = S.dashSort === "zeit", zInd = zAkt ? (S.dashZeitAuf ? " ▲" : " ▼") : " ⇅";
      head1.push(h("th", { class: "zth", rowspan: rs, "aria-sort": zAkt ? (S.dashZeitAuf ? "ascending" : "descending") : "none",
          title: "Gesamtzeit auf den Lernseiten (Seite geöffnet) · gezählt: " + zSc.full + (zSc.filter && S.dashTyp === "tests" && !S.dashSeite ? " · Tests werden nicht zeitgemessen" : "") + " · Klick = sortieren" },
        h("button", { type: "button", class: "zb", "data-zsort": zAkt ? (S.dashZeitAuf ? "auf" : "ab") : "", onclick: function () {
            if (S.dashSort !== "zeit") { S.dashSort = "zeit"; S.dashZeitAuf = false; } else if (!S.dashZeitAuf) S.dashZeitAuf = true; else { S.dashSort = "name"; S.dashZeitAuf = false; }
            render(); } },
          h("span", { class: "zl", text: "Gesamtzeit" + zInd }), h("small", { class: "zs", text: zSc.label }))));
    }
    var q = tabNorm(S.dashSuche).trim();
    var tbl = h("table", { class: kurz ? "kurz" : "" }, h("thead", {}, h("tr", {}, head1), kurz ? null : h("tr", {}, head2)),
      h("tbody", {}, rows.map(function (s) {
        var z = d.zellen[s.id] || {}, nm = tabNorm(s.anzeige);
        var cells = kurz ? pagesMit.map(function (p) { var c = tabSeiteZelle(d, z, p, v.th), hb = window.KFHilfe && S.hilfe ? KFHilfe.zelle(h, S.hilfe, p.key, s.id) : null;
              return h("td", { class: cls(c), title: p.titel + ": " + (c && c._txt ? "Ø " + r1(c.pct) + " % · " + c._txt : cdesc(c)) + (c && c.zuletzt ? " · " + fdt(c.zuletzt) : "") + (hb ? " · " + hb.title : "") }, ctext(c), hb); })
          : v.th.map(function (t) { var c = z[t.seite + "|" + t.thema], hb = firstTh[t.seite] === t && window.KFHilfe && S.hilfe ? KFHilfe.zelle(h, S.hilfe, t.seite, s.id) : null;
              return h("td", { class: cls(c), title: t.label + ": " + cdesc(c) + (c && c.zuletzt ? " · " + fdt(c.zuletzt) : "") + (hb ? " · " + hb.title : "") }, ctext(c), hb); });
        return h("tr", { class: "rw", "data-nm": nm, hidden: q && nm.indexOf(q) < 0 ? true : null, onclick: function () { openDetail(s.id); } }, h("th", { class: "l" }, h("div", { class: "nmrow" }, h("button", { class: "nm", type: "button", text: s.anzeige, title: "Klasse " + s.klasse + " – Details" }), !S.dashKlasse && h("small", { text: " " + s.klasse }), akChip(d, s.id))),
          cells,
          h("td", { class: "avg " + (s._any ? cls({ pct: s._score, skala: "pct" }) : "c0"), text: s._any ? String(Math.round(s._score)) : "–", title: "Ø " + r1(s._score) + " %" }),
          hasM ? (function () { var m = meldOf(s.id); return h("td", { class: m.offen ? "mh" : "c0", text: m.gesamt ? String(m.offen) : "", title: m.gesamt ? m.offen + " offen von " + m.gesamt : "keine Meldungen" }); })() : null,
          h("td", { class: "lt", text: ago(s._last), title: s._last ? fdt(s._last) : "keine Aktivität" }),
          zOk ? h("td", { class: "zt" + (s._zeit && s._zeit.o ? "" : " z0"), "data-sek": String(s._zeit ? s._zeit.o : 0), text: szDauer(s._zeit && s._zeit.o),
            title: s._zeit && s._zeit.o ? "Gesamtzeit " + szDauer(s._zeit.o) + " (Seite geöffnet), davon aktiv " + szDauer(s._zeit.a) + " · " + zSc.full : "keine Zeit gemessen · " + zSc.full }) : null);
      })));
    var leer = !v.sch.length || !v.th.length;
    var box = h("div", { class: "tabbox glass" },
      h("div", { class: "wahl tb-leiste", role: "group", "aria-label": "Tabelle filtern" },
        fl[0], h("label", { class: "wahl-f f-dsuch" }, h("span", { class: "wahl-l", text: "Schüler" }), such), ansicht,
        tabSchmal() ? h("details", { class: "tb-mehr", open: S.dashMehr ? true : null, ontoggle: function (e) { S.dashMehr = e.currentTarget.open; } },   // Handy: weitere Filter eingeklappt
          h("summary", { text: mehrTxt, title: mehrTxt }),
          h("div", { class: "tb-mehr-in" }, fl[1], seiteSel, zeigeSel, sortSel)) : [fl[1], seiteSel, zeigeSel, sortSel]),
      h("div", { class: "tb-info muted" }, h("span", { class: "tb-n", text: rows.length + " von " + v.sch.length + " Schülern" }),
        h("span", { text: " · " + (kurz ? pagesMit.length + (pagesMit.length === 1 ? " Seite" : " Seiten") + " (je 1 Spalte – Seitentitel antippen für die Teilspalten)" : fokus ? v.th.length + " Spalten dieser Seite" : v.th.length + " Spalten") })),
      leer ? h("div", { class: "empty" }, h("p", { class: "muted", text: "Für diese Auswahl gibt es keine Schüler oder Spalten." })) : h("div", { class: "heat" }, tbl),
      h("p", { class: "tb-leer muted", hidden: rows.length ? true : null, text: "Kein Schüler passt zu dieser Auswahl." }));
    var hilfeSeiten = window.KFHilfe && S.hilfe ? pagesMit.filter(function (p) { return S.hilfe[p.key]; }).length : 0;   // 24.11.2026 (t393u): Legende zum „Wie gelöst?“-Balken in den Kästchen
    if (hilfeSeiten && !leer) box.appendChild(h("div", { class: "tb-hleg", title: "Der kleine Balken im Kästchen zeigt je Schüler und Seite, wie die Aufgaben gelöst wurden (Tooltip: Anzahl, Tipps, Lösungen)." },
      h("b", { text: "Balken im Kästchen = wie gelöst:" }), ["sofort", "versuche", "tipp", "loesung"].map(function (k) { var x = KFHilfe.ST[k]; return h("span", {}, h("i", { style: "background:" + x.c }), x.l); })));
    if (zOk && !leer) box.appendChild(h("div", { class: "tb-hleg tb-zhin", title: "Quelle: Seitenzeit-Messung der Lernseiten" },
      h("b", { text: "Gesamtzeit = Zeit mit geöffneter Lernseite" }), h("span", { text: szHinweis(d, zSc) })));
    if (!leer && tabSchmal()) {   // G5: Hinweis + Schatten, wenn Spalten rechts außerhalb liegen (14.12.2026: auch ohne Gesamtzeit)
      var heatEl = box.querySelector(".heat"), zWisch = h("p", { class: "tb-zwisch muted", hidden: true, text: zOk ? "Tabelle nach rechts wischen für Gesamtzeit" : "Tabelle nach rechts wischen für weitere Spalten" });
      if (heatEl) {
        heatEl.parentNode.insertBefore(zWisch, heatEl);
        var zPruef = function () {
          if (!heatEl.isConnected) return;
          var need = heatEl.scrollWidth > heatEl.clientWidth + 2, amEnde = heatEl.scrollLeft + heatEl.clientWidth >= heatEl.scrollWidth - 2;
          zWisch.hidden = !need || amEnde;
          heatEl.classList.toggle("tb-zscroll", need && !amEnde);
        };
        setTimeout(zPruef, 0);
        heatEl.addEventListener("scroll", zPruef);
      }
    }
    box.setAttribute("data-gesamt", String(v.sch.length));
    such.addEventListener("input", function () { S.dashSuche = such.value; tabSucheAnwenden(box); });
    if (q) tabSucheAnwenden(box);
    return box;
  }

  function teacherDash() {
    if (!S.dash) {
      if (S.dashLoading) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Fortschritt wird geladen … (beim ersten Mal ca. 5–10 Sekunden)" }));
      return h("div", { class: "glass empty" }, h("p", { class: "muted", text: S.dashErr || "Noch keine Daten." }), h("div", { style: "margin-top:12px" }, h("button", { class: "btn small", text: "Erneut versuchen", onclick: function () { loadDash(true); } })));
    }
    if (!S.dash.seiten) return h("div", { class: "glass empty" }, h("p", { class: "muted", text: "Das Backend liefert noch keine Altdaten (neue Code.gs-Version fehlt, siehe DEPLOY-dashboard.md)." }));
    var d = S.dash; tabRestore(); var now = Date.now(), week = 0, started = 0;
    var vU = dashView(true), lzBox = lzOk(d) && vU.sch.length ? lzKlassenBox(d, vU) : null;   // 24.11.2026: Überblick unabhängig von den Tabellenfiltern
    var v = dashView();
    v.sch.forEach(function (s) { if (aktiv7(d, s)) week++; if (s._any) started++; });
    var bad = (d.quellen || []).filter(function (q) { return !q.ok; });
    var srcLine = h("div", { class: "src" }, "Stand " + new Date(d.erzeugt || now).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) + " · ",
      (d.quellen || []).map(function (q) { return h("span", { class: q.ok ? "ok" : "bad", title: q.ok ? (q.n + " Zeilen gelesen" + (q.zugeordnet != null ? ", " + q.zugeordnet + " zugeordnet" : "") + (q.nichtZugeordnet ? ", " + q.nichtZugeordnet + " nicht zuordenbar" : "")) : (q.fehler || "nicht lesbar"), text: (q.ok ? "✓ " : "⚠ ") + q.titel.replace(/ \(.*\)/, "") + " "}); }),
      h("button", { class: "btn ghost small", disabled: S.dashLoading ? true : null, text: S.dashLoading ? "Lädt …" : "↻ Aktualisieren", onclick: function () { loadDash(true); } }));
    var tb = dashTabelle(d, v);
    if (!S.radar && !S.radarLoading) loadRadar(false);
    var dCtx = tkCtx(S.dashKlasse);
    var dHelpers = { cls: cls, ctext: ctext, cdesc: cdesc, r1: r1, fdt: fdt, aktiv7: aktiv7 };
    dCtx.beamerHref = (S.sess && S.sess.rolle === "lehrer") ? (PORTAL_BASE + "klassen-beamer.html" + (S.dashKlasse ? "?klasse=" + encodeURIComponent(S.dashKlasse) : "")) : "";
    dCtx.gamiEl = (window.KFGami && KFGami.lehrerLink && S.dashKlasse) ? KFGami.lehrerLink(S.dashKlasse) : null;
    dCtx.abenteuerEl = (window.KFAbenteuer && KFAbenteuer.lehrerKnopf) ? KFAbenteuer.lehrerKnopf(function () { return S.seiten.filter(kopSichtbar); }) : null;
    return h("div", {}, wahlLeiste(bereichSel(), klasseSel(v.klassen, S.dashKlasse, function (k) { S.dashKlasse = k; loadRadar(true); render(); })),
      bad.length > 0 && h("div", { class: "banner", text: "Nicht lesbar: " + bad.map(function (q) { return q.titel; }).join(", ") + ". Die übrigen Daten sind trotzdem aktuell. (Zugriff/Freigabe prüfen, dann „Aktualisieren“.)" }),
      srcLine,
      window.LehrerToolkit ? window.LehrerToolkit.cockpitBar(h, d, v, dCtx, dHelpers) : null,
      window.LehrerToolkit ? window.LehrerToolkit.radarSection(h, dCtx) : null,
      !S.dashKlasse ? classCards(d, vU) : null,
      lzBox,
      window.KFMotivLehrer && lzOk(d) && vU.sch.length ? KFMotivLehrer.box(h, d, vU, { titel: S.dashKlasse ? "Klasse " + S.dashKlasse : "", open: function (id) { openDetail(id); } }) : null,
      lzOk(d) && v.sch.length ? null : h("div", { class: "tiles" }, [[v.sch.length, "Schüler"], [week, "aktiv (7 Tage)"], [started, "mit Fortschritt"], [v.sch.length - started, "ohne Fortschritt"]].map(function (t) { return h("div", { class: "tile glass" }, h("b", { text: String(t[0]) }), h("span", { text: t[1] })); })),
      lzOk(d) && v.sch.length ? null : h("div", { class: "aklg", title: "Gezählt werden nur Minuten mit geöffneter Lernseite und Bedienung (Tippen/Scrollen) in der letzten Minute, nur bei Anmeldung im Portal." },
        h("span", { class: "akbar" }), h("span", { text: "Aktivität: Ø Minuten pro Tag, letzte 7 Tage, Ziel " + AK_ZIEL + " · ↑↓ Trend zu den 7 Tagen davor · x/7 aktive Tage" + (d.aktivMin && d.aktivMin.seit ? " · Messung seit " + akFmtDay(d.aktivMin.seit) : " · noch keine Daten") })),
      tb,
      lzOk(d) && v.sch.length ? null : szClassBox(d, v),
      hilfeBoxes(d, v),
      h("div", { class: "legend" }, [["c0", "nicht begonnen"], ["c1", "< 33 %"], ["c2", "33–66 %"], ["c3", "> 66 %"], ["c4", "fertig / Test ≥ 85 %"], ["cz", "Test nur begonnen"], ["cn", "Anzahl (ohne Prozent)"]].map(function (l) { return h("span", {}, h("i", { class: l[0] }), l[1]); })),
      h("p", { class: "note", text: "Zahl = Prozent bzw. Aufgaben, ✓ = fertig, Tests in Prozent (Tooltip: Punkte, Note). Klick auf einen Namen öffnet die Details mit Lernzeit und Verlauf." }),
      S.dashDetail ? detailSheet(v) : null);
  }

  boot();
})();

;
/* === kf-fach-glass.js === */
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

;
/* === kf-wartung.js === */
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

