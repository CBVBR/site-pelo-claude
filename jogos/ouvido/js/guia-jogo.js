/* Guia na cena · Ouvido limpinho */
(function () {
  "use strict";
  var A = function () { return window.JOGO.alvos(); };
  GUIA.inicia({
    passo: function (c) {
      if (c.estado === "posicionar") return { num: 1, texto: "Segure a orelha e <b>puxe para cima e para trás</b> ↗", gesto: "arrastar", pos: "base", botao: "#btn-acao",
        alvo: function () { var o = A().orelha; return [o.x, o.y]; }, para: function () { var u = A().U1; return [u.x * 62, u.y * 62]; } };
      if (c.estado === "lavar") return { num: 2, texto: "<b>Segure</b> o dedo na fresta escura para lavar", gesto: "segurar", pos: "base", botao: "#btn-acao",
        alvo: function () { var f = A().fresta; return [f.x, f.y]; } };
      if (c.estado === "retirar") return { num: 3, texto: "Segure a cera e <b>puxe para baixo</b> ↓", gesto: "arrastar", pos: "alto", botao: "#btn-acao",
        alvo: function () { var m = A().centro; return [m.x, m.y]; }, para: function () { var u = A().U2; return [u.x * 62, u.y * 62]; } };
      if (c.estado === "ouvir") return { num: null, texto: "Escute… a audição está <b>voltando</b>", semMao: true, pos: "base" };
      return null;
    }
  });
})();
