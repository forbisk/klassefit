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
