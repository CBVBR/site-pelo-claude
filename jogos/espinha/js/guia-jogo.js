/* Guia na cena · Espinha de peixe */
(function () {
  "use strict";
  var A = function () { return window.JOGO.alvos(); };
  GUIA.inicia({
    passo: function (c) {
      if (c.estado === "lingua") return { num: 1, texto: "Segure a língua e <b>empurre para baixo</b> ↓ (diga “aaa”)", gesto: "arrastar", pos: "alto", botao: "#btn-acao",
        alvo: function () { var l = A().lingua; return [l.x, l.y]; }, para: function () { var u = A().UL; return [u.x * 56, u.y * 56]; } };
      if (c.estado === "procurar") return { num: 2, texto: "Arraste a <b>luz</b> pelas amígdalas até achar a espinha", gesto: "arrastar", pos: "alto", botao: "#btn-acao",
        alvo: function () { var l = A().luz; return [l.x, l.y]; }, para: function () { var e = A().espinha; return { alvo: [e.x, e.y] }; } };
      if (c.estado === "retirar") return { num: 3, texto: "Segure a pontinha da espinha e <b>puxe para baixo</b> ↓", gesto: "arrastar", pos: "alto", botao: "#btn-acao",
        alvo: function () { var p = A().ponta; return [p.x, p.y]; }, para: function () { var u = A().UE; return [u.x * 56, u.y * 56]; } };
      if (c.estado === "engolir") return { num: null, texto: "Espinha fora! O paciente vai <b>engolir</b>…", semMao: true, pos: "alto" };
      return null;
    }
  });
})();
