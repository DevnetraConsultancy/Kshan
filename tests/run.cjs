// End-to-end tests in a real Chromium with the real extension and its real permissions.
// Run: npm test   (needs Playwright; set SHOTS=folder to keep pictures)
"use strict";
const { chromium } = require("playwright");
const http = require("http"), path = require("path"), fs = require("fs"), os = require("os"), assert = require("assert");
const EXT = process.env.EXT ? path.resolve(process.env.EXT) : path.resolve(__dirname, "..");
const SHOTS = process.env.SHOTS;

// Row n of a ruler has colour (n % 256, n >> 8, 200), so any row in a snap can be identified.
const ruler = (rows, h = 10) => `<div class="ruler">${Array.from({ length: rows }, (_, i) =>
  `<div style="height:${h}px;background:rgb(${i % 256},${i >> 8},200)"></div>`).join("")}</div>`;
const PAGES = {
  "/long": `<style>body{margin:0}header{position:sticky;top:0;height:50px;background:#111}#chat{position:fixed;right:10px;bottom:10px;width:80px;height:80px;background:#f0f}
    #top{position:fixed;left:0;top:60px;width:60px;height:40px;background:#0f0}</style><header></header><div id="top"></div>${ruler(400)}<div id="chat"></div>`,
  "/short": `<style>body{margin:0;background:#abc}</style><h1>Short</h1>`,
  "/inner": `<style>body{margin:0;display:flex;height:100vh;overflow:hidden}nav{width:180px;background:#222}main{flex:1;overflow:auto;border:3px solid red}</style><nav></nav><main>${ruler(300)}</main>`,
  "/two": `<style>body{margin:0}aside{position:fixed;left:0;top:0;width:300px;height:100vh;overflow:auto;background:#eee}article{margin-left:300px}</style><aside>${ruler(200)}</aside><article>${ruler(500)}</article>`,
  "/feed": `<style>body{margin:0}</style><div id="f"></div><script>let n=0;const more=()=>{for(let k=0;k<100;k++,n++){const d=document.createElement("div");d.style.cssText="height:10px;background:rgb("+n%256+","+(n>>8)+",200)";f.append(d)}};more();
    addEventListener("scroll",()=>{if(innerHeight+scrollY>document.documentElement.scrollHeight-300)more()})</script>`,
  "/block": `<style>body{margin:0;background:#fff}#b{position:absolute;left:100px;top:100px;width:300px;height:200px;background:#08f}#t{position:absolute;left:500px;top:50px;width:200px}</style><div id="b"></div><div id="t">${ruler(200)}</div>`,
  "/dialog": `<style>body{margin:0;background:#fff}dialog{width:300px;height:200px;background:#fa0;border:0}</style><dialog id="d"></dialog><script>d.showModal()</script>`,
  "/lazy": `<style>html{scroll-behavior:smooth}body{margin:0}section{height:400px;position:relative}img{position:absolute;left:0;top:0;width:200px;height:400px}b{position:absolute;left:250px;top:0;width:200px;height:400px;background:rgb(200,0,0);opacity:0;transition:opacity .4s}b.on{opacity:1}</style>${
    Array.from({ length: 12 }, (_, i) => `<section><img loading="lazy" src="/pic${i}.svg"><b></b></section>`).join("")}<script>const o=new IntersectionObserver((l)=>l.forEach((x)=>x.isIntersecting&&x.target.classList.add("on")));document.querySelectorAll("b").forEach((b)=>o.observe(b))</script>`,
  "/csp": `<style>body{margin:0}</style>${ruler(200)}`,
  "/quirks": `<style>body{margin:0}</style>${ruler(300)}`,
  "/body": `<style>html{height:100%;overflow:hidden}body{margin:0;height:100%;overflow:auto}</style>${ruler(300)}`,
  "/rtl": `<html dir="rtl"><style>body{margin:0}.ruler{width:2000px}</style>${ruler(200)}`,
  // Pictures without a size push the page down when they arrive.
  "/unsized": `<style>body{margin:0}img{display:block}</style>${Array.from({ length: 6 }, (_, i) => `<div style="height:300px;background:rgb(${i},0,200)"></div><img loading="lazy" src="/slow${i}.svg">`).join("")}`,
  "/endless": `<style>body{margin:0}</style><div style="height:90000px;background:linear-gradient(#fff,#08f)"></div>`,
  "/menu": `<style>body{margin:0;height:3000px;background:#fff}#m{position:absolute;left:100px;top:100px;width:200px;height:150px;background:#0a0}#q{margin:0;border:0;padding:0;inset:auto;left:400px;top:100px;width:200px;height:150px;background:#a0a}</style>
    <div id="m"></div><div id="q" popover></div><script>for(const k of ["pointerdown","mousedown","click","focusout"])document.addEventListener(k,(e)=>{if(e.target!==m)m.remove()});q.showPopover()</script>`,
  "/framed": `<style>body{margin:0;height:3000px}</style><iframe id="f" srcdoc="<input id=i autofocus>" style="width:400px;height:200px"></iframe>`,
  "/panelblock": `<style>body{margin:0;height:100vh;overflow:hidden;background:#fff}header{height:100px;background:#111}main{height:400px;width:600px;overflow:auto}#b{height:900px;width:300px;background:#08f}</style><header></header><main><div id="b"></div></main>`,
  "/picture.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="3000"><rect width="400" height="3000" fill="#08f"/></svg>`,
  "/page.xhtml": `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>X</title></head><body style="margin:0"><div style="height:3000px;background:#08f">x</div></body></html>`,
  "/feed.xml": `<?xml version="1.0"?><rss><a>${"<b>x</b>".repeat(300)}</a></rss>`,
  "/plain.txt": "line\n".repeat(400),
  "/file.pdf": `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 900]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF`
};
const TYPES = { svg: "image/svg+xml", xhtml: "application/xhtml+xml", xml: "text/xml", txt: "text/plain", pdf: "application/pdf" };

(async () => {
  const server = http.createServer((q, r) => {
    if (q.url === "/pic1.svg" || q.url.startsWith("/slow") || /^\/pic\d/.test(q.url)) return setTimeout(() => r.writeHead(200, { "content-type": "image/svg+xml" }).end('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="400"><rect width="200" height="400" fill="green"/></svg>'), q.url.startsWith("/slow") ? 1300 : 300);
    const body = PAGES[q.url];
    const type = TYPES[q.url.split(".")[1]], headers = { "content-type": type || "text/html" };
    if (q.url === "/csp") headers["content-security-policy"] = "default-src 'none'; style-src 'unsafe-inline'; require-trusted-types-for 'script'";
    r.writeHead(body ? 200 : 204, headers).end(!body || type ? body : `${q.url === "/quirks" ? "" : "<!doctype html>"}<title>Test ${q.url}</title>${body}`);
  }).listen(0);
  const site = `http://127.0.0.1:${server.address().port}`;
  let failed = 0, passed = 0;

  for (const dpr of (process.env.DPR || "1,1.25,2").split(",").map(Number)) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kshan-"));
    const ctx = await chromium.launchPersistentContext(dir, {
      channel: "chromium", viewport: null, acceptDownloads: true,
      ignoreDefaultArgs: ["--hide-scrollbars"], // Windows shows scrollbars, and they change the layout.
      args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--enable-unsafe-extension-debugging", "--window-size=1200,800", `--force-device-scale-factor=${dpr}`,
        `--host-resolver-rules=MAP plain.example 127.0.0.1:${new URL(site).port}`]
    });
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const ext = new URL(sw.url()).host;
    const cdp = await ctx.browser().newBrowserCDPSession();
    // The same list a person sees under "Errors" on the extensions page.
    const admin = await ctx.newPage(); await admin.goto("chrome://extensions");
    await admin.evaluate(() => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }));
    await admin.evaluate((id) => chrome.developerPrivate.updateExtensionConfiguration({ extensionId: id, errorCollection: true }), ext);
    const reported = () => admin.evaluate(async (id) => { const i = await chrome.developerPrivate.getExtensionInfo(id); return [...i.runtimeErrors, ...i.manifestErrors].map((e) => e.message); }, ext);
    const errors = [];
    sw.on("console", (m) => { if (/error|warn/.test(m.type()) || /Kshan:/.test(m.text())) errors.push(m.text()); });
    const watch = (p) => { p.on("pageerror", (e) => errors.push(String(e))); p.on("console", (m) => { if (m.type() === "error" || /Kshan:/.test(m.text())) errors.push(m.text()); }); };
    ctx.on("page", watch);

    // Pressing the toolbar button gives the extension access to this one tab, as it does for a person.
    async function press(page, mode, delay = 0) {
      await page.bringToFront();
      const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
      const target = targetInfos.find((t) => t.url === page.url());
      const popup = ctx.waitForEvent("page", { timeout: 4000 }).catch(() => null);
      await cdp.send("Extensions.triggerAction", { id: ext, targetId: target.targetId });
      const pop = await popup;
      if (pop) { await pop.waitForLoadState(); }
      await sw.evaluate(async ([m, d]) => { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); snap(m, t, d); }, [mode, delay]);
    }
    const editor = () => ctx.waitForEvent("page", { predicate: (p) => p.url().includes("editor.html"), timeout: 20000 });
    // The extension's own security policy forbids waitForFunction, so poll instead.
    async function until(ed, check) {
      for (const end = Date.now() + 15000; Date.now() < end; await new Promise((r) => setTimeout(r, 60))) if (await ed.evaluate(check).catch(() => false)) return;
      throw new Error(`Timed out: ${check}`);
    }
    async function result(ed) {
      await until(ed, () => !!base && !location.search.includes("new"));
      return ed.evaluate(() => ({ w: base.width, h: base.height, unit, mode: snap.mode, note: snap.note, crop: doc.crop }));
    }
    // Reads one column and returns the ruler rows it shows, in order.
    const rows = (ed, x, from, count, step) => ed.evaluate(([x, from, count, step]) => {
      const d = base.getContext("2d").getImageData(Math.round(x), 0, 1, base.height).data, out = [];
      for (let i = 0; i < count; i++) { const y = Math.floor((from + i * step + step / 2)) * 4; out.push(d[y + 2] === 200 ? d[y] + d[y + 1] * 256 : -1); }
      return out;
    }, [x, from, count, step]);
    const inOrder = (list, first = 0) => { const at = list.findIndex((n, i) => n !== first + i); assert.equal(at, -1, `row ${at} shows ${list[at]}`); };
    async function test(name, fn) {
      if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
      errors.length = 0;
      try { await fn(); assert.deepEqual(errors, []); passed++; console.log(`ok    ${dpr}x  ${name}`); }
      catch (e) { failed++; console.log(`FAIL  ${dpr}x  ${name}\n      ${String(e.message).split("\n").slice(0, 6).join("\n      ")}\n      ${errors.join(" | ")}`);
        console.log("      state:", JSON.stringify(await sw.evaluate(async () => ({ badge: await chrome.action.getBadgeText({}), title: await chrome.action.getTitle({}), tabs: (await chrome.tabs.query({})).map((t) => [t.active, t.url || ""]) })).catch(String)), JSON.stringify(await Promise.all(ctx.pages().map((p) => p.evaluate(() => [location.pathname, document.hidden, !!document.querySelector("[data-kshan]"), scrollY]).catch(String))))); }
      for (const p of ctx.pages().slice(1)) if (p !== admin) await p.close().catch(() => {});
    }
    async function visit(url) { const p = await ctx.newPage(); await p.goto(site + url); return p; }
    // Pastes into an ordinary page, the way a person would, and measures the picture.
    async function paste() {
      const p = await visit("/short"); await p.bringToFront();
      const got = p.evaluate(() => new Promise((r) => addEventListener("paste", async (e) => { const b = await createImageBitmap(e.clipboardData.files[0]); r([b.width, b.height]); }, { once: true })));
      await p.waitForTimeout(100); await p.keyboard.press("Control+v"); const size = await got; await p.close(); return size;
    }
    const px = (n) => Math.round(n * dpr);
    const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`);

    await test("visible view matches the window", async () => {
      const p = await visit("/long"); const e = editor(); await press(p, "visible"); const ed = await e; const r = await result(ed);
      const v = await p.evaluate(() => [document.documentElement.clientWidth, innerHeight]);
      near(r.w, px(v[0]), 1, "width"); near(r.h, px(v[1]), 1, "height");
    });
    await test("full page has every row once, and the page is put back", async () => {
      const p = await visit("/long"); await p.evaluate(() => scrollTo(0, 700)); const before = await p.evaluate(() => document.documentElement.outerHTML);
      const e = editor(); await press(p, "full"); const ed = await e; const r = await result(ed);
      near(r.h, px(4050), 1, "height"); inOrder(await rows(ed, px(300), px(50), 400, 10 * dpr));
      const right = await ed.evaluate(([x]) => { const d = base.getContext("2d").getImageData(x, 0, 1, base.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && !d[i + 1] && d[i + 2] === 255) n++; return n; }, [r.w - px(40)]);
      assert.equal(right, 0, "chat bubble must not repeat");
      const top = await ed.evaluate(([x]) => { const d = base.getContext("2d").getImageData(x, 0, 1, base.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (!d[i] && d[i + 1] === 255 && !d[i + 2]) n++; return n; }, [px(20)]);
      near(top, px(40), 1, "pinned badge appears once");
      assert.equal(await p.evaluate(() => scrollY), 700); assert.equal(await p.evaluate(() => document.documentElement.outerHTML), before);
    });
    await test("a plain http page, where the browser offers fewer features", async () => {
      const p = await ctx.newPage(); await p.goto("http://plain.example/long"); assert.equal(await p.evaluate(() => isSecureContext), false);
      const e = editor(); await press(p, "full"); const r = await result(await e); near(r.h, px(4050), 1, "height");
      const area = editor(); await press(p, "area"); await p.waitForSelector("[data-kshan]", { state: "attached" }); await p.waitForTimeout(150); await p.keyboard.press("Enter"); await result(await area);
    });
    await test("full page of an app with an inner scroll panel", async () => {
      const p = await visit("/inner"); const e = editor(); await press(p, "full"); const ed = await e; const r = await result(ed);
      near(r.h, px(3000), 1, "height"); inOrder(await rows(ed, px(100), 0, 300, 10 * dpr));
    });
    await test("full page that fits one screen", async () => {
      const p = await visit("/short"); const e = editor(); await press(p, "full"); const r = await result(await e);
      near(r.h, px(await p.evaluate(() => innerHeight)), 1, "height");
    });
    await test("strict security policy page", async () => {
      const p = await visit("/csp"); const e = editor(); await press(p, "full"); const ed = await e; await result(ed);
      inOrder(await rows(ed, px(100), 0, 200, 10 * dpr));
    });
    await test("scroll starts here and stops on Enter", async () => {
      const p = await visit("/feed"); await p.evaluate(() => scrollTo(0, 200)); const e = editor(); await press(p, "scroll");
      await p.waitForTimeout(3000); if (SHOTS && dpr === 2) await p.screenshot({ path: `${SHOTS}/pill.png` });
      await p.keyboard.press("Enter"); const ed = await e; const r = await result(ed);
      assert.ok(r.h > px(1200), `height ${r.h}`); inOrder(await rows(ed, px(100), 0, Math.floor(r.h / (10 * dpr)), 10 * dpr), 20);
      await p.waitForTimeout(200); assert.equal(await p.evaluate(() => scrollY), 200);
    });
    await test("scroll asks which part when there are two", async () => {
      const p = await visit("/two"); const e = editor(); await press(p, "scroll"); await p.waitForSelector("[data-kshan]", { state: "attached" });
      await p.mouse.move(100, 200); await p.waitForTimeout(150); await p.mouse.click(100, 200); const ed = await e; const r = await result(ed);
      near(r.h, px(2000), 1, "height"); inOrder(await rows(ed, px(100), 0, 200, 10 * dpr));
    });
    await test("area by dragging", async () => {
      const p = await visit("/block"); const e = editor(); await press(p, "area"); await p.waitForSelector("[data-kshan]", { state: "attached" });
      await p.mouse.move(120, 120); await p.mouse.down(); await p.mouse.move(200, 180, { steps: 4 }); if (SHOTS && dpr === 2) await p.screenshot({ path: `${SHOTS}/area.png` });
      await p.mouse.move(320, 220, { steps: 4 }); await p.mouse.up(); const ed = await e; const r = await result(ed);
      near(r.w, px(200), 1, "width"); near(r.h, px(100), 1, "height");
      assert.deepEqual(await ed.evaluate(() => [...base.getContext("2d").getImageData(2, 2, 1, 1).data]), [0, 136, 255, 255]);
      assert.deepEqual(await ed.evaluate(() => [...base.getContext("2d").getImageData(base.width - 1, base.height - 1, 1, 1).data]), [0, 136, 255, 255]);
    });
    await test("area by clicking a block", async () => {
      const p = await visit("/block"); const e = editor(); await press(p, "area"); await p.waitForSelector("[data-kshan]", { state: "attached" });
      await p.mouse.move(200, 200); await p.waitForTimeout(200); await p.mouse.click(200, 200); const r = await result(await e);
      near(r.w, px(300), 1, "width"); near(r.h, px(200), 1, "height");
    });
    await test("area taller than the screen, by dragging to the edge", async () => {
      const p = await visit("/block"); const e = editor(); await press(p, "area"); await p.waitForSelector("[data-kshan]", { state: "attached" });
      const vh = await p.evaluate(() => innerHeight);
      await p.mouse.move(520, 60); await p.mouse.down(); await p.mouse.move(650, vh - 2, { steps: 5 }); await p.waitForFunction(() => scrollY > 600); await p.mouse.move(650, vh - 100); await p.mouse.up();
      const ed = await e; const r = await result(ed); assert.ok(r.h > px(vh + 300), `height ${r.h}`); if (SHOTS) await ed.evaluate(() => base.convertToBlob().then((b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }))).then((d) => fs.writeFileSync(`${SHOTS}/tall-${dpr}.png`, Buffer.from(d.split(",")[1], "base64")));
      inOrder(await rows(ed, px(50), 0, Math.floor(r.h / (10 * dpr)) - 1, 10 * dpr), 1);
    });
    await test("Escape cancels and leaves nothing behind", async () => {
      const p = await visit("/block"); await press(p, "area"); await p.waitForSelector("[data-kshan]", { state: "attached" }); await p.keyboard.press("Escape"); await p.waitForTimeout(700);
      assert.equal(await p.locator("[data-kshan]").count(), 0); assert.equal(ctx.pages().filter((x) => x.url().includes("editor.html")).length, 0);
    });
    await test("area works over an open dialog", async () => {
      const p = await visit("/dialog"); const c = await p.evaluate(() => { const r = d.getBoundingClientRect(); return [r.x + 50, r.y + 50]; });
      const e = editor(); await press(p, "area"); await p.waitForSelector("[data-kshan]", { state: "attached" });
      await p.mouse.move(...c); await p.waitForTimeout(200); await p.mouse.click(...c); const r = await result(await e); assert.ok(Math.abs(r.w - px(300)) <= 34 * dpr, `width ${r.w}`);
      assert.equal(await p.locator("[data-kshan]").count(), 0);
    });
    await test("switching tabs pauses instead of snapping the wrong tab", async () => {
      const p = await visit("/long"); const e = editor(); await press(p, "full"); await p.waitForTimeout(900);
      const other = await visit("/short"); await other.bringToFront(); await other.waitForTimeout(1500); await p.bringToFront(); const ed = await e; await result(ed);
      inOrder(await rows(ed, px(300), px(50), 400, 10 * dpr));
    });
    await test("browser page falls back to the visible view with crop", async () => {
      const p = await ctx.newPage(); await p.goto("chrome://version"); const e = editor(); await press(p, "area"); const ed = await e; const r = await result(ed);
      assert.match(r.note, /Drag to choose/); await ed.mouse.move(400, 200); await ed.mouse.down(); await ed.mouse.move(600, 300, { steps: 3 }); await ed.mouse.up();
      await until(ed, () => doc.crop && $("#copy").textContent === "Copied");
    });
    await test("editor: copied on open, mark up, undo, save PNG, JPG and PDF", async () => {
      const p = await visit("/long"); const e = editor(); await press(p, "full"); const ed = await e; const r = await result(ed);
      await until(ed, () => $("#copy").textContent === "Copied");
      assert.deepEqual(await paste(), [r.w, r.h]); await ed.bringToFront();
      const drag = async (key, a, b) => { await ed.keyboard.press(key); await ed.mouse.move(...a); await ed.mouse.down(); await ed.mouse.move(...b, { steps: 6 }); await ed.mouse.up(); };
      const mid = await ed.evaluate(() => innerWidth / 2); const at = (x, y) => [mid + x, y];
      await drag("a", at(-200, 300), at(-60, 200)); await drag("r", at(-40, 180), at(120, 280)); await drag("p", at(-200, 340), at(-100, 380)); await drag("m", at(-50, 330), at(150, 330)); await drag("h", at(150, 180), at(260, 260));
      await ed.keyboard.press("n"); await ed.mouse.click(...at(-240, 180)); await ed.mouse.click(...at(-240, 230));
      await ed.keyboard.press("t"); await ed.mouse.click(...at(-150, 430)); await ed.waitForSelector(".typing:focus"); await ed.keyboard.type("Hello KS"); await ed.keyboard.press("Enter");
      assert.deepEqual(await ed.evaluate(() => doc.marks.map((m) => m.t + (m.n || ""))), ["arrow", "box", "pen", "marker", "hide", "step1", "step2", "text"]);
      if (SHOTS) await ed.screenshot({ path: `${SHOTS}/editor-${dpr}.png` });
      await drag("v", at(-240, 180), at(-260, 200)); const moved = await ed.evaluate(() => doc.marks[5].x); await ed.keyboard.press("Control+z"); assert.notEqual(await ed.evaluate(() => doc.marks[5].x), moved);
      await ed.keyboard.press("Control+z"); assert.equal(await ed.evaluate(() => doc.marks.length), 7); await ed.keyboard.press("Control+y"); assert.equal(await ed.evaluate(() => doc.marks.length), 8);
      for (const type of ["png", "jpg", "pdf"]) {
        const d = ed.waitForEvent("download"); await ed.click("#more"); await ed.click(`[data-save=${type}]`); const file = await d;
        assert.match(file.suggestedFilename(), new RegExp(`^Kshan_127\\.0\\.0\\.1_\\d{4}-\\d\\d-\\d\\d_\\d\\d-\\d\\d-\\d\\d\\.${type}$`));
        const buf = fs.readFileSync(await file.path()); assert.ok(buf.subarray(0, 4).equals({ png: Buffer.from([137, 80, 78, 71]), jpg: Buffer.from([255, 216, 255, 224]), pdf: Buffer.from("%PDF") }[type]));
        if (SHOTS) fs.writeFileSync(`${SHOTS}/out-${dpr}.${type}`, buf);
      }
      await drag("c", at(-100, 200), at(100, 300)); assert.ok(await ed.evaluate(() => doc.crop.w < base.width)); await ed.keyboard.press("Control+c"); await until(ed, () => $("#copy").textContent === "Copied");
const crop = await ed.evaluate(() => [doc.crop.w, doc.crop.h]); assert.deepEqual(await paste(), crop);
    });
    await test("keeps only the latest snap", async () => {
      const p = await visit("/short"); for (let i = 0; i < 3; i++) { const e = editor(); await press(p, "visible"); const ed = await e; await result(ed); await ed.close(); }
      const n = await sw.evaluate(async () => { const s = await KshanDB.listSnaps(); let f = 0; for (const x of s) f += (await KshanDB.getFrames(x.id)).length; return [s.length, f]; }); assert.deepEqual(n, [1, 1]);
    });
    // Opens the real toolbar panel over a page and clicks in it, as a person does.
    async function inPanel(page, code) {
      await page.bringToFront();
      const targets = async () => (await cdp.send("Target.getTargets", { filter: [{}] })).targetInfos;
      const tab = (await targets()).find((t) => t.type === "tab" && t.url === page.url());
      await cdp.send("Extensions.triggerAction", { id: ext, targetId: tab.targetId });
      let panel;
      for (let i = 0; i < 50 && !panel; i++) { await page.waitForTimeout(100); panel = (await targets()).find((t) => t.type === "page" && t.url.endsWith("/popup.html")); }
      assert.ok(panel, "the panel opens"); await page.waitForTimeout(400);
      const { sessionId } = await cdp.send("Target.attachToTarget", { targetId: panel.targetId, flatten: false });
      await cdp.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: code, userGesture: true } }) });
    }
    await test("real toolbar panel: click Full page", async () => {
      const p = await visit("/long"); const e = editor(); await inPanel(p, `document.querySelector("[data-mode=full]").click()`); const ed = await e; await result(ed);
      inOrder(await rows(ed, px(300), px(50), 400, 10 * dpr));
    });
    await test("real toolbar panel: wait 3 seconds, then snap", async () => {
      const p = await visit("/short"); const e = editor();
      await inPanel(p, `document.querySelector("[name=delay][value='3']").click(); document.querySelector("[data-mode=visible]").click()`); const began = Date.now(); const ed = await e; const took = Date.now() - began; await result(ed); assert.ok(took >= 2900 && took < 8000, `took ${took} ms`);
    });
    await test("lazy pictures, reveal effects and smooth scrolling", async () => {
      const p = await visit("/lazy"); const e = editor(); await press(p, "full"); const ed = await e; const r = await result(ed); near(r.h, px(4800), 1, "height");
      const got = await ed.evaluate(([x, h]) => Array.from({ length: 12 }, (_, i) => [...base.getContext("2d").getImageData(x, Math.round((i * 400 + 200) * h), 1, 1).data].slice(0, 3).join()), [px(50), dpr]);
      assert.deepEqual(got, Array(12).fill("0,128,0"));
      const shown = await ed.evaluate(([x, h]) => Array.from({ length: 12 }, (_, i) => [...base.getContext("2d").getImageData(x, Math.round((i * 400 + 200) * h), 1, 1).data].slice(0, 3).join()), [px(300), dpr]);
      assert.deepEqual(shown, Array(12).fill("200,0,0"));
    });
    await test("logo is drawn in the menu and editor without loading a file", async () => {
      const p = await visit("/short"); const e = editor(); await press(p, "visible"); const ed = await e; await result(ed);
      const pop = await ctx.newPage(); await pop.goto(`chrome-extension://${ext}/popup.html`);
      for (const page of [ed, pop]) assert.deepEqual(await page.evaluate(() => {
        const m = document.querySelector("svg.mark"), b = m.getBoundingClientRect(), fill = (s) => getComputedStyle(m.querySelector(s)).fill;
        return [b.width, b.height, fill("rect"), fill("path"), document.images.length];
      }), [30, 30, "rgb(0, 0, 0)", "rgb(255, 255, 255)", 0]);
    });
    await test("popup: buttons and saved choices", async () => {
      const p = await ctx.newPage(); await p.setViewportSize({ width: 264, height: 330 }); await p.goto(`chrome-extension://${ext}/popup.html`); 
      assert.equal(await p.locator("[data-mode]").count(), 4); await p.check("#autoSave"); await p.reload(); assert.ok(await p.isChecked("#autoSave")); await p.uncheck("#autoSave");
      if (SHOTS) for (const scheme of ["dark", "light"]) { await p.emulateMedia({ colorScheme: scheme }); await p.waitForTimeout(250); await p.screenshot({ path: `${SHOTS}/popup-${scheme}-${dpr}.png` }); }
    });
    await test("editor stays quiet while the window and zoom change", async () => {
      for (const url of ["/long", "/short", "/block"]) {
        const p = await visit(url); const e = editor(); await press(p, url === "/block" ? "visible" : "full"); const ed = await e; await result(ed);
        const win = await ctx.newCDPSession(ed); const { windowId } = await win.send("Browser.getWindowForTarget");
        for (let w = 1200; w > 640; w -= 45) { await win.send("Browser.setWindowBounds", { windowId, bounds: { width: w, height: 500 + (w * 7) % 400 } }); await ed.waitForTimeout(40); }
        await win.send("Browser.setWindowBounds", { windowId, bounds: { width: 1200, height: 800 } });
        for (let i = 0; i < 4; i++) { await ed.keyboard.press("0"); await ed.waitForTimeout(40); }
        await ed.mouse.move(500, 400); await ed.keyboard.down("Control"); for (let i = 0; i < 12; i++) await ed.mouse.wheel(0, i < 6 ? -200 : 200); await ed.keyboard.up("Control"); await ed.waitForTimeout(100);
      }
    });

    // ---------- Unusual pages ----------
    const picker = (p) => p.waitForSelector("[data-kshan]", { state: "attached" }).then(() => p.waitForTimeout(150));
    const color = (ed, x, y) => ed.evaluate(([x, y]) => [...base.getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3).join(), [x, y]);
    const stored = () => sw.evaluate(() => new Promise((r) => { const q = indexedDB.open("kshan"); q.onsuccess = () => { const g = q.result.transaction("frames").objectStore("frames").getAllKeys(); g.onsuccess = () => { r(new Set(g.result.map((k) => k[0])).size); q.result.close(); }; }; }));
    for (const [url, count] of [["/quirks", 300], ["/body", 300], ["/rtl", 200]]) await test(`full page: ${url}`, async () => {
      const p = await visit(url); const e = editor(); await press(p, "full"); const ed = await e; const r = await result(ed);
      near(r.h, px(count * 10), 2, "height"); inOrder(await rows(ed, px(100), 0, count, 10 * dpr)); if (url === "/rtl") near(r.w, px(2000), 2, "width");
    });
    await test("pictures without a size do not repeat or cut rows", async () => {
      const p = await visit("/unsized"); const e = editor(); await press(p, "full"); const ed = await e; const r = await result(ed);
      near(r.h, px(6 * 700), 2, "height"); const got = []; for (let i = 0; i < 6; i++) got.push(await color(ed, px(100), px(i * 700 + 150)), await color(ed, px(100), px(i * 700 + 500)));
      assert.deepEqual(got, Array.from({ length: 6 }, (_, i) => [`${i},0,200`, "0,128,0"]).flat());
    });
    if (dpr === 1) await test("a page taller than the limit stops with a note", async () => {
      const p = await visit("/endless"); const e = ctx.waitForEvent("page", { predicate: (x) => x.url().includes("editor.html"), timeout: 120000 }); await press(p, "full"); const ed = await e; const r = await result(ed);
      assert.equal(r.h, 60000); assert.match(r.note, /very long/); await until(ed, () => $("#copy").textContent === "Copied");
    });
    for (const url of ["/picture.svg", "/page.xhtml", "/feed.xml", "/plain.txt", "/file.pdf", "/pic1.svg"]) await test(`every snap answers on ${url}`, async () => {
      for (const mode of ["visible", "full", "scroll", "area"]) {
        const p = await visit(url); await p.waitForTimeout(url === "/file.pdf" ? 1200 : 100); const e = editor(); e.catch(() => {}); await press(p, mode);
        if (mode === "scroll") { await p.waitForTimeout(1200); await p.keyboard.press("Enter").catch(() => {}); }
        if (mode === "area") { await p.waitForTimeout(700); await p.keyboard.press("Enter").catch(() => {}); }
        const ed = await e.catch(() => { throw new Error(`${mode} gave nothing`); }); const r = await result(ed); assert.ok(r.w > 100 && r.h > 100, `${mode} ${r.w}x${r.h}`); if (process.env.TALK) console.log("       ", url, mode, r.w, r.h, r.note); await ed.close(); await p.close();
      }
    });
    await test("a block inside a panel is cut at the panel, not over the header", async () => {
      const p = await visit("/panelblock"); await p.evaluate(() => document.querySelector("main").scrollTo(0, 200)); const e = editor(); await press(p, "area"); await picker(p);
      await p.mouse.move(100, 300); await p.waitForTimeout(200); await p.mouse.click(100, 300); const ed = await e; const r = await result(ed); near(r.h, px(400), 1, "height"); assert.equal(await color(ed, 5, 5), "0,136,255");
    });
    // ---------- Around the page ----------
    await test("open menus stay open while an area is chosen", async () => {
      for (const [x, want] of [[200, "0,170,0"], [500, "170,0,170"]]) {
        const p = await visit("/menu"); const e = editor(); await press(p, "area"); await picker(p); await p.mouse.move(x - 5, 170); await p.waitForTimeout(200); await p.mouse.click(x, 175);
        const ed = await e; const r = await result(ed); near(r.w, px(200), 1, "width"); assert.equal(await color(ed, px(50), px(50)), want); await ed.close(); await p.close();
      }
    });
    await test("keys work when the cursor was inside a frame", async () => {
      const p = await visit("/framed"); await p.frames()[1].focus("#i"); await press(p, "area"); await picker(p); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
      assert.equal(await p.locator("[data-kshan]").count(), 0); assert.equal(await p.evaluate(() => document.activeElement.id), "f");
    });
    await test("a double press or a held Enter does not cut a snap short", async () => {
      const p = await visit("/long"); const e = editor(); await press(p, "full");
      await sw.evaluate(async () => { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); snap("full", t); });
      for (let i = 0; i < 40; i++) { await p.evaluate(() => dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true, cancelable: true }))); await p.waitForTimeout(40); }
      const r = await result(await e); near(r.h, px(4050), 1, "height");
    });
    await test("right button closes the picker without a menu", async () => {
      const p = await visit("/block"); await p.evaluate(() => addEventListener("contextmenu", (e) => { window.menus = (window.menus || 0) + !e.defaultPrevented; })); await press(p, "area"); await picker(p); await p.mouse.click(300, 300, { button: "right" }); await p.waitForTimeout(300);
      assert.equal(await p.locator("[data-kshan]").count(), 0); assert.ok(!(await p.evaluate(() => window.menus)));
    });
    await test("the buttons on the bar: Stop and Keep, and Cancel", async () => {
      const spot = async (p, dx) => { const w = await p.evaluate(() => innerWidth); await p.waitForTimeout(1600); await p.mouse.click(w / 2 + dx, 30); };
      const p = await visit("/feed"); let clicks = 0; await p.exposeFunction("clicked", () => clicks++); await p.evaluate(() => document.addEventListener("click", () => clicked())); const e = editor(); await press(p, "scroll"); await spot(p, 60); const r = await result(await e); assert.ok(r.h > px(800)); assert.equal(clicks, 0, "the page must not see the click");
      const q = await visit("/feed"); await press(q, "scroll"); await spot(q, 145); await q.waitForTimeout(1200); assert.equal(await q.locator("[data-kshan]").count(), 0); assert.equal(ctx.pages().filter((x) => x.url().includes("editor.html")).length, 1);
    });
    await test("the window changes size during a snap", async () => {
      const p = await visit("/long"); const s = await ctx.newCDPSession(p), { windowId } = await s.send("Browser.getWindowForTarget"); const e = editor(); await press(p, "full"); await p.waitForTimeout(1300);
      await s.send("Browser.setWindowBounds", { windowId, bounds: { width: 1200, height: 560 } }); const ed = await e; const r = await result(ed); await s.send("Browser.setWindowBounds", { windowId, bounds: { width: 1200, height: 800 } });
      near(r.h, px(4050), 1, "height"); inOrder(await rows(ed, px(300), px(50), 400, 10 * dpr)); await ed.close();
      const f = editor(); await press(p, "full"); await p.waitForTimeout(1300); await s.send("Browser.setWindowBounds", { windowId, bounds: { width: 900, height: 800 } }); const cut = await f; const c = await result(cut); await s.send("Browser.setWindowBounds", { windowId, bounds: { width: 1200, height: 800 } });
      assert.match(c.note, /changed size/); inOrder(await rows(cut, px(300), px(50), Math.floor((c.h - px(50)) / (10 * dpr)), 10 * dpr));
    });
    await test("closing or leaving the page during a snap leaves nothing behind", async () => {
      const before = await stored();
      const p = await visit("/long"); await press(p, "full"); await p.waitForTimeout(1300); await p.close(); await admin.waitForTimeout(800); assert.equal(await stored(), before, "closed");
      const q = await visit("/long"); await press(q, "full"); await q.waitForTimeout(1300); await q.goto(site + "/short"); await q.waitForTimeout(800); assert.equal(await stored(), before, "left");
      errors.length = 0; await sw.evaluate(() => chrome.action.setBadgeText({ text: "" }));
    });
    await test("a snap from a window without tabs still opens the editor", async () => {
      const next = ctx.waitForEvent("page"); await sw.evaluate((url) => chrome.windows.create({ url, type: "popup", width: 800, height: 600 }), site + "/long"); const p = await next; await p.waitForLoadState(); await p.waitForTimeout(500);
      const e = editor(); await sw.evaluate(async () => {
        const w = (await chrome.windows.getAll({ populate: true })).find((x) => x.type === "popup"), c = new OffscreenCanvas(400, 300); c.getContext("2d"); const blob = await c.convertToBlob();
        await KshanDB.putFrame({ id: "pop", seq: 0, blob }); await finish(w.tabs[0], { id: "pop", mode: "visible" });
      }); const r = await result(await e); assert.equal(r.w, 400);
    });
    await test("the wait counts on the tab it began on", async () => {
      const p = await visit("/block"); const e = editor(); await press(p, "visible", 3); const o = await visit("/short"); await o.bringToFront(); await o.waitForTimeout(3600); await p.bringToFront(); const ed = await e; await result(ed); assert.equal(await color(ed, px(200), px(200)), "0,136,255");
    });
    await test("the editor itself can be snapped", async () => {
      const p = await visit("/short"); const e = editor(); await press(p, "visible"); const ed = await e; await result(ed); const f = editor(); await press(ed, "full"); const r = await result(await f); assert.ok(r.w > 300);
    });
    // ---------- Editor ----------
    await test("editor: keys of a Bengali keyboard", async () => {
      const p = await visit("/short"); const e = editor(); await press(p, "visible"); const ed = await e; await result(ed);
      const key = (key, code, ctrlKey) => ed.evaluate(([key, code, ctrlKey]) => dispatchEvent(new KeyboardEvent("keydown", { key, code, ctrlKey, cancelable: true })), [key, code, !!ctrlKey]);
      await key("\u09f0", "KeyR"); assert.equal(await ed.evaluate(() => tool), "box"); await ed.mouse.move(300, 300); await ed.mouse.down(); await ed.mouse.move(400, 400, { steps: 3 }); await ed.mouse.up(); assert.equal(await ed.evaluate(() => doc.marks.length), 1);
      await key("\u0983", "KeyZ", true); assert.equal(await ed.evaluate(() => doc.marks.length), 0);
      const pop = await ctx.newPage(); await pop.goto(`chrome-extension://${ext}/popup.html`); assert.equal(await pop.evaluate(() => new Promise((r) => { buttons[2].onclick = () => r("full"); dispatchEvent(new KeyboardEvent("keydown", { key: "\u09e9", code: "Digit3" })); setTimeout(() => r("nothing"), 300); })), "full");
    });
    await test("editor: Escape puts a dragged mark back; Ctrl+S saves while typing", async () => {
      const p = await visit("/short"); const e = editor(); await press(p, "visible"); const ed = await e; await result(ed); await ed.bringToFront();
      await ed.keyboard.press("n"); await ed.mouse.click(400, 300); await ed.keyboard.press("v"); const was = await ed.evaluate(() => doc.marks[0].x); await ed.mouse.move(400, 300); await ed.mouse.down(); await ed.mouse.move(500, 350, { steps: 3 }); await ed.keyboard.press("Escape"); await ed.mouse.up(); assert.equal(await ed.evaluate(() => doc.marks[0].x), was);
      await ed.keyboard.press("t"); await ed.mouse.click(300, 400); await ed.waitForSelector(".typing:focus"); await ed.keyboard.type("Hi"); const d = ed.waitForEvent("download", { timeout: 4000 }); await ed.keyboard.press("Control+s"); await d; assert.equal(await ed.evaluate(() => doc.marks[1].text), "Hi");
    });
    await test("editor: file menu by keyboard, and Delete This Snap", async () => {
      const p = await visit("/short"); const e = editor(); await press(p, "visible"); const ed = await e; await result(ed); await ed.bringToFront();
      await ed.click("#more"); await ed.keyboard.press("ArrowDown"); await ed.keyboard.press("ArrowDown"); assert.equal(await ed.evaluate(() => document.activeElement.dataset.save), "pdf"); await ed.keyboard.press("Escape"); assert.equal(await ed.evaluate(() => document.activeElement.id), "more");
      const gone = ed.waitForEvent("close"); await ed.click("#discard"); await gone; assert.equal(await stored(), 0);
    });
    await test("switches: only save, and neither", async () => {
      const set = (o) => sw.evaluate((o) => chrome.storage.local.set(o), o);
      await set({ autoCopy: false, autoSave: true }); let p = await visit("/short"); let e = editor(); const file = new Promise((r) => ctx.on("page", (x) => x.on("download", r))); await press(p, "visible"); let ed = await e; await result(ed); assert.match((await file).suggestedFilename(), /\.png$/); await until(ed, () => $("#toast").textContent === "Saved to Downloads"); assert.equal(await ed.evaluate(() => $("#copy").textContent), "Copy"); await ed.close();
      await set({ autoCopy: false, autoSave: false }); e = editor(); await press(p, "visible"); ed = await e; await result(ed); await ed.waitForTimeout(400); assert.equal(await ed.evaluate(() => $("#toast").textContent + $("#copy").textContent), "Copy"); await set({ autoCopy: true });
    });
    await test("the extension's Errors page is empty after everything above", async () => { assert.deepEqual(await reported(), []); });
    await test("the right-click menu is there in Incognito too", async () => {
      await admin.evaluate((id) => chrome.developerPrivate.updateExtensionConfiguration({ extensionId: id, incognitoAccess: true }), ext);
      await admin.waitForTimeout(1500);
      const list = async () => (await cdp.send("Target.getTargets", { filter: [{}] })).targetInfos.filter((t) => t.type === "service_worker" && t.url.includes(ext));
      const old = new Set((await list()).map((t) => t.targetId));
      await ctx.serviceWorkers().at(-1).evaluate(async (url) => { await chrome.windows.create({ url, incognito: true }); }, `${site}/short`);
      let worker;
      for (let i = 0; i < 50 && !worker; i++) { await admin.waitForTimeout(100); worker = (await list()).find((t) => !old.has(t.targetId)); }
      assert.ok(worker, "the Incognito worker starts"); await admin.waitForTimeout(500);
      const { sessionId } = await cdp.send("Target.attachToTarget", { targetId: worker.targetId, flatten: false });
      const answer = new Promise((r) => cdp.on("Target.receivedMessageFromTarget", (m) => { const got = JSON.parse(m.message); if (m.sessionId === sessionId && got.id === 1) r(got.result.result.value); }));
      const code = `Promise.all(Object.entries(MODES).map(([id, title]) => new Promise((r) => chrome.contextMenus.update(id, { title }, () => r(!chrome.runtime.lastError))))).then((l) => [chrome.extension.inIncognitoContext, ...l].join())`;
      await cdp.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: code, awaitPromise: true, returnByValue: true } }) });
      assert.equal(await answer, "true,true,true,true,true");
    });
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  server.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
