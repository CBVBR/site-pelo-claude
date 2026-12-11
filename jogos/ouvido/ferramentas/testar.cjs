// Testes do jogo do ouvido: node ferramentas/testar.cjs [--so=mobile|desktop|escuro|reduzido|teclado] [--video=/caminho.webm]
const path = require("path");
require("./teste-base.cjs")({
  dir: path.join(__dirname, ".."), primeiro: "posicionar", sequencia: ["lavar", "retirar", "ouvir"],
  async jogar(T, extra) {
    const { p, ok, tag } = T;
    await T.aguarda("posicionar"); await T.shot("02-orelha");
    let a = await T.alvos();
    const fimO = { x: a.orelha.x + a.U1.x * 105, y: a.orelha.y + a.U1.y * 105 };
    if (extra.erro) {
      await T.arrasta(T.linha(a.orelha, { x: a.orelha.x + a.U1.x * 40, y: a.orelha.y + a.U1.y * 40 }, 8), 25);
      await T.espera(500); ok(await T.estado() === "posicionar" && /Quase/.test(await p.textContent("#dica")), `[${tag}] soltar cedo: orelha volta e dica "Quase!"`);
    }
    await T.arrasta(T.linha(a.orelha, fimO, 20), 32, async i => { if (i === 15) await T.shot("03-puxando-orelha"); });
    await T.aguarda("lavar"); await T.espera(300); await T.shot("04-otoscopio-cera");
    ok(await p.getAttribute("#btn-agua", "aria-pressed") === "true", `[${tag}] o irrigador já vem selecionado`);
    ok(/fresta/i.test(await p.textContent("#dica")), `[${tag}] dica pede para segurar na fresta`);
    if (extra.erro) { // mirar no centro: dica ensina a mirar na fresta
      await T.segura(a.centro.x, a.centro.y, 700);
      ok(/fresta/i.test(await p.textContent("#dica")), `[${tag}] mirar no centro mostra a dica da fresta`);
      await T.espera(300);
    }
    // segurar na fresta, mexendo um pouquinho
    let q = await T.tela(a.fresta.x, a.fresta.y); await T.d.down(q.x, q.y);
    for (let i = 0; i < 40; i++) { q = await T.tela(a.fresta.x + Math.sin(i / 3) * 6, a.fresta.y + 2); await T.d.move(q.x, q.y); await T.espera(60); if (i === 16) await T.shot("05-lavando"); if (await T.estado() !== "lavar") break; }
    await T.d.up();
    await T.aguarda("retirar"); await T.espera(200); await T.shot("06-cera-solta");
    a = await T.alvos(); const c = { x: a.centro.x, y: a.centro.y };
    await T.arrasta(T.linha(c, { x: c.x + a.U2.x * 128, y: c.y + a.U2.y * 128 }, 22), 34, async i => { if (i === 16) await T.shot("07-puxando-cera"); });
    await T.espera(120); await T.shot("08-plop");
    await T.aguarda("ouvir"); await T.espera(400); await T.shot("09-timpano");
    await T.espera(2300); await T.shot("10-som-nitido");
    await T.espera(1600); await T.shot("11-sucesso");
  }
});
