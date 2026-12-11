/* Jogo da epistaxe (sangramento nasal) — Dr. Crysthian de Brida Vieira (Otorrino).
   Sem bibliotecas externas. Sons com Web Audio API (js/sons.js); desenho em SVG; confete em canvas.
   Estados: inicio → onde → cabeca → apertar → parou → fim
                                  ↘ tras → errou → cabeca (tentar de novo) */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  var raiz = document.documentElement;
  if (params.get("tema") === "escuro" || params.get("tema") === "claro") raiz.setAttribute("data-tema", params.get("tema"));
  if (params.get("embed") === "1") raiz.classList.add("embed");
  var mmReduz = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var reduz = function () { return mmReduz.matches || params.get("movimento") === "reduzido"; };

  var jogo = $("#jogo"), cena = $("#cena"), svg = $("#svg"), NS = "http://www.w3.org/2000/svg";
  var el = {
    dica: $("#dica"), dicaT: $("#dica-titulo"), dicaX: $("#dica-texto"),
    a: $("#btn-a"), aTxt: $("#btn-a-txt"), aIco: $("#btn-a .ico-a"), b: $("#btn-b"), bTxt: $("#btn-b-txt"), bIco: $("#btn-b .ico-b"),
    acao: $("#btn-acao"), acaoTxt: $("#btn-acao-txt"),
    som: $("#btn-som"), reiniciar: $("#btn-reiniciar"), comecar: $("#btn-comecar"), denovo: $("#btn-denovo"), tentar: $("#btn-tentar"), legendasBtn: $("#btn-legendas"),
    inicio: $("#tela-inicio"), final: $("#tela-final"), errou: $("#tela-errou"),
    forca: $("#medidor-forca"), forcaI: $("#forca-i"), forcaTxt: $("#forca-txt"), forcaBarra: $("#forca-barra"),
    sangueI: $("#sangue-i"), sangueTxt: $("#sangue-txt"), coracao: $("#coracao"),
    relogio: $("#relogio"), relogioTxt: $("#relogio-txt"),
    giro: $("#giro"), mao: $("#mao"), maoCorpo: $("#mao-corpo"), asa: $("#asa-g"), marcaOsso: $("#marca-osso"),
    poca: $("#poca"), pocaSup: $("#poca-sup"), coagulo: $("#coagulo"), filete: $("#filete"),
    fluxo: $("#fluxo"), fluxoBase: $("#fluxo-base"), bolo: $("#bolo"), caminho: $("#caminho-garganta"),
    estomago: $("#estomago"), estomagoNivel: $("#estomago-nivel"), enjoo: $("#enjoo"), cubaSangue: $("#cuba-sangue"),
    gotas: $("#gotas"), fx: $("#fx"), balao: $("#balao"), balaoTxt: $("#balao-txt"), legendas: $("#legendas"),
    tcharam: $("#tcharam"), confete: $("#confete"), sobrancelha: $("#sobrancelha"), boca: $("#boca"), bocaAberta: $("#boca-aberta"), labioInf: $("#labio-inf-g")
  };

  /* ---------------- utilidades ---------------- */
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function distSeg(p, a, b) {
    var vx = b.x - a.x, vy = b.y - a.y, t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy), 0, 1);
    return Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t);
  }
  function anima(dur, fn, fim) {
    var t0 = performance.now();
    (function passo(now) { var t = clamp((now - t0) / dur, 0, 1); fn(t); if (t < 1) requestAnimationFrame(passo); else if (fim) fim(); })(t0);
  }
  var timers = [];
  function depois(ms, fn) { var id = setTimeout(function () { timers = timers.filter(function (x) { return x !== id; }); fn(); }, ms); timers.push(id); return id; }
  function limpaTimers() { timers.forEach(clearTimeout); timers = []; }
  function svgPt(e) {
    var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }

  /* ---------------- cabeça: rotação (inclinar para frente / para trás) ---------------- */
  var PIVO = { x: 215, y: 420 }, ANG_FRENTE = 13, ANG_TRAS = -15, angulo = 0;
  function gira(p, a) { var r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), dx = p.x - PIVO.x, dy = p.y - PIVO.y; return { x: PIVO.x + dx * c - dy * s, y: PIVO.y + dx * s + dy * c }; }
  var paraMundo = function (p) { return gira(p, angulo); }, paraLocal = function (p) { return gira(p, -angulo); };
  function aplicaGiro(a) { angulo = a; el.giro.setAttribute("transform", "rotate(" + a.toFixed(2) + " " + PIVO.x + " " + PIVO.y + ")"); }
  function giraPara(alvo, dur, fim) { var a0 = angulo; anima(reduz() ? 1 : dur, function (t) { aplicaGiro(a0 + (alvo - a0) * easeInOut(t)); }, fim); }

  /* ---------------- som (Web Audio) ----------------
     iPhone: a chave de silencioso cala o Web Audio. Para tocar mesmo assim:
     1) navigator.audioSession.type = "playback" (Safari 17+);
     2) o som sai do Web Audio para um MediaStreamAudioDestinationNode e toca por um <audio> HTML (audio.srcObject),
        que o iOS trata como mídia (não é silenciado pela chave);
     3) desbloqueio no primeiro toque/clique (resume + buffer de 1 amostra + audio.play()). */
  var iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || params.get("ios") === "1";
  var Som = (function () {
    var L = window.SONS_EPISTAXE, ctx = null, bus = null, mudo = false, audioEl = null, direto = false, log = [];
    try { mudo = localStorage.getItem("jogo-epistaxe-mudo") === "1"; } catch (e) {}
    function sessaoPlayback() { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {} }
    function usaDireto() { // alternativa: se o <audio> não puder tocar, liga direto na saída do Web Audio
      if (direto || !bus) return; direto = true; try { bus.master.disconnect(); } catch (e) {} bus.master.connect(ctx.destination);
      if (audioEl) { try { audioEl.pause(); } catch (e) {} }
    }
    function tocaElemento() { if (!audioEl || direto) return; if (audioEl.paused) { var p = audioEl.play(); if (p && p.catch) p.catch(usaDireto); } }
    function liga() {
      sessaoPlayback();
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !L) return null;
        try { ctx = new AC({ latencyHint: "interactive" }); } catch (e) { ctx = new AC(); }
        var destino = ctx.destination;
        if (iOS && ctx.createMediaStreamDestination) {
          try {
            var msd = ctx.createMediaStreamDestination();
            audioEl = document.createElement("audio"); audioEl.setAttribute("playsinline", ""); audioEl.setAttribute("aria-hidden", "true");
            audioEl.autoplay = true; audioEl.srcObject = msd.stream; audioEl.style.display = "none"; document.body.appendChild(audioEl);
            destino = msd;
          } catch (e) { audioEl = null; destino = ctx.destination; }
        }
        bus = L.criaBus(ctx, destino); bus.master.gain.value = mudo ? 0 : .95;
        var um = ctx.createBufferSource(); um.buffer = ctx.createBuffer(1, 1, 22050); um.connect(ctx.destination); um.start(0);
      }
      if (ctx.state !== "running") { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); }
      tocaElemento();
      return ctx;
    }
    function toca(n) {
      var a = Array.prototype.slice.call(arguments, 1);
      log.push({ n: n, t: performance.now(), a: a });
      if (!ctx || !bus || mudo) return;
      try { L.SONS[n].apply(null, [bus, ctx.currentTime + .005].concat(a)); } catch (e) {}
    }
    document.addEventListener("visibilitychange", function () {
      if (!ctx) return;
      if (document.hidden) { if (audioEl) audioEl.pause(); }
      else { if (ctx.state !== "running") ctx.resume(); tocaElemento(); }
    });
    ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { if (ctx) liga(); }, { capture: true, passive: true }); });
    return {
      liga: liga, toca: toca, log: log,
      get mudo() { return mudo; },
      get rota() { return !ctx ? "nenhuma" : (audioEl && !direto ? "audio-element" : "direta"); },
      alterna: function () {
        mudo = !mudo; try { localStorage.setItem("jogo-epistaxe-mudo", mudo ? "1" : "0"); } catch (e) {}
        if (bus) bus.master.gain.setTargetAtTime(mudo ? 0 : .95, ctx.currentTime, .02); return mudo;
      }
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

  /* ---------------- textos ---------------- */
  var TEXTOS = {
    onde: ["Passo 1 · Onde apertar?", "O nariz está sangrando. Toque no ponto do nariz onde você apertaria: em cima, no osso, ou embaixo, na parte mole."],
    foraNariz: ["Toque no nariz", "Escolha um dos dois pontos marcados no nariz: o osso (em cima) ou a parte mole (embaixo)."],
    osso: ["Aí é osso", "Apertar o osso do nariz não comprime o vaso que sangra, e o sangue continua. Tente mais embaixo, na parte mole."],
    mole: ["Isso! A parte mole", "O vaso que mais sangra fica logo atrás das asas do nariz. Apertando aqui, ele é comprimido."],
    cabeca: ["Passo 2 · E a cabeça?", "Arraste a cabeça para cima ou para baixo, ou use os botões: inclinar para frente ou para trás?"],
    cabecaDeNovo: ["Agora para frente", "Incline a cabeça para frente: arraste a cabeça para baixo ou toque em “Para frente”."],
    apertar: ["Passo 3 · Aperte e segure", "Pressione o nariz e arraste para a esquerda, em direção ao rosto, até a barra entrar na faixa verde. Não solte: são 10 minutos (aqui, acelerados)."],
    firme: ["Isso, firme!", "Mantenha o aperto sem soltar para olhar. Respire pela boca."],
    fraco: ["Aperte um pouco mais", "Com pouca força o sangue ainda escapa. Arraste mais para a esquerda, até a faixa verde."],
    cansou: ["A mão cansa…", "Mantenha a força! Arraste um pouquinho mais para continuar na faixa verde."],
    soltou: ["Soltou antes da hora!", "O coágulo ainda estava se formando e o sangue voltou. A contagem dos 10 minutos recomeça."],
    tras: ["Cabeça para trás…", "Veja no corte para onde vai o sangue."],
    parou: ["Pode soltar devagar", "Dez minutos de compressão contínua. Um coágulo tampou o vasinho."],
    fim: ["Parou", "O sangramento parou. Respire com calma."]
  };
  var dicaAtual = null;
  function dica(chave, alerta) {
    if (chave === dicaAtual && !alerta) return; dicaAtual = chave;
    var t = TEXTOS[chave]; el.dicaT.textContent = t[0]; el.dicaX.textContent = t[1];
    if (alerta) { el.dica.classList.remove("alerta"); void el.dica.offsetWidth; el.dica.classList.add("alerta"); }
  }
  var balaoPath = el.balao.querySelector("path");
  function fala(txt) {
    el.balaoTxt.textContent = txt;
    var w = 100; try { w = el.balaoTxt.getComputedTextLength() || w; } catch (e) {}
    var hw = Math.max(46, w / 2 + 15), Lx = -4 - hw, Rx = -4 + hw, dx = Math.min(0, 60 - Rx); Lx += dx; Rx += dx;
    el.balaoTxt.setAttribute("x", (-4 + dx).toFixed(1));
    balaoPath.setAttribute("d", "M" + (Lx + 12) + ",-22 H" + (Rx - 12) + " A12,12 0 0 1 " + Rx + ",-10 V10 A12,12 0 0 1 " + (Rx - 12) + ",22 H-14 L-30,40 L-30,22 H" + (Lx + 12) + " A12,12 0 0 1 " + Lx + ",10 V-10 A12,12 0 0 1 " + (Lx + 12) + ",-22 Z");
    el.balao.classList.remove("troca"); void el.balao.getBoundingClientRect(); el.balao.classList.add("troca");
  }
  function passoVisual(n) {
    document.querySelectorAll(".passos li").forEach(function (li) {
      var k = +li.dataset.passo; li.classList.toggle("atual", k === n); li.classList.toggle("feito", k < n);
      if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }

  /* ---------------- rosto ---------------- */
  var SOB = { preocupado: "M300,133 Q318,127 336,124", enjoo: "M300,128 Q318,134 336,129", alivio: "M300,131 Q318,124 338,134", feliz: "M300,130 Q318,122 338,132" };
  var BOCA = { preocupado: "M364,321 Q355,322 347,325", enjoo: "M364,322 Q360,318 355,322 Q351,326 346,322", alivio: "M364,321 Q355,325 347,321", feliz: "M365,320 Q355,327 345,320" };
  var rostoAtual = "preocupado";
  function rosto(k) {
    rostoAtual = k;
    $("#olho-aberto").setAttribute("opacity", k === "preocupado" || k === "alivio" ? 1 : 0);
    $("#olho-feliz").setAttribute("opacity", k === "feliz" ? 1 : 0);
    $("#olho-aperto").setAttribute("opacity", k === "enjoo" ? 1 : 0);
    el.sobrancelha.setAttribute("d", SOB[k]); el.boca.setAttribute("d", BOCA[k]);
    el.enjoo.setAttribute("opacity", k === "enjoo" ? 1 : 0);
    jogo.classList.toggle("aliviado", k === "alivio" || k === "feliz");
  }
  function bocaAberta(sim) {
    el.bocaAberta.setAttribute("opacity", sim ? 1 : 0); el.labioInf.setAttribute("transform", sim ? "translate(-.5,2.4)" : "");
    jogo.classList.toggle("respira-boca", !!sim);
  }

  /* ---------------- mão e nariz ---------------- */
  var PONTO = { mole: { x: 395, y: 256, r: -6 }, osso: { x: 359, y: 176, r: -26 } };
  var mao = { x: PONTO.mole.x, y: PONTO.mole.y, r: 0, f: 0, vis: false, onde: null };
  function desenhaMao() {
    el.mao.setAttribute("transform", "translate(" + (mao.x - 4.5 * mao.f).toFixed(2) + "," + (mao.y + 1.2 * mao.f).toFixed(2) + ") rotate(" + mao.r.toFixed(2) + ") scale(.86)");
    el.mao.setAttribute("opacity", mao.vis ? 1 : 0);
    var f = mao.onde === "mole" && mao.vis ? mao.f : 0;
    el.asa.setAttribute("transform", f ? "translate(388,258) scale(" + (1 - .11 * f).toFixed(3) + "," + (1 + .03 * f).toFixed(3) + ") translate(-388,-258)" : "");
  }
  function moveMao(destino, dur, fim) {
    var x0 = mao.x, y0 = mao.y, r0 = mao.r, d = PONTO[destino];
    if (!mao.vis) { x0 = d.x + 60; y0 = d.y + 70; r0 = d.r; }
    mao.vis = true; mao.onde = destino;
    anima(reduz() ? 1 : dur, function (t) { var e = easeOut(t); mao.x = x0 + (d.x - x0) * e; mao.y = y0 + (d.y - y0) * e; mao.r = r0 + (d.r - r0) * e; desenhaMao(); }, fim);
  }

  /* ---------------- medidores ---------------- */
  function medidorForca(f) {
    var v = Math.round(clamp(f, 0, 1) * 100); el.forcaI.style.width = v + "%"; el.forcaTxt.textContent = v + "%"; el.forcaBarra.setAttribute("aria-valuenow", v);
    el.forcaBarra.classList.toggle("ok", f >= LIM);
  }
  var ultSangue = "";
  function medidorSangue(s) {
    el.sangueI.style.width = Math.max(3, s * 100).toFixed(0) + "%";
    var txt = s > .66 ? "Forte" : s > .3 ? "Diminuindo" : s > .02 ? "Quase parando" : "Parou";
    if (txt !== ultSangue) { ultSangue = txt; el.sangueTxt.textContent = txt; }
    el.sangueI.style.backgroundColor = s > .66 ? "var(--ruim)" : s > .02 ? "var(--medio)" : "var(--bom)";
  }
  function relogio(seg) { var m = Math.floor(seg / 60), s = Math.floor(seg % 60); el.relogioTxt.textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s; }

  /* ---------------- estado e botões ---------------- */
  var estado = "inicio", ocupado = false, jaErrou = false;
  var ICO = {
    mole: '<path d="M12 6 C18 16 26 26 33 32 C37 36 34 40 29 40 L22 40" fill="none" stroke="#7d8996" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="34" r="6.5" fill="#1f9d6b" opacity=".85"/>',
    osso: '<path d="M12 6 C18 16 26 26 33 32 C37 36 34 40 29 40 L22 40" fill="none" stroke="#7d8996" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17" cy="14" r="6.5" fill="#e8a23a" opacity=".9"/>',
    frente: '<circle cx="18" cy="18" r="10" fill="none" stroke="#7d8996" stroke-width="3"/><path d="M26 25 C30 30 33 34 36 40 M36 31 L36 40 L28 39" fill="none" stroke="#1f9d6b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
    tras: '<circle cx="24" cy="28" r="10" fill="none" stroke="#7d8996" stroke-width="3"/><path d="M30 19 C32 14 30 10 24 6 M24 14 L24 6 L32 7" fill="none" stroke="#d9534f" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  function botoes() {
    var e = estado;
    if (e === "onde" || e === "inicio") { el.aTxt.textContent = "Parte mole"; el.aIco.innerHTML = ICO.mole; el.bTxt.textContent = "Osso do nariz"; el.bIco.innerHTML = ICO.osso; }
    if (e === "cabeca" || e === "tras" || e === "errou" || e === "apertar" || e === "parou" || e === "fim") { el.aTxt.textContent = "Para frente"; el.aIco.innerHTML = ICO.frente; el.bTxt.textContent = "Para trás"; el.bIco.innerHTML = ICO.tras; }
    el.a.disabled = el.b.disabled = !(e === "onde" || e === "cabeca") || ocupado;
    el.acao.disabled = e !== "apertar";
    el.a.classList.toggle("chama", e === "cabeca" && jaErrou);
  }
  function irPara(novo) {
    estado = novo; jogo.dataset.estado = novo;
    el.forca.hidden = novo !== "apertar";
    el.relogio.hidden = !(novo === "apertar" || novo === "tras" || novo === "parou" || novo === "fim");
    if (novo === "onde") { passoVisual(1); dica("onde"); }
    if (novo === "cabeca") { passoVisual(2); dica(jaErrou ? "cabecaDeNovo" : "cabeca"); }
    if (novo === "apertar") { passoVisual(3); dica("apertar"); }
    if (novo === "tras") { passoVisual(3); dica("tras"); }
    if (novo === "parou") dica("parou");
    if (novo === "fim") { passoVisual(4); dica("fim"); }
    botoes();
  }

  /* ---------------- simulação ---------------- */
  var LIM = .55, DURACAO = 12000, FADIGA = .022;
  var sim = { sangra: .85, progresso: 0, poca: .2, coag: 0, cuba: 0, estomago: 0, acc: 0, seg: 0 };
  var aperto = null;           // {fonte, p0, bruto, fadiga, f}
  var gotas = [];
  var NARINA = { x: 386, y: 277 }, BOCA_PT = { x: 372, y: 323 }, CUBA = { x0: 370, x1: 462, y: 408 };
  function taxaGotas() {
    if (estado === "inicio" || estado === "fim" || estado === "parou") return 0;
    if (estado === "tras" || estado === "errou") return 0;
    if (estado === "onde") return mao.vis && mao.onde === "osso" ? 1.5 : 1.3;
    if (estado === "cabeca") return arrasto && angulo < -4 ? .2 : .9;
    if (estado === "apertar") {
      if (!aperto) return 1.1 * Math.max(.4, sim.sangra);
      return aperto.f >= LIM ? 0 : 1.2 * (1 - aperto.f / LIM) * Math.max(.4, sim.sangra);
    }
    return 0;
  }
  function criaGota(p, vx, vy, esc) {
    var u = document.createElementNS(NS, "use"); u.setAttribute("href", "#gota-forma"); el.gotas.appendChild(u);
    gotas.push({ u: u, x: p.x, y: p.y, vx: vx || 0, vy: vy || 0, e: esc || 1, idade: 0 });
  }
  function respingo(x, y) {
    var c = document.createElementNS(NS, "ellipse"); c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("fill", "none"); c.setAttribute("stroke", "#d8283e"); c.setAttribute("stroke-width", 1.4); el.fx.appendChild(c);
    anima(420, function (t) { c.setAttribute("rx", 2 + t * 11); c.setAttribute("ry", 1 + t * 3); c.setAttribute("opacity", (1 - t) * .8); }, function () { c.remove(); });
  }
  var batida = { prox: 0 };
  function bpm() {
    if (estado === "apertar") return 104 - 32 * sim.progresso;
    if (estado === "tras" || estado === "errou") return 112;
    if (estado === "parou") return 70;
    return 100;
  }
  var ult = performance.now(), dicaTempo = 0;
  function laco(now) {
    var dt = Math.min(50, now - ult) / 1000; ult = now;
    // aperto
    if (aperto) {
      if (aperto.fonte === "tecla") aperto.f = Math.min(.8, aperto.f + dt * 3);
      else { aperto.fadiga += FADIGA * dt; aperto.f = clamp(aperto.bruto - aperto.fadiga, 0, 1.1); }
      mao.f = clamp(aperto.f, 0, 1); desenhaMao(); medidorForca(aperto.f);
      if (estado === "apertar") {
        if (aperto.f >= LIM) { sim.progresso = Math.min(1, sim.progresso + dt * 1000 / DURACAO); if (now - dicaTempo > 1500) { dica("firme"); if (!aperto.falou) { aperto.falou = true; fala("Respiro pela boca"); } } }
        else if (sim.progresso > .03 || aperto.f > .15) {
          if (now - dicaTempo > 900) dica(aperto.cansou ? "cansou" : "fraco");
        }
        if (aperto.f >= LIM) aperto.jaOk = true; else if (aperto.jaOk) aperto.cansou = true;
        if (sim.progresso >= 1) { parou(); }
      }
    }
    // sangramento e coágulo
    if (estado === "apertar") {
      sim.sangra = 1 - sim.progresso;
      var alvoPoca = aperto && aperto.f >= LIM ? .25 + Math.min(1, sim.progresso * 2.4) * .7 : .22;
      sim.poca += (alvoPoca - sim.poca) * Math.min(1, dt * 2.2);
      sim.coag += (clamp((sim.progresso - .28) / .6, 0, 1) - sim.coag) * Math.min(1, dt * 4);
      sim.seg = sim.progresso * 600; relogio(sim.seg);
      el.relogio.classList.toggle("alerta", !!(aperto && aperto.f < LIM));
    } else if (estado === "onde" || estado === "cabeca") { sim.sangra = .85; sim.poca += (.22 - sim.poca) * Math.min(1, dt * 2); }
    else if (estado === "tras") { sim.sangra = .9; sim.poca += (.05 - sim.poca) * Math.min(1, dt * 2); sim.seg += dt * 50; relogio(sim.seg); }
    desenhaPoca(); medidorSangue(estado === "parou" || estado === "fim" ? 0 : sim.sangra);
    el.filete.setAttribute("opacity", (estado === "parou" || estado === "fim" || estado === "inicio") ? 0 : clamp(sim.sangra * 1.4, 0, 1).toFixed(2));
    // gotas
    sim.acc += taxaGotas() * dt;
    while (sim.acc >= 1) { sim.acc -= 1; var n = paraMundo(NARINA); criaGota({ x: n.x + (Math.random() - .5) * 3, y: n.y }, (Math.random() - .5) * 8, 10, .9 + Math.random() * .35); }
    gotas = gotas.filter(function (g) {
      g.idade += dt; g.vy += 620 * dt; g.x += g.vx * dt; g.y += g.vy * dt;
      var est = clamp(1 + g.vy / 900, 1, 1.6);
      g.u.setAttribute("transform", "translate(" + g.x.toFixed(1) + "," + g.y.toFixed(1) + ") scale(" + (g.e / Math.sqrt(est)).toFixed(2) + "," + (g.e * est).toFixed(2) + ")");
      if (g.x > CUBA.x0 && g.x < CUBA.x1 && g.y >= CUBA.y - 2 + Math.abs(g.x - 414) * .05) {
        g.u.remove(); respingo(g.x, g.y); sim.cuba = Math.min(1, sim.cuba + .018); desenhaCuba();
        Som.toca("gota", .6 + (g.x * 13 % 7) / 14); return false;
      }
      if (g.y > 460) { g.u.remove(); return false; }
      return true;
    });
    // coração
    if (estado === "apertar" || estado === "tras" || estado === "parou") {
      if (now >= batida.prox) {
        batida.prox = now + 60000 / bpm();
        Som.toca("batimento", estado === "parou" ? .45 : .7);
        el.coracao.classList.remove("bate"); void el.coracao.offsetWidth; el.coracao.classList.add("bate");
      }
    } else batida.prox = now + 400;
    requestAnimationFrame(laco);
  }
  function desenhaPoca() {
    var y = 279 - sim.poca * 42;
    el.poca.setAttribute("y", y.toFixed(1));
    var o = (Math.sin(performance.now() / 300) * 1.2).toFixed(1);
    el.pocaSup.setAttribute("d", "M340," + y.toFixed(1) + " Q355," + (y - 2 - +o).toFixed(1) + " 370," + y.toFixed(1) + " T400," + y.toFixed(1));
    el.pocaSup.setAttribute("opacity", sim.poca > .05 ? .8 : 0);
    el.coagulo.setAttribute("opacity", sim.coag.toFixed(2));
  }
  function desenhaCuba() { el.cubaSangue.setAttribute("rx", (2 + sim.cuba * 30).toFixed(1)); el.cubaSangue.setAttribute("ry", (1 + sim.cuba * 5).toFixed(1)); }

  /* ---------------- passo 1: onde apertar ---------------- */
  function escolhe(onde) {
    if (estado !== "onde" || ocupado) return;
    if (onde === "osso") {
      Som.toca("toc"); vibra(15);
      moveMao("osso", 380); mao.f = .6;
      el.marcaOsso.setAttribute("opacity", 1); dica("osso", true); fala("Continua sangrando!");
      return;
    }
    ocupado = true; botoes(); el.marcaOsso.setAttribute("opacity", 0);
    Som.toca("aperto"); vibra(20);
    mao.f = 0; moveMao("mole", 450, function () { anima(250, function (t) { mao.f = .35 * t; desenhaMao(); }); });
    el.a.classList.add("certo"); dica("mole"); fala("Assim?");
    depois(reduz() ? 400 : 1300, function () { ocupado = false; el.a.classList.remove("certo"); irPara("cabeca"); });
  }

  /* ---------------- passo 2: cabeça ---------------- */
  var arrasto = null;
  function frente() {
    if (estado !== "cabeca" || ocupado) return; ocupado = true; botoes(); Som.toca("clique"); vibra(10);
    giraPara(ANG_FRENTE, 550, function () {
      ocupado = false; sim.progresso = 0; sim.seg = 0; relogio(0); irPara("apertar"); bocaAberta(true); fala("Respiro pela boca");
      medidorForca(mao.f);
    });
  }
  function tras() {
    if (estado !== "cabeca" || ocupado) return; ocupado = true; Som.toca("clique"); vibra(10);
    sim.seg = 0; relogio(0); irPara("tras");
    giraPara(ANG_TRAS, 600);
    anima(400, function (t) { mao.f = .35 + .45 * t; desenhaMao(); });
    var r = reduz(), k = r ? .6 : 1;
    depois(300 * k, function () {
      el.fluxo.setAttribute("opacity", 1); fala("Hum…");
      var L = el.caminho.getTotalLength(); el.fluxoBase.style.strokeDasharray = L + " " + L;
      anima(r ? 300 : 1700, function (t) { el.fluxoBase.style.strokeDashoffset = (L * (1 - easeOut(t))).toFixed(1); });
    });
    var nGole = 0;
    (function gole() {
      depois((nGole ? 1150 : 1700) * k, function () {
        if (estado !== "tras") return; nGole++;
        Som.toca("engole"); vibra(8); el.estomago.setAttribute("opacity", 1);
        engolir(); if (nGole < 5) gole();
      });
    })();
    depois(3700 * k, function () { if (estado !== "tras") return; Som.toca("tosse"); vibra([30, 60, 30]); fala("Cof! Cof!"); treme(); });
    depois(5000 * k, function () { if (estado !== "tras") return; Som.toca("cospe"); fala("Ptui!"); bocaAberta(true); cuspir(); depois(500, function () { bocaAberta(false); }); });
    depois(6100 * k, function () { if (estado !== "tras") return; Som.toca("enjoo"); rosto("enjoo"); fala("Que enjoo…"); });
    depois(7700 * k, function () {
      if (estado !== "tras") return; Som.toca("erro"); vibra([20, 40, 20]);
      ocupado = false; jaErrou = true; irPara("errou"); el.errou.hidden = false;
      var c = el.errou.querySelector(".cartao"); c.focus({ preventScroll: true }); avisaAltura();
    });
  }
  function engolir() {
    var L = el.caminho.getTotalLength(), a = L * .66, b = L;
    sim.estomago = Math.min(1, sim.estomago + .19);
    var y0 = +el.estomagoNivel.getAttribute("y"), y1 = 40 - sim.estomago * 70;
    anima(reduz() ? 1 : 700, function (t) {
      var p = el.caminho.getPointAtLength(a + (b - a) * t);
      el.bolo.setAttribute("cx", p.x.toFixed(1)); el.bolo.setAttribute("cy", p.y.toFixed(1)); el.bolo.setAttribute("opacity", t < .85 ? .95 : (1 - t) / .15);
      el.bolo.setAttribute("ry", (9 + Math.sin(t * Math.PI) * 3).toFixed(1));
    }, function () { el.bolo.setAttribute("opacity", 0); });
    anima(900, function (t) { el.estomagoNivel.setAttribute("y", (y0 + (y1 - y0) * easeOut(t)).toFixed(1)); });
  }
  function cuspir() {
    var m = paraMundo(BOCA_PT);
    for (var i = 0; i < 5; i++) criaGota({ x: m.x + 2, y: m.y }, 70 + Math.random() * 70, -60 - Math.random() * 60, .5 + Math.random() * .35);
  }
  function treme() { if (reduz()) return; cena.classList.remove("treme"); void cena.offsetWidth; cena.classList.add("treme"); }
  function tentarDeNovo() {
    el.errou.hidden = true; limpaTimers();
    el.fluxo.setAttribute("opacity", 0); el.estomago.setAttribute("opacity", 0); sim.estomago = 0; el.estomagoNivel.setAttribute("y", 40);
    rosto("preocupado"); bocaAberta(false); mao.f = .35; desenhaMao(); fala("Vamos de novo?");
    ocupado = true; irPara("cabeca");
    giraPara(0, 500, function () { ocupado = false; botoes(); el.a.focus({ preventScroll: true }); });
  }

  /* ---------------- passo 3: apertar e segurar ---------------- */
  function iniciaAperto(fonte, p) {
    if (estado !== "apertar" || aperto) return false;
    aperto = { fonte: fonte, p0: p || null, bruto: 0, fadiga: 0, f: fonte === "tecla" ? mao.f : 0, jaOk: false, cansou: false };
    Som.toca("aperto"); vibra(12); dicaTempo = performance.now();
    if (fonte === "tecla") el.acao.classList.add("segurando");
    return true;
  }
  function arrastaAperto(p) { if (!aperto || aperto.fonte === "tecla") return; aperto.bruto = clamp((aperto.p0.x - p.x) / 64, 0, 1.4); }
  function soltaAperto() {
    if (!aperto) return; var a = aperto; aperto = null; el.acao.classList.remove("segurando");
    if (estado !== "apertar") return;
    anima(220, function (t) { mao.f = a.f * (1 - t) + .2 * t; desenhaMao(); }); medidorForca(0);
    el.relogio.classList.remove("alerta");
    if (sim.progresso > .02) {
      Som.toca("soltou"); vibra([15, 30, 15]); dica("soltou", true); fala("Ih, voltou!");
      sim.progresso = 0; sim.seg = 0; relogio(0); sim.coag = 0; sim.poca = .5;
      var n = paraMundo(NARINA); for (var i = 0; i < 4; i++) criaGota({ x: n.x, y: n.y + i * 2 }, (Math.random() - .5) * 20, 20 + i * 30, 1.1);
    } else dica("apertar", true);
  }
  function parou() {
    if (estado !== "apertar") return;
    aperto = null; el.acao.classList.remove("segurando"); ocupado = true;
    irPara("parou"); relogio(600); jogo.classList.add("parou"); medidorForca(0);
    Som.toca("coagulo"); vibra([20, 40, 20]); fala("Parou?");
    sim.coag = 1; sim.poca = .9; desenhaPoca();
    var x0 = mao.x, y0 = mao.y;
    anima(reduz() ? 1 : 700, function (t) { mao.f = .6 * (1 - t); mao.x = x0 + 70 * easeInOut(t); mao.y = y0 + 90 * easeInOut(t); desenhaMao(); el.mao.setAttribute("opacity", 1 - t); }, function () { mao.vis = false; desenhaMao(); });
    depois(reduz() ? 500 : 1300, function () {
      rosto("alivio"); bocaAberta(false); fala("Ufa… parou!"); Som.toca("alivio"); giraPara(0, 900);
    });
    depois(reduz() ? 1400 : 3100, tcharam);
  }
  function tcharam() {
    irPara("fim"); rosto("feliz"); Som.toca("sucesso"); vibra([20, 60, 20]);
    el.tcharam.classList.remove("ativo"); void el.tcharam.offsetWidth; el.tcharam.classList.add("ativo");
    confete();
    depois(reduz() ? 1500 : 2600, function () {
      ocupado = false; el.final.hidden = false; el.final.scrollTop = 0; el.final.querySelector(".cartao-final").focus({ preventScroll: true }); avisaAltura();
    });
  }

  /* ---------------- efeitos ---------------- */
  function confete() {
    var cv = el.confete, r = cena.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr; var cx = cv.getContext("2d"); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cores = ["#7fd3ff", "#8ef0d0", "#ffc27a", "#b9a6ff", "#ff8fa3", "#1d4470"], n = reduz() ? 0 : 70, pecas = [];
    for (var i = 0; i < n; i++) { var esq = i % 2 === 0;
      pecas.push({ x: esq ? -10 : r.width + 10, y: r.height * (.55 + Math.random() * .3), vx: (esq ? 1 : -1) * (3 + Math.random() * 6), vy: -(7 + Math.random() * 8), g: .22 + Math.random() * .1,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - .5) * .4, cor: cores[i % cores.length] }); }
    if (!n) return; var t0 = performance.now();
    (function passo(now) {
      cx.clearRect(0, 0, r.width, r.height); var vivo = false;
      pecas.forEach(function (p) { p.vy += p.g; p.vx *= .99; p.vy *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; if (p.y < r.height + 20) vivo = true;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, Math.cos(p.a * 2)); cx.fillStyle = p.cor; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore(); });
      if (vivo && now - t0 < 4500) requestAnimationFrame(passo); else cx.clearRect(0, 0, r.width, r.height);
    })(t0);
  }

  /* ---------------- ponteiro (mouse e toque) ---------------- */
  var idPonteiro = null;
  svg.addEventListener("pointerdown", function (e) {
    Som.liga(); var p = svgPt(e);
    if (estado === "onde") {
      var q = paraLocal(p);
      if (dist(q, { x: 388, y: 258 }) < 26 || dist(q, { x: 383, y: 272 }) < 14) escolhe("mole");
      else if (distSeg(q, { x: 338, y: 146 }, { x: 372, y: 208 }) < 20) escolhe("osso");
      else dica("foraNariz", true);
      e.preventDefault(); return;
    }
    if (estado === "cabeca" && !ocupado) {
      arrasto = { y0: p.y, a0: angulo, id: e.pointerId };
      try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return;
    }
    if (estado === "apertar") {
      if (iniciaAperto("ponteiro", p)) { idPonteiro = e.pointerId; try { svg.setPointerCapture(e.pointerId); } catch (x) {} }
      e.preventDefault();
    }
  });
  svg.addEventListener("pointermove", function (e) {
    if (arrasto) { var p = svgPt(e); aplicaGiro(clamp(arrasto.a0 + (p.y - arrasto.y0) * .22, ANG_TRAS - 3, ANG_FRENTE + 3)); e.preventDefault(); return; }
    if (aperto && aperto.fonte === "ponteiro") { arrastaAperto(svgPt(e)); e.preventDefault(); }
  });
  function fimPonteiro() {
    if (arrasto) {
      arrasto = null;
      if (angulo > 6) frente();
      else if (angulo < -6) tras();
      else { giraPara(0, 300); dica("cabeca", true); }
      return;
    }
    if (aperto && aperto.fonte === "ponteiro") { idPonteiro = null; soltaAperto(); }
  }
  svg.addEventListener("pointerup", fimPonteiro);
  svg.addEventListener("pointercancel", fimPonteiro);
  svg.addEventListener("lostpointercapture", function () { if (arrasto || (aperto && aperto.fonte === "ponteiro")) fimPonteiro(); });
  // impede rolagem/zoom da página enquanto o dedo está na área do jogo (iOS antigo)
  cena.addEventListener("touchmove", function (e) { if (estado !== "inicio" && estado !== "errou") e.preventDefault(); }, { passive: false });

  /* ---------------- botões ---------------- */
  el.a.addEventListener("click", function () { Som.liga(); if (estado === "onde") escolhe("mole"); else if (estado === "cabeca") frente(); });
  el.b.addEventListener("click", function () { Som.liga(); if (estado === "onde") escolhe("osso"); else if (estado === "cabeca") tras(); });
  // botão "segure para apertar": funciona com toque/mouse (segurar) e teclado (segurar Espaço ou Enter)
  el.acao.addEventListener("pointerdown", function (e) { Som.liga(); if (iniciaAperto("tecla")) { try { el.acao.setPointerCapture(e.pointerId); } catch (x) {} } e.preventDefault(); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (ev) { el.acao.addEventListener(ev, function () { if (aperto && aperto.fonte === "tecla" && !teclaSegura) soltaAperto(); }); });
  var teclaSegura = false;
  el.acao.addEventListener("keydown", function (e) {
    if (e.key !== " " && e.key !== "Enter") return; e.preventDefault(); if (e.repeat) return;
    Som.liga(); if (iniciaAperto("tecla")) teclaSegura = true;
  });
  el.acao.addEventListener("keyup", function (e) { if ((e.key === " " || e.key === "Enter") && teclaSegura) { e.preventDefault(); teclaSegura = false; soltaAperto(); } });
  el.acao.addEventListener("blur", function () { if (teclaSegura) { teclaSegura = false; soltaAperto(); } });
  el.acao.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  el.tentar.addEventListener("click", function () { Som.liga(); Som.toca("clique"); tentarDeNovo(); });
  el.legendasBtn.addEventListener("click", function () { var on = !el.legendas.classList.contains("ativo"); el.legendas.classList.toggle("ativo", on); el.legendasBtn.setAttribute("aria-pressed", on); Som.liga(); Som.toca("clique"); });
  function rotuloSom() { el.som.setAttribute("aria-pressed", Som.mudo); el.som.setAttribute("aria-label", Som.mudo ? "Ligar o som" : "Desligar o som"); }
  rotuloSom();
  el.som.addEventListener("click", function () { Som.liga(); Som.alterna(); rotuloSom(); });
  function comecar() {
    Som.liga(); Som.toca("clique"); el.inicio.hidden = true; irPara("onde"); fala("Meu nariz!");
    sim.acc = .9; el.a.focus({ preventScroll: true });
  }
  el.comecar.addEventListener("click", comecar);
  function reinicia() {
    limpaTimers(); aperto = null; arrasto = null; ocupado = false; jaErrou = false; teclaSegura = false;
    el.final.hidden = true; el.errou.hidden = true; el.inicio.hidden = true;
    el.tcharam.classList.remove("ativo"); jogo.classList.remove("parou");
    gotas.forEach(function (g) { g.u.remove(); }); gotas = [];
    sim = { sangra: .85, progresso: 0, poca: .2, coag: 0, cuba: 0, estomago: 0, acc: .9, seg: 0 };
    desenhaCuba(); el.estomagoNivel.setAttribute("y", 40); el.estomago.setAttribute("opacity", 0); el.fluxo.setAttribute("opacity", 0);
    el.marcaOsso.setAttribute("opacity", 0); mao.vis = false; mao.f = 0; mao.onde = null; desenhaMao();
    aplicaGiro(0); rosto("preocupado"); bocaAberta(false); relogio(0); medidorForca(0);
    fala("Meu nariz!"); irPara("onde");
  }
  el.reiniciar.addEventListener("click", function () { Som.liga(); Som.toca("clique"); reinicia(); });
  el.denovo.addEventListener("click", function () { Som.toca("clique"); reinicia(); el.a.focus({ preventScroll: true }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !el.final.hidden) el.denovo.focus(); });

  /* ---------------- incorporação (iframe) ---------------- */
  function avisaAltura() { if (window.parent !== window) try { window.parent.postMessage({ tipo: "jogo-epistaxe:altura", altura: document.documentElement.scrollHeight }, "*"); } catch (e) {} }
  window.addEventListener("resize", avisaAltura); window.addEventListener("load", avisaAltura);

  /* estado inicial */
  aplicaGiro(0); rosto("preocupado"); desenhaMao(); medidorSangue(.85); relogio(0); botoes(); desenhaCuba();
  requestAnimationFrame(function (t) { ult = t; laco(t); });
  window.JOGO_EPISTAXE = {
    estado: function () { return estado; }, ocupado: function () { return ocupado; },
    progresso: function () { return sim.progresso; }, forca: function () { return aperto ? aperto.f : 0; },
    angulo: function () { return angulo; }, rotaSom: function () { return Som.rota; }, log: Som.log,
    // auxiliares para testes: coordenadas do desenho (cabeça na posição atual) → tela
    tela: function (x, y) { var q = paraMundo({ x: x, y: y }), p = svg.createSVGPoint(); p.x = q.x; p.y = q.y; var r = p.matrixTransform(svg.getScreenCTM()); return { x: r.x, y: r.y }; },
    telaMundo: function (x, y) { var p = svg.createSVGPoint(); p.x = x; p.y = y; var r = p.matrixTransform(svg.getScreenCTM()); return { x: r.x, y: r.y }; }
  };
})();
