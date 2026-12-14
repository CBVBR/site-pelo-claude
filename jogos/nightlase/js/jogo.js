/* Jogo do NightLase (laser Er:YAG não ablativo no palato mole) — Dr. Crysthian de Brida Vieira (Otorrino).
   Sem bibliotecas externas. Desenho em SVG, mapa de calor em canvas, sons com Web Audio API.
   Estados: inicio → palato → visto → consulta → (contrai → calendario) → noite → … → final → fim */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  var raiz = document.documentElement;
  if (params.get("tema") === "escuro" || params.get("tema") === "claro") raiz.setAttribute("data-tema", params.get("tema"));
  if (params.get("embed") === "1") raiz.classList.add("embed");
  var mmReduz = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var reduz = function () { return mmReduz.matches || params.get("movimento") === "reduzido"; };
  if (params.get("movimento") === "reduzido") raiz.classList.add("reduzido");

  var NS = "http://www.w3.org/2000/svg";
  var jogo = $("#jogo"), cena = $("#cena"), svg = $("#svg");
  var el = {
    dicaT: $("#dica-titulo"), dicaX: $("#dica-texto"), dica: $("#dica"),
    acao: $("#btn-acao"), acaoTxt: $("#btn-acao-txt"), som: $("#btn-som"), reiniciar: $("#btn-reiniciar"),
    comecar: $("#btn-comecar"), denovo: $("#btn-denovo"), legendas: $("#btn-legendas"),
    inicio: $("#tela-inicio"), final: $("#tela-final"), selo: $("#selo-cena"), tcharam: $("#tcharam"), confete: $("#confete"),
    vNoite: $("#vista-noite"), vBoca: $("#vista-boca"), cal: $("#calendario"), calDias: $("#cal-dias"), calTitulo: $("#cal-titulo"), calSub: $("#cal-sub"),
    palSag: $("#palato-sag"), palSagBrilho: $("#palato-sag-brilho"), particulas: $("#ar-particulas"), caminhoAr: $("#caminho-ar"),
    ondas: $("#ondas"), zzz: $("#zzz"), cobertor: $("#cobertor"), pacienteResp: $("#paciente-respira"),
    parcBravo: $("#parc-bravo"), parcCalmo: $("#parc-calmo"), parcTrav: $("#parc-travesseiro"), parcMao: $("#parc-mao"), parcZz: $("#parc-zz"),
    palF: $("#palato-f"), palFSombra: $("#palato-f-sombra"), palFBrilho: $("#palato-f-brilho"), pilE: $("#pilar-post-e"), pilD: $("#pilar-post-d"),
    uvula: $("#uvula-f"), amigE: $("#amig-e"), amigD: $("#amig-d"), zona: $("#zona"), hachura: $("#zona-hachura"),
    calor: $("#calor"), pulsos: $("#pulsos"), peca: $("#peca"), pecaMira: $("#peca-mira"), feixe: $("#peca-feixe"),
    onda: $("#onda"), roncoTxt: $("#ronco-txt"), espacoI: $("#espaco-i"), espacoTxt: $("#espaco-txt"),
    mRonco: $("#medidor-ronco"), mEspaco: $("#medidor-espaco"), mArea: $("#medidor-area"), mTemp: $("#medidor-temp"),
    areaI: $("#area-i"), areaTxt: $("#area-txt"), areaBarra: $("#area-barra"), tempI: $("#temp-i"), tempTxt: $("#temp-txt"),
    legNoite: $("#legendas-noite"), legBoca: $("#legendas-boca")
  };

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var f1 = function (n) { return (Math.round(n * 10) / 10).toString(); };
  function anima(dur, fn, fim) {
    var t0 = performance.now();
    (function passo(now) { var t = clamp((now - t0) / Math.max(1, dur), 0, 1); fn(t); if (t < 1) requestAnimationFrame(passo); else if (fim) fim(); })(t0);
  }
  function svgPt(e) {
    var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  // corte sagital: coordenadas locais (em pé) -> cena (deitado). transform="translate(-6 440) rotate(-90) scale(1.08)"
  var OX = -6, OY = 440, S = 1.08;
  function local2cena(x, y) { return { x: OX + S * y, y: OY - S * x }; }

  /* ---------------- som ----------------
     iPhone: a chave de silencioso cala o Web Audio. Para tocar mesmo assim:
     1) navigator.audioSession.type = "playback" (Safari 17+);
     2) o Web Audio sai por um <audio> HTML (MediaStreamAudioDestinationNode -> audio.srcObject), que é tratado como mídia;
     3) desbloqueio no primeiro toque (resume + buffer de 1 amostra + audio.play()). */
  var iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || params.get("ios") === "1";
  var Som = (function () {
    var LIB = window.SONS_NIGHTLASE, ctx = null, bus = null, mudo = false, zum = null, audioEl = null, direto = false, log = [];
    try { mudo = localStorage.getItem("jogo-nightlase-mudo") === "1"; } catch (e) {}
    function sessaoPlayback() { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {} }
    function tocaEl() {
      if (!audioEl || !audioEl.paused) return;
      var p = audioEl.play();
      if (p && p.catch) p.catch(function (err) { if (err && err.name !== "NotAllowedError" && !direto) { direto = true; bus.master.connect(ctx.destination); } });
    }
    function liga() {
      sessaoPlayback();
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !LIB) return null;
        try { ctx = new AC({ latencyHint: "interactive" }); } catch (e) { ctx = new AC(); }
        var destino = ctx.destination;
        if (iOS && ctx.createMediaStreamDestination) {
          try {
            var md = ctx.createMediaStreamDestination();
            audioEl = document.createElement("audio"); audioEl.setAttribute("playsinline", ""); audioEl.setAttribute("x-webkit-airplay", "deny");
            audioEl.style.display = "none"; audioEl.srcObject = md.stream; document.body.appendChild(audioEl); destino = md;
          } catch (e) { audioEl = null; destino = ctx.destination; }
        }
        bus = LIB.criaBus(ctx, destino); bus.master.gain.value = mudo ? 0 : .95;
        var um = ctx.createBufferSource(); um.buffer = ctx.createBuffer(1, 1, 22050); um.connect(destino); um.start(0);
      }
      if (ctx.state !== "running") { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); }
      tocaEl();
      return ctx;
    }
    function pronto() { return ctx && bus && !mudo; }
    function registra(n, a) { log.push({ n: n, t: performance.now(), a: a || [] }); }
    function toca(n) {
      var a = Array.prototype.slice.call(arguments, 1); if (!pronto()) return;
      registra(n, a); try { LIB.SONS[n].apply(null, [bus, ctx.currentTime + .01].concat(a)); } catch (e) {}
    }
    document.addEventListener("visibilitychange", function () {
      if (!ctx) return;
      if (document.hidden) { if (audioEl) audioEl.pause(); } else { if (ctx.state !== "running") ctx.resume(); tocaEl(); }
    });
    ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { if (ctx) liga(); }, { capture: true, passive: true }); });
    return {
      liga: liga, toca: toca, log: log,
      get mudo() { return mudo; },
      alterna: function () {
        mudo = !mudo; try { localStorage.setItem("jogo-nightlase-mudo", mudo ? "1" : "0"); } catch (e) {}
        if (bus) bus.master.gain.setTargetAtTime(mudo ? 0 : .95, ctx.currentTime, .02);
        if (mudo) this.paraZumbido(); return mudo;
      },
      iniciaZumbido: function () { if (!pronto() || zum) return; registra("zumbidoIni"); zum = LIB.SONS.zumbido(bus, ctx.currentTime); },
      paraZumbido: function () { if (!zum) return; registra("zumbidoFim"); zum.stop(ctx.currentTime); zum = null; }
    };
  })();
  // Vibração: navigator.vibrate (Android). No iPhone (iOS 18+), um <input type=checkbox switch> clicado gera um toque háptico leve.
  var haptico = document.querySelector(".haptico"), ultHaptico = 0;
  function vibra(p) {
    try {
      if (navigator.vibrate) { navigator.vibrate(p); return; }
      var agora = performance.now(); if (agora - ultHaptico < 90) return; ultHaptico = agora;
      if (iOS && haptico) { haptico.click(); if (Array.isArray(p) && p.length > 2) setTimeout(function () { haptico.click(); }, 110); }
    } catch (e) {}
  }

  /* ---------------- estado ---------------- */
  var LS = [1, .62, .32, .07];          // flacidez do palato após cada sessão (simulação)
  var estado = "inicio", vista = "noite", sessao = 0, L = 1, ocupado = false, legOn = false;
  var TEXTOS = {
    palato: ["Passo 1 · O que faz esse barulho?", "Ouça o ronco e toque no palato mole, a parte que vibra dentro do círculo laranja."],
    palatoErro: ["Quase", "Toque bem no círculo laranja: é o palato mole, atrás do céu da boca."],
    visto: ["É o palato mole", "Flácido e comprido, ele balança com o ar e estreita a passagem. Já vamos ao consultório."],
    consulta: ["Sessão {k} de 3 · Passe o laser", "Arraste a peça de mão por toda a área tracejada. Cada passada dispara pulsos; vá e volte sem parar num ponto só."],
    quente: ["Calor demais neste ponto", "Continue movendo a peça de mão para outra região."],
    pausa: ["Pausa de segurança", "O laser parou para o tecido esfriar. Leve a peça para uma área ainda não tratada."],
    feita: ["Sessão {k} concluída", "Agora o tecido precisa de tempo para responder…"],
    noite1: ["Depois da 1ª sessão", "Na simulação, o palato ficou um pouco mais firme e o ronco, mais baixo. A próxima sessão começa sozinha em instantes."],
    noite2: ["Depois da 2ª sessão", "Mais espaço para o ar e menos vibração. Falta uma sessão."],
    noite3: ["Depois da 3ª sessão", "Escute: a respiração ficou calma nesta simulação. No consultório são 4 sessões; o jogo resume em 3."],
    fim: ["Noite tranquila", "Simulação concluída. Lembre-se: cada caso é diferente."]
  };
  function dica(chave, alerta) {
    var t = TEXTOS[chave]; el.dicaT.textContent = t[0].replace("{k}", sessao + 1).replace("{k}", sessao); el.dicaX.textContent = t[1];
    if (chave === "feita") el.dicaT.textContent = "Sessão " + sessao + " concluída";
    if (alerta) { el.dica.classList.remove("alerta"); void el.dica.offsetWidth; el.dica.classList.add("alerta"); }
  }
  function passoVisual(n) {
    document.querySelectorAll(".passos li").forEach(function (li) {
      var k = +li.dataset.passo; li.classList.toggle("atual", k === n); li.classList.toggle("feito", k < n);
      if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }
  function sessoesVisual() {
    document.querySelectorAll(".sessao").forEach(function (s) { var k = +s.dataset.s; s.classList.toggle("feita", k <= sessao); s.classList.toggle("atual", estado === "consulta" && k === sessao + 1); });
  }
  function rotuloAcao() {
    var r = { palato: "Ver o que vibra", visto: "Ir ao consultório", consulta: "Aplicar automaticamente", noite: "Próxima sessão" }[estado];
    el.acaoTxt.textContent = r || "Aguarde…"; el.acao.disabled = !r || ocupado;
    el.acao.classList.toggle("chama", estado === "visto" || estado === "noite");
  }
  function selo(txt, ms) {
    el.selo.textContent = txt; el.selo.classList.add("ativo");
    clearTimeout(selo.t); if (ms) selo.t = setTimeout(function () { el.selo.classList.remove("ativo"); }, ms);
  }
  function medidores() {
    var b = vista === "boca";
    el.mRonco.hidden = b; el.mEspaco.hidden = b; el.mArea.hidden = !b; el.mTemp.hidden = !b;
    var esp = .22 + .78 * (1 - L), cor = esp < .4 ? "var(--ruim)" : esp < .75 ? "var(--medio)" : "var(--bom)";
    el.espacoI.style.width = Math.round(esp * 100) + "%"; el.espacoI.style.backgroundColor = cor;
    el.espacoTxt.textContent = esp < .4 ? "Estreito" : esp < .6 ? "Melhorando" : esp < .85 ? "Mais amplo" : "Amplo";
  }

  /* ================= VISTA NOITE: palato mole no corte sagital ================= */
  function palatoSagital(Lv, vib) {
    var p0 = { x: 136, y: 165 }, c = { x: lerp(114, 108, Lv), y: lerp(172, 178, Lv) }, p2 = { x: lerp(110, 101, Lv), y: lerp(204, 224, Lv) };
    var wM = lerp(6.2, 9, Lv), wU = lerp(3, 4.4, Lv), rT = lerp(4, 6.6, Lv), N = 16, esq = [], dir = [];
    var pts = [];
    for (var i = 0; i <= N; i++) {
      var s = i / N, a = 1 - s;
      var x = a * a * p0.x + 2 * a * s * c.x + s * s * p2.x, y = a * a * p0.y + 2 * a * s * c.y + s * s * p2.y;
      var tx = 2 * a * (c.x - p0.x) + 2 * s * (p2.x - c.x), ty = 2 * a * (c.y - p0.y) + 2 * s * (p2.y - c.y), tl = Math.hypot(tx, ty) || 1;
      var d = Math.pow(s, 1.6) * vib; x -= d * .92; y += d * .3;
      var w = s <= .6 ? lerp(6, wM, Math.sin(s / .6 * Math.PI / 2)) : s <= .84 ? lerp(wM, wU, (s - .6) / .24) : lerp(wU, rT * .95, (s - .84) / .16);
      var nx = -ty / tl, ny = tx / tl;
      pts.push({ x: x, y: y, tx: tx / tl, ty: ty / tl });
      esq.push([x + nx * w, y + ny * w]); dir.push([x - nx * w, y - ny * w]);
    }
    var fim = pts[N], d = "M" + esq.map(function (q) { return f1(q[0]) + "," + f1(q[1]); }).join(" L");
    var ex = fim.x + fim.tx * rT, ey = fim.y + fim.ty * rT;
    d += " Q" + f1(ex + (esq[N][0] - fim.x)) + "," + f1(ey + (esq[N][1] - fim.y)) + " " + f1(ex) + "," + f1(ey);
    d += " Q" + f1(ex + (dir[N][0] - fim.x)) + "," + f1(ey + (dir[N][1] - fim.y)) + " " + f1(dir[N][0]) + "," + f1(dir[N][1]);
    for (i = N - 1; i >= 0; i--) d += " L" + f1(dir[i][0]) + "," + f1(dir[i][1]);
    d += " Z";
    var br = "M" + pts.slice(1, 11).map(function (q, j) { var e = esq[j + 1]; return f1(lerp(q.x, e[0], .55)) + "," + f1(lerp(q.y, e[1], .55)); }).join(" L");
    return { d: d, brilho: br, ponta: { x: ex, y: ey }, meio: pts[8] };
  }
  var compCaminho = 0, particulas = [];
  function criaParticulas() {
    compCaminho = el.caminhoAr.getTotalLength();
    for (var i = 0; i < 16; i++) {
      var c = document.createElementNS(NS, "circle"); c.setAttribute("r", i % 3 ? 1.8 : 2.4); c.setAttribute("fill", "#ffffff"); el.particulas.appendChild(c);
      particulas.push({ c: c, u: i / 16, j: (i * 37 % 11) / 11 - .5 });
    }
  }
  function parceiro(Lv) {
    var bravo = Lv > .45;
    el.parcBravo.setAttribute("opacity", bravo ? 1 : 0); el.parcCalmo.setAttribute("opacity", bravo ? 0 : 1);
    el.parcTrav.setAttribute("opacity", Lv > .8 ? 1 : 0); el.parcMao.setAttribute("opacity", Lv > .8 ? 1 : 0);
    el.parcZz.setAttribute("opacity", Lv < .4 ? .85 : 0);
  }
  // ciclo respiratório
  var resp = { t0: performance.now(), ciclo: -1, expirou: false, nivel: 0 };
  function periodo() { return 3.6 + 1.1 * (1 - L); }
  function faseResp(now) { var T = periodo() * 1000, x = (now - resp.t0) / T; return { k: Math.floor(x), f: x - Math.floor(x), T: T / 1000 }; }
  var FI = .42;
  function envs(f) { return { i: f < FI ? Math.sin(Math.PI * f / FI) : 0, e: f >= FI ? Math.sin(Math.PI * (f - FI) / (1 - FI)) : 0 }; }
  function sonsResp(ph) {
    if (ph.k !== resp.ciclo) { resp.ciclo = ph.k; resp.expirou = false; if (somNoite()) Som.toca(L < .12 ? "calma" : "ronco", L < .12 ? ph.T : ph.T * FI, L); }
    if (!resp.expirou && ph.f >= FI) { resp.expirou = true; if (somNoite() && L >= .12) Som.toca("expira", ph.T * (1 - FI), L); }
  }
  function somNoite() { return vista === "noite" && estado !== "inicio" && estado !== "calendario"; }

  // osciloscópio do ronco (modelo do som, não microfone)
  var onda = { buf: new Float32Array(260), pos: 0, tUlt: 0, ctx: null, w: 0, h: 0, dpr: 1, fase: 0 };
  function tamOnda() {
    var r = el.onda.getBoundingClientRect(); onda.dpr = Math.min(2, window.devicePixelRatio || 1);
    onda.w = Math.max(1, r.width); onda.h = Math.max(1, r.height); el.onda.width = onda.w * onda.dpr; el.onda.height = onda.h * onda.dpr;
    onda.ctx = el.onda.getContext("2d");
  }
  var semente = 7; function rnd() { semente = (semente * 16807) % 2147483647; return semente / 2147483647; }
  function atualizaOnda(now) {
    if (!onda.ctx) tamOnda();
    var passo = 12.5; if (!onda.tUlt) onda.tUlt = now;
    var acordado = vista !== "noite";
    while (onda.tUlt < now) {
      onda.tUlt += passo; var ph = faseResp(onda.tUlt), e = envs(ph.f), fr = 27 + 12 * (1 - L);
      onda.fase += passo / 1000 * fr; var saw = (onda.fase % 1) * 2 - 1;
      var ronco = L >= .12 ? e.i * Math.pow(L, 1.2) * (.75 * saw + .25 * (rnd() * 2 - 1)) : 0;
      var ar = (e.i * .09 + e.e * .06) * (rnd() * 2 - 1);
      onda.buf[onda.pos] = acordado ? (rnd() - .5) * .02 : ronco + ar; onda.pos = (onda.pos + 1) % onda.buf.length;
      var nv = acordado ? 0 : (L >= .12 ? e.i * Math.pow(L, 1.2) : e.i * .08 + e.e * .05);
      resp.nivel = Math.max(resp.nivel * .985, nv);
    }
    var c = onda.ctx, w = onda.w, h = onda.h, n = onda.buf.length; c.setTransform(onda.dpr, 0, 0, onda.dpr, 0, 0); c.clearRect(0, 0, w, h);
    var cor = L > .7 ? "#e8664f" : L > .3 ? "#e8a23a" : "#1f9d6b"; if (acordado) cor = "#8fa6bf";
    c.strokeStyle = cor; c.lineWidth = Math.max(1, w / n * .7); c.beginPath();
    for (var i = 0; i < n; i++) { var v = Math.abs(onda.buf[(onda.pos + i) % n]), x = (i + .5) * w / n, a = Math.max(.6, v * (h / 2 - 3)); c.moveTo(x, h / 2 - a); c.lineTo(x, h / 2 + a); }
    c.stroke();
    var txt = acordado ? "Paciente acordado" : L > .8 ? "Alto" : L > .45 ? "Moderado" : L > .15 ? "Leve" : "Respiração calma";
    if (el.roncoTxt.textContent !== txt) el.roncoTxt.textContent = txt;
  }

  function quadroNoite(now, dt) {
    var ph = faseResp(now), e = envs(ph.f), r = reduz();
    sonsResp(ph);
    var vib = r ? e.i * L * 2.2 : e.i * L * (2.2 + 3.4 * Math.sin(now / 1000 * 2 * Math.PI * 9.5));
    var g = palatoSagital(L, vib); el.palSag.setAttribute("d", g.d); el.palSagBrilho.setAttribute("d", g.brilho);
    var resp2 = e.i * .8 + e.e * .5;
    el.cobertor.setAttribute("transform", "translate(0," + f1(-3 * (e.i > 0 ? Math.sin(Math.PI * ph.f / FI / 2) : 1 - e.e * 0 - (ph.f - FI) / (1 - FI))) + ")");
    el.pacienteResp.setAttribute("transform", "translate(0," + f1(-0.8 * resp2) + ")");
    var o = L < .12 ? 0 : clamp(e.i * L * 1.3, 0, 1);
    el.ondas.setAttribute("opacity", f1(o)); el.ondas.setAttribute("transform", "translate(192 154) scale(" + f1(.7 + .5 * L + .15 * e.i) + ") translate(-192 -154)");
    el.zzz.setAttribute("opacity", f1(L < .12 ? .55 : .35 + .4 * e.i * L));
    // partículas de ar
    var fluxo = e.i * 0.42 - e.e * 0.22;
    particulas.forEach(function (p, i) {
      if (r) { p.c.setAttribute("opacity", 0); return; }
      p.u += fluxo * dt / 1000 * (1 - .55 * L * (p.u > .42 && p.u < .62 ? 1 : 0));
      if (p.u > 1) p.u -= 1; if (p.u < 0) p.u += 1;
      var q = el.caminhoAr.getPointAtLength(p.u * compCaminho);
      var tur = (p.u > .44 && p.u < .7) ? L * 3.2 * Math.sin(now / 40 + i * 2.1) : 0;
      p.c.setAttribute("cx", f1(q.x + tur * .6 + p.j * 3)); p.c.setAttribute("cy", f1(q.y + tur));
      p.c.setAttribute("opacity", f1(clamp(Math.abs(fluxo) * 2.2, 0, .85)));
    });
  }

  /* ================= VISTA BOCA: palato mole de frente ================= */
  function geoFrontal(Lv, sw) {
    var ya = 194 + 32 * Lv, u = 36 + 46 * Lv, ub = 9 + 5 * Lv, rb = 7 + 5.5 * Lv, cx = 235;
    var B = { x: 110 + 8 * Lv, y: 322 }, c1 = { x: 112 + 18 * Lv, y: 238 + 20 * Lv }, c2 = { x: 158 + 12 * Lv, y: ya - 36 + 30 * Lv };
    var m = function (x) { return 470 - x; };
    var yt = ya + u - rb, ux = cx + sw;
    var uvula = " C" + f1(cx + ub * .45) + "," + f1(ya + u * .3) + " " + f1(ux + rb * 1.1) + "," + f1(ya + u - rb * 2.2) + " " + f1(ux + rb) + "," + f1(yt) +
      " A" + f1(rb) + "," + f1(rb) + " 0 0 1 " + f1(ux - rb) + "," + f1(yt) +
      " C" + f1(ux - rb * 1.1) + "," + f1(ya + u - rb * 2.2) + " " + f1(cx - ub * .45) + "," + f1(ya + u * .3) + " " + f1(cx - ub) + "," + f1(ya);
    function corpo(topo, yb) {
      return topo + " C392,214 384,286 372," + yb + " L" + f1(m(B.x)) + "," + yb +
        " C" + f1(m(c1.x)) + "," + f1(c1.y) + " " + f1(m(c2.x)) + "," + f1(c2.y) + " " + f1(cx + ub) + "," + f1(ya) + uvula +
        " C" + f1(c2.x) + "," + f1(c2.y) + " " + f1(c1.x) + "," + f1(c1.y) + " " + f1(B.x) + "," + yb + " L98," + yb + " C86,286 78,214 84,166 Z";
    }
    var d = corpo("M84,166 Q235,124 386,166", 322);
    var zona = corpo("M80,171 C130,148 180,139 235,139 C290,139 340,148 390,171 L386,166", 316);
    var sombra = "M" + f1(B.x + 2) + ",318 C" + f1(c1.x + 2) + "," + f1(c1.y) + " " + f1(c2.x + 2) + "," + f1(c2.y + 3) + " " + f1(cx - ub) + "," + f1(ya + 3) +
      " M" + f1(m(B.x + 2)) + ",318 C" + f1(m(c1.x + 2)) + "," + f1(c1.y) + " " + f1(m(c2.x + 2)) + "," + f1(c2.y + 3) + " " + f1(cx + ub) + "," + f1(ya + 3);
    var brilho = "M120,176 C170,160 210,156 235,156 C260,156 300,160 350,176 M" + f1(ux - rb * .3) + "," + f1(ya + 8) + " L" + f1(ux - rb * .45) + "," + f1(yt - 2);
    var pe = "M" + f1(cx - 46 - 8 * Lv) + "," + f1(ya - 12) + " C" + f1(170 - 6 * Lv) + "," + f1(ya + 8) + " 156,270 150,336 L168,336 C170,282 " + f1(180 - 4 * Lv) + "," + f1(ya + 22) + " " + f1(cx - 36) + "," + f1(ya - 4) + " Z";
    var pd = pe.replace(/(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/g, function (s, x, a, y) { return f1(470 - +x) + "," + y; });
    var uvOut = "M" + f1(cx + ub) + "," + f1(ya) + uvula;
    return { uvOut: uvOut, d: d, zona: zona, sombra: sombra, brilho: brilho, pe: pe, pd: pd, ya: ya, u: u, uvTip: { x: ux, y: ya + u } };
  }
  var geoAtual = null;
  function desenhaFrontal(Lv, sw) {
    var g = geoFrontal(Lv, sw || 0); geoAtual = g;
    el.palF.setAttribute("d", g.d); el.uvula.setAttribute("d", g.uvOut); el.palFSombra.setAttribute("d", g.sombra); el.palFBrilho.setAttribute("d", g.brilho);
    el.pilE.setAttribute("d", g.pe); el.pilD.setAttribute("d", g.pd);
    var ay = 272 + 6 * Lv; el.amigE.setAttribute("cx", 160); el.amigE.setAttribute("cy", ay); el.amigD.setAttribute("cx", 310); el.amigD.setAttribute("cy", ay);
    // tecido mais firme: um pouco menos avermelhado e com mais brilho
    el.palF.style.filter = "saturate(" + f1(.82 + .3 * Lv) + ") brightness(" + f1(1.06 - .08 * Lv) + ")";
    el.palFBrilho.setAttribute("stroke-opacity", f1(.25 + .4 * (1 - Lv)));
    return g;
  }
  function geraBoca() {
    var g = $("#dentes-sup"), i, th, x, y, w;
    for (i = -7; i <= 7; i++) {
      if (i === 0) continue; var k = (i < 0 ? i + .5 : i - .5);
      th = k * .155; x = 235 + 186 * Math.sin(th); y = 236 - 168 * Math.cos(th) + 3;
      w = Math.abs(k) < 1 ? 30 : Math.abs(k) < 2 ? 25 : Math.abs(k) < 3 ? 22 : 24; var h = Math.abs(k) < 2 ? 30 : 24;
      var r = document.createElementNS(NS, "path");
      r.setAttribute("d", "M" + (-w / 2) + ",-6 L" + (w / 2) + ",-6 L" + (w / 2 - 1) + "," + (h - 8) + " Q" + (w / 2 - 2) + "," + h + " 0," + h + " Q" + (-w / 2 + 2) + "," + h + " " + (-w / 2 + 1) + "," + (h - 8) + " Z");
      r.setAttribute("fill", "url(#g-dente)"); r.setAttribute("stroke", "#d9ccb2"); r.setAttribute("stroke-width", ".8");
      r.setAttribute("transform", "translate(" + f1(x) + "," + f1(y) + ") rotate(" + f1(th * 57.3 * .9) + ")"); g.appendChild(r);
    }
    g = $("#dentes-inf");
    for (i = -4; i <= 4; i++) {
      if (i === 0) continue; k = (i < 0 ? i + .5 : i - .5); th = k * .15; x = 235 + 176 * Math.sin(th); y = 236 + 160 * Math.cos(th) - 2; w = Math.abs(k) < 2 ? 21 : 23;
      r = document.createElementNS(NS, "path"); r.setAttribute("d", "M" + (-w / 2) + ",8 L" + (-w / 2 + 1) + ",-10 Q0,-18 " + (w / 2 - 1) + ",-10 L" + (w / 2) + ",8 Z");
      r.setAttribute("fill", "url(#g-dente)"); r.setAttribute("stroke", "#d9ccb2"); r.setAttribute("stroke-width", ".8");
      r.setAttribute("transform", "translate(" + f1(x) + "," + f1(y) + ") rotate(" + f1(-th * 57.3 * .9) + ")"); g.appendChild(r);
    }
    g = $("#rugas");
    [[100, 52, 10], [116, 70, 12], [131, 84, 10]].forEach(function (q) {
      [-1, 1].forEach(function (s) { var p = document.createElementNS(NS, "path"); var x0 = 235 + s * 8, x1 = 235 + s * q[1];
        p.setAttribute("d", "M" + x0 + "," + q[0] + " C" + (235 + s * q[1] * .4) + "," + (q[0] - q[2]) + " " + (235 + s * q[1] * .7) + "," + (q[0] + q[2] * .6) + " " + x1 + "," + (q[0] - 2)); g.appendChild(p); });
    });
    g = $("#papilas"); semente = 99;
    for (i = 0; i < 70; i++) { x = 70 + rnd() * 330; y = 318 + rnd() * 80; if (Math.abs(x - 235) < 6) continue; var c = document.createElementNS(NS, "circle"); c.setAttribute("cx", f1(x)); c.setAttribute("cy", f1(y)); c.setAttribute("r", f1(.8 + rnd() * 1.2)); g.appendChild(c); }
  }

  /* ---- legendas ---- */
  function legenda(g, ax, ay, tx, ty, txt, ancora) {
    var p = document.createElementNS(NS, "path"); p.setAttribute("d", "M" + f1(ax) + "," + f1(ay) + " L" + f1(tx) + "," + f1(ty + (ty > ay ? -10 : 4))); g.appendChild(p);
    var c = document.createElementNS(NS, "circle"); c.setAttribute("cx", f1(ax)); c.setAttribute("cy", f1(ay)); c.setAttribute("r", 2.6); g.appendChild(c);
    var t = document.createElementNS(NS, "text"); t.setAttribute("x", f1(tx)); t.setAttribute("y", f1(ty)); t.setAttribute("text-anchor", ancora || "middle"); t.textContent = txt; g.appendChild(t);
  }
  function montaLegendas() {
    el.legNoite.textContent = ""; el.legBoca.textContent = "";
    var A = function (x, y) { return local2cena(x, y); }, q;
    q = A(185, 131); legenda(el.legNoite, q.x, q.y, 132, 196, "Cavidade nasal");
    q = A(178, 165); legenda(el.legNoite, q.x, q.y, 60, 236, "Palato duro", "start");
    var g = palatoSagital(L, 0); q = A(g.meio.x, g.meio.y); legenda(el.legNoite, q.x, q.y, 150, 352, "Palato mole");
    q = A(g.ponta.x, g.ponta.y); legenda(el.legNoite, q.x, q.y, 222, 366, "Úvula");
    q = A(165, 222); legenda(el.legNoite, q.x, q.y, 262, 196, "Língua");
    q = A(96, 262); legenda(el.legNoite, q.x, q.y, 292, 380, "Faringe");
    q = A(110, 248); legenda(el.legNoite, q.x, q.y, 268, 246, "Epiglote", "start");
    var f = geoAtual || geoFrontal(L, 0);
    legenda(el.legBoca, 235, 110, 235, 128, "Palato duro");
    legenda(el.legBoca, 320, 178, 360, 132, "Palato mole");
    legenda(el.legBoca, f.uvTip.x, f.uvTip.y - 4, 235, Math.min(300, f.uvTip.y + 18), "Úvula");
    legenda(el.legBoca, 104, 270, 72, 214, "Pilar", "start");
    legenda(el.legBoca, 160, 278, 128, 300, "Amígdala");
    legenda(el.legBoca, 300, 352, 330, 376, "Língua");
    legenda(el.legBoca, 270, 240, 300, 262, "Faringe", "start");
  }
  function mostraLegendas() {
    montaLegendas();
    el.legNoite.classList.toggle("ativo", legOn && vista === "noite"); el.legBoca.classList.toggle("ativo", legOn && vista === "boca");
    el.legendas.setAttribute("aria-pressed", legOn);
  }

  /* ---- mapa de calor e cobertura ---- */
  var CEL = 8, R = 18, DOSE = .8, CALOR = .1, TAU = 850;
  var mapa = null; // {cel:[{x,y,d,h}], nx, ny, x0, y0, path2d, img}
  function montaMapa(g) {
    var p2 = new Path2D(g.zona), cv = document.createElement("canvas"); cv.width = 470; cv.height = 440;
    var c = cv.getContext("2d"), cels = [], x0 = 70, y0 = 130, nx = Math.ceil(330 / CEL), ny = Math.ceil(200 / CEL), grade = [];
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var x = x0 + i * CEL + CEL / 2, y = y0 + j * CEL + CEL / 2, dentro = c.isPointInPath(p2, x, y);
      var cel = dentro ? { x: x, y: y, d: 0, h: 0, i: i, j: j } : null; grade.push(cel); if (cel) cels.push(cel);
    }
    var img = document.createElement("canvas"); img.width = nx; img.height = ny;
    mapa = { cel: cels, grade: grade, nx: nx, ny: ny, x0: x0, y0: y0, p2: p2, img: img, ictx: img.getContext("2d"), alfa: 1, cob: 0 };
    el.zona.setAttribute("d", g.zona); el.hachura.setAttribute("d", g.zona);
  }
  var calor = { ctx: null, w: 0, h: 0, dpr: 1 };
  function tamCalor() {
    var r = cena.getBoundingClientRect(); calor.dpr = Math.min(2, window.devicePixelRatio || 1); calor.w = r.width; calor.h = r.height;
    el.calor.width = Math.max(1, r.width * calor.dpr); el.calor.height = Math.max(1, r.height * calor.dpr); calor.ctx = el.calor.getContext("2d");
  }
  function desenhaCalor() {
    if (!calor.ctx) tamCalor(); var c = calor.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.calor.width, el.calor.height);
    if (!mapa || vista !== "boca") return;
    var im = mapa.ictx.createImageData(mapa.nx, mapa.ny), dd = im.data;
    mapa.cel.forEach(function (q) {
      var k = (q.j * mapa.nx + q.i) * 4, d = Math.min(q.d, 1), h = Math.min(q.h, 1.2);
      var r = 255, gg = Math.round(lerp(200, 150, d) - 90 * Math.min(h, 1)), b = Math.round(lerp(120, 60, d) - 40 * Math.min(h, 1));
      dd[k] = r; dd[k + 1] = Math.max(40, gg); dd[k + 2] = Math.max(20, b); dd[k + 3] = Math.round(255 * clamp(d * .5 + (q.d >= 1 ? .08 : 0) + h * .4, 0, .85));
    });
    mapa.ictx.putImageData(im, 0, 0);
    var esc = calor.w / 470 * calor.dpr; c.setTransform(esc, 0, 0, esc, 0, 0);
    c.save(); c.clip(mapa.p2); c.globalAlpha = mapa.alfa; c.imageSmoothingEnabled = true;
    c.drawImage(mapa.img, mapa.x0, mapa.y0, mapa.nx * CEL, mapa.ny * CEL); c.restore();
  }
  function aplicaPulso(p) {
    var i0 = Math.floor((p.x - R - mapa.x0) / CEL), i1 = Math.floor((p.x + R - mapa.x0) / CEL), j0 = Math.floor((p.y - R - mapa.y0) / CEL), j1 = Math.floor((p.y + R - mapa.y0) / CEL);
    for (var j = Math.max(0, j0); j <= Math.min(mapa.ny - 1, j1); j++) for (var i = Math.max(0, i0); i <= Math.min(mapa.nx - 1, i1); i++) {
      var q = mapa.grade[j * mapa.nx + i]; if (!q) continue; var d = Math.hypot(q.x - p.x, q.y - p.y); if (d > R) continue;
      var w = 1 - (d / R) * (d / R); q.d += DOSE * w; q.h += CALOR * w;
    }
  }
  function tempEm(p) {
    var m = 0; mapa.cel.forEach(function (q) { if (Math.abs(q.x - p.x) < 11 && Math.abs(q.y - p.y) < 11 && q.h > m) m = q.h; }); return m;
  }
  function cobertura() { var n = 0; mapa.cel.forEach(function (q) { if (q.d >= 1) n++; }); return mapa.cel.length ? n / mapa.cel.length : 1; }

  /* ---- laser ---- */
  var laser = { ativo: false, auto: false, alvo: { x: 300, y: 230 }, ultPos: null, ultPulso: 0, ultSom: 0, pausa: false, temp: 0, avisou: false, n: 0, id: null };
  var flashes = [];
  function posPeca(p) { el.peca.setAttribute("transform", "translate(" + f1(p.x) + "," + f1(p.y) + ")"); }
  function emitePulso(p, now) {
    aplicaPulso(p); laser.n++;
    if (now - laser.ultSom > 55) { laser.ultSom = now; Som.toca("pulso", laser.auto ? .8 : 1); }
    if (laser.n % 6 === 0) vibra(4);
    if (!reduz() && flashes.length < 10) {
      var c = document.createElementNS(NS, "circle"); c.setAttribute("cx", f1(p.x)); c.setAttribute("cy", f1(p.y)); c.setAttribute("fill", "url(#g-mira)"); el.pulsos.appendChild(c);
      flashes.push({ c: c, t0: now });
    }
    el.feixe.setAttribute("opacity", 1); clearTimeout(emitePulso.t); emitePulso.t = setTimeout(function () { el.feixe.setAttribute("opacity", 0); }, 40);
  }
  function quadroBoca(now, dt) {
    var sw = reduz() ? 0 : Math.sin(now / 1000 * 1.3) * 1.6 * L;
    if (estado !== "contrai") desenhaFrontal(L, sw);
    if (!mapa) return;
    var dec = Math.exp(-dt / TAU); mapa.cel.forEach(function (q) { q.h *= dec; });
    if (estado === "consulta" && laser.ativo && !ocupado) {
      var p = laser.alvo;
      if (!laser.pausa) {
        if (!laser.ultPos) { laser.ultPos = { x: p.x, y: p.y }; emitePulso(p, now); laser.ultPulso = now; }
        var dx = p.x - laser.ultPos.x, dy = p.y - laser.ultPos.y, dist = Math.hypot(dx, dy), passo = laser.auto ? 9 : 14;
        if (dist >= passo) {
          var n = Math.min(laser.auto ? 12 : 4, Math.floor(dist / passo));
          for (var k = 1; k <= n; k++) emitePulso({ x: laser.ultPos.x + dx * k / n, y: laser.ultPos.y + dy * k / n }, now);
          laser.ultPos = { x: p.x, y: p.y }; laser.ultPulso = now;
        } else if (!laser.auto && now - laser.ultPulso >= 70) { emitePulso(p, now); laser.ultPulso = now; laser.ultPos = { x: p.x, y: p.y }; }
      }
      laser.temp = laser.temp * .8 + tempEm(p) * .2;
      if (!laser.pausa && laser.temp >= 1) { laser.pausa = true; el.peca.classList.add("pausa"); Som.toca("alerta"); vibra([25, 50, 25]); dica("pausa", true); Som.paraZumbido(); }
      else if (laser.pausa && laser.temp < .5) { laser.pausa = false; el.peca.classList.remove("pausa"); dica("consulta"); if (laser.ativo) Som.iniciaZumbido(); }
      if (!laser.pausa && !laser.avisou && laser.temp > .7) { laser.avisou = true; dica("quente", true); Som.toca("alerta"); el.peca.classList.add("quente"); }
      if (laser.avisou && laser.temp < .4) { laser.avisou = false; el.peca.classList.remove("quente"); if (!laser.pausa) dica("consulta"); }
      var cob = cobertura(); mapa.cob = cob;
      if (cob >= .9 && !laser.auto) completaSessao();
    } else laser.temp *= .9;
    var tv = clamp(laser.temp, 0, 1.1), pc = Math.round(Math.min(tv, 1) * 100);
    el.tempI.style.width = Math.max(4, pc) + "%"; el.tempI.style.setProperty("--temp-w", (100 / Math.max(.04, Math.min(tv, 1))) + "%");
    var tt = laser.pausa ? "Pausa: esfriando" : tv > .7 ? "Quente: mova!" : tv > .35 ? "Morno" : "Ideal"; if (el.tempTxt.textContent !== tt) el.tempTxt.textContent = tt;
    var cp = Math.round(Math.min(1, (mapa.cob || 0) / .9) * 100); el.areaI.style.width = cp + "%"; el.areaTxt.textContent = cp + "%"; el.areaBarra.setAttribute("aria-valuenow", cp);
    desenhaCalor();
  }

  /* ================= laço principal ================= */
  var tAnt = performance.now();
  function laco(now) {
    var dt = Math.min(64, now - tAnt); tAnt = now;
    if (vista === "noite") quadroNoite(now, dt); else quadroBoca(now, dt);
    for (var i = flashes.length - 1; i >= 0; i--) {
      var f = flashes[i], t = (now - f.t0) / 260; if (t >= 1) { f.c.remove(); flashes.splice(i, 1); continue; }
      f.c.setAttribute("r", f1(4 + 12 * easeOut(t))); f.c.setAttribute("opacity", f1(.9 * (1 - t)));
    }
    atualizaOnda(now);
    requestAnimationFrame(laco);
  }

  /* ================= fluxo ================= */
  var tAuto = 0;
  function irPara(novo) {
    estado = novo; jogo.dataset.estado = novo; clearTimeout(tAuto);
    // passos passivos andam sozinhos: o toque (ou o botão) só adianta
    if (novo === "visto") tAuto = setTimeout(function () { if (estado === "visto" && !ocupado) vaiConsultorio(); }, reduz() ? 1800 : 3200);
    if (novo === "noite" && sessao < 3) tAuto = setTimeout(function () { if (estado === "noite" && !ocupado) proximaSessao(); }, reduz() ? 2200 : 4200);
    jogo.classList.toggle("mostra-palato", novo === "palato");
    if (novo === "palato") { passoVisual(1); dica("palato"); }
    if (novo === "visto") { passoVisual(1); dica("visto"); }
    if (novo === "consulta") { passoVisual(2); dica("consulta"); }
    if (novo === "noite") { passoVisual(sessao >= 3 ? 3 : 2); dica("noite" + sessao); }
    if (novo === "fim") { passoVisual(4); dica("fim"); }
    sessoesVisual(); rotuloAcao(); medidores();
  }
  function trocaVista(v, dur, meio) {
    var de = v === "boca" ? el.vNoite : el.vBoca, para = v === "boca" ? el.vBoca : el.vNoite;
    dur = reduz() ? 120 : (dur || 600);
    anima(dur / 2, function (t) { de.setAttribute("opacity", 1 - t); }, function () {
      de.style.display = "none"; vista = v; jogo.dataset.vista = v; para.style.display = ""; if (meio) meio();
      medidores(); mostraLegendas();
      anima(dur / 2, function (t) { para.setAttribute("opacity", t); });
    });
  }
  function mostraPalato() {
    if (estado !== "palato" || ocupado) return;
    Som.toca("clique"); vibra(10);
    selo("Palato mole flácido: vibra com o ar e faz o ronco", 4200);
    jogo.classList.remove("mostra-palato");
    var c = $("#realce-palato"); c.style.opacity = 1; setTimeout(function () { c.style.opacity = ""; }, 2400);
    irPara("visto");
  }
  function vaiConsultorio() {
    if (ocupado) return; ocupado = true; rotuloAcao(); Som.toca("clique");
    selo("No consultório · Sessão " + (sessao + 1) + " de 3", 2600);
    trocaVista("boca", 700, function () {
      desenhaFrontal(L, 0); montaMapa(geoAtual); laser.temp = 0; laser.pausa = false; laser.avisou = false; laser.ultPos = null;
      el.peca.classList.remove("pausa", "quente"); laser.alvo = { x: 330, y: 235 }; posPeca(laser.alvo); el.peca.setAttribute("opacity", 1);
      ocupado = false; irPara("consulta");
    });
  }
  function completaSessao() {
    if (estado !== "consulta") return;
    laser.ativo = false; laser.auto = false; Som.paraZumbido(); el.peca.setAttribute("opacity", 0);
    sessao++; ocupado = true; irPara("contrai"); dica("feita"); sessoesVisual();
    Som.toca("sessao"); vibra([15, 40, 15]);
    var L0 = L, L1 = LS[sessao], r = reduz();
    setTimeout(function () {
      Som.toca("contrai", r ? .4 : 1.4); selo("O tecido se retrai e fica mais firme (simulação)", 2600);
      anima(r ? 300 : 1500, function (t) { var e = easeInOut(t); L = lerp(L0, L1, e); desenhaFrontal(L, 0); if (mapa) mapa.alfa = 1 - t; },
        function () { setTimeout(calendario, r ? 200 : 700); });
    }, r ? 150 : 600);
  }
  function calendario() {
    irPara("calendario");
    el.calDias.textContent = ""; var ini = 3, dias = [], ult = sessao < 3 ? 21 : 28;
    for (var i = 0; i < 35; i++) {
      var x = (i % 7) * 31 + 15, y = Math.floor(i / 7) * 36 + 18, g = document.createElementNS(NS, "g");
      if (i === ini || (sessao < 3 && i === ini + ult)) { var c = document.createElementNS(NS, "circle"); c.setAttribute("cx", x); c.setAttribute("cy", y - 4); c.setAttribute("r", 12); c.setAttribute("class", "cal-sessao"); g.appendChild(c); }
      var t = document.createElementNS(NS, "text"); t.setAttribute("x", x); t.setAttribute("y", y); t.setAttribute("text-anchor", "middle"); t.setAttribute("class", "cal-dia"); t.textContent = i + 1; g.appendChild(t);
      el.calDias.appendChild(g); dias.push({ x: x, y: y, g: g });
    }
    el.calTitulo.textContent = sessao < 3 ? "Algumas semanas depois…" : "Semanas depois da 3ª sessão…";
    el.calSub.textContent = "Sessão " + sessao + " de 3 concluída";
    el.cal.style.display = ""; var r = reduz(), dur = r ? 400 : 2100, feitos = 0;
    anima(r ? 50 : 300, function (t) { el.cal.setAttribute("opacity", t); });
    Som.toca("folha");
    anima(dur, function (t) {
      var alvo = Math.floor(t * ult);
      while (feitos < alvo) {
        feitos++; var d = dias[ini + feitos]; if (!d) continue;
        var l = document.createElementNS(NS, "path"); l.setAttribute("d", "M" + (d.x - 7) + "," + (d.y - 11) + " L" + (d.x + 7) + "," + (d.y + 3) + " M" + (d.x + 7) + "," + (d.y - 11) + " L" + (d.x - 7) + "," + (d.y + 3));
        l.setAttribute("class", "cal-x"); d.g.appendChild(l);
        if (feitos % 7 === 0) Som.toca("folha");
      }
    }, function () {
      setTimeout(function () {
        trocaVista("noite", 10, function () {});
        resp.t0 = performance.now() - periodo() * 1000 * .02; resp.ciclo = -1;
        anima(r ? 50 : 450, function (t) { el.cal.setAttribute("opacity", 1 - t); }, function () { el.cal.style.display = "none"; });
        parceiro(L); ocupado = false; irPara("noite");
        selo("À noite, depois da sessão " + sessao + " (simulação)", 3200);
        if (sessao >= 3) finalTranquilo();
      }, r ? 100 : 500);
    });
  }
  function finalTranquilo() { // passivo: a respiração calma toca sozinha e o final aparece sem novo toque
    ocupado = true; rotuloAcao();
    var r = reduz(), espera = r ? 2200 : periodo() * 1000 * 1.15;
    setTimeout(function () {
      irPara("fim"); vibra(12);
      el.tcharam.classList.remove("ativo"); void el.tcharam.offsetWidth; el.tcharam.classList.add("ativo");
      brilho();
      setTimeout(function () {
        ocupado = false; el.final.hidden = false; var c = el.final.querySelector(".cartao-final"); c.focus({ preventScroll: true }); avisaAltura();
      }, r ? 1500 : 2900);
    }, espera);
  }
  function proximaSessao() { if (estado === "noite" && !ocupado && sessao < 3) vaiConsultorio(); }

  function autoLaser() { // alternativa por teclado: varredura automática da área marcada
    if (estado !== "consulta" || ocupado || !mapa) return;
    var pts = [], y, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    mapa.cel.forEach(function (q) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    var lin = 0;
    for (y = y0; y <= y1 + 1; y += 15, lin++) {
      var linha = mapa.cel.filter(function (q) { return Math.abs(q.y - y) < CEL; });
      if (!linha.length) continue; var a = Math.min.apply(null, linha.map(function (q) { return q.x; })), b = Math.max.apply(null, linha.map(function (q) { return q.x; }));
      if (lin % 2) pts.push({ x: b, y: y }, { x: a, y: y }); else pts.push({ x: a, y: y }, { x: b, y: y });
    }
    var tot = 0, seg = []; for (var i = 1; i < pts.length; i++) { var d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); tot += d; }
    laser.auto = true; laser.ativo = true; laser.ultPos = null; Som.iniciaZumbido(); el.peca.setAttribute("opacity", 1);
    ocupado = false; el.acao.disabled = true;
    var dur = reduz() ? 900 : 5200;
    anima(dur, function (t) {
      if (estado !== "consulta") return;
      var alvo = t * tot, k = 0; while (k < seg.length - 1 && alvo > seg[k]) { alvo -= seg[k]; k++; }
      var u = seg[k] ? clamp(alvo / seg[k], 0, 1) : 1; laser.alvo = { x: lerp(pts[k].x, pts[k + 1].x, u), y: lerp(pts[k].y, pts[k + 1].y, u) }; posPeca(laser.alvo);
      laser.pausa = false; mapa.cel.forEach(function (q) { q.h = Math.min(q.h, .6); });
    }, function () {
      if (estado !== "consulta") return;
      mapa.cel.forEach(function (q) { if (q.d < 1) q.d = 1; }); mapa.cob = 1; laser.auto = false; completaSessao();
    });
  }

  /* ================= ponteiro ================= */
  var OFF_TOQUE = { x: -26, y: -44 };
  function alvoDe(e) { var p = svgPt(e); if (e.pointerType === "touch" || e.pointerType === "pen") { p = { x: p.x + OFF_TOQUE.x, y: p.y + OFF_TOQUE.y }; } return { x: clamp(p.x, 20, 450), y: clamp(p.y, 40, 420) }; }
  cena.addEventListener("pointerdown", function (e) {
    if (e.target.closest && e.target.closest("button, .sobreposto")) return;
    Som.liga(); var p = svgPt(e);
    if (estado === "palato") {
      var c = local2cena(118, 194);
      if (Math.hypot(p.x - c.x, p.y - c.y) < 46) mostraPalato(); else { dica("palatoErro", true); vibra(6); }
      e.preventDefault(); return;
    }
    if (estado === "visto") { vaiConsultorio(); e.preventDefault(); return; }
    if (estado === "noite") { proximaSessao(); e.preventDefault(); return; }
    if (estado === "consulta" && !ocupado && !laser.auto) {
      try { cena.setPointerCapture(e.pointerId); } catch (x) {}
      laser.id = e.pointerId; laser.ativo = true; laser.alvo = alvoDe(e); laser.ultPos = null; posPeca(laser.alvo); el.peca.setAttribute("opacity", 1);
      if (!laser.pausa) Som.iniciaZumbido(); vibra(6); e.preventDefault();
    }
  });
  cena.addEventListener("pointermove", function (e) {
    if (estado !== "consulta" || laser.auto) return;
    if (laser.ativo && e.pointerId !== laser.id) return;
    laser.alvo = alvoDe(e); posPeca(laser.alvo);
    if (laser.ativo) e.preventDefault();
  });
  function soltaLaser(e) { if (!laser.ativo || laser.auto || (e && e.pointerId !== laser.id)) return; laser.ativo = false; laser.ultPos = null; Som.paraZumbido(); }
  cena.addEventListener("pointerup", soltaLaser); cena.addEventListener("pointercancel", soltaLaser);
  cena.addEventListener("touchmove", function (e) { if (estado !== "inicio") e.preventDefault(); }, { passive: false });

  el.acao.addEventListener("click", function () {
    Som.liga(); if (ocupado) return;
    if (estado === "palato") mostraPalato();
    else if (estado === "visto") vaiConsultorio();
    else if (estado === "consulta") autoLaser();
    else if (estado === "noite") proximaSessao();
  });
  el.legendas.addEventListener("click", function () { Som.liga(); Som.toca("clique"); legOn = !legOn; mostraLegendas(); });
  el.som.setAttribute("aria-pressed", Som.mudo); el.som.setAttribute("aria-label", Som.mudo ? "Ligar o som" : "Desligar o som");
  el.som.addEventListener("click", function () { Som.liga(); var m = Som.alterna(); el.som.setAttribute("aria-pressed", m); el.som.setAttribute("aria-label", m ? "Ligar o som" : "Desligar o som"); });
  el.comecar.addEventListener("click", function () {
    Som.liga(); Som.toca("clique"); el.inicio.hidden = true; resp.t0 = performance.now() - periodo() * 1000 * .9; resp.ciclo = -1;
    irPara("palato"); el.acao.focus({ preventScroll: true });
  });
  function reinicia() {
    laser.ativo = false; laser.auto = false; Som.paraZumbido(); ocupado = false; sessao = 0; L = 1; mapa = null;
    el.final.hidden = true; el.tcharam.classList.remove("ativo"); el.peca.setAttribute("opacity", 0); el.cal.style.display = "none"; el.cal.setAttribute("opacity", 0);
    el.vBoca.style.display = "none"; el.vBoca.setAttribute("opacity", 0); el.vNoite.style.display = ""; el.vNoite.setAttribute("opacity", 1);
    vista = "noite"; jogo.dataset.vista = "noite"; parceiro(L); desenhaFrontal(L, 0); mostraLegendas();
    resp.t0 = performance.now() - periodo() * 1000 * .9; resp.ciclo = -1; irPara("palato");
  }
  el.reiniciar.addEventListener("click", function () { Som.liga(); el.inicio.hidden = true; reinicia(); });
  el.denovo.addEventListener("click", function () { reinicia(); el.acao.focus({ preventScroll: true }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !el.final.hidden) el.denovo.focus(); });

  /* ---------------- efeito final: brilhos suaves ---------------- */
  function brilho() {
    var cv = el.confete, r = cena.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr; var cx = cv.getContext("2d"); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = reduz() ? 0 : 46, pecas = []; if (!n) return;
    for (var i = 0; i < n; i++) pecas.push({ x: Math.random() * r.width, y: r.height * (.25 + Math.random() * .7), vy: -(.25 + Math.random() * .6), r: 1 + Math.random() * 2.4, f: Math.random() * 6, cor: i % 3 ? "255,226,170" : "191,234,255" });
    var t0 = performance.now();
    (function q(now) {
      var t = (now - t0) / 3600; cx.clearRect(0, 0, r.width, r.height);
      pecas.forEach(function (p) { p.y += p.vy; var a = Math.sin(t * Math.PI) * (.5 + .5 * Math.sin(now / 300 + p.f));
        cx.fillStyle = "rgba(" + p.cor + "," + a.toFixed(3) + ")"; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); });
      if (t < 1) requestAnimationFrame(q); else cx.clearRect(0, 0, r.width, r.height);
    })(t0);
  }

  /* ---------------- incorporação (iframe) ---------------- */
  function avisaAltura() { if (window.parent !== window) try { window.parent.postMessage({ tipo: "jogo-nightlase:altura", altura: document.documentElement.scrollHeight }, "*"); } catch (e) {} }
  window.addEventListener("resize", function () { avisaAltura(); tamCalor(); tamOnda(); }); window.addEventListener("load", avisaAltura);

  /* estado inicial */
  geraBoca(); criaParticulas(); desenhaFrontal(L, 0); parceiro(L); medidores(); passoVisual(0); rotuloAcao(); mostraLegendas();
  requestAnimationFrame(laco);

  window.JOGO_NIGHTLASE = {
    estado: function () { return estado; }, ocupado: function () { return ocupado; }, sessao: function () { return sessao; },
    L: function () { return L; }, cobertura: function () { return mapa ? mapa.cob || 0 : 0; }, temp: function () { return laser.temp; }, pausa: function () { return laser.pausa; },
    tela: function (x, y) { var p = svg.createSVGPoint(); p.x = x; p.y = y; var q = p.matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y }; },
    palato: function () { return local2cena(118, 194); },
    // células ainda sem dose (para o teste varrer)
    faltando: function () { return mapa ? mapa.cel.filter(function (q) { return q.d < 1; }).map(function (q) { return { x: q.x, y: q.y }; }) : []; },
    caixa: function () { if (!mapa) return null; var a = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; mapa.cel.forEach(function (q) { a.x0 = Math.min(a.x0, q.x); a.x1 = Math.max(a.x1, q.x); a.y0 = Math.min(a.y0, q.y); a.y1 = Math.max(a.y1, q.y); }); return a; },
    linhas: function () { if (!mapa) return []; var m = {}; mapa.cel.forEach(function (q) { var k = q.y; if (!m[k]) m[k] = [q.x, q.x]; m[k][0] = Math.min(m[k][0], q.x); m[k][1] = Math.max(m[k][1], q.x); }); return Object.keys(m).map(function (k) { return { y: +k, a: m[k][0], b: m[k][1] }; }).sort(function (a, b) { return a.y - b.y; }); },
    OFF: OFF_TOQUE, log: Som.log
  };
})();
