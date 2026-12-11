// Testes do jogo da espinha: node ferramentas/testar.cjs [--so=mobile|desktop|escuro|reduzido|teclado] [--video=/caminho.webm]
const path = require("path");
require("./teste-base.cjs")({
  dir: path.join(__dirname, ".."), primeiro: "lingua", sequencia: ["procurar", "retirar", "engolir"],
  async jogar(T, extra) {
    const { p, ok, tag } = T;
    await T.aguarda("lingua"); await T.shot("02-boca-aberta");
    let a = await T.alvos();
    if (extra.erro) {
      await T.arrasta(T.linha(a.lingua, { x: a.lingua.x, y: a.lingua.y + 40 }, 8), 25); await T.espera(500);
      ok(await T.estado() === "lingua" && /Quase/.test(await p.textContent("#dica")), `[${tag}] soltar cedo: língua volta e dica "Quase!"`);
    }
    await T.arrasta(T.linha(a.lingua, { x: a.lingua.x, y: a.lingua.y + 112 }, 20), 32, async i => { if (i === 14) await T.shot("03-abaixando-lingua"); });
    await T.aguarda("procurar"); await T.shot("04-garganta-visivel");
    await T.espera(700); ok(await p.getAttribute("#btn-luz", "aria-pressed") === "true", `[${tag}] a luz já vem selecionada`);
    // explorar: amígdala esquerda, úvula, depois a direita (arrasto relativo do foco)
    a = await T.alvos(); const L = a.luz, ini = { x: 235, y: 330 };
    const rota = [{ x: 0, y: 0 }, { x: 166 - L.x, y: 250 - L.y }, { x: 235 - L.x, y: 210 - L.y }, { x: a.espinha.x - L.x, y: a.espinha.y - L.y }];
    let pts = []; for (let i = 1; i < rota.length; i++) pts = pts.concat(T.linha({ x: ini.x + rota[i - 1].x, y: ini.y + rota[i - 1].y }, { x: ini.x + rota[i].x, y: ini.y + rota[i].y }, 10).slice(i > 1 ? 1 : 0));
    for (let k = 0; k < 14; k++) pts.push({ x: ini.x + rota[3].x + Math.sin(k) * 2, y: ini.y + rota[3].y });
    await T.arrasta(pts, 45, async i => { if (i === 6) await T.shot("05-procurando"); });
    await T.aguarda("retirar"); await T.espera(200); await T.shot("06-achou");
    ok(await p.getAttribute("#btn-pinca", "aria-pressed") === "true", `[${tag}] a pinça já vem selecionada`); await T.espera(300);
    a = await T.alvos();
    await T.arrasta(T.linha(a.ponta, { x: a.ponta.x + a.UE.x * 122, y: a.ponta.y + a.UE.y * 122 }, 22), 34, async i => { if (i === 16) await T.shot("07-puxando"); });
    await T.espera(120); await T.shot("08-tic");
    await T.aguarda("engolir"); await T.espera(300); await T.shot("09-espinha-fora");
    await T.espera(2600); await T.shot("10-engoliu");
    await T.espera(1200); await T.shot("11-sucesso");
  }
});
