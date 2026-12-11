/* Sons do jogo do splint — sintetizados com Web Audio API (nenhum arquivo de áudio).
   Cada som recebe (bus, t, ...) para funcionar tanto ao vivo (AudioContext) quanto
   renderizado offline (OfflineAudioContext) para o vídeo de demonstração. */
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
  function respostaSala(ctx) { // reverberação curta e clara (sala de consultório)
    var b = irs.get(ctx); if (b) return b;
    var n = Math.floor(ctx.sampleRate * 1.4); b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), s = 777 + c * 99;
      for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * Math.pow(1 - i / n, 3.2) * (i < 60 ? i / 60 : 1); } }
    irs.set(ctx, b); return b;
  }
  function criaBus(ctx, destino) {
    var master = ctx.createGain(); master.gain.value = .9; var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; master.connect(lim); lim.connect(destino);
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .15; comp.connect(master);
    var seco = ctx.createGain(); seco.connect(comp);
    var conv = ctx.createConvolver(); conv.buffer = respostaSala(ctx); var rg = ctx.createGain(); rg.gain.value = .32; conv.connect(rg); rg.connect(comp);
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
  function chiado(b, t, dur, filtros, a, pico, dec, rev) { // ruído filtrado; filtros = [[tipo, f, Q, f2?]]
    var ctx = b.ctx, s = ctx.createBufferSource(); s.buffer = ruido(ctx); s.loop = true; var ult = s;
    filtros.forEach(function (fl) { var f = ctx.createBiquadFilter(); f.type = fl[0]; f.frequency.setValueAtTime(fl[1], t); f.Q.value = fl[2] || 1;
      if (fl[3]) f.frequency.exponentialRampToValueAtTime(fl[3], t + (fl[4] || dur)); ult.connect(f); ult = f; });
    var g = ctx.createGain(); ult.connect(g); env(g.gain, t, a, pico, dec); saida(b, g, rev);
    s.start(t, (t * 7.31) % 1.5); s.stop(t + dur + .05); return g;
  }

  var SONS = {
    clique: function (b, t) { tom(b, "triangle", 1600, t, .002, .14, .05); tom(b, "sine", 2400, t + .01, .002, .05, .04); },
    tesoura: function (b, t) { // lâminas raspando + estalo metálico nítido
      chiado(b, t, .06, [["highpass", 2500, .7], ["bandpass", 3200, 2.2, 8200, .045]], .004, .32, .05);
      var tc = t + .038;
      chiado(b, tc, .02, [["highpass", 4500, .7]], .001, .5, .014);
      [[2350, .2, .09], [3720, .15, .07], [5130, .1, .06], [7900, .06, .05]].forEach(function (p) { tom(b, "sine", p[0], tc, .001, p[1], p[2], .15); });
      tom(b, "triangle", 1150, tc, .001, .22, .03);
      tom(b, "sine", 6240, tc + .01, .002, .035, .22, .4);
    },
    rangido: function (b, t) { // deslize leve de silicone: tom e volume sobem com a tensão e a velocidade, sem rangido áspero
      var ctx = b.ctx;
      var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = "sine"; o2.type = "triangle";
      o1.frequency.setValueAtTime(180, t); o2.frequency.setValueAtTime(270, t);
      var mix2 = ctx.createGain(); mix2.gain.value = .18; o2.connect(mix2);
      var hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 200; hp.Q.value = .7;
      var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2.2; bp.frequency.setValueAtTime(900, t);
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400; lp.Q.value = .7;
      var am = ctx.createGain(); am.gain.value = .7;
      var lfo = ctx.createOscillator(); lfo.type = "sine"; lfo.frequency.setValueAtTime(8, t); var lg = ctx.createGain(); lg.gain.value = .12; lfo.connect(lg); lg.connect(am.gain);
      var g = ctx.createGain(); g.gain.setValueAtTime(0, t);
      o1.connect(hp); mix2.connect(hp); hp.connect(bp); bp.connect(lp); lp.connect(am); am.connect(g); saida(b, g, .06);
      var ns = ctx.createBufferSource(); ns.buffer = ruido(ctx); ns.loop = true;
      var nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.setValueAtTime(1400, t); nf.Q.value = 1.1;
      var nh = ctx.createBiquadFilter(); nh.type = "highpass"; nh.frequency.value = 600;
      var ng = ctx.createGain(); ng.gain.setValueAtTime(0, t); ns.connect(nh); nh.connect(nf); nf.connect(ng); saida(b, ng, .04);
      [o1, o2, lfo].forEach(function (o) { o.start(t); }); ns.start(t);
      var k = 0;
      return {
        set: function (prog, vel, tt) {
          k++; var jit = 1 + Math.sin(k * 12.9898) * .012, f = (200 + 280 * Math.pow(prog, 1.15)) * jit;
          o1.frequency.setTargetAtTime(f, tt, .04); o2.frequency.setTargetAtTime(f * 1.5, tt, .04);
          lfo.frequency.setTargetAtTime(7 + 10 * prog, tt, .06); bp.frequency.setTargetAtTime(800 + 900 * prog, tt, .05);
          nf.frequency.setTargetAtTime(1200 + 1000 * prog, tt, .05);
          var mov = Math.min(1, vel / 160);
          g.gain.setTargetAtTime(mov * (.18 + .36 * prog) + .04 * prog, tt, .04);
          ng.gain.setTargetAtTime(mov * (.10 + .14 * prog) + .02 * prog, tt, .04);
        },
        stop: function (tt) {
          g.gain.setTargetAtTime(0, tt, .03); ng.gain.setTargetAtTime(0, tt, .03);
          [o1, o2, lfo, ns].forEach(function (o) { try { o.stop(tt + .25); } catch (e) {} });
        }
      };
    },
    pop: function (b, t) { // "plop" suave: sucção + bolha, um pouco mais leve
      tom(b, "sine", 2200, t, .004, .03, .02, 0, 3000, .02);
      tom(b, "sine", 560, t, .003, .38, .2, .22, 100, .12);
      tom(b, "triangle", 1100, t, .002, .14, .1, .15, 210, .09);
      chiado(b, t, .12, [["bandpass", 1700, 8, 360, .09]], .002, .42, .1, .18);
      chiado(b, t, .02, [["lowpass", 3800, .7]], .001, .22, .014);
      tom(b, "sine", 80, t, .004, .22, .14);
      [.1].forEach(function (d) { tom(b, "sine", 800, t + d, .004, .05, .05, .25, 1400, .04); });
    },
    volta: function (b, t) { // splint voltou: "boing" de borracha
      var o = tom(b, "sine", 270, t, .004, .28, .3, .1, 170, .25);
      var lfo = b.ctx.createOscillator(), lg = b.ctx.createGain(); lfo.frequency.value = 15; lg.gain.setValueAtTime(40, t); lg.gain.exponentialRampToValueAtTime(1, t + .3);
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + .36);
    },
    pouso: function (b, t) { // splint cai na cuba de inox
      [0, .13].forEach(function (d, j) { var k = j ? .45 : 1;
        [[1820, .12, .6], [2950, .09, .45], [4410, .06, .3], [6020, .04, .2]].forEach(function (p) { tom(b, "sine", p[0] * (j ? 1.01 : 1), t + d, .001, p[1] * k, p[2], .35); });
        chiado(b, t + d, .02, [["highpass", 3000, .7]], .001, .18 * k, .015); });
    },
    sopro: function (b, t, dur, forca) {
      var g = chiado(b, t, dur, [["highpass", 180, .7], ["bandpass", 380, 1.1, 1300, dur * .7]], dur * .35, .3 * forca, dur * .65, .15);
    },
    inspira: function (b, t, dur) { // inspiração profunda pelo nariz + "aaah" de alívio
      chiado(b, t, dur, [["highpass", 200, .7], ["bandpass", 280, .9, 1500, dur * .8]], dur * .7, .5, dur * .3, .2);
      chiado(b, t, dur, [["bandpass", 2600, 4]], dur * .7, .09, dur * .3);
      chiado(b, t, dur, [["lowpass", 180, .7]], dur * .5, .16, dur * .5);
      var ta = t + dur * .92, ctx = b.ctx, d = 1.5;
      var o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(172, ta); o.frequency.linearRampToValueAtTime(150, ta + .4); o.frequency.linearRampToValueAtTime(122, ta + d);
      var vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.2; vg.gain.value = 2.6; vib.connect(vg); vg.connect(o.frequency);
      var ns = ctx.createBufferSource(); ns.buffer = ruido(ctx); var nsg = ctx.createGain(); nsg.gain.value = .35; ns.connect(nsg);
      var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, ta); g.gain.exponentialRampToValueAtTime(.2, ta + .14); g.gain.exponentialRampToValueAtTime(.1, ta + .8); g.gain.exponentialRampToValueAtTime(0.0001, ta + d);
      [[760, 6, 1], [1180, 8, .55], [2500, 10, .25], [3400, 12, .12]].forEach(function (f) {
        var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f[0]; bp.Q.value = f[1]; var fg = ctx.createGain(); fg.gain.value = f[2] * 2.2;
        o.connect(bp); nsg.connect(bp); bp.connect(fg); fg.connect(g); });
      saida(b, g, .35); o.start(ta); vib.start(ta); ns.start(ta, .3); o.stop(ta + d + .05); vib.stop(ta + d + .05); ns.stop(ta + d + .05);
    },
    expira: function (b, t, dur, forca) { // expiração suave pelo nariz
      dur = dur || 1.2; forca = forca == null ? .4 : forca;
      chiado(b, t, dur, [["highpass", 220, .7], ["bandpass", 1100, 1, 420, dur * .75]], dur * .18, .22 * forca, dur * .8, .18);
    },
    alivio: function (b, t) { // expiração aliviada + duas notas suaves de kalimba, curtas e discretas (sem fanfarra)
      chiado(b, t, 1.3, [["highpass", 280, .7], ["bandpass", 800, .9, 380, 1.1]], .18, .2, 1.05, .22);
      function kalimba(f, t0, pico) {
        tom(b, "sine", f, t0, .008, pico, 1.15, .4);
        tom(b, "sine", f * 2.01, t0, .006, pico * .18, .55, .35);
        tom(b, "triangle", f * 2.76, t0, .004, pico * .08, .35, .3);
      }
      kalimba(392, t + .12, .11);   // Sol
      kalimba(587.33, t + .38, .13); // Ré
      tom(b, "sine", 1174.7, t + .62, .004, .035, .7, .45);
      tom(b, "sine", 1568, t + .78, .003, .02, .5, .4);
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
    sr = sr || 48000; var oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr), b = criaBus(oc, oc.destination), rang = null;
    eventos.forEach(function (e) {
      if (e.t < 0 || e.t > dur) return;
      if (e.n === "rangidoIni") rang = SONS.rangido(b, e.t);
      else if (e.n === "rangidoSet") { if (rang) rang.set(e.a[0], e.a[1], e.t); }
      else if (e.n === "rangidoFim") { if (rang) rang.stop(e.t); rang = null; }
      else if (SONS[e.n]) SONS[e.n].apply(null, [b, e.t].concat(e.a || []));
    });
    return oc.startRendering().then(wav);
  }
  global.SONS_SPLINT = { SONS: SONS, criaBus: criaBus, renderiza: renderiza };
})(window);
