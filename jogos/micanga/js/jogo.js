/* Missão miçanga — Dr. Crysthian de Brida Vieira (Otorrino).
   Estados: inicio → luz → gancho → puxar → respirar → fim */
(function () {
  "use strict";
  var B = window.SONS_BASE, T = B.tom, C = B.chiado;
  var SONS = B.estende({
    empurra: function (b, t) { T(b, "sine", 180, t, .004, .4, .14, .1, 90, .12); C(b, t, .06, [["lowpass", 500, .8]], .003, .35, .06); },
    raspa: function (b, t) { C(b, t, .05, [["bandpass", 3400, 3, 2200, .05]], .003, .12, .04); }
  });
  var $ = function (s) { return document.querySelector(s); };
  var J = NUCLEO.jogo({
    chave: "micanga", sons: SONS,
    textos: {
      luz: ["Passo 1 · Ilumine o nariz", "Arraste o foco de luz até o nariz da criança."],
      luzSem: ["Primeiro, a luz", "Toque no botão “Luz”: sem iluminação, não dá para ver nada."],
      gancho: ["Passo 2 · Passe o gancho por cima", "Arraste o gancho pelo caminho tracejado: ele entra, passa por cima da miçanga e para atrás dela."],
      ganchoSem: ["Agora, o gancho", "Toque no botão “Gancho” para pegar o instrumento."],
      empurrou: ["Opa! Empurrou pela frente", "Assim a miçanga vai mais para dentro. Passe a ponta por cima dela, não de frente."],
      puxar: ["Passo 3 · Puxe com cuidado", "O gancho está atrás da miçanga. Segure e puxe para fora, para baixo e para a direita, até encher a barra."],
      quase: ["Quase!", "Puxe mais um pouco, com firmeza, até a barra encher."],
      respirar: ["Passo 4 · Respire", "Agora é só observar: a criança vai puxar o ar pelo nariz."],
      fim: ["Prontinho", "A miçanga saiu e o ar voltou a passar."]
    },
    rotulos: { luz: "Acender a luz", gancho: "Passar o gancho", puxar: "Puxar", respirar: "Respirar" },
    aoEstado: aoEstado, comeca: function () { reinicia(); }, reinicia: reinicia, acao: acaoTeclado
  });
  var svg = J.svg, el = J.el;
  var E = {
    luzBtn: $("#btn-luz"), ganchoBtn: $("#btn-gancho"), escuro: $("#escuro"), furo: $("#luz-furo"), brilho: $("#luz-brilho"), corte: $("#corte"),
    mic: $("#micanga"), gancho: $("#gancho"), haste: $("#gancho-haste"), cabo: $("#gancho-cabo"), ponta: $("#gancho-ponta"), asa: $("#asa-g"),
    alvoNariz: $("#alvo-nariz"), guia: $("#trilho-gancho"), alvoTras: $("#alvo-tras"), ar: $("#ar"), arI: $("#ar-i"), arTxt: $("#ar-txt"),
    olhoA: $("#olho-aberto"), olhoF: $("#olho-feliz"), lagrima: $("#lagrima"), sobr: $("#sobrancelha"), boca: $("#boca-abertura"), com: $("#comissura")
  };

  /* ---------- geometria ---------- */
  var NARIZ = { x: 376, y: 244 }, NARINA = { x: 379, y: 254 }, MIC0 = { x: 352, y: 238 }, RM = 9, RP = 11.5, MIN_X = 336;
  var CUBA = { x: 420, y: 401 };
  var mic = { x: MIC0.x, y: MIC0.y }, luz = { x: 150, y: 110 }, ponta = { x: 384, y: 262 }, empurroes = 0;
  var ferramenta = null, casaMic = E.mic.parentNode;
  function desenhaMic() { E.mic.setAttribute("transform", "translate(" + mic.x.toFixed(2) + "," + mic.y.toFixed(2) + ")"); }
  function desenhaGancho(p, giro) { // ponta em p; haste rígida passando pela narina até o cabo fora do nariz
    giro = giro || 0;
    var piv = { x: 380, y: 258 }, vx = piv.x - p.x, vy = piv.y - p.y, L = Math.hypot(vx, vy) || 1, ux = vx / L, uy = vy / L;
    if (L < 8) { ux = .55; uy = .83; }
    var fim = { x: piv.x + ux * 70, y: piv.y + uy * 70 }, cabo = { x: fim.x + ux * 60, y: fim.y + uy * 60 };
    E.haste.setAttribute("d", "M" + p.x.toFixed(1) + "," + p.y.toFixed(1) + " L" + fim.x.toFixed(1) + "," + fim.y.toFixed(1));
    E.cabo.setAttribute("d", "M" + fim.x.toFixed(1) + "," + fim.y.toFixed(1) + " L" + cabo.x.toFixed(1) + "," + cabo.y.toFixed(1));
    // pontinha curva: gira para "abraçar" a miçanga por trás quando encaixa
    var nx = -uy, ny = ux, s = 1 - giro, c = { x: p.x - ux * 3 + nx * (4 * s - 5 * giro), y: p.y - uy * 3 + ny * (4 * s - 5 * giro) };
    var q = { x: p.x + (-ux * 4 * s + ux * 5 * giro) + (nx * 2 * s - nx * 6 * giro), y: p.y + (-uy * 4 * s + uy * 5 * giro) + (ny * 2 * s - ny * 6 * giro) };
    E.ponta.setAttribute("d", "M" + p.x.toFixed(1) + "," + p.y.toFixed(1) + " Q" + c.x.toFixed(1) + "," + c.y.toFixed(1) + " " + q.x.toFixed(1) + "," + q.y.toFixed(1));
  }
  var VB_TODO = [0, 0, 470, 440], VB_NARIZ = [226, 138, 228, 213.5], vb = VB_TODO.slice(), zoomAnim = null;
  function zoom(alvo, dur) {
    var de = vb.slice(); if (zoomAnim) zoomAnim.para();
    if (!dur || J.reduz()) { vb = alvo.slice(); svg.setAttribute("viewBox", vb.join(" ")); return; }
    zoomAnim = J.anima(dur, function (t) { var e = J.easeInOut(t); vb = de.map(function (v, i) { return v + (alvo[i] - v) * e; }); svg.setAttribute("viewBox", vb.map(function (v) { return v.toFixed(2); }).join(" ")); });
  }
  function desenhaLuz() { E.furo.setAttribute("cx", luz.x.toFixed(1)); E.furo.setAttribute("cy", luz.y.toFixed(1)); E.brilho.setAttribute("cx", luz.x.toFixed(1)); E.brilho.setAttribute("cy", luz.y.toFixed(1)); }

  /* ---------- rosto (interpolação contínua) ---------- */
  var ROSTOS = { aflito: { p: 1, s: -.5, b: .25, f: 0, l: 0 }, choro: { p: 1, s: -.9, b: .7, f: 0, l: 1 }, atento: { p: .5, s: -.1, b: .1, f: 0, l: 0 },
    surpresa: { p: .2, s: .2, b: 1, f: 0, l: 0 }, inspira: { p: 0, s: .3, b: 0, f: .6, l: 0 }, feliz: { p: 0, s: 1, b: .9, f: 1, l: 0 } };
  var face = { p: 1, s: -.5, b: .25, f: 0, l: 0 }, faceId = 0;
  function desenhaRosto(f) {
    var n = function (v) { return v.toFixed(2); };
    E.sobr.setAttribute("d", "M302," + n(150 + 3 * f.p) + " Q316," + n(142 - 2 * f.f) + " 332," + n(146 - 8 * f.p + 2 * f.f));
    E.com.setAttribute("d", "M362,292 Q356," + n(292 - 4 * f.s) + " 349," + n(293 - 8 * f.s));
    E.boca.setAttribute("d", "M359,291 Q364," + n(291 - 2.5 * f.b) + " 367.5,291 Q364," + n(291 + 7 * f.b) + " 359,291 Z");
    E.olhoA.setAttribute("opacity", n(1 - f.f)); E.olhoF.setAttribute("opacity", n(f.f)); E.lagrima.setAttribute("opacity", n(f.l));
  }
  function rosto(k, dur) {
    var alvo = ROSTOS[k], de = Object.assign({}, face), id = ++faceId;
    if (dur === 0) { face = Object.assign({}, alvo); desenhaRosto(face); return; }
    J.anima(J.reduz() ? 150 : (dur || 600), function (x) { if (id !== faceId) return; var e = J.easeInOut(x);
      Object.keys(alvo).forEach(function (c) { face[c] = de[c] + (alvo[c] - de[c]) * e; }); desenhaRosto(face); });
  }
  var NIVEIS = [[14, "var(--ruim)", "Bloqueada"], [55, "var(--medio)", "Melhorando"], [100, "var(--bom)", "Ar passando"]];
  function nivelAr(i) { var n = NIVEIS[i]; E.arI.style.width = n[0] + "%"; E.arI.style.backgroundColor = n[1]; E.arTxt.textContent = n[2]; }

  /* ---------- estados ---------- */
  function aoEstado(s) {
    E.luzBtn.disabled = !(s === "luz" || s === "gancho"); E.ganchoBtn.disabled = !(s === "luz" || s === "gancho" || s === "puxar");
    E.alvoNariz.classList.toggle("on", s === "luz" && ferramenta === "luz");
    E.alvoTras.classList.toggle("on", s === "gancho" && ferramenta === "gancho");
    if (s !== "gancho") E.guia.setAttribute("opacity", 0);
    J.mostraForca(s === "puxar", "Força do puxão");
    if (s === "luz") { J.passo(1); J.dica("luz"); seleciona("luz"); }
    if (s === "gancho") { J.passo(2); J.dica("gancho"); seleciona("gancho"); }
    if (s === "puxar") { J.passo(3); J.dica("puxar"); }
    if (s === "respirar") { J.passo(4); J.dica("respirar"); }
    if (s === "fim") { J.passo(5); J.dica("fim"); }
  }
  function seleciona(f) {
    ferramenta = f; E.luzBtn.setAttribute("aria-pressed", f === "luz"); E.ganchoBtn.setAttribute("aria-pressed", f === "gancho");
    E.luzBtn.classList.toggle("chama", J.estado === "luz" && f !== "luz"); E.ganchoBtn.classList.toggle("chama", J.estado === "gancho" && f !== "gancho");
    E.alvoNariz.classList.toggle("on", J.estado === "luz" && f === "luz");
    E.alvoTras.classList.toggle("on", J.estado === "gancho" && f === "gancho");
    if (f === "gancho" && J.estado === "gancho") { E.gancho.setAttribute("opacity", 1); montaTrilho(); E.guia.setAttribute("opacity", 1); colocaGancho(0); E.alvoTras.setAttribute("cx", (mic.x - 13).toFixed(1)); E.alvoTras.setAttribute("cy", (mic.y + 1).toFixed(1)); }
  }
  function reinicia() {
    puxa.solta && puxa.ativo() && puxa.solta(false);
    mic = { x: MIC0.x, y: MIC0.y }; if (E.mic.parentNode !== casaMic) { E.mic.remove(); casaMic.appendChild(E.mic); } E.mic.setAttribute("filter", "url(#f-sombra)"); desenhaMic();
    encaixando = false; mic0Puxa = null;
    luz = { x: 150, y: 110 }; desenhaLuz(); E.escuro.setAttribute("opacity", 1); E.corte.setAttribute("opacity", 0);
    E.gancho.setAttribute("opacity", 0); E.asa.removeAttribute("transform"); zoom(VB_TODO, 0); empurroes = 0; arrastando = null;
    J.raiz.classList.remove("aliviado"); rosto("aflito", 0); nivelAr(0); J.fala("Tem uma coisa no nariz…");
    E.guia.setAttribute("opacity", 0); J.ir("luz");
  }

  /* ---------- passo 1: luz ---------- */
  function acendeu() {
    if (J.estado !== "luz" || J.ocupado) return; J.ocupado = true; J.rotulo();
    J.Som.toca("brilho"); J.vibra(15); var de = { x: luz.x, y: luz.y }, r = J.reduz();
    J.anima(r ? 120 : 500, function (t) { var e = J.easeOut(t); luz.x = J.lerp(de.x, NARIZ.x - 20, e); luz.y = J.lerp(de.y, NARIZ.y - 8, e); desenhaLuz(); });
    J.anima(r ? 200 : 900, function (t) { E.corte.setAttribute("opacity", J.easeOut(t)); E.escuro.setAttribute("opacity", 1 - .78 * J.easeOut(t)); });
    J.fx.faisca(mic.x, mic.y, "#ff6fa3", 8, 10, 20); rosto("atento"); setTimeout(function () { zoom(VB_NARIZ, 1100); }, r ? 0 : 350);
    J.fala("Achou? É uma miçanga!");
    setTimeout(function () { J.ocupado = false; J.ir("gancho"); }, r ? 300 : 950);
  }

  /* ---------- passo 2: passar o gancho por trás ---------- */
  var ultimoAviso = 0, encaixando = false;
  /* Trilho guiado: a ponta do gancho anda sobre um caminho tracejado (entra pela narina, passa por CIMA da miçanga e
     para atrás dela). O dedo só precisa seguir o desenho: a tolerância é grande e o gancho nunca "prende" nas paredes. */
  var sTrilho = 0, trilho = null, toqueG = null;
  function montaTrilho() {
    var m = mic, base = [{ x: 383, y: 260 }, { x: m.x + 17, y: m.y + 6 }, { x: m.x + 9, y: m.y - 10 }, { x: m.x - 3, y: m.y - 17 }, { x: m.x - 13, y: m.y - 11 }, { x: m.x - 13, y: m.y + 1 }];
    var pts = base; for (var k = 0; k < 3; k++) { var n = [pts[0]]; for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1];
      n.push({ x: .75 * a.x + .25 * b.x, y: .75 * a.y + .25 * b.y }, { x: .25 * a.x + .75 * b.x, y: .25 * a.y + .75 * b.y }); } n.push(pts[pts.length - 1]); pts = n; }
    var cum = [0]; for (var j = 1; j < pts.length; j++) cum.push(cum[j - 1] + J.dist(pts[j], pts[j - 1]));
    trilho = { pts: pts, cum: cum, L: cum[cum.length - 1] };
    E.guia.setAttribute("d", "M" + pts.map(function (q) { return q.x.toFixed(1) + "," + q.y.toFixed(1); }).join(" L"));
  }
  function noTrilho(s) { // s em 0..1 → ponto
    var d = J.clamp(s, 0, 1) * trilho.L, i = 1; while (i < trilho.cum.length - 1 && trilho.cum[i] < d) i++;
    var k = (d - trilho.cum[i - 1]) / ((trilho.cum[i] - trilho.cum[i - 1]) || 1), a = trilho.pts[i - 1], b = trilho.pts[i];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }
  function maisPerto(p, s0, jan) { // parâmetro do ponto do trilho mais próximo de p, perto de s0
    var melhor = s0, md = 1e9, lo = Math.max(0, s0 - jan), hi = Math.min(1, s0 + jan);
    for (var s = lo; s <= hi + 1e-6; s += .01) { var q = noTrilho(s), d = J.dist(p, q); if (d < md) { md = d; melhor = s; } }
    return { s: melhor, d: md };
  }
  function colocaGancho(s) { sTrilho = J.clamp(s, 0, 1); ponta = noTrilho(sTrilho); desenhaGancho(ponta, 0); }
  function empurraPela(p) { // apontou para a miçanga em vez de passar por cima: ela vai mais fundo
    var agora = performance.now(); if (agora - ultimoAviso < 900 || mic.x <= MIN_X + .5) return; ultimoAviso = agora; empurroes++;
    var de = mic.x, para = Math.max(MIN_X, mic.x - 10);
    J.Som.toca("empurra"); J.Som.toca("choro"); J.vibra([20, 30, 20]); J.dica("empurrou", true); rosto("choro"); J.fala("Ai! Foi mais pra dentro!");
    J.anima(J.reduz() ? 80 : 260, function (t) { mic.x = J.lerp(de, para, J.easeOut(t)); desenhaMic(); montaTrilho(); colocaGancho(sTrilho);
      E.alvoTras.setAttribute("cx", (mic.x - 13).toFixed(1)); E.alvoTras.setAttribute("cy", (mic.y + 1).toFixed(1)); });
    setTimeout(function () { if (J.estado === "gancho") rosto("atento", 500); }, 1300);
  }
  function moveGancho(alvo) { // alvo: onde o "dedo virtual" quer a ponta
    if (encaixando || J.estado !== "gancho") return;
    var r = maisPerto(alvo, sTrilho, .3); sTrilho = r.s; colocaGancho(sTrilho);
    var m = noTrilho(sTrilho), pertoMic = J.dist(alvo, mic) < RP + 3 && sTrilho > .25 && sTrilho < .8;
    if (pertoMic && alvo.y > m.y + 4) empurraPela(alvo);
    var fim = trilho.pts[trilho.pts.length - 1];
    if (sTrilho >= .93 || (sTrilho >= .75 && J.dist(alvo, fim) < 40)) encaixa(); // quem passa do fim do caminho também encaixa
  }
  function encaixa() {
    if (J.estado !== "gancho" || encaixando) return; encaixando = true; arrastando = null; J.ocupado = true; J.rotulo();
    J.Som.toca("encaixe"); J.vibra([12, 30, 12]); E.alvoTras.classList.remove("on");
    var de = { x: ponta.x, y: ponta.y }, alvo = { x: mic.x - 10, y: mic.y + 1 };
    J.anima(J.reduz() ? 100 : 380, function (t) { var e = J.easeInOut(t); desenhaGancho({ x: J.lerp(de.x, alvo.x, e), y: J.lerp(de.y, alvo.y, e) }, e); }, function () {
      ponta = alvo; E.guia.setAttribute("opacity", 0); encaixando = false; J.ocupado = false; J.fala("Devagarinho…"); J.ir("puxar");
    });
  }

  /* ---------- passo 3: puxar com resistência ---------- */
  var U = (function () { var vx = NARINA.x - MIC0.x, vy = NARINA.y - MIC0.y, l = Math.hypot(vx, vy); return { x: vx / l, y: vy / l }; })();
  var mic0Puxa = null;
  var puxa = J.puxador({
    dir: U, dist: 70, som: "rangido", somBase: .85, tremor: 1.3,
    mover: function (prog, tens, tremor) {
      if (!mic0Puxa) mic0Puxa = { x: mic.x, y: mic.y };
      var jx = tremor ? (Math.random() - .5) * tremor : 0, jy = tremor ? (Math.random() - .5) * tremor : 0;
      var dir = { x: NARINA.x - mic0Puxa.x, y: NARINA.y - mic0Puxa.y }, l = Math.hypot(dir.x, dir.y), u = { x: dir.x / l, y: dir.y / l };
      var avanco = Math.min(l - 12, 12) * tens;
      mic.x = mic0Puxa.x + u.x * avanco + jx; mic.y = mic0Puxa.y + u.y * avanco + jy; desenhaMic();
      desenhaGancho({ x: mic.x - 10, y: mic.y + 1 }, 1);
      var esti = 1 + .09 * tens; // a asa do nariz estica um pouco
      E.asa.setAttribute("transform", "translate(376,240) scale(" + esti.toFixed(3) + "," + (1 + .05 * tens).toFixed(3) + ") translate(-376,-240)");
    },
    soltou: function (completo, prog) {
      if (!completo && prog >= .85) completo = true; // ímã: quase lá conta
      if (!completo) {
        J.Som.toca("volta"); if (prog > .15) J.dica("quase", true);
        var de = { x: mic.x, y: mic.y }, base = mic0Puxa; mic0Puxa = null;
        J.anima(J.reduz() ? 120 : 420, function (t) { var k = J.reduz() ? t : J.mola(t); mic.x = J.lerp(de.x, base.x, k); mic.y = J.lerp(de.y, base.y, k); desenhaMic(); desenhaGancho({ x: mic.x - 10, y: mic.y + 1 }, 1);
          E.asa.setAttribute("transform", "translate(376,240) scale(" + (1 + .09 * (1 - k) * prog).toFixed(3) + ",1) translate(-376,-240)"); });
        return;
      }
      mic0Puxa = null; retira();
    }
  });
  function retira() {
    J.ocupado = true; J.rotulo(); J.Som.toca("pop"); J.vibra([30, 30, 60]); J.treme();
    J.fx.estouro(NARINA.x + 4, NARINA.y + 2, "plop!"); E.asa.removeAttribute("transform");
    rosto("surpresa", 250); var r = J.reduz(), de = { x: mic.x, y: mic.y };
    var saida = { x: NARINA.x + 3, y: NARINA.y + 8 };
    E.mic.removeAttribute("filter");
    // a miçanga sai do corte (clip) e voa para a cuba
    var corpo = E.mic; corpo.remove(); svg.insertBefore(corpo, E.gancho);
    J.anima(r ? 120 : 260, function (t) { var e = J.easeOut(t); mic.x = J.lerp(de.x, saida.x, e); mic.y = J.lerp(de.y, saida.y, e); desenhaMic(); desenhaGancho({ x: mic.x - 9, y: mic.y }, 1); }, function () {
      var p0 = { x: mic.x, y: mic.y }; zoom(VB_TODO, r ? 0 : 750);
      J.anima(r ? 150 : 650, function (t) { var e = J.easeInOut(t); mic.x = J.lerp(p0.x, CUBA.x, e); mic.y = J.lerp(p0.y, CUBA.y, e) - 70 * Math.sin(Math.PI * t);
        E.mic.setAttribute("transform", "translate(" + mic.x.toFixed(1) + "," + mic.y.toFixed(1) + ") rotate(" + (t * 300).toFixed(0) + ")"); E.gancho.setAttribute("opacity", 1 - t); }, function () {
        J.Som.toca("pouso"); J.Som.toca("risada"); rosto("feliz", 500); J.fala("Saiu! Ufa!"); nivelAr(1); J.ocupado = false; J.ir("respirar");
        setTimeout(respirar, J.reduz() ? 1200 : 2000); // passo passivo: começa sozinho
      });
    });
  }

  /* ---------- passo 4: respirar ---------- */
  var caminho = $("#caminho-ar"), AM = [];
  (function () { var L = caminho.getTotalLength(); for (var i = 0; i <= 200; i++) { var a = caminho.getPointAtLength(L * i / 200); AM.push(a); } })();
  function sopro(n, dur) {
    var r = J.reduz(); if (r) n = Math.ceil(n / 3); var parts = [], t0 = performance.now();
    for (var i = 0; i < n; i++) parts.push({ c: J.cria("circle", { r: (1.3 + Math.random() * 1.8).toFixed(1), fill: "#fff" }, E.ar), s: -i / n * .9, v: .0009 * (.7 + Math.random() * .6), off: (Math.random() - .5) * 8 });
    var ult = t0;
    requestAnimationFrame(function laco(now) {
      var dt = Math.min(50, now - ult); ult = now;
      parts = parts.filter(function (p) { p.s += p.v * dt; if (p.s >= 1) { p.c.remove(); return false; } if (p.s < 0) { p.c.setAttribute("opacity", 0); return true; }
        var a = AM[Math.floor(p.s * 200)]; p.c.setAttribute("cx", a.x.toFixed(1)); p.c.setAttribute("cy", (a.y + p.off * (p.s > .3 ? .6 : 1)).toFixed(1)); p.c.setAttribute("opacity", (Math.min(1, p.s * 6, (1 - p.s) * 5) * .85).toFixed(2)); return true; });
      if (parts.length && now - t0 < dur + 3000) requestAnimationFrame(laco); else parts.forEach(function (p) { p.c.remove(); });
    });
  }
  function respirar() {
    if (J.estado !== "respirar" || J.ocupado) return; J.ocupado = true; J.rotulo();
    var dur = J.reduz() ? 1500 : 2300; J.Som.toca("inspira", dur / 1000); J.vibra(20); sopro(55, dur); nivelAr(2);
    J.raiz.classList.add("aliviado"); rosto("inspira", 700); J.fala("Hmmmm… ar!");
    setTimeout(function () { rosto("feliz", 500); J.fala("Consigo respirar!"); }, dur * .95);
    setTimeout(J.tcharam, dur + 800);
  }

  /* ---------- ponteiro ---------- */
  var arrastando = null; // arrasto relativo: o dedo pode estar em qualquer lugar da cena
  svg.addEventListener("pointerdown", function (e) {
    J.Som.liga(); if (J.ocupado) return; var p = J.pt(e);
    if (J.estado === "luz") {
      if (ferramenta !== "luz") { J.dica("luzSem", true); E.luzBtn.classList.add("chama"); return; }
      arrastando = { p0: p, o0: { x: luz.x, y: luz.y } }; try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return;
    }
    if (J.estado === "gancho") {
      if (ferramenta !== "gancho") { J.dica("ganchoSem", true); E.ganchoBtn.classList.add("chama"); return; }
      arrastando = { p0: p, o0: { x: ponta.x, y: ponta.y } }; try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return;
    }
    if (J.estado === "puxar") { puxa.pega(p); J.Som.toca("metal", .8); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; }
    if (J.estado === "respirar") { respirar(); e.preventDefault(); }
  });
  svg.addEventListener("pointermove", function (e) {
    var p = J.pt(e);
    if (arrastando && J.estado === "luz") {
      luz.x = J.clamp(arrastando.o0.x + p.x - arrastando.p0.x, 0, 470); luz.y = J.clamp(arrastando.o0.y + p.y - arrastando.p0.y, 0, 440); desenhaLuz();
      if (J.dist(luz, NARIZ) < 46) { arrastando = null; acendeu(); }
      e.preventDefault(); return;
    }
    if (arrastando && J.estado === "gancho") { moveGancho({ x: arrastando.o0.x + p.x - arrastando.p0.x, y: arrastando.o0.y + p.y - arrastando.p0.y }); e.preventDefault(); return; }
    if (puxa.ativo()) { puxa.move(p); e.preventDefault(); }
  });
  function fim() { arrastando = null; if (puxa.ativo()) puxa.solta(false); }
  svg.addEventListener("pointerup", fim); svg.addEventListener("pointercancel", fim);
  svg.addEventListener("lostpointercapture", fim);

  E.luzBtn.addEventListener("click", function () { J.Som.liga(); J.Som.toca("luz"); if (J.estado === "luz") { seleciona("luz"); J.dica("luz"); } else J.dica(J.estado, true); });
  E.ganchoBtn.addEventListener("click", function () { J.Som.liga(); J.Som.toca("metal");
    if (J.estado === "luz") { J.dica("luzSem", true); E.luzBtn.classList.add("chama"); }
    else if (J.estado === "gancho") { seleciona("gancho"); J.dica("gancho"); } else J.dica(J.estado); });

  /* ---------- teclado / botão de ação ---------- */
  function acaoTeclado(s) {
    var r = J.reduz();
    if (s === "luz") { seleciona("luz"); J.Som.toca("luz"); var de = { x: luz.x, y: luz.y }; J.ocupado = true;
      J.anima(r ? 50 : 700, function (t) { var e = J.easeInOut(t); luz.x = J.lerp(de.x, NARIZ.x, e); luz.y = J.lerp(de.y, NARIZ.y, e); desenhaLuz(); }, function () { J.ocupado = false; acendeu(); }); }
    else if (s === "gancho") { seleciona("gancho"); var s0 = sTrilho;
      J.ocupado = true; J.anima(r ? 60 : 1500, function (t) { colocaGancho(J.lerp(s0, .94, J.easeInOut(t))); }, function () { J.ocupado = false; encaixa(); }); }
    else if (s === "puxar") { J.ocupado = true; puxa.auto(1100, function () {}); }
    else if (s === "respirar") respirar();
  }

  /* estado inicial e API de teste */
  desenhaMic(); desenhaLuz(); rosto("aflito", 0); nivelAr(0); E.corte.setAttribute("opacity", 0);
  window.JOGO.alvos = function () { return { nariz: NARIZ, luz: luz, mic: { x: mic.x, y: mic.y }, ponta: ponta, U: U, empurroes: empurroes, s: sTrilho, trilho: trilho ? trilho.pts : null }; };
})();
