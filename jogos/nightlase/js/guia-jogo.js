/* Guia na cena · NightLase */
(function () {
  "use strict";
  var N = function () { return window.JOGO_NIGHTLASE; };
  GUIA.inicia({
    passo: function (c) {
      var n = N(); if (!n) return null;
      if (c.estado === "palato") return { num: 1, texto: "Toque no <b>palato mole</b>, o círculo laranja que vibra", gesto: "tocar", pos: "base", botao: "#btn-acao",
        alvo: function () { var p = n.palato(); return [p.x, p.y]; } };
      if (c.estado === "visto") return { num: null, texto: "É o palato mole. Já vamos ao <b>consultório</b>…", semMao: true, pos: "base", botao: "#btn-acao" };
      if (c.estado === "consulta") return { num: 2, texto: "Arraste a <b>peça de mão</b> pela área tracejada, indo e voltando", gesto: "arrastar", pos: "topo", botao: "#btn-acao",
        alvo: function () { var b = n.caixa(); return b ? [b.x0, b.y0] : null; },
        rota: function () { var b = n.caixa(); if (!b) return null; var m = (b.y0 + b.y1) / 2; return [[b.x0, b.y0], [b.x1, b.y0], [b.x1, m], [b.x0, m], [b.x0, b.y1], [b.x1, b.y1]]; } };
      if (c.estado === "contrai" || c.estado === "calendario") return { num: null, texto: "O tecido responde… <b>aguarde</b> alguns instantes", semMao: true, pos: "base" };
      if (c.estado === "noite") return { num: null, texto: n.sessao() < 3 ? "A próxima sessão começa <b>sozinha</b>…" : "Escute a respiração <b>calma</b>", semMao: true, pos: "topo", botao: n.sessao() < 3 ? "#btn-acao" : null };
      return null;
    }
  });
})();
