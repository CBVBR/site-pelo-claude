/* Sons do jogo do NightLase — sintetizados com Web Audio API (nenhum arquivo de áudio).
   Cada som recebe (bus, t, ...) para funcionar ao vivo (AudioContext) e renderizado offline
   (OfflineAudioContext) para o vídeo de demonstração. Sons táteis leves e suaves; sem fanfarra. */
(function (global) {
  "use strict";
  var ruidos = new WeakMap(), irs = new WeakMap();
  function ruido(ctx) {
    var b = ruidos.get(ctx); if (b) return b;
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var d = b.getChannelData(0), s = 12345;
    for (var i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
    ruidos.set(ctx, b); return b;
  }
  function respostaSala(ctx) { // reverberação macia (quarto / consultório)
    var b = irs.get(ctx); if (b) return b;
    var n = Math.floor(ctx.sampleRate * 1.8); b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), s = 777 + c * 99;
      for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * Math.pow(1 - i / n, 3.6) * (i < 80 ? i / 80 : 1); } }
    irs.set(ctx, b); return b;
  }
  function criaBus(ctx, destino) {
    var master = ctx.createGain(); master.gain.value = .95; master.connect(destino);
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .2; comp.connect(master);
    var suave = ctx.createBiquadFilter(); suave.type = "lowpass"; suave.frequency.value = 9000; suave.Q.value = .5; suave.connect(comp);
    var seco = ctx.createGain(); seco.connect(suave);
    var conv = ctx.createConvolver(); conv.buffer = respostaSala(ctx); var rg = ctx.createGain(); rg.gain.value = .3; conv.connect(rg); rg.connect(suave);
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
  function chiado(b, t, dur, filtros, a, pico, dec, rev) { // ruído filtrado; filtros = [[tipo, f, Q, f2?, tf?]]
    var ctx = b.ctx, s = ctx.createBufferSource(); s.buffer = ruido(ctx); s.loop = true; var ult = s;
    filtros.forEach(function (fl) { var f = ctx.createBiquadFilter(); f.type = fl[0]; f.frequency.setValueAtTime(fl[1], t); f.Q.value = fl[2] || 1;
      if (fl[3]) f.frequency.exponentialRampToValueAtTime(fl[3], t + (fl[4] || dur)); ult.connect(f); ult = f; });
    var g = ctx.createGain(); ult.connect(g); env(g.gain, t, a, pico, dec); saida(b, g, rev);
    s.start(t, (t * 7.31) % 1.5); s.stop(t + Math.max(dur, a + dec) + .05); return g;
  }
  // nota de marimba/kalimba macia (fundamental + parcial alto que some rápido)
  function marimba(b, f, t, pico, dec) {
    tom(b, "sine", f, t, .004, pico, dec || 1.1, .4);
    tom(b, "sine", f * 4, t, .002, pico * .22, .16, .3);
    tom(b, "triangle", f * 2, t, .003, pico * .12, .35, .3);
  }

  var SONS = {
    clique: function (b, t) { tom(b, "sine", 1250, t, .003, .08, .06); tom(b, "sine", 1870, t + .008, .003, .03, .05); },
    /* Inspiração com ronco: o palato mole flácido vibra (flutter de 25–40 Hz) e o som passa pelas
       ressonâncias da garganta. L = flacidez (0 = firme, 1 = muito flácido). */
    ronco: function (b, t, dur, L) {
      var ctx = b.ctx; L = Math.max(0, Math.min(1, L));
      chiado(b, t, dur, [["highpass", 220, .7], ["bandpass", 950, .8]], dur * .45, .035 + .05 * L, dur * .55, .12); // ar passando
      if (L < .12) return;
      var amp = .55 * Math.pow(L, 1.3), fr = 27 + 12 * (1 - L);
      var o = ctx.createOscillator(); o.type = "sawtooth";
      o.frequency.setValueAtTime(fr * .9, t); o.frequency.linearRampToValueAtTime(fr * 1.08, t + dur * .55); o.frequency.linearRampToValueAtTime(fr * .94, t + dur);
      var o2 = ctx.createOscillator(); o2.type = "square"; o2.frequency.setValueAtTime(fr * 1.013, t); o2.frequency.linearRampToValueAtTime(fr * 1.1, t + dur * .55);
      var m2 = ctx.createGain(); m2.gain.value = .35 * L; o2.connect(m2);
      var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + dur * .38);
      g.gain.setTargetAtTime(amp * .75, t + dur * .45, dur * .2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1300; lp.Q.value = .6; lp.connect(g);
      [[170, 1.5, 1], [430, 2.6, .75], [880, 3.2, .3]].forEach(function (f) {
        var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f[0]; bp.Q.value = f[1]; var fg = ctx.createGain(); fg.gain.value = f[2] * 2.4;
        o.connect(bp); m2.connect(bp); bp.connect(fg); fg.connect(lp); });
      // ruído "rasgado" pelo mesmo flutter (o tremor do palato)
      var ns = ctx.createBufferSource(); ns.buffer = ruido(ctx); ns.loop = true;
      var nb = ctx.createBiquadFilter(); nb.type = "bandpass"; nb.frequency.value = 520; nb.Q.value = .9;
      var ng = ctx.createGain(); ng.gain.value = .5 * L; var lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(fr, t); lfo.frequency.linearRampToValueAtTime(fr * 1.08, t + dur * .55);
      var lg = ctx.createGain(); lg.gain.value = .5 * L; lfo.connect(lg); lg.connect(ng.gain);
      ns.connect(nb); nb.connect(ng); ng.connect(lp);
      saida(b, g, .18);
      [o, o2, lfo].forEach(function (x) { x.start(t); x.stop(t + dur + .1); }); ns.start(t, (t * 3.1) % 1.5); ns.stop(t + dur + .1);
      if (L > .75) chiado(b, t + dur * .82, .14, [["bandpass", 300, 4]], .02, .12 * L, .12, .1); // "ronquinho" no fim
    },
    expira: function (b, t, dur, L) { chiado(b, t, dur, [["lowpass", 650, .7], ["highpass", 90, .7]], dur * .3, .03 + .035 * L, dur * .7, .12); },
    calma: function (b, t, dur) { // respiração calma (inspira + expira suave)
      chiado(b, t, dur * .42, [["highpass", 250, .7], ["bandpass", 800, .7]], dur * .2, .03, dur * .22, .15);
      chiado(b, t + dur * .42, dur * .58, [["lowpass", 560, .7]], dur * .2, .028, dur * .38, .15);
    },
    pulso: function (b, t, k) { // pulso do laser: "tic" macio e curto
      k = k || 1;
      chiado(b, t, .01, [["bandpass", 3600, 1.4]], .0008, .07 * k, .012);
      tom(b, "sine", 2350, t, .001, .035 * k, .028, .05);
      tom(b, "sine", 210, t, .002, .03 * k, .025);
    },
    zumbido: function (b, t) { // peça de mão pronta: zumbido baixo + leve sopro de ar
      var ctx = b.ctx, o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.type = "sine"; o.frequency.value = 118; o2.type = "triangle"; o2.frequency.value = 236;
      var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.022, t + .12);
      var g2 = ctx.createGain(); g2.gain.value = .25; o2.connect(g2); o.connect(g); g2.connect(g);
      var ns = ctx.createBufferSource(); ns.buffer = ruido(ctx); ns.loop = true; var nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = 4200; nf.Q.value = .8;
      var ng = ctx.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(.012, t + .15); ns.connect(nf); nf.connect(ng);
      saida(b, g); saida(b, ng); o.start(t); o2.start(t); ns.start(t);
      return { stop: function (tt) { g.gain.setTargetAtTime(0.0001, tt, .04); ng.gain.setTargetAtTime(0.0001, tt, .04); [o, o2, ns].forEach(function (x) { try { x.stop(tt + .3); } catch (e) {} }); } };
    },
    alerta: function (b, t) { // aviso de calor: dois toques suaves descendentes
      tom(b, "sine", 880, t, .006, .09, .14, .2); tom(b, "sine", 659, t + .16, .006, .09, .2, .2);
    },
    sessao: function (b, t) { // sessão concluída: três notas de kalimba
      [[523.25, 0], [659.25, .12], [783.99, .24]].forEach(function (n) { marimba(b, n[0], t + n[1], .1, .9); });
    },
    contrai: function (b, t, dur) { // tecido firmando: brilho ascendente macio
      tom(b, "sine", 260, t, dur * .4, .045, dur * .6, .3, 420, dur);
      chiado(b, t, dur, [["bandpass", 1400, 3, 3600, dur]], dur * .4, .025, dur * .6, .35);
      [0, .25, .5].forEach(function (d, i) { tom(b, "sine", 1568 + i * 392, t + dur * (.3 + d), .003, .025, .4, .5); });
    },
    folha: function (b, t) { // virar a folha do calendário
      chiado(b, t, .1, [["bandpass", 2600, 1.1, 700, .08]], .01, .12, .09, .1);
      tom(b, "sine", 140, t + .05, .004, .04, .06);
    },
    sucesso: function (b, t) { // fim tranquilo: kalimba suave + brilho de sinos discretos (sem fanfarra)
      [[392, 0], [523.25, .22], [659.25, .44], [783.99, .7], [659.25, 1.05]].forEach(function (n) { marimba(b, n[0], t + n[1], .085, 1.4); });
      [1568, 2093, 2637].forEach(function (f, i) { tom(b, "sine", f, t + .9 + i * .14, .004, .018, 1.1, .6); });
    }
  };

  function wav(buf) { // AudioBuffer -> WAV 16 bits
    var nc = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, dv = new DataView(new ArrayBuffer(44 + n * nc * 2));
    function str(o, s) { for (var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    str(0, "RIFF"); dv.setUint32(4, 36 + n * nc * 2, true); str(8, "WAVE"); str(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
    dv.setUint16(22, nc, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true); str(36, "data"); dv.setUint32(40, n * nc * 2, true);
    var ch = []; for (var c = 0; c < nc; c++) ch.push(buf.getChannelData(c));
    for (var i = 0, o = 44; i < n; i++) for (c = 0; c < nc; c++, o += 2) { var v = Math.max(-1, Math.min(1, ch[c][i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
    return dv.buffer;
  }
  // Renderiza uma lista de eventos [{n, t(s), a:[...]}] em WAV (para o vídeo de demonstração)
  function renderiza(eventos, dur, sr) {
    sr = sr || 48000; var oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr), b = criaBus(oc, oc.destination), zum = null;
    eventos.forEach(function (e) {
      if (e.t < 0 || e.t > dur) return;
      if (e.n === "zumbidoIni") { if (!zum) zum = SONS.zumbido(b, e.t); }
      else if (e.n === "zumbidoFim") { if (zum) zum.stop(e.t); zum = null; }
      else if (SONS[e.n]) SONS[e.n].apply(null, [b, e.t].concat(e.a || []));
    });
    return oc.startRendering().then(wav);
  }
  global.SONS_NIGHTLASE = { SONS: SONS, criaBus: criaBus, renderiza: renderiza };
})(window);
