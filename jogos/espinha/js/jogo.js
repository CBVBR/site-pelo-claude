/* Espinha de peixe — Dr. Crysthian de Brida Vieira (Otorrino).
   Estados: inicio → lingua → procurar → retirar → engolir → fim */
(function () {
  "use strict";
  var B = window.SONS_BASE, T = B.tom, C = B.chiado;
  var SONS = B.estende({
    tic: function (b, t) { C(b, t, .02, [["bandpass", 3200, 3]], .002, .2, .02); T(b, "sine", 1900, t, .002, .1, .05, .2, 1200, .04); T(b, "sine", 420, t, .004, .18, .1, .2, 180, .08); }
  });
  var $ = function (s) { return document.querySelector(s); };
  var J = NUCLEO.jogo({
    chave: "espinha", sons: SONS,
    textos: {
      lingua: ["Passo 1 · Abaixe a língua", "Segure a língua com o abaixador e empurre para baixo, até a barra encher. Diga “Aaaa”!"],
      quase: ["Quase!", "Um pouco mais para baixo, até a barra encher."],
      procurar: ["Passo 2 · Procure com a luz", "Arraste o foco de luz pela garganta. Olhe bem as amígdalas, dos dois lados."],
      luzSem: ["Primeiro, a luz", "Toque no botão “Luz”: sem iluminação, não dá para ver a espinha."],
      nada: ["Nada por aqui…", "Espinhas finas costumam ficar presas nas amígdalas. Continue procurando."],
      retirar: ["Passo 3 · Retire com a pinça", "Segure a pontinha brilhante da espinha e puxe para baixo e para fora, até a barra encher."],
      pincaSem: ["Agora, a pinça", "Toque no botão “Pinça” para pegar a espinha."],
      engolir: ["Passo 4 · Engula", "Espinha fora! Observe o paciente engolir."],
      fim: ["Prontinho", "A espinha saiu e engolir ficou tranquilo."]
    },
    rotulos: { lingua: "Abaixar a língua", procurar: "Procurar", retirar: "Retirar", engolir: "Engolir" },
    aoEstado: aoEstado, comeca: function () { reinicia(); }, reinicia: reinicia, acao: acaoTeclado
  });
  var svg = J.svg;
  var E = { lingua: $("#lingua-g"), abaixador: $("#abaixador"), escuro: $("#escuro"), furo: $("#luz-furo"), brilho: $("#luz-brilho"), espinha: $("#espinha"), amig: $("#amig-dir-corpo"),
    pinca: $("#pinca"), pa: $("#pinca-a"), pb: $("#pinca-b"), alvoL: $("#alvo-lingua"), alvoE: $("#alvo-espinha"), btnLuz: $("#btn-luz"), btnPinca: $("#btn-pinca"), arI: $("#ar-i"), arTxt: $("#ar-txt") };
  var LINGUA = { x: 235, y: 288 }, PONTA = { x: 323, y: 230 }, CENTRO_E = { x: 314, y: 237 }, CUBA = { x: 420, y: 410 };
  var UL = { x: 0, y: 1 }, UE = (function () { var l = Math.hypot(.35, .94); return { x: .35 / l, y: .94 / l }; })();
  var ferramenta = null, luz = { x: 235, y: 120 }, achando = 0, procurouFora = 0, espOff = { x: 0, y: 0 }, casaEsp = E.espinha.parentNode;
  function nivel(i) { var n = [[88, "var(--ruim)", "Espetando"], [40, "var(--medio)", "Melhorando"], [8, "var(--bom)", "Tranquilo"]][i]; E.arI.style.width = n[0] + "%"; E.arI.style.backgroundColor = n[1]; E.arTxt.textContent = n[2]; }
  function linguaPos(k, jx) { E.lingua.setAttribute("transform", "translate(" + (jx || 0).toFixed(2) + "," + (-26 + 56 * k).toFixed(2) + ") translate(235,300) scale(1," + (1 - .1 * k).toFixed(3) + ") translate(-235,-300)"); }
  function desenhaLuz() { ["cx", "cy"].forEach(function (c, i) { var v = (i ? luz.y : luz.x).toFixed(1); E.furo.setAttribute(c, v); E.brilho.setAttribute(c, v); }); }
  function desenhaEsp() { E.espinha.setAttribute("transform", "translate(" + espOff.x.toFixed(2) + "," + espOff.y.toFixed(2) + ")"); }
  function desenhaPinca(p, aberta) { // pinça vindo de baixo à direita, pontas em p
    var h = { x: p.x + 120, y: p.y + 200 }, ab = aberta ? 5 : 1;
    E.pa.setAttribute("d", "M" + p.x.toFixed(1) + "," + (p.y - ab).toFixed(1) + " L" + (p.x + 40).toFixed(1) + "," + (p.y + 60).toFixed(1) + " L" + h.x.toFixed(1) + "," + h.y.toFixed(1));
    E.pb.setAttribute("d", "M" + (p.x + ab).toFixed(1) + "," + (p.y + ab).toFixed(1) + " L" + (p.x + 46).toFixed(1) + "," + (p.y + 58).toFixed(1) + " L" + (h.x + 10).toFixed(1) + "," + (h.y - 4).toFixed(1));
  }

  function aoEstado(s) {
    var n = { lingua: 1, procurar: 2, retirar: 3, engolir: 4, fim: 5 }[s]; if (n) { J.passo(n); J.dica(s); }
    E.btnLuz.disabled = s !== "procurar"; E.btnPinca.disabled = !(s === "procurar" || s === "retirar");
    E.alvoL.classList.toggle("on", s === "lingua"); E.alvoE.classList.toggle("on", s === "retirar" && ferramenta === "pinca");
    J.mostraForca(s === "lingua" || s === "retirar", s === "lingua" ? "Abaixando a língua" : "Força do puxão");
  }
  function seleciona(f) {
    ferramenta = f; E.btnLuz.setAttribute("aria-pressed", f === "luz"); E.btnPinca.setAttribute("aria-pressed", f === "pinca");
    E.btnLuz.classList.toggle("chama", J.estado === "procurar" && f !== "luz"); E.btnPinca.classList.toggle("chama", J.estado === "retirar" && f !== "pinca");
    E.alvoE.classList.toggle("on", J.estado === "retirar" && f === "pinca");
    if (f === "luz" && J.estado === "procurar") J.anima(J.reduz() ? 50 : 400, function (t) { E.escuro.setAttribute("opacity", t.toFixed(2)); });
  }
  function reinicia() {
    if (puxaL.ativo()) puxaL.solta(false); if (puxaE.ativo()) puxaE.solta(false);
    linguaPos(0); E.abaixador.setAttribute("opacity", 0); E.escuro.setAttribute("opacity", 0); luz = { x: 235, y: 120 }; desenhaLuz(); achando = 0; procurouFora = 0;
    espOff = { x: 0, y: 0 }; if (E.espinha.parentNode !== casaEsp) { E.espinha.remove(); casaEsp.appendChild(E.espinha); } desenhaEsp(); E.espinha.removeAttribute("opacity");
    E.amig.removeAttribute("transform"); E.pinca.setAttribute("opacity", 0); J.raiz.classList.remove("achou", "achada", "aliviado"); seleciona(null);
    nivel(0); J.fala("Tem algo espetando…"); J.ir("lingua");
  }

  /* ---------- passo 1: abaixar a língua ---------- */
  var puxaL = J.puxador({
    dir: UL, dist: 95, som: "rangido", somBase: .5, tremor: .8,
    mover: function (prog, tens, tr) { E.abaixador.setAttribute("opacity", 1); linguaPos(tens * .55, tr ? (Math.random() - .5) * tr : 0); },
    soltou: function (completo, prog) {
      if (!completo) { J.Som.toca("volta"); if (prog > .15) J.dica("quase", true); var de = .55 * prog;
        J.anima(J.reduz() ? 100 : 400, function (t) { linguaPos(de * (1 - (J.reduz() ? t : J.mola(t)))); }); return; }
      J.ocupado = true; J.rotulo(); J.Som.toca("aaa", 1.1); J.vibra([12, 30, 12]); J.fala("Aaaaaa…");
      J.anima(J.reduz() ? 100 : 350, function (t) { linguaPos(.55 + .45 * J.easeOut(t)); }, function () {
        setTimeout(function () { J.ocupado = false; J.ir("procurar"); seleciona("luz"); J.fala("Achou alguma coisa?"); }, J.reduz() ? 200 : 900);
      });
    }
  });

  /* ---------- passo 2: procurar com o foco de luz ---------- */
  var arr = null, ultT = 0;
  function moveLuz(p) {
    luz.x = J.clamp(p.x, 0, 470); luz.y = J.clamp(p.y, 0, 440); desenhaLuz();
    var now = performance.now(), dt = ultT ? Math.min(60, now - ultT) : 16; ultT = now;
    var perto = J.dist(luz, CENTRO_E) < 34;
    if (perto) { achando += dt; J.raiz.classList.add("achou"); if (achando > 420) achou(); }
    else { achando = Math.max(0, achando - dt); J.raiz.classList.toggle("achou", J.dist(luz, CENTRO_E) < 55);
      procurouFora += dt; if (procurouFora > 2200) { procurouFora = -4000; J.dica("nada", true); } }
  }
  function achou() {
    if (J.estado !== "procurar" || J.ocupado) return; arr = null; J.ocupado = true; J.rotulo();
    J.Som.toca("brilho"); J.vibra(15); J.fx.faisca(PONTA.x, PONTA.y, "#ffffff", 8, 6, 16); J.raiz.classList.add("achou", "achada"); J.fala("Achei! Na amígdala!");
    var de = { x: luz.x, y: luz.y };
    J.anima(J.reduz() ? 100 : 500, function (t) { var e = J.easeOut(t); luz.x = J.lerp(de.x, CENTRO_E.x, e); luz.y = J.lerp(de.y, CENTRO_E.y, e); desenhaLuz(); });
    J.anima(J.reduz() ? 200 : 900, function (t) { E.escuro.setAttribute("opacity", (1 - .75 * t).toFixed(2)); });
    setTimeout(function () { J.ocupado = false; J.ir("retirar"); seleciona("pinca"); }, J.reduz() ? 300 : 1000);
  }

  /* ---------- passo 3: retirar com a pinça (resistência) ---------- */
  var puxaE = J.puxador({
    dir: UE, dist: 105, som: "rangido", somBase: .9, tremor: 1.2,
    mover: function (prog, tens, tr) {
      var jx = tr ? (Math.random() - .5) * tr : 0; espOff = { x: UE.x * 7 * tens + jx, y: UE.y * 7 * tens }; desenhaEsp();
      E.amig.setAttribute("transform", "translate(" + (UE.x * 3 * tens).toFixed(2) + "," + (UE.y * 3 * tens).toFixed(2) + ") translate(304,252) scale(" + (1 + .03 * tens).toFixed(3) + "," + (1 + .05 * tens).toFixed(3) + ") translate(-304,-252)");
      desenhaPinca({ x: PONTA.x + espOff.x, y: PONTA.y + espOff.y }, false);
    },
    soltou: function (completo, prog) {
      if (!completo) { J.Som.toca("volta"); if (prog > .15) J.dica("quase", true); var de = { x: espOff.x, y: espOff.y };
        J.anima(J.reduz() ? 100 : 400, function (t) { var k = 1 - (J.reduz() ? t : J.mola(t)); espOff = { x: de.x * k, y: de.y * k }; desenhaEsp(); desenhaPinca({ x: PONTA.x + espOff.x, y: PONTA.y + espOff.y }, false);
          E.amig.setAttribute("transform", "translate(304,252) scale(" + (1 + .03 * k * prog).toFixed(3) + "," + (1 + .05 * k * prog).toFixed(3) + ") translate(-304,-252)"); });
        return; }
      tirou();
    }
  });
  function pegaEspinha(p) {
    if (J.dist(p, PONTA) > 46) return false;
    E.pinca.setAttribute("opacity", 1); desenhaPinca(PONTA, true); J.Som.toca("metal"); E.alvoE.classList.remove("on");
    setTimeout(function () { if (puxaE.ativo()) desenhaPinca({ x: PONTA.x + espOff.x, y: PONTA.y + espOff.y }, false); }, 80);
    return true;
  }
  function tirou() {
    J.ocupado = true; J.rotulo(); J.Som.toca("tic"); J.Som.toca("pop"); J.vibra([30, 30, 60]); J.treme(); J.fx.estouro(PONTA.x, PONTA.y, "tic!", "#2b9fe0");
    E.amig.removeAttribute("transform"); J.raiz.classList.remove("achou"); var r = J.reduz();
    E.espinha.remove(); svg.insertBefore(E.espinha, E.pinca); var de = { x: espOff.x, y: espOff.y };
    J.anima(r ? 100 : 300, function (t) { var e = J.easeOut(t); espOff = { x: de.x + UE.x * 40 * e, y: de.y + UE.y * 40 * e }; desenhaEsp(); desenhaPinca({ x: PONTA.x + espOff.x, y: PONTA.y + espOff.y }, false); }, function () {
      var p0 = { x: espOff.x, y: espOff.y }, alvo = { x: CUBA.x - 313, y: CUBA.y - 238 };
      J.anima(r ? 150 : 700, function (t) { var e = J.easeInOut(t); espOff = { x: J.lerp(p0.x, alvo.x, e), y: J.lerp(p0.y, alvo.y, e) - 50 * Math.sin(Math.PI * t) }; desenhaEsp();
        desenhaPinca({ x: PONTA.x + espOff.x, y: PONTA.y + espOff.y }, t > .85); E.pinca.setAttribute("opacity", t < .85 ? 1 : (1 - t) / .15); E.escuro.setAttribute("opacity", (.25 * (1 - t)).toFixed(2)); }, function () {
        J.Som.toca("pouso"); E.pinca.setAttribute("opacity", 0); nivel(1); J.fala("Ufa, saiu!"); J.ocupado = false; J.ir("engolir");
        setTimeout(engolir, r ? 1000 : 2000); // passo passivo: o paciente engole sozinho
      });
    });
  }

  /* ---------- passo 4: engolir (automático) ---------- */
  function engolir() {
    if (J.estado !== "engolir" || J.ocupado) return; J.ocupado = true; J.rotulo();
    J.anima(J.reduz() ? 100 : 600, function (t) { linguaPos(1 - J.easeInOut(t)); E.abaixador.setAttribute("opacity", (1 - t).toFixed(2)); });
    setTimeout(function () { J.Som.toca("engole"); J.vibra(20); J.fala("*gulp*");
      if (!J.reduz()) J.anima(500, function (t) { linguaPos(Math.sin(Math.PI * t) * -.3); });
    }, J.reduz() ? 150 : 700);
    setTimeout(function () { J.Som.toca("ufa"); nivel(2); J.raiz.classList.add("aliviado"); J.fala("Não espeta mais!"); }, J.reduz() ? 700 : 1500);
    setTimeout(J.tcharam, J.reduz() ? 1400 : 2800);
  }

  /* ---------- ponteiro ---------- */
  svg.addEventListener("pointerdown", function (e) {
    J.Som.liga(); if (J.ocupado) return; var p = J.pt(e);
    if (J.estado === "lingua") { if (J.dist(p, LINGUA) < 120) { puxaL.pega(p); E.abaixador.setAttribute("opacity", 1); J.Som.toca("clique"); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); } return; }
    if (J.estado === "procurar") {
      if (ferramenta !== "luz") { J.dica("luzSem", true); E.btnLuz.classList.add("chama"); return; }
      arr = { p0: p, o0: { x: luz.x, y: luz.y } }; ultT = 0; try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return;
    }
    if (J.estado === "retirar") {
      if (ferramenta !== "pinca") { J.dica("pincaSem", true); E.btnPinca.classList.add("chama"); return; }
      if (pegaEspinha(p)) { puxaE.pega(p); try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); }
      return;
    }
    if (J.estado === "engolir") engolir();
  });
  svg.addEventListener("pointermove", function (e) {
    var p = J.pt(e);
    if (puxaL.ativo()) { puxaL.move(p); e.preventDefault(); return; }
    if (puxaE.ativo()) { puxaE.move(p); e.preventDefault(); return; }
    if (arr) { moveLuz({ x: arr.o0.x + p.x - arr.p0.x, y: arr.o0.y + p.y - arr.p0.y }); e.preventDefault(); }
  });
  function fim() { arr = null; if (puxaL.ativo()) puxaL.solta(false); if (puxaE.ativo()) { puxaE.solta(false); if (J.estado === "retirar") E.pinca.setAttribute("opacity", 0); } }
  svg.addEventListener("pointerup", fim); svg.addEventListener("pointercancel", fim); svg.addEventListener("lostpointercapture", fim);
  E.btnLuz.addEventListener("click", function () { J.Som.liga(); J.Som.toca("luz"); if (J.estado === "procurar") { seleciona("luz"); J.dica("procurar"); } });
  E.btnPinca.addEventListener("click", function () { J.Som.liga(); J.Som.toca("metal");
    if (J.estado === "procurar") { J.dica("luzSem", true); E.btnLuz.classList.add("chama"); } else if (J.estado === "retirar") { seleciona("pinca"); J.dica("retirar"); } });

  function acaoTeclado(s) {
    if (s === "lingua") { J.ocupado = true; E.abaixador.setAttribute("opacity", 1); puxaL.auto(900); }
    else if (s === "procurar") { seleciona("luz"); J.ocupado = true; var rota = [{ x: 170, y: 250 }, { x: 235, y: 230 }, CENTRO_E], i = 0;
      (function prox() { if (i >= rota.length) { J.ocupado = false; achando = 999; moveLuz(CENTRO_E); return; } var de = { x: luz.x, y: luz.y }, a = rota[i++];
        J.anima(J.reduz() ? 30 : 450, function (t) { var e = J.easeInOut(t); luz.x = J.lerp(de.x, a.x, e); luz.y = J.lerp(de.y, a.y, e); desenhaLuz(); }, prox); })(); }
    else if (s === "retirar") { seleciona("pinca"); pegaEspinha(PONTA); J.ocupado = true; puxaE.auto(1100); }
    else if (s === "engolir") engolir();
  }

  linguaPos(0); desenhaLuz(); nivel(0);
  window.JOGO.alvos = function () { return { lingua: LINGUA, UL: UL, luz: luz, espinha: CENTRO_E, ponta: PONTA, UE: UE }; };
})();
