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
