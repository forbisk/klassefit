/* Kopie aus informatik6-medien (Countdown-Taste Z→C, weil das Deck Z für die Zufallsnummer nutzt) */
/* =========================================================
   Aufmerksamkeits-Signale („Ton-Knöpfe“) für laute Momente in der Klasse
   🔔 unten rechts in der Leiste öffnet das Signal-Feld. Tasten:
     G = Gong · K = Klangschale · S = Schulglocke · D = Dreiklang „Achtung bitte“
     C = Countdown 3-2-1 · (alternativ Umschalt + 1 … 5, Umschalt + 6 = Flüster-Banner)
   Töne werden mit der Web Audio API erzeugt (keine Audiodateien, offline, kein CDN).
   Zu jedem Ton erscheint 4 s lang ein großes Bild-Signal (Klick / Esc = weg).
   Einstellungen (Lautstärke, stumm, Bild-Signal an/aus) merkt sich der Browser (localStorage „signale.v1“).
   Gong wie in Mathe 7 (gong.js), nur wärmer und mit Nachhall.
   ========================================================= */
(function(){
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;
  var LS = 'signale.v1';
  var cfg = { vol:0.8, mute:false, bild:true };
  try{ var sv = JSON.parse(localStorage.getItem(LS)||'null'); if(sv){ for(var k in cfg) if(k in sv) cfg[k]=sv[k]; } }catch(e){}
  function save(){ try{ localStorage.setItem(LS, JSON.stringify(cfg)); }catch(e){} }

  /* ---------------- Klang-Bausteine ---------------- */
  // Teilton: Sinus (oder andere Form) mit kurzem Anschlag und exponentiellem Ausklingen
  function partial(c, out, t, f, amp, decay, o){
    o = o||{}; var att = o.att||0.006;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type||'sine'; osc.frequency.setValueAtTime(f, t);
    if(o.bend) osc.frequency.exponentialRampToValueAtTime(f*o.bend, t+(o.bendT||0.08));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t+att);
    g.gain.exponentialRampToValueAtTime(0.0001, t+att+decay);
    osc.connect(g); g.connect(out); osc.start(t); osc.stop(t+att+decay+0.05);
    return osc;
  }
  // Pseudo-Zufall mit festem Startwert → jedes Mal derselbe Klang
  function rng(seed){ var s = seed>>>0; return function(){ s = (s*1664525+1013904223)>>>0; return s/4294967296*2-1; }; }
  function noiseBuf(c, dur, seed){
    var n = Math.max(1, Math.round(c.sampleRate*dur)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), r = rng(seed||7);
    for(var i=0;i<n;i++) d[i] = r();
    return b;
  }
  // Schlägel-Geräusch (gefiltertes Rauschen), macht den Anschlag „echt“
  function mallet(c, out, t, amp, dur, ftype, freq, q){
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf(c, dur+0.02, 11); f.type = ftype||'lowpass'; f.frequency.value = freq||1500; f.Q.value = q||0.7;
    g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t+dur+0.02);
  }

  /* ---------------- Die Signale ---------------- */
  var SYN = {
    // 1) Gong – warm, langer Nachklang (Grundton G4 wie in Mathe 7, dazu tiefe Oktave und leichte Schwebung)
    gong: function(c, out, t){
      [[196,0.30,5.0],[392,0.55,4.6],[393.6,0.32,4.6],[588,0.20,3.0],[784,0.24,3.2],[931,0.08,1.8],[1176,0.10,2.0],[1568,0.04,1.2]]
        .forEach(function(p){ partial(c, out, t, p[0], p[1], p[2], {att:0.018}); });
      mallet(c, out, t, 0.35, 0.09, 'lowpass', 1100);
      return 5.2;
    },
    // 2) Klangschale – weich, sehr lang, mit „Wabern“ (Schwebung der Teiltöne)
    schale: function(c, out, t){
      var f = 330;
      [[1,0.46,7.5],[1.0045,0.30,7.5],[2.76,0.26,5.5],[2.765,0.16,5.5],[5.40,0.10,3.2],[8.93,0.035,1.8]]
        .forEach(function(p){ partial(c, out, t, f*p[0], p[1], p[2], {att:0.012}); });
      mallet(c, out, t, 0.12, 0.06, 'lowpass', 700);
      return 7.6;
    },
    // 3) Schulglocke – hell, „ding-ding“
    glocke: function(c, out, t){
      var f = 1046.5;
      [0, 0.42].forEach(function(dt){
        var s = t+dt;
        [[0.5,0.10,1.6],[1,0.42,1.8],[2.0,0.16,0.9],[2.76,0.14,0.7],[4.07,0.07,0.4],[5.4,0.05,0.3]]
          .forEach(function(p){ partial(c, out, s, f*p[0], p[1], p[2], {att:0.002}); });
        mallet(c, out, s, 0.10, 0.02, 'highpass', 3000);
      });
      return 2.4;
    },
    // 4) Aufmerksamkeits-Dreiklang – aufsteigend C5 · E5 · G5 („Achtung bitte“, wie am Bahnhof)
    dreiklang: function(c, out, t){
      [523.25, 659.25, 783.99].forEach(function(f, i){
        var s = t + i*0.34, last = i===2;
        partial(c, out, s, f, 0.42, last?2.6:1.9, {att:0.004});
        partial(c, out, s, f*2, 0.08, 1.0, {att:0.004});
        partial(c, out, s, f*4, 0.10, 0.35, {att:0.002});
        partial(c, out, s, f*1.0025, 0.12, last?2.6:1.9, {att:0.004});
      });
      return 3.4;
    },
    // 5) Countdown 3-2-1 – drei Holzblock-Ticks, dann ein heller Schlussklang
    countdown: function(c, out, t){
      [0,1,2].forEach(function(i){
        var s = t+i;
        partial(c, out, s, 1250, 0.45, 0.10, {att:0.001, bend:0.8, bendT:0.05});
        partial(c, out, s, 2600, 0.10, 0.04, {att:0.001});
        mallet(c, out, s, 0.18, 0.03, 'bandpass', 2000, 1.5);
      });
      var e = t+3;
      [[1046.5,0.32,2.2],[1318.5,0.22,2.0],[1568,0.22,2.2],[2093,0.06,0.8],[523.25,0.14,2.0]]
        .forEach(function(p){ partial(c, out, e, p[0], p[1], p[2], {att:0.004}); });
      return 5.4;
    },
    // Flüster-Banner an: ein ganz leiser, kurzer Klang (nur zur Bestätigung)
    fluester: function(c, out, t){
      partial(c, out, t, 880, 0.12, 0.9, {att:0.01}); partial(c, out, t+0.12, 659.25, 0.10, 1.2, {att:0.01});
      return 1.5;
    }
  };

  var SIGNALE = [
    {id:'gong',      key:'G', icon:'🔔', name:'Gong',          emoji:'👀', title:'Stopp – Augen nach vorn!', sub:'Alles hinlegen und zu mir schauen.', col:'#0d9aa8'},
    {id:'schale',    key:'K', icon:'🥣', name:'Klangschale',   emoji:'🤫', title:'Leise bitte',              sub:'Einmal tief durchatmen … und nur noch flüstern.', col:'#8e4fd8'},
    {id:'glocke',    key:'S', icon:'🛎️', name:'Schulglocke',   emoji:'✋', title:'Hände hoch!',              sub:'Wer mich hört, hebt die Hand – und ist leise.', col:'#cc860a'},
    {id:'dreiklang', key:'D', icon:'🎵', name:'Dreiklang',     emoji:'👂', title:'Achtung bitte!',           sub:'Kurz zuhören – gleich geht es weiter.', col:'#2f7fe0'},
    {id:'countdown', key:'C', icon:'⏳', name:'Countdown 3-2-1', emoji:'😊', title:'Ruhe – danke!',          sub:'Augen nach vorn.', col:'#22a45d'}
  ];
  var BY = {}; SIGNALE.forEach(function(s,i){ s.n=i+1; BY[s.id]=s; });

  /* ---------------- Audio-Kette: Signal → Lautstärke → Nachhall → Begrenzer ---------------- */
  function impulse(c, dur, decay){
    var n = Math.round(c.sampleRate*dur), b = c.createBuffer(2, n, c.sampleRate);
    for(var ch=0; ch<2; ch++){ var d=b.getChannelData(ch), r=rng(ch?99:42), lp=0;
      for(var i=0;i<n;i++){ lp = lp*0.55 + r()*0.45; d[i] = lp*Math.pow(1-i/n, decay); } }
    return b;
  }
  function chain(c){
    var input = c.createGain(), vol = c.createGain(), comp = c.createDynamicsCompressor(), rev = c.createConvolver(), wet = c.createGain();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    rev.buffer = impulse(c, 2.4, 3.2); wet.gain.value = 0.22;
    input.connect(vol); vol.connect(comp); vol.connect(rev); rev.connect(wet); wet.connect(comp); comp.connect(c.destination);
    return { input:input, vol:vol };
  }
  var ctx = null, bus = null, voice = null;
  function audio(){
    if(!AC) return null;
    try{
      if(!ctx){ ctx = new AC(); bus = chain(ctx); }
      if(ctx.state === 'suspended' && ctx.resume) ctx.resume();
    }catch(e){ ctx = null; }
    return ctx;
  }
  function applyVol(){ if(bus) bus.vol.gain.setTargetAtTime(cfg.mute ? 0 : cfg.vol, ctx.currentTime, 0.02); }
  function sound(id){
    if(cfg.mute || !SYN[id]) return false;
    var c = audio(); if(!c) return false;
    applyVol();
    var now = c.currentTime;
    if(voice){ try{ voice.gain.cancelScheduledValues(now); voice.gain.setValueAtTime(voice.gain.value, now); voice.gain.linearRampToValueAtTime(0.0001, now+0.12); }catch(e){} var old=voice; setTimeout(function(){ try{ old.disconnect(); }catch(e){} }, 400); }
    voice = c.createGain(); voice.connect(bus.input);
    // Der Begrenzer (Compressor) braucht nach dem Start ~0,5 s zum Einschwingen → erstes Signal ggf. kurz verzögern
    SYN[id](c, voice, Math.max(now+0.03, 0.5));
    return true;
  }
  // Auf die erste Bedienung warten (Autoplay-Sperre der Browser): Audio dann sofort freischalten
  function unlock(){ if(ctx && ctx.state==='running') return; audio(); }
  ['pointerdown','keydown','touchstart'].forEach(function(ev){ document.addEventListener(ev, unlock, {capture:true, passive:true}); });

  /* ---------------- Oberfläche ---------------- */
  function $(s, r){ return (r||document).querySelector(s); }
  function el(tag, cls, html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }
  var host, ovl, panel, banner, hudBtn, hideT, cdT = [], visible = null;

  function clearTimers(){ clearTimeout(hideT); cdT.forEach(clearTimeout); cdT = []; }
  function hideOverlay(){
    clearTimers(); if(!ovl) return;
    ovl.classList.remove('sg-show'); visible = null;
  }
  function showOverlay(s){
    clearTimers();
    ovl.style.setProperty('--sg-c', s.col);
    ovl.className = 'sg-overlay sg-'+s.id;
    var cd = s.id==='countdown';
    ovl.innerHTML = '<div class="sg-rings"><i></i><i></i><i></i></div>'+
      '<div class="sg-card">'+
        (cd ? '<div class="sg-count">3</div>' : '<div class="sg-emoji">'+s.emoji+'</div>')+
        '<div class="sg-title">'+(cd ? 'Gleich ist Ruhe …' : s.title)+'</div>'+
        '<div class="sg-sub">'+(cd ? 'Wir zählen gemeinsam runter.' : s.sub)+'</div>'+
      '</div>'+
      '<div class="sg-hint">Klick oder Esc = schließen</div><div class="sg-time"><b></b></div>';
    var total = cd ? 5500 : 4000;
    var bar = $('.sg-time b', ovl); bar.style.animationDuration = total+'ms';
    void ovl.offsetWidth; ovl.classList.add('sg-show'); visible = s.id;
    if(cd){
      [2,1].forEach(function(n, i){ cdT.push(setTimeout(function(){ var e=$('.sg-count',ovl); if(e){ e.textContent=n; e.classList.remove('sg-pop'); void e.offsetWidth; e.classList.add('sg-pop'); } }, (i+1)*1000+30)); });
      cdT.push(setTimeout(function(){
        var card=$('.sg-card',ovl); if(!card) return;
        card.innerHTML = '<div class="sg-emoji sg-pop">'+s.emoji+'</div><div class="sg-title">'+s.title+'</div><div class="sg-sub">'+s.sub+'</div>';
      }, 3030));
    }
    hideT = setTimeout(hideOverlay, total);
  }
  function trigger(id){
    var s = BY[id]; if(!s) return;
    closePanel();
    var played = sound(id);
    if(cfg.bild || id==='countdown') showOverlay(s);
    if(hudBtn){ hudBtn.classList.remove('sg-ring'); void hudBtn.offsetWidth; hudBtn.classList.add('sg-ring'); }
    document.dispatchEvent(new CustomEvent('signale:play', {detail:{id:id, sound:played}}));
  }
  function toggleBanner(force){
    var on = force!=null ? force : !banner.classList.contains('sg-show');
    banner.classList.toggle('sg-show', on);
    var t = panel && $('[data-sg=fluester]', panel); if(t) t.classList.toggle('sg-active', on);
    if(on) sound('fluester');
    return on;
  }

  function openPanel(){ panel.classList.add('sg-show'); hudBtn.classList.add('sg-open'); hudBtn.setAttribute('aria-expanded','true'); }
  function closePanel(){ if(!panel) return; panel.classList.remove('sg-show'); if(hudBtn){ hudBtn.classList.remove('sg-open'); hudBtn.setAttribute('aria-expanded','false'); } }
  function togglePanel(){ if(panel.classList.contains('sg-show')) closePanel(); else openPanel(); }

  function buildPanel(){
    panel = el('div','sg-panel noswipe');
    panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','Aufmerksamkeits-Signale');
    var tiles = SIGNALE.map(function(s){
      return '<button type="button" class="sg-tile" data-sg="'+s.id+'" style="--sg-c:'+s.col+'" title="'+s.name+' (Taste '+s.key+')">'+
        '<span class="sg-ti emoji">'+s.icon+'</span><span class="sg-tn">'+s.name+'</span><span class="sg-tt">„'+s.title+'“</span><span class="sg-k">'+s.key+'</span></button>';
    }).join('') +
      '<button type="button" class="sg-tile sg-toggle" data-sg="fluester" style="--sg-c:#5b5bd6" title="Flüster-Banner an/aus (Umschalt + 6)">'+
        '<span class="sg-ti emoji">🤫</span><span class="sg-tn">Flüster-Banner</span><span class="sg-tt">bleibt oben, bis aus</span><span class="sg-k">⇧6</span></button>';
    panel.innerHTML =
      '<div class="sg-head"><b>🔔 Aufmerksamkeits-Signale</b><span>Ton + großes Bild-Signal</span><button type="button" class="sg-x" title="Schließen (Esc)">✕</button></div>'+
      '<div class="sg-grid">'+tiles+'</div>'+
      '<div class="sg-opts">'+
        '<button type="button" class="sg-mute" title="Ton aus / an"></button>'+
        '<label class="sg-vol">Lautstärke <input type="range" min="0" max="100" step="5" aria-label="Lautstärke"></label>'+
        '<label class="sg-chk"><input type="checkbox"> Bild-Signal zeigen</label>'+
      '</div>';
    var range = $('input[type=range]', panel), chk = $('input[type=checkbox]', panel), mute = $('.sg-mute', panel);
    function sync(){ range.value = Math.round(cfg.vol*100); chk.checked = cfg.bild; mute.textContent = cfg.mute ? '🔇 Ton aus' : '🔊 Ton an'; mute.classList.toggle('sg-muted', cfg.mute); panel.classList.toggle('sg-is-muted', cfg.mute); }
    sync();
    range.addEventListener('input', function(){ cfg.vol = range.value/100; if(cfg.vol>0) cfg.mute=false; save(); sync(); if(ctx) applyVol(); });
    range.addEventListener('change', function(){ if(!cfg.mute) sound('fluester'); });   // kurze Hörprobe
    chk.addEventListener('change', function(){ cfg.bild = chk.checked; save(); });
    mute.addEventListener('click', function(){ cfg.mute = !cfg.mute; save(); sync(); if(ctx) applyVol(); });
    panel.addEventListener('click', function(e){
      e.stopPropagation();
      var b = e.target.closest('[data-sg]'); if(b){ if(b.dataset.sg==='fluester'){ toggleBanner(); closePanel(); } else trigger(b.dataset.sg); return; }
      if(e.target.closest('.sg-x')) closePanel();
    });
    host.appendChild(panel);
  }

  function onKey(e){
    if(e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    var t = e.target;
    if(t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.tagName==='SELECT' || t.isContentEditable || (t.closest && t.closest('.xp,#gate,[contenteditable]')))) return;
    if(document.documentElement.classList.contains('gated') || document.getElementById('gate')) return;
    if(e.key==='Escape'){ if(visible || panel.classList.contains('sg-show')){ hideOverlay(); closePanel(); } return; }
    var id = null, k = e.key;
    if(e.shiftKey && /^Digit[1-6]$/.test(e.code||'')){ var n = +e.code.slice(5); if(n===6){ toggleBanner(); e.preventDefault(); return; } id = SIGNALE[n-1].id; }
    else if(k && k.length===1){ var up = k.toUpperCase(); SIGNALE.forEach(function(s){ if(s.key===up) id = s.id; }); }
    if(!id) return;
    e.preventDefault();
    trigger(id);
  }

  function init(){
    var stage = document.getElementById('stage');
    if(!stage || !document.querySelector('#stage .slide')) return;   // nur in der Präsentation (nicht in heft.html)
    if(document.body.classList.contains('embed') || /[?&]embed/.test(location.search)) return;
    host = stage;
    ovl = el('div','sg-overlay'); ovl.setAttribute('role','alert'); host.appendChild(ovl);
    ovl.addEventListener('click', function(e){ e.stopPropagation(); hideOverlay(); });
    banner = el('div','sg-banner noswipe','<span class="emoji">🤫</span> <b>Flüster-Modus</b> – nur leise reden <button type="button" title="Banner ausblenden">✕</button>');
    banner.addEventListener('click', function(e){ e.stopPropagation(); toggleBanner(false); });
    host.appendChild(banner);
    buildPanel();
    hudBtn = el('button','sg-hudbtn','<span class="emoji">🔔</span>');
    hudBtn.type='button'; hudBtn.title='Aufmerksamkeits-Signale (G Gong | K Klangschale | S Glocke | D Dreiklang | C Countdown)';
    hudBtn.setAttribute('aria-label','Aufmerksamkeits-Signale'); hudBtn.setAttribute('aria-haspopup','dialog'); hudBtn.setAttribute('aria-expanded','false');
    hudBtn.addEventListener('click', function(e){ e.stopPropagation(); togglePanel(); });
    var hud = document.getElementById('hud');
    if(hud){ var first = hud.querySelector('button'); hud.insertBefore(hudBtn, first); }
    else { hudBtn.classList.add('sg-float'); host.appendChild(hudBtn); }
    // Klick außerhalb schließt das Feld
    document.addEventListener('pointerdown', function(e){ if(panel.classList.contains('sg-show') && !panel.contains(e.target) && !hudBtn.contains(e.target)) closePanel(); }, true);
    // Hilfe (H) ergänzen
    var help = document.querySelector('#help table');
    if(help) help.insertAdjacentHTML('beforeend','<tr class="sg-helprow"><td>G, K, S, D, C</td><td>🔔 Gong, Klangschale, Schulglocke, Dreiklang, Countdown (auch ⇧ 1–5)</td></tr>');
    document.addEventListener('keydown', onKey);
    // Folienwechsel: Bild-Signal ausblenden, damit die neue Folie frei ist
    window.addEventListener('hashchange', function(){ if(visible && visible!=='countdown') hideOverlay(); });
  }

  window.Signale = {
    list: SIGNALE, play: trigger, sound: sound, hide: hideOverlay, banner: toggleBanner,
    open: openPanel, close: closePanel, settings: cfg,
    // für die Hörproben (WAV): Signal in einen OfflineAudioContext rendern – gleiche Klangkette wie live
    render: function(id, seconds){
      var sr = 44100, dur = seconds || ({gong:6.5, schale:9, glocke:3.6, dreiklang:4.6, countdown:6.6, fluester:2.6}[id]||5);
      // 0,6 s Vorlauf (Einschwingen des Begrenzers, wie live), wird beim Speichern abgeschnitten → Signal.lead
      var oc = new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(2, Math.round(sr*(dur+0.6)), sr);
      var b = chain(oc); b.vol.gain.value = 0.8; SYN[id](oc, b.input, 0.6);
      return oc.startRendering();
    }
  };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
