// Testes do jogo do tubo de ventilação: node ferramentas/testar.cjs [URL] [--video] [--so=mobile|desktop|escuro|reduzido|teclado]
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const pw = require("/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core");
const exe = ["/home/box/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", "/opt/google/chrome/chrome", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const URL = process.argv.find(a => /^(http|file):/.test(a)) || "http://127.0.0.1:8794/index.html";
const VIDEO = process.argv.includes("--video");
const SO = (process.argv.find(a => a.startsWith("--so=")) || "").slice(5);
const OUT = path.join(__dirname, "..", "capturas") + "/";
const RAIZ = path.join(__dirname, "..", "..", "..", "..");
const AGENDA = "https://agendarconsulta.com/perfil/dr-crysthian-de-brida-vieira-1757166921";
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); else console.log("  ok:", m); };
const iphone = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" };
const desktop = { viewport: { width: 1440, height: 900 } };
const espera = ms => new Promise(r => setTimeout(r, ms));

async function abre(b, opts, tag) {
  const ctx = await b.newContext(opts); const t0 = Date.now(); const p = await ctx.newPage();
  p.on("console", m => { if (m.type() === "error" || m.type() === "warning") erros.push(`[${tag}] console ${m.type()}: ${m.text()}`); });
  p.on("pageerror", e => erros.push(`[${tag}] pageerror: ${e}`));
  p.on("requestfailed", r => erros.push(`[${tag}] falhou: ${r.url()}`));
  p.on("request", r => { const u = r.url(); if (!/^(http:\/\/127\.0\.0\.1|data:|file:|blob:)/.test(u)) erros.push(`[${tag}] pedido externo: ${u}`); });
  return { ctx, p, t0 };
}
function dedo(p, cdp) {
  if (!cdp) return { toque: false, down: async (x, y) => { await p.mouse.move(x, y); await p.mouse.down(); }, move: (x, y) => p.mouse.move(x, y), up: () => p.mouse.up(), tap: (x, y) => p.mouse.click(x, y) };
  const f = { toque: true,
    down: (x, y) => cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }),
    move: (x, y) => cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y, id: 1 }] }),
    up: () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }) };
  f.tap = async (x, y) => { await f.down(x, y); await espera(40); await f.up(); };
  return f;
}
const tela = (p, x, y) => p.evaluate(([x, y]) => JOGO_TUBO.tela(x, y), [x, y]);
const estado = p => p.evaluate(() => JOGO_TUBO.estado());
const J = p => p.evaluate(() => ({ A: JOGO_TUBO.A, B: JOGO_TUBO.B, INC: JOGO_TUBO.INC, DIR: JOGO_TUBO.DIR, CANAL: JOGO_TUBO.CANAL, SINAIS: JOGO_TUBO.SINAIS, OFF: JOGO_TUBO.OFF, EMP: JOGO_TUBO.EMPURRAO }));
async function aguarda(p, e, ms = 9000) { await p.waitForFunction(e => JOGO_TUBO.estado() === e && !JOGO_TUBO.ocupado(), e, { timeout: ms }); }
async function tocaEl(p, d, sel) { const r = await p.$eval(sel, el => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); await d.tap(r.x, r.y); }
async function shot(p, nome) { await p.screenshot({ path: OUT + nome + ".png" }); console.log("  captura", nome); }
// posição do dedo para que a PONTA do instrumento fique em (x,y) no desenho
const dedoPara = async (p, d, g, x, y) => tela(p, x, y + (d.toque ? g.OFF : 0));

async function jogar(b, opts, tag, toque, extra = {}) {
  console.log(`\n== ${tag}`);
  const { ctx, p, t0 } = await abre(b, { ...opts, ...extra.ctx }, tag);
  await p.goto(URL + (extra.q || ""), { waitUntil: "load" });
  const cdp = toque ? await ctx.newCDPSession(p) : null; const d = dedo(p, cdp);
  const L = extra.lento ? 1.6 : 1, cap = n => extra.semCapturas ? null : shot(p, (extra.prefixo || tag + "-") + n);
  const W = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
  ok(W.sw <= W.w, `[${tag}] sem rolagem horizontal (${W.sw}/${W.w})`);
  if (tag === "mobile") ok(W.sh <= W.h + 2, `[${tag}] jogo cabe na tela do iPhone (${W.sh}/${W.h})`);
  await cap("01-inicio"); await espera(500 * L);
  await tocaEl(p, d, "#btn-comecar"); await espera(1500); await cap("02-abertura-som-nitido");
  await aguarda(p, "entender", 12000);
  const g = await J(p);
  if (toque) ok(await p.evaluate(() => JOGO_TUBO.rota()) === "stream", `[${tag}] iPhone: áudio via MediaStream → <audio>`);
  ok((await p.evaluate(() => JOGO_TUBO.progresso().audicao)) < .4, `[${tag}] audição abafada com líquido`);
  ok(await p.getAttribute("#f-otoscopio", "aria-pressed") === "true", `[${tag}] o otoscópio já vem selecionado`); let n;
  await cap("03-entender-liquido"); await espera(700 * L);
  // comparar (segurar)
  const rc = await p.$eval("#btn-comparar", el => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await d.down(rc.x, rc.y); await espera(300); ok(/compara/i.test(await p.textContent("#aud-txt")), `[${tag}] segurar "comparar" mostra som sem líquido`);
  await espera(1100 * L); await d.up(); await espera(500 * L);
  n = await tela(p, g.CANAL.x, g.CANAL.y); await d.tap(n.x, n.y);
  await espera(600); await cap("04-zoom-otoscopio");
  await aguarda(p, "examinar"); await espera(300); await cap("05-otoscopia-timpano");
  for (const k of ["nivel", "bolhas", "martelo"]) { const s = g.SINAIS[k]; n = await tela(p, s.x, s.y); await d.tap(n.x, n.y); await espera(700 * L); }
  await espera(400); await cap("06-sinais-encontrados");
  await aguarda(p, "incisao", 9000); await espera(400 * L);
  // incisão: errar a ferramenta primeiro
  await tocaEl(p, d, "#f-aspirador"); await espera(200); ok(/Miringótomo/.test(await p.textContent("#dica")), `[${tag}] ferramenta errada → dica certa`);
  await espera(500 * L);
  await tocaEl(p, d, "#f-miringotomo"); await espera(500 * L);
  let a = await dedoPara(p, d, g, g.A.x, g.A.y); await d.down(a.x, a.y);
  const y0 = await p.evaluate(() => scrollY);
  for (let i = 1; i <= 24; i++) { const q = await dedoPara(p, d, g, g.A.x + (g.B.x - g.A.x) * i / 24, g.A.y + (g.B.y - g.A.y) * i / 24); await d.move(q.x, q.y); await espera(45 * L); if (i === 14) await cap("07-incisao"); }
  await d.up(); await aguarda(p, "aspirar"); await espera(300); await cap("08-incisao-feita");
  await espera(400 * L);
  await tocaEl(p, d, "#f-aspirador"); await espera(500 * L);
  a = await dedoPara(p, d, g, g.INC.x, g.INC.y); await d.down(a.x, a.y);
  for (let i = 0; i < 70; i++) { await d.move(a.x + Math.sin(i) * .6, a.y + Math.cos(i) * .6); await espera(70); if (i === 26) await cap("09-aspirando"); if (await estado(p) !== "aspirar") break; }
  await d.up(); await aguarda(p, "tubo"); await espera(200); await cap("10-timpano-limpo");
  ok(await p.evaluate(() => scrollY) === y0, `[${tag}] arrastar não rolou a página`);
  await espera(400 * L);
  await tocaEl(p, d, "#f-tubo"); await espera(600 * L);
  await cap("11-tubo-pronto");
  const tb = await p.evaluate(() => JOGO_TUBO.tubo()), alvo = await p.evaluate(() => JOGO_TUBO.encaixe());
  const empurrar = async (frac, passos, pausa, capt) => {
    let s = await dedoPara(p, d, g, alvo.x, alvo.y); await d.down(s.x, s.y); await espera(60);
    for (let i = 1; i <= passos; i++) { const k = frac * g.EMP * i / passos; const q = await dedoPara(p, d, g, alvo.x + g.DIR.x * k, alvo.y + g.DIR.y * k); await d.move(q.x, q.y); await espera(pausa); if (capt && i === Math.round(passos * .7)) await cap(capt); }
    await d.up();
  };
  // levar o tubo até a incisão (no mesmo gesto já começa a empurrar)
  a = await dedoPara(p, d, g, tb.x, tb.y); await d.down(a.x, a.y);
  for (let i = 1; i <= 16; i++) { const q = await dedoPara(p, d, g, tb.x + (alvo.x - tb.x) * i / 16, tb.y + (alvo.y - tb.y) * i / 16); await d.move(q.x, q.y); await espera(35 * L); }
  await d.up(); await espera(500);
  ok((await p.evaluate(() => JOGO_TUBO.tubo().fase)) === "empurrar", `[${tag}] tubo encostou na incisão`);
  if (extra.testaSoltura) { await empurrar(.45, 8, 25); await espera(500); ok(await estado(p) === "tubo" && /Quase/.test(await p.textContent("#dica")), `[${tag}] soltar cedo: o tubo volta ("Quase!")`); }
  await empurrar(1.15, 24, 34 * L, "12-empurrando-tubo");
  await espera(120); await cap("13-clic-encaixou");
  await p.waitForFunction(() => JOGO_TUBO.estado() === "ouvir", null, { timeout: 5000 });
  ok(true, `[${tag}] audição volta sozinha após o clique`);
  await espera(1700); await cap("14-som-voltou");
  await p.waitForFunction(() => JOGO_TUBO.estado() === "fim", null, { timeout: 8000 }); await espera(900); await cap("15-que-alivio");
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 8000 }); await espera(900 * L); await cap("16-final");
  ok((await p.evaluate(() => JOGO_TUBO.progresso().audicao)) === 1, `[${tag}] audição nítida no final`);
  ok(await p.$eval("#btn-agendar", a => a.href) === AGENDA, `[${tag}] CTA agendar com link correto`);
  const txt = await p.textContent("#tela-final");
  ok(/não substitui a consulta/i.test(txt) && !/garant|sem dor|indolor|cura|tcharam/i.test(txt), `[${tag}] texto final CFM (sem promessas)`);
  if (extra.fimEspera) await espera(extra.fimEspera);
  const log = await p.evaluate(() => JOGO_TUBO.log.slice());
  await tocaEl(p, d, "#btn-denovo"); await espera(300);
  ok(await p.$eval("#tela-final", e => e.hidden), `[${tag}] "Jogar de novo" reinicia`);
  const video = p.video(); await ctx.close();
  return { video: video ? await video.path() : null, log, t0, p: null };
}

async function teclado(b) {
  console.log("\n== teclado");
  const { ctx, p } = await abre(b, desktop, "teclado");
  await p.goto(URL, { waitUntil: "load" });
  await p.focus("#btn-comecar"); await p.keyboard.press("Enter"); await aguarda(p, "entender", 12000);
  await p.focus("#btn-acao");
  for (const e of ["examinar", "incisao", "aspirar", "tubo"]) { await p.keyboard.press("Enter"); await aguarda(p, e, 12000); }
  await p.keyboard.press("Enter");
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 15000 });
  ok(true, "[teclado] jogo completo só com teclado");
  ok(await p.$eval("#dica", e => e.getAttribute("aria-live")) === "polite", "[teclado] dica com aria-live");
  await ctx.close();
}

async function video(b) {
  const dir = "/tmp/jogo-tubo-video"; fs.rmSync(dir, { recursive: true, force: true });
  const r = await jogar(b, iphone, "video", true, { ctx: { recordVideo: { dir, size: { width: 430, height: 932 } } }, lento: true, semCapturas: true, fimEspera: 3500 });
  // renderiza o áudio offline com os mesmos eventos, nos mesmos instantes
  const dur = (Date.now() - r.t0) / 1000 + 1;
  const ATRASO = 0.27; // o gravador de vídeo começa ~0,27 s depois da criação da página (medido)
  const ev = r.log.map(e => ({ n: e.n, t: (e.t - r.t0) / 1000 - ATRASO, a: e.a }));
  const { ctx, p } = await abre(b, {}, "render"); await p.goto(URL, { waitUntil: "load" });
  const b64 = await p.evaluate(async ([ev, dur]) => { const buf = await SONS_TUBO.renderiza(ev, dur, 44100); let s = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, [ev, dur]);
  await ctx.close();
  fs.writeFileSync("/tmp/jogo-tubo-audio.wav", Buffer.from(b64, "base64"));
  const mp4 = path.join(RAIZ, "jogo-tubo.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", r.video, "-i", "/tmp/jogo-tubo-audio.wav", "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-preset", "medium", "-r", "30", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", mp4]);
  console.log("VIDEO:", mp4, fs.statSync(mp4).size, "bytes;", ev.length, "eventos de som");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await pw.chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  if (VIDEO) await video(b);
  else {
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
