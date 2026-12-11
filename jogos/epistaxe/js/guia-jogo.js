/* Guia na cena · Sangramento nasal */
(function () {
  "use strict";
  GUIA.inicia({
    passo: function (c) {
      if (c.estado === "onde") return { num: 1, texto: "Toque na <b>parte mole</b> do nariz, logo abaixo do osso", gesto: "tocar", pos: "esq", botao: "#btn-a",
        alvo: "#alvo-mole" };
      if (c.estado === "cabeca") return { num: 2, texto: "Incline a cabeça para a <b>frente</b> ↓", gesto: "arrastar", pos: "esq", botao: "#btn-a",
        alvo: "#cabeca", para: [0, 52] };
      if (c.estado === "apertar") return { num: 3, texto: "<b>Segure</b> o nariz e arraste para a <b>esquerda</b> ← até a faixa verde", gesto: "arrastar", pos: "esq", botao: "#btn-acao",
        alvo: "#alvo-mole", para: [-58, 0] };
      if (c.estado === "tras") return { num: null, texto: "Cabeça para trás… veja para onde o sangue <b>vai</b>", semMao: true, pos: "esq" };
      if (c.estado === "parou") return { num: null, texto: "Dez minutos! O sangramento <b>parou</b>. Solte devagar", semMao: true, pos: "esq" };
      return null;
    }
  });
})();
