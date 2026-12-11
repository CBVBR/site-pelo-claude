/* Ouvido limpinho — Dr. Crysthian de Brida Vieira (Otorrino).
   Estados: inicio → posicionar → lavar → retirar → ouvir → fim */
(function () {
  "use strict";
  var B = window.SONS_BASE, T = B.tom, C = B.chiado;
  var SONS = B.estende({
    mundo: function (b, t) { // sons do ambiente (passarinhos, sininhos, murmúrio) atrás de um filtro: abafado → nítido. set(tt, corte, tempo)
      var ctx = b.ctx, lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = .7; lp.frequency.setValueAtTime(320, t);
      var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 1); lp.connect(g); B.saida(b, g, .25);
      var s = 7, nos = [];
      for (var k = 0; k < 110; k++) { s = (s * 9301 + 49297) % 233280; var r = s / 233280, ti = t + .4 + k * .55 + r * .3;
        for (var c = 0; c < 2; c++) { var tc = ti + c * .11, o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(2300 + r * 900, tc); o.frequency.exponentialRampToValueAtTime(3500 + r * 900, tc + .07);
          B.env(og.gain, tc, .005, .05, .08); o.connect(og); og.connect(lp); o.start(tc); o.stop(tc + .12); nos.push(o); } }
      var notas = [523.25, 659.25, 783.99, 880, 1046.5];
      for (k = 0; k < 40; k++) { var tn = t + .9 + k * 1.3, f = notas[(k * 3) % 5], on = ctx.createOscillator(), ng = ctx.createGain(); on.type = "sine"; on.frequency.value = f;
        B.env(ng.gain, tn, .006, .07, 1.1); on.connect(ng); ng.connect(lp); on.start(tn); on.stop(tn + 1.2); nos.push(on);
        var h = ctx.createOscillator(), hg = ctx.createGain(); h.frequency.value = f * 3.01; B.env(hg.gain, tn, .003, .02, .4); h.connect(hg); hg.connect(lp); h.start(tn); h.stop(tn + .5); nos.push(h); }
      var ns = ctx.createBufferSource(); ns.buffer = B.ruido(ctx); ns.loop = true; var nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = 500; nf.Q.value = .6;
      var nsg = ctx.createGain(); nsg.gain.value = .05; ns.connect(nf); nf.connect(nsg); nsg.connect(lp); ns.start(t); nos.push(ns);
      return { set: function (tt, corte, tempo) { lp.frequency.cancelScheduledValues(tt); lp.frequency.setTargetAtTime(corte, tt, (tempo || .5) / 3); },
        stop: function (tt) { g.gain.cancelScheduledValues(tt); g.gain.setTargetAtTime(0.0001, tt, .08); nos.forEach(function (o) { try { o.stop(tt + .5); } catch (e) {} }); } };
    },
    borbulha: function (b, t) { [0, .06, .13].forEach(function (d, i) { T(b, "sine", 380 + i * 120, t + d, .004, .07, .06, .3, 900 + i * 200, .05); }); },
    estalo: function (b, t) { C(b, t, .05, [["bandpass", 1200, 2]], .002, .3, .05, .2); T(b, "sine", 160, t, .004, .25, .12, .1, 80, .1); },
    schlop: function (b, t) { B.SONS.pop(b, t, true); C(b, t + .02, .25, [["bandpass", 900, 1.4, 300, .2]], .01, .25, .22, .3); }
  });
  var $ = function (s) { return document.querySelector(s); };
  var J = NUCLEO.jogo({
    chave: "ouvido", sons: SONS,
    textos: {
      posicionar: ["Passo 1 · Posicione a orelha", "Segure a orelha e puxe para cima e para trás: o conduto fica mais reto para o otoscópio."],
      quase: ["Quase!", "Puxe mais um pouco, com firmeza, até a barra encher."],
      lavar: ["Passo 2 · Lave com água morna", "Segure o dedo na fresta escura, entre a cera e a parede, para o jato soltar a cera."],
      lavarSem: ["Primeiro, a lavagem", "Toque no botão “Lavagem” para pegar o irrigador."],
      centro: ["Mire na fresta, não no centro", "O jato vai pela parede do conduto, na fresta escura em cima da cera, e não direto no tímpano."],
      retirar: ["Passo 3 · Retire o bloco", "A cera soltou! Segure o bloco e puxe para baixo, para fora, até a barra encher."],
      ouvir: ["Passo 4 · Escute", "Olhe o tímpano: cinza-perolado, com o reflexo de luz. E o som… escute como fica."],
      fim: ["Prontinho", "Tímpano à vista e audição clara."]
    },
    rotulos: { posicionar: "Posicionar", lavar: "Lavar", retirar: "Retirar a cera", ouvir: "Escutar" },
    aoEstado: aoEstado, comeca: function () { reinicia(); }, reinicia: reinicia, acao: acaoTeclado
  });
  var svg = J.svg;
  var E = { perfil: $("#perfil"), oto: $("#oto"), orelha: $("#orelha"), meato: $("#meato"), otoscopio: $("#otoscopio"), alvoOrelha: $("#alvo-orelha"),
    agua: $("#agua"), ondas: $("#ondas"), cera: $("#cera"), ceraG: $("#cera-g"), trincas: $("#trincas"), fresta: $("#fresta"), alvoFresta: $("#alvo-fresta"), mira: $("#mira"),
    btnAgua: $("#btn-agua"), arI: $("#ar-i"), arTxt: $("#ar-txt"), leg: $("#btn-legendas") };
  var ORELHA = { x: 318, y: 150 }, BASE = { x: 262, y: 300 }, FRESTA = { x: 230, y: 122 }, CENTRO = { x: 238, y: 228 }, OC = { x: 235, y: 220 }, BICO = { x: 366, y: 356 };
  var U1 = { x: .55, y: -.83 }, U2 = (function () { var l = Math.hypot(.3, 1); return { x: .3 / l, y: 1 / l }; })();
  var ferramenta = null, lavagem = 0, segurando = null, avisouCentro = 0;
  var NIVEIS = [[16, "var(--ruim)", "Abafada"], [55, "var(--medio)", "Melhorando"], [100, "var(--bom)", "Nítida"]];
  function nivel(i) { var n = NIVEIS[i]; E.arI.style.width = n[0] + "%"; E.arI.style.backgroundColor = n[1]; E.arTxt.textContent = n[2]; }

  function aoEstado(s) {
    E.btnAgua.disabled = s !== "lavar";
    E.alvoOrelha.classList.toggle("on", s === "posicionar");
    E.alvoFresta.classList.toggle("on", s === "lavar" && ferramenta === "agua");
    J.mostraForca(s === "posicionar" || s === "lavar" || s === "retirar", s === "lavar" ? "Cera soltando" : "Força do puxão");
    E.leg.hidden = !(s === "ouvir" || s === "fim");
    var n = { posicionar: 1, lavar: 2, retirar: 3, ouvir: 4, fim: 5 }[s]; if (n) J.passo(n);
    if (J.textosEstado !== false && n) J.dica(s);
  }
  function vistaOto(k) { // 0 = perfil, 1 = otoscópio
    E.perfil.setAttribute("opacity", (1 - k).toFixed(3)); E.oto.setAttribute("opacity", k.toFixed(3));
    var s1 = 1 + 5 * k; E.perfil.setAttribute("transform", "translate(246,222) scale(" + s1.toFixed(3) + ") translate(-246,-222)");
    var s2 = .25 + .75 * k; E.oto.setAttribute("transform", "translate(235,220) scale(" + s2.toFixed(3) + ") translate(-235,-220)");
    E.perfil.style.display = k >= 1 ? "none" : ""; E.oto.style.display = k <= 0 ? "none" : "";
  }
  function reinicia() {
    if (puxa1.ativo()) puxa1.solta(false); if (puxa2.ativo()) puxa2.solta(false);
    segurando = null; lavagem = 0; ferramenta = null; E.btnAgua.setAttribute("aria-pressed", false);
    E.orelha.removeAttribute("transform"); E.meato.setAttribute("rx", 9); E.otoscopio.setAttribute("transform", "translate(130,60)");
    vistaOto(0); E.cera.removeAttribute("transform"); E.ceraG.removeAttribute("opacity"); E.ceraG.style.display = ""; E.trincas.setAttribute("stroke-dashoffset", 320);
    E.fresta.removeAttribute("transform"); E.agua.textContent = ""; E.ondas.textContent = ""; E.mira.setAttribute("opacity", 0);
    J.raiz.classList.remove("aliviado"); nivel(0); J.fala("Tá tudo abafado…"); J.ir("posicionar");
  }

  /* ---------- passo 1: puxar a orelha para cima e para trás ---------- */
  var puxa1 = J.puxador({
    dir: U1, dist: 90, som: "rangido", somBase: .7, tremor: 1,
    mover: function (prog, tens, tremor) {
      var jx = tremor ? (Math.random() - .5) * tremor : 0;
      E.orelha.setAttribute("transform", "translate(" + (U1.x * 16 * tens + jx).toFixed(2) + "," + (U1.y * 16 * tens).toFixed(2) + ") rotate(" + (-7 * tens).toFixed(2) + " " + BASE.x + " " + BASE.y + ")");
      E.meato.setAttribute("rx", (9 + 3 * tens).toFixed(2));
    },
    soltou: function (completo, prog) {
      if (!completo) { J.Som.toca("volta"); if (prog > .15) J.dica("quase", true);
        J.anima(J.reduz() ? 100 : 420, function (t) { var k = 1 - (J.reduz() ? t : J.mola(t)); E.orelha.setAttribute("transform", "translate(" + (U1.x * 16 * k * prog).toFixed(2) + "," + (U1.y * 16 * k * prog).toFixed(2) + ") rotate(" + (-7 * k * prog).toFixed(2) + " " + BASE.x + " " + BASE.y + ")"); });
        return; }
      entraOtoscopio();
    }
  });
  function entraOtoscopio() {
    J.ocupado = true; J.rotulo(); J.Som.toca("encaixe"); J.vibra([12, 30, 12]); J.fala("Conduto retinho!"); var r = J.reduz();
    J.anima(r ? 100 : 600, function (t) { var e = J.easeInOut(t); E.otoscopio.setAttribute("transform", "translate(" + (130 * (1 - e) - 4 * e).toFixed(1) + "," + (60 * (1 - e)).toFixed(1) + ")"); }, function () {
      J.Som.toca("luz");
      J.anima(r ? 150 : 1000, function (t) { vistaOto(J.easeInOut(t)); }, function () {
        J.ocupado = false; J.Som.inicia("mundo"); J.fala("Escuto tudo abafado…"); J.ir("lavar"); selecionaAgua();
      });
    });
  }

  /* ---------- passo 2: lavar (segurar e mirar) ---------- */
  var jato = null;
  function mira(p) { var dx = p.x - OC.x, dy = p.y - OC.y, d = Math.hypot(dx, dy); if (d > 160) { p = { x: OC.x + dx / d * 160, y: OC.y + dy / d * 160 }; } return p; }
  function iniciaJato(p) {
    segurando = { p: mira(p), t: performance.now() }; J.Som.inicia("agua"); J.Som.ajusta("agua", .8, .85); J.vibra(8);
    if (!jato) jato = J.cria("path", { fill: "none", stroke: "#bfe9ff", "stroke-width": 5, "stroke-linecap": "round", opacity: .85 }, E.agua);
    E.alvoFresta.classList.remove("on"); requestAnimationFrame(lacoJato);
  }
  function paraJato() {
    if (!segurando) return; segurando = null; J.Som.para("agua"); if (jato) { jato.remove(); jato = null; } E.mira.setAttribute("opacity", 0);
    if (J.estado === "lavar") E.alvoFresta.classList.add("on");
  }
  var ultGota = 0, ultBolha = 0;
  function lacoJato(now) {
    if (!segurando || J.estado !== "lavar") return;
    var dt = Math.min(50, now - segurando.t); segurando.t = now; var p = segurando.p;
    var c = { x: (BICO.x + p.x) / 2 + 20, y: (BICO.y + p.y) / 2 + 10 };
    jato.setAttribute("d", "M" + BICO.x + "," + BICO.y + " Q" + c.x.toFixed(1) + "," + c.y.toFixed(1) + " " + p.x.toFixed(1) + "," + p.y.toFixed(1));
    jato.setAttribute("stroke-width", (4 + Math.sin(now / 40) * 1.2).toFixed(2));
    E.mira.setAttribute("cx", p.x.toFixed(1)); E.mira.setAttribute("cy", p.y.toFixed(1)); E.mira.setAttribute("opacity", .8);
    var naFresta = J.dist(p, FRESTA) < 42;
    lavagem = Math.min(1, lavagem + dt * (naFresta ? .00048 : .00007));
    if (!naFresta && J.dist(p, CENTRO) < 80 && now - avisouCentro > 2500) { avisouCentro = now; J.dica("centro", true); J.Som.toca("erro"); }
    else if (naFresta && el_dicaCentro()) J.dica("lavar");
    J.forca(lavagem);
    E.trincas.setAttribute("stroke-dashoffset", (320 * (1 - Math.min(1, lavagem * 1.2))).toFixed(1));
    var w = J.reduz() ? 0 : Math.sin(now / 70) * 1.6 * lavagem;
    E.cera.setAttribute("transform", "rotate(" + w.toFixed(2) + " 240 230) translate(0," + (lavagem * 4).toFixed(2) + ")");
    E.fresta.setAttribute("transform", "translate(230,124) scale(1," + (1 + lavagem * 1.6).toFixed(3) + ") translate(-230,-124)");
    // gotas que respingam e voltam pela borda
    if (now - ultGota > 45) { ultGota = now; gota(p, naFresta); }
    if (naFresta && now - ultBolha > 520) { ultBolha = now; J.Som.toca("borbulha"); }
    J.Som.ajusta("agua", .8, naFresta ? .6 : .9);
    if (lavagem >= 1) { paraJato(); soltou(); return; }
    requestAnimationFrame(lacoJato);
  }
  function el_dicaCentro() { return /centro/.test(document.getElementById("dica-titulo").textContent); }
  function gota(p, fresta) {
    var a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 60, c = J.cria("circle", { cx: p.x, cy: p.y, r: (1.5 + Math.random() * 2.5).toFixed(1) }, E.agua);
    if (fresta) a = Math.PI * (.15 + Math.random() * .7); // escorre para baixo, pelos lados da cera
    var x0 = p.x, y0 = p.y;
    J.anima(500, function (t) { c.setAttribute("cx", (x0 + Math.cos(a) * v * t).toFixed(1)); c.setAttribute("cy", (y0 + Math.sin(a) * v * t + 60 * t * t).toFixed(1)); c.setAttribute("opacity", (1 - t).toFixed(2)); }, function () { c.remove(); });
  }
  function soltou() {
    J.ocupado = true; J.rotulo(); J.Som.toca("estalo"); J.vibra([15, 40, 15]); J.treme(); J.fx.texto(240, 200, "soltou!", "#b9772a");
    J.fala("Senti algo mexer!"); E.trincas.setAttribute("stroke-dashoffset", 0);
    setTimeout(function () { J.ocupado = false; J.ir("retirar"); }, J.reduz() ? 200 : 650);
  }

  /* ---------- passo 3: retirar o bloco com resistência ---------- */
  var puxa2 = J.puxador({
    dir: U2, dist: 110, som: "rangido", somBase: .55, tremor: 1.6,
    mover: function (prog, tens, tremor) {
      var jx = tremor ? (Math.random() - .5) * tremor : 0, jy = tremor ? (Math.random() - .5) * tremor : 0, s = 1 + .1 * tens;
      E.cera.setAttribute("transform", "translate(" + (U2.x * 24 * tens + jx).toFixed(2) + "," + (4 + U2.y * 24 * tens + jy).toFixed(2) + ") translate(240,230) scale(" + s.toFixed(3) + ") translate(-240,-230)");
    },
    soltou: function (completo, prog) {
      if (!completo) { J.Som.toca("volta"); if (prog > .15) J.dica("quase", true);
        J.anima(J.reduz() ? 100 : 420, function (t) { var k = 1 - (J.reduz() ? t : J.mola(t)), tn = k * prog;
          E.cera.setAttribute("transform", "translate(" + (U2.x * 24 * tn).toFixed(2) + "," + (4 + U2.y * 24 * tn).toFixed(2) + ") translate(240,230) scale(" + (1 + .1 * tn).toFixed(3) + ") translate(-240,-230)"); });
        return; }
      tirou();
    }
  });
  function tirou() {
    J.ocupado = true; J.rotulo(); J.Som.toca("schlop"); J.vibra([30, 30, 60]); J.treme(); J.fx.estouro(300, 330, "plop!", "#b9772a", 10, 40);
    var r = J.reduz();
    J.anima(r ? 150 : 650, function (t) { var e = J.easeOut(t), s = 1.1 + 1.6 * e;
      E.cera.setAttribute("transform", "translate(" + (U2.x * (24 + 200 * e)).toFixed(1) + "," + (4 + U2.y * (24 + 260 * e)).toFixed(1) + ") translate(240,230) scale(" + s.toFixed(3) + ") rotate(" + (20 * e).toFixed(1) + ") translate(-240,-230)");
      E.ceraG.setAttribute("opacity", (1 - e).toFixed(3)); }, function () {
      E.ceraG.style.display = "none"; J.Som.toca("brilho"); J.fx.faisca(285, 300, "#ffffff", 8, 8, 20); nivel(1);
      J.fala("Uau… que alívio!"); J.ocupado = false; J.ir("ouvir");
      setTimeout(ouvir, r ? 1000 : 2000); // passo passivo: a audição volta sozinha
    });
  }

  /* ---------- passo 4: ouvir (filtro abre: abafado → nítido) ---------- */
  function ouvir() {
    if (J.estado !== "ouvir" || J.ocupado) return; J.ocupado = true; J.rotulo();
    J.Som.ajusta("mundo", 14000, 1.6); J.vibra(15); nivel(2); J.raiz.classList.add("aliviado"); J.fala("Que som nítido!");
    if (!J.reduz()) for (var i = 0; i < 5; i++) (function (i) { setTimeout(function () { onda(); }, i * 380); })(i);
    setTimeout(J.tcharam, J.reduz() ? 1500 : 3000);
  }
  function onda() {
    var p = J.cria("path", { d: "M150,120 A120,120 0 0 0 150,330" }, E.ondas);
    J.anima(1200, function (t) { var r = 150 - 70 * t, x = OC.x - r * .55; p.setAttribute("d", "M" + (x + 20).toFixed(1) + "," + (OC.y - r * .8).toFixed(1) + " Q" + (x - 20).toFixed(1) + "," + OC.y + " " + (x + 20).toFixed(1) + "," + (OC.y + r * .8).toFixed(1));
      p.setAttribute("opacity", (Math.sin(Math.PI * t) * .8).toFixed(2)); }, function () { p.remove(); });
  }

  /* ---------- ponteiro ---------- */
  svg.addEventListener("pointerdown", function (e) {
    J.Som.liga(); if (J.ocupado) return; var p = J.pt(e);
    if (J.estado === "posicionar") { if (J.dist(p, ORELHA) < 95) { puxa1.pega(p); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); } return; }
    if (J.estado === "lavar") {
      if (ferramenta !== "agua") { J.dica("lavarSem", true); E.btnAgua.classList.add("chama"); return; }
      iniciaJato(p); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return;
    }
    if (J.estado === "retirar") { if (J.dist(p, CENTRO) < 130) { puxa2.pega(p); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); } return; }
    if (J.estado === "ouvir") { ouvir(); e.preventDefault(); }
  });
  svg.addEventListener("pointermove", function (e) {
    var p = J.pt(e);
    if (puxa1.ativo()) { puxa1.move(p); e.preventDefault(); return; }
    if (puxa2.ativo()) { puxa2.move(p); e.preventDefault(); return; }
    if (segurando) { segurando.p = mira(p); e.preventDefault(); }
  });
  function fim() { if (puxa1.ativo()) puxa1.solta(false); if (puxa2.ativo()) puxa2.solta(false); paraJato(); }
  svg.addEventListener("pointerup", fim); svg.addEventListener("pointercancel", fim); svg.addEventListener("lostpointercapture", fim);
  function selecionaAgua() { ferramenta = "agua"; E.btnAgua.setAttribute("aria-pressed", true); E.btnAgua.classList.remove("chama"); E.alvoFresta.classList.add("on"); J.dica("lavar"); }
  E.btnAgua.addEventListener("click", function () { J.Som.liga(); J.Som.toca("clique"); if (J.estado === "lavar") selecionaAgua(); });

  function acaoTeclado(s) {
    if (s === "posicionar") { J.ocupado = true; puxa1.auto(1000); }
    else if (s === "lavar") { ferramenta = "agua"; E.btnAgua.setAttribute("aria-pressed", true); E.btnAgua.classList.remove("chama"); iniciaJato(FRESTA); }
    else if (s === "retirar") { J.ocupado = true; puxa2.auto(1100); }
    else if (s === "ouvir") ouvir();
  }

  vistaOto(0); nivel(0);
  window.JOGO.alvos = function () { return { orelha: ORELHA, U1: U1, fresta: FRESTA, centro: CENTRO, U2: U2, lavagem: lavagem }; };
})();
