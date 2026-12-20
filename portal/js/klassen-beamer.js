/* KM-135 (18.12.2026, lokal): Zentrale Klassen-Beamer-Ansicht im Lehrerportal.
   Nur Lehrkraft / Superuser / Vertretung (Portal-Sitzung tfgs_portal_v1, kein zweiter Login). Klasse waehlen -> live aktiv, offene Seiten,
   anonymer Klassenfortschritt je offener Seite, Countdown mit Gong, Klassen-Ruhe-Modus (alle KlasseFit-Seiten der Klasse).
   Abfrage klive_klasse alle 15 s, nie zwei gleichzeitig, nach Fehlern 30/60/120 s Pause. Es werden nur Aggregate angezeigt, nie Namen. */
(function () {
  "use strict";
  var W = window, D = document, SESS = "tfgs_portal_v1", LSK = "kfkb_klasse", TAKT = 15000;
  if (W.KF_KB_TEST && W.KF_KB_TEST.takt) TAKT = W.KF_KB_TEST.takt;
  var KLASSEN = ["5a", "5b", "6a", "6b", "7a", "7b", "8a", "8b", "9a", "9b", "9s", "10a"];
  var klasse = "8b", letzt = null, ruheAn = false, ladeT = 0, laeuft = false, fehler = 0, gen = 0;
  var cd = { ende: 0, rest: 0, laeuft: false };
  function $(q) { return D.querySelector(q); }
  function jget(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function sess() { var s = jget(SESS); return s && s.token && s.benutzer ? s : null; }
  function darf(s) { return !!s && (s.rolle === "lehrer" || s.rolle === "superuser" || /^vertretung/i.test(String(s.benutzer || ""))); }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function api() { if (W.KF_KB_API) return W.KF_KB_API; if (W.KF_BACKEND_ACTIVE || W.KF_BACKEND === "pb") return (W.KF_BACKEND_BASE || "/api/gas/") + "portal"; return W.PORTAL_API || "/api/gas/portal"; }
  function post(body) {
    var s = sess(); if (!s) return Promise.resolve({ ok: false, login: true });
    body.token = s.token;
    var ctl = W.AbortController ? new AbortController() : null, to = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : 0;
    return fetch(api(), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }, function () { return { ok: false, netz: true }; })
      .then(function (j) { if (to) clearTimeout(to); return j; }, function () { if (to) clearTimeout(to); return { ok: false, netz: true }; });   // auch kaputte/HTML-Antwort -> Schleife laeuft weiter
  }

  function aufbau() {
    $("#kkl").innerHTML =
      '<header class="kfb-kopf"><div class="kfb-titel"><small>Klassen-Beamer · Lehrerportal</small><h1>Klasse <span id="kklK">' + esc(klasse) + '</span></h1></div>' +
      '<div class="kkl-klassen" role="group" aria-label="Klasse wählen">' + KLASSEN.map(function (k) { return '<button type="button" data-k="' + k + '">' + k + '</button>'; }).join("") + '</div>' +
      '<div class="kfb-chips"><span class="kfb-chip" id="kklStand">lädt …</span><a class="kfb-chip kfb-link" href="./?lehrer">↩ Lehrerportal</a></div></header>' +
      '<main class="kkl-haupt">' +
      '<section class="kfb-karte kkl-live"><div class="kkl-h">🟢 Live aktiv</div><div class="zahl"><b id="kklLive">–</b> <small style="font-size:.45em">von <span id="kklN">–</span></small></div>' +
      '<div class="txt">arbeiten gerade online</div><div class="kkl-bar" style="margin-top:.6rem"><i id="kklLiveBar" style="width:0"></i></div><div class="sub" id="kklLiveSub"></div></section>' +
      '<div class="kkl-spalte"><section class="kfb-karte"><h2 class="kkl-h">📚 Gerade geöffnet</h2><div id="kklSeiten"></div></section>' +
      '<section class="kfb-karte"><h2 class="kkl-h">📈 Klassenfortschritt <small class="kkl-unter">Ø der Klasse, ohne Namen</small></h2><div id="kklFort"></div></section></div>' +
      '<div class="kkl-spalte"><section class="kfb-karte"><h2 class="kkl-h">⏱ Countdown</h2><div class="cd" id="cdZeit">00:00</div><p id="cdText" style="text-align:center;margin:.2rem 0 .5rem;color:var(--mut)">Countdown für die Arbeitsphase</p>' +
      '<div class="kkl-cd-k" id="cdK"></div><div class="kkl-toene" id="tonK" style="margin-top:.5rem"></div></section>' +
      '<section class="kfb-karte kkl-ruhe-karte"><button type="button" class="kfb-ruhe-btn" id="ruheBtn">✋ Ruhe-Modus</button><p id="ruheInfo">Sperrt alle Schülergeräte der Klasse <span class="rk"></span> auf allen KlasseFit-Seiten (endet nach 20 Min. von selbst).</p></section></div>' +
      '</main>' +
      '<div class="kfb-ovl" id="ovl" role="alertdialog"><div><div class="hand">✋</div><h2>Stopp – Hände weg,<br>Blick nach vorn!</h2><p id="ovlSub"></p><button type="button" class="kfb-ruhe-btn aus" id="ovlAus">🔓 Ruhe-Modus beenden</button></div></div>';
    $("#kklFuss").hidden = false;
    Array.prototype.forEach.call(D.querySelectorAll(".kkl-klassen button"), function (b) {
      b.addEventListener("click", function () { waehle(b.dataset.k); });
    });
    var CDMIN = [5, 10, 15, 20, 30, 45, 90];
    $("#cdK").innerHTML = CDMIN.map(function (m) { return '<button type="button" data-min="' + m + '">' + m + ' min</button>'; }).join("") +
      '<button type="button" class="hell" id="cdPause" aria-label="Pause">⏸</button><button type="button" class="hell" id="cdStop" aria-label="Stopp">⏹</button>';
    var SG = [["gong", "G", "Gong"], ["schale", "K", "Klangschale"], ["glocke", "S", "Glocke"], ["dreiklang", "D", "Dreiklang"], ["countdown", "C", "3-2-1"]];
    $("#tonK").innerHTML = SG.map(function (x) { return '<button type="button" class="hell" data-sg="' + x[0] + '"><kbd>' + x[1] + '</kbd> ' + x[2] + '</button>'; }).join("");
    Array.prototype.forEach.call(D.querySelectorAll("[data-min]"), function (b) { b.addEventListener("click", function () { cdStart(+b.dataset.min); }); });
    $("#cdPause").addEventListener("click", function () { if (cd.laeuft) { cd.rest = Math.max(0, cd.ende - Date.now()); cd.laeuft = false; this.textContent = "▶"; } else if (cd.rest > 0) { cd.ende = Date.now() + cd.rest; cd.laeuft = true; this.textContent = "⏸"; } cdSave(); cdZeig(); });
    $("#cdStop").addEventListener("click", function () { cd.laeuft = false; cd.rest = 0; $("#cdText").textContent = "Countdown für die Arbeitsphase"; cdSave(); cdZeig(); });
    Array.prototype.forEach.call(D.querySelectorAll("[data-sg]"), function (b) { b.addEventListener("click", function () { if (W.Signale) W.Signale.play(b.dataset.sg); }); });
    $("#ruheBtn").addEventListener("click", function () { ruheSetzen(!ruheAn); });
    $("#ovlAus").addEventListener("click", function () { ruheSetzen(false); });
    setInterval(cdZeig, 250);
  }

  function waehle(k) {
    if (KLASSEN.indexOf(k) < 0) k = "8b";
    klasse = k; gen++; letzt = null; lset(LSK, JSON.stringify(k));
    $("#kklK").textContent = k;
    Array.prototype.forEach.call(D.querySelectorAll(".kkl-klassen button"), function (b) { b.classList.toggle("an", b.dataset.k === k); });
    Array.prototype.forEach.call(D.querySelectorAll(".rk"), function (x) { x.textContent = k; });
    ruheZeig(false); cdLaden(); laden(true);
    try { history.replaceState(null, "", "?klasse=" + encodeURIComponent(k)); } catch (e) {}
  }

  function zeichne(d) {
    letzt = d;
    if (!d || !d.ok) {
      $("#kklStand").textContent = d && d.relogin ? "Bitte im Portal als Lehrkraft anmelden" : (d && /unbekannte Aktion/.test(String(d.error || "")) ? "Server-Update für den Klassen-Beamer fehlt noch" : "Gerade nicht abrufbar – neuer Versuch folgt");
      return;
    }
    var N = +d.anzahl || 0, live = +d.live || 0;
    $("#kklLive").textContent = live; $("#kklN").textContent = N;
    $("#kklLiveBar").style.width = (N ? Math.min(100, Math.round(100 * live / N)) : 0) + "%";
    $("#kklLiveSub").textContent = "Live = in den letzten " + String(Math.round((+d.fensterSek || 150) / 60 * 10) / 10).replace(".", ",") + " Minuten auf einer KlasseFit-Seite (sichtbarer Tab)";
    var maxN = Math.max(1, live), s = d.seiten || [];
    $("#kklSeiten").innerHTML = s.length ? s.map(function (x) {
      return '<div class="kkl-zeile"><span class="nm">' + esc(x.titel || x.seite) + '</span><span class="anz"><b>' + (+x.n || 0) + '</b> ' + ((+x.n || 0) === 1 ? "Gerät" : "Geräte") + '</span>' +
        '<div class="kkl-bar"><i style="width:' + Math.round(100 * (+x.n || 0) / maxN) + '%"></i></div></div>';
    }).join("") : '<p class="kkl-leer">Gerade ist niemand aus der Klasse ' + esc(klasse) + ' online.</p>';
    var f = (d.fortschritt || []).filter(function (x) { return x && x.seite !== "portal" && (+x.begonnen || 0) > 0; });   // nur Lern-/Aufgaben-Ordner
    $("#kklFort").innerHTML = f.length ? f.map(function (x) {
      var p = Math.max(0, Math.min(100, +x.prozent || 0));
      return '<div class="kkl-zeile"><span class="nm">' + esc(x.titel || x.seite) + '</span><span class="anz"><b>' + p + ' %</b> <small>· ' + (+x.begonnen || 0) + ' von ' + N + ' begonnen</small></span>' +
        '<div class="kkl-bar f"><i style="width:' + p + '%"></i></div></div>';
    }).join("") : '<p class="kkl-leer">Sobald Schüler eine Seite öffnen, erscheint hier der Klassenfortschritt.</p>';
    ruheZeig(!!d.ruhe);
    var t = new Date(); $("#kklStand").textContent = "Stand " + ("0" + t.getHours()).slice(-2) + ":" + ("0" + t.getMinutes()).slice(-2) + " · ohne Namen";
  }

  function laden(sofort) {
    clearTimeout(ladeT);
    if (laeuft && !sofort) { ladeT = setTimeout(function () { laden(false); }, 1000); return; }
    if (D.visibilityState === "hidden" && !sofort) { ladeT = setTimeout(function () { laden(false); }, TAKT); return; }
    var g = gen; laeuft = true;
    post({ action: "klive_klasse", klasse: klasse }).then(function (r) {
      laeuft = false;
      if (g !== gen) return;
      if (r && r.ok) fehler = 0; else fehler = Math.min(fehler + 1, 3);
      zeichne(r);
      var warte = fehler ? Math.min(120000, 30000 * Math.pow(2, fehler - 1)) : TAKT;
      if (r && /unbekannte Aktion/.test(String(r.error || ""))) warte = 60000;
      ladeT = setTimeout(function () { laden(false); }, Math.max(10000, warte));
    });
  }

  function ruheZeig(an) {
    ruheAn = !!an;
    var o = $("#ovl"); if (o) o.classList.toggle("an", ruheAn);
    D.documentElement.classList.toggle("kkl-ruhe-an", ruheAn);
    var b = $("#ruheBtn"); if (b) { b.textContent = ruheAn ? "▶ Ruhe-Modus beenden" : "✋ Ruhe-Modus"; b.classList.toggle("aus", ruheAn); }
    var sub = $("#ovlSub"); if (sub) sub.textContent = "Klasse " + klasse + " – alle Schülergeräte sind gesperrt.";
  }
  function ruheSetzen(an) {
    var b = $("#ruheBtn"); b.disabled = true;
    post({ action: "klive_ruhe_set", klasse: klasse, an: !!an }).then(function (r) {
      b.disabled = false;
      if (r && r.ok) { ruheZeig(!!r.an); $("#ruheInfo").textContent = r.an ? "Ruhe-Modus AN für " + klasse + " (endet spätestens nach 20 Min. von selbst)." : "Ruhe-Modus aus – die Schüler können weiterarbeiten."; return; }
      $("#ruheInfo").textContent = "⚠️ Ruhe-Modus konnte nicht geschaltet werden" + (r && /unbekannte Aktion/.test(String(r.error || "")) ? " – das Server-Update fehlt noch." : " (" + ((r && r.error) || "keine Verbindung") + ").");
    });
  }

  /* Countdown je Klasse, übersteht Neuladen (Ende als Zeitstempel) */
  function cdKey() { return "kfkb_cd_" + klasse; }
  function cdSave() { lset(cdKey(), JSON.stringify({ ende: cd.laeuft ? cd.ende : 0, rest: cd.laeuft ? 0 : cd.rest })); }
  function cdLaden() { cd = { ende: 0, rest: 0, laeuft: false }; var cs = jget(cdKey()); if (cs && cs.ende > Date.now()) { cd.ende = cs.ende; cd.laeuft = true; } else if (cs && cs.rest > 0) cd.rest = cs.rest; $("#cdPause").textContent = "⏸"; $("#cdText").textContent = "Countdown für die Arbeitsphase"; cdZeig(); }
  function cdZeig() {
    var el = $("#cdZeit"); if (!el) return;
    var rest = cd.laeuft ? Math.max(0, cd.ende - Date.now()) : cd.rest, s = Math.ceil(rest / 1000);
    el.textContent = ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2);
    el.classList.toggle("knapp", cd.laeuft && s <= 60);
    if (cd.laeuft && rest <= 0) { cd.laeuft = false; cd.rest = 0; cdSave(); $("#cdText").textContent = "⏰ Zeit ist um!"; if (W.Signale) W.Signale.play("gong"); }
  }
  function cdStart(min) { cd.ende = Date.now() + min * 60000; cd.laeuft = true; $("#cdPause").textContent = "⏸"; $("#cdText").textContent = "Noch so viel Zeit für diese Phase"; cdSave(); cdZeig(); }

  function init() {
    var root = $("#kkl");
    if (!darf(sess())) {
      root.innerHTML = '<section class="kkl-gate"><h1>🔒 Nur für Lehrkräfte</h1><p>Der Klassen-Beamer öffnet sich mit deinem Lehrkraft-Konto im KlasseFit-Portal – ohne zweites Passwort.</p><p><a href="./?weiter=' + encodeURIComponent("portal/klassen-beamer.html") + '">Zum Portal →</a></p></section>';
      return;
    }
    var q = /[?&]klasse=([0-9]{1,2}[a-z])/.exec(location.search || ""), gem = jget(LSK);
    aufbau();
    waehle(q ? q[1] : (typeof gem === "string" ? gem : "8b"));
    D.addEventListener("visibilitychange", function () { if (D.visibilityState === "visible") laden(true); });
  }
  W.KFKlassenBeamer = { _laden: function () { laden(true); }, _klasse: function () { return klasse; } };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init); else init();
})();
