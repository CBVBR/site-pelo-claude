/* Guia na cena · Missão tubinho */
(function () {
  "use strict";
  var T = function () { return window.JOGO_TUBO; };
  GUIA.inicia({
    passo: function (c) {
      var t = T(); if (!t) return null;
      if (c.estado === "entender") return { num: 1, texto: "Toque no <b>círculo azul</b>, na entrada do ouvido", gesto: "tocar", pos: "topo", botao: "#btn-acao",
        alvo: function () { return [t.CANAL.x, t.CANAL.y]; } };
      if (c.estado === "examinar") { var f = Object.keys(t.SINAIS).filter(function (k) { return t.achados().indexOf(k) < 0; });
        if (!f.length) return { num: 2, texto: "Muito bem! Três sinais de <b>líquido</b> encontrados", semMao: true, pos: "topo" };
        return { num: 2, texto: "Toque nos <b>círculos</b> para achar os sinais de líquido (" + t.achados().length + "/3)", gesto: "tocar", pos: "topo", botao: "#btn-acao",
          alvo: function () { var p = t.SINAIS[f[0]]; return [p.x, p.y]; } }; }
      if (c.estado === "incisao") return { num: 3, texto: "Deslize a ponta sobre a <b>linha pontilhada</b> →", gesto: "arrastar", pos: "topo", botao: "#btn-acao",
        alvo: function () { return [t.A.x, t.A.y]; }, para: function () { return { alvo: [t.B.x, t.B.y] }; } };
      if (c.estado === "aspirar") return { num: 4, texto: "Encoste o aspirador na incisão e <b>segure firme</b>", gesto: "segurar", pos: "topo", botao: "#btn-acao",
        alvo: function () { return [t.INC.x, t.INC.y]; } };
      if (c.estado === "tubo") { var u = t.tubo();
        if (u.fase === "empurrar") return { num: 5, texto: "<b>Empurre</b> o tubinho na direção da seta", gesto: "arrastar", pos: "topo", botao: "#btn-acao",
          alvo: function () { var e = t.encaixe(); return [e.x, e.y]; }, para: function () { return [t.DIR.x * 50, t.DIR.y * 50]; } };
        if (u.fase === "encaixado") return { num: null, texto: "Encaixou! O ar entra no ouvido médio…", semMao: true, pos: "topo" };
        return { num: 5, texto: "Arraste o <b>tubinho</b> até a incisão", gesto: "arrastar", pos: "topo", botao: "#btn-acao",
          alvo: function () { var q = t.tubo(); return [q.x, q.y]; }, para: function () { return { alvo: [t.INC.x, t.INC.y] }; } }; }
      if (c.estado === "ouvir") return { num: null, texto: "Escute: o som voltou <b>nítido</b>", semMao: true, pos: "topo" };
      return null;
    }
  });
})();
