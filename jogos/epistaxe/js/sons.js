/* Sons do jogo da epistaxe (sangramento nasal) — sintetizados com Web Audio API (nenhum arquivo de áudio).
   Cada som recebe (bus, t, ...) para tocar ao vivo (AudioContext) ou renderizado offline
   (OfflineAudioContext) para o vídeo de demonstração. Base copiada do jogo do splint. */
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
  function respostaSala(ctx) {
    var b = irs.get(ctx); if (b) return b;
    var n = Math.floor(ctx.sampleRate * 1.2); b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), s = 777 + c * 99;
      for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * Math.pow(1 - i / n, 3.4) * (i < 60 ? i / 60 : 1); } }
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
  // voz estilizada: dente-de-serra + ruído passando por formantes
  function voz(b, t, dur, f0, f1, formantes, pico, rev, ruidoMix) {
    var ctx = b.ctx, o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
    var ns = ctx.createBufferSource(); ns.buffer = ruido(ctx); var nsg = ctx.createGain(); nsg.gain.value = ruidoMix || .3; ns.connect(nsg);
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + Math.min(.08, dur * .3)); g.gain.setTargetAtTime(pico * .7, t + dur * .4, dur * .2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    formantes.forEach(function (f) { var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.setValueAtTime(f[0], t); if (f[3]) bp.frequency.linearRampToValueAtTime(f[3], t + dur); bp.Q.value = f[1];
      var fg = ctx.createGain(); fg.gain.value = f[2] * 2.2; o.connect(bp); nsg.connect(bp); bp.connect(fg); fg.connect(g); });
    saida(b, g, rev); o.start(t); ns.start(t, .2); o.stop(t + dur + .05); ns.stop(t + dur + .05);
  }

  var SONS = {
    clique: function (b, t) { tom(b, "triangle", 1600, t, .002, .14, .05); tom(b, "sine", 2400, t + .01, .002, .05, .04); },
    gota: function (b, t, k) { // "plink" de gota caindo num líquido: bolha com tom subindo
      k = k || 1; var f = 900 + (k * 37 % 5) * 90;
      tom(b, "sine", f, t, .002, .32 * k, .09, .3, f * 2.1, .06);
      tom(b, "sine", f * .5, t, .002, .12 * k, .05, 0, f * .9, .04);
      chiado(b, t, .02, [["bandpass", 2500, 2]], .001, .08 * k, .015);
    },
    respingo: function (b, t) { chiado(b, t, .06, [["bandpass", 1800, 1.4, 900, .05]], .002, .12, .05, .2); },
    toc: function (b, t) { // dedo no osso: batida seca
      tom(b, "sine", 210, t, .002, .5, .09, .1, 120, .07); chiado(b, t, .03, [["bandpass", 1200, 1.5]], .001, .25, .03);
    },
    aperto: function (b, t) { // aperto: "squish" macio
      chiado(b, t, .16, [["bandpass", 700, 3, 260, .14]], .01, .28, .14, .15); tom(b, "sine", 160, t, .01, .2, .12, 0, 90, .1);
    },
    batimento: function (b, t, forca) { // "tum-tum" do coração, grave e suave
      forca = forca == null ? 1 : forca;
      [[0, 1], [.17, .7]].forEach(function (p) {
        tom(b, "sine", 62, t + p[0], .008, .55 * p[1] * forca, .16, 0, 42, .14);
        chiado(b, t + p[0], .06, [["lowpass", 180, .7]], .004, .28 * p[1] * forca, .07);
      });
    },
    engole: function (b, t) { // "glup": deglutição estilizada (estalo grave + gorgolejo)
      tom(b, "sine", 340, t, .006, .38, .11, .15, 120, .1);
      tom(b, "sine", 90, t + .07, .008, .5, .2, .1, 55, .18);
      chiado(b, t + .02, .14, [["bandpass", 520, 6, 220, .12]], .01, .3, .13, .2);
      [.2, .27].forEach(function (d, i) { tom(b, "sine", 420 - i * 80, t + d, .004, .07, .05, .3, 700, .04); });
    },
    tosse: function (b, t) { // "cof, cof": rajadas de ruído com formante de vogal curta
      [0, .3].forEach(function (d, i) { var k = i ? .8 : 1;
        chiado(b, t + d, .16, [["highpass", 250, .7], ["bandpass", 1100, 1.2, 600, .14]], .006, .55 * k, .15, .15);
        voz(b, t + d, .13, 150, 110, [[600, 5, 1], [1000, 6, .6], [2400, 8, .2]], .12 * k, .15, .9);
        tom(b, "sine", 110, t + d, .004, .25 * k, .08);
      });
    },
    cospe: function (b, t) { // "ptui!" estilizado
      chiado(b, t, .03, [["bandpass", 3200, 2]], .001, .35, .025);
      voz(b, t + .04, .16, 230, 300, [[350, 6, .8], [2300, 9, .4], [3000, 10, .2]], .1, .2, .5);
      chiado(b, t + .05, .12, [["highpass", 1800, .7]], .005, .2, .1, .2);
      [.2, .26, .33].forEach(function (d, i) { tom(b, "sine", 1200 + i * 250, t + d, .002, .07, .05, .3, 2200 + i * 300, .04); });
    },
    enjoo: function (b, t) { // "uuurgh" suave e cômico (sem som de vômito)
      voz(b, t, .95, 150, 105, [[320, 6, 1, 420], [800, 8, .5, 650], [2300, 10, .15]], .16, .35, .25);
    },
    erro: function (b, t) { // "hmm, assim não": dois tons descendentes suaves
      tom(b, "triangle", 440, t, .01, .16, .22, .3); tom(b, "triangle", 349.2, t + .2, .01, .16, .35, .35);
    },
    soltou: function (b, t) { // aperto solto cedo: escorregão + gota
      tom(b, "sine", 520, t, .004, .2, .18, .2, 180, .16); chiado(b, t, .1, [["bandpass", 900, 2, 400, .1]], .005, .15, .1);
    },
    coagulo: function (b, t) { // coágulo firmando: brilho suave e grave
      tom(b, "sine", 196, t, .02, .18, .6, .4); tom(b, "sine", 294, t + .05, .02, .12, .6, .4); tom(b, "sine", 1568, t + .1, .004, .05, .5, .5);
    },
    alivio: function (b, t) { // "aaah…" de alívio
      chiado(b, t, .7, [["highpass", 200, .7], ["bandpass", 300, .9, 1100, .5]], .35, .22, .35, .2);
      voz(b, t + .5, 1.4, 175, 120, [[760, 6, 1], [1180, 8, .55], [2500, 10, .25], [3400, 12, .12]], .2, .35, .35);
    },
    sucesso: function (b, t) { // sucesso suave: expiração aliviada + kalimba quente + brilho leve de sino (sem fanfarra)
      chiado(b, t, .9, [["highpass", 180, .7], ["bandpass", 900, .8, 380, .8]], .25, .12, .65, .25);
      [[523.25, 0], [659.25, .16], [783.99, .32], [1046.5, .52]].forEach(function (n) { var ti = t + .25 + n[1];
        tom(b, "sine", n[0], ti, .004, .16, 1.1, .4); tom(b, "sine", n[0] * 3.01, ti, .002, .025, .25, .4); tom(b, "triangle", n[0] * 2, ti, .003, .02, .4, .3); });
      [2093, 2637, 3136].forEach(function (f, i) { tom(b, "sine", f, t + 1.05 + i * .09, .003, .035, .9, .55); });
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
  // Renderiza eventos [{n, t(s), a:[...]}] em WAV (vídeo de demonstração)
  function renderiza(eventos, dur, sr) {
    sr = sr || 48000; var oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr), b = criaBus(oc, oc.destination);
    eventos.forEach(function (e) { if (e.t >= 0 && e.t < dur && SONS[e.n]) SONS[e.n].apply(null, [b, e.t].concat(e.a || [])); });
    return oc.startRendering().then(wav);
  }
  global.SONS_EPISTAXE = { SONS: SONS, criaBus: criaBus, renderiza: renderiza };
})(window);
