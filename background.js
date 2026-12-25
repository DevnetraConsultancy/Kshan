/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";
importScripts("db.js");

const MODES = {
  area: "Snap an Area",
  visible: "Snap the Visible View",
  full: "Snap the Full Page",
  scroll: "Snap While Scrolling"
};
// Chrome allows two captures per second.
const CAPTURE_GAP = 520;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let lastCapture = 0;
let queue = Promise.resolve();

chrome.runtime.onInstalled.addListener(() => {
  KshanDB.prune();
  buildMenu();
});
// Incognito windows have their own copy of this worker, which is never told that it was installed.
if (chrome.extension.inIncognitoContext) buildMenu();

function buildMenu() {
  chrome.contextMenus.removeAll(() => {
    for (const [id, title] of Object.entries(MODES)) {
      chrome.contextMenus.create({ id, title, contexts: ["page", "frame", "selection", "link", "editable", "image", "video", "audio"] });
    }
  });
}

chrome.runtime.onStartup.addListener(() => KshanDB.sweepOrphans());

chrome.commands.onCommand.addListener((mode, tab) => snap(mode, tab));
chrome.contextMenus.onClicked.addListener((info, tab) => snap(info.menuItemId, tab));

// Each running snap keeps a line open. If the page closes or changes first, its frames go too.
const running = new Set();
chrome.runtime.onConnect.addListener((line) => {
  running.add(line.name);
  line.onDisconnect.addListener(() => {
    if (!running.delete(line.name)) return;
    queue = queue.then(() => KshanDB.removeSnap(line.name)).catch(() => {});
    failed("The page closed or changed before the snap was finished");
  });
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const work = {
    snap: () => chrome.tabs.get(msg.tabId).then((tab) => { snap(msg.mode, tab, msg.delay); }),
    frame: () => saveFrame(sender.tab, msg),
    done: () => finish(sender.tab, msg),
    cancel: () => KshanDB.removeSnap(msg.id)
  }[msg?.type];
  if (!work) return;
  if (msg.type === "done" || msg.type === "cancel") running.delete(msg.id);
  work().then((r) => reply(r ?? {}), (e) => reply({ error: String(e?.message || e) }));
  return true;
});

async function snap(mode, tab, delay = 0) {
  if (!MODES[mode]) return;
  try {
    tab ??= (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
    if (!tab) return;
    chrome.storage.local.set({ lastMode: mode });
    for (let left = delay; left > 0; left--) {
      await badge(String(left));
      await sleep(1000);
    }
    await badge("");
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["capture.js"] });
      // An SVG file has no room for the picker, and the PDF viewer keeps the mouse and keys.
      const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => document.documentElement?.namespaceURI?.endsWith("xhtml") && document.contentType !== "application/pdf" && !document.querySelector("body > embed[type='application/pdf']") });
      if (!result) throw new Error("Not a web page");
    } catch {
      return await snapProtected(mode, tab);
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (m) => { globalThis.__kshan.start(m); },
      args: [mode]
    });
  } catch (e) {
    await failed(e);
  }
}

// Browser pages and stores do not accept scripts, but the visible view can still be captured.
async function snapProtected(mode, tab) {
  const id = crypto.randomUUID();
  const res = await saveFrame(tab, { id, seq: 0 });
  if (res.away) throw new Error("The tab is no longer in view");
  await finish(tab, {
    id, mode, title: tab.title, url: tab.url,
    crop: mode === "area",
    note: mode === "area" ? "Drag to choose the area to keep"
      : mode === "visible" ? "" : "Kshan cannot scroll this page, so only the visible view was snapped"
  });
}

function saveFrame(tab, msg) {
  const job = queue.then(async () => {
    const wait = lastCapture + CAPTURE_GAP - Date.now();
    if (wait > 0) await sleep(wait);
    // Never save a picture of another tab if the person switched away.
    const inView = async () => (await chrome.tabs.get(tab.id)).active;
    if (!(await inView())) return { away: true };
    const data = await capture(tab.windowId);
    if (!(await inView())) return { away: true };
    const blob = await (await fetch(data)).blob();
    await KshanDB.putFrame({ id: msg.id, seq: msg.seq, blob, part: msg.part });
    return { ok: true };
  });
  queue = job.catch(() => {});
  return job;
}

async function capture(windowId) {
  for (let attempt = 0; ; attempt++) {
    lastCapture = Date.now();
    try {
      // The browser sometimes never answers; ask again rather than wait for ever.
      const late = sleep(4000).then(() => { throw new Error("The browser did not return a picture in time"); });
      return await Promise.race([chrome.tabs.captureVisibleTab(windowId, { format: "png" }), late]);
    } catch (e) {
      if (attempt >= 3) throw e;
      await sleep(CAPTURE_GAP);
    }
  }
}

async function finish(tab, msg) {
  if (msg.error) {
    await KshanDB.removeSnap(msg.id);
    return failed(msg.error);
  }
  if (msg.frames) await KshanDB.trimFrames(msg.id, msg.frames);
  await KshanDB.putSnap({
    id: msg.id, mode: msg.mode, at: Date.now(),
    title: msg.title || "", url: msg.url || "", note: msg.note || "", crop: !!msg.crop
  });
  await KshanDB.prune();
  const url = chrome.runtime.getURL(`editor.html?new=1&id=${msg.id}`);
  const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
  if (windows.some((w) => w.id === tab.windowId)) {
    return void await chrome.tabs.create({ url, windowId: tab.windowId, index: tab.index + 1, openerTabId: tab.id });
  }
  // App and pop-up windows have no tabs, so use an ordinary window.
  const home = windows.find((w) => w.incognito === tab.incognito);
  if (!home) return void await chrome.windows.create({ url, incognito: tab.incognito });
  await chrome.tabs.create({ url, windowId: home.id });
  await chrome.windows.update(home.id, { focused: true });
}

async function badge(text) {
  await chrome.action.setBadgeBackgroundColor({ color: "#000000" });
  await chrome.action.setBadgeTextColor({ color: "#ffffff" });
  await chrome.action.setBadgeText({ text });
}

async function failed(e) {
  console.debug("Kshan:", e);
  await chrome.action.setTitle({ title: `Kshan could not take the snap: ${e?.message || e}` });
  await badge("!");
  await sleep(4000);
  await badge("");
  await chrome.action.setTitle({ title: "Kshan" });
}
