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
