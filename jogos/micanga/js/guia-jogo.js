/* Guia na cena · Missão miçanga */
(function () {
  "use strict";
  var A = function () { return window.JOGO.alvos(); };
  GUIA.inicia({
    passo: function (c) {
      if (c.estado === "luz") return { num: 1, texto: "Arraste a <b>luz</b> até o nariz", gesto: "arrastar", pos: "base", botao: "#btn-acao",
        alvo: function () { var l = A().luz; return [l.x, l.y]; }, para: function () { var n = A().nariz; return { alvo: [n.x - 6, n.y - 2] }; } };
      if (c.estado === "gancho") return { num: 2, texto: "Siga o <b>pontilhado</b>: passe o gancho por cima da miçanga", gesto: "arrastar", pos: "base", botao: "#btn-acao",
        alvo: function () { var r = A().trilho; return r ? [r[0].x, r[0].y] : null; },
        rota: function () { var r = A().trilho; if (!r) return null; var o = []; for (var i = 0; i < r.length; i += 3) o.push([r[i].x, r[i].y]); o.push([r[r.length - 1].x, r[r.length - 1].y]); return o; } };
      if (c.estado === "puxar") return { num: 3, texto: "Segure e <b>puxe</b> para fora, na diagonal ↘", gesto: "arrastar", pos: "base", botao: "#btn-acao",
        alvo: function () { var m = A().mic; return [m.x, m.y]; }, para: function () { var u = A().U; return [u.x * 56, u.y * 56]; } };
      if (c.estado === "respirar") return { num: null, texto: "Pronto! Agora a criança vai <b>respirar</b>…", semMao: true, pos: "base" };
      return null;
    }
  });
})();
