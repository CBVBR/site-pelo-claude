/* Sons do jogo do tubo de ventilação — sintetizados com Web Audio API (nenhum arquivo de áudio).
   Dois caminhos:
   - "mundo": melodia de caixinha de música + passarinhos, que passa por um filtro passa-baixa
     controlado pela "audição" do menino (abafado com líquido, nítido com o tubo);
   - efeitos (incisão, aspiração, clique do tubo, sucesso suave), sem filtro.
   Cada som recebe (bus, t, ...) e funciona ao vivo (AudioContext) ou offline (OfflineAudioContext, vídeo). */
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
    var n = Math.floor(ctx.sampleRate * 1.3); b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), s = 777 + c * 99;
      for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * Math.pow(1 - i / n, 3.4) * (i < 60 ? i / 60 : 1); } }
    irs.set(ctx, b); return b;
  }
  var freqAudicao = function (h) { return Math.min(20000, 260 * Math.pow(75, Math.max(0, Math.min(1, h)))); };

  function criaBus(ctx, destino) {
    var master = ctx.createGain(); master.gain.value = .95; master.connect(destino);
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .15; comp.connect(master);
    var seco = ctx.createGain(); seco.connect(comp);
    var conv = ctx.createConvolver(); conv.buffer = respostaSala(ctx); var rg = ctx.createGain(); rg.gain.value = .3; conv.connect(rg); rg.connect(comp);
    var send = ctx.createGain(); send.connect(conv);
    // caminho do "mundo" (o que o menino ouve)
    var mundo = ctx.createGain(); mundo.gain.value = 0;
    var lp1 = ctx.createBiquadFilter(), lp2 = ctx.createBiquadFilter(); lp1.type = lp2.type = "lowpass"; lp1.Q.value = .5; lp2.Q.value = .6;
    lp1.frequency.value = lp2.frequency.value = Math.min(20000, ctx.sampleRate / 2 * .95);
    var mOut = ctx.createGain(); mOut.gain.value = 1;
    var mRev = ctx.createGain(); mRev.gain.value = .5;
    mundo.connect(lp1); lp1.connect(lp2); lp2.connect(mOut); mOut.connect(comp); lp2.connect(mRev); mRev.connect(conv);
    // "ouvido tapado": zumbido grave abafado, proporcional ao líquido
    var hum = ctx.createBufferSource(); hum.buffer = ruido(ctx); hum.loop = true;
    var hf = ctx.createBiquadFilter(); hf.type = "lowpass"; hf.frequency.value = 170; hf.Q.value = .8;
    var hg = ctx.createGain(); hg.gain.value = 0; hum.connect(hf); hf.connect(hg); hg.connect(comp); hum.start(0);
    var b = { ctx: ctx, master: master, seco: seco, send: send, mundo: mundo, h: 1, vol: 0 };
    b.audicao = function (h, t, rampa) {
      b.h = h; var tc = Math.max(.01, (rampa || .1) / 3), nyq = ctx.sampleRate / 2 * .95, f = Math.min(freqAudicao(h), nyq);
      lp1.frequency.setTargetAtTime(f, t, tc); lp2.frequency.setTargetAtTime(Math.min(f * 1.15, nyq), t, tc);
      mOut.gain.setTargetAtTime(.55 + .45 * h, t, tc);
      hg.gain.setTargetAtTime(b.vol > 0 ? Math.pow(1 - h, 1.5) * .09 : 0, t, tc);
    };
    b.mundoVol = function (v, t, rampa) {
      b.vol = v; mundo.gain.setTargetAtTime(v, t, Math.max(.01, (rampa || .3) / 3));
      hg.gain.setTargetAtTime(v > 0 ? Math.pow(1 - b.h, 1.5) * .09 : 0, t, .1);
    };
    return b;
  }
  function env(p, t, a, pico, dec) { p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(Math.max(pico, 0.0002), t + a); p.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function saida(b, no, rev, mundo) {
    if (mundo) { no.connect(b.mundo); return; }
    no.connect(b.seco); if (rev) { var g = b.ctx.createGain(); g.gain.value = rev; no.connect(g); g.connect(b.send); }
  }
  function tom(b, tipo, f, t, a, pico, dec, rev, f2, tf, mundo) {
    var o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (tf || dec)); o.connect(g); env(g.gain, t, a, pico, dec); saida(b, g, rev, mundo);
    o.start(t); o.stop(t + a + dec + .05); return o;
  }
  function chiado(b, t, dur, filtros, a, pico, dec, rev) {
    var ctx = b.ctx, s = ctx.createBufferSource(); s.buffer = ruido(ctx); s.loop = true; var ult = s;
    filtros.forEach(function (fl) { var f = ctx.createBiquadFilter(); f.type = fl[0]; f.frequency.setValueAtTime(fl[1], t); f.Q.value = fl[2] || 1;
      if (fl[3]) f.frequency.exponentialRampToValueAtTime(fl[3], t + (fl[4] || dur)); ult.connect(f); ult = f; });
    var g = ctx.createGain(); ult.connect(g); env(g.gain, t, a, pico, dec); saida(b, g, rev);
    s.start(t, (t * 7.31) % 1.5); s.stop(t + dur + .05); return g;
  }
  function voz(b, t, sil) { // voz infantil sintetizada (formantes); sil = [[dur, f0ini, f0fim, [F1,F2,F3], ganho]]
    var ctx = b.ctx, o = ctx.createOscillator(); o.type = "sawtooth";
    var vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 6; vg.gain.value = 4; vib.connect(vg); vg.connect(o.frequency);
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    var fs = [0, 1, 2].map(function (i) { var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = [7, 9, 11][i]; var fg = ctx.createGain(); fg.gain.value = [2.4, 1.3, .5][i]; o.connect(bp); bp.connect(fg); fg.connect(g); return bp; });
    var tt = t;
    sil.forEach(function (s) {
      o.frequency.setValueAtTime(s[1], tt); o.frequency.linearRampToValueAtTime(s[2], tt + s[0]);
      fs.forEach(function (bp, i) { bp.frequency.setTargetAtTime(s[3][i], tt, .015); });
      g.gain.setTargetAtTime(s[4], tt, .02); g.gain.setTargetAtTime(0.0001, tt + s[0] - .05, .03);
      tt += s[0] + (s[5] || 0);
    });
    saida(b, g, .3); o.start(t); vib.start(t); o.stop(tt + .2); vib.stop(tt + .2);
  }

  /* ---------- o "mundo": caixinha de música + passarinhos ---------- */
  var PASSO = .3;
  var MEL = [76, 79, 84, 79, 81, 79, 76, 72, 74, 76, 79, 76, 74, 72, 74, null, 76, 79, 84, 86, 88, 86, 84, 79, 81, 84, 79, 76, 74, 76, 72, null];
  var BAIXO = [48, 55, 53, 55, 48, 55, 43, 48];
  var mtof = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  function notaMundo(b, n, t) {
    var m = MEL[n % MEL.length];
    if (m) { var f = mtof(m);
      tom(b, "sine", f, t, .004, .11, .9, 0, 0, 0, true); tom(b, "sine", f * 2, t, .002, .035, .35, 0, 0, 0, true); tom(b, "sine", f * 3.01, t, .001, .02, .18, 0, 0, 0, true); tom(b, "sine", f * 5.4, t, .001, .012, .08, 0, 0, 0, true); }
    if (n % 4 === 0) { var fb = mtof(BAIXO[(n / 4) % BAIXO.length]); tom(b, "triangle", fb, t, .01, .09, 1.1, 0, 0, 0, true); tom(b, "sine", fb * 2, t, .01, .04, .7, 0, 0, 0, true); }
    if (n % 2 === 1) { var ch = b.ctx.createBufferSource(); ch.buffer = ruido(b.ctx); var hp = b.ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 7500; var cg = b.ctx.createGain(); env(cg.gain, t, .002, .035, .05); ch.connect(hp); hp.connect(cg); cg.connect(b.mundo); ch.start(t, (n * .37) % 1.5); ch.stop(t + .08); }
    if (n % 22 === 7 || n % 22 === 15) { // passarinho: piados agudos (somem quando abafado)
      for (var k = 0; k < 3; k++) { var tk = t + k * .09; tom(b, "sine", 3600 + k * 300, tk, .004, .05, .05, 0, 5600 + k * 200, .045, true); }
    }
  }
  function agendaMundo(b, origem, t0, t1) { // agenda notas com início em [t0, t1)
    var n = Math.max(0, Math.ceil((t0 - origem) / PASSO - 1e-6));
    for (; origem + n * PASSO < t1; n++) notaMundo(b, n, origem + n * PASSO);
  }

  /* ---------- sons contínuos ---------- */
  var CONT = {
    corte: function (b, t) { // ponta fina raspando e cortando a membrana: chiado agudo granulado
      var ctx = b.ctx, s = ctx.createBufferSource(); s.buffer = ruido(ctx); s.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 5200; bp.Q.value = 2.5;
      var am = ctx.createGain(); am.gain.value = .5; var lfo = ctx.createOscillator(); lfo.type = "square"; lfo.frequency.value = 45; var lg = ctx.createGain(); lg.gain.value = .5; lfo.connect(lg); lg.connect(am.gain);
      var g = ctx.createGain(); g.gain.value = 0; s.connect(bp); bp.connect(am); am.connect(g); saida(b, g, .1);
      var o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 2400; var og = ctx.createGain(); og.gain.value = 0; o.connect(og); saida(b, og, .1);
      s.start(t, .4); lfo.start(t); o.start(t);
      return {
        set: function (vel, contato, prog, tt) {
          var v = Math.min(1, vel / 160) * contato;
          g.gain.setTargetAtTime(v * .16, tt, .03); lfo.frequency.setTargetAtTime(35 + 80 * v, tt, .03);
          bp.frequency.setTargetAtTime(3400 + 1600 * prog, tt, .05); og.gain.setTargetAtTime(v * .01, tt, .03); o.frequency.setTargetAtTime(2200 + 900 * prog, tt, .05);
        },
        stop: function (tt) { g.gain.setTargetAtTime(0, tt, .02); og.gain.setTargetAtTime(0, tt, .02); [s, lfo, o].forEach(function (n) { try { n.stop(tt + .2); } catch (e) {} }); }
      };
    },
    aspira: function (b, t) { // aspirador: chiado da bomba + "slurp" borbulhante enquanto há líquido
      var ctx = b.ctx;
      var s = ctx.createBufferSource(); s.buffer = ruido(ctx); s.loop = true;
      var hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 3200; hp.Q.value = .7;
      var gh = ctx.createGain(); gh.gain.value = 0; s.connect(hp); hp.connect(gh); saida(b, gh, .05);
      var s2 = ctx.createBufferSource(); s2.buffer = ruido(ctx); s2.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 6; bp.frequency.value = 700;
      var lfo = ctx.createOscillator(); lfo.type = "sine"; lfo.frequency.value = 7; var lg = ctx.createGain(); lg.gain.value = 380; lfo.connect(lg); lg.connect(bp.frequency);
      var lfo2 = ctx.createOscillator(); lfo2.type = "sawtooth"; lfo2.frequency.value = 11; var lg2 = ctx.createGain(); lg2.gain.value = .5; var am = ctx.createGain(); am.gain.value = .5; lfo2.connect(lg2); lg2.connect(am.gain);
      var gs = ctx.createGain(); gs.gain.value = 0; s2.connect(bp); bp.connect(am); am.connect(gs); saida(b, gs, .18);
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260; var s3 = ctx.createBufferSource(); s3.buffer = ruido(ctx); s3.loop = true; var gl = ctx.createGain(); gl.gain.value = 0; s3.connect(lp); lp.connect(gl); saida(b, gl);
      s.start(t, .1); s2.start(t, .7); s3.start(t, 1.1); lfo.start(t); lfo2.start(t);
      return {
        set: function (contato, liquido, tt) {
          gh.gain.setTargetAtTime(contato ? .035 : .07, tt, .04);              // ar livre chia mais
          gs.gain.setTargetAtTime(contato ? .55 * Math.max(.15, liquido) : 0, tt, .03);
          gl.gain.setTargetAtTime(contato ? .35 * liquido : 0, tt, .05);
          bp.frequency.setTargetAtTime(500 + 900 * (1 - liquido), tt, .1); lfo2.frequency.setTargetAtTime(8 + 10 * (1 - liquido), tt, .1);
        },
        stop: function (tt) { [gh, gs, gl].forEach(function (g) { g.gain.setTargetAtTime(0, tt, .03); }); [s, s2, s3, lfo, lfo2].forEach(function (n) { try { n.stop(tt + .25); } catch (e) {} }); }
      };
    },
    empurra: function (b, t) { // silicone rangendo sob pressão (estica-desliza)
      var ctx = b.ctx, o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = "sawtooth"; o2.type = "square";
      o1.frequency.value = 220; o2.frequency.value = 330; var m2 = ctx.createGain(); m2.gain.value = .22; o2.connect(m2);
      var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 5; bp.frequency.value = 1300;
      var am = ctx.createGain(); am.gain.value = .45; var lfo = ctx.createOscillator(); lfo.type = "square"; lfo.frequency.value = 30; var lg = ctx.createGain(); lg.gain.value = .45; lfo.connect(lg); lg.connect(am.gain);
      var g = ctx.createGain(); g.gain.value = 0; o1.connect(bp); m2.connect(bp); bp.connect(am); am.connect(g); saida(b, g, .12);
      [o1, o2, lfo].forEach(function (o) { o.start(t); }); var k = 0;
      return {
        set: function (prog, vel, tt) {
          k++; var jit = 1 + Math.sin(k * 12.9898) * .04, f = (200 + 420 * Math.pow(prog, 1.2)) * jit;
          o1.frequency.setTargetAtTime(f, tt, .02); o2.frequency.setTargetAtTime(f * 1.5, tt, .02);
          lfo.frequency.setTargetAtTime(24 + 60 * prog, tt, .04); bp.frequency.setTargetAtTime(1100 + 2200 * prog, tt, .03);
          var mov = Math.min(1, vel / 200); g.gain.setTargetAtTime(mov * (.06 + .16 * prog) + .015 * prog, tt, .025);
        },
        stop: function (tt) { g.gain.setTargetAtTime(0, tt, .02); [o1, o2, lfo].forEach(function (o) { try { o.stop(tt + .2); } catch (e) {} }); }
      };
    }
  };

  /* ---------- sons pontuais ---------- */
  var SONS = {
    clique: function (b, t) { tom(b, "triangle", 1600, t, .002, .14, .05); tom(b, "sine", 2400, t + .01, .002, .05, .04); },
    whoosh: function (b, t, sobe) { // zoom da câmera
      chiado(b, t, .7, [["bandpass", sobe ? 300 : 2400, 1.4, sobe ? 2600 : 320, .6]], .25, .22, .4, .25);
      tom(b, "sine", sobe ? 90 : 160, t, .2, .12, .45, 0, sobe ? 160 : 70, .6);
    },
    hm: function (b, t) { // "Hã?" (pergunta, sobe no fim)
      voz(b, t, [[.42, 300, 270, [760, 1250, 2700], .16], [.3, 280, 420, [700, 1150, 2600], .15]]);
    },
    oba: function (b, t) { // "Ebaaa!"
      voz(b, t, [[.16, 380, 420, [500, 2000, 2700], .16, .05], [.55, 470, 400, [880, 1350, 2800], .2]]);
      tom(b, "sine", 120, t + .2, .003, .2, .05);
    },
    acha: function (b, t, i) { // sinal encontrado: "pling" que sobe a cada acerto
      var f = [880, 1108.7, 1318.5, 1760][i || 0];
      tom(b, "sine", f, t, .002, .16, .6, .4); tom(b, "sine", f * 2, t, .001, .05, .3, .4); tom(b, "triangle", f * 1.5, t + .06, .002, .06, .4, .4);
    },
    erro: function (b, t) { tom(b, "triangle", 330, t, .004, .1, .12); tom(b, "triangle", 262, t + .1, .004, .1, .16); },
    fura: function (b, t) { // fim da incisão: "tic" + sopro curto + gotinha
      chiado(b, t, .01, [["bandpass", 3800, 1.4]], .001, .25, .01);
      tom(b, "sine", 2600, t, .002, .06, .04, .2);
      chiado(b, t + .01, .15, [["bandpass", 1500, 1.5, 600, .12]], .005, .18, .12, .2);
      tom(b, "sine", 900, t + .12, .003, .12, .07, .35, 1700, .05);
    },
    bolha: function (b, t, f) { tom(b, "sine", f || 600, t, .003, .07, .05, .25, (f || 600) * 1.9, .04); },
    shlurp: function (b, t) { // último gole do aspirador: "shluuurp!" + estalo
      chiado(b, t, .45, [["bandpass", 350, 7, 2200, .4]], .03, .55, .35, .2);
      chiado(b, t, .3, [["lowpass", 500, .8]], .02, .3, .25);
      [0, .07, .13, .2, .26].forEach(function (d, i) { tom(b, "sine", 400 + i * 160, t + d, .003, .1, .05, .25, 900 + i * 260, .04); });
      tom(b, "sine", 700, t + .4, .003, .4, .12, .3, 140, .1);
      chiado(b, t + .4, .02, [["lowpass", 4000, .7]], .001, .35, .015);
    },
    brilho: function (b, t) { [2093, 2637, 3136, 4186].forEach(function (f, i) { var ti = t + i * .08; tom(b, "sine", f, ti, .002, .07, .8, .5); tom(b, "sine", f * 2.01, ti, .001, .02, .3, .5); }); },
    encaixe: function (b, t) { // "clic!" bem nítido do tubo encaixando + trava
      chiado(b, t, .008, [["bandpass", 2600, 1.2]], .001, .45, .007);
      [[1900, .26, .07], [2950, .13, .05], [4300, .05, .035]].forEach(function (p) { tom(b, "sine", p[0], t, .0015, p[1], p[2], .2); });
      tom(b, "sine", 160, t, .003, .45, .1, 0, 75, .09);
      var t2 = t + .05; chiado(b, t2, .006, [["bandpass", 3000, 1.5]], .001, .18, .005); tom(b, "sine", 2450, t2, .002, .1, .05, .3);
    },
    volta: function (b, t) { // soltou antes da hora: o tubinho volta
      var o = tom(b, "sine", 340, t, .004, .22, .26, .1, 210, .22);
      var lfo = b.ctx.createOscillator(), lg = b.ctx.createGain(); lfo.frequency.value = 16; lg.gain.setValueAtTime(40, t); lg.gain.exponentialRampToValueAtTime(1, t + .3);
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + .32);
    },
    ar: function (b, t, dur) { chiado(b, t, dur, [["highpass", 250, .7], ["bandpass", 600, 1, 1800, dur * .7]], dur * .4, .14, dur * .6, .15); },
    sucesso: function (b, t) { // sucesso suave: expiração de alívio + kalimba morna + brilho discreto (sem fanfarra)
      chiado(b, t, 1.4, [["highpass", 160, .7], ["bandpass", 900, .8, 380, 1.2]], .35, .1, 1.05, .2);
      var ctx = b.ctx;
      function kalimba(f, t0, pico) {
        var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain(), lp = ctx.createBiquadFilter();
        o.type = "sine"; o2.type = "sine"; o.frequency.value = f; o2.frequency.value = f * 5.95; lp.type = "lowpass"; lp.frequency.value = 3200;
        env(g.gain, t0, .006, pico, 1.4); env(g2.gain, t0, .002, pico * .18, .12);
        o.connect(g); o2.connect(g2); g.connect(lp); g2.connect(lp); saida(b, lp, .45); o.start(t0); o2.start(t0); o.stop(t0 + 1.5); o2.stop(t0 + .2);
      }
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { kalimba(f, t + .25 + i * .16, .13 - i * .015); });
      kalimba(392, t + .25, .07);
      [2093, 2637, 3136].forEach(function (f, i) { tom(b, "sine", f, t + .95 + i * .09, .004, .025, .9, .6); });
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
  /* Renderiza a lista de eventos gravada pelo jogo [{n, t(s), a:[...]}] em WAV (vídeo de demonstração). */
  function renderiza(eventos, dur, sr) {
    sr = sr || 48000; var oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr), b = criaBus(oc, oc.destination), cont = {}, mundoIni = null;
    eventos.forEach(function (e) {
      if (e.t < 0 || e.t > dur) return; var a = e.a || [];
      if (e.n === "contIni") cont[a[0]] = CONT[a[0]](b, e.t);
      else if (e.n === "contSet") { if (cont[a[0]]) cont[a[0]].set.apply(null, a.slice(1).concat([e.t])); }
      else if (e.n === "contFim") { if (cont[a[0]]) cont[a[0]].stop(e.t); cont[a[0]] = null; }
      else if (e.n === "mundoIni") { mundoIni = e.t; }
      else if (e.n === "mundoFim") { if (mundoIni !== null) agendaMundo(b, mundoIni, mundoIni, e.t); mundoIni = null; }
      else if (e.n === "mundoVol") b.mundoVol(a[0], e.t, a[1]);
      else if (e.n === "audicao") b.audicao(a[0], e.t, a[1]);
      else if (SONS[e.n]) SONS[e.n].apply(null, [b, e.t].concat(a));
    });
    if (mundoIni !== null) agendaMundo(b, mundoIni, mundoIni, dur);
    return oc.startRendering().then(wav);
  }
  global.SONS_TUBO = { SONS: SONS, CONT: CONT, criaBus: criaBus, agendaMundo: agendaMundo, renderiza: renderiza, PASSO: PASSO };
})(window);
