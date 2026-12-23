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
