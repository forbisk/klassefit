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
