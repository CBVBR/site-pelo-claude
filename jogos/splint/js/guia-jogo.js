/* Guia na cena · Missão splint */
(function () {
  "use strict";
  var S = function () { return window.JOGO_SPLINT; };
  GUIA.inicia({
    passo: function (c) {
      if (c.estado === "cortar") return { num: 1, texto: "Toque no <b>nó azul</b> para cortar o ponto ✂", gesto: "tocar", pos: "esq", botao: "#btn-acao",
        alvo: function () { var n = S().NO; return [n.x, n.y]; } };
      if (c.estado === "puxarA" || c.estado === "puxarB") return { num: 2, texto: c.estado === "puxarA" ? "Segure o splint e <b>puxe devagar</b> ↘" : "Agora o <b>outro lado</b>: segure e puxe ↘", gesto: "arrastar", pos: "esq", botao: "#btn-acao",
        alvo: function () { var f = S().frente(); return f ? [f.x, f.y] : null; }, para: function () { var u = S().U; return [u.x * 60, u.y * 60]; } };
      if (c.estado === "respirar") return { num: null, texto: "O ar volta a passar… <b>respire junto</b>", semMao: true, pos: "esq" };
      return null;
    }
  });
})();
