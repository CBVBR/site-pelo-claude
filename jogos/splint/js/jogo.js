/* Jogo do splint nasal — Dr. Crysthian de Brida Vieira (Otorrino).
   Sem bibliotecas externas. Sons gerados com Web Audio API; desenho em SVG; confete em canvas.
   Estados: inicio → cortar → puxarA → puxarB → respirar (automático) → fim */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  var raiz = document.documentElement;
  if (params.get("tema") === "escuro" || params.get("tema") === "claro") raiz.setAttribute("data-tema", params.get("tema"));
  if (params.get("embed") === "1") raiz.classList.add("embed");
  var mmReduz = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var reduz = function () { return mmReduz.matches || params.get("movimento") === "reduzido"; };

  var jogo = $("#jogo"), cena = $("#cena"), svg = $("#svg");
  var NS = "http://www.w3.org/2000/svg";
  var el = {
    dicaT: $("#dica-titulo"), dicaX: $("#dica-texto"), dica: $("#dica"),
    tesoura: $("#btn-tesoura"), pinca: $("#btn-pinca"), acao: $("#btn-acao"), acaoTxt: $("#btn-acao-txt"),
    som: $("#btn-som"), reiniciar: $("#btn-reiniciar"), comecar: $("#btn-comecar"), denovo: $("#btn-denovo"),
    inicio: $("#tela-inicio"), final: $("#tela-final"),
    forca: $("#medidor-forca"), forcaI: $("#forca-i"), forcaTxt: $("#forca-txt"), forcaBarra: $("#forca-barra"),
    arI: $("#ar-i"), arTxt: $("#ar-txt"),
    cursor: $("#cursor-tesoura"), ponto: $("#ponto"), pedaco: $("#ponto-pedaco1"),
    alvoSplint: $("#alvo-splint"), balao: $("#balao"), balaoTxt: $("#balao-txt"),
    fx: $("#fx"), ar: $("#ar"), alivio: $("#alivio"), confete: $("#confete"),
    sobrancelha: $("#sobrancelha"), cornetos: $("#cornetos")
  };

  /* ---------------- geometria ---------------- */
  var ANG = 18 * Math.PI / 180, U = { x: Math.cos(ANG), y: Math.sin(ANG) };
  var NO = { x: 377.2, y: 277.6 };                        // nó do ponto (alvo do corte)
  var CUBA = { x: 429, y: 410 };
  var TX0 = 0, PUXAO = 105;                               // posição inicial e distância de arrasto para soltar
  var splints = {
    A: { base: { x: 364, y: 262 }, voo: $("#voo-A"), mov: $("#mov-A"), corpo: $("#mov-A .splint"), pinca: $("#mov-A .pinca"), tx: TX0, pousoOff: { x: -4, y: 2 } },
    B: { base: { x: 360, y: 259 }, voo: $("#voo-B"), mov: $("#mov-B"), corpo: $("#mov-B .splint"), pinca: $("#mov-B .pinca"), tx: TX0, pousoOff: { x: 5, y: -3 } }
  };
  function pontoNoSplint(s, local) { return { x: s.base.x + U.x * local, y: s.base.y + U.y * local }; }
  function svgPt(e) {
    var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function distSeg(p, a, b) {
    var vx = b.x - a.x, vy = b.y - a.y, t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy);
    t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t);
  }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  function anima(dur, fn, fim) {
    var t0 = performance.now();
    (function passo(now) {
      var t = clamp((now - t0) / dur, 0, 1); fn(t);
      if (t < 1) requestAnimationFrame(passo); else if (fim) fim();
    })(t0);
  }

  /* ---------------- som (Web Audio) ----------------
     iPhone: o botão de silencioso cala o Web Audio. Para tocar mesmo assim:
     1) navigator.audioSession.type = "playback" (Safari 17+);
     2) um <audio> HTML silencioso em loop, iniciado no primeiro toque, muda a sessão de áudio para "reprodução de mídia";
     3) desbloqueio no primeiro toque/clique (resume + buffer de 1 amostra). */
  var iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || params.get("ios") === "1";
  var Som = (function () {
    var L = window.SONS_SPLINT, ctx = null, bus = null, mudo = false, rangido = null, silencioso = null, log = [];
    try { mudo = localStorage.getItem("jogo-splint-mudo") === "1"; } catch (e) {}
    function wavSilencio() {
      var n = 2000, b = new DataView(new ArrayBuffer(44 + n * 2)), s = function (o, t) { for (var i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
      s(0, "RIFF"); b.setUint32(4, 36 + n * 2, true); s(8, "WAVE"); s(12, "fmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
      b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, "data"); b.setUint32(40, n * 2, true);
      var u = new Uint8Array(b.buffer), txt = ""; for (var i = 0; i < u.length; i++) txt += String.fromCharCode(u[i]);
      return "data:audio/wav;base64," + btoa(txt);
    }
    function sessaoPlayback() { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {} }
    function tocaSilencioso() {
      if (!iOS) return;
      if (!silencioso) { silencioso = document.createElement("audio"); silencioso.src = wavSilencio(); silencioso.loop = true; silencioso.preload = "auto";
        silencioso.setAttribute("playsinline", ""); silencioso.setAttribute("x-webkit-airplay", "deny"); silencioso.volume = 0.01; }
      if (silencioso.paused) { var p = silencioso.play(); if (p && p.catch) p.catch(function () {}); }
    }
    function liga() {
      sessaoPlayback(); tocaSilencioso();
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !L) return null;
        try { ctx = new AC({ latencyHint: "interactive" }); } catch (e) { ctx = new AC(); }
        bus = L.criaBus(ctx, ctx.destination); bus.master.gain.value = mudo ? 0 : .9;
        var um = ctx.createBufferSource(); um.buffer = ctx.createBuffer(1, 1, 22050); um.connect(ctx.destination); um.start(0);
      }
      if (ctx.state !== "running") { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); }
      return ctx;
    }
    function pronto() { return ctx && bus && !mudo; }
    function registra(n, a) { log.push({ n: n, t: performance.now(), a: a || [] }); }
    function toca(n) {
      var a = Array.prototype.slice.call(arguments, 1); if (!pronto()) return;
      registra(n, a); try { L.SONS[n].apply(null, [bus, ctx.currentTime + .005].concat(a)); } catch (e) {}
    }
    document.addEventListener("visibilitychange", function () {
      if (!silencioso) return;
      if (document.hidden) silencioso.pause(); else if (ctx) tocaSilencioso();
      if (!document.hidden && ctx && ctx.state !== "running") ctx.resume();
    });
    ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { if (ctx) liga(); }, { capture: true, passive: true }); });
    return {
      liga: liga, toca: toca, log: log,
      info: function () { return { ios: iOS, estado: ctx ? ctx.state : "sem", silencioso: !!(silencioso && !silencioso.paused), sessao: navigator.audioSession ? navigator.audioSession.type : "n/d", mudo: mudo }; },
      get mudo() { return mudo; },
      alterna: function () {
        mudo = !mudo; try { localStorage.setItem("jogo-splint-mudo", mudo ? "1" : "0"); } catch (e) {}
        if (bus) bus.master.gain.setTargetAtTime(mudo ? 0 : .9, ctx.currentTime, .02);
        if (mudo) this.paraRangido(); return mudo;
      },
      iniciaRangido: function () { if (!pronto() || rangido) return; registra("rangidoIni"); rangido = L.SONS.rangido(bus, ctx.currentTime); },
      rangido: function (prog, vel) { if (!rangido) return; registra("rangidoSet", [prog, vel]); rangido.set(prog, vel, ctx.currentTime); },
      paraRangido: function () { if (!rangido) return; registra("rangidoFim"); rangido.stop(ctx.currentTime); rangido = null; }
    };
  })();
  // Vibração: navigator.vibrate (Android). No iPhone (iOS 18+), um <input type=checkbox switch> clicado gera um toque háptico leve.
  var haptico = document.querySelector(".haptico");
  function vibra(p) {
    try {
      if (navigator.vibrate) { navigator.vibrate(p); return; }
      if (iOS && haptico) { haptico.click(); if (Array.isArray(p) && p.length > 2) setTimeout(function () { haptico.click(); }, 90); }
    } catch (e) {}
  }

  /* ---------------- interface ---------------- */
  var estado = "inicio", ferramenta = null, ocupado = false;
  var TEXTOS = {
    cortar: ["Passo 1 · Corte o ponto", "Toque no nó azul, na base do nariz, para cortar o ponto com a tesoura."],
    cortarSemTesoura: ["Primeiro, a tesoura", "Toque no botão “Tesoura” e depois no ponto azul."],
    puxarA: ["Passo 2 · Retire o splint", "Segure o splint e puxe para fora, para a direita e para baixo, até encher a barra."],
    puxarB: ["Agora o outro lado", "Mais um splint. Puxe com firmeza até soltar."],
    quase: ["Quase!", "Puxe mais um pouco, até a barra de força encher."],
    respirar: ["Passo 3 · Respirando", "O ar volta a passar. Em alguns segundos o paciente começa a respirar sozinho."],
    fim: ["Alívio!", "O ar voltou a passar pelo nariz."]
  };
  function dica(chave, alerta) {
    var t = TEXTOS[chave]; el.dicaT.textContent = t[0]; el.dicaX.textContent = t[1];
    if (alerta) { el.dica.classList.remove("alerta"); void el.dica.offsetWidth; el.dica.classList.add("alerta"); }
  }
  function fala(txt) {
    el.balaoTxt.textContent = txt; el.balao.classList.remove("troca"); void el.balao.getBoundingClientRect(); el.balao.classList.add("troca");
  }
  function passoVisual(n) {
    document.querySelectorAll(".passos li").forEach(function (li) {
      var k = +li.dataset.passo; li.classList.toggle("atual", k === n); li.classList.toggle("feito", k < n);
      if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }
  var NIVEIS = [[14, "var(--ruim)", "Bloqueada"], [42, "var(--medio)", "Melhorando"], [68, "var(--medio)", "Quase lá"], [100, "var(--bom)", "Ar passando"]];
  function nivelAr(i) { var n = NIVEIS[i]; el.arI.style.width = n[0] + "%"; el.arI.style.backgroundColor = n[1]; el.arTxt.textContent = n[2]; }
  function forca(p) {
    var v = Math.round(p * 100); el.forcaI.style.width = v + "%"; el.forcaTxt.textContent = v + "%"; el.forcaBarra.setAttribute("aria-valuenow", v);
    el.forcaI.style.background = p > .85 ? "linear-gradient(90deg,#7fd3ff,#1f9d6b)" : "";
  }
  /* Rosto paramétrico: t = tensão, a = abertura dos olhos, s = sorriso (-1..1), b = boca aberta.
     A troca de expressão é uma interpolação contínua desses números (funciona igual no Safari). */
  var ROSTOS = { tenso: { t: 1, a: .38, s: -.6, b: 1 }, melhor: { t: .6, a: .55, s: -.15, b: .65 }, quase: { t: .35, a: .7, s: .1, b: .35 },
    inspira: { t: .1, a: 0, s: .25, b: 0 }, aah: { t: 0, a: 0, s: .55, b: .55 }, feliz: { t: 0, a: 1, s: 1, b: 0 } };
  var face = { t: 1, a: .38, s: -.6, b: 1 }, faceAnim = 0;
  var F = { branco: $("#olho-branco"), clip: $("#olho-clip-path"), palp: $("#palpebra"), inf: $("#palpebra-inf"), ruga: $("#ruga"), boca: $("#boca-abertura"), com: $("#comissura") };
  function desenhaRosto(f) {
    var a = f.a, t = f.t, n = function (v) { return v.toFixed(2); };
    var cu = 151 - 9.5 * a + (1 - a) * 3 * (1 - t) * (a < .2 ? 1 : 0), cl = 152 + 3 * a;
    var olho = "M306,151 Q316," + n(cu) + " 327,150 Q316," + n(cl) + " 306,151 Z";
    F.branco.setAttribute("d", olho); F.clip.setAttribute("d", olho);
    F.palp.setAttribute("d", "M305,151 Q316," + n(Math.min(cu, 153.5) - .3) + " 327.5,150");
    F.inf.setAttribute("d", "M308,152.5 Q317," + n(153 + 3 * a + 1.6 * t) + " 326,151.5"); F.inf.setAttribute("opacity", n(.25 + .45 * t));
    F.ruga.setAttribute("opacity", n(t * .9));
    el.sobrancelha.setAttribute("d", "M300," + n(131 - 2 * (1 - t)) + " Q318," + n(124 + 3 * t - 3 * (1 - t)) + " 338," + n(128 + 10 * t - 2 * (1 - t)));
    F.com.setAttribute("d", "M364,321 Q355," + n(322 - 2 * f.s) + " 347," + n(323 - 7 * f.s));
    F.boca.setAttribute("d", "M359,321 Q366," + n(321 - 3.5 * f.b) + " 371.5,321 Q366," + n(321 + 6 * f.b) + " 359,321 Z");
  }
  function rosto(k, dur) {
    var alvo = ROSTOS[k], de = { t: face.t, a: face.a, s: face.s, b: face.b }, id = ++faceAnim;
    if (dur === 0 || reduz()) dur = dur === 0 ? 0 : 200;
    if (!dur) { face = { t: alvo.t, a: alvo.a, s: alvo.s, b: alvo.b }; desenhaRosto(face); return; }
    anima(dur || 700, function (x) { if (id !== faceAnim) return; var e = easeInOut(x);
      ["t", "a", "s", "b"].forEach(function (c) { face[c] = de[c] + (alvo[c] - de[c]) * e; }); desenhaRosto(face); });
  }
  function selecionar(f) {
    ferramenta = f;
    el.tesoura.setAttribute("aria-pressed", f === "tesoura"); el.pinca.setAttribute("aria-pressed", f === "pinca");
    el.tesoura.classList.toggle("chama", estado === "cortar" && f !== "tesoura");
    el.cursor.setAttribute("opacity", f === "tesoura" && estado === "cortar" ? 1 : 0);
  }
  function rotuloAcao() {
    var r = { cortar: "Cortar o ponto", puxarA: "Puxar o splint", puxarB: "Puxar o outro" }[estado];
    if (estado === "respirar") { el.acaoTxt.textContent = ocupado ? "Respirando…" : "Aguarde…"; el.acao.disabled = ocupado; }
    else { el.acaoTxt.textContent = r || "Fazer o passo"; el.acao.disabled = !r; }
    el.acao.setAttribute("aria-disabled", el.acao.disabled ? "true" : "false");
  }
  function moveCursor(p) { el.cursor.setAttribute("transform", "translate(" + p.x.toFixed(1) + "," + p.y.toFixed(1) + ") rotate(200)"); }

  function irPara(novo) {
    estado = novo; jogo.dataset.estado = novo;
    el.tesoura.disabled = !(novo === "cortar" || novo === "puxarA" || novo === "puxarB");
    el.pinca.disabled = el.tesoura.disabled;
    el.forca.hidden = !(novo === "puxarA" || novo === "puxarB");
    jogo.classList.toggle("mostra-alvo", novo === "puxarA" || novo === "puxarB");
    if (novo === "cortar") { passoVisual(1); dica("cortar"); selecionar("tesoura"); moveCursor({ x: 432, y: 236 }); }
    if (novo === "puxarA" || novo === "puxarB") {
      passoVisual(2); dica(novo); selecionar("pinca"); forca(0);
      posicionaAlvo(splints[novo === "puxarA" ? "A" : "B"]);
    }
    if (novo === "respirar") { passoVisual(3); dica("respirar"); selecionar(null); agendaRespiracao(); }
    if (novo === "fim") { passoVisual(4); dica("fim"); }
    rotuloAcao();
  }
  function posicionaAlvo(s) { var f = pontoNoSplint(s, s.tx + 2); el.alvoSplint.setAttribute("cx", f.x); el.alvoSplint.setAttribute("cy", f.y); }

  /* ---------------- passo 1: cortar ---------------- */
  function acertouPonto(p) {
    return dist(p, NO) < 24 || distSeg(p, { x: 352.6, y: 258.3 }, NO) < 11 || distSeg(p, NO, { x: 380, y: 294 }) < 13;
  }
  function cortar() {
    if (estado !== "cortar" || ocupado) return; ocupado = true; rotuloAcao();
    Som.toca("tesoura"); vibra([12, 40, 12]);
    el.cursor.classList.add("fecha"); setTimeout(function () { el.cursor.classList.remove("fecha"); }, 160);
    faisca(NO.x, NO.y, "#1f4fd1");
    var r = reduz();
    anima(r ? 300 : 900, function (t) {
      var e = t * t; el.pedaco.setAttribute("transform", "translate(" + (e * 18) + "," + (e * 150) + ") rotate(" + (e * 70) + " 343 290)");
      el.pedaco.setAttribute("opacity", 1 - t);
    });
    anima(r ? 200 : 650, function (t) { el.ponto.querySelectorAll(":scope > .fio").forEach(function (f) { f.setAttribute("opacity", 1 - t); }); });
    fala("Com calma…");
    setTimeout(function () { el.cursor.setAttribute("opacity", 0); ocupado = false; irPara("puxarA"); }, r ? 350 : 750);
  }

  /* ---------------- passo 2: puxar ---------------- */
  var puxa = null;
  function atual() { return estado === "puxarA" ? splints.A : estado === "puxarB" ? splints.B : null; }
  function desenhaSplint(s, tx, estica, tremor) {
    var jy = tremor ? (Math.random() - .5) * 2 * tremor : 0;
    s.mov.setAttribute("transform", "translate(" + tx.toFixed(2) + "," + jy.toFixed(2) + ")");
    var k = 1 / Math.sqrt(estica);
    s.corpo.setAttribute("transform", "translate(-97,0) scale(" + estica.toFixed(4) + "," + k.toFixed(4) + ") translate(97,0)");
    s.pinca.setAttribute("transform", "translate(" + (97 * (estica - 1) + 1).toFixed(2) + ",0)");
  }
  function aplicaPuxao(s, prog) {
    var tens = (1 - Math.exp(-2.4 * prog)) / (1 - Math.exp(-2.4));
    var tx = s.tx + 26 * tens, est = 1 + .075 * prog;
    desenhaSplint(s, tx, est, reduz() ? 0 : 1.6 * prog * prog);
    forca(prog); return tx;
  }
  function pegaSplint(p, e) {
    var s = atual(); if (!s || ocupado) return false;
    var frente = pontoNoSplint(s, s.tx + 4), tras = pontoNoSplint(s, s.tx - 95);
    if (dist(p, frente) > 44 && distSeg(p, tras, frente) > 22) return false;
    if (s === splints.B && s.voo.parentNode !== svg) { s.casa = s.voo.parentNode; s.voo.remove(); svg.insertBefore(s.voo, el.ponto); }
    puxa = { s: s, p0: p, prog: 0, ult: p, tUlt: performance.now(), vel: 0, marco: 0, id: e ? e.pointerId : null };
    s.pinca.setAttribute("opacity", 1); jogo.classList.remove("mostra-alvo");
    Som.iniciaRangido(); vibra(8); lacoTremor();
    return true;
  }
  function arrasta(p) {
    if (!puxa) return;
    var d = (p.x - puxa.p0.x) * U.x + (p.y - puxa.p0.y) * U.y;
    var now = performance.now(), dt = Math.max(1, now - puxa.tUlt);
    var dd = Math.abs(((p.x - puxa.ult.x) * U.x + (p.y - puxa.ult.y) * U.y));
    puxa.vel = puxa.vel * .6 + (dd / dt * 1000) * .4; puxa.ult = p; puxa.tUlt = now;
    puxa.prog = clamp(d / PUXAO, 0, 1);
    var m = Math.floor(puxa.prog * 5); if (m > puxa.marco) { puxa.marco = m; vibra(6); }
    if (puxa.prog >= 1) solta(true);
  }
  function lacoTremor() {
    if (!puxa) return;
    aplicaPuxao(puxa.s, puxa.prog); puxa.vel *= .95; Som.rangido(puxa.prog, puxa.vel);
    requestAnimationFrame(lacoTremor);
  }
  function solta(completo) {
    if (!puxa) return; var s = puxa.s, prog = puxa.prog; puxa = null; Som.paraRangido();
    var txAgora = s.tx + 26 * ((1 - Math.exp(-2.4 * prog)) / (1 - Math.exp(-2.4))), est0 = 1 + .075 * prog;
    if (!completo) { // volta como elástico
      Som.toca("volta"); forca(0); s.pinca.setAttribute("opacity", 0); jogo.classList.add("mostra-alvo");
      if (prog > .15) dica("quase", true);
      anima(reduz() ? 120 : 420, function (t) {
        var k = reduz() ? t : 1 - Math.exp(-6 * t) * Math.cos(t * 14);
        desenhaSplint(s, txAgora + (s.tx - txAgora) * k, est0 + (1 - est0) * k, 0);
      });
      return;
    }
    retira(s, txAgora, est0);
  }
  function retira(s, txAgora, est0) {
    ocupado = true; rotuloAcao(); forca(1);
    Som.toca("pop"); vibra([30, 30, 60]);
    var narina = { x: 386, y: 276 };
    estouro(narina.x, narina.y);
    if (!reduz()) { cena.classList.remove("treme"); void cena.offsetWidth; cena.classList.add("treme"); }
    var r = reduz(), sai = 135;
    anima(r ? 160 : 340, function (t) { var e = easeOut(t); desenhaSplint(s, txAgora + (sai - txAgora) * e, est0 + (1 - est0) * e, 0); }, function () {
      s.pinca.setAttribute("opacity", 0);
      var c = pontoNoSplint(s, sai - 52), alvo = { x: CUBA.x + s.pousoOff.x, y: CUBA.y + s.pousoOff.y };
      anima(r ? 220 : 680, function (t) {
        var e = easeInOut(t), arco = -46 * Math.sin(Math.PI * t);
        var x = c.x + (alvo.x - c.x) * e, y = c.y + (alvo.y - c.y) * e + arco, rot = -18 * e - (s === splints.A ? 0 : 7) * e, sc = 1 - .3 * e;
        s.voo.setAttribute("transform", "translate(" + x.toFixed(2) + "," + y.toFixed(2) + ") rotate(" + rot.toFixed(2) + ") scale(" + sc.toFixed(3) + ") translate(" + (-c.x).toFixed(2) + "," + (-c.y).toFixed(2) + ")");
      }, function () {
        Som.toca("pouso"); ocupado = false;
        if (s === splints.A) { nivelAr(1); fala("Um lado já foi!"); sopro(10, .5); Som.toca("sopro", .9, .45); rosto("melhor"); irPara("puxarB"); }
        else { nivelAr(2); el.cornetos.classList.add("desinchado"); fala("Já sinto o ar…"); sopro(16, .6); Som.toca("sopro", 1.1, .6); rosto("quase"); irPara("respirar"); }
      });
    });
  }

  /* ---------------- passo 3: respirar ---------------- */
  var caminho = document.getElementById("caminho-ar"), AMOSTRAS = [];
  (function amostra() {
    var L = caminho.getTotalLength();
    for (var i = 0; i <= 240; i++) { var a = caminho.getPointAtLength(L * i / 240), b = caminho.getPointAtLength(L * Math.min(1, (i + 1) / 240)); AMOSTRAS.push({ x: a.x, y: a.y, nx: -(b.y - a.y), ny: b.x - a.x }); }
    AMOSTRAS.forEach(function (p) { var n = Math.hypot(p.nx, p.ny) || 1; p.nx /= n; p.ny /= n; });
  })();
  var particulas = [], rodandoAr = false;
  function sopro(n, vel, duracao) {
    var r = reduz(); if (r) n = Math.ceil(n / 3);
    var emitir = duracao || 0, t0 = performance.now(), emitidas = 0;
    function cria() {
      var c = document.createElementNS(NS, "circle"); c.setAttribute("r", (1.4 + Math.random() * 2).toFixed(1)); el.ar.appendChild(c);
      particulas.push({ c: c, s: 0, v: (vel * (.7 + Math.random() * .6)) / 1000, off: (Math.random() - .5) * 10 });
    }
    if (!emitir) { for (var i = 0; i < n; i++) { cria(); particulas[particulas.length - 1].s = -Math.random() * .35; } }
    else {
      (function emissor() { var dt = performance.now() - t0, alvo = Math.min(n, Math.floor(n * dt / emitir)); while (emitidas < alvo) { cria(); emitidas++; } if (dt < emitir) requestAnimationFrame(emissor); })();
    }
    if (!rodandoAr) { rodandoAr = true; var ult = performance.now(); requestAnimationFrame(function laco(now) {
      var dt = Math.min(50, now - ult); ult = now;
      particulas = particulas.filter(function (p) {
        p.s += p.v * dt; if (p.s >= 1) { p.c.remove(); return false; }
        if (p.s < 0) { p.c.setAttribute("opacity", 0); return true; }
        var a = AMOSTRAS[Math.floor(p.s * 240)], aperto = p.s > .3 && p.s < .62 ? .7 : 1;
        p.c.setAttribute("cx", (a.x + a.nx * p.off * aperto).toFixed(1)); p.c.setAttribute("cy", (a.y + a.ny * p.off * aperto).toFixed(1));
        p.c.setAttribute("opacity", (Math.min(1, p.s * 6, (1 - p.s) * 5) * .85).toFixed(2)); return true;
      });
      if (particulas.length) requestAnimationFrame(laco); else rodandoAr = false;
    }); }
  }
  /* Depois do segundo splint: espera ~2 s e o paciente respira sozinho (inspiração e expiração), sem precisar tocar. */
  var respiraId = 0, respiraTimer = 0;
  function cancelaRespiracao() { respiraId++; if (respiraTimer) { clearTimeout(respiraTimer); respiraTimer = 0; } }
  function depois(ms, fn) {
    var id = respiraId;
    respiraTimer = setTimeout(function () { if (id !== respiraId) return; fn(); }, ms);
  }
  function agendaRespiracao() {
    cancelaRespiracao(); ocupado = false; rotuloAcao();
    depois(reduz() ? 800 : 2000, iniciarRespiracao);
  }
  function iniciarRespiracao() {
    if (estado !== "respirar" || ocupado) return;
    ocupado = true; rotuloAcao(); cicloRespiratorio(0);
  }
  function cicloRespiratorio(i) {
    var n = reduz() ? 2 : 2, fundo = i === 0;
    var inD = reduz() ? (fundo ? 1100 : 900) : (fundo ? 2000 : 1600);
    var exD = reduz() ? (fundo ? 800 : 700) : (fundo ? 1500 : 1300);
    if (fundo) {
      jogo.classList.add("aliviado"); nivelAr(3);
      rosto("inspira", reduz() ? 400 : 900); fala("Inspirando…");
      Som.toca("inspira", inD / 1000); vibra(20); sopro(70, .5, inD * .75);
    } else {
      rosto("inspira", 500); fala("Respirando melhor…");
      Som.toca("sopro", inD / 1000, .55); vibra(8); sopro(40, .35, inD * .8);
    }
    depois(inD, function () {
      if (fundo) { rosto("aah", 400); fala("Aaaah… que ar!"); }
      else rosto("quase", 400);
      Som.toca("expira", exD / 1000, fundo ? .55 : .4);
      depois(exD, function () {
        if (i + 1 < n) cicloRespiratorio(i + 1);
        else mostraAlivio();
      });
    });
  }
  function mostraAlivio() {
    irPara("fim"); rosto("feliz", 600); Som.toca("alivio"); vibra([16, 40, 16]);
    el.alivio.classList.remove("ativo"); void el.alivio.offsetWidth; el.alivio.classList.add("ativo");
    confete();
    depois(reduz() ? 1400 : 2400, function () {
      ocupado = false; el.final.hidden = false; var c = el.final.querySelector(".cartao-final"); c.focus({ preventScroll: true });
      avisaAltura();
    });
  }
  function respirar() { iniciarRespiracao(); }

  /* ---------------- efeitos ---------------- */
  function faisca(x, y, cor) {
    var g = document.createElementNS(NS, "g"); el.fx.appendChild(g);
    for (var i = 0; i < 6; i++) { var a = i / 6 * Math.PI * 2 + .3, l = document.createElementNS(NS, "line");
      l.setAttribute("x1", x + Math.cos(a) * 5); l.setAttribute("y1", y + Math.sin(a) * 5); l.setAttribute("x2", x + Math.cos(a) * 13); l.setAttribute("y2", y + Math.sin(a) * 13);
      l.setAttribute("stroke", cor); l.setAttribute("stroke-width", 2); l.setAttribute("stroke-linecap", "round"); g.appendChild(l); }
    anima(380, function (t) { g.setAttribute("opacity", 1 - t); g.setAttribute("transform", "translate(" + x + "," + y + ") scale(" + (1 + t * .8) + ") translate(" + -x + "," + -y + ")"); }, function () { g.remove(); });
  }
  function estouro(x, y) {
    var g = document.createElementNS(NS, "g"); el.fx.appendChild(g);
    var c = document.createElementNS(NS, "circle"); c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("fill", "none"); c.setAttribute("stroke", "#7fd3ff"); c.setAttribute("stroke-width", 3); g.appendChild(c);
    var tx = document.createElementNS(NS, "text"); tx.textContent = "plop!"; tx.setAttribute("x", x + 14); tx.setAttribute("y", y + 30);
    tx.setAttribute("style", "font:700 22px/1 Georgia,serif;fill:#2b9fe0;paint-order:stroke;stroke:#fff;stroke-width:4px"); g.appendChild(tx);
    faisca(x, y, "#7fd3ff");
    anima(650, function (t) { c.setAttribute("r", 4 + easeOut(t) * 34); c.setAttribute("opacity", 1 - t); tx.setAttribute("opacity", t < .6 ? 1 : 1 - (t - .6) / .4); tx.setAttribute("transform", "translate(0," + (-t * 14) + ")"); }, function () { g.remove(); });
  }
  function confete() {
    var cv = el.confete, r = cena.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr; var cx = cv.getContext("2d"); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cores = ["#7fd3ff", "#8ef0d0", "#ffc27a", "#b9a6ff", "#ff8fa3", "#1d4470"], n = reduz() ? 0 : 150, pecas = [];
    for (var i = 0; i < n; i++) { var esq = i % 2 === 0;
      pecas.push({ x: esq ? -10 : r.width + 10, y: r.height * (.55 + Math.random() * .3), vx: (esq ? 1 : -1) * (3 + Math.random() * 6), vy: -(7 + Math.random() * 8), g: .22 + Math.random() * .1,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - .5) * .4, cor: cores[i % cores.length], vida: 0 }); }
    if (!n) return; var t0 = performance.now();
    (function laco(now) {
      cx.clearRect(0, 0, r.width, r.height); var vivo = false;
      pecas.forEach(function (p) { p.vy += p.g; p.vx *= .99; p.vy *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; if (p.y < r.height + 20) vivo = true;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, Math.cos(p.a * 2)); cx.fillStyle = p.cor; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore(); });
      if (vivo && now - t0 < 4500) requestAnimationFrame(laco); else cx.clearRect(0, 0, r.width, r.height);
    })(t0);
  }

  /* ---------------- ponteiro (mouse e toque) ---------------- */
  var cortando = false;
  svg.addEventListener("pointerdown", function (e) {
    Som.liga(); var p = svgPt(e);
    if (estado === "cortar") {
      if (ferramenta !== "tesoura") {
        dica("cortarSemTesoura", true); el.tesoura.classList.add("chama");
        return;
      }
      cortando = true; moveCursor(p); el.cursor.setAttribute("opacity", 1);
      try { svg.setPointerCapture(e.pointerId); } catch (x) {}
      if (acertouPonto(p)) cortar();
      e.preventDefault(); return;
    }
    if (estado === "puxarA" || estado === "puxarB") {
      if (pegaSplint(p, e)) { try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); }
      return;
    }
    if (estado === "respirar" && !ocupado) { iniciarRespiracao(); e.preventDefault(); }
  });
  svg.addEventListener("pointermove", function (e) {
    if (estado === "cortar" && ferramenta === "tesoura") {
      var p = svgPt(e); moveCursor(p);
      if ((cortando || e.pointerType === "mouse" && e.buttons) && acertouPonto(p)) { cortando = false; cortar(); }
      return;
    }
    if (puxa) { arrasta(svgPt(e)); e.preventDefault(); }
  });
  function fimPonteiro() { cortando = false; if (puxa) solta(false); }
  svg.addEventListener("pointerup", fimPonteiro);
  svg.addEventListener("pointercancel", fimPonteiro);
  svg.addEventListener("lostpointercapture", function () { if (puxa) solta(false); });
  // impede rolagem/zoom da página apenas enquanto o dedo está na área do jogo (iOS antigo)
  cena.addEventListener("touchmove", function (e) { if (estado !== "inicio") e.preventDefault(); }, { passive: false });

  /* ---------------- botões ---------------- */
  el.tesoura.addEventListener("click", function () {
    Som.liga(); Som.toca("clique");
    if (estado === "cortar") { selecionar("tesoura"); dica("cortar"); }
    else dica(estado, true);
  });
  el.pinca.addEventListener("click", function () {
    Som.liga(); Som.toca("clique");
    if (estado === "cortar") { dica("cortarSemTesoura", true); el.tesoura.classList.add("chama"); }
    else if (estado === "puxarA" || estado === "puxarB") { selecionar("pinca"); dica(estado); }
  });
  el.acao.addEventListener("click", function () { // alternativa por teclado / atalho
    Som.liga(); if (ocupado) return;
    if (estado === "cortar") {
      selecionar("tesoura"); var de = { x: 432, y: 236 };
      anima(reduz() ? 10 : 600, function (t) { var e = easeInOut(t); moveCursor({ x: de.x + (NO.x - de.x) * e, y: de.y + (NO.y - de.y) * e }); }, cortar);
    } else if (estado === "puxarA" || estado === "puxarB") {
      var s = atual(); if (!pegaSplint(pontoNoSplint(s, s.tx + 4), null)) return; ocupado = true;
      anima(reduz() ? 300 : 1100, function (t) { if (puxa) { puxa.prog = easeInOut(t) * .999; puxa.vel = 160; } }, function () { ocupado = false; if (puxa) { puxa.prog = 1; solta(true); } });
    } else if (estado === "respirar" && !ocupado) iniciarRespiracao();
  });
  el.som.setAttribute("aria-pressed", Som.mudo); el.som.setAttribute("aria-label", Som.mudo ? "Ligar o som" : "Desligar o som");
  el.som.addEventListener("click", function () { Som.liga(); var m = Som.alterna(); el.som.setAttribute("aria-pressed", m); el.som.setAttribute("aria-label", m ? "Ligar o som" : "Desligar o som"); });
  el.comecar.addEventListener("click", function () { Som.liga(); Som.toca("clique"); el.inicio.hidden = true; irPara("cortar"); el.acao.focus({ preventScroll: true }); });
  function reinicia() {
    cancelaRespiracao(); puxa = null; Som.paraRangido(); ocupado = false; cortando = false;
    el.final.hidden = true; el.alivio.classList.remove("ativo"); jogo.classList.remove("aliviado"); el.cornetos.classList.remove("desinchado");
    var sb = splints.B; if (sb.casa && sb.voo.parentNode !== sb.casa) { sb.voo.remove(); sb.casa.insertBefore(sb.voo, $("#septo")); }
    ["A", "B"].forEach(function (k) { var s = splints[k]; s.voo.removeAttribute("transform"); s.pinca.setAttribute("opacity", 0); desenhaSplint(s, s.tx, 1, 0); });
    el.pedaco.removeAttribute("transform"); el.pedaco.setAttribute("opacity", 1);
    el.ponto.querySelectorAll(":scope > .fio").forEach(function (f) { f.setAttribute("opacity", 1); });
    particulas.forEach(function (p) { p.c.remove(); }); particulas = [];
    rosto("tenso", 0); nivelAr(0); fala("Nariz trancado…"); irPara("cortar");
  }
  var btnLeg = $("#btn-legendas"), leg = $("#legendas");
  btnLeg.addEventListener("click", function () { Som.liga(); Som.toca("clique"); var on = btnLeg.getAttribute("aria-pressed") !== "true"; btnLeg.setAttribute("aria-pressed", on); leg.classList.toggle("ativo", on); });
  el.reiniciar.addEventListener("click", function () { Som.liga(); el.inicio.hidden = true; reinicia(); });
  el.denovo.addEventListener("click", function () { reinicia(); el.acao.focus({ preventScroll: true }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !el.final.hidden) el.denovo.focus(); });

  /* ---------------- incorporação (iframe) ---------------- */
  function avisaAltura() { if (window.parent !== window) try { window.parent.postMessage({ tipo: "jogo-splint:altura", altura: document.documentElement.scrollHeight }, "*"); } catch (e) {} }
  window.addEventListener("resize", avisaAltura); window.addEventListener("load", avisaAltura);

  /* estado inicial */
  ["A", "B"].forEach(function (k) { desenhaSplint(splints[k], splints[k].tx, 1, 0); });
  rosto("tenso", 0); nivelAr(0); passoVisual(0); rotuloAcao();
  window.JOGO_SPLINT = { estado: function () { return estado; }, ocupado: function () { return ocupado; },
    // auxiliares para testes automatizados: converte coordenadas do desenho em coordenadas de tela
    tela: function (x, y) { var p = svg.createSVGPoint(); p.x = x; p.y = y; var q = p.matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y }; },
    sons: function () { return Som.log.slice(); }, audio: function () { return Som.info(); },
    // renderiza os sons já tocados num WAV (base64), com o tempo 0 = instante epochInicio (ms desde 1970)
    renderizaAudio: function (epochInicio, dur) {
      var base = performance.timeOrigin, ev = Som.log.map(function (e) { return { n: e.n, a: e.a, t: (base + e.t - epochInicio) / 1000 }; });
      return window.SONS_SPLINT.renderiza(ev, dur).then(function (buf) { var u = new Uint8Array(buf), s = "", k = 0x8000;
        for (var i = 0; i < u.length; i += k) s += String.fromCharCode.apply(null, u.subarray(i, i + k)); return btoa(s); });
    },
    frente: function () { var s = atual(); return s ? pontoNoSplint(s, s.tx + 2) : null; }, NO: NO, U: U, PUXAO: PUXAO };
})();
