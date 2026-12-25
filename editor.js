/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";
const $ = (s) => document.querySelector(s);
const query = new URLSearchParams(location.search);
const id = query.get("id");
const fresh = query.has("new");

const MAX_SIDE = 65000, MAX_AREA = 160e6;
const PAD = 16, TOP = 60, DOCK = 66;
const COLORS = { Red: "#ff3b4e", Yellow: "#ffc700", Green: "#23b26d", Blue: "#2f80ff", Black: "#0b0c10", White: "#ffffff" };
const TOOLS = [
  ["move", "V", "Move a Mark", '<path d="M6 4l12 7-5.2 1.3L10 18z"/>'],
  ["crop", "C", "Crop", '<path d="M7 3v14h14M3 7h14v14"/>'],
  ["arrow", "A", "Arrow", '<path d="M5 19 19 5M10 5h9v9"/>'],
  ["box", "R", "Box", '<rect x="4" y="6" width="16" height="12" rx="2"/>'],
  ["pen", "P", "Pen", '<path d="M4 16c3-8 6-10 7-8s-4 9-1 9 4-6 6-6 0 5 4 4"/>'],
  ["marker", "M", "Highlighter", '<path d="m9 14 7.5-9.5 3.5 3L12.5 17H9zM4 20h16"/>'],
  ["text", "T", "Text", '<path d="M5 7V5h14v2M12 5v14M9.5 19h5"/>'],
  ["step", "N", "Numbered Step", '<circle cx="12" cy="12" r="8"/><path d="m10.5 9.5 2-1.2V16"/>'],
  ["hide", "H", "Hide Private Details", '<path d="M4 4l16 16M9.5 5.6A9.6 9.6 0 0 1 12 5.3c5 0 8 4.2 9 6.7a13 13 0 0 1-2.6 3.7M6.3 7.5A13 13 0 0 0 3 12c1 2.5 4 6.7 9 6.7 1.5 0 2.8-.4 4-1M10 10.2a2.7 2.7 0 0 0 3.8 3.8"/>']
];
const SIZES = [2.5, 4, 7];

const view = $("#view"), sizer = $("#sizer"), stage = $("#stage");
const ctx = stage.getContext("2d");
let snap, base, unit = 1;
let doc = { marks: [], crop: null };      // Never changed in place, so undo can keep old copies.
let past = [], future = [];
let tool = "arrow", color = COLORS.Red, sizeAt = 1;
let zoom = 1, fit = true, draft = null, picked = -1, typing = null;

// ---------- Loading ----------
async function load() {
  snap = id && await KshanDB.getSnap(id);
  const frames = snap ? await KshanDB.getFrames(id) : [];
  if (!frames.length) return empty();

  // Every measure is a whole device pixel, so frames meet without scaling or gaps.
  const parts = frames.map((f) => f.part);
  if (!parts[0]) {
    // Protected pages have no measurements: use the whole picture.
    const { width: w, height: h } = await createImageBitmap(frames[0].blob);
    parts[0] = { x: 0, y: 0, w, h, dx: 0, dy: 0, unit: devicePixelRatio };
  }
  const w = Math.max(...parts.map((p) => p.dx + p.w)), h = Math.max(...parts.map((p) => p.dy + p.h));
  const k = Math.min(1, MAX_SIDE / h, Math.sqrt(MAX_AREA / (w * h)));
  const at = (n) => Math.round(n * k);
  base = new OffscreenCanvas(Math.max(1, at(w)), Math.max(1, at(h)));
  const c = base.getContext("2d", { alpha: false, willReadFrequently: true });
  c.fillStyle = "#fff";
  c.fillRect(0, 0, base.width, base.height);
  c.imageSmoothingEnabled = k < 1;
  c.imageSmoothingQuality = "high";
  for (const [i, p] of parts.entries()) {
    const bmp = await createImageBitmap(frames[i].blob);
    c.drawImage(bmp, p.x, p.y, p.w, p.h, at(p.dx), at(p.dy), at(p.dx + p.w) - at(p.dx), at(p.dy + p.h) - at(p.dy));
    bmp.close();
  }
  unit = parts[0].unit;
  unit *= k;

  document.title = `${snap.title || "Snap"} · Kshan`;
  $("#title").textContent = snap.title || "Untitled";
  if (snap.crop && fresh) tool = "crop";
  history.replaceState(null, "", `?id=${id}`);
  syncDock();
  refit();
  view.focus({ preventScroll: true }); // So the arrow and page keys scroll.
  if (fresh) await firstRun();
}

function empty() {
  $("#title").textContent = "This snap is no longer here";
  $("#meta").textContent = "Kshan keeps only your latest snap. Take a new one from the toolbar.";
  for (const el of document.querySelectorAll("header button, .dock")) el.hidden = true;
  $(".split").hidden = true;
}

async function firstRun() {
  const prefs = await chrome.storage.local.get({ autoCopy: true, autoSave: false });
  const said = [];
  // A protected page still needs its area chosen, so wait for the crop.
  if (!snap.crop) {
    if (prefs.autoCopy && await copy(true)) said.push("Copied");
    if (prefs.autoSave && await save("png", true)) said.push("Saved");
  }
  const done = said.length ? `${said.join(" and ")}. ` : "";
  if (snap.note) toast(done + snap.note, 6000);
  else if (done) toast(prefs.autoCopy && said[0] === "Copied" ? `${said.join(" and ")}. Paste it anywhere.` : "Saved to Downloads");
}

// ---------- Geometry ----------
const area = () => doc.crop || { x: 0, y: 0, w: base.width, h: base.height };

function origin() {
  const a = area();
  const room = Math.max(PAD, (view.clientWidth - a.w * zoom) / 2);
  const tall = Math.max(TOP, TOP + (view.clientHeight - TOP - DOCK - a.h * zoom) / 2);
  return { x: room - view.scrollLeft, y: tall - view.scrollTop };
}

function toImage(e) {
  const r = view.getBoundingClientRect(), o = origin(), a = area();
  return { x: (e.clientX - r.left - o.x) / zoom + a.x, y: (e.clientY - r.top - o.y) / zoom + a.y };
}

function refit() {
  if (!base) return;
  const a = area(), actual = 1 / devicePixelRatio;
  if (fit) {
    const wide = (view.clientWidth - PAD * 2) / a.w;
    const high = (view.clientHeight - TOP - DOCK - 8) / a.h;
    // Long pages fit the width; anything else fits the window.
    zoom = Math.min(actual, a.h > a.w * 1.3 ? wide : Math.min(wide, high));
  }
  sizer.style.width = `${a.w * zoom + PAD * 2}px`;
  sizer.style.height = `${a.h * zoom + TOP + DOCK}px`;
  $("#zoom").textContent = `${Math.round(zoom * devicePixelRatio * 100)}%`;
  $("#meta").textContent = `${Math.round(a.w).toLocaleString("en")} × ${Math.round(a.h).toLocaleString("en")} px${snap.url ? ` · ${host()}` : ""}`;
  paint();
}

function setZoom(z, e) {
  const at = e && toImage(e);
  fit = false;
  zoom = Math.min(8 / devicePixelRatio, Math.max(0.05, z));
  refit();
  if (!at) return;
  const r = view.getBoundingClientRect(), o = origin(), a = area();
  view.scrollLeft += (at.x - a.x) * zoom + o.x - (e.clientX - r.left);
  view.scrollTop += (at.y - a.y) * zoom + o.y - (e.clientY - r.top);
}

// ---------- Drawing ----------
let queued = false;
function paint() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
}

function render() {
  if (!base) return;
  const dpr = devicePixelRatio, vw = view.clientWidth, vh = view.clientHeight;
  if (stage.width !== Math.round(vw * dpr) || stage.height !== Math.round(vh * dpr)) {
    stage.width = Math.round(vw * dpr);
    stage.height = Math.round(vh * dpr);
    stage.style.width = `${vw}px`;
    stage.style.height = `${vh}px`;
  }
  const a = area(), o = origin();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);
  ctx.save();
  // A fine edge keeps white pages apart from the white workspace.
  ctx.strokeStyle = "#0000002e";
  ctx.strokeRect(o.x - 0.5, o.y - 0.5, a.w * zoom + 1, a.h * zoom + 1);
  ctx.fillStyle = "#fff";
  ctx.fillRect(o.x, o.y, a.w * zoom, a.h * zoom);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(o.x, o.y, a.w * zoom, a.h * zoom);
  ctx.clip();
  // Land on whole device pixels so text stays sharp at 100%.
  ctx.translate(Math.round(o.x * dpr) / dpr, Math.round(o.y * dpr) / dpr);
  ctx.scale(zoom, zoom);
  ctx.translate(-a.x, -a.y);
  const x = Math.max(a.x, Math.floor(a.x - o.x / zoom)), y = Math.max(a.y, Math.floor(a.y - o.y / zoom));
  const w = Math.min(a.x + a.w - x, Math.ceil(vw / zoom) + 2), h = Math.min(a.y + a.h - y, Math.ceil(vh / zoom) + 2);
  ctx.imageSmoothingEnabled = Math.abs(zoom * dpr - 1) > 0.001;
  ctx.imageSmoothingQuality = "high";
  if (w > 0 && h > 0) ctx.drawImage(base, x, y, w, h, x, y, w, h);
  doc.marks.forEach((m, i) => { if (!(typing && typing.at === i)) drawMark(ctx, m); });
  if (draft && draft.t !== "crop") drawMark(ctx, draft);
  if (doc.marks[picked]) outline(doc.marks[picked]);
  if (draft?.t === "crop") cropShade(draft, a);
  ctx.restore();
}

function outline(m) {
  const b = bounds(m), p = 4 / zoom;
  ctx.setLineDash([5 / zoom, 4 / zoom]);
  ctx.lineWidth = 1.5 / zoom;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(b.x - p, b.y - p, b.w + p * 2, b.h + p * 2);
  ctx.lineDashOffset = 4.5 / zoom;
  ctx.strokeStyle = "#fff";
  ctx.strokeRect(b.x - p, b.y - p, b.w + p * 2, b.h + p * 2);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}

function cropShade(d, a) {
  const r = rect(d);
  ctx.beginPath();
  ctx.rect(a.x, a.y, a.w, a.h);
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = "#00000099";
  ctx.fill("evenodd");
  ctx.lineWidth = 1.5 / zoom;
  ctx.strokeStyle = "#fff";
  ctx.strokeRect(r.x, r.y, r.w, r.h);
}

const rect = (m) => ({ x: Math.min(m.x, m.x2), y: Math.min(m.y, m.y2), w: Math.abs(m.x2 - m.x), h: Math.abs(m.y2 - m.y) });
const fontOf = (px) => `600 ${px}px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`;
const inkOn = (c) => (c === COLORS.White || c === COLORS.Yellow ? "#0b0c10" : "#ffffff");

function drawMark(g, m) {
  g.save();
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = g.fillStyle = m.c;
  g.lineWidth = m.w;
  if (m.t === "arrow") {
    const len = Math.hypot(m.x2 - m.x, m.y2 - m.y), dir = Math.atan2(m.y2 - m.y, m.x2 - m.x);
    const head = Math.min(m.w * 4.5, len);
    g.translate(m.x, m.y);
    g.rotate(dir);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.max(0, len - head * 0.8), 0); g.stroke();
    g.beginPath(); g.moveTo(len, 0); g.lineTo(len - head, head * 0.52); g.lineTo(len - head * 0.78, 0); g.lineTo(len - head, -head * 0.52); g.closePath(); g.fill();
  } else if (m.t === "box") {
    const r = rect(m);
    g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, Math.min(m.w * 1.5, r.w / 2, r.h / 2)); g.stroke();
  } else if (m.t === "pen" || m.t === "marker") {
    if (m.t === "marker") { g.globalAlpha = 0.38; g.lineWidth = m.w * 5; }
    const p = m.pts;
    g.beginPath(); g.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
    g.lineTo(p.at(-1).x, p.at(-1).y); g.stroke();
  } else if (m.t === "text") {
    g.font = fontOf(m.px);
    g.textBaseline = "alphabetic";
    m.text.split("\n").forEach((line, i) => g.fillText(line, m.x, m.y + m.px * (1.25 * i + 1)));
  } else if (m.t === "step") {
    g.beginPath(); g.arc(m.x, m.y, m.r, 0, Math.PI * 2); g.fill();
    g.fillStyle = inkOn(m.c);
    g.font = fontOf(m.r * 1.15);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(m.n, m.x, m.y + m.r * 0.06);
  } else if (m.t === "hide") {
    mosaic(g, rect(m));
  }
  g.restore();
}

// Replaces the area with a few large flat blocks, so the original cannot be read back.
const tiles = new Map();
function mosaic(g, r) {
  const x = Math.max(0, Math.floor(r.x)), y = Math.max(0, Math.floor(r.y));
  const w = Math.min(base.width, Math.ceil(r.x + r.w)) - x, h = Math.min(base.height, Math.ceil(r.y + r.h)) - y;
  if (w < 1 || h < 1) return;
  const cell = Math.max(14 * unit, Math.min(w, h) / 6);
  const cols = Math.max(1, Math.round(w / cell)), rows = Math.max(1, Math.round(h / cell));
  const key = [x, y, w, h].join();
  let t = tiles.get(key);
  if (!t) {
    if (tiles.size > 40) tiles.clear();
    // Halve step by step: a single big reduction would skip most pixels.
    let src = base, sx = x, sy = y, cw = w, ch = h;
    do {
      const nw = Math.max(cols, Math.ceil(cw / 2)), nh = Math.max(rows, Math.ceil(ch / 2));
      t = new OffscreenCanvas(nw, nh);
      const c = t.getContext("2d");
      c.imageSmoothingQuality = "high";
      c.drawImage(src, sx, sy, cw, ch, 0, 0, nw, nh);
      [src, sx, sy, cw, ch] = [t, 0, 0, nw, nh];
    } while (cw > cols || ch > rows);
    tiles.set(key, t);
  }
  g.imageSmoothingEnabled = false;
  g.drawImage(t, 0, 0, t.width, t.height, x, y, w, h);
}

function bounds(m) {
  if (m.pts) {
    const xs = m.pts.map((p) => p.x), ys = m.pts.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  if (m.t === "step") return { x: m.x - m.r, y: m.y - m.r, w: m.r * 2, h: m.r * 2 };
  if (m.t === "text") {
    ctx.save();
    ctx.font = fontOf(m.px);
    const lines = m.text.split("\n");
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
    ctx.restore();
    return { x: m.x, y: m.y, w, h: lines.length * m.px * 1.25 };
  }
  return rect(m);
}

function shifted(m, dx, dy) {
  const n = { ...m, x: m.x + dx, y: m.y + dy };
  if ("x2" in m) { n.x2 = m.x2 + dx; n.y2 = m.y2 + dy; }
  if (m.pts) n.pts = m.pts.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  return n;
}

function hit(p, only) {
  const slack = 8 / zoom;
  return doc.marks.findLastIndex((m) => {
    if (only && m.t !== only) return false;
    const b = bounds(m);
    return p.x > b.x - slack && p.y > b.y - slack && p.x < b.x + b.w + slack && p.y < b.y + b.h + slack;
  });
}

// ---------- Changes ----------
function change(next) {
  past.push(doc);
  future = [];
  doc = { ...doc, ...next };
  changed();
}
function step(from, to) {
  if (!from.length || draft) return;
  to.push(doc);
  doc = from.pop();
  picked = -1;
  changed();
}
function changed() {
  $("#undo").disabled = !past.length;
  $("#redo").disabled = !future.length;
  $("#copy").textContent = "Copy";
  refit();
}
const add = (mark) => change({ marks: [...doc.marks, mark] });

// ---------- Pointer ----------
stage.addEventListener("pointerdown", (e) => {
  if (e.button || !base) return;
  const typed = !!typing;
  commitText();
  const p = toImage(e), w = SIZES[sizeAt] * unit;
  e.preventDefault();
  if (tool === "text") {
    const at = hit(p, "text");
    if (at >= 0) openText(doc.marks[at], at);
    else if (!typed) openText({ t: "text", c: color, px: [16, 24, 40][sizeAt] * unit, x: p.x, y: p.y - [16, 24, 40][sizeAt] * unit * 0.6, text: "" }, -1);
    return;
  }
  if (tool === "step") {
    const n = Math.max(0, ...doc.marks.filter((m) => m.t === "step").map((m) => m.n)) + 1;
    return add({ t: "step", c: color, n, r: [11, 15, 22][sizeAt] * unit, x: p.x, y: p.y });
  }
  stage.setPointerCapture(e.pointerId);
  if (tool === "move") {
    picked = hit(p);
    if (picked >= 0) draft = { t: "drag", from: p, before: doc };
    return paint();
  }
  draft = tool === "pen" || tool === "marker" ? { t: tool, c: color, w, pts: [p, p] } : { t: tool, c: color, w, x: p.x, y: p.y, x2: p.x, y2: p.y };
});

stage.addEventListener("pointermove", (e) => {
  if (!base) return;
  const p = toImage(e);
  if (!draft) {
    stage.style.cursor = tool === "move" ? (hit(p) >= 0 ? "grab" : "default") : tool === "text" ? "text" : "crosshair";
    return;
  }
  if (draft.t === "drag") {
    const m = shifted(draft.before.marks[picked], p.x - draft.from.x, p.y - draft.from.y);
    doc = { ...draft.before, marks: draft.before.marks.with(picked, m) };
    draft.moved = true;
  } else if (draft.pts) {
    for (const q of e.getCoalescedEvents?.() || [e]) draft.pts.push(toImage(q));
  } else {
    [draft.x2, draft.y2] = [p.x, p.y];
    if (e.shiftKey) square(draft);
  }
  paint();
});

// Shift keeps boxes square and arrows on 45 degree lines.
function square(d) {
  const dx = d.x2 - d.x, dy = d.y2 - d.y;
  if (d.t === "arrow") {
    const len = Math.hypot(dx, dy), a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    [d.x2, d.y2] = [d.x + Math.cos(a) * len, d.y + Math.sin(a) * len];
  } else {
    const s = Math.max(Math.abs(dx), Math.abs(dy));
    [d.x2, d.y2] = [d.x + Math.sign(dx) * s, d.y + Math.sign(dy) * s];
  }
}

function drop() {
  const d = draft;
  draft = null;
  if (!d) return;
  if (d.t === "drag") {
    if (d.moved) { past.push(d.before); future = []; changed(); }
  } else if (d.t === "crop") {
    const a = area(), r = rect(d);
    const x = Math.round(Math.max(a.x, r.x)), y = Math.round(Math.max(a.y, r.y));
    const crop = { x, y, w: Math.round(Math.min(a.x + a.w, r.x + r.w)) - x, h: Math.round(Math.min(a.y + a.h, r.y + r.h)) - y };
    if (crop.w >= 4 && crop.h >= 4) {
      fit = true;
      change({ crop });
      view.scrollTo(0, 0);
      if (snap.crop) finishArea();
    }
  } else if (d.pts ? d.pts.length > 2 : Math.hypot(d.x2 - d.x, d.y2 - d.y) > 4 / zoom) {
    add(d);
  }
  paint();
}
stage.addEventListener("pointerup", drop);
stage.addEventListener("pointercancel", abandon);
function abandon() {
  if (draft?.t === "drag") doc = draft.before;
  draft = null;
  paint();
}

// The first crop on a protected page completes the area snap, so finish it like any other.
async function finishArea() {
  snap.crop = false;
  snap.note = "";
  setTool("arrow");
  await firstRun();
}

// ---------- Text ----------
function openText(mark, at) {
  const el = document.createElement("textarea");
  el.className = "typing";
  el.value = mark.text;
  el.spellcheck = false;
  el.setAttribute("aria-label", "Text");
  document.body.append(el);
  typing = { el, mark, at };
  placeText();
  el.onkeydown = (e) => {
    e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && keyOf(e) === "s") { e.preventDefault(); save("png"); }
    else if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey && !e.isComposing)) { e.preventDefault(); commitText(); }
  };
  el.onblur = commitText;
  requestAnimationFrame(() => el.focus());
  paint();
}
function placeText() {
  if (!typing) return;
  const { el, mark } = typing, r = view.getBoundingClientRect(), o = origin(), a = area();
  el.style.font = fontOf(mark.px * zoom);
  el.style.lineHeight = "1.25";
  el.style.color = mark.c;
  el.style.left = `${r.left + o.x + (mark.x - a.x) * zoom}px`;
  el.style.top = `${r.top + o.y + (mark.y - a.y) * zoom}px`;
}
function commitText() {
  if (!typing) return;
  const { el, mark, at } = typing;
  typing = null;
  const text = el.value.trimEnd();
  el.onblur = null;
  el.remove();
  if (at >= 0) {
    if (text !== mark.text) change({ marks: text ? doc.marks.with(at, { ...mark, text }) : doc.marks.toSpliced(at, 1) });
  } else if (text) add({ ...mark, text });
  paint();
}

// ---------- Output ----------
function flatten(slice) {
  const a = slice || area();
  const out = new OffscreenCanvas(Math.round(a.w), Math.round(a.h));
  const g = out.getContext("2d", { alpha: false, willReadFrequently: true });
  g.drawImage(base, a.x, a.y, a.w, a.h, 0, 0, a.w, a.h);
  g.translate(-a.x, -a.y);
  for (const m of doc.marks) drawMark(g, m);
  return out;
}

const host = () => { try { return new URL(snap.url).hostname.replace(/^www\./, "") || "file"; } catch { return "page"; } };
function fileName(ext) {
  const d = new Date(snap.at), two = (n) => String(n).padStart(2, "0");
  return `Kshan_${host()}_${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}.${ext}`;
}

async function toPdf() {
  const a = area(), W = 595.28, H = 841.89, pages = [];
  // Long snaps are cut into A4 pages; short ones get a page of their own shape.
  const long = a.h > a.w * 1.6;
  const rows = long ? Math.floor(a.w * (H / W)) : a.h;
  for (let y = 0; y < a.h; y += rows) {
    const h = Math.min(rows, a.h - y);
    const blob = await flatten({ x: a.x, y: a.y + y, w: a.w, h }).convertToBlob({ type: "image/jpeg", quality: 0.92 });
    const ih = (h / a.w) * W;
    pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), pw: Math.round(a.w), ph: Math.round(h), w: W, h: long ? H : ih, ih });
  }
  return kshanPdf(pages, snap.title || "Kshan");
}

async function save(type, quiet) {
  commitText();
  try {
    const blob = type === "pdf" ? await toPdf()
      : await flatten().convertToBlob(type === "jpg" ? { type: "image/jpeg", quality: 0.92 } : { type: "image/png" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName(type);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    if (!quiet) toast(`${type.toUpperCase()} saved to Downloads`);
    return true;
  } catch (e) {
    console.debug("Kshan:", e);
    toast("The file could not be made. Crop the snap and try again.");
  }
}

async function copy(quiet) {
  commitText();
  const button = $("#copy"), was = doc;
  try {
    if (!document.hasFocus()) {
      await Promise.race([new Promise((r) => addEventListener("focus", r, { once: true })), new Promise((r) => setTimeout(r, 3000))]);
    }
    const blob = await flatten().convertToBlob({ type: "image/png" });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    if (doc === was) button.textContent = "Copied";
    if (!quiet) toast("Copied. Paste it anywhere.");
    return true;
  } catch (e) {
    console.debug("Kshan:", e);
    button.textContent = "Copy";
    if (!quiet) toast("Copying was blocked. Click the page once and try again, or use Save.");
    return false;
  }
}

let toastTimer;
function toast(text, ms = 2600) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

// ---------- Controls ----------
function setTool(name) {
  commitText();
  tool = name;
  if (name !== "move") picked = -1;
  syncDock();
  paint();
}
function syncDock() {
  for (const b of $("#tools").children) b.ariaPressed = String(b.dataset.tool === tool);
  for (const b of $("#colors").children) b.ariaChecked = String(b.dataset.color === color);
  $("#size").style.setProperty("--d", `${[5, 9, 14][sizeAt]}px`);
  $("#size").ariaLabel = `Line Size: ${["Small", "Medium", "Large"][sizeAt]}`;
}
for (const [name, key, label, icon] of TOOLS) {
  const b = document.createElement("button");
  b.dataset.tool = name;
  b.title = `${label} (${key})`;
  b.ariaLabel = label;
  b.innerHTML = `<svg viewBox="0 0 24 24">${icon}</svg>`;
  b.onclick = () => setTool(name);
  $("#tools").append(b);
}
for (const [name, c] of Object.entries(COLORS)) {
  const b = document.createElement("button");
  b.dataset.color = c;
  b.role = "radio";
  b.title = b.ariaLabel = name;
  b.innerHTML = `<b style="--c:${c}"></b>`;
  b.onclick = () => { color = c; restyle({ c }); };
  $("#colors").append(b);
}
// A chosen mark takes the new colour; otherwise it applies to the next one.
function restyle(props) {
  if (doc.marks[picked]) change({ marks: doc.marks.with(picked, { ...doc.marks[picked], ...props }) });
  syncDock();
}
$("#size").onclick = () => { sizeAt = (sizeAt + 1) % 3; syncDock(); };
$("#undo").onclick = () => step(past, future);
$("#redo").onclick = () => step(future, past);
$("#undo").disabled = $("#redo").disabled = true;
$("#zoom").onclick = toggleZoom;
$("#copy").onclick = () => copy();
$("#save").onclick = () => save("png");
$("#discard").onclick = async () => {
  await KshanDB.removeSnap(id);
  window.close();
};
function toggleZoom() {
  if (fit && Math.abs(zoom * devicePixelRatio - 1) > 0.01) setZoom(1 / devicePixelRatio);
  else { fit = true; refit(); }
}

const menu = $("#menu");
function showMenu(open) {
  menu.hidden = !open;
  $("#more").ariaExpanded = String(open);
  if (open) menu.firstElementChild.focus();
}
$("#more").onclick = (e) => { e.stopPropagation(); showMenu(menu.hidden); };
menu.onclick = (e) => { const b = e.target.closest("[data-save]"); if (b) { showMenu(false); save(b.dataset.save); } };
addEventListener("pointerdown", (e) => { if (!e.target.closest(".split")) showMenu(false); });

menu.onkeydown = (e) => {
  const by = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = [...menu.children];
  if (by) { e.preventDefault(); all.at((all.indexOf(document.activeElement) + by) % all.length).focus(); }
  else if (e.key === "Escape") { e.stopPropagation(); showMenu(false); $("#more").focus(); }
};

// Keyboards for other scripts, such as Bengali, type other letters, so go by the place of the key.
function keyOf(e) {
  return (/^[ -~]+$/.test(e.key) && e.key !== "Process" ? e.key : e.code.replace(/^(Key|Digit|Numpad)/, "")).toLowerCase();
}

addEventListener("keydown", (e) => {
  if (!base) return;
  const key = keyOf(e);
  if (e.ctrlKey || e.metaKey) {
    const act = { c: () => copy(), s: () => save("png"), z: () => (e.shiftKey ? step(future, past) : step(past, future)), y: () => step(future, past) }[key];
    if (act) { e.preventDefault(); act(); }
    return;
  }
  if (e.altKey) return;
  if (key === "escape") { abandon(); picked = -1; showMenu(false); paint(); }
  else if (draft) return;
  else if ((key === "delete" || key === "backspace") && doc.marks[picked]) {
    const at = picked;
    picked = -1;
    change({ marks: doc.marks.toSpliced(at, 1) });
  } else if (key === "0") toggleZoom();
  else {
    const t = TOOLS.find((x) => x[1].toLowerCase() === key);
    if (t) setTool(t[0]);
  }
});
view.addEventListener("scroll", () => { render(); placeText(); }, { passive: true });
view.addEventListener("wheel", (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  setZoom(zoom * Math.exp(-e.deltaY * 0.0022), e);
}, { passive: false });
// Fitting changes the page size, so it waits for the next frame instead of looping inside this one.
let fitting = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(fitting);
  fitting = requestAnimationFrame(() => { refit(); placeText(); });
}).observe(view);

load().catch((e) => {
  console.debug("Kshan:", e);
  empty();
  $("#title").textContent = "This snap could not be opened";
});
