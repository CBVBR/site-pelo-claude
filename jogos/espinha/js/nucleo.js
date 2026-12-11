/* Núcleo dos mini jogos (Dr. Crysthian de Brida Vieira, Otorrino) — sem bibliotecas externas.
   Cuida do que é igual em todos os jogos: tema, som (Web Audio que toca mesmo com o iPhone no silencioso),
   vibração, dicas com aria-live, passos, arrasto com resistência, efeitos, "tcharam", tela final e API de teste. */
(function (G) {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var params = new URLSearchParams(location.search), raiz = document.documentElement;
  if (params.get("tema") === "escuro" || params.get("tema") === "claro") raiz.setAttribute("data-tema", params.get("tema"));
  if (params.get("embed") === "1") raiz.classList.add("embed");
  var mmReduz = G.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var reduz = function () { return mmReduz.matches || params.get("movimento") === "reduzido"; };
  var iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || params.get("ios") === "1";
  var NS = "http://www.w3.org/2000/svg";
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var mola = function (t) { return 1 - Math.exp(-6 * t) * Math.cos(t * 14); };
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function distSeg(p, a, b) { var vx = b.x - a.x, vy = b.y - a.y, t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t); }
  function anima(dur, fn, fim) {
    var t0 = performance.now(), vivo = true;
    (function passo(now) { if (!vivo) return; var t = clamp((now - t0) / Math.max(1, dur), 0, 1); fn(t); if (t < 1) requestAnimationFrame(passo); else if (fim) fim(); })(t0);
    return { para: function () { vivo = false; } };
  }
  function svgPt(svg, e) { var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; }
  function tela(svg, x, y) { var p = svg.createSVGPoint(); p.x = x; p.y = y; var q = p.matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y }; }
  function cria(tag, attrs, pai) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (pai) pai.appendChild(e); return e; }

  /* ---------------- som ----------------
     iPhone com a chave do silencioso ligada cala o Web Audio "puro". Para tocar mesmo assim:
     1) navigator.audioSession.type = "playback" (Safari 17+);
     2) o som do AudioContext vai para um MediaStreamAudioDestinationNode, ligado a um <audio> HTML (audio.srcObject),
        que o iOS trata como mídia (toca no silencioso);
     3) tudo é ligado no primeiro toque/clique (resume + play). */
  function criaSom(chave, sons) {
    var L = G.SONS_BASE, ctx = null, bus = null, mudo = false, audioEl = null, log = [], ativos = {};
    try { mudo = localStorage.getItem("jogo-" + chave + "-mudo") === "1"; } catch (e) {}
    function sessao() { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {} }
    function liga() {
      sessao();
      if (!ctx) {
        var AC = G.AudioContext || G.webkitAudioContext; if (!AC || !L) return null;
        try { ctx = new AC({ latencyHint: "interactive" }); } catch (e) { ctx = new AC(); }
        var destino = ctx.destination;
        if (iOS && ctx.createMediaStreamDestination && "srcObject" in HTMLMediaElement.prototype) {
          try {
            var msd = ctx.createMediaStreamDestination();
            audioEl = document.createElement("audio"); audioEl.setAttribute("playsinline", ""); audioEl.setAttribute("x-webkit-airplay", "deny");
            audioEl.autoplay = true; audioEl.srcObject = msd.stream; destino = msd;
          } catch (e) { audioEl = null; destino = ctx.destination; }
        }
        bus = L.criaBus(ctx, destino); bus.master.gain.value = mudo ? 0 : .95;
        var um = ctx.createBufferSource(); um.buffer = ctx.createBuffer(1, 1, 22050); um.connect(destino); um.start(0);
      }
      if (ctx.state !== "running") { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); }
      if (audioEl && audioEl.paused) { var p = audioEl.play(); if (p && p.catch) p.catch(function () {}); }
      return ctx;
    }
    function pronto() { return ctx && bus && !mudo; }
    function registra(k, n, a) { log.push({ k: k, n: n, t: performance.now(), a: a || [] }); }
    document.addEventListener("visibilitychange", function () {
      if (!ctx) return;
      if (document.hidden) { if (audioEl) audioEl.pause(); }
      else { if (ctx.state !== "running") ctx.resume(); if (audioEl && audioEl.paused) audioEl.play().catch(function () {}); }
    });
    ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { if (ctx) liga(); }, { capture: true, passive: true }); });
    var S = {
      liga: liga, log: log,
      get mudo() { return mudo; },
      toca: function (n) { var a = [].slice.call(arguments, 1); if (!pronto() || !sons[n]) return; registra("um", n, a); try { sons[n].apply(null, [bus, ctx.currentTime + .005].concat(a)); } catch (e) {} },
      inicia: function (n) { var a = [].slice.call(arguments, 1); if (!pronto() || !sons[n]) return; if (ativos[n]) S.para(n); registra("ini", n, a); try { ativos[n] = sons[n].apply(null, [bus, ctx.currentTime].concat(a)); } catch (e) {} },
      ajusta: function (n) { var a = [].slice.call(arguments, 1); if (!ativos[n]) return; registra("set", n, a); try { ativos[n].set.apply(null, [ctx.currentTime].concat(a)); } catch (e) {} },
      para: function (n) { if (!ativos[n]) return; registra("fim", n); try { ativos[n].stop(ctx.currentTime); } catch (e) {} delete ativos[n]; },
      paraTudo: function () { Object.keys(ativos).forEach(S.para); },
      ativo: function (n) { return !!ativos[n]; },
      alterna: function () {
        mudo = !mudo; try { localStorage.setItem("jogo-" + chave + "-mudo", mudo ? "1" : "0"); } catch (e) {}
        if (bus) bus.master.gain.setTargetAtTime(mudo ? 0 : .95, ctx.currentTime, .02);
        if (mudo) S.paraTudo(); return mudo;
      },
      renderiza: function (epochInicio, dur) {
        var base = performance.timeOrigin, ev = log.map(function (e) { return { k: e.k, n: e.n, a: e.a, t: (base + e.t - epochInicio) / 1000 }; });
        return L.renderiza(ev, dur, sons).then(function (buf) { var u = new Uint8Array(buf), s = "", k = 0x8000;
          for (var i = 0; i < u.length; i += k) s += String.fromCharCode.apply(null, u.subarray(i, i + k)); return btoa(s); });
      },
      viaAudioHTML: function () { return !!audioEl; }
    };
    return S;
  }

  // Vibração: navigator.vibrate (Android). No iPhone (iOS 18+), um <input type=checkbox switch> clicado gera um toque háptico leve.
  function vibra(p) {
    try {
      if (navigator.vibrate) { navigator.vibrate(p); return; }
      var h = $(".haptico"); if (iOS && h) { h.click(); if (Array.isArray(p) && p.length > 2) setTimeout(function () { h.click(); }, 90); }
    } catch (e) {}
  }

  /* ---------------- puxar com força ----------------
     O objeto "resiste": anda menos que o dedo (tensão exponencial), treme mais conforme a força sobe,
     o som de rangido acompanha; soltar cedo faz voltar como elástico; ao encher a barra, solta com "plop". */
  function puxador(o) {
    var st = null;
    function laco() {
      if (!st) return;
      var tens = (1 - Math.exp(-2.4 * st.prog)) / (1 - Math.exp(-2.4));
      o.mover(st.prog, tens, reduz() ? 0 : (o.tremor || 1.6) * st.prog * st.prog);
      if (o.som) o.Som.ajusta(o.som, st.prog, st.vel);
      st.vel *= .9; requestAnimationFrame(laco);
    }
    var P = {
      pega: function (p) { st = { p0: p, prog: 0, ult: p, t: performance.now(), vel: 0, marco: 0 }; if (o.som) o.Som.inicia(o.som, o.somBase || 1); vibra(8); laco(); },
      move: function (p) {
        if (!st) return; var U = o.dir;
        var d = (p.x - st.p0.x) * U.x + (p.y - st.p0.y) * U.y, now = performance.now(), dt = Math.max(1, now - st.t);
        var dd = Math.abs((p.x - st.ult.x) * U.x + (p.y - st.ult.y) * U.y);
        st.vel = st.vel * .6 + (dd / dt * 1000) * .4; st.ult = p; st.t = now;
        st.prog = clamp(d / o.dist, 0, 1);
        var m = Math.floor(st.prog * 5); if (m > st.marco) { st.marco = m; vibra(6); }
        if (o.forca) o.forca(st.prog);
        if (st.prog >= 1) P.solta(true);
      },
      solta: function (completo) {
        if (!st) return; var prog = st.prog; st = null; if (o.som) o.Som.para(o.som);
        var tens = (1 - Math.exp(-2.4 * prog)) / (1 - Math.exp(-2.4));
        if (o.forca) o.forca(completo ? 1 : 0);
        o.soltou(!!completo, prog, tens);
      },
      ativo: function () { return !!st; },
      prog: function () { return st ? st.prog : 0; },
      auto: function (dur, fim) { // teclado: puxa sozinho
        if (st) return; P.pega({ x: 0, y: 0 });
        anima(reduz() ? 300 : dur, function (t) { if (st) { st.prog = easeInOut(t) * .999; st.vel = 160; if (o.forca) o.forca(st.prog); } }, function () { if (st) { st.prog = 1; P.solta(true); } if (fim) fim(); });
      }
    };
    return P;
  }

  /* ---------------- efeitos ---------------- */
  function efeitos(camada) {
    function faisca(x, y, cor, n, r1, r2) {
      n = n || 6; r1 = r1 || 5; r2 = r2 || 13;
      var g = cria("g", {}, camada);
      for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2 + .3;
        cria("line", { x1: x + Math.cos(a) * r1, y1: y + Math.sin(a) * r1, x2: x + Math.cos(a) * r2, y2: y + Math.sin(a) * r2, stroke: cor, "stroke-width": 2, "stroke-linecap": "round" }, g); }
      anima(380, function (t) { g.setAttribute("opacity", 1 - t); g.setAttribute("transform", "translate(" + x + "," + y + ") scale(" + (1 + t * .8) + ") translate(" + -x + "," + -y + ")"); }, function () { g.remove(); });
    }
    function estouro(x, y, txt, cor, dx, dy) {
      cor = cor || "#2b9fe0"; var g = cria("g", {}, camada);
      var c = cria("circle", { cx: x, cy: y, fill: "none", stroke: "#7fd3ff", "stroke-width": 3 }, g);
      var tx = cria("text", { x: x + (dx == null ? 14 : dx), y: y + (dy == null ? 30 : dy), style: "font:700 22px/1 Georgia,serif;fill:" + cor + ";paint-order:stroke;stroke:#fff;stroke-width:4px" }, g); tx.textContent = txt || "plop!";
      faisca(x, y, "#7fd3ff");
      anima(700, function (t) { c.setAttribute("r", 4 + easeOut(t) * 34); c.setAttribute("opacity", 1 - t); tx.setAttribute("opacity", t < .6 ? 1 : 1 - (t - .6) / .4); tx.setAttribute("transform", "translate(0," + (-t * 14) + ")"); }, function () { g.remove(); });
    }
    function texto(x, y, txt, cor, dur) {
      var tx = cria("text", { x: x, y: y, "text-anchor": "middle", style: "font:700 18px/1 Georgia,serif;fill:" + (cor || "#2b9fe0") + ";paint-order:stroke;stroke:#fff;stroke-width:4px" }, camada); tx.textContent = txt;
      anima(dur || 900, function (t) { tx.setAttribute("opacity", t < .65 ? 1 : 1 - (t - .65) / .35); tx.setAttribute("transform", "translate(0," + (-t * 16) + ")"); }, function () { tx.remove(); });
    }
    return { faisca: faisca, estouro: estouro, texto: texto };
  }
  function confete(cv, cena) {
    var r = cena.getBoundingClientRect(), dpr = Math.min(2, G.devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr; var cx = cv.getContext("2d"); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cores = ["#7fd3ff", "#8ef0d0", "#cfe6e2", "#b9d7f0"], n = reduz() ? 0 : 46, pecas = [];
    for (var i = 0; i < n; i++) { var esq = i % 2 === 0;
      pecas.push({ x: esq ? -10 : r.width + 10, y: r.height * (.55 + Math.random() * .3), vx: (esq ? 1 : -1) * (2 + Math.random() * 4), vy: -(5 + Math.random() * 6), g: .14 + Math.random() * .06,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - .5) * .4, cor: cores[i % cores.length] }); }
    if (!n) return; var t0 = performance.now();
    (function laco(now) {
      cx.clearRect(0, 0, r.width, r.height); var vivo = false;
      pecas.forEach(function (p) { p.vy += p.g; p.vx *= .99; p.vy *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; if (p.y < r.height + 20) vivo = true;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, Math.cos(p.a * 2)); cx.fillStyle = p.cor; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore(); });
      if (vivo && now - t0 < 4500) requestAnimationFrame(laco); else cx.clearRect(0, 0, r.width, r.height);
    })(t0);
  }

  /* ---------------- jogo ---------------- */
  function jogo(cfg) {
    var raizJogo = $("#jogo"), cena = $("#cena"), svg = $("#svg");
    var el = { dica: $("#dica"), dicaT: $("#dica-titulo"), dicaX: $("#dica-texto"), som: $("#btn-som"), reiniciar: $("#btn-reiniciar"), comecar: $("#btn-comecar"),
      denovo: $("#btn-denovo"), inicio: $("#tela-inicio"), final: $("#tela-final"), acao: $("#btn-acao"), acaoTxt: $("#btn-acao-txt"),
      tcharam: $("#tcharam"), confete: $("#confete"), balao: $("#balao"), balaoTxt: $("#balao-txt"),
      forca: $("#medidor-forca"), forcaI: $("#forca-i"), forcaTxt: $("#forca-txt"), forcaBarra: $("#forca-barra"), forcaRot: $("#forca-rotulo") };
    var Som = criaSom(cfg.chave, cfg.sons);
    var J = {
      estado: "inicio", ocupado: false, el: el, svg: svg, cena: cena, raiz: raizJogo, Som: Som, reduz: reduz, iOS: iOS,
      fx: efeitos($("#fx")), anima: anima, clamp: clamp, lerp: lerp, easeOut: easeOut, easeInOut: easeInOut, mola: mola, dist: dist, distSeg: distSeg, cria: cria, vibra: vibra,
      pt: function (e) { return svgPt(svg, e); }, tela: function (x, y) { return tela(svg, x, y); },
      puxador: function (o) { o.Som = Som; if (!o.forca) o.forca = J.forca; return puxador(o); }
    };
    J.dica = function (chave, alerta) {
      var t = cfg.textos[chave] || [chave, ""]; el.dicaT.textContent = t[0]; el.dicaX.textContent = t[1];
      if (alerta) { el.dica.classList.remove("alerta"); void el.dica.offsetWidth; el.dica.classList.add("alerta"); }
    };
    J.fala = function (txt) { if (!el.balao) return; el.balaoTxt.textContent = txt; el.balao.classList.remove("troca"); void el.balao.getBoundingClientRect(); el.balao.classList.add("troca"); };
    J.passo = function (n) {
      document.querySelectorAll(".passos li").forEach(function (li) {
        var k = +li.dataset.passo; li.classList.toggle("atual", k === n); li.classList.toggle("feito", k < n);
        if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
    };
    J.forca = function (p) {
      if (!el.forcaI) return; var v = Math.round(p * 100); el.forcaI.style.width = v + "%"; el.forcaTxt.textContent = v + "%"; el.forcaBarra.setAttribute("aria-valuenow", v);
      el.forcaI.style.background = p > .85 ? "linear-gradient(90deg,#7fd3ff,#1f9d6b)" : "";
    };
    J.mostraForca = function (on, rotulo) { if (!el.forca) return; el.forca.hidden = !on; if (rotulo && el.forcaRot) { el.forcaRot.textContent = rotulo; el.forcaBarra.setAttribute("aria-label", rotulo); } if (on) J.forca(0); };
    J.rotulo = function () {
      var r = cfg.rotulos[J.estado]; el.acaoTxt.textContent = r || "Fazer o passo"; el.acao.disabled = !r; el.acao.setAttribute("aria-disabled", J.ocupado ? "true" : "false");
    };
    J.ir = function (novo) {
      J.estado = novo; raizJogo.dataset.estado = novo; if (cfg.aoEstado) cfg.aoEstado(novo); J.rotulo();
    };
    J.treme = function () { if (reduz()) return; cena.classList.remove("treme"); void cena.offsetWidth; cena.classList.add("treme"); };
    J.tcharam = function () {
      J.ir("fim"); J.ocupado = true; Som.toca("sucesso"); vibra([20, 60, 20]);
      el.tcharam.classList.remove("ativo"); void el.tcharam.offsetWidth; el.tcharam.classList.add("ativo");
      confete(el.confete, cena);
      setTimeout(function () { J.ocupado = false; el.final.hidden = false; $(".cartao-final", el.final).focus({ preventScroll: true }); avisaAltura(); }, reduz() ? 1500 : 2600);
    };
    function avisaAltura() { if (G.parent !== G) try { G.parent.postMessage({ tipo: "jogo-" + cfg.chave + ":altura", altura: document.documentElement.scrollHeight }, "*"); } catch (e) {} }
    G.addEventListener("resize", avisaAltura); G.addEventListener("load", avisaAltura);

    el.som.setAttribute("aria-pressed", Som.mudo); el.som.setAttribute("aria-label", Som.mudo ? "Ligar o som" : "Desligar o som");
    el.som.addEventListener("click", function () { Som.liga(); var m = Som.alterna(); el.som.setAttribute("aria-pressed", m); el.som.setAttribute("aria-label", m ? "Ligar o som" : "Desligar o som"); });
    function reinicia() {
      Som.paraTudo(); J.ocupado = false; el.final.hidden = true; el.tcharam.classList.remove("ativo"); $("#fx").textContent = "";
      cfg.reinicia();
    }
    el.comecar.addEventListener("click", function () { Som.liga(); Som.toca("clique"); el.inicio.hidden = true; cfg.comeca(); });
    el.reiniciar.addEventListener("click", function () { Som.liga(); Som.toca("clique"); el.inicio.hidden = true; reinicia(); });
    el.denovo.addEventListener("click", function () { Som.liga(); Som.toca("clique"); reinicia(); });
    el.acao.addEventListener("click", function () { Som.liga(); if (J.ocupado) return; cfg.acao(J.estado); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !el.final.hidden) el.denovo.focus(); });
    // impede rolagem/zoom da página apenas enquanto o dedo está na área do jogo (iOS antigo)
    cena.addEventListener("touchmove", function (e) { if (J.estado !== "inicio") e.preventDefault(); }, { passive: false });
    var btnLeg = $("#btn-legendas"), leg = $("#legendas");
    if (btnLeg && leg) btnLeg.addEventListener("click", function () { Som.liga(); Som.toca("clique"); var on = btnLeg.getAttribute("aria-pressed") !== "true"; btnLeg.setAttribute("aria-pressed", on); leg.classList.toggle("ativo", on); });

    G.JOGO = { estado: function () { return J.estado; }, ocupado: function () { return J.ocupado; }, tela: J.tela,
      sons: function () { return Som.log.slice(); }, renderizaAudio: Som.renderiza, viaAudioHTML: Som.viaAudioHTML, J: J };
    return J;
  }

  G.NUCLEO = { jogo: jogo, cria: cria, anima: anima, reduz: reduz, clamp: clamp };
})(window);
