/* Jogo do tubo de ventilação — Dr. Crysthian de Brida Vieira (Otorrino).
   Sem bibliotecas externas. Sons gerados com Web Audio API; desenho em SVG; confete em canvas.
   Estados: inicio → entender → examinar → incisao → aspirar → tubo → ouvir → fim */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  var raiz = document.documentElement;
  if (params.get("tema") === "escuro" || params.get("tema") === "claro") raiz.setAttribute("data-tema", params.get("tema"));
  if (params.get("embed") === "1") raiz.classList.add("embed");
  if (params.get("movimento") === "reduzido") raiz.classList.add("reduzido");
  var mmReduz = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var reduz = function () { return mmReduz.matches || params.get("movimento") === "reduzido"; };

  var jogo = $("#jogo"), cena = $("#cena"), svg = $("#svg"), NS = "http://www.w3.org/2000/svg";
  var el = {
    dica: $("#dica"), dicaT: $("#dica-titulo"), dicaX: $("#dica-texto"),
    acao: $("#btn-acao"), acaoTxt: $("#btn-acao-txt"), som: $("#btn-som"), reiniciar: $("#btn-reiniciar"),
    comecar: $("#btn-comecar"), denovo: $("#btn-denovo"), inicio: $("#tela-inicio"), final: $("#tela-final"),
    legendas: $("#btn-legendas"), comparar: $("#btn-comparar"),
    prog: $("#medidor-prog"), progI: $("#prog-i"), progTxt: $("#prog-txt"), progRot: $("#prog-rotulo"), progBarra: $("#prog-barra"),
    audI: $("#aud-i"), audTxt: $("#aud-txt"), audBarra: $("#aud-barra"),
    corte: $("#vista-corte"), oto: $("#vista-oto"), espec: $("#espec-raio"),
    liqCorte: $("#liq-corte"), liqCorteSup: $("#liq-corte-sup"), bolhasCorte: $("#bolhas-corte"), tmAmbar: $("#tm-corte-ambar"),
    tuboCorte: $("#tubo-corte"), arCorte: $("#ar-corte"), tubaFechada: $("#tuba-fechada"),
    legCorte: $("#leg-corte"), legOto: $("#leg-oto"),
    liqOto: $("#liq-oto"), liqOtoSup: $("#liq-oto-sup"), liqOtoSup2: $("#liq-oto-sup2"), bolhasOto: $("#bolhas-oto"), baco: $("#baco"),
    luz: $("#luz"), luzFantasma: $("#luz-fantasma"), retracao: $("#retracao"), covinha: $("#covinha"),
    alvoInc: $("#alvo-inc"), fenda: $("#fenda"), fendaLuz: $("#fenda-luz"), gota: $("#gota"),
    miringotomo: $("#miringotomo"), aspirador: $("#aspirador"), fioLiq: $("#fio-liq"),
    tubo: $("#tubo"), tuboRot: $("#tubo-rot"), tuboCorpo: $("#tubo-corpo"), tuboExt: $("#tubo-ext"), tuboInt: $("#tubo-int"), tuboLumen: $("#tubo-lumen"), pinca: $("#pinca-jacare"),
    crianca: $("#crianca"), balao: $("#balao"), balaoTxt: $("#balao-txt"), fx: $("#fx"), conquista: $("#conquista"), confete: $("#confete")
  };
  var FERR = { otoscopio: $("#f-otoscopio"), miringotomo: $("#f-miringotomo"), aspirador: $("#f-aspirador"), tubo: $("#f-tubo") };
  var NOME_FERR = { otoscopio: "Otoscópio", miringotomo: "Miringótomo", aspirador: "Aspirador", tubo: "Tubo" };

  /* ---------------- geometria ---------------- */
  var UMBO = { x: 240, y: 220 }, A = { x: 290, y: 243 }, B = { x: 335, y: 264 }, CANAL = { x: 60, y: 212 };
  var INC = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  var dl = Math.hypot(UMBO.x - INC.x, UMBO.y - INC.y), DIR = { x: (UMBO.x - INC.x) / dl, y: (UMBO.y - INC.y) / dl };
  var ANG_TUBO = Math.atan2(DIR.y, DIR.x) * 180 / Math.PI;
  var LEN0 = 20, EMPURRAO = 80, OFF = 40;                     // OFF: a ponta do instrumento fica acima do dedo (toque)
  var ESPERA = { x: 366, y: 340 };
  var REPOUSO = { miringotomo: { x: 262, y: 300 }, aspirador: { x: 262, y: 304 } };
  var NIV0 = 146, NIV1 = 364, NIVC0 = 292, NIVC1 = 158;      // nível do líquido: otoscopia e corte
  var SINAIS = { nivel: { x: 168, y: 152 }, bolhas: { x: 306, y: 176 }, martelo: { x: 253, y: 172 } };

  function svgPt(e) { var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; }
  function ponta(e, p) { return e && e.pointerType === "touch" ? { x: p.x, y: p.y - OFF } : { x: p.x, y: p.y }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function distSeg(p, a, b) { var vx = b.x - a.x, vy = b.y - a.y, t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy); t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t); }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var geracao = 0; // cancela animações e temporizadores ao recomeçar
  function anima(dur, fn, fim) {
    var g = geracao, t0 = performance.now();
    (function passo(now) { if (g !== geracao) return; var t = clamp((now - t0) / dur, 0, 1); fn(t); if (t < 1) requestAnimationFrame(passo); else if (fim) fim(); })(t0);
  }
  function depois(ms, fn) { var g = geracao; return setTimeout(function () { if (g === geracao) fn(); }, ms); }
  function at(n, k, v) { n.setAttribute(k, v); }

  /* ---------------- som (Web Audio) ----------------
     iPhone: a chave de silencioso cala o Web Audio comum. Para tocar mesmo assim:
     1) navigator.audioSession.type = "playback" (Safari 17+);
     2) a saída do Web Audio vai para um MediaStreamAudioDestinationNode tocado por um <audio> HTML (mídia ignora a chave);
     3) desbloqueio no primeiro toque (resume + buffer de 1 amostra + audio.play()).
     Se o <audio> recusar tocar, volta para ctx.destination + <audio> silencioso em loop. */
  var iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || params.get("ios") === "1";
  var Som = (function () {
    var L = window.SONS_TUBO, ctx = null, bus = null, saidaNo = null, elAudio = null, rotaStream = false, silencioso = null, mudo = false;
    var cont = {}, ultSet = {}, log = [], mundoLig = false, origem = 0, agendado = 0, timer = null;
    try { mudo = localStorage.getItem("jogo-tubo-mudo") === "1"; } catch (e) {}
    function agora() { return performance.timeOrigin + performance.now(); }
    function registra(n, a) { log.push({ n: n, t: agora(), a: a || [] }); }
    function sessao() { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {} }
    function wavSilencio() {
      var n = 2000, b = new DataView(new ArrayBuffer(44 + n * 2)), s = function (o, t) { for (var i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
      s(0, "RIFF"); b.setUint32(4, 36 + n * 2, true); s(8, "WAVE"); s(12, "fmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
      b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, "data"); b.setUint32(40, n * 2, true);
      var u = new Uint8Array(b.buffer), txt = ""; for (var i = 0; i < u.length; i++) txt += String.fromCharCode(u[i]);
      return "data:audio/wav;base64," + btoa(txt);
    }
    function tocaSilencioso() {
      if (!iOS) return;
      if (!silencioso) { silencioso = document.createElement("audio"); silencioso.src = wavSilencio(); silencioso.loop = true; silencioso.setAttribute("playsinline", ""); silencioso.volume = .01; }
      if (silencioso.paused) { var p = silencioso.play(); if (p && p.catch) p.catch(function () {}); }
    }
    function recua() { // sem MediaStream: saída direta
      if (!rotaStream) return; rotaStream = false;
      try { saidaNo.disconnect(); } catch (e) {} saidaNo.connect(ctx.destination); tocaSilencioso();
    }
    function tocaStream() {
      if (!rotaStream || !elAudio || !elAudio.paused) return;
      var p = elAudio.play(); if (p && p.catch) p.catch(function () { recua(); });
    }
    function liga() {
      sessao();
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !L) return null;
        try { ctx = new AC({ latencyHint: "interactive" }); } catch (e) { ctx = new AC(); }
        saidaNo = ctx.createGain();
        if (iOS && ctx.createMediaStreamDestination && "srcObject" in document.createElement("audio")) {
          try {
            var dest = ctx.createMediaStreamDestination(); saidaNo.connect(dest);
            elAudio = document.createElement("audio"); elAudio.setAttribute("playsinline", ""); elAudio.setAttribute("x-webkit-airplay", "deny");
            elAudio.srcObject = dest.stream; rotaStream = true;
          } catch (e) { rotaStream = false; saidaNo.connect(ctx.destination); }
        } else saidaNo.connect(ctx.destination);
        bus = L.criaBus(ctx, saidaNo); bus.master.gain.value = mudo ? 0 : .95;
        var um = ctx.createBufferSource(); um.buffer = ctx.createBuffer(1, 1, 22050); um.connect(ctx.destination); um.start(0);
        if (estadoMundo.vol) { bus.mundoVol(estadoMundo.vol, ctx.currentTime, .05); }
        bus.audicao(estadoMundo.h, ctx.currentTime, .05);
      }
      if (ctx.state !== "running") { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); }
      tocaStream();
      return ctx;
    }
    var estadoMundo = { h: 1, vol: 0 };
    function pronto() { return ctx && bus; }
    function laco() {
      if (!mundoLig || !pronto()) return;
      var ate = ctx.currentTime + .45;
      if (agendado < ctx.currentTime) agendado = ctx.currentTime;
      if (!mudo) L.agendaMundo(bus, origem, agendado, ate);
      agendado = ate;
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { if (elAudio) elAudio.pause(); if (silencioso) silencioso.pause(); }
      else if (ctx) { if (ctx.state !== "running") ctx.resume(); tocaStream(); if (silencioso) tocaSilencioso(); }
    });
    ["touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { if (ctx) liga(); }, { capture: true, passive: true }); });
    return {
      liga: liga, log: log, get mudo() { return mudo; }, get rota() { return rotaStream ? "stream" : "destino"; },
      toca: function (n) { var a = Array.prototype.slice.call(arguments, 1); registra(n, a); if (!pronto() || mudo) return; try { L.SONS[n].apply(null, [bus, ctx.currentTime + .005].concat(a)); } catch (e) {} },
      contIni: function (n) { if (cont[n] === undefined || cont[n] === null) { registra("contIni", [n]); cont[n] = pronto() ? L.CONT[n](bus, ctx.currentTime) : false; } },
      contSet: function (n) {
        if (cont[n] === undefined || cont[n] === null) return; var a = Array.prototype.slice.call(arguments, 1), t = performance.now();
        if (ultSet[n] && t - ultSet[n] < 28) return; ultSet[n] = t;
        registra("contSet", [n].concat(a)); if (cont[n]) cont[n].set.apply(null, a.concat([ctx.currentTime]));
      },
      contFim: function (n) { if (cont[n] === undefined || cont[n] === null) return; registra("contFim", [n]); if (cont[n]) cont[n].stop(ctx.currentTime); cont[n] = null; },
      contTodos: function () { Object.keys(cont).forEach(function (k) { this.contFim(k); }, this); },
      mundo: function (lig) {
        if (lig === mundoLig) return; mundoLig = lig; registra(lig ? "mundoIni" : "mundoFim");
        if (lig) { if (pronto()) { origem = agendado = ctx.currentTime + .02; } timer = setInterval(laco, 100); laco(); }
        else { clearInterval(timer); timer = null; }
      },
      mundoVol: function (v, rampa) { estadoMundo.vol = v; registra("mundoVol", [v, rampa || .3]); if (pronto()) bus.mundoVol(v, ctx.currentTime, rampa || .3); },
      audicao: function (h, rampa) { estadoMundo.h = h; registra("audicao", [h, rampa || .1]); if (pronto()) bus.audicao(h, ctx.currentTime, rampa || .1); },
      alterna: function () {
        mudo = !mudo; try { localStorage.setItem("jogo-tubo-mudo", mudo ? "1" : "0"); } catch (e) {}
        if (bus) bus.master.gain.setTargetAtTime(mudo ? 0 : .95, ctx.currentTime, .02); return mudo;
      }
    };
  })();
  var haptico = document.querySelector(".haptico");
  function vibra(p) {
    try {
      if (navigator.vibrate) { navigator.vibrate(p); return; }
      if (iOS && haptico) { haptico.click(); if (Array.isArray(p) && p.length > 2) setTimeout(function () { haptico.click(); }, 90); }
    } catch (e) {}
  }

  /* ---------------- interface ---------------- */
  var estado = "inicio", ferramenta = null, ocupado = false, vista = "corte";
  var TEXTOS = {
    abertura: ["Ouça o som do quarto", "Este é o som que o menino ouvia antes. Agora observe o ouvido médio…"],
    entender: ["Passo 1 · Entenda o problema", "A tuba auditiva não está ventilando e o ouvido médio se encheu de líquido: o som chega abafado. Segure “ouvir sem líquido” para comparar. Depois toque na entrada do ouvido, no círculo azul."],
    entenderSem: ["Primeiro, o otoscópio", "Toque no botão “Otoscópio” e depois na entrada do ouvido (círculo azul)."],
    entenderAlvo: ["Na entrada do ouvido", "Toque no círculo azul, na entrada do conduto auditivo."],
    examinar: ["Passo 2 · Examine o tímpano", "Encontre os 3 sinais de líquido atrás do tímpano: toque nos círculos. (0/3)"],
    examinarFerr: ["Antes, observe", "Encontre os sinais no tímpano tocando nos círculos."],
    examinarOk: ["Sinais encontrados", "Líquido âmbar com nível e bolhas, martelo saliente e sem reflexo de luz. Vamos ventilar esse ouvido."],
    incisao: ["Passo 3 · Faça a pequena incisão", "Deslize a ponta do miringótomo sobre a linha pontilhada, na parte da frente e de baixo do tímpano."],
    incisaoSem: ["Escolha o miringótomo", "Toque no botão “Miringótomo” e depois deslize sobre a linha."],
    incisaoLinha: ["Fique na linha", "Comece no ponto azul e deslize a ponta sobre a linha pontilhada até o fim."],
    aspirar: ["Passo 4 · Aspire a secreção", "Encoste a ponta do aspirador na incisão e segure firme até a barra encher."],
    aspirarSem: ["Escolha o aspirador", "Toque no botão “Aspirador” e encoste a ponta na incisão."],
    aspirarLonge: ["Na incisão", "Mantenha a ponta do aspirador parada sobre a incisão."],
    tubo: ["Passo 5 · Coloque o tubo", "Arraste o tubinho até a incisão e empurre na direção da seta, com firmeza, até o clique."],
    tuboSem: ["Escolha o tubo", "Toque no botão “Tubo”."],
    tuboLevar: ["Leve até a incisão", "Arraste o tubinho até encostar na incisão."],
    tuboEmpurra: ["Agora empurre", "Empurre na direção da seta, com firmeza, até encaixar."],
    quase: ["Quase!", "Empurre mais um pouco, até a barra de força encher."],
    encaixou: ["Encaixou!", "O tubinho está no lugar. Agora o ar consegue entrar no ouvido médio…"],
    ouvir: ["O som voltou", "Com o ar entrando pelo tubinho, o ouvido médio fica ventilado e o som chega nítido."],
    fim: ["Que alívio!", "O menino voltou a ouvir com clareza."],
    errada: ["Outra ferramenta", "Neste passo, use: "]
  };
  function dica(chave, alerta, extra) {
    var t = TEXTOS[chave]; el.dicaT.textContent = t[0]; el.dicaX.textContent = t[1] + (extra || "");
    if (alerta) { el.dica.classList.remove("alerta"); void el.dica.offsetWidth; el.dica.classList.add("alerta"); }
  }
  function fala(txt) { el.balaoTxt.textContent = txt; el.balao.classList.remove("troca"); void el.balao.getBoundingClientRect(); el.balao.classList.add("troca"); }
  function humor(h) { el.crianca.setAttribute("data-humor", h); }
  var PASSO_DE = { entender: 1, examinar: 2, incisao: 3, aspirar: 4, tubo: 5, ouvir: 6, fim: 6 };
  function passoVisual(n) {
    document.querySelectorAll(".passos li").forEach(function (li) {
      var k = +li.dataset.passo; li.classList.toggle("atual", k === n); li.classList.toggle("feito", k < n);
      if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }
  var audAtual = 1, comparando = false;
  function setAudicao(h, rampa) {
    audAtual = h; if (!comparando) Som.audicao(h, rampa);
    pintaAudicao(h, rampa);
  }
  function pintaAudicao(h, rampa) {
    var v = Math.round(h * 100);
    el.audI.style.transitionDuration = (rampa ? Math.max(.25, rampa) : .6) + "s, .6s";
    el.audI.style.width = Math.max(6, v) + "%";
    el.audI.style.backgroundColor = h < .5 ? "var(--ruim)" : h < .88 ? "var(--medio)" : "var(--bom)";
    el.audTxt.textContent = comparando ? "Sem líquido (comparação)" : h < .5 ? "Abafada" : h < .88 ? "Melhorando" : "Nítida";
    el.audBarra.setAttribute("aria-valuenow", v);
  }
  function progresso(p, rotulo) {
    if (rotulo) el.progRot.textContent = rotulo;
    var v = Math.round(p * 100); el.progI.style.width = v + "%"; el.progTxt.textContent = v + "%"; el.progBarra.setAttribute("aria-valuenow", v);
    el.progI.style.background = p > .85 ? "linear-gradient(90deg,#7fd3ff,#1f9d6b)" : "";
  }
  var FERR_DE = { entender: "otoscopio", incisao: "miringotomo", aspirar: "aspirador", tubo: "tubo" };
  function selecionar(f) {
    ferramenta = f;
    Object.keys(FERR).forEach(function (k) { FERR[k].setAttribute("aria-pressed", k === f); FERR[k].classList.toggle("chama", FERR_DE[estado] === k && f !== k); });
    jogo.classList.toggle("mostra-alvo", estado === "entender" && f === "otoscopio");
    mostraInstr(estado === "incisao" && f === "miringotomo" ? "miringotomo" : estado === "aspirar" && f === "aspirador" ? "aspirador" : null);
    if (estado === "tubo" && f === "tubo" && tuboFase === "oculto") { tuboFase = "esperando"; tuboPos = { x: ESPERA.x, y: ESPERA.y }; desenhaTubo(tuboPos, 0, 0, true); at(el.tubo, "opacity", 1); }
  }
  var instrAtivo = null;
  function mostraInstr(nome) {
    instrAtivo = nome;
    at(el.miringotomo, "opacity", nome === "miringotomo" ? 1 : 0); at(el.aspirador, "opacity", nome === "aspirador" ? 1 : 0);
    if (nome && REPOUSO[nome]) moveInstr(REPOUSO[nome]);
  }
  function moveInstr(q) { if (!instrAtivo) return; var n = el[instrAtivo]; at(n, "transform", "translate(" + q.x.toFixed(1) + "," + q.y.toFixed(1) + ")"); instrPos = q; }
  var instrPos = { x: 0, y: 0 };
  function rotuloAcao() {
    var r = { entender: "Examinar o ouvido", examinar: "Mostrar os sinais", incisao: "Fazer a incisão", aspirar: "Aspirar", tubo: "Colocar o tubo" }[estado];
    el.acaoTxt.textContent = r || "Fazer o passo"; el.acao.disabled = !r; el.acao.setAttribute("aria-disabled", ocupado ? "true" : "false");
  }
  function irPara(novo) {
    estado = novo; jogo.dataset.estado = novo;
    var ativo = ["entender", "examinar", "incisao", "aspirar", "tubo"].indexOf(novo) >= 0;
    Object.keys(FERR).forEach(function (k) { FERR[k].disabled = !ativo; });
    el.comparar.hidden = !ativo;
    el.prog.hidden = ["incisao", "aspirar", "tubo"].indexOf(novo) < 0;
    if (PASSO_DE[novo]) passoVisual(PASSO_DE[novo]);
    if (novo === "incisao") { progresso(0, "Incisão"); at(el.alvoInc, "opacity", 1); }
    else at(el.alvoInc, "opacity", 0);
    if (novo === "aspirar") progresso(0, "Aspiração");
    if (novo === "tubo") progresso(0, "Força para encaixar");
    if (TEXTOS[novo]) dica(novo);
    if (novo === "examinar") dica("examinar", false);
    selecionar(null); if (FERR_DE[novo]) selecionar(FERR_DE[novo]); // a ferramenta certa já vem na mão
    rotuloAcao();
  }

  /* ---------------- desenho: líquido ---------------- */
  var tempo = 0, nivelCorte = NIVC0, nivelOto = NIV0, liqOtoVisivel = 1;
  function desenhaLiqCorte() {
    var y = nivelCorte, d = "M192," + y.toFixed(1), sup = d, w = reduz() ? 0 : 1.4;
    for (var x = 196; x <= 290; x += 6) { var yy = y + Math.sin(x * .09 + tempo * 2.2) * w; d += " L" + x + "," + yy.toFixed(1); sup += " L" + x + "," + yy.toFixed(1); }
    d += " L290,300 L192,300 Z"; at(el.liqCorte, "d", d); at(el.liqCorteSup, "d", y > 285 ? "" : sup);
  }
  var bolhasC = [];
  (function () { for (var i = 0; i < 9; i++) { var c = document.createElementNS(NS, "circle"); c.setAttribute("r", (1.2 + (i % 3) * .8).toFixed(1)); c.setAttribute("fill", "#fff6d8"); c.setAttribute("opacity", ".7"); el.bolhasCorte.appendChild(c); bolhasC.push({ c: c, x: 214 + (i * 37) % 62, f: (i * .37) % 1, v: .12 + (i % 4) * .05 }); } })();
  function animaBolhasCorte(dt) {
    bolhasC.forEach(function (b) {
      if (!reduz()) b.f = (b.f + b.v * dt / 1000) % 1;
      var y = 268 - (268 - nivelCorte) * b.f; at(b.c, "cx", (b.x + Math.sin(b.f * 9 + b.x) * 2).toFixed(1)); at(b.c, "cy", y.toFixed(1));
      at(b.c, "opacity", nivelCorte > 280 ? 0 : (Math.min(1, (1 - b.f) * 4) * .75).toFixed(2));
    });
  }
  function desenhaLiqOto() {
    var y = nivelOto, w = reduz() ? 0 : 1.6, pts = [];
    for (var x = 96; x <= 384; x += 12) { var k = (x - 240) / 140; pts.push([x, y + Math.sin(x * .045 + tempo * 1.6) * w - 7 * k * k]); }
    var sup = "M" + pts.map(function (p) { return p[0] + "," + p[1].toFixed(1); }).join(" L");
    at(el.liqOto, "d", sup + " L384,372 L96,372 Z"); at(el.liqOtoSup, "d", sup);
    at(el.liqOtoSup2, "d", "M" + pts.map(function (p) { return p[0] + "," + (p[1] + 3).toFixed(1); }).join(" L"));
    at(el.liqOto, "opacity", (.62 * liqOtoVisivel).toFixed(3)); at(el.liqOtoSup, "opacity", (.85 * liqOtoVisivel).toFixed(3)); at(el.liqOtoSup2, "opacity", (.5 * liqOtoVisivel).toFixed(3));
  }
  var BOLHAS_O = [[296, 8, 7], [312, 14, 5.5], [322, 6, 4], [304, 24, 4.5], [288, 20, 3], [326, 22, 3.4], [314, 32, 2.6], [150, 10, 3], [196, 18, 2.4], [372, 12, 2.8], [256, 30, 2.2]];
  var bolhasO = BOLHAS_O.map(function (b) {
    var g = document.createElementNS(NS, "g"), c = document.createElementNS(NS, "circle"), h = document.createElementNS(NS, "circle");
    at(c, "r", b[2]); at(c, "fill", "rgba(255,248,225,.28)"); at(c, "stroke", "rgba(255,255,255,.85)"); at(c, "stroke-width", "1.1");
    at(h, "r", (b[2] * .3).toFixed(1)); at(h, "cx", (-b[2] * .35).toFixed(1)); at(h, "cy", (-b[2] * .35).toFixed(1)); at(h, "fill", "#fff");
    g.appendChild(c); g.appendChild(h); el.bolhasOto.appendChild(g); return { g: g, x: b[0], dy: b[1], r: b[2], puxa: 0 };
  });
  function desenhaBolhasOto() {
    bolhasO.forEach(function (b, i) {
      var x = b.x + Math.sin(tempo * .8 + i) * (reduz() ? 0 : 1.2), y = nivelOto + b.dy + Math.cos(tempo * 1.1 + i) * (reduz() ? 0 : .8);
      if (b.puxa) { x += (INC.x - x) * b.puxa; y += (INC.y - y) * b.puxa; }
      at(b.g, "transform", "translate(" + x.toFixed(1) + "," + y.toFixed(1) + ")"); at(b.g, "opacity", (liqOtoVisivel * (1 - b.puxa)).toFixed(2));
    });
  }

  /* ---------------- ar no corte (final) ---------------- */
  var caminho = document.getElementById("caminho-ar"), CAM = [], particulas = [];
  (function () { var L = caminho.getTotalLength(); for (var i = 0; i <= 200; i++) { var p = caminho.getPointAtLength(L * i / 200); CAM.push({ x: p.x, y: p.y }); } })();
  function soltaAr(n) {
    for (var i = 0; i < n; i++) { var c = document.createElementNS(NS, "circle"); at(c, "r", (1.4 + Math.random() * 1.6).toFixed(1)); el.arCorte.appendChild(c); particulas.push({ c: c, s: -i * .045, v: .00045 + Math.random() * .0002, off: (Math.random() - .5) * 8 }); }
  }
  function animaAr(dt) {
    particulas = particulas.filter(function (p) {
      p.s += p.v * dt; if (p.s >= 1) { p.c.remove(); return false; }
      if (p.s < 0) { at(p.c, "opacity", 0); return true; }
      var a = CAM[Math.floor(p.s * 200)], aperto = p.s > .62 && p.s < .78 ? .2 : 1;
      at(p.c, "cx", a.x.toFixed(1)); at(p.c, "cy", (a.y + p.off * aperto).toFixed(1)); at(p.c, "opacity", (Math.min(1, p.s * 6, (1 - p.s) * 5) * .9).toFixed(2)); return true;
    });
  }

  /* ---------------- laço principal ---------------- */
  var ultT = performance.now();
  function laco(now) {
    var dt = Math.min(50, now - ultT); ultT = now; tempo += dt / 1000;
    if (vista === "corte" || transicao) { desenhaLiqCorte(); animaBolhasCorte(dt); }
    if (vista === "oto" || transicao) { desenhaLiqOto(); desenhaBolhasOto(); }
    if (aspira) passoAspira(dt);
    if (particulas.length) animaAr(dt);
    requestAnimationFrame(laco);
  }

  /* ---------------- transições de vista ---------------- */
  var transicao = false;
  function paraOto(fim) {
    transicao = true; Som.toca("whoosh", 1); var r = reduz();
    at(el.oto, "opacity", 0); at(el.espec, "r", r ? 200 : 0);
    anima(r ? 300 : 1000, function (t) {
      var e = easeInOut(t), s = r ? 1 : 1 + 3.4 * e;
      at(el.corte, "transform", "translate(" + CANAL.x + "," + CANAL.y + ") scale(" + s.toFixed(3) + ") translate(" + -CANAL.x + "," + -CANAL.y + ")");
      at(el.corte, "opacity", (1 - clamp((t - .35) / .5, 0, 1)).toFixed(3));
      var t2 = clamp((t - .3) / .7, 0, 1); at(el.oto, "opacity", r ? t : Math.min(1, t2 * 3).toFixed(3)); if (!r) at(el.espec, "r", (200 * easeOut(t2)).toFixed(1));
    }, function () { vista = "oto"; jogo.dataset.vista = "oto"; transicao = false; at(el.corte, "opacity", 0); if (fim) fim(); });
  }
  function paraCorte(fim) {
    transicao = true; Som.toca("whoosh", 0); var r = reduz();
    anima(r ? 300 : 1100, function (t) {
      var e = easeInOut(t), s = r ? 1 : 4.4 - 3.4 * e;
      at(el.corte, "transform", "translate(" + CANAL.x + "," + CANAL.y + ") scale(" + s.toFixed(3) + ") translate(" + -CANAL.x + "," + -CANAL.y + ")");
      at(el.corte, "opacity", clamp(t * 1.6 - .2, 0, 1).toFixed(3));
      at(el.oto, "opacity", (1 - clamp(t * 1.6, 0, 1)).toFixed(3)); if (!r) at(el.espec, "r", (200 * (1 - easeInOut(clamp(t * 1.3, 0, 1)))).toFixed(1));
    }, function () { vista = "corte"; jogo.dataset.vista = "corte"; transicao = false; el.corte.removeAttribute("transform"); at(el.oto, "opacity", 0); if (fim) fim(); });
  }

  /* ---------------- passo 1: entender ---------------- */
  function abertura() {
    ocupado = true; rotuloAcao(); humor("neutro"); fala("Oi!"); dica("abertura");
    Som.mundo(true); Som.mundoVol(.9, .6); setAudicao(1, .1);
    var r = reduz();
    depois(r ? 600 : 1800, function () {
      var dur = r ? 900 : 3200; setAudicao(.3, dur / 1000);
      anima(dur, function (t) { var e = easeInOut(t); nivelCorte = NIVC0 + (NIVC1 - NIVC0) * e; at(el.tmAmbar, "opacity", (.85 * e).toFixed(2)); }, function () {
        humor("confuso"); fala("Hã? O quê?"); Som.toca("hm");
        ocupado = false; irPara("entender");
      });
    });
  }
  function examina() {
    if (ocupado) return; ocupado = true; rotuloAcao(); jogo.classList.remove("mostra-alvo"); Som.toca("clique");
    Som.mundoVol(.45, 1); humor("dormindo");
    paraOto(function () {
      ocupado = false; irPara("examinar"); el.legOto.classList.add("ativo", "parcial"); achados = {};
      dica("examinar", false);
    });
  }

  /* ---------------- passo 2: examinar ---------------- */
  var achados = {};
  function nAchados() { return Object.keys(achados).length; }
  function acha(k) {
    if (achados[k] || estado !== "examinar") return; achados[k] = 1; var n = nAchados();
    document.querySelector('.sinal[data-sinal="' + k + '"]').classList.add("achado");
    el.legOto.querySelector('[data-leg="' + k + '"]').classList.add("visto");
    Som.toca("acha", n - 1); vibra(12); faisca(SINAIS[k].x, SINAIS[k].y, "#7fd3ff");
    el.dicaX.textContent = TEXTOS.examinar[1].replace("(0/3)", "(" + n + "/3)"); if (window.GUIA) GUIA.atualiza();
    if (n === 3) {
      ocupado = true; rotuloAcao();
      depois(500, function () {
        Som.toca("acha", 3); el.legOto.querySelector('[data-leg="luz"]').classList.add("visto"); el.legOto.querySelector('[data-leg="tm"]').classList.add("visto");
        at(el.luzFantasma, "opacity", .8); dica("examinarOk");
      });
      depois(reduz() ? 2600 : 4200, function () {
        ocupado = false; at(el.luzFantasma, "opacity", 0);
        if (!legendasLig) el.legOto.classList.remove("ativo"); el.legOto.classList.remove("parcial");
        irPara("incisao");
      });
    }
  }

  /* ---------------- passo 3: incisão ---------------- */
  var corteProg = 0, cortando = null, avisouLinha = false;
  function desenhaFenda() {
    var x = A.x + (B.x - A.x) * corteProg, y = A.y + (B.y - A.y) * corteProg, d = "M" + A.x + "," + A.y + " L" + x.toFixed(1) + "," + y.toFixed(1);
    at(el.fenda, "d", d); at(el.fendaLuz, "d", d);
  }
  function processaCorte(q, vel) {
    var vx = B.x - A.x, vy = B.y - A.y, t = ((q.x - A.x) * vx + (q.y - A.y) * vy) / (vx * vx + vy * vy), d = distSeg(q, A, B);
    var contato = d < 13 && t > -.15 && t < 1.1;
    if (contato) {
      if (t <= corteProg + .28 && (corteProg > 0 || t < .35)) {
        var antes = corteProg; corteProg = Math.max(corteProg, clamp(t, 0, 1));
        if (Math.floor(corteProg * 4) > Math.floor(antes * 4)) vibra(5);
      }
      avisouLinha = false;
    } else if (d > 20 && !avisouLinha) { dica("incisaoLinha", true); avisouLinha = true; }
    at(el.covinha, "cx", q.x.toFixed(1)); at(el.covinha, "cy", q.y.toFixed(1)); at(el.covinha, "r", 14); at(el.covinha, "opacity", contato ? .55 : 0);
    desenhaFenda(); progresso(corteProg);
    Som.contSet("corte", vel, contato ? 1 : 0, corteProg);
    if (corteProg >= .97) completaCorte();
  }
  function completaCorte() {
    if (estado !== "incisao" || ocupado) return; ocupado = true; rotuloAcao(); cortando = null;
    corteProg = 1; desenhaFenda(); progresso(1); Som.contFim("corte"); Som.toca("fura"); vibra([10, 30, 10]);
    at(el.covinha, "opacity", 0); at(el.alvoInc, "opacity", 0); faisca(INC.x, INC.y, "#ffc27a");
    anima(reduz() ? 200 : 700, function (t) { var e = easeOut(t); at(el.gota, "rx", (5 * e).toFixed(2)); at(el.gota, "ry", (4 * e).toFixed(2)); });
    var de = instrPos; anima(reduz() ? 150 : 500, function (t) { moveInstr({ x: de.x - 40 * t, y: de.y + 60 * t }); at(el.miringotomo, "opacity", 1 - t); });
    setAudicao(.34, .4);
    depois(reduz() ? 500 : 1000, function () { ocupado = false; irPara("aspirar"); });
  }

  /* ---------------- passo 4: aspirar ---------------- */
  var aspira = null, aspProg = 0, proxBolha = 0, avisouLonge = 0, fioOff = 0;
  function passoAspira(dt) {
    var a = aspira, contato = dist(a.q, INC) < 24;
    a.vel *= .9;
    if (contato) {
      var firme = a.vel < 160; aspProg = Math.min(1, aspProg + dt / (reduz() ? 2400 : 3600) * (firme ? 1 : .35));
      proxBolha -= dt; if (proxBolha <= 0) { Som.toca("bolha", 380 + Math.random() * 900 * (1 - aspProg * .5)); proxBolha = 110 + Math.random() * 170; vibra(4); }
      fioOff -= dt * .06; at(el.fioLiq, "stroke-dashoffset", fioOff.toFixed(1)); at(el.fioLiq, "opacity", (.9 * (1 - aspProg * .6)).toFixed(2));
    } else {
      at(el.fioLiq, "opacity", 0);
      if (!a.sim && performance.now() - avisouLonge > 2500) { dica("aspirarLonge", true); avisouLonge = performance.now(); }
    }
    nivelOto = NIV0 + (NIV1 - NIV0) * Math.pow(aspProg, .85);
    bolhasO.forEach(function (b, i) { b.puxa = clamp(aspProg * 2.2 - i * .12, 0, 1); });
    at(el.baco, "opacity", (.5 * (1 - aspProg)).toFixed(3)); at(el.gota, "rx", (5 * (1 - aspProg)).toFixed(2)); at(el.gota, "ry", (4 * (1 - aspProg)).toFixed(2));
    progresso(aspProg);
    var h = .34 + .3 * aspProg; if (Math.abs(h - audAtual) > .02) setAudicao(h, .15);
    Som.contSet("aspira", contato ? 1 : 0, 1 - aspProg);
    if (aspProg >= 1) completaAspira();
  }
  function iniciaAspira(q, sim) {
    aspira = { q: q, vel: 0, sim: !!sim, ult: q, tUlt: performance.now() };
    Som.contIni("aspira"); moveInstr(q); at(el.fioLiq, "d", "M0,0 L-30,40 L-90,105"); at(el.fioLiq, "stroke-dasharray", "7 9");
  }
  function paraAspira() { if (!aspira) return; aspira = null; Som.contFim("aspira"); at(el.fioLiq, "opacity", 0); }
  function completaAspira() {
    paraAspira(); ocupado = true; rotuloAcao(); progresso(1);
    Som.toca("shlurp"); vibra([20, 40, 20]); liqOtoVisivel = 1;
    depois(380, function () { Som.toca("brilho"); });
    anima(reduz() ? 300 : 1200, function (t) {
      liqOtoVisivel = 1 - t; at(el.luz, "opacity", (.9 * t).toFixed(2)); at(el.retracao, "opacity", (.35 * (1 - t)).toFixed(2)); at(el.baco, "opacity", 0);
    });
    $("#leg-luz-txt").textContent = "Reflexo de luz de volta"; $("#leg-tm-txt").textContent = "Tímpano translúcido";
    setAudicao(.64, .5);
    var de = instrPos; anima(reduz() ? 150 : 600, function (t) { moveInstr({ x: de.x - 40 * t, y: de.y + 70 * t }); at(el.aspirador, "opacity", 1 - t); });
    depois(reduz() ? 600 : 1400, function () { ocupado = false; irPara("tubo"); });
  }

  /* ---------------- passo 5: tubo ---------------- */
  var tuboFase = "oculto", tuboPos = { x: 0, y: 0 }, tuboS = 0, levando = null, empurra = null;
  function desenhaTubo(pos, s, tremor, comPinca) {
    var len = LEN0 * (1 - s), jx = tremor ? (Math.random() - .5) * 2 * tremor : 0, jy = tremor ? (Math.random() - .5) * 2 * tremor : 0;
    at(el.tubo, "transform", "translate(" + (pos.x + jx).toFixed(2) + "," + (pos.y + jy).toFixed(2) + ")");
    at(el.tuboRot, "transform", "rotate(" + ANG_TUBO.toFixed(2) + ")");
    at(el.tuboCorpo, "width", Math.max(0, len).toFixed(2));
    at(el.tuboExt, "rx", (4 + 10 * s).toFixed(2));
    at(el.tuboInt, "cx", len.toFixed(2)); at(el.tuboInt, "rx", (4 + 6 * s).toFixed(2)); at(el.tuboInt, "opacity", (1 - clamp((s - .12) / .45, 0, 1)).toFixed(2));
    at(el.tuboLumen, "rx", (1.6 + 3.8 * s).toFixed(2));
    if (comPinca !== undefined) at(el.pinca, "opacity", comPinca ? 1 : 0);
    at(el.pinca, "transform", "translate(" + (pos.x + jx).toFixed(2) + "," + (pos.y + jy).toFixed(2) + ")");
  }
  function posEncaixe(s) { var len = LEN0 * (1 - s); return { x: INC.x - DIR.x * len, y: INC.y - DIR.y * len }; }
  function pontaInterna(p) { return { x: p.x + DIR.x * LEN0, y: p.y + DIR.y * LEN0 }; }
  function tens(p) { return (1 - Math.exp(-2.6 * p)) / (1 - Math.exp(-2.6)); }
  function encosta(q) { // tubinho chegou à incisão: passa a empurrar
    tuboFase = "empurrar"; levando = null; tuboPos = posEncaixe(0); desenhaTubo(tuboPos, 0, 0);
    Som.toca("bolha", 520); vibra(10); jogo.classList.add("mostra-seta"); dica("tuboEmpurra");
    return q;
  }
  function iniciaEmpurra(q, e) {
    empurra = { p0: q, prog: 0, vel: 0, ult: q, tUlt: performance.now(), marco: 0 };
    Som.contIni("empurra"); jogo.classList.add("mostra-seta"); lacoEmpurra();
  }
  function arrastaEmpurra(q) {
    var d = (q.x - empurra.p0.x) * DIR.x + (q.y - empurra.p0.y) * DIR.y, now = performance.now(), dt = Math.max(1, now - empurra.tUlt);
    var dd = Math.abs((q.x - empurra.ult.x) * DIR.x + (q.y - empurra.ult.y) * DIR.y);
    empurra.vel = empurra.vel * .6 + dd / dt * 1000 * .4; empurra.ult = q; empurra.tUlt = now;
    empurra.prog = clamp(d / EMPURRAO, 0, 1);
    var m = Math.floor(empurra.prog * 5); if (m > empurra.marco) { empurra.marco = m; vibra(6); }
    if (empurra.prog >= 1) encaixa();
  }
  function lacoEmpurra() {
    if (!empurra) return; var p = empurra.prog, s = tens(p) * .96;
    tuboS = s; tuboPos = posEncaixe(s); desenhaTubo(tuboPos, s, reduz() ? 0 : 1.3 * p * p);
    at(el.covinha, "cx", INC.x); at(el.covinha, "cy", INC.y); at(el.covinha, "r", 22); at(el.covinha, "opacity", (.7 * p).toFixed(2));
    progresso(p); empurra.vel *= .9; Som.contSet("empurra", p, empurra.vel);
    requestAnimationFrame(lacoEmpurra);
  }
  function soltaEmpurra() {
    if (!empurra) return; var p = empurra.prog; empurra = null; Som.contFim("empurra");
    Som.toca("volta"); progresso(0); if (p > .15) dica("quase", true);
    var s0 = tuboS; anima(reduz() ? 120 : 420, function (t) { var k = reduz() ? t : 1 - Math.exp(-6 * t) * Math.cos(t * 14); tuboS = s0 * (1 - k); tuboPos = posEncaixe(tuboS); desenhaTubo(tuboPos, tuboS, 0); at(el.covinha, "opacity", (.7 * p * (1 - t)).toFixed(2)); });
  }
  function encaixa() {
    if (ocupado || estado !== "tubo") return; ocupado = true; rotuloAcao();
    empurra = null; Som.contFim("empurra"); Som.toca("encaixe"); vibra([18, 30, 40]);
    jogo.classList.remove("mostra-seta"); tuboFase = "encaixado"; progresso(1);
    var s0 = tuboS; anima(reduz() ? 60 : 140, function (t) { tuboS = s0 + (1 - s0) * t; tuboPos = posEncaixe(tuboS); desenhaTubo(tuboPos, tuboS, 0); });
    at(el.covinha, "opacity", 0); at(el.fenda, "opacity", 0); at(el.fendaLuz, "opacity", 0); estouro(INC.x, INC.y, "clic!");
    if (!reduz()) { cena.classList.remove("treme"); void cena.offsetWidth; cena.classList.add("treme"); }
    anima(reduz() ? 150 : 500, function (t) { at(el.pinca, "opacity", (1 - t).toFixed(2)); var q = { x: tuboPos.x - 50 * t, y: tuboPos.y + 70 * t }; at(el.pinca, "transform", "translate(" + q.x.toFixed(1) + "," + q.y.toFixed(1) + ")"); });
    dica("encaixou"); setAudicao(.72, .6);
    depois(reduz() ? 1200 : 2000, ouvir);   // a audição volta sozinha, sem toque extra
  }

  /* ---------------- final: ouvir ---------------- */
  function ouvir() {
    irPara("ouvir"); ocupado = true; rotuloAcao();
    paraCorte(function () {
      nivelCorte = 300; at(el.tmAmbar, "opacity", 0); at(el.tuboCorte, "opacity", 1);
      soltaAr(reduz() ? 8 : 26); Som.toca("ar", 2.2);
      setAudicao(1, reduz() ? 1.2 : 2.6); Som.mundoVol(1, 1.5);
      humor("feliz"); fala("Agora eu escuto!");
      depois(reduz() ? 1200 : 2600, sucesso);
    });
    nivelCorte = 300; at(el.tmAmbar, "opacity", 0); at(el.tuboCorte, "opacity", 1);
  }
  function sucesso() {
    irPara("fim"); Som.toca("sucesso"); vibra([20, 80, 20]);
    el.conquista.classList.remove("ativo"); void el.conquista.offsetWidth; el.conquista.classList.add("ativo");
    confete();
    depois(reduz() ? 1600 : 3000, function () {
      ocupado = false; el.final.hidden = false; el.final.querySelector(".cartao-final").focus({ preventScroll: true }); avisaAltura();
    });
  }

  /* ---------------- efeitos ---------------- */
  function faisca(x, y, cor) {
    var g = document.createElementNS(NS, "g"); el.fx.appendChild(g);
    for (var i = 0; i < 6; i++) { var a = i / 6 * Math.PI * 2 + .3, l = document.createElementNS(NS, "line");
      at(l, "x1", x + Math.cos(a) * 5); at(l, "y1", y + Math.sin(a) * 5); at(l, "x2", x + Math.cos(a) * 13); at(l, "y2", y + Math.sin(a) * 13);
      at(l, "stroke", cor); at(l, "stroke-width", 2); at(l, "stroke-linecap", "round"); g.appendChild(l); }
    anima(380, function (t) { at(g, "opacity", 1 - t); at(g, "transform", "translate(" + x + "," + y + ") scale(" + (1 + t * .8) + ") translate(" + -x + "," + -y + ")"); }, function () { g.remove(); });
  }
  function estouro(x, y, txt) {
    var g = document.createElementNS(NS, "g"); el.fx.appendChild(g);
    var c = document.createElementNS(NS, "circle"); at(c, "cx", x); at(c, "cy", y); at(c, "fill", "none"); at(c, "stroke", "#7fd3ff"); at(c, "stroke-width", 3); g.appendChild(c);
    var tx = document.createElementNS(NS, "text"); tx.textContent = txt; at(tx, "x", x + 16); at(tx, "y", y + 34);
    at(tx, "style", "font:700 22px/1 Georgia,serif;fill:#2b9fe0;paint-order:stroke;stroke:#fff;stroke-width:4px"); g.appendChild(tx);
    faisca(x, y, "#7fd3ff");
    anima(700, function (t) { at(c, "r", 6 + easeOut(t) * 30); at(c, "opacity", 1 - t); at(tx, "opacity", t < .6 ? 1 : 1 - (t - .6) / .4); at(tx, "transform", "translate(0," + (-t * 14) + ")"); }, function () { g.remove(); });
  }
  function confete() { // confete leve e calmo
    var cv = el.confete, r = cena.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr; var cx = cv.getContext("2d"); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cores = ["#7fd3ff", "#8ef0d0", "#ffc27a", "#b9a6ff", "#2b9fe0"], n = reduz() ? 0 : 60, pecas = [];
    for (var i = 0; i < n; i++) pecas.push({ x: Math.random() * r.width, y: -10 - Math.random() * r.height * .5, vx: (Math.random() - .5) * .6, vy: 1 + Math.random() * 1.4, w: 5 + Math.random() * 5, h: 3 + Math.random() * 4, a: Math.random() * 6, va: (Math.random() - .5) * .08, cor: cores[i % cores.length] });
    if (!n) return; var t0 = performance.now();
    (function passo(now) {
      cx.clearRect(0, 0, r.width, r.height); var vivo = false;
      pecas.forEach(function (p) { p.x += p.vx + Math.sin((now - t0) / 600 + p.a) * .4; p.y += p.vy; p.a += p.va; if (p.y < r.height + 20) vivo = true;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, Math.cos(p.a * 2)); cx.globalAlpha = .85; cx.fillStyle = p.cor; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore(); });
      if (vivo && now - t0 < 6000) requestAnimationFrame(passo); else cx.clearRect(0, 0, r.width, r.height);
    })(t0);
  }

  /* ---------------- ponteiro (mouse e toque) ---------------- */
  function exigeFerr(f, chaveSem) {
    if (ferramenta === f) return true;
    if (ferramenta && ferramenta !== f) dica("errada", true, NOME_FERR[f] + "."); else dica(chaveSem, true);
    FERR[f].classList.add("chama"); Som.toca("erro"); return false;
  }
  svg.addEventListener("pointerdown", function (e) {
    Som.liga(); if (ocupado) return; var p = svgPt(e), q = ponta(e, p);
    var captura = function () { try { svg.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); };
    if (estado === "entender") {
      if (!exigeFerr("otoscopio", "entenderSem")) return;
      if (dist(p, CANAL) < 44 || (p.x < 205 && p.x > 30 && p.y > 170 && p.y < 252)) examina(); else dica("entenderAlvo", true);
      return;
    }
    if (estado === "examinar") {
      var melhor = null, md = 36; Object.keys(SINAIS).forEach(function (k) { var d = dist(p, SINAIS[k]); if (!achados[k] && d < md) { md = d; melhor = k; } });
      if (melhor) acha(melhor); return;
    }
    if (estado === "incisao") {
      if (!exigeFerr("miringotomo", "incisaoSem")) return;
      captura(); cortando = { ult: q, tUlt: performance.now(), vel: 0 }; avisouLinha = false; Som.contIni("corte"); moveInstr(q); processaCorte(q, 0); return;
    }
    if (estado === "aspirar") {
      if (!exigeFerr("aspirador", "aspirarSem")) return;
      captura(); iniciaAspira(q); return;
    }
    if (estado === "tubo") {
      if (!exigeFerr("tubo", "tuboSem")) return;
      if (tuboFase === "esperando" && dist(q, tuboPos) < 40) { captura(); levando = { d: { x: tuboPos.x - q.x, y: tuboPos.y - q.y } }; dica("tuboLevar"); return; }
      if (tuboFase === "empurrar" && dist(q, posEncaixe(0)) < 46) { captura(); iniciaEmpurra(q, e); return; }
      if (tuboFase === "esperando") dica("tuboLevar", true);
    }
  });
  svg.addEventListener("pointermove", function (e) {
    var p = svgPt(e), q = ponta(e, p), now = performance.now();
    if (cortando) { var dt = Math.max(1, now - cortando.tUlt); cortando.vel = cortando.vel * .5 + dist(q, cortando.ult) / dt * 1000 * .5; cortando.ult = q; cortando.tUlt = now; moveInstr(q); processaCorte(q, cortando.vel); e.preventDefault(); return; }
    if (aspira && !aspira.sim) { var dt2 = Math.max(1, now - aspira.tUlt); aspira.vel = aspira.vel * .5 + dist(q, aspira.ult) / dt2 * 1000 * .5; aspira.ult = q; aspira.tUlt = now; aspira.q = q; moveInstr(q); e.preventDefault(); return; }
    if (levando) {
      tuboPos = { x: q.x + levando.d.x, y: q.y + levando.d.y }; desenhaTubo(tuboPos, 0, 0);
      if (dist(pontaInterna(tuboPos), INC) < 26) { encosta(q); iniciaEmpurra(q, e); }
      e.preventDefault(); return;
    }
    if (empurra) { arrastaEmpurra(q); e.preventDefault(); return; }
    if (e.pointerType === "mouse" && !ocupado && instrAtivo) moveInstr(q);
  });
  function fimPonteiro() {
    if (cortando) { cortando = null; Som.contFim("corte"); at(el.covinha, "opacity", 0); }
    if (aspira && !aspira.sim) paraAspira();
    if (levando) { levando = null; var de = tuboPos; anima(reduz() ? 100 : 350, function (t) { var e = easeOut(t); tuboPos = { x: de.x + (ESPERA.x - de.x) * e, y: de.y + (ESPERA.y - de.y) * e }; desenhaTubo(tuboPos, 0, 0); }); dica("tuboLevar", true); }
    if (empurra) soltaEmpurra();
  }
  svg.addEventListener("pointerup", fimPonteiro);
  svg.addEventListener("pointercancel", fimPonteiro);
  svg.addEventListener("lostpointercapture", function () { if (cortando || levando || empurra || (aspira && !aspira.sim)) fimPonteiro(); });
  cena.addEventListener("touchmove", function (e) { if (estado !== "inicio") e.preventDefault(); }, { passive: false });

  /* ---------------- botões ---------------- */
  Object.keys(FERR).forEach(function (k) {
    FERR[k].addEventListener("click", function () {
      Som.liga(); Som.toca("clique");
      if (ocupado) return;
      if (estado === "examinar") { dica("examinarFerr", true); return; }
      if (FERR_DE[estado] === k) { selecionar(k); dica(estado); if (k === "otoscopio") dica("entenderAlvo"); }
      else { dica("errada", true, NOME_FERR[FERR_DE[estado]] + "."); FERR[FERR_DE[estado]].classList.add("chama"); }
    });
  });
  el.acao.addEventListener("click", function () { // alternativa por teclado / atalho
    Som.liga(); if (ocupado) return;
    if (estado === "entender") { selecionar("otoscopio"); examina(); }
    else if (estado === "examinar") { ocupado = true; var faltam = Object.keys(SINAIS).filter(function (k) { return !achados[k]; }); faltam.forEach(function (k, i) { depois(250 + i * 500, function () { if (i === faltam.length - 1) ocupado = false; acha(k); }); }); }
    else if (estado === "incisao") {
      selecionar("miringotomo"); ocupado = true; Som.contIni("corte"); var de = REPOUSO.miringotomo;
      anima(reduz() ? 50 : 450, function (t) { var e = easeInOut(t); moveInstr({ x: de.x + (A.x - de.x) * e, y: de.y + (A.y - de.y) * e }); }, function () {
        anima(reduz() ? 400 : 1300, function (t) { var q = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }; moveInstr(q); processaCorte(q, 120); if (t >= 1) { ocupado = false; completaCorte(); } });
      });
    } else if (estado === "aspirar") {
      selecionar("aspirador"); ocupado = true; var de2 = REPOUSO.aspirador;
      anima(reduz() ? 50 : 450, function (t) { var e = easeInOut(t); moveInstr({ x: de2.x + (INC.x - de2.x) * e, y: de2.y + (INC.y - de2.y) * e }); }, function () { ocupado = false; iniciaAspira({ x: INC.x, y: INC.y }, true); ocupado = true; });
    } else if (estado === "tubo") {
      selecionar("tubo"); ocupado = true; var de3 = { x: tuboPos.x, y: tuboPos.y }, alvo = posEncaixe(0);
      anima(reduz() ? 80 : 600, function (t) { var e = easeInOut(t); tuboPos = { x: de3.x + (alvo.x - de3.x) * e, y: de3.y + (alvo.y - de3.y) * e }; desenhaTubo(tuboPos, 0, 0); }, function () {
        encosta(alvo); iniciaEmpurra(alvo);
        anima(reduz() ? 400 : 1300, function (t) { if (empurra) { empurra.prog = easeInOut(t) * .999; empurra.vel = 150; } }, function () { ocupado = false; if (empurra) { empurra.prog = 1; encaixa(); } });
      });
    }
  });
  var legendasLig = false;
  el.legendas.addEventListener("click", function () {
    legendasLig = !legendasLig; el.legendas.setAttribute("aria-pressed", legendasLig);
    el.legCorte.classList.toggle("ativo", legendasLig);
    if (estado !== "examinar") { el.legOto.classList.toggle("ativo", legendasLig); el.legOto.classList.remove("parcial"); }
  });
  // comparar: segurar para ouvir como seria sem líquido
  function comparaIni() { if (comparando) return; Som.liga(); comparando = true; el.comparar.classList.add("ativo"); Som.audicao(1, .12); pintaAudicao(audAtual); }
  function comparaFim() { if (!comparando) return; comparando = false; el.comparar.classList.remove("ativo"); Som.audicao(audAtual, .12); pintaAudicao(audAtual); }
  el.comparar.addEventListener("pointerdown", function (e) { e.preventDefault(); try { el.comparar.setPointerCapture(e.pointerId); } catch (x) {} comparaIni(); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (ev) { el.comparar.addEventListener(ev, comparaFim); });
  el.comparar.addEventListener("click", function (e) { if (e.detail === 0) { comparaIni(); setTimeout(comparaFim, 1800); } });
  el.comparar.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  el.som.setAttribute("aria-pressed", Som.mudo); el.som.setAttribute("aria-label", Som.mudo ? "Ligar o som" : "Desligar o som");
  el.som.addEventListener("click", function () { Som.liga(); var m = Som.alterna(); el.som.setAttribute("aria-pressed", m); el.som.setAttribute("aria-label", m ? "Ligar o som" : "Desligar o som"); });
  el.comecar.addEventListener("click", function () { Som.liga(); Som.toca("clique"); el.inicio.hidden = true; abertura(); });

  function estadoInicial() {
    geracao++; ocupado = false; cortando = null; levando = null; empurra = null; paraAspira(); Som.contTodos(); comparaFim();
    vista = "corte"; transicao = false; jogo.dataset.vista = "corte"; el.corte.removeAttribute("transform"); at(el.corte, "opacity", 1); at(el.oto, "opacity", 0);
    nivelCorte = NIVC0; nivelOto = NIV0; liqOtoVisivel = 1; at(el.tmAmbar, "opacity", 0); at(el.tuboCorte, "opacity", 0);
    particulas.forEach(function (p) { p.c.remove(); }); particulas = [];
    bolhasO.forEach(function (b) { b.puxa = 0; });
    at(el.baco, "opacity", .5); at(el.luz, "opacity", 0); at(el.luzFantasma, "opacity", 0); at(el.retracao, "opacity", .35); at(el.covinha, "opacity", 0);
    at(el.gota, "rx", 0); at(el.gota, "ry", 0); at(el.fenda, "opacity", 1); at(el.fendaLuz, "opacity", 1); corteProg = 0; desenhaFenda(); aspProg = 0;
    $("#leg-luz-txt").textContent = "Sem reflexo de luz"; $("#leg-tm-txt").textContent = "Tímpano âmbar, opaco";
    document.querySelectorAll(".sinal").forEach(function (s) { s.classList.remove("achado"); });
    el.legOto.querySelectorAll("g").forEach(function (g) { g.classList.remove("visto"); });
    el.legOto.classList.remove("parcial"); el.legOto.classList.toggle("ativo", legendasLig); achados = {};
    tuboFase = "oculto"; tuboS = 0; at(el.tubo, "opacity", 0); at(el.pinca, "opacity", 0); jogo.classList.remove("mostra-seta", "mostra-alvo");
    el.final.hidden = true; el.conquista.classList.remove("ativo");
    humor("neutro"); fala("Oi!"); setAudicao(1, .1); progresso(0);
    irPara("inicio"); passoVisual(0);
  }
  function reinicia() { estadoInicial(); abertura(); }
  el.reiniciar.addEventListener("click", function () { Som.liga(); el.inicio.hidden = true; reinicia(); });
  el.denovo.addEventListener("click", function () { reinicia(); el.acao.focus({ preventScroll: true }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !el.final.hidden) el.denovo.focus(); });

  function avisaAltura() { if (window.parent !== window) try { window.parent.postMessage({ tipo: "jogo-tubo:altura", altura: document.documentElement.scrollHeight }, "*"); } catch (e) {} }
  window.addEventListener("resize", avisaAltura); window.addEventListener("load", avisaAltura);

  estadoInicial(); Som.audicao(1, .05); requestAnimationFrame(laco);
  window.JOGO_TUBO = {
    estado: function () { return estado; }, ocupado: function () { return ocupado; }, vista: function () { return vista; },
    tela: function (x, y) { var p = svg.createSVGPoint(); p.x = x; p.y = y; var q = p.matrixTransform(svg.getScreenCTM()); return { x: q.x, y: q.y }; },
    achados: function () { return Object.keys(achados); }, A: A, B: B, INC: INC, DIR: DIR, CANAL: CANAL, SINAIS: SINAIS, OFF: OFF, EMPURRAO: EMPURRAO, LEN0: LEN0,
    tubo: function () { return { x: tuboPos.x, y: tuboPos.y, fase: tuboFase }; }, encaixe: function () { return posEncaixe(0); },
    progresso: function () { return { corte: corteProg, aspira: aspProg, audicao: audAtual }; }, log: Som.log, rota: function () { return Som.rota; }
  };
})();
