// Testes do jogo da lavagem nasal: node ferramentas/testar.cjs [--so=mobile|desktop|escuro|reduzido|teclado] [--video=/caminho.webm]
const path = require("path");
require("./teste-base.cjs")({
  dir: path.join(__dirname, ".."), primeiro: "erro", sequencia: ["inclinar", "apertar", "respirar"],
  async jogar(T, extra) {
    const { p, ok, tag } = T;
    await T.aguarda("erro"); await T.shot("02-cabeca-para-tras");
    // segurar e apertar (cabeça para trás) até tossir
    const ini = { x: 120, y: 160 };
    let q = await T.tela(ini.x, ini.y); await T.d.down(q.x, q.y);
    for (let i = 1; i <= 50; i++) { q = await T.tela(ini.x, ini.y + Math.min(50, i * 5)); await T.d.move(q.x, q.y); await T.espera(70); if (i === 18) await T.shot("03-soro-na-garganta"); if (/Engasgou/.test(await p.textContent("#dica-titulo"))) break; }
    await T.d.up();
    ok(/Engasgou/.test(await p.textContent("#dica-titulo")), `[${tag}] cabeça para trás: soro vai para a garganta e tosse`);
    await T.espera(250); await T.shot("04-tosse");
    await T.aguarda("inclinar");
    // inclinar: arrastar a testa em arco ao redor do pescoço
    const a = await T.alvos(), r = Math.hypot(a.testa.x - a.pivo.x, a.testa.y - a.pivo.y), a0 = Math.atan2(a.testa.y - a.pivo.y, a.testa.x - a.pivo.x);
    const arco = []; for (let i = 0; i <= 24; i++) { const ang = a0 + (48 * Math.PI / 180) * Math.min(1, i / 18); arco.push({ x: a.pivo.x + Math.cos(ang) * r, y: a.pivo.y + Math.sin(ang) * r }); }
    await T.arrasta(arco, 45, async i => { if (i === 10) await T.shot("05-inclinando"); });
    await T.aguarda("apertar"); await T.espera(200); await T.shot("06-boca-aberta");
    if (extra.erro) { // pressão forte demais
      q = await T.tela(120, 120); await T.d.down(q.x, q.y); for (let i = 1; i <= 12; i++) { q = await T.tela(120, 120 + i * 10); await T.d.move(q.x, q.y); await T.espera(50); }
      ok(/suave/i.test(await p.textContent("#dica-titulo")), `[${tag}] pressão forte demais mostra dica "Mais suave"`); await T.d.up(); await T.espera(400);
    }
    q = await T.tela(120, 120); await T.d.down(q.x, q.y);
    for (let i = 1; i <= 140; i++) { q = await T.tela(120 + Math.sin(i / 5) * 2, 120 + Math.min(52, i * 6)); await T.d.move(q.x, q.y); await T.espera(60);
      if (i === 22) await T.shot("07-soro-entrando"); if (i === 55) await T.shot("08-saindo-pelo-outro-lado"); if (await T.estado() !== "apertar") break; }
    await T.d.up();
    await T.aguarda("respirar"); await T.espera(200); await T.shot("09-nariz-limpo");
    await T.espera(3000); await T.shot("10-respirando");
    await T.espera(1500); await T.shot("11-sucesso");
  }
});
