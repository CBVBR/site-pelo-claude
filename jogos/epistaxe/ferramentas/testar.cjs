// Testes do jogo da epistaxe: node ferramentas/testar.cjs [URL] [--so=mobile|desktop|escuro|reduzido|teclado|ios]
// Requer um servidor estático na pasta do jogo (ex.: python3 -m http.server 8771 --bind 127.0.0.1).
const fs = require("fs"), path = require("path");
const pw = require("/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core");
const exe = ["/home/box/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", "/opt/google/chrome/chrome", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const URL = process.argv.find(a => /^(http|file):/.test(a)) || "http://127.0.0.1:8771/index.html";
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
  p.on("request", r => { const u = r.url(); if (!/^(http:\/\/127\.0\.0\.1|data:|file:|blob:)/.test(u)) erros.push(`[${tag}] pedido externo: ${u}`); });
  return { ctx, p };
}
function dedo(p, cdp) {
  if (!cdp) return { down: async (x, y) => { await p.mouse.move(x, y); await p.mouse.down(); }, move: (x, y) => p.mouse.move(x, y), up: () => p.mouse.up(), tap: (x, y) => p.mouse.click(x, y) };
  const f = {
    down: (x, y) => cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }),
    move: (x, y) => cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y, id: 1 }] }),
    up: () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
  };
  f.tap = async (x, y) => { await f.down(x, y); await espera(40); await f.up(); };
  return f;
}
const J = (p, fn, arg) => p.evaluate(fn, arg);
const tela = (p, x, y) => J(p, ([x, y]) => JOGO_EPISTAXE.tela(x, y), [x, y]);
const estado = p => J(p, () => JOGO_EPISTAXE.estado());
async function aguardaEstado(p, e, ms = 6000) { await p.waitForFunction(e => JOGO_EPISTAXE.estado() === e && !JOGO_EPISTAXE.ocupado(), e, { timeout: ms }); }
async function centro(p, sel) { return p.$eval(sel, el => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); }
async function tocaEl(p, d, sel) { const r = await centro(p, sel); await d.tap(r.x, r.y); }
let PRE = "", CAPT = true;
async function shot(p, nome) { if (!CAPT) return; await p.screenshot({ path: OUT + PRE + nome + ".png" }); console.log("  captura", PRE + nome); }

// arrasta a cabeça (dy>0 = para frente)
async function arrastaCabeca(p, d, dy, capt) {
  const a = await tela(p, 300, 120); await d.down(a.x, a.y);
  for (let i = 1; i <= 12; i++) { await d.move(a.x, a.y + dy * i / 12); await espera(30); if (capt && i === 9) await shot(p, capt); }
  await d.up();
}
// aperta o nariz e segura: arrasta para a esquerda e compensa a "mão cansada"
async function aperta(p, d, { alvo = .85, ms = 14000, soltaEm = 0, capts = [] } = {}) {
  const n = await tela(p, 392, 258); const esc = await J(p, () => { const m = document.getElementById("svg").getScreenCTM(); return m.a; });
  await d.down(n.x, n.y); const t0 = Date.now(); let feitas = 0;
  while (Date.now() - t0 < ms) {
    const t = (Date.now() - t0) / 1000, dx = 64 * (alvo + .022 * t + .02) * Math.hypot(esc, 0);
    await d.move(n.x - dx, n.y + 2 * Math.sin(t * 3)); await espera(120);
    const st = await estado(p);
    if (capts[feitas] && t * 1000 >= capts[feitas][0]) { await shot(p, capts[feitas][1]); feitas++; }
    if (soltaEm && t * 1000 >= soltaEm) break;
    if (st !== "apertar") break;
  }
  await d.up();
}

async function jogar(b, opts, tag, toque, extra = {}) {
  console.log(`\n== ${tag}`); PRE = tag + "-"; CAPT = !extra.semCapturas;
  const { ctx, p } = await abre(b, { ...opts, ...extra.ctx }, tag);
  await p.goto(URL + (extra.q || ""), { waitUntil: "load" });
  const cdp = toque ? await ctx.newCDPSession(p) : null; const d = dedo(p, cdp);
  const W = await J(p, () => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
  ok(W.sw <= W.w, `[${tag}] sem rolagem horizontal (${W.sw}/${W.w})`);
  if (toque) ok(W.sh <= W.h + 2, `[${tag}] jogo cabe na tela do iPhone (${W.sh}/${W.h})`);
  await shot(p, "01-inicio");
  await tocaEl(p, d, "#btn-comecar"); await aguardaEstado(p, "onde"); await espera(900);
  // passo 1: primeiro o osso (errado), depois a parte mole
  if (toque) { const o = await tela(p, 356, 178); await d.tap(o.x, o.y); } else await tocaEl(p, d, "#btn-b");
  await espera(700); ok(/osso/i.test(await p.textContent("#dica")), `[${tag}] apertar o osso é ineficaz (dica)`);
  ok(await estado(p) === "onde", `[${tag}] osso não avança o jogo`);
  await shot(p, "02-osso-nao-comprime");
  if (toque) { const m = await tela(p, 390, 258); await d.tap(m.x, m.y); } else await tocaEl(p, d, "#btn-a");
  await espera(500); await shot(p, "03-parte-mole");
  await aguardaEstado(p, "cabeca");
  const y0 = await J(p, () => scrollY);
  // passo 2: cabeça para trás (erro clássico)
  if (toque) await arrastaCabeca(p, d, -120, "04-arrastando-cabeca"); else await tocaEl(p, d, "#btn-b");
  await p.waitForFunction(() => JOGO_EPISTAXE.estado() === "tras");
  await espera(2600); await shot(p, "05-tras-sangue-garganta");
  await espera(1400); await shot(p, "06-tras-tosse");
  await espera(2400); await shot(p, "07-tras-enjoo");
  await p.waitForSelector("#tela-errou:not([hidden])", { timeout: 6000 }); await espera(600);
  await shot(p, "08-assim-nao");
  ok(/garganta/i.test(await p.textContent("#tela-errou")), `[${tag}] explica o erro da cabeça para trás`);
  await tocaEl(p, d, "#btn-tentar"); await aguardaEstado(p, "cabeca");
  // cabeça para frente
  if (toque) await arrastaCabeca(p, d, 110); else await tocaEl(p, d, "#btn-a");
  await aguardaEstado(p, "apertar"); await espera(400); await shot(p, "09-frente");
  // soltar cedo → recomeça
  await aperta(p, d, { ms: 2600, soltaEm: 2500 });
  await espera(300);
  ok(await J(p, () => JOGO_EPISTAXE.progresso()) === 0 && /Soltou/.test(await p.textContent("#dica")), `[${tag}] soltar cedo recomeça a contagem`);
  await shot(p, "10-soltou-cedo");
  await espera(800);
  // segurar até parar
  await aperta(p, d, { ms: 16000, capts: [[3500, "11-apertando"], [9500, "12-coagulo"]] });
  ok(["parou", "fim"].includes(await estado(p)), `[${tag}] segurou 10 min (acelerados) e o sangramento parou`);
  ok(await J(p, () => scrollY) === y0, `[${tag}] arrastar não rolou a página`);
  await espera(1200); await shot(p, "13-parou");
  await p.waitForFunction(() => JOGO_EPISTAXE.estado() === "fim", null, { timeout: 6000 });
  await espera(500); await shot(p, "14-sucesso");
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 6000 }); await espera(800);
  await shot(p, "15-final");
  ok(await p.$eval("#btn-agendar", a => a.href) === AGENDA, `[${tag}] CTA agendar com link correto`);
  const txt = await p.textContent("#tela-final");
  ok(/não substitui a consulta/i.test(txt) && /20 minutos/.test(txt) && /anticoagulantes/.test(txt) && !/garant|sem dor|cura/i.test(txt), `[${tag}] texto final completo e sem promessas`);
  if (extra.rolarFinal) { await p.$eval("#tela-final", e => e.scrollTop = e.scrollHeight); await espera(300); await shot(p, "16-final-botoes"); }
  const log = await J(p, () => JOGO_EPISTAXE.log.map(e => e.n));
  for (const s of ["gota", "toc", "aperto", "batimento", "engole", "tosse", "cospe", "enjoo", "erro", "soltou", "coagulo", "alivio", "sucesso"]) if (!log.includes(s)) erros.push(`[${tag}] som não tocou: ${s}`);
  ok(true, `[${tag}] sons disparados: ${[...new Set(log)].join(", ")}`);
  if (extra.rota) ok(await J(p, () => JOGO_EPISTAXE.rotaSom()) === extra.rota, `[${tag}] rota do som = ${extra.rota}`);
  await p.$eval("#btn-denovo", e => e.scrollIntoView({ block: "center" })); await espera(200);
  await tocaEl(p, d, "#btn-denovo"); await espera(300);
  ok(await estado(p) === "onde" && await p.$eval("#tela-final", e => e.hidden), `[${tag}] "Jogar de novo" reinicia`);
  await ctx.close();
}

async function teclado(b) {
  console.log("\n== teclado");
  const { ctx, p } = await abre(b, desktop, "teclado");
  await p.goto(URL, { waitUntil: "load" });
  await p.focus("#btn-comecar"); await p.keyboard.press("Enter"); await aguardaEstado(p, "onde");
  await p.focus("#btn-a"); await p.keyboard.press("Enter"); await aguardaEstado(p, "cabeca");
  await p.focus("#btn-a"); await p.keyboard.press("Enter"); await aguardaEstado(p, "apertar");
  await p.focus("#btn-acao"); await p.keyboard.down("Space"); await espera(13500); await p.keyboard.up("Space");
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 9000 });
  ok(true, "[teclado] jogo completo só com teclado (segurando Espaço)");
  ok(await p.$eval("#dica", e => e.getAttribute("aria-live")) === "polite", "[teclado] dica com aria-live");
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await pw.chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  if (!SO || SO === "mobile") await jogar(b, iphone, "mobile", true, { rolarFinal: true });
  if (!SO || SO === "desktop") await jogar(b, desktop, "desktop", false, { q: "?" });
  if (!SO || SO === "escuro") await jogar(b, iphone, "escuro", true, { ctx: { colorScheme: "dark" } });
  if (!SO || SO === "reduzido") await jogar(b, iphone, "reduzido", true, { ctx: { reducedMotion: "reduce" }, semCapturas: true });
  if (!SO || SO === "ios") await jogar(b, iphone, "ios-rota-audio", true, { q: "?ios=1", semCapturas: true, rota: "audio-element" });
  if (!SO || SO === "teclado") await teclado(b);
  await b.close();
  console.log(erros.length ? "\nERROS:\n" + erros.join("\n") : "\nTUDO OK");
  process.exit(erros.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
