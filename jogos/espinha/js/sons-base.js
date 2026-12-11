/* Sons base dos mini jogos — sintetizados com Web Audio API (nenhum arquivo de áudio).
   Cada som recebe (bus, t, ...) e funciona ao vivo (AudioContext) e offline (OfflineAudioContext),
   para gerar o áudio do vídeo de demonstração. Sons contínuos devolvem { set(tt, ...), stop(tt) }. */
(function (G) {
  "use strict";
  var ruidos = new WeakMap(), irs = new WeakMap();
  function ruido(ctx) {
    var b = ruidos.get(ctx); if (b) return b;
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var d = b.getChannelData(0), s = 12345;
    for (var i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
    ruidos.set(ctx, b); return b;
  }
  function respostaSala(ctx) {
    var b = irs.get(ctx); if (b) return b;
    var n = Math.floor(ctx.sampleRate * 1.3); b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), s = 777 + c * 99;
      for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * Math.pow(1 - i / n, 3.2) * (i < 60 ? i / 60 : 1); } }
    irs.set(ctx, b); return b;
  }
  function criaBus(ctx, destino) {
    var master = ctx.createGain(); master.gain.value = .95; master.connect(destino);
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .15; comp.connect(master);
    var seco = ctx.createGain(); seco.connect(comp);
    var conv = ctx.createConvolver(); conv.buffer = respostaSala(ctx); var rg = ctx.createGain(); rg.gain.value = .3; conv.connect(rg); rg.connect(comp);
    var send = ctx.createGain(); send.connect(conv);
    return { ctx: ctx, master: master, seco: seco, send: send };
  }
  function env(p, t, a, pico, dec) { p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(Math.max(pico, 0.0002), t + a); p.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function saida(b, no, rev) { no.connect(b.seco); if (rev) { var g = b.ctx.createGain(); g.gain.value = rev; no.connect(g); g.connect(b.send); } }
  function tom(b, tipo, f, t, a, pico, dec, rev, f2, tf) {
    var o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (tf || dec)); o.connect(g); env(g.gain, t, a, pico, dec); saida(b, g, rev);
    o.start(t); o.stop(t + a + dec + .05); return o;
  }
  function chiado(b, t, dur, filtros, a, pico, dec, rev) {
    var ctx = b.ctx, s = ctx.createBufferSource(); s.buffer = ruido(ctx); s.loop = true; var ult = s;
    filtros.forEach(function (fl) { var f = ctx.createBiquadFilter(); f.type = fl[0]; f.frequency.setValueAtTime(fl[1], t); f.Q.value = fl[2] || 1;
      if (fl[3]) f.frequency.exponentialRampToValueAtTime(fl[3], t + (fl[4] || dur)); ult.connect(f); ult = f; });
    var g = ctx.createGain(); ult.connect(g); env(g.gain, t, a, pico, dec); saida(b, g, rev);
    s.start(t, (t * 7.31) % 1.5); s.stop(t + dur + .05); return g;
  }
  // voz sintética (vogal) — curva de altura [[dt, f]], formantes [[f, Q, ganho]]
  function voz(b, t, dur, alturas, formantes, pico, rev, sopro) {
    var ctx = b.ctx, o = ctx.createOscillator(); o.type = "sawtooth";
    alturas.forEach(function (a, i) { if (i === 0) o.frequency.setValueAtTime(a[1], t + a[0]); else o.frequency.linearRampToValueAtTime(a[1], t + a[0]); });
    var vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.5; vg.gain.value = alturas[0][1] * .012; vib.connect(vg); vg.connect(o.frequency);
    var ns = ctx.createBufferSource(); ns.buffer = ruido(ctx); ns.loop = true; var nsg = ctx.createGain(); nsg.gain.value = sopro == null ? .3 : sopro; ns.connect(nsg);
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + Math.min(.08, dur * .3));
    g.gain.setValueAtTime(pico, t + dur * .7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    formantes.forEach(function (f) { var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f[0]; bp.Q.value = f[1]; var fg = ctx.createGain(); fg.gain.value = f[2] * 2.2;
      o.connect(bp); nsg.connect(bp); bp.connect(fg); fg.connect(g); });
    saida(b, g, rev == null ? .3 : rev);
    o.start(t); vib.start(t); ns.start(t, (t * 3.1) % 1.5); o.stop(t + dur + .05); vib.stop(t + dur + .05); ns.stop(t + dur + .05);
  }
  var VOGAL = { a: [[760, 6, 1], [1180, 8, .55], [2500, 10, .25], [3400, 12, .12]], i: [[300, 6, 1], [2300, 9, .5], [3000, 10, .3]],
    u: [[320, 6, 1], [800, 7, .35], [2300, 10, .1]], e: [[480, 6, 1], [1900, 9, .45], [2600, 10, .2]], o: [[500, 6, 1], [880, 7, .5], [2500, 10, .12]] };

  var SONS = {
    clique: function (b, t) { tom(b, "sine", 1500, t, .002, .1, .05); tom(b, "sine", 2400, t + .01, .002, .05, .04); },
    luz: function (b, t) { // interruptor + zumbido suave da lâmpada acendendo
      chiado(b, t, .02, [["highpass", 2500, .7]], .001, .35, .02); tom(b, "triangle", 900, t, .001, .2, .04);
      tom(b, "sine", 120, t + .02, .2, .05, .5, .1); tom(b, "sine", 1760, t + .03, .01, .05, .6, .5, 2640, .3);
    },
    brilho: function (b, t) { [1568, 2093, 2637, 3136].forEach(function (f, i) { tom(b, "sine", f, t + i * .05, .002, .08, .5, .5); }); },
    erro: function (b, t) { tom(b, "sine", 440, t, .015, .12, .16, .1); tom(b, "sine", 349, t + .16, .015, .12, .25, .1); },
    metal: function (b, t, k) { k = k || 1; [[2350, .07, .09], [3720, .05, .07], [5130, .03, .06]].forEach(function (p) { tom(b, "sine", p[0] * k, t, .001, p[1], p[2], .2); }); chiado(b, t, .02, [["highpass", 4000, .7]], .002, .08, .014); },
    encaixe: function (b, t) { // "tec" de encaixe, macio
      chiado(b, t, .03, [["bandpass", 2400, 3]], .002, .22, .025); tom(b, "sine", 1500, t, .002, .12, .05); tom(b, "sine", 520, t + .005, .002, .25, .08);
    },
    rangido: function (b, t, base) { // tecido/borracha esticando (stick-slip) — set(tt, prog, vel)
      var ctx = b.ctx; base = base || 1;
      var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = "sawtooth"; o2.type = "square";
      o1.frequency.setValueAtTime(130 * base, t); o2.frequency.setValueAtTime(195 * base, t);
      var mix2 = ctx.createGain(); mix2.gain.value = .25; o2.connect(mix2);
      var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 4.5; bp.frequency.setValueAtTime(800, t);
      var am = ctx.createGain(); am.gain.value = .45;
      var lfo = ctx.createOscillator(); lfo.type = "square"; lfo.frequency.setValueAtTime(28, t); var lg = ctx.createGain(); lg.gain.value = .45; lfo.connect(lg); lg.connect(am.gain);
      var g = ctx.createGain(); g.gain.setValueAtTime(0, t);
      o1.connect(bp); mix2.connect(bp); bp.connect(am); am.connect(g); saida(b, g, .12);
      var ns = ctx.createBufferSource(); ns.buffer = ruido(ctx); ns.loop = true; var nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = 2200; nf.Q.value = .8;
      var ng = ctx.createGain(); ng.gain.setValueAtTime(0, t); ns.connect(nf); nf.connect(ng); saida(b, ng);
      [o1, o2, lfo].forEach(function (o) { o.start(t); }); ns.start(t);
      var k = 0;
      return {
        set: function (tt, prog, vel) {
          k++; var jit = 1 + Math.sin(k * 12.9898) * .035, f = (120 + 320 * Math.pow(prog, 1.3)) * jit * base;
          o1.frequency.setTargetAtTime(f, tt, .02); o2.frequency.setTargetAtTime(f * 1.5, tt, .02);
          lfo.frequency.setTargetAtTime(22 + 55 * prog, tt, .04); bp.frequency.setTargetAtTime(700 + 1900 * prog, tt, .03);
          var mov = Math.min(1, vel / 220);
          g.gain.setTargetAtTime(mov * (.04 + .11 * prog) + .01 * prog, tt, .04); ng.gain.setTargetAtTime(mov * .03, tt, .04);
        },
        stop: function (tt) { g.gain.setTargetAtTime(0, tt, .02); ng.gain.setTargetAtTime(0, tt, .02); [o1, o2, lfo, ns].forEach(function (o) { try { o.stop(tt + .2); } catch (e) {} }); }
      };
    },
    pop: function (b, t, grave) { // "plop" suculento
      var k = grave ? .75 : 1;
      tom(b, "sine", 2200 * k, t, .004, .05, .02, 0, 3200 * k, .02);
      tom(b, "sine", 560 * k, t, .006, .5, .22, .3, 92, .12);
      tom(b, "sine", 1100 * k, t, .004, .14, .12, .2, 190, .09);
      chiado(b, t, .12, [["bandpass", 1700 * k, 9, 330, .09]], .004, .45, .1, .25);
      chiado(b, t, .02, [["lowpass", 2600, .7]], .002, .2, .014);
      tom(b, "sine", 72, t, .006, .35, .16);
      [.09, .16].forEach(function (d, i) { tom(b, "sine", (760 + i * 220) * k, t + d, .004, .09 - i * .03, .05, .35, (1350 + i * 300) * k, .04); });
    },
    volta: function (b, t) { // voltou: "boing"
      var o = tom(b, "sine", 270, t, .004, .28, .3, .1, 170, .25);
      var lfo = b.ctx.createOscillator(), lg = b.ctx.createGain(); lfo.frequency.value = 15; lg.gain.setValueAtTime(40, t); lg.gain.exponentialRampToValueAtTime(1, t + .3);
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + .36);
    },
    pouso: function (b, t) { // cai na cuba de inox
      [0, .13].forEach(function (d, j) { var k = j ? .45 : 1;
        [[1820, .12, .6], [2950, .09, .45], [4410, .06, .3], [6020, .04, .2]].forEach(function (p) { tom(b, "sine", p[0] * (j ? 1.01 : 1), t + d, .001, p[1] * k, p[2], .35); });
        chiado(b, t + d, .02, [["highpass", 3000, .7]], .001, .18 * k, .015); });
    },
    sopro: function (b, t, dur, forca) { chiado(b, t, dur, [["highpass", 180, .7], ["bandpass", 380, 1.1, 1300, dur * .7]], dur * .35, .3 * (forca || 1), dur * .65, .15); },
    inspira: function (b, t, dur) { // inspiração profunda + "aaah"
      chiado(b, t, dur, [["highpass", 200, .7], ["bandpass", 280, .9, 1500, dur * .8]], dur * .7, .5, dur * .3, .2);
      chiado(b, t, dur, [["bandpass", 2600, 4]], dur * .7, .09, dur * .3);
      voz(b, t + dur * .92, 1.5, [[0, 172], [.4, 150], [1.5, 122]], VOGAL.a, .2, .35);
    },
    aaa: function (b, t, dur) { voz(b, t, dur || 1.1, [[0, 190], [(dur || 1.1), 178]], VOGAL.a, .16, .25); },
    ufa: function (b, t) { chiado(b, t, .35, [["bandpass", 900, 1.2, 500, .3]], .04, .35, .3, .2); voz(b, t + .3, .7, [[0, 200], [.7, 140]], VOGAL.a, .14, .3, .45); },
    risada: function (b, t) { // risadinha infantil "hi-hi-hi!"
      [0, .16, .32, .5].forEach(function (d, i) { voz(b, t + d, .12, [[0, 420 + i * 30], [.12, 380 + i * 20]], VOGAL.i, .13, .3, .5); });
    },
    choro: function (b, t) { voz(b, t, .55, [[0, 380], [.2, 430], [.55, 330]], VOGAL.e, .1, .3, .4); },
    tosse: function (b, t, n) { // tosse: explosões de ruído com vogal curta
      n = n || 2; for (var i = 0; i < n; i++) { var ti = t + i * .32;
        chiado(b, ti, .22, [["bandpass", 900, .9, 520, .2]], .004, .7, .2, .25);
        chiado(b, ti, .05, [["lowpass", 600, .7]], .002, .6, .05);
        voz(b, ti + .01, .17, [[0, 210], [.17, 150]], VOGAL.o, .1, .2, .9); }
    },
    engole: function (b, t) { // "gulp"
      tom(b, "sine", 300, t, .01, .4, .14, .15, 90, .13); chiado(b, t + .05, .08, [["bandpass", 700, 5, 260, .08]], .004, .45, .07, .2);
      tom(b, "sine", 140, t + .14, .005, .3, .09, .1, 70, .08);
    },
    agua: function (b, t) { // água corrente contínua — set(tt, vazao 0..1, brilho 0..1)
      var ctx = b.ctx, s = ctx.createBufferSource(); s.buffer = ruido(ctx); s.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1400; bp.Q.value = .9;
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3500;
      var g = ctx.createGain(); g.gain.setValueAtTime(0, t); s.connect(bp); bp.connect(lp); lp.connect(g); saida(b, g, .2);
      var bo = ctx.createOscillator(); bo.type = "sine"; bo.frequency.value = 600; var bl = ctx.createOscillator(); bl.type = "square"; bl.frequency.value = 9; var blg = ctx.createGain(); blg.gain.value = 260; bl.connect(blg); blg.connect(bo.frequency);
      var bg = ctx.createGain(); bg.gain.setValueAtTime(0, t); bo.connect(bg); saida(b, bg, .2);
      s.start(t, (t * 5.3) % 1.5); bo.start(t); bl.start(t);
      return {
        set: function (tt, v, br) { br = br == null ? .5 : br; g.gain.setTargetAtTime(.32 * v, tt, .05); bp.frequency.setTargetAtTime(900 + 1800 * br, tt, .05); lp.frequency.setTargetAtTime(2200 + 5000 * br, tt, .05);
          bg.gain.setTargetAtTime(.035 * v, tt, .06); bl.frequency.setTargetAtTime(6 + 8 * v, tt, .05); },
        stop: function (tt) { g.gain.setTargetAtTime(0, tt, .04); bg.gain.setTargetAtTime(0, tt, .04); [s, bo, bl].forEach(function (o) { try { o.stop(tt + .3); } catch (e) {} }); }
      };
    },
    gota: function (b, t, f) { f = f || 1; tom(b, "sine", 900 * f, t, .002, .22, .08, .35, 1900 * f, .05); tom(b, "sine", 300 * f, t, .002, .08, .05); },
    sucesso: function (b, t) { // sucesso suave: expiração aliviada + kalimba quente + brilho de sino bem leve (sem fanfarra)
      chiado(b, t, .9, [["highpass", 250, .7], ["bandpass", 900, .9, 420, .8]], .18, .16, .7, .25);
      [[587.33, 0], [739.99, .14], [880, .28], [1174.66, .46]].forEach(function (n, i) {
        var ti = t + .25 + n[1], f = n[0];
        tom(b, "sine", f, ti, .006, .16 - i * .015, 1.1, .4);
        tom(b, "sine", f * 2.01, ti, .004, .035, .35, .4);
        tom(b, "triangle", f * .5, ti, .01, .04, .5, .3);
      });
      [2349.3, 2959.96].forEach(function (f, i) { tom(b, "sine", f, t + 1 + i * .12, .01, .025, 1.2, .6); });
    }
  };

  function wav(buf) {
    var nc = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, dv = new DataView(new ArrayBuffer(44 + n * nc * 2));
    function str(o, s) { for (var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    str(0, "RIFF"); dv.setUint32(4, 36 + n * nc * 2, true); str(8, "WAVE"); str(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
    dv.setUint16(22, nc, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true); str(36, "data"); dv.setUint32(40, n * nc * 2, true);
    var ch = []; for (var c = 0; c < nc; c++) ch.push(buf.getChannelData(c));
    for (var i = 0, o = 44; i < n; i++) for (c = 0; c < nc; c++, o += 2) { var v = Math.max(-1, Math.min(1, ch[c][i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
    return dv.buffer;
  }
  // eventos: [{k:"um"|"ini"|"set"|"fim", n, t(s), a:[...]}]
  function renderiza(eventos, dur, sons, sr) {
    sr = sr || 48000; var oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr), b = criaBus(oc, oc.destination), ativos = {};
    eventos.forEach(function (e) {
      if (e.t < 0 || e.t > dur) return;
      try {
        if (e.k === "ini") { if (ativos[e.n]) ativos[e.n].stop(e.t); ativos[e.n] = sons[e.n].apply(null, [b, e.t].concat(e.a || [])); }
        else if (e.k === "set") { if (ativos[e.n]) ativos[e.n].set.apply(null, [e.t].concat(e.a || [])); }
        else if (e.k === "fim") { if (ativos[e.n]) { ativos[e.n].stop(e.t); delete ativos[e.n]; } }
        else if (sons[e.n]) sons[e.n].apply(null, [b, e.t].concat(e.a || []));
      } catch (x) {}
    });
    Object.keys(ativos).forEach(function (k) { try { ativos[k].stop(dur - .05); } catch (x) {} });
    return oc.startRendering().then(wav);
  }
  G.SONS_BASE = { SONS: SONS, criaBus: criaBus, renderiza: renderiza, tom: tom, chiado: chiado, voz: voz, VOGAL: VOGAL, ruido: ruido, saida: saida, env: env,
    estende: function (extra) { var s = {}; Object.keys(SONS).forEach(function (k) { s[k] = SONS[k]; }); Object.keys(extra || {}).forEach(function (k) { s[k] = extra[k]; }); return s; } };
})(window);
