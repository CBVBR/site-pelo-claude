// Base de testes dos mini jogos (Playwright). Uso: node ferramentas/testar.cjs [--so=mobile|desktop|escuro|reduzido|teclado|ios] [--video=arquivo.webm]
const fs = require("fs"), path = require("path"), http = require("http");
const PW = ["/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core", "playwright-core"];
const pw = require(PW.find(p => { try { require.resolve(p); return true; } catch (e) { return false; } }));
const exe = ["/home/box/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", "/opt/google/chrome/chrome", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const AGENDA = "https://agendarconsulta.com/perfil/dr-crysthian-de-brida-vieira-1757166921";
const espera = ms => new Promise(r => setTimeout(r, ms));
const iphone = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" };
const desktop = { viewport: { width: 1440, height: 900 } };
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };

function servidor(raiz) {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split("?")[0]); const f = path.join(raiz, u === "/" ? "index.html" : u);
      if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
    }).listen(0, "127.0.0.1", () => res(s));
  });
}

function dedo(p, cdp) {
  if (!cdp) return { down: async (x, y) => { await p.mouse.move(x, y); await p.mouse.down(); }, move: async (x, y) => p.mouse.move(x, y), up: async () => p.mouse.up(), tap: async (x, y) => p.mouse.click(x, y) };
  const f = {
    down: async (x, y) => cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }),
    move: async (x, y) => cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y, id: 1 }] }),
    up: async () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
  };
  f.tap = async (x, y) => { await f.down(x, y); await espera(40); await f.up(); };
  return f;
}

module.exports = async function testar(cfg) {
  const raiz = path.resolve(cfg.dir), OUT = path.join(raiz, "capturas") + "/";
  const VIDEO = (process.argv.find(a => a.startsWith("--video=")) || "").slice(8);
  const SO = (process.argv.find(a => a.startsWith("--so=")) || "").slice(5);
  const erros = []; const ok = (c, m) => { if (!c) erros.push(m); else console.log("  ok:", m); };
  const srv = await servidor(raiz); const URL = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await pw.chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });

  async function sessao(opts, tag, extra = {}) {
    const ctx = await b.newContext({ ...opts, ...(extra.ctx || {}) }); const p = await ctx.newPage(); const epoch = Date.now();
    p.on("console", m => { if (m.type() === "error" || m.type() === "warning") erros.push(`[${tag}] console ${m.type()}: ${m.text()}`); });
    p.on("pageerror", e => erros.push(`[${tag}] pageerror: ${e}`));
    p.on("requestfailed", r => erros.push(`[${tag}] falhou: ${r.url()}`));
    p.on("request", r => { const u = r.url(); if (!u.startsWith("http://127.0.0.1") && !u.startsWith("data:") && !u.startsWith("blob:")) erros.push(`[${tag}] pedido externo: ${u}`); });
    await p.goto(URL + (extra.q || ""), { waitUntil: "load" });
    const toque = !!opts.hasTouch; const cdp = toque ? await ctx.newCDPSession(p) : null;
    const T = {
      p, ctx, tag, ok, epoch, d: dedo(p, cdp), lento: extra.lento ? 1.25 : 1, capt: !extra.semCapturas,
      espera: ms => espera(ms * (extra.lento ? 1.25 : 1)),
      tela: (x, y) => p.evaluate(([x, y]) => JOGO.tela(x, y), [x, y]),
      estado: () => p.evaluate(() => JOGO.estado()),
      alvos: () => p.evaluate(() => JOGO.alvos()),
      aguarda: (e, ms = 7000) => p.waitForFunction(e => JOGO.estado() === e && !JOGO.ocupado(), e, { timeout: ms }),
      shot: async nome => { if (!T.capt) return; await p.screenshot({ path: OUT + (extra.prefixo || tag + "-") + nome + ".png" }); console.log("  captura", nome); },
      tocaEl: async sel => { const r = await p.$eval(sel, el => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); await T.d.tap(r.x, r.y); },
      tapSvg: async (x, y) => { const q = await T.tela(x, y); await T.d.tap(q.x, q.y); },
      // arrasta por uma lista de pontos do desenho (coordenadas SVG)
      arrasta: async (pts, pausa = 30, cada) => {
        let q = await T.tela(pts[0].x, pts[0].y); await T.d.down(q.x, q.y); await espera(60);
        for (let i = 1; i < pts.length; i++) { q = await T.tela(pts[i].x, pts[i].y); await T.d.move(q.x, q.y); await espera(pausa * T.lento); if (cada) await cada(i); }
        await T.d.up();
      },
      // gera pontos interpolados
      linha: (a, b2, n) => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (b2.x - a.x) * i / n, y: a.y + (b2.y - a.y) * i / n })),
      segura: async (x, y, ms) => { const q = await T.tela(x, y); await T.d.down(q.x, q.y); await espera(ms * T.lento); await T.d.up(); }
    };
    return T;
  }
  async function verificaFinal(T) {
    const { p, tag } = T;
    await p.waitForSelector("#tela-final:not([hidden])", { timeout: 9000 });
    await T.espera(900); await T.shot("99-final");
    ok(await T.estado() === "fim", `[${tag}] chegou ao fim`);
    ok(await p.$eval("#btn-agendar", a => a.href) === AGENDA, `[${tag}] CTA agendar com link correto`);
    const txt = await p.textContent("#tela-final");
    ok(/não substitui a consulta/i.test(txt) && !/sem dor|indolor|garant|100%|cura definitiva/i.test(txt), `[${tag}] texto final CFM (sem promessas)`);
  }
  async function partida(opts, tag, extra = {}) {
    console.log(`\n== ${tag}`);
    const T = await sessao(opts, tag, extra);
    const W = await T.p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, sh: document.documentElement.scrollHeight, h: innerHeight }));
    ok(W.sw <= W.w, `[${tag}] sem rolagem horizontal (${W.sw}/${W.w})`);
    if (opts === iphone) ok(W.sh <= W.h + 2, `[${tag}] jogo cabe na tela do iPhone (${W.sh}/${W.h})`);
    await T.shot("01-inicio"); await T.espera(300);
    await T.tocaEl("#btn-comecar");
    const y0 = await T.p.evaluate(() => scrollY);
    await cfg.jogar(T, extra);
    ok(await T.p.evaluate(() => scrollY) === y0, `[${tag}] arrastar não rolou a página`);
    if (opts === iphone && extra.ios) ok(await T.p.evaluate(() => JOGO.viaAudioHTML()), `[${tag}] som passa pelo <audio> (MediaStream) no iPhone`);
    await verificaFinal(T);
    if (extra.fimEspera) await espera(extra.fimEspera);
    let audio = null;
    if (extra.audio) { const dur = (Date.now() - T.epoch) / 1000 + .5; audio = { b64: await T.p.evaluate(([e, d]) => JOGO.renderizaAudio(e, d), [T.epoch, dur]), dur }; }
    await T.tocaEl("#btn-denovo"); await espera(400);
    ok(await T.p.$eval("#tela-final", e => e.hidden) && await T.estado() === cfg.primeiro, `[${tag}] "Jogar de novo" reinicia`);
    const v = T.p.video(); await T.ctx.close();
    return { video: v ? await v.path() : null, audio };
  }
  async function teclado() {
    console.log("\n== teclado");
    const T = await sessao(desktop, "teclado");
    await T.p.focus("#btn-comecar"); await T.p.keyboard.press("Enter"); await T.aguarda(cfg.primeiro);
    await T.p.focus("#btn-acao");
    for (const e of cfg.sequencia) { await T.p.keyboard.press("Enter"); await T.aguarda(e, 9000); }
    await T.p.keyboard.press("Enter");
    await T.p.waitForSelector("#tela-final:not([hidden])", { timeout: 9000 });
    ok(true, "[teclado] jogo completo só com teclado");
    ok(await T.p.$eval("#dica", e => e.getAttribute("aria-live")) === "polite", "[teclado] dica com aria-live");
    await T.ctx.close();
  }
  let saida = null;
  try {
    fs.mkdirSync(OUT, { recursive: true });
    if (VIDEO) {
      const dir = "/tmp/jogo-video-" + path.basename(raiz); fs.rmSync(dir, { recursive: true, force: true });
      const r = await partida(iphone, "video", { ctx: { recordVideo: { dir, size: { width: 430, height: 932 } } }, lento: true, semCapturas: true, fimEspera: 2200, audio: true, ios: true });
      fs.copyFileSync(r.video, VIDEO); fs.writeFileSync(VIDEO.replace(/\.webm$/, ".wav"), Buffer.from(r.audio.b64, "base64"));
      console.log("VIDEO:", VIDEO);
    } else {
      if (!SO || SO === "mobile") await partida(iphone, "mobile", { ios: true });
      if (!SO || SO === "desktop") await partida(desktop, "desktop", { erro: true });
      if (!SO || SO === "escuro") await partida(iphone, "escuro", { ctx: { colorScheme: "dark" } });
      if (!SO || SO === "reduzido") await partida(iphone, "reduzido", { ctx: { reducedMotion: "reduce" }, semCapturas: true });
      if (!SO || SO === "teclado") await teclado();
    }
  } catch (e) { erros.push("EXCEÇÃO: " + (e.stack || e)); }
  await b.close(); srv.close();
  console.log(erros.length ? "\nERROS:\n" + erros.join("\n") : "\nTUDO OK");
  process.exit(erros.length ? 1 : 0);
};
module.exports.espera = espera;
