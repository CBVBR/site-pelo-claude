/* Lavagem nasal — Dr. Crysthian de Brida Vieira (Otorrino).
   Estados: inicio → erro → inclinar → apertar → respirar → fim */
(function () {
  "use strict";
  var B = window.SONS_BASE, T = B.tom, C = B.chiado;
  var SONS = B.estende({
    frasco: function (b, t) { // plástico do frasco sendo apertado — set(tt, pressão)
      var ctx = b.ctx, s = ctx.createBufferSource(); s.buffer = B.ruido(ctx); s.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2600; bp.Q.value = 1.4;
      var am = ctx.createGain(); am.gain.value = .5; var lfo = ctx.createOscillator(); lfo.type = "square"; lfo.frequency.value = 17; var lg = ctx.createGain(); lg.gain.value = .5; lfo.connect(lg); lg.connect(am.gain);
      var g = ctx.createGain(); g.gain.setValueAtTime(0, t); s.connect(bp); bp.connect(am); am.connect(g); B.saida(b, g, .1);
      s.start(t, (t * 3.7) % 1.5); lfo.start(t);
      C(b, t, .04, [["bandpass", 1800, 2]], .002, .12, .04);
      return { set: function (tt, p) { g.gain.setTargetAtTime(.05 * p, tt, .05); bp.frequency.setTargetAtTime(2000 + 1500 * p, tt, .05); lfo.frequency.setTargetAtTime(10 + 20 * p, tt, .05); },
        stop: function (tt) { g.gain.setTargetAtTime(0, tt, .03); try { s.stop(tt + .3); lfo.stop(tt + .3); } catch (e) {} } };
    }
  });
  var $ = function (s) { return document.querySelector(s); };
  var J = NUCLEO.jogo({
    chave: "lavagem-nasal", sons: SONS,
    textos: {
      erro: ["Passo 1 · Veja o erro comum", "Cabeça para trás… Pressione a cena e arraste para apertar o frasco. O que acontece?"],
      tossiu: ["Engasgou!", "Com a cabeça para trás, o soro desce para a garganta e faz tossir."],
      inclinar: ["Passo 2 · Incline para a frente", "Arraste a testa para baixo: cabeça para a frente, sobre a pia, até a faixa verde."],
      apertar: ["Passo 3 · Aperte com pressão contínua", "Pressione e arraste para apertar o frasco. Mantenha a pressão na faixa verde, sem exagero."],
      forte: ["Mais suave!", "Pressão forte demais. Aperte de forma suave e contínua, na faixa verde."],
      fraco: ["Aperte um pouco mais", "Arraste um pouco mais para o soro passar."],
      respirar: ["Passo 4 · Respire", "Nariz limpinho! Agora é só observar a respiração."],
      fim: ["Prontinho", "O soro levou a secreção e o ar voltou a passar."]
    },
    rotulos: { erro: "Apertar (cabeça para trás)", inclinar: "Inclinar a cabeça", apertar: "Apertar o frasco", respirar: "Respirar" },
    aoEstado: aoEstado, comeca: function () { reinicia(); }, reinicia: reinicia, acao: acaoTeclado
  });
  var svg = J.svg;
  var E = { rot: $("#cabeca-rot"), frasco: $("#frasco-corpo"), ida: $("#soro-ida"), garg: $("#soro-garganta"), volta: $("#soro-volta"),
    muco: [].slice.call(document.querySelectorAll("#muco .muco")), gotas: $("#gotas"), poca: $("#poca"), cornetos: $("#cornetos"), rotVolta: $("#rotulo-volta"),
    arI: $("#ar-i"), arTxt: $("#ar-txt"), barra: $("#forca-barra") };
  var PIV = { x: 200, y: 400 }, ESC = { s: .8, x: 12, y: 24 };
  var CAM = { ida: $("#c-ida"), garg: $("#c-garganta"), volta: $("#c-volta") }, LEN = {};
  Object.keys(CAM).forEach(function (k) { LEN[k] = CAM[k].getTotalLength(); });
  var arLocal = J.cria("g", { id: "ar-local", "aria-hidden": "true" }, E.rot);
  var th = -18, thAlvo = -18, f = { ida: 0, garg: 0, volta: 0 }, limpo = 0, pressao = 0, aperto = null, tossiu = false, mucos = [];
  function mundo(p, ang) { ang = (ang == null ? th : ang) * Math.PI / 180; var vx = p.x - PIV.x, vy = p.y - PIV.y, c = Math.cos(ang), s = Math.sin(ang);
    return { x: ESC.x + ESC.s * (PIV.x + vx * c - vy * s), y: ESC.y + ESC.s * (PIV.y + vx * s + vy * c) }; }
  var PIVM = mundo(PIV, 0), TESTA = { x: 330, y: 110 }, NARINA = { x: 387, y: 278 }, BOCA = { x: 370, y: 322 };
  function desenhaCabeca() { E.rot.setAttribute("transform", "rotate(" + th.toFixed(2) + " " + PIV.x + " " + PIV.y + ")"); }
  function desenhaFluxo() {
    [["ida", E.ida], ["garg", E.garg], ["volta", E.volta]].forEach(function (k) { var L = LEN[k[0]]; k[1].setAttribute("stroke-dasharray", L.toFixed(1) + " " + (L + 10).toFixed(1)); k[1].setAttribute("stroke-dashoffset", (L * (1 - f[k[0]])).toFixed(1)); k[1].setAttribute("opacity", f[k[0]] > 0 ? "" : 0); });
    var vol = 1 - .5 * Math.min(1, limpo + f.garg * .3); $("#frasco-nivel").setAttribute("transform", "translate(0," + (60 * (1 - vol)).toFixed(1) + ") scale(1," + vol.toFixed(3) + ") translate(0,0)");
  }
  function desenhaFrasco() { var p = pressao; E.frasco.setAttribute("transform", "translate(0,50) scale(" + (1 - .2 * p).toFixed(3) + "," + (1 + .03 * p).toFixed(3) + ") translate(0,-50)"); }
  var NIV = [[12, "var(--ruim)", "Entupido"], [100, "var(--bom)", "Livre"]];
  function nivelNariz(v) { E.arI.style.width = (12 + 88 * v).toFixed(0) + "%"; E.arI.style.backgroundColor = v >= 1 ? "var(--bom)" : v > 0 ? "var(--medio)" : "var(--ruim)"; E.arTxt.textContent = v >= 1 ? "Livre" : v > 0 ? "Lavando " + Math.round(v * 100) + "%" : "Entupido"; }
  function faixa(a, b) { E.barra.style.setProperty("--fa", a + "%"); E.barra.style.setProperty("--fb", b + "%"); }

  /* rosto paramétrico (mesmo desenho do jogo do splint) */
  var ROSTOS = { tenso: { t: .8, a: .45, s: -.5, b: .15 }, tosse: { t: 1, a: 0, s: -.8, b: 1 }, boca: { t: .3, a: .65, s: 0, b: .85 }, inspira: { t: .1, a: 0, s: .25, b: 0 }, feliz: { t: 0, a: 1, s: 1, b: 0 } };
  var face = Object.assign({}, ROSTOS.tenso), faceId = 0;
  var F = { branco: $("#olho-branco"), clip: $("#olho-clip-path"), palp: $("#palpebra"), inf: $("#palpebra-inf"), ruga: $("#ruga"), boca: $("#boca-abertura"), com: $("#comissura"), sob: $("#sobrancelha") };
  function desenhaRosto(fc) {
    var a = fc.a, t = fc.t, n = function (v) { return v.toFixed(2); };
    var cu = 151 - 9.5 * a + (1 - a) * 3 * (1 - t) * (a < .2 ? 1 : 0), cl = 152 + 3 * a, olho = "M306,151 Q316," + n(cu) + " 327,150 Q316," + n(cl) + " 306,151 Z";
    F.branco.setAttribute("d", olho); F.clip.setAttribute("d", olho);
    F.palp.setAttribute("d", "M305,151 Q316," + n(Math.min(cu, 153.5) - .3) + " 327.5,150");
    F.inf.setAttribute("d", "M308,152.5 Q317," + n(153 + 3 * a + 1.6 * t) + " 326,151.5"); F.inf.setAttribute("opacity", n(.25 + .45 * t));
    F.ruga.setAttribute("opacity", n(t * .9));
    F.sob.setAttribute("d", "M300," + n(131 - 2 * (1 - t)) + " Q318," + n(124 + 3 * t - 3 * (1 - t)) + " 338," + n(128 + 10 * t - 2 * (1 - t)));
    F.com.setAttribute("d", "M364,321 Q355," + n(322 - 2 * fc.s) + " 347," + n(323 - 7 * fc.s));
    F.boca.setAttribute("d", "M359,321 Q366," + n(321 - 3.5 * fc.b) + " 371.5,321 Q366," + n(321 + 6 * fc.b) + " 359,321 Z");
  }
  function rosto(k, dur) {
    var alvo = ROSTOS[k], de = Object.assign({}, face), id = ++faceId;
    if (dur === 0) { face = Object.assign({}, alvo); desenhaRosto(face); return; }
    J.anima(J.reduz() ? 150 : (dur || 600), function (x) { if (id !== faceId) return; var e = J.easeInOut(x); Object.keys(alvo).forEach(function (c) { face[c] = de[c] + (alvo[c] - de[c]) * e; }); desenhaRosto(face); });
  }

  function aoEstado(s) {
    var n = { erro: 1, inclinar: 2, apertar: 3, respirar: 4, fim: 5 }[s]; if (n) { J.passo(n); J.dica(s); }
    J.mostraForca(s === "erro" || s === "inclinar" || s === "apertar", s === "inclinar" ? "Inclinação da cabeça" : "Pressão no frasco");
    if (s === "inclinar") { faixa(70, 96); J.forca((th + 25) / 70); } else faixa(30, 78);
  }
  function reinicia() {
    aperto = null; pressao = 0; tossiu = false; limpo = 0; f = { ida: 0, garg: 0, volta: 0 }; th = thAlvo = -18; desenhaCabeca(); desenhaFluxo(); desenhaFrasco();
    E.gotas.textContent = ""; arLocal.textContent = ""; E.poca.setAttribute("rx", 0); E.poca.setAttribute("ry", 0); E.cornetos.classList.remove("desinchado"); E.rotVolta.classList.remove("on");
    var pos = [.3, .48, .64, .8]; mucos = E.muco.map(function (m, i) { m.removeAttribute("opacity"); var o = { el: m, s: pos[i], solto: false }; posMuco(o); return o; });
    J.raiz.classList.remove("aliviado"); rosto("tenso", 0); nivelNariz(0); J.fala("Nariz entupido…"); J.ir("erro");
  }
  function posMuco(m) { var p = CAM.volta.getPointAtLength(LEN.volta * Math.min(1, m.s)); m.el.setAttribute("cx", p.x.toFixed(1)); m.el.setAttribute("cy", p.y.toFixed(1)); }

  /* ---------- apertar o frasco (passos 1 e 3) ---------- */
  var ultimo = 0, ultGota = 0, avisoT = 0;
  function comecaAperto(p) { aperto = { p0: p }; pressao = 0; J.Som.inicia("frasco"); J.vibra(6); if (!rodando) { rodando = true; ultimo = performance.now(); requestAnimationFrame(laco); } }
  function moveAperto(p) { if (!aperto) return; pressao = J.clamp(J.dist(p, aperto.p0) / 95, 0, 1); }
  function soltaAperto() { if (!aperto) return; aperto = null; J.Som.para("frasco"); }
  var rodando = false;
  function laco(now) {
    var dt = Math.min(50, now - ultimo); ultimo = now;
    if (!aperto && !auto) pressao = Math.max(0, pressao - dt * .004);
    desenhaFrasco(); if (aperto || auto) J.Som.ajusta("frasco", pressao);
    var s = J.estado, fluxo = 0;
    if (s === "erro" && !tossiu) {
      J.forca(pressao); fluxo = pressao > .12 ? pressao : 0;
      if (fluxo) { if (f.ida < 1) f.ida = Math.min(1, f.ida + dt * fluxo * .0016); else f.garg = Math.min(1, f.garg + dt * fluxo * .0016); }
      if (f.garg > .85) tosse();
    } else if (s === "apertar") {
      J.forca(pressao); var bom = pressao >= .3 && pressao <= .78; E.barra.classList.toggle("alto", pressao > .78); E.barra.classList.toggle("bom", bom);
      if (pressao > .78 && now - avisoT > 1800) { avisoT = now; J.dica("forte", true); J.Som.toca("erro"); }
      else if (bom && /suave|mais/i.test(document.getElementById("dica-titulo").textContent)) J.dica("apertar");
      fluxo = bom ? pressao : pressao > .78 ? .15 : pressao > .12 ? .1 : 0;
      if (fluxo) {
        if (f.ida < 1) f.ida = Math.min(1, f.ida + dt * fluxo * .0022);
        else if (f.volta < 1) { f.volta = Math.min(1, f.volta + dt * fluxo * .0022); E.rotVolta.classList.add("on"); }
        else { limpo = Math.min(1, limpo + dt * (bom ? .00024 : .00004)); nivelNariz(limpo);
          if (now - ultGota > 70) { ultGota = now; gota(false); } }
      }
      mucos.forEach(function (m, i) { if (!m.solto && f.volta >= 1 && limpo > i * .18) { m.s += dt * .0005 * (fluxo ? 1 : 0); posMuco(m); if (m.s >= 1) { m.solto = true; m.el.setAttribute("opacity", 0); gota(true); J.Som.toca("pop", true); J.vibra(10); } } });
      if (limpo >= 1 && mucos.every(function (m) { return m.solto; })) { terminou(); }
    }
    if (fluxo > 0) { if (!J.Som.ativo("agua")) J.Som.inicia("agua"); J.Som.ajusta("agua", .4 + .5 * fluxo, s === "erro" && f.ida >= 1 ? .1 : .35); }
    else if (J.Som.ativo("agua")) J.Som.para("agua");
    desenhaFluxo();
    if (aperto || auto || pressao > 0 || f.ida > 0 && (s === "erro" || s === "apertar")) requestAnimationFrame(laco); else rodando = false;
  }
  function gota(muco) { // cai da narina para a pia (no mundo, com gravidade)
    var n = mundo(NARINA), c = J.cria("circle", { cx: n.x, cy: n.y, r: muco ? 4.5 : (1.4 + Math.random() * 1.6).toFixed(1), class: muco ? "g-muco" : "" }, E.gotas);
    var vx = (Math.random() - .3) * 20, y0 = n.y, x0 = n.x, chao = 398, T0 = Math.sqrt(Math.max(1, chao - y0) / 300) * 1000;
    J.anima(T0, function (t) { var tt = t * T0 / 1000; c.setAttribute("cx", (x0 + vx * tt).toFixed(1)); c.setAttribute("cy", Math.min(chao, y0 + 300 * tt * tt).toFixed(1)); }, function () {
      c.remove(); var rx = Math.min(60, +E.poca.getAttribute("rx") + (muco ? 3 : .35)); E.poca.setAttribute("rx", rx.toFixed(1)); E.poca.setAttribute("ry", (rx * .18).toFixed(1));
      if (muco || Math.random() < .25) J.Som.toca("gota", muco ? .7 : 1 + Math.random() * .4); });
  }
  function tosse() {
    tossiu = true; soltaAperto(); J.Som.para("agua"); J.Som.toca("tosse", 3); J.vibra([40, 60, 40, 60, 40]); rosto("tosse", 150); J.fala("Cof! Cof! Desceu pra garganta!");
    J.dica("tossiu", true); J.ocupado = true; J.rotulo(); var b = mundo(BOCA);
    for (var i = 0; i < 3; i++) (function (i) { setTimeout(function () { J.treme(); for (var k = 0; k < 6; k++) respingo(b); var t0 = th; J.anima(220, function (t) { th = t0 + Math.sin(t * Math.PI) * 4; desenhaCabeca(); }); }, i * 320); })(i);
    setTimeout(function () {
      J.anima(J.reduz() ? 100 : 700, function (t) { f.ida = 1 - t; f.garg = 1 - t; desenhaFluxo(); }, function () { f.ida = f.garg = 0; desenhaFluxo(); });
      rosto("tenso"); J.fala("Vamos do jeito certo?"); J.ocupado = false; J.ir("inclinar");
    }, J.reduz() ? 900 : 1900);
  }
  function respingo(p) {
    var a = -Math.PI * (.05 + Math.random() * .35), v = 60 + Math.random() * 80, c = J.cria("circle", { cx: p.x, cy: p.y, r: (1.2 + Math.random() * 1.5).toFixed(1) }, E.gotas);
    J.anima(600, function (t) { c.setAttribute("cx", (p.x + Math.cos(a) * v * t).toFixed(1)); c.setAttribute("cy", (p.y + Math.sin(a) * v * t + 120 * t * t).toFixed(1)); c.setAttribute("opacity", (1 - t).toFixed(2)); }, function () { c.remove(); });
  }
  function terminou() {
    if (J.estado !== "apertar") return; soltaAperto(); auto = false; pressao = 0; J.Som.para("agua"); J.ocupado = true; J.rotulo();
    J.Som.toca("encaixe"); J.vibra([20, 40, 20]); E.cornetos.classList.add("desinchado"); nivelNariz(1); rosto("feliz", 500); J.fala("Saiu tudo!");
    J.anima(J.reduz() ? 100 : 900, function (t) { f.ida = f.volta = 1 - t; desenhaFluxo(); }, function () { f.ida = f.volta = 0; desenhaFluxo(); E.rotVolta.classList.remove("on"); });
    setTimeout(function () { J.ocupado = false; J.ir("respirar"); setTimeout(respirar, J.reduz() ? 1000 : 2000); }, J.reduz() ? 300 : 1000);
  }

  /* ---------- passo 2: inclinar a cabeça (arrasto em arco, com peso) ---------- */
  var gira = null, noAlvoDesde = 0;
  function angulo(p) { return Math.atan2(p.y - PIVM.y, p.x - PIVM.x) * 180 / Math.PI; }
  function lacoGiro(now) {
    if (J.estado !== "inclinar") return;
    th += (thAlvo - th) * .18; desenhaCabeca(); J.forca((th + 25) / 70);
    var ok = th >= 24 && th <= 42; E.barra.classList.toggle("bom", ok);
    if (ok && gira) { if (!noAlvoDesde) { noAlvoDesde = now; J.vibra(8); J.Som.toca("clique"); } else if (now - noAlvoDesde > 380) { travou(); return; } } else noAlvoDesde = 0;
    if (gira || Math.abs(thAlvo - th) > .05) requestAnimationFrame(lacoGiro);
  }
  function travou() {
    gira = null; J.ocupado = true; J.rotulo(); J.Som.toca("encaixe"); J.vibra([12, 30, 12]); var de = th;
    J.anima(J.reduz() ? 100 : 500, function (t) { th = de + (32 - de) * J.easeInOut(t); thAlvo = th; desenhaCabeca(); J.forca((th + 25) / 70); }, function () {
      rosto("boca", 400); J.Som.toca("aaa", .9); J.fala("Boca aberta, respiro pela boca");
      setTimeout(function () { J.ocupado = false; J.ir("apertar"); E.barra.classList.remove("bom"); }, J.reduz() ? 300 : 1100);
    });
  }

  /* ---------- passo 4: respirar (automático) ---------- */
  var caminhoAr = $("#caminho-ar"), AM = []; (function () { var L = caminhoAr.getTotalLength(); for (var i = 0; i <= 200; i++) AM.push(caminhoAr.getPointAtLength(L * i / 200)); })();
  function respirar() {
    if (J.estado !== "respirar" || J.ocupado) return; J.ocupado = true; J.rotulo();
    var de = th; J.anima(J.reduz() ? 100 : 900, function (t) { th = de * (1 - J.easeInOut(t)); thAlvo = th; desenhaCabeca(); });
    rosto("inspira", 900); var dur = J.reduz() ? 1500 : 2300;
    setTimeout(function () { J.Som.toca("inspira", dur / 1000); J.raiz.classList.add("aliviado"); J.fala("Que ar fresquinho!"); sopro(50, dur); }, J.reduz() ? 100 : 700);
    setTimeout(function () { rosto("feliz", 500); }, dur + 800);
    setTimeout(J.tcharam, dur + 1500);
  }
  function sopro(n, dur) {
    if (J.reduz()) n = Math.ceil(n / 3); var parts = [], t0 = performance.now(), ult = t0;
    for (var i = 0; i < n; i++) parts.push({ c: J.cria("circle", { r: (1.4 + Math.random() * 2).toFixed(1) }, arLocal), s: -i / n * .9, v: .0008 * (.7 + Math.random() * .6), off: (Math.random() - .5) * 8 });
    requestAnimationFrame(function lp(now) { var dt = Math.min(50, now - ult); ult = now;
      parts = parts.filter(function (p) { p.s += p.v * dt; if (p.s >= 1) { p.c.remove(); return false; } if (p.s < 0) { p.c.setAttribute("opacity", 0); return true; }
        var a = AM[Math.floor(p.s * 200)]; p.c.setAttribute("cx", a.x.toFixed(1)); p.c.setAttribute("cy", (a.y + p.off * .6).toFixed(1)); p.c.setAttribute("opacity", (Math.min(1, p.s * 6, (1 - p.s) * 5) * .85).toFixed(2)); return true; });
      if (parts.length && now - t0 < dur + 3000) requestAnimationFrame(lp); else parts.forEach(function (p) { p.c.remove(); }); });
  }

  /* ---------- ponteiro ---------- */
  svg.addEventListener("pointerdown", function (e) {
    J.Som.liga(); if (J.ocupado) return; var p = J.pt(e);
    if (J.estado === "erro" || J.estado === "apertar") { comecaAperto(p); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; }
    if (J.estado === "inclinar") { gira = { a0: angulo(p), th0: thAlvo }; noAlvoDesde = 0; J.Som.inicia("rangido", .5); requestAnimationFrame(lacoGiro); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; }
  });
  svg.addEventListener("pointermove", function (e) {
    var p = J.pt(e);
    if (aperto) { moveAperto(p); e.preventDefault(); return; }
    if (gira) { var d = angulo(p) - gira.a0; if (d > 180) d -= 360; if (d < -180) d += 360; var novo = J.clamp(gira.th0 + d * 1.1, -25, 45); J.Som.ajusta("rangido", (novo + 25) / 70, Math.abs(novo - thAlvo) * 60); thAlvo = novo; e.preventDefault(); }
  });
  function fim() { soltaAperto(); if (gira) { gira = null; J.Som.para("rangido"); if (J.estado === "inclinar" && th >= 24 && th <= 42) travou(); } }
  svg.addEventListener("pointerup", fim); svg.addEventListener("pointercancel", fim); svg.addEventListener("lostpointercapture", fim);

  var auto = false;
  function acaoTeclado(s) {
    if (s === "erro" || s === "apertar") { auto = true; pressao = .55; J.Som.inicia("frasco"); if (!rodando) { rodando = true; ultimo = performance.now(); requestAnimationFrame(laco); }
      (function vigia() { if ((s === "erro" && tossiu) || J.estado !== s) { auto = false; J.Som.para("frasco"); return; } pressao = .55; setTimeout(vigia, 100); })(); }
    else if (s === "inclinar") { gira = null; J.ocupado = true; var de = th; J.anima(J.reduz() ? 100 : 900, function (t) { th = thAlvo = de + (33 - de) * J.easeInOut(t); desenhaCabeca(); J.forca((th + 25) / 70); }, function () { J.ocupado = false; travou(); }); }
    else if (s === "respirar") respirar();
  }

  desenhaCabeca(); desenhaFluxo(); rosto("tenso", 0); nivelNariz(0);
  window.JOGO.alvos = function () { return { testa: mundo(TESTA), pivo: PIVM, th: th, narina: mundo(NARINA), limpo: limpo }; };
})();
