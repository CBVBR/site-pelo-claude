/* Guia na cena (instrução dentro da imagem). Cada jogo define seus passos em js/guia-jogo.js:
   GUIA.inicia({ passo: function (c) { return { texto, num, alvo, para, gesto, botao, pos } | null } })
   - texto: instrução curta (aceita <b>); num: número do passo (null = passivo)
   - alvo: seletor/elemento SVG, ou [x,y] em coordenadas do SVG, ou função que devolve um deles
   - para: [dx,dy] em unidades do SVG (arrasto) ou { alvo: ... } para um ponto de chegada
   - gesto: "tocar" | "arrastar" | "segurar" | "soltar"; botao: seletor(es) do botão a destacar
   - pos: "topo" | "base" | "alto" (padrão: automático, longe do alvo)
   A mão some quando a pessoa age e volta depois de alguns segundos parada. */
(function () {
  "use strict";
  var G = window.GUIA = {}, ESPERA = 4200;
  var MAO = '<svg viewBox="0 0 54 62" aria-hidden="true"><g fill="#fff" stroke="#13304f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M13 34c-4-3-8 1-6 5l6 11c3 6 8 10 15 10h7c8 0 13-6 13-14V36c0-3-2-5-5-5-2 0-3 1-4 2-1-3-3-4-5-4-2 0-3 1-4 2V10a5.500 5.500 0 0 0-11 0v28z"/><path d="M33 33v8M41 35v7" fill="none" stroke-width="2" opacity=".55"/></g></svg>';
  var NS = "http://www.w3.org/2000/svg";
  function reduz() { return document.documentElement.classList.contains("reduzido") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }

  G.inicia = function (cfg) {
    var jogo = document.getElementById("jogo"), cena = document.getElementById("cena"), svg = document.getElementById("svg");
    if (!jogo || !cena || !svg) return;
    var raiz = document.createElement("div"); raiz.className = "guia"; raiz.setAttribute("aria-hidden", "true"); raiz.hidden = true;
    raiz.innerHTML = '<svg class="guia-trilha" xmlns="' + NS + '"><defs></defs><line x1="0" y1="0" x2="0" y2="0" hidden/><path class="ponta" d="" hidden/></svg>' +
      '<div class="guia-alvo" hidden><i class="guia-anel"></i><i class="guia-anel b"></i><i class="guia-miolo"></i><span class="guia-mao">' + MAO + '</span></div>' +
      '<div class="guia-rotulo base" hidden><span class="guia-num">1</span><span class="guia-txt"></span></div><div class="guia-aviso"></div>';
    cena.appendChild(raiz);
    var tri = raiz.querySelector(".guia-trilha"), linha = tri.querySelector("line"), ponta = tri.querySelector("path"), alvoEl = raiz.querySelector(".guia-alvo"),
      rot = raiz.querySelector(".guia-rotulo"), num = raiz.querySelector(".guia-num"), txt = raiz.querySelector(".guia-txt"), aviso = raiz.querySelector(".guia-aviso");
    var passo = null, quieto = false, tIdle = 0, tAviso = 0, ultTexto = "", destacados = [], mudo = false;

    function ponto(a) { // → {x,y} em px relativos à cena
      if (typeof a === "function") a = a();
      if (!a) return null;
      var cr = cena.getBoundingClientRect();
      if (Array.isArray(a)) { var m = svg.getScreenCTM(); if (!m) return null; return { x: a[0] * m.a + a[1] * m.c + m.e - cr.left, y: a[0] * m.b + a[1] * m.d + m.f - cr.top }; }
      if (typeof a === "string") a = document.querySelector(a);
      if (a && a.getBoundingClientRect) { var r = a.getBoundingClientRect(); if (!r.width && !r.height) return null; return { x: r.left + r.width / 2 - cr.left, y: r.top + r.height / 2 - cr.top }; }
      if (typeof a.x === "number") return a;
      return null;
    }
    function escala() { var m = svg.getScreenCTM(); return m ? Math.sqrt(m.a * m.a + m.b * m.b) : 1; }
    function desenha() {
      if (!passo) return;
      var p = passo.alvo ? ponto(passo.alvo) : null, cr = cena.getBoundingClientRect();
      var rota = passo.rota ? (typeof passo.rota === "function" ? passo.rota() : passo.rota) : null;
      if (rota && rota.length > 1) { rotaPx = rota.map(ponto).filter(Boolean); if (rotaPx.length < 2) rotaPx = null; p = rotaPx ? rotaPx[0] : p; } else rotaPx = null;
      var tem = !!p && !passo.semMao;
      alvoEl.hidden = !tem; tri.style.display = tem ? "" : "none";
      var q = null;
      if (tem) {
        alvoEl.style.transform = "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px)";
        var g = passo.gesto || "tocar";
        alvoEl.className = "guia-alvo " + g + (quieto ? " quieto" : "") + (rotaPx ? " rota" : "");
        if (!rotaPx) alvoEl.style.opacity = "";
        else if (!reduz() && !quieto && !rafId) rafId = requestAnimationFrame(laco);
        else if (reduz() || quieto) alvoEl.style.opacity = "";
        q = null;
        if (g === "arrastar" && passo.para) {
          var pa = passo.para; if (typeof pa === "function") pa = pa();
          if (Array.isArray(pa)) { var s = escala(); q = { x: p.x + pa[0] * s, y: p.y + pa[1] * s }; } else if (pa && pa.alvo) q = ponto(pa.alvo);
        }
        if (q) {
          alvoEl.style.setProperty("--dx", (q.x - p.x).toFixed(1) + "px"); alvoEl.style.setProperty("--dy", (q.y - p.y).toFixed(1) + "px");
          var dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, ex = q.x, ey = q.y, nx = -uy, ny = ux;
          linha.removeAttribute("hidden"); ponta.removeAttribute("hidden");
          linha.setAttribute("x1", p.x.toFixed(1)); linha.setAttribute("y1", p.y.toFixed(1)); linha.setAttribute("x2", (ex - ux * 8).toFixed(1)); linha.setAttribute("y2", (ey - uy * 8).toFixed(1));
          ponta.setAttribute("d", "M" + (ex + ux * 10).toFixed(1) + "," + (ey + uy * 10).toFixed(1) + " L" + (ex - ux * 10 + nx * 12).toFixed(1) + "," + (ey - uy * 10 + ny * 12).toFixed(1) + " L" + (ex - ux * 10 - nx * 12).toFixed(1) + "," + (ey - uy * 10 - ny * 12).toFixed(1) + " Z");
        } else { linha.setAttribute("hidden", ""); ponta.setAttribute("hidden", ""); }
        tri.classList.toggle("quieto", quieto);
      } else { linha.setAttribute("hidden", ""); ponta.setAttribute("hidden", ""); }
      // posição do rótulo: longe do alvo
      var pos = passo.pos;
      if (!pos) { var h = cr.height; var ref = q ? (p.y + q.y) / 2 : (p ? p.y : h); pos = ref > h * .5 ? "topo" : "base"; }
      rot.className = "guia-rotulo " + (pos === "alto" ? "alto" : pos === "topo" ? "topo" : pos === "esq" ? "base esq" : "base") + (rot.dataset.novo === "1" ? " novo" : "");
    }
    /* rota: a mão percorre uma lista de pontos (útil quando o caminho não é uma reta) */
    var rotaPx = null, rafId = 0;
    function laco(ts) {
      rafId = 0; if (!rotaPx || quieto || !passo) return;
      var T = 2600, k = (ts % T) / T, a = rotaPx, p0;
      if (k < .14) p0 = a[0]; else if (k > .86) p0 = a[a.length - 1];
      else { var u = (k - .14) / .72; u = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; var L = 0, c = [0]; for (var i = 1; i < a.length; i++) { L += Math.hypot(a[i].x - a[i - 1].x, a[i].y - a[i - 1].y); c.push(L); }
        var d = u * L, j = 1; while (j < a.length - 1 && c[j] < d) j++; var f = (d - c[j - 1]) / ((c[j] - c[j - 1]) || 1); p0 = { x: a[j - 1].x + (a[j].x - a[j - 1].x) * f, y: a[j - 1].y + (a[j].y - a[j - 1].y) * f }; }
      alvoEl.style.transform = "translate(" + p0.x.toFixed(1) + "px," + p0.y.toFixed(1) + "px)";
      alvoEl.style.opacity = (k < .06 ? k / .06 : k > .92 ? (1 - k) / .08 : 1).toFixed(2);
      rafId = requestAnimationFrame(laco);
    }
    function destaque(sels) {
      var novos = [];
      (sels ? [].concat(sels) : []).forEach(function (s) { var b = typeof s === "string" ? document.querySelector(s) : s; if (b) novos.push(b); });
      destacados.forEach(function (b) { if (novos.indexOf(b) < 0) b.classList.remove("guia-destaque"); });
      novos.forEach(function (b) { b.classList.add("guia-destaque"); });
      destacados = novos;
    }
    function avalia() {
      var e = jogo.dataset.estado || "inicio", v = jogo.dataset.vista || "";
      var novo = null;
      try { novo = cfg.passo({ estado: e, vista: v, jogo: jogo, cena: cena, svg: svg, ativo: function (s) { var b = document.querySelector(s); return !!b && b.getAttribute("aria-pressed") === "true"; } }); } catch (x) { novo = null; }
      var chave = novo ? (novo.texto + "|" + (novo.gesto || "") + "|" + (novo.num == null ? "" : novo.num)) : "";
      if (!novo || mudo) { passo = null; raiz.hidden = true; destaque(null); ultTexto = ""; return; }
      raiz.hidden = false;
      var mudou = chave !== ultTexto; passo = novo;
      if (mudou) { ultTexto = chave; txt.innerHTML = novo.texto; num.textContent = novo.num == null ? "•" : novo.num; num.className = "guia-num" + (novo.num == null ? " passivo" : "");
        rot.hidden = false; rot.dataset.novo = "1"; quieto = false; clearTimeout(tIdle); }
      else rot.dataset.novo = "0";
      destaque(novo.botao);
      desenha();
    }
    G.atualiza = avalia;
    G.desenha = desenha;

    /* some quando a pessoa age; volta depois de alguns segundos parada */
    function agiu() { if (!passo) return; quieto = true; alvoEl.style.opacity = ""; alvoEl.classList.add("quieto"); tri.classList.add("quieto"); clearTimeout(tIdle); }
    function parou() { clearTimeout(tIdle); tIdle = setTimeout(function () { quieto = false; desenha(); }, ESPERA); }
    cena.addEventListener("pointerdown", agiu, true);
    cena.addEventListener("pointerup", parou, true); cena.addEventListener("pointercancel", parou, true);
    document.querySelectorAll(".ferramentas button, #btn-acao").forEach(function (b) { b.addEventListener("click", function () { agiu(); parou(); }); });
    document.addEventListener("keydown", function () { agiu(); parou(); }, true);

    /* avisos de feedback (quando o jogo mostra um alerta na dica) aparecem também dentro da cena */
    var dica = document.getElementById("dica"), dt = document.getElementById("dica-titulo");
    if (dica && dt) {
      new MutationObserver(function (rs) {
        var attr = rs.some(function (r) { return r.type === "attributes" && r.target === dica; });
        if (attr && dica.classList.contains("alerta")) {
          var t = dt.textContent.trim(); if (!t || /^passo\b/i.test(t)) return;
          aviso.textContent = t; aviso.classList.add("on"); clearTimeout(tAviso); tAviso = setTimeout(function () { aviso.classList.remove("on"); }, 2800);
        }
      }).observe(dica, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] });
    }
    new MutationObserver(function () { avalia(); }).observe(jogo, { attributes: true, attributeFilter: ["data-estado", "data-vista", "class"] });
    document.querySelectorAll(".ferramenta").forEach(function (b) { new MutationObserver(function () { avalia(); }).observe(b, { attributes: true, attributeFilter: ["aria-pressed", "disabled"] }); });
    window.addEventListener("resize", function () { setTimeout(desenha, 60); });
    setInterval(function () { if (passo && !document.hidden) desenha(); }, 300);
    avalia();
    G.estado = function () { return { visivel: !raiz.hidden && !!passo, texto: passo ? txt.textContent : "", quieto: quieto, mao: !alvoEl.hidden, destacados: destacados.length }; };
  };
})();
