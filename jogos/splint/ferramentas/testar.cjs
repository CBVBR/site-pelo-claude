// Testes do jogo do splint: node ferramentas/testar.cjs [URL] [--video] [--so=mobile|desktop|teclado|escuro]
const fs = require("fs"), path = require("path");
const pw = require("/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core");
const exe = ["/home/box/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", "/opt/google/chrome/chrome", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const URL = process.argv.find(a => /^(http|file):/.test(a)) || "http://127.0.0.1:8761/index.html";
const VIDEO = process.argv.includes("--video");
const SO = (process.argv.find(a => a.startsWith("--so=")) || "").slice(5);
const OUT = path.join(__dirname, "..", "capturas") + "/";
const AGENDA = "https://agendarconsulta.com/perfil/dr-crysthian-de-brida-vieira-1757166921";
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); else console.log("  ok:", m); };
const iphone = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" };
const desktop = { viewport: { width: 1440, height: 900 } };
const espera = ms => new Promise(r => setTimeout(r, ms));

async function abre(b, opts, tag) {
  const ctx = await b.newContext(opts); const p = await ctx.newPage();
  p.on("console", m => { if (m.type() === "error" || m.type() === "warning") erros.push(`[${tag}] console ${m.type()}: ${m.text()}`); });
  p.on("pageerror", e => erros.push(`[${tag}] pageerror: ${e}`));
  p.on("requestfailed", r => erros.push(`[${tag}] falhou: ${r.url()}`));
  p.on("request", r => { if (!r.url().startsWith("http://127.0.0.1") && !r.url().startsWith("data:") && !r.url().startsWith("file:")) erros.push(`[${tag}] pedido externo: ${r.url()}`); });
  return { ctx, p };
}
// "dedo" via CDP (gera pointer events do tipo touch) ou mouse
function dedo(p, cdp) {
  if (!cdp) return {
    down: async (x, y) => { await p.mouse.move(x, y); await p.mouse.down(); },
    move: async (x, y) => p.mouse.move(x, y), up: async () => p.mouse.up(),
    tap: async (x, y) => p.mouse.click(x, y)
  };
  let ux = 0, uy = 0;
  const f = {
    down: async (x, y) => { ux = x; uy = y; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); },
    move: async (x, y) => { ux = x; uy = y; await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y, id: 1 }] }); },
    up: async () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
  };
  f.tap = async (x, y) => { await f.down(x, y); await espera(40); await f.up(); };
  return f;
}
const tela = (p, x, y) => p.evaluate(([x, y]) => JOGO_SPLINT.tela(x, y), [x, y]);
const estado = p => p.evaluate(() => JOGO_SPLINT.estado());
async function aguardaEstado(p, e, ms = 5000) { await p.waitForFunction(e => JOGO_SPLINT.estado() === e && !JOGO_SPLINT.ocupado(), e, { timeout: ms }); }
async function tocaEl(p, d, sel) { const r = await p.$eval(sel, el => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); await d.tap(r.x, r.y); }
async function shot(p, nome) { await p.screenshot({ path: OUT + nome + ".png" }); console.log("  captura", nome); }

async function puxar(p, d, frac, passos, pausa, capt) {
  const f = await p.evaluate(() => { const f = JOGO_SPLINT.frente(); return { f, U: JOGO_SPLINT.U, P: JOGO_SPLINT.PUXAO }; });
  const a = await tela(p, f.f.x, f.f.y);
  await d.down(a.x, a.y); await espera(60);
  for (let i = 1; i <= passos; i++) {
    const k = frac * f.P * i / passos; const q = await tela(p, f.f.x + f.U.x * k, f.f.y + f.U.y * k);
    await d.move(q.x, q.y); await espera(pausa);
    if (capt && i === Math.round(passos * .72)) await shot(p, capt);
  }
  await d.up();
}

async function jogar(b, opts, tag, toque, extra = {}) {
  console.log(`\n== ${tag}`);
  const { ctx, p } = await abre(b, { ...opts, ...extra.ctx }, tag);
  await p.goto(URL + (extra.q || ""), { waitUntil: "load" });
  const cdp = toque ? await ctx.newCDPSession(p) : null; const d = dedo(p, cdp);
  const lento = extra.lento ? 1.8 : 1;
  const W = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
  ok(W.sw <= W.w, `[${tag}] sem rolagem horizontal (${W.sw}/${W.w})`);
  if (tag === "mobile") ok(W.sh <= W.h + 2, `[${tag}] jogo cabe na tela do iPhone (${W.sh}/${W.h})`);
  const pre = extra.prefixo || tag + "-";
  if (!extra.semCapturas) await shot(p, pre + "01-inicio");
  await espera(400 * lento);
  await tocaEl(p, d, "#btn-comecar"); await aguardaEstado(p, "cortar");
  // a tesoura já vem selecionada e o ponto fica em destaque
  const NO = await p.evaluate(() => JOGO_SPLINT.NO);
  ok(await p.getAttribute("#btn-tesoura", "aria-pressed") === "true", `[${tag}] a tesoura já vem selecionada`);
  if (!extra.semCapturas) await shot(p, pre + "02-passo1-cortar");
  await espera(500 * lento);
  // deslizar a tesoura sobre o nó
  const de = await tela(p, 432, 236); await d.down(de.x, de.y);
  for (let i = 1; i <= 18; i++) { const q = await tela(p, 432 + (NO.x - 2 - 432) * i / 18, 236 + (NO.y + 3 - 236) * i / 18); await d.move(q.x, q.y); await espera(25 * lento); }
  await espera(120); if (!extra.semCapturas) await shot(p, pre + "03-ponto-cortado");
  await d.up();
  await aguardaEstado(p, "puxarA");
  const y0 = await p.evaluate(() => scrollY);
  await espera(400 * lento);
  if (extra.testaSoltura) { // soltar cedo → splint volta
    await puxar(p, d, .45, 8, 20);
    await espera(500); ok(await estado(p) === "puxarA", `[${tag}] soltar cedo não retira o splint`);
    ok(/Quase/.test(await p.textContent("#dica")), `[${tag}] dica "Quase!"`);
  }
  await puxar(p, d, 1.15, 22, 34 * lento, extra.semCapturas ? null : pre + "04-puxando-splint");
  await espera(110); if (!extra.semCapturas) await shot(p, pre + "05-plop");
  await aguardaEstado(p, "puxarB");
  ok(await p.evaluate(() => scrollY) === y0, `[${tag}] arrastar não rolou a página`);
  await espera(500 * lento);
  await puxar(p, d, 1.15, 22, 30 * lento);
  await aguardaEstado(p, "respirar");
  await espera(400 * lento); if (!extra.semCapturas) await shot(p, pre + "06-passo3-respirar");
  ok(/sozinho/.test(await p.textContent("#dica")) && !/Toque/.test(await p.textContent("#dica")), `[${tag}] dica de respiração automática`);
  // a respiração começa sozinha (~2 s); não é preciso tocar
  await espera(2800); if (!extra.semCapturas) await shot(p, pre + "07-ar-passando");
  await p.waitForFunction(() => JOGO_SPLINT.estado() === "fim", { timeout: 16000 });
  await espera(500); if (!extra.semCapturas) await shot(p, pre + "08-alivio");
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 8000 });
  await espera(900 * lento); if (!extra.semCapturas) await shot(p, pre + "09-final");
  ok(await estado(p) === "fim", `[${tag}] chegou ao fim`);
  ok(await p.$eval("#btn-agendar", a => a.href) === AGENDA, `[${tag}] CTA agendar com link correto`);
  const txt = await p.textContent("#tela-final");
  ok(/não substitui a consulta/i.test(txt) && !/sem dor|indolor|garant/i.test(txt), `[${tag}] texto final CFM (sem promessas)`);
  const nomes = new Set((await p.evaluate(() => JOGO_SPLINT.sons())).map(e => e.n));
  const faltam = ["clique", "tesoura", "rangidoIni", "rangidoSet", "pop", "pouso", "sopro", "inspira", "expira", "alivio"].filter(n => !nomes.has(n));
  ok(!faltam.length, `[${tag}] todos os sons tocaram${faltam.length ? " (faltam " + faltam + ")" : ""}`);
  const au = await p.evaluate(() => JOGO_SPLINT.audio());
  ok(au.estado === "running" && !au.mudo, `[${tag}] áudio ligado por padrão após o 1º toque (${JSON.stringify(au)})`);
  if (toque) ok(au.ios && au.silencioso, `[${tag}] iPhone: <audio> silencioso ativo (ignora a chave de silencioso)`);
  if (extra.fimEspera) await espera(extra.fimEspera);
  if (extra.audio) { // trilha sonora renderizada offline (OfflineAudioContext), t=0 no toque em "Começar"
    const t0 = await p.evaluate(() => performance.timeOrigin + JOGO_SPLINT.sons()[0].t);
    const b64 = await p.evaluate(([t0, d]) => JOGO_SPLINT.renderizaAudio(t0, d), [t0, extra.audio.dur]);
    fs.writeFileSync(extra.audio.arquivo, Buffer.from(b64, "base64")); console.log("  áudio offline:", extra.audio.arquivo);
  }
  // jogar de novo
  await tocaEl(p, d, "#btn-denovo"); await espera(300);
  ok(await estado(p) === "cortar" && await p.$eval("#tela-final", e => e.hidden), `[${tag}] "Jogar de novo" reinicia`);
  const video = p.video(); await ctx.close();
  return video ? await video.path() : null;
}

async function teclado(b) {
  console.log("\n== teclado");
  const { ctx, p } = await abre(b, desktop, "teclado");
  await p.goto(URL, { waitUntil: "load" });
  await p.focus("#btn-comecar"); await p.keyboard.press("Enter"); await aguardaEstado(p, "cortar");
  await p.focus("#btn-acao");
  for (const e of ["puxarA", "puxarB"]) { await p.keyboard.press("Enter"); await aguardaEstado(p, e, 6000); }
  await p.keyboard.press("Enter"); // puxa o segundo splint; a respiração começa sozinha em seguida
  await aguardaEstado(p, "respirar", 8000);
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 20000 });
  ok(true, "[teclado] jogo completo só com teclado");
  ok(await p.$eval("#dica", e => e.getAttribute("aria-live")) === "polite", "[teclado] dica com aria-live");
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await pw.chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  if (VIDEO) {
    const dir = "/tmp/jogo-video"; fs.rmSync(dir, { recursive: true, force: true });
    const v = await jogar(b, iphone, "video", true, { ctx: { recordVideo: { dir, size: { width: 430, height: 932 } } }, lento: true, semCapturas: true, fimEspera: 2800, audio: { arquivo: dir + "/som.wav", dur: 42 } });
    console.log("VIDEO:", v);
  } else {
    if (!SO || SO === "mobile") await jogar(b, iphone, "mobile", true, { prefixo: "mobile-" });
    if (!SO || SO === "desktop") await jogar(b, desktop, "desktop", false, { testaSoltura: true, prefixo: "desktop-" });
    if (!SO || SO === "escuro") await jogar(b, iphone, "escuro", true, { ctx: { colorScheme: "dark" }, prefixo: "escuro-" });
    if (!SO || SO === "reduzido") await jogar(b, iphone, "reduzido", true, { ctx: { reducedMotion: "reduce" }, semCapturas: true });
    if (!SO || SO === "teclado") await teclado(b);
  }
  await b.close();
  console.log(erros.length ? "\nERROS:\n" + erros.join("\n") : "\nTUDO OK");
  process.exit(erros.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
