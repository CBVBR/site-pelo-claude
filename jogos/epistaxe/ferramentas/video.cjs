// Vídeo de demonstração (iPhone 430x932) com áudio: grava a tela com Playwright, registra os sons tocados
// (com horário), renderiza o áudio com OfflineAudioContext na própria página e junta tudo com ffmpeg.
// Uso: node ferramentas/video.cjs [URL]  → /workspace/site-crysthian/jogo-epistaxe.mp4
const fs = require("fs"), { execFileSync } = require("child_process");
const pw = require("/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core");
const exe = ["/home/box/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", "/opt/google/chrome/chrome"].find(p => fs.existsSync(p));
const URL = process.argv.find(a => /^(http|file):/.test(a)) || "http://127.0.0.1:8771/index.html";
const SAIDA = "/workspace/site-crysthian/jogo-epistaxe.mp4", DIR = "/tmp/epistaxe-video";
const espera = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
  const b = await pw.chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    recordVideo: { dir: DIR, size: { width: 430, height: 932 } } });
  const p = await ctx.newPage(); const tPagina = Date.now();
  await p.goto(URL, { waitUntil: "load" });
  const cdp = await ctx.newCDPSession(p);
  const toque = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  const tap = async (x, y) => { await toque("touchStart", x, y); await espera(60); await toque("touchEnd"); };
  const tela = (x, y) => p.evaluate(([x, y]) => JOGO_EPISTAXE.tela(x, y), [x, y]);
  const el = async s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const est = () => p.evaluate(() => JOGO_EPISTAXE.estado());
  const cabeca = async dy => { const a = await tela(300, 120); await toque("touchStart", a.x, a.y); for (let i = 1; i <= 20; i++) { await toque("touchMove", a.x, a.y + dy * i / 20); await espera(35); } await toque("touchEnd"); };
  await espera(1800);
  let r = await el("#btn-comecar"); await tap(r.x, r.y); await espera(2200);
  r = await tela(356, 178); await tap(r.x, r.y); await espera(2600);        // osso: não funciona
  r = await tela(390, 258); await tap(r.x, r.y); await espera(2400);        // parte mole
  await cabeca(-120);                                                      // para trás (erro)
  await p.waitForSelector("#tela-errou:not([hidden])", { timeout: 12000 }); await espera(3800);
  r = await el("#btn-tentar"); await tap(r.x, r.y); await espera(1500);
  await cabeca(110); await espera(1500);                                   // para frente
  const n = await tela(392, 258), esc = await p.evaluate(() => document.getElementById("svg").getScreenCTM().a);
  await toque("touchStart", n.x, n.y); let t0 = Date.now();
  while (Date.now() - t0 < 2200) { const t = (Date.now() - t0) / 1000; await toque("touchMove", n.x - 64 * esc * Math.min(.9, t * 1.2), n.y); await espera(60); }
  await toque("touchEnd"); await espera(1800);                             // soltou cedo
  await toque("touchStart", n.x, n.y); t0 = Date.now();
  while (Date.now() - t0 < 17000 && await est() === "apertar") { const t = (Date.now() - t0) / 1000; await toque("touchMove", n.x - 64 * esc * (Math.min(.9, t * 1.2) + .024 * t), n.y + Math.sin(t * 3)); await espera(80); }
  await toque("touchEnd");
  await p.waitForSelector("#tela-final:not([hidden])", { timeout: 9000 }); await espera(2500);
  await p.$eval("#tela-final", e => e.scrollTo({ top: e.scrollHeight, behavior: "smooth" })); await espera(2500);
  const dados = await p.evaluate(() => ({ origem: performance.timeOrigin, log: JOGO_EPISTAXE.log.map(e => ({ n: e.n, t: e.t, a: e.a })) }));
  await espera(500);
  const video = p.video(); await ctx.close(); const webm = await video.path();
  const dur = parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", webm]).toString());
  const eventos = dados.log.map(e => ({ n: e.n, a: e.a, t: (dados.origem + e.t - tPagina) / 1000 }));
  console.log("duração", dur.toFixed(1), "s; eventos de som:", eventos.length);
  // renderiza o áudio offline numa página limpa com os mesmos sintetizadores
  const ctx2 = await b.newContext(); const p2 = await ctx2.newPage(); await p2.goto(URL);
  const b64 = await p2.evaluate(async ([ev, dur]) => {
    const buf = await SONS_EPISTAXE.renderiza(ev, dur); const u = new Uint8Array(buf); let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s);
  }, [eventos, dur]);
  fs.writeFileSync(DIR + "/audio.wav", Buffer.from(b64, "base64")); await b.close();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-i", DIR + "/audio.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30",
    "-c:a", "aac", "-b:a", "160k", "-af", "loudnorm=I=-16:TP=-1.5", "-shortest", "-movflags", "+faststart", SAIDA]);
  console.log("VÍDEO:", SAIDA, fs.statSync(SAIDA).size, "bytes");
})().catch(e => { console.error(e); process.exit(2); });
