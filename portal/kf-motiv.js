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
