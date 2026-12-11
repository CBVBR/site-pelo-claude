// Testes do jogo do NightLase: node ferramentas/testar.cjs [URL] [--so=mobile|desktop|escuro|reduzido|teclado]
// Requer um servidor em jogos/nightlase (python3 -m http.server 8762). Capturas em jogos/nightlase/capturas/.
const fs = require("fs"), path = require("path");
const pw = require(["/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core"].find(p => fs.existsSync(p)) || "playwright-core");
const exe = ["/home/box/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", "/opt/google/chrome/chrome", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const URL = process.argv.find(a => /^(http|file):/.test(a)) || "http://127.0.0.1:8762/index.html";
const SO = (process.argv.find(a => a.startsWith("--so=")) || "").slice(5);
const OUT = path.join(__dirname, "..", "capturas") + "/";
const AGENDA = "https://agendarconsulta.com/perfil/dr-crysthian-de-brida-vieira-1757166921";
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); else console.log("  ok:", m); };
const iphone = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" };
const desktop = { viewport: { width: 1440, height: 900 } };
const espera = ms => new Promise(r => setTimeout(r, ms));

async function abre(b, opts, tag) {
  const { inicio, ...o } = opts; const ctx = await b.newContext(o); if (inicio) inicio.t = Date.now(); const p = await ctx.newPage();
  p.on("console", m => { if (m.type() === "error" || m.type() === "warning") erros.push(`[${tag}] console ${m.type()}: ${m.text()}`); });
  p.on("pageerror", e => erros.push(`[${tag}] pageerror: ${e}`));
  p.on("requestfailed", r => erros.push(`[${tag}] falhou: ${r.url()}`));
  p.on("request", r => { const u = r.url(); if (!/^(http:\/\/127\.0\.0\.1|data:|file:|blob:)/.test(u)) erros.push(`[${tag}] pedido externo: ${u}`); });
  return { ctx, p };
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
const J = (p, fn, arg) => p.evaluate(fn, arg);
const tela = (p, x, y) => p.evaluate(([x, y]) => JOGO_NIGHTLASE.tela(x, y), [x, y]);
const estado = p => p.evaluate(() => JOGO_NIGHTLASE.estado());
async function aguarda(p, e, ms = 12000) { await p.waitForFunction(e => JOGO_NIGHTLASE.estado() === e && !JOGO_NIGHTLASE.ocupado(), e, { timeout: ms }); }
async function tocaEl(p, d, sel) { const r = await p.$eval(sel, el => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); await d.tap(r.x, r.y); }
async function shot(p, nome, on) { if (!on) return; await p.screenshot({ path: OUT + nome + ".png" }); console.log("  captura", nome); }

// varre a área marcada em zigue-zague (o alvo do laser fica acima do dedo no toque)
async function varre(p, d, lento, capt) {
  const off = d.toque ? await J(p, () => JOGO_NIGHTLASE.OFF) : { x: 0, y: 0 };
  const linhas = (await J(p, () => JOGO_NIGHTLASE.linhas())).filter((l, i) => i % 2 === 0);
  const ponto = async (x, y) => tela(p, x - off.x, y - off.y);
  let q = await ponto(linhas[0].a, linhas[0].y); await d.down(q.x, q.y);
  let n = 0;
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i], ida = i % 2 === 0, a = ida ? l.a - 4 : l.b + 4, b = ida ? l.b + 4 : l.a - 4, passos = Math.max(2, Math.ceil(Math.abs(b - a) / 11));
    for (let k = 0; k <= passos; k++) { q = await ponto(a + (b - a) * k / passos, l.y); await d.move(q.x, q.y); await espera(14 * lento); n++;
      if (capt && n === 90) await shot(p, capt, true);
      if (await estado(p) !== "consulta") { await d.up(); return; } }
  }
  for (let r = 0; r < 4 && await estado(p) === "consulta"; r++) { // repasse nos pontos que faltaram
    const falta = await J(p, () => JOGO_NIGHTLASE.faltando());
    for (const c of falta.slice(0, 60)) { q = await ponto(c.x, c.y); await d.move(q.x, q.y); await espera(30 * lento); if (await estado(p) !== "consulta") break; }
  }
  await d.up();
}

async function jogar(b, opts, tag, toque, extra = {}) {
  console.log(`\n== ${tag}`);
  const { ctx, p } = await abre(b, { ...opts, ...extra.ctx, inicio: extra.inicio }, tag);
  await p.goto(URL + (extra.q || ""), { waitUntil: "load" });
  const cdp = toque ? await ctx.newCDPSession(p) : null; const d = dedo(p, cdp);
  const lento = extra.lento || 1, cap = !extra.semCapturas, pre = extra.prefixo || tag + "-";
  const W = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
  ok(W.sw <= W.w, `[${tag}] sem rolagem horizontal (${W.sw}/${W.w})`);
  if (tag === "mobile") ok(W.sh <= W.h + 2, `[${tag}] jogo cabe na tela do iPhone (${W.sh}/${W.h})`);
  await espera(600); await shot(p, pre + "01-inicio", cap);
  await tocaEl(p, d, "#btn-comecar"); await aguarda(p, "palato");
  await espera(1600 * lento); await shot(p, pre + "02-ronco", cap);
  // toque fora do palato -> dica
  let q = await tela(p, 420, 300); await d.tap(q.x, q.y); await espera(200);
  ok(/círculo laranja/i.test(await p.textContent("#dica")), `[${tag}] dica orienta a tocar no palato`);
  await espera(600 * lento);
  const pc = await J(p, () => JOGO_NIGHTLASE.palato()); q = await tela(p, pc.x, pc.y); await d.tap(q.x, q.y);
  await aguarda(p, "visto"); await espera(900 * lento); await shot(p, pre + "03-palato-mole", cap);
  if (cap) { await tocaEl(p, d, "#btn-legendas"); await espera(450); await shot(p, pre + "04-legendas-corte", true); await tocaEl(p, d, "#btn-legendas"); }
  await espera(900 * lento);
  q = await tela(p, 235, 300); await d.tap(q.x, q.y);  // toque na cena = ir ao consultório
  const y0 = await p.evaluate(() => scrollY);
  for (let s = 1; s <= 3; s++) {
    await aguarda(p, "consulta");
    if (s === 1) { await espera(500 * lento); await shot(p, pre + "05-consultorio", cap);
      if (cap) { await tocaEl(p, d, "#btn-legendas"); await espera(450); await shot(p, pre + "06-legendas-boca", true); await tocaEl(p, d, "#btn-legendas"); } }
    if (extra.testaCalor && s === 1) { // ficar parado num ponto: aviso e pausa de segurança
      q = await tela(p, 300, 175); await d.down(q.x, q.y);
      await p.waitForFunction(() => /Calor demais|Pausa/.test(document.querySelector("#dica").textContent), null, { timeout: 5000 }).catch(() => {});
      ok(/Calor demais|Pausa/.test(await p.textContent("#dica")), `[${tag}] aviso de calor ao parar num ponto`);
      await p.waitForFunction(() => JOGO_NIGHTLASE.pausa(), null, { timeout: 6000 }).catch(() => {});
      ok(await J(p, () => JOGO_NIGHTLASE.pausa()), `[${tag}] pausa de segurança se insistir`);
      await shot(p, pre + "07-pausa-calor", cap); await d.up(); await espera(300);
    }
    await espera(300 * lento);
    await varre(p, d, lento, s === 1 && cap ? pre + "08-laser" : null);
    if (s === 1) { await espera(500); await shot(p, pre + "09-tecido-firma", cap); }
    await p.waitForFunction(() => JOGO_NIGHTLASE.estado() === "calendario", null, { timeout: 8000 });
    if (s === 1) { await espera(1300); await shot(p, pre + "10-calendario", cap); }
    if (s < 3) await aguarda(p, "noite", 15000);
    else { await p.waitForFunction(() => JOGO_NIGHTLASE.estado() === "noite", null, { timeout: 15000 }); await espera(1800); await shot(p, pre + "13-noite-tranquila", cap); }
    if (s < 3) {
      await espera(1500 * lento); await shot(p, pre + `1${s}-noite-apos-sessao-${s}`, cap);
      ok(Math.abs(await J(p, () => JOGO_NIGHTLASE.L()) - [1, .62, .32][s]) < .01, `[${tag}] palato mais firme após a sessão ${s}`);
      await tocaEl(p, d, "#btn-acao");
    }
  }
  ok(await p.evaluate(() => scrollY) === y0, `[${tag}] arrastar não rolou a página`);
  await p.waitForFunction(() => document.querySelector(".tcharam").classList.contains("ativo"), null, { timeout: 12000 });
  await espera(700); await shot(p, pre + "14-respiracao-calma", cap);
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 8000 });
  await espera(800); await shot(p, pre + "15-final", cap);
  ok(await estado(p) === "fim", `[${tag}] chegou ao fim sem toques extras`);
  ok(await p.$eval("#btn-agendar", a => a.href) === AGENDA, `[${tag}] CTA agendar com link correto`);
  if (extra.video) { // vídeo: termina na tela final e devolve o registro de sons
    await espera(extra.fimEspera || 3000);
    const dados = await p.evaluate(() => ({ origem: performance.timeOrigin, log: JOGO_NIGHTLASE.log.map(e => ({ n: e.n, t: e.t, a: e.a })) }));
    const video = p.video(); await ctx.close();
    return { caminho: await video.path(), ...dados };
  }
  const txt = await p.textContent("#tela-final");
  ok(/não substitui a consulta/i.test(txt) && /pode reduzir/i.test(txt) && /polissonografia/i.test(txt) && !/garant|cura|definitiv|sem dor|indolor|melhor|R\$/i.test(txt), `[${tag}] texto final CFM (sem promessas)`);
  ok(!/tcharam/i.test(await p.textContent("#jogo")), `[${tag}] sem "Tcharam" no texto`);
  const sons = await J(p, () => JOGO_NIGHTLASE.log.map(e => e.n));
  ok(sons.includes("ronco") && sons.includes("pulso") && sons.includes("sucesso") && !sons.includes("tcharam"), `[${tag}] sons tocados (${[...new Set(sons)].join(", ")})`);
  await tocaEl(p, d, "#btn-denovo"); await espera(400);
  ok(await estado(p) === "palato" && await p.$eval("#tela-final", e => e.hidden), `[${tag}] "Jogar de novo" reinicia`);
  await ctx.close();
}

async function teclado(b) {
  console.log("\n== teclado");
  const { ctx, p } = await abre(b, desktop, "teclado");
  await p.goto(URL, { waitUntil: "load" });
  await p.focus("#btn-comecar"); await p.keyboard.press("Enter"); await aguarda(p, "palato");
  await p.focus("#btn-acao");
  await p.keyboard.press("Enter"); await aguarda(p, "visto");
  for (let s = 1; s <= 3; s++) {
    await p.keyboard.press("Enter"); await aguarda(p, "consulta");
    await p.focus("#btn-acao"); await p.keyboard.press("Enter");
    await aguarda(p, s < 3 ? "noite" : "fim", 20000).catch(() => {});
    await p.focus("#btn-acao");
  }
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 15000 });
  ok(true, "[teclado] jogo completo só com teclado (laser automático)");
  ok(await p.$eval("#dica", e => e.getAttribute("aria-live")) === "polite", "[teclado] dica com aria-live");
  await ctx.close();
}

// Vídeo da partida no iPhone com áudio: grava a tela, renderiza os mesmos sons (OfflineAudioContext) nos
// instantes registrados durante o jogo e junta tudo com o ffmpeg -> /workspace/site-crysthian/jogo-nightlase.mp4
async function gravaVideo(b) {
  const { execFileSync } = require("child_process");
  const dir = "/tmp/jogo-nightlase-video"; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const inicio = {};
  const r = await jogar(b, { ...iphone, deviceScaleFactor: 2 }, "video", true, { ctx: { recordVideo: { dir, size: { width: 860, height: 1864 } } }, lento: 1.6, semCapturas: true, video: true, fimEspera: 4000, inicio });
  const dur = parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", r.caminho]).toString()) ||
    parseFloat(execFileSync("ffmpeg", ["-i", r.caminho, "-f", "null", "-"], { stdio: ["ignore", "pipe", "pipe"] }).toString());
  const ev = r.log.map(e => ({ n: e.n, t: (r.origem + e.t - inicio.t) / 1000, a: e.a }));
  console.log("  vídeo", r.caminho, "duração", dur, "s; eventos de som:", ev.length);
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: "load" });
  const b64 = await p.evaluate(async ([ev, dur]) => {
    const buf = await SONS_NIGHTLASE.renderiza(ev, dur, 44100); const u = new Uint8Array(buf); let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }, [ev, dur]);
  await ctx.close();
  const wavp = dir + "/audio.wav"; fs.writeFileSync(wavp, Buffer.from(b64, "base64"));
  const saida = path.resolve(__dirname, "../../../../jogo-nightlase.mp4");
  execFileSync("ffmpeg", ["-y", "-i", r.caminho, "-i", wavp, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "medium", "-vf", "scale=860:-2",
    "-c:a", "aac", "-b:a", "160k", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-shortest", "-movflags", "+faststart", saida], { stdio: "ignore" });
  console.log("  VIDEO:", saida, fs.statSync(saida).size, "bytes");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await pw.chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  if (process.argv.includes("--video")) { await gravaVideo(b); await b.close(); console.log(erros.length ? "\nERROS:\n" + erros.join("\n") : "\nTUDO OK"); process.exit(erros.length ? 1 : 0); }
  if (!SO || SO === "mobile") await jogar(b, iphone, "mobile", true, { prefixo: "mobile-" });
  if (!SO || SO === "desktop") await jogar(b, desktop, "desktop", false, { testaCalor: true, prefixo: "desktop-" });
  if (!SO || SO === "escuro") await jogar(b, iphone, "escuro", true, { ctx: { colorScheme: "dark" }, prefixo: "escuro-" });
  if (!SO || SO === "reduzido") await jogar(b, iphone, "reduzido", true, { ctx: { reducedMotion: "reduce" }, semCapturas: true });
  if (!SO || SO === "teclado") await teclado(b);
  await b.close();
  console.log(erros.length ? "\nERROS:\n" + erros.join("\n") : "\nTUDO OK");
  process.exit(erros.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
