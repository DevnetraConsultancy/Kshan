// Pixel audit of every kind of snap: all four edges, every join, and every row and column.
// Run: node tests/audit.cjs   (SCALE=1.5 for one Windows scale; EXT=folder for another build)
"use strict";
const { chromium } = require("playwright");
const http = require("http"), path = require("path"), fs = require("fs");
const EXT = path.resolve(process.env.EXT || path.join(__dirname, ".."));

const sheet = (w, h) => `<canvas id="s" data-w="${w}" data-h="${h}px" style="display:block;width:${w};height:${h}px"></canvas><script>
  const paint=()=>{s.style.width=s.dataset.w;s.style.height=s.dataset.h;const r=s.getBoundingClientRect(),d=devicePixelRatio,W=Math.round(r.width*d),H=Math.round(r.height*d);s.width=W;s.height=H;s.style.width=W/d+"px";s.style.height=H/d+"px";const g=s.getContext("2d"),i=g.createImageData(W,H),p=new Uint32Array(i.data.buffer);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)p[y*W+x]=0xff000000|(x&255)|((y&255)<<8)|((((x>>8)&15)|(((y>>8)&15)<<4))<<16);g.putImageData(i,0,0)};paint();</script>`;
// Each device pixel holds its own column and row, 12 bits each, so any cut, repeat or shift shows.
const PAGES = {
  "/page": `<style>body{margin:0}</style>${sheet("100%", 2417)}`,
  "/wide": `<style>body{margin:0}</style>${sheet("1900px", 1501)}`,
  "/panel": `<style>body{margin:0;height:100vh;overflow:hidden}#p{position:absolute;left:101.3px;top:40.6px;width:600.5px;height:401.7px;overflow:auto;border:3px solid #f00}</style><div id="p">${sheet("100%", 1733)}</div>`,
  "/box": `<style>body{margin:0;height:2600px;background:#fff}#s{position:absolute;left:60.4px;top:77.7px}</style>${sheet("500px", 300)}`,
  "/tall": `<style>body{margin:0;height:2600px;background:#fff}#s{position:absolute;left:60px;top:80px}</style>${sheet("500px", 1700)}`
};

(async () => {
  const server = http.createServer((q, r) => r.writeHead(PAGES[q.url] ? 200 : 204, { "content-type": "text/html" }).end(PAGES[q.url] ? `<!doctype html><title>Audit</title>${PAGES[q.url]}` : "")).listen(0);
  const site = `http://localhost:${server.address().port}`;
  let bad = 0, good = 0;
  for (const scale of (process.env.SCALE || "1,1.25,1.5,2").split(",").map(Number)) {
    const ctx = await chromium.launchPersistentContext("", { channel: "chromium", viewport: null, ignoreDefaultArgs: ["--hide-scrollbars"],
      args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--enable-unsafe-extension-debugging", "--window-size=1200,800", `--force-device-scale-factor=${scale}`] });
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const ext = new URL(sw.url()).host, cdp = await ctx.browser().newBrowserCDPSession();

    async function snap(url, mode, zoom, act) {
      const p = await ctx.newPage(); await p.goto(site + url); await p.bringToFront();
      await sw.evaluate(async (z) => { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); await chrome.tabs.setZoom(t.id, z); }, zoom);
      await p.waitForTimeout(250); await p.evaluate(() => paint());
      const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
      await cdp.send("Extensions.triggerAction", { id: ext, targetId: targetInfos.find((t) => t.url === p.url()).targetId });
      await p.waitForTimeout(250);
      if (act?.before) await act.before(p);
      const next = ctx.waitForEvent("page", { predicate: (x) => x.url().includes("editor.html"), timeout: 30000 });
      await sw.evaluate(async (m) => { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); globalThis.snap(m, t); }, mode);
      if (act?.during) { await p.waitForSelector("[data-kshan]", { state: "attached" }); await act.during(p); }
      const ed = await next;
      for (let i = 0; i < 200; i++) { if (await ed.evaluate(() => !!base && !location.search.includes("new")).catch(() => false)) break; await ed.waitForTimeout(50); }
      const truth = await p.evaluate(() => {
        const e = document.scrollingElement, was = [e.scrollLeft, e.scrollTop], d = devicePixelRatio;
        const seenW = Math.round(visualViewport.width * d), seenH = Math.round(visualViewport.height * d);
        e.scrollTo(1e6, 1e6); const page = { pw: Math.round(e.scrollLeft * d) + seenW, ph: Math.round(e.scrollTop * d) + seenH }; e.scrollTo(...was);
        const r = s.getBoundingClientRect(); return { ...page, w: s.width, h: s.height, x: Math.round((r.left + scrollX) * devicePixelRatio), y: Math.round((r.top + scrollY) * devicePixelRatio), sx: Math.round(scrollX * devicePixelRatio), sy: Math.round(scrollY * devicePixelRatio), vw: Math.floor(visualViewport.width * devicePixelRatio + 0.01), vh: Math.floor(visualViewport.height * devicePixelRatio + 0.01), dpr: devicePixelRatio }; });
      // The panel's own edges come from a browser screenshot, because its size is not a whole pixel.
      if (url === "/panel") {
        await p.bringToFront();
        const look = async (end) => {
          await p.evaluate((e) => document.querySelector("#p").scrollTo(0, e ? 1e6 : 0), end); await p.waitForTimeout(200);
          const png = (await p.screenshot({ scale: "device" })).toString("base64");
          return ed.evaluate(async (b64) => {
            const bmp = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob()), c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext("2d");
            g.drawImage(bmp, 0, 0); const d = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer), at = (x, y) => d[y * c.width + x] & 0xffffff, red = 0x0000ff;
            const mid = c.height >> 2, col = c.width >> 2;
            let x = 0, y = 0; while (at(x, mid) !== red) x++; while (at(x, mid) === red) x++; while (at(col, y) !== red) y++; while (at(col, y) === red) y++;
            let w = 0, h = 0; while ((at(x + w, mid) & 255) === (w & 255) && ((at(x + w, mid) >> 16) & 15) === ((w >> 8) & 15)) w++; while (at(col, y + h) !== red) h++;
            return { w, h };
          }, png);
        };
        const top = await look(false), end = await look(true);
        truth.pw = top.w; truth.ph = end.h + await p.evaluate(() => Math.round(document.querySelector("#p").scrollTop * devicePixelRatio));
      }
      return { p, ed, truth };
    }
    // Compares every pixel with the one that belongs there. (ox, oy) is the sheet pixel at the top left.
    const compare = (ed, ox, oy, W, H, sheetW = 1e9, sheetH = 1e9) => ed.evaluate(([ox, oy, W, H, sheetW, sheetH]) => {
      const w = base.width, h = base.height, p = new Uint32Array(base.getContext("2d").getImageData(0, 0, w, h).data.buffer);
      let wrong = 0, first = "";
      const rows = new Set();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const X = x + ox, Y = y + oy, want = X >= sheetW || Y >= sheetH ? 0xffffff : (X & 255) | ((Y & 255) << 8) | ((((X >> 8) & 15) | (((Y >> 8) & 15) << 4)) << 16), v = p[y * w + x] & 0xffffff;
        if (v !== want) { wrong++; rows.add(y); if (!first) { const b = v >> 16; first = `(${x},${y}) shows sheet pixel (${(v & 255) | ((b & 15) << 8)},${((v >> 8) & 255) | ((b >> 4) << 8)}), expected (${X},${Y})`; } }
      }
      return { size: `${w}x${h}`, want: `${W}x${H}`, wrong, rows: rows.size, first };
    }, [ox, oy, W, H, sheetW, sheetH]);
    async function check(name, run) {
      if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
      let r; try { r = await run(); } catch (e) { r = { size: "", want: "?", wrong: -1, first: String(e.message).split("\n")[0] }; }
      const ok = r.size === r.want && !r.wrong; ok ? good++ : bad++;
      console.log(`${ok ? "exact" : "WRONG"}  ${String(scale * 100).padStart(3)}%  ${name.padEnd(38)} ${r.size}${ok ? "" : `  wanted ${r.want}; ${r.wrong} wrong pixels in ${r.rows} rows; first ${r.first}`}`);
      for (const p of ctx.pages().slice(1)) await p.close();
    }
    for (const zoom of (process.env.ZOOM || "1,1.1,0.67").split(",").map(Number)) {
      const at = `zoom ${Math.round(zoom * 100)}%`;
      await check(`visible view, ${at}`, async () => { const { ed, truth: t } = await snap("/page", "visible", zoom, { before: (p) => p.evaluate(() => scrollTo(0, 333)) }); return compare(ed, 0, t.sy, t.vw, t.vh); });
      await check(`full page, ${at}`, async () => { const { ed, truth: t } = await snap("/page", "full", zoom); return compare(ed, 0, 0, t.pw, t.ph, t.w, t.h); });
      await check(`full page wider than window, ${at}`, async () => { const { ed, truth: t } = await snap("/wide", "full", zoom); return compare(ed, 0, 0, t.pw, t.ph, t.w, t.h); });
      await check(`scroll to the end, ${at}`, async () => { const { ed, truth: t } = await snap("/page", "scroll", zoom, { before: (p) => p.evaluate(() => scrollTo(0, 333)) }); return compare(ed, 0, t.sy, t.pw, t.ph - t.sy, t.w, t.h); });
      await check(`full page of an inner panel, ${at}`, async () => { const { ed, truth: t } = await snap("/panel", "full", zoom); return compare(ed, 0, 0, t.pw, t.ph, t.w, t.h); });
      const click = { during: async (p) => { const r = await p.evaluate(() => { const b = s.getBoundingClientRect(); return [b.x + 30, b.y + 30]; }); await p.mouse.move(...r.map((n) => n * 1)); await p.waitForTimeout(200); await p.mouse.click(...r); } };
      if (zoom === 1) {
        await check("area: click a block", async () => { const { ed, truth: t } = await snap("/box", "area", zoom, click); return compare(ed, 0, 0, t.w, t.h); });
        await check("area: click a block taller than screen", async () => { const { ed, truth: t } = await snap("/tall", "area", zoom, click); return compare(ed, 0, 0, t.w, t.h); });
        await check("area: drag", async () => { const { ed, truth: t } = await snap("/page", "area", zoom, { during: async (p) => { await p.mouse.move(40, 60); await p.mouse.down(); await p.mouse.move(300, 200, { steps: 4 }); await p.mouse.move(440, 360); await p.mouse.up(); } });
          const e = (n) => Math.round(n * t.dpr); return compare(ed, e(40), e(60), e(440) - e(40), e(360) - e(60)); });
      }
    }
    await ctx.close();
  }
  server.close();
  console.log(`\n${good} exact, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
})();
