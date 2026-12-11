// Testes do jogo da miçanga: node ferramentas/testar.cjs [--so=mobile|desktop|escuro|reduzido|teclado] [--video=/caminho.webm]
const path = require("path");
require("./teste-base.cjs")({
  dir: path.join(__dirname, ".."), primeiro: "luz", sequencia: ["gancho", "puxar", "respirar"],
  async jogar(T, extra) {
    const { p, ok, tag } = T;
    await T.aguarda("luz");
    await T.tapSvg(300, 300); await T.espera(150);
    ok(/luz/i.test(await p.textContent("#dica")), `[${tag}] dica pede a luz`);
    // a luz já vem selecionada: basta arrastar o foco até o nariz (arrasto relativo, de qualquer ponto da cena)
    const L = (await T.alvos()).luz, N = (await T.alvos()).nariz, ini = { x: 120, y: 300 };
    await T.arrasta(T.linha(ini, { x: ini.x + N.x - L.x, y: ini.y + N.y - L.y }, 20), 30, async i => { if (i === 9) await T.shot("02-escuro-procurando"); });
    await T.aguarda("gancho"); await T.espera(300); await T.shot("03-iluminado");
    let a = await T.alvos();
    ok(a.trilho && a.trilho.length > 10, `[${tag}] o gancho já vem selecionado, com o caminho tracejado`);
    if (extra.erro) { // apontar direto para a miçanga (em vez de passar por cima) a leva mais para dentro
      await T.arrasta([a.ponta, { x: 372, y: 246 }, { x: 362, y: 243 }, { x: 352, y: 242 }, { x: 346, y: 246 }], 60);
      const b = await T.alvos(); ok(b.empurroes > 0 && b.mic.x < a.mic.x, `[${tag}] empurrar pela frente aprofunda a miçanga (${a.mic.x.toFixed(1)} → ${b.mic.x.toFixed(1)})`);
      ok(/Empurrou/i.test(await p.textContent("#dica")), `[${tag}] dica ensina a não empurrar`);
      await T.shot("03b-empurrou"); await T.espera(800); a = await T.alvos();
    }
    // sem o erro: gesto "desleixado", deslocado 14 unidades do desenho e só aproximado: a tolerância tem que bastar
    const R = a.trilho, desl = extra.erro ? 0 : 14, pts = [];
    for (let i = 0; i < R.length; i += 2) pts.push({ x: R[i].x + desl, y: R[i].y + desl * .6 });
    await T.arrasta(pts, 26, async i => { if (i === 12) await T.shot("04-gancho-por-cima"); });
    await T.aguarda("puxar"); await T.espera(200); await T.shot("05-encaixado");
    a = await T.alvos();
    if (extra.erro) {
      await T.arrasta(T.linha(a.mic, { x: a.mic.x + a.U.x * 30, y: a.mic.y + a.U.y * 30 }, 8), 25);
      await T.espera(500); ok(await T.estado() === "puxar", `[${tag}] soltar cedo não tira a miçanga`);
      ok(/Quase/.test(await p.textContent("#dica")), `[${tag}] dica "Quase!"`); a = await T.alvos();
    }
    await T.arrasta(T.linha(a.mic, { x: a.mic.x + a.U.x * 84, y: a.mic.y + a.U.y * 84 }, 22), 34, async i => { if (i === 16) await T.shot("06-puxando"); });
    await T.espera(90); await T.shot("07-plop");
    await T.aguarda("respirar"); await T.espera(300); await T.shot("08-respirar");
    await T.espera(2900); await T.shot("09-ar-passando");
    await T.espera(1500); await T.shot("10-sucesso");
  }
});
