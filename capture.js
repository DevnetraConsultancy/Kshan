/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";

// Runs in the page only after the person starts a snap. Draws the picker, scrolls, and
// asks the service worker for each frame.
globalThis.__kshan ??= (() => {
  const OVERLAP = 80;        // Rows shared by two frames. The status pill sits inside them.
  const MAX_SIDE = 60000;    // Tallest picture, in device pixels.
  const MAX_WIDE = 20000;    // Widest picture, in device pixels.
  const FULL_GROWTH = 15;    // Extra screens to follow when a full page keeps growing.
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Four frames, because on a busy computer the screen runs up to two frames behind the page.
  const paint = () => {
    const frames = (n) => new Promise((r) => requestAnimationFrame(() => (n > 1 ? r(frames(n - 1)) : r())));
    return Promise.race([frames(4), sleep(400)]);
  };
  const clamp = (n, a, b) => Math.min(Math.max(n, a), b);

  const CSS = `
    :host{all:initial!important;position:fixed!important;inset:0!important;width:auto!important;height:auto!important;
      margin:0!important;padding:0!important;border:0!important;background:none!important;overflow:hidden!important;
      z-index:2147483647!important;pointer-events:none!important;display:block!important}
    *{box-sizing:border-box}
    .cover{position:fixed;inset:0;pointer-events:auto;cursor:crosshair;touch-action:none;user-select:none}
    .box{position:fixed;left:0;top:0;border-radius:3px;outline:1px solid #fff;
      box-shadow:0 0 0 2px #000,0 0 0 200vmax #00000080;pointer-events:none}
    .box.snap{transition:transform .12s cubic-bezier(.2,.8,.2,1),width .12s cubic-bezier(.2,.8,.2,1),height .12s cubic-bezier(.2,.8,.2,1)}
    .tag,.pill{font:600 12px/1 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#000;
      background:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
    .tag{position:fixed;left:0;top:0;padding:6px 8px;border-radius:7px;pointer-events:none}
    .pill{position:fixed;left:50%;top:8px;transform:translateX(-50%);height:44px;display:flex;align-items:center;gap:10px;
      padding:0 7px 0 8px;border-radius:14px;box-shadow:0 0 0 1px #00000029;pointer-events:auto;overflow:hidden}
    .pill.low{top:auto;bottom:24px;pointer-events:none;padding-right:14px}
    .mark{flex:none;width:28px;height:28px;border-radius:22%}
    .text{min-width:96px}
    kbd{font:600 11px/1 inherit;font-family:inherit;color:#000;margin-right:6px}
    .hint{color:#000000b8;font-weight:500}
    button{all:unset;cursor:pointer;height:30px;padding:0 12px;border-radius:8px;display:grid;place-items:center;font:inherit}
    button:focus-visible{outline:2px solid #000;outline-offset:1px}
    .keep{background:#000;color:#fff}
    .drop{color:#000000b8;padding:0 8px}.drop:hover{color:#000}
    .bar{position:absolute;left:0;bottom:0;height:2px;background:#000;width:0;transition:width .3s}
    @media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

  const LOGO = `<svg class="mark" viewBox="0 0 128 128"><rect width="128" height="128" rx="28"/><path fill="#fff" d="M29.6 86H38.5V73.5L44.3 67.1L56.7 86H67.3L50.5 61.2L66.8 42.3H55.9L45.2 54.9C42.3 58.4 40.3 61.2 38.4 64.2L38.5 54.3V42.3H29.6ZM85.5 86.6C94.1 86.6 100.2 82.3 100.2 75.9C100.2 71.2 97.1 68.3 90.8 67L84.9 65.9C81.8 65.2 80.7 64.1 80.7 62.4C80.7 60.5 82.9 59.1 85.8 59.1C89 59.1 90.8 60.7 91.5 62.9L99.3 61.6C98.1 56.2 93.4 52.8 85.7 52.8C77.4 52.8 71.9 56.7 71.9 63C71.9 67.9 75 71 81.3 72.3L87 73.5C89.9 74 91.2 75.1 91.2 76.8C91.2 78.8 89.1 80.2 85.8 80.2C82.2 80.2 80.1 78.7 79.2 75.6L71.1 77C72.2 83.1 77.6 86.6 85.5 86.6Z"/></svg>`; // docs/brand/kshan-logo.svg

  let active = null;

  // ---------- Overlay ----------
  function overlay(html) {
    const host = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
    host.setAttribute("data-kshan", "");
    const root = host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];
    // Parsed as HTML on its own, because an XML page would read it by stricter rules.
    root.append(...new DOMParser().parseFromString(html, "text/html").body.childNodes);
    // Menus close on a press or a lost focus outside them, so the page must not notice either.
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu"]) {
      host.addEventListener(type, (e) => { e.stopPropagation(); if (type === "mousedown") e.preventDefault(); });
    }
    // A modal dialog makes everything outside it inert, and an open popover closes on a press
    // outside it, so join the one that is open.
    const open = (s) => { try { return [...document.querySelectorAll(s)].pop(); } catch {} };
    const dialog = open("dialog:modal"), popover = open(":popover-open");
    (popover && (!dialog || dialog.contains(popover)) ? popover : dialog || document.documentElement).append(host);
    try { host.popover = "manual"; host.showPopover(); } catch {}
    return { host, $: (s) => root.querySelector(s), remove: () => host.remove() };
  }

  // Take keys and scrolling away from the page while Kshan is working.
  function hold(onKey, blockWheel) {
    const stop = new AbortController();
    // Keys pressed inside a frame never reach this page, so take the focus back meanwhile.
    let at = document.activeElement;
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    const framed = /^(i?frame|embed|object)$/i.test(at?.localName);
    if (framed) { at.blur(); focus(); }
    const key = (e) => {
      // A key still held down from starting the snap must not end it.
      if (e.repeat || onKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    addEventListener("keydown", key, { capture: true, signal: stop.signal });
    if (blockWheel) {
      for (const type of ["wheel", "touchmove"]) {
        addEventListener(type, (e) => e.preventDefault(), { capture: true, passive: false, signal: stop.signal });
      }
    }
    return () => { stop.abort(); if (framed) at.focus({ preventScroll: true }); };
  }

  // ---------- Finding things on the page ----------
  const page = () => document.scrollingElement || document.documentElement;
  const isPage = (el) => el === page();
  // visualViewport leaves out scrollbars and keeps fractions, which clientWidth rounds away.
  const viewport = () => ({ x: 0, y: 0, w: visualViewport.width * visualViewport.scale, h: visualViewport.height * visualViewport.scale });

  // Snaps are measured in whole device pixels. The browser always scrolls to one, so rounding
  // here gives the true position at every screen scale and zoom.
  const px = (n) => Math.round(n * devicePixelRatio);

  function* everything(root = document) {
    for (const el of root.querySelectorAll("*")) {
      yield el;
      if (el.shadowRoot) yield* everything(el.shadowRoot);
    }
  }

  function under(x, y) {
    let el = document.elementFromPoint(x, y);
    while (el?.shadowRoot) {
      const inner = el.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === el) break;
      el = inner;
    }
    return el;
  }

  // The part of a scroll area that can be seen, without borders and scrollbars.
  function frameOf(el) {
    const v = viewport();
    if (isPage(el)) return v;
    const r = el.getBoundingClientRect();
    const x = Math.max(0, r.left + el.clientLeft), y = Math.max(0, r.top + el.clientTop);
    return {
      x, y,
      w: Math.min(v.w, r.left + el.clientLeft + el.clientWidth) - x,
      h: Math.min(v.h, r.top + el.clientTop + el.clientHeight) - y
    };
  }

  function scrollAreas() {
    const v = viewport(), found = [];
    const p = page();
    // The body's overflow belongs to the window unless the html element sets its own.
    const root = getComputedStyle(document.documentElement).overflowY;
    const own = document.body && root !== "visible";
    const locked = /hidden|clip/.test(own || !document.body ? root : getComputedStyle(document.body).overflowY);
    if (p.scrollHeight > v.h + 4 && !locked) found.push(p);
    for (const el of everything()) {
      if (el === p || (el === document.body && !own) || el.scrollHeight <= el.clientHeight + 40 || el.clientHeight < 120) continue;
      const st = getComputedStyle(el);
      if (!/auto|scroll|overlay/.test(st.overflowY) || st.visibility === "hidden" || el.tagName === "TEXTAREA") continue;
      const f = frameOf(el);
      if (f.w < 160 || f.h < 120 || f.w * f.h < v.w * v.h * 0.12) continue;
      const hit = under(f.x + f.w / 2, f.y + f.h / 2);
      if (hit && inside(hit, el)) found.push(el);
    }
    return found;
  }

  function inside(node, ancestor) {
    for (let n = node; n; n = n.parentNode || n.host) if (n === ancestor) return true;
    return false;
  }

  // ---------- Preparing the page for a stitched snap ----------
  function stage(scroller) {
    const undo = new Map();
    const set = (el, props) => {
      let saved = undo.get(el);
      if (!saved) undo.set(el, saved = {});
      for (const [k, v] of Object.entries(props)) {
        if (!(k in saved)) saved[k] = [el.style.getPropertyValue(k), el.style.getPropertyPriority(k)];
        el.style.setProperty(k, v, "important");
      }
    };
    for (const el of new Set([scroller, document.documentElement])) {
      set(el, { "scroll-behavior": "auto", "scroll-snap-type": "none", "overflow-anchor": "none" });
    }
    for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = "eager";

    return {
      // Pinned bars would repeat in every frame. Sticky ones go back to their own place;
      // fixed ones stay in the first frame only, and never cover the bottom edge.
      tidy({ first, keepSticky }) {
        const v = viewport();
        for (const el of everything()) {
          if (el.hasAttribute("data-kshan")) continue;
          const st = getComputedStyle(el);
          if (st.position === "sticky") {
            if (!keepSticky) set(el, { position: "relative", inset: "auto" });
          } else if (st.position === "fixed") {
            if (inside(scroller, el) || undo.get(el)?.opacity) continue;
            const r = el.getBoundingClientRect();
            const backdrop = r.width >= v.w * 0.95 && r.height >= v.h * 0.95 && Number(st.zIndex) < 0;
            if (backdrop || (first && r.top + r.height / 2 < v.h / 2)) continue;
            if (first && r.height > v.h * 0.6) continue;
            set(el, { transition: "none", opacity: "0", visibility: "hidden" });
          }
        }
      },
      restore() {
        for (const [el, saved] of undo) {
          for (const [k, [value, priority]] of Object.entries(saved)) {
            if (value) el.style.setProperty(k, value, priority); else el.style.removeProperty(k);
          }
          if (!el.getAttribute("style")) el.removeAttribute("style");
        }
      }
    };
  }

  // Give pictures in view a moment to load. One without a size would push the page down later.
  async function settle(job) {
    await paint();
    const began = Date.now(), until = began + Math.min(3000, job.patience);
    const v = viewport();
    const waiting = () => [...document.images].some((img) => {
      if (img.complete) return false;
      const r = img.getBoundingClientRect();
      return img.getClientRects().length && r.bottom >= 0 && r.top < v.h;
    });
    while (!job.stop && Date.now() < until && waiting()) await sleep(100);
    job.patience -= Date.now() - began;
    await paint();
  }

  // ---------- Frames ----------
  async function shoot(job, part) {
    for (;;) {
      while (document.hidden && !job.stop) await sleep(200);
      if (job.stop === "cancel") return false;
      const res = await chrome.runtime.sendMessage({
        type: "frame", id: job.id, seq: job.seq, part: { ...part, unit: devicePixelRatio }
      });
      if (res?.ok) { job.seq++; return true; }
      if (!res?.away) throw new Error(res?.error || "The browser did not return a picture");
      if (job.stop) return false;
      await sleep(300);
    }
  }

  // The visible part of a scroll area in device pixels, and how much of it is cut off by the
  // window at the top left.
  async function measure(el) {
    const v = viewport(), vw = px(v.w), vh = px(v.h);
    if (isPage(el)) return { x: 0, y: 0, w: vw, h: vh, offX: 0, offY: 0 };
    const st = getComputedStyle(el), num = (k) => parseFloat(st[k]) || 0;
    // Only ResizeObserver tells the inner size without rounding and without scrollbars.
    const inner = await Promise.race([sleep(300), new Promise((r) => {
      const o = new ResizeObserver(([e]) => { o.disconnect(); r(e.contentRect); });
      o.observe(el);
    })]);
    const w = inner ? inner.width + num("paddingLeft") + num("paddingRight") : el.clientWidth;
    const h = inner ? inner.height + num("paddingTop") + num("paddingBottom") : el.clientHeight;
    const r = el.getBoundingClientRect();
    const left = r.left + num("borderLeftWidth") + (st.direction === "rtl" ? Math.max(0, r.width - num("borderLeftWidth") - num("borderRightWidth") - w) : 0);
    const top = r.top + num("borderTopWidth");
    // Edges on half a pixel are drawn rounded up; the small extra keeps number noise from undoing that.
    const edge = (n) => Math.round(n * devicePixelRatio + 0.02);
    const x = Math.max(0, edge(left)), y = Math.max(0, edge(top));
    return { x, y, w: Math.min(vw, edge(left + w)) - x, h: Math.min(vh, edge(top + h)) - y, offX: x - edge(left), offY: y - edge(top) };
  }

  const atBottom = (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1.5;
  const atRight = (el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1.5 || (getComputedStyle(el).direction === "rtl" && el.scrollLeft > -1);

  function scrollsSideways(el) {
    if (el.scrollWidth <= el.clientWidth + 1) return false;
    const html = getComputedStyle(document.documentElement).overflowX;
    const flow = !isPage(el) ? getComputedStyle(el).overflowX
      : html === "visible" && document.body ? getComputedStyle(document.body).overflowX : html;
    return !/hidden|clip/.test(flow);
  }

  // Snaps rows [from, to) of a scroll area, one screen at a time, in device pixels.
  // `clip` limits the columns, `across` takes the full width too, and `follow` goes to the
  // end even while the page grows.
  async function sweep(job, { scroller, from = 0, to = Infinity, clip, across, follow, asSeen }) {
    const home = [scrollX, scrollY], startTop = scroller.scrollTop, startLeft = scroller.scrollLeft;
    const stageSet = stage(scroller);
    const release = hold((e) => {
      if (e.key === "Escape") job.stop = "cancel";
      else if (e.key === "Enter") job.stop = "keep";
      return true;
    }, true);
    let ui, limit = MAX_SIDE;
    try {
      if (!isPage(scroller)) scroller.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      let g = await measure(scroller);
      const unit = devicePixelRatio;
      if (g.w < 1 || g.h < 1) throw new Error("This part of the page is not in view");
      const rowNow = () => px(scroller.scrollTop) + g.offY;
      const colNow = () => px(scroller.scrollLeft) + g.offX;
      const jump = (top, left) => scroller.scrollTo({ top: top / devicePixelRatio, left: left / devicePixelRatio, behavior: "instant" });
      if (asSeen) from = rowNow();
      limit = from + MAX_SIDE;
      if (follow === "full") limit = Math.min(limit, px(scroller.scrollHeight) + FULL_GROWTH * g.h);
      const last = Math.min(to, limit);
      const wide = across && scrollsSideways(scroller);
      const firstCol = wide ? (getComputedStyle(scroller).direction === "rtl" ? -1e7 : 0) : px(startLeft);
      let filled = from, x0 = 0;

      const finished = async () => {
        if (filled >= last) return true;
        if (!follow) return false;
        // Feeds load more at the end; give a scroll snap a moment to receive it.
        for (const until = Date.now() + (follow === "scroll" ? 1500 : 0); ; await sleep(100)) {
          if (!atBottom(scroller) || rowNow() + g.h > filled) return false;
          if (Date.now() >= until || job.stop) return true;
        }
      };

      // The window can change size meanwhile. A new height only changes the step; a new width
      // moves everything on the page, so the snap ends with what it has.
      const moved = async () => {
        const now = await measure(scroller);
        if (now.w !== g.w || now.x !== g.x || devicePixelRatio !== unit) {
          job.note = "The window changed size, so the snap stops there";
          return "wide";
        }
        const same = now.h === g.h && now.y === g.y && now.offY === g.offY;
        g = now;
        return same ? "" : "high";
      };

      rows: for (let n = 0; !n || !(job.stop || await finished()); n++) {
        const top = (n ? filled - Math.min(px(OVERLAP), Math.floor(g.h / 2)) : from) - g.offY;
        let bottom = 0, start = 0, right = 0;
        for (let c = 0; ; c++) {
          if (n || c || !asSeen) jump(top, c ? right - g.offX : firstCol);
          stageSet.tidy({ first: !n && !c, keepSticky: !n && asSeen });
          await settle(job);
          if (n || c) stageSet.tidy({ first: false });
          if ((n || c) && await moved() === "wide") break rows;
          const T = rowNow(), L = colNow();
          if (!c) {
            if (!n) x0 = L;
            right = L;
            start = Math.max(filled, T);
            bottom = Math.min(T + g.h, last);
            if (bottom <= start) break;
          }
          const colStart = Math.max(right, L), colEnd = Math.min(L + g.w, x0 + MAX_WIDE);
          if (colEnd <= colStart) break;
          const ok = await shoot(job, {
            x: clip ? clip.x : g.x + colStart - L, y: g.y + start - T,
            w: clip ? clip.w : colEnd - colStart, h: bottom - start,
            dx: colStart - x0, dy: start - from
          });
          if (!ok) return;
          const change = await moved();
          if (change) {
            job.seq--;             // The size changed while the picture was taken: leave it out.
            if (change === "wide") break rows;
            c = -1;
            continue;
          }
          right = colEnd;
          if (!wide || atRight(scroller) || right >= x0 + MAX_WIDE) break;
        }
        if (bottom <= start) break;
        filled = bottom;
        // The first row of frames is taken before the pill appears; later ones hide it in the overlap.
        ui ??= progress(job);
        ui.update((filled - from) / devicePixelRatio, (Math.min(px(scroller.scrollHeight), last) - from) / devicePixelRatio, follow === "scroll");
      }
      if (follow && filled >= from + MAX_SIDE) job.note = "This page is very long, so the snap stops at the largest size a picture can hold";
    } finally {
      release();
      ui?.remove();
      stageSet.restore();
      scroller.scrollTo({ top: startTop, left: startLeft, behavior: "instant" });
      if (!isPage(scroller)) scrollTo({ left: home[0], top: home[1], behavior: "instant" });
    }
  }

  function progress(job) {
    const ui = overlay(`<div class="pill" role="status">${LOGO}<span class="text"></span>
      <button class="keep" title="Enter">Stop and Keep</button><button class="drop" title="Esc">Cancel</button><i class="bar"></i></div>`);
    ui.$(".keep").onclick = () => { job.stop = "keep"; };
    ui.$(".drop").onclick = () => { job.stop = "cancel"; };
    return {
      remove: ui.remove,
      update(done, total, open) {
        const pct = Math.min(100, Math.round((done / total) * 100));
        ui.$(".text").textContent = open ? `${Math.round(done).toLocaleString("en")} px` : `Snapping ${pct}%`;
        ui.$(".bar").style.width = `${pct}%`;
      }
    };
  }

  // ---------- Pickers ----------
  const place = (el, r) => {
    el.style.transform = `translate(${r.x}px,${r.y}px)`;
    el.style.width = `${r.w}px`;
    el.style.height = `${r.h}px`;
  };

  // The part of a block that its scroll panels let through.
  function cut(el, { left, top, right, bottom }) {
    let how = getComputedStyle(el).position;
    for (let n = el.parentNode || el.host; n && how !== "fixed"; n = n.parentNode || n.host) {
      if (n.nodeType !== 1 || n === document.body || n === document.documentElement) continue;
      const st = getComputedStyle(n);
      if (how === "absolute" && st.position === "static") continue;
      how = st.position;
      if (st.overflowX === "visible" && st.overflowY === "visible") continue;
      const r = n.getBoundingClientRect(), x = r.left + n.clientLeft, y = r.top + n.clientTop;
      left = Math.max(left, x); right = Math.min(right, x + n.clientWidth);
      top = Math.max(top, y); bottom = Math.min(bottom, y + n.clientHeight);
    }
    return { left, top, right, bottom };
  }

  // Drag for any area, or click the highlighted block. Resolves to page coordinates.
  function pickArea(job) {
    return new Promise((resolve) => {
      const ui = overlay(`<div class="cover"><div class="box snap"></div><div class="tag" hidden></div>
        <div class="pill low">${LOGO}<span><span class="hint">Drag an Area, or Click a Block</span></span>
        <span><kbd>Enter</kbd><span class="hint">Visible View</span></span><span><kbd>Esc</kbd><span class="hint">Cancel</span></span></div></div>`);
      const cover = ui.$(".cover"), box = ui.$(".box"), tag = ui.$(".tag"), pill = ui.$(".pill");
      let from = null, mouse = null, target = null, raf = 0;
      place(box, { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 });

      const finish = (rect) => {
        cancelAnimationFrame(raf);
        release();
        ui.remove();
        resolve(rect);
      };
      const release = hold((e) => {
        if (e.key === "Escape") finish(null);
        else if (e.key === "Enter") finish("visible");
        else return false;
        return true;
      });
      job.abort = () => finish(null);

      const selection = () => {
        const v = viewport();
        const x = clamp(mouse.x, 0, v.w) + scrollX, y = clamp(mouse.y, 0, v.h) + scrollY;
        return {
          x: Math.round(Math.min(from.x, x)), y: Math.round(Math.min(from.y, y)),
          w: Math.round(Math.abs(x - from.x)), h: Math.round(Math.abs(y - from.y))
        };
      };
      const show = (r) => {
        place(box, { ...r, x: r.x - scrollX, y: r.y - scrollY });
        tag.hidden = r.w < 1;
        tag.textContent = `${Math.round(r.w)} × ${Math.round(r.h)}`;
        const tx = clamp(r.x - scrollX, 6, innerWidth - 100);
        const below = r.y - scrollY + r.h + 8;
        const ty = below < innerHeight - 34 ? below : Math.max(8, r.y - scrollY + r.h - 34);
        tag.style.transform = `translate(${tx}px,${ty}px)`;
      };
      const hover = () => {
        if (from || !mouse) return;
        cover.style.pointerEvents = "none";
        const el = under(mouse.x, mouse.y);
        cover.style.pointerEvents = "";
        const r = (el || document.documentElement).getBoundingClientRect();
        const v = viewport();
        const c = el ? cut(el, r) : r;
        const x = Math.max(0, c.left), y = c.top + scrollY;
        target = { x: x + scrollX, y: Math.max(0, y), w: Math.min(v.w, c.right) - x, h: c.bottom + scrollY - Math.max(0, y) };
        show(target);
      };
      // Dragging to the edge scrolls the page, so an area can be taller than the screen.
      const edge = () => {
        const v = viewport(), zone = 28;
        const by = mouse.y > v.h - zone ? mouse.y - v.h + zone : mouse.y < zone ? mouse.y - zone : 0;
        if (by) {
          scrollBy({ top: clamp(by, -zone, zone) * 0.7, behavior: "instant" });
          show(selection());
        }
        raf = requestAnimationFrame(edge);
      };
      const dragging = () => from && Math.hypot(mouse.x + scrollX - from.x, mouse.y + scrollY - from.y) > 5;

      cover.addEventListener("pointermove", (e) => {
        mouse = { x: e.clientX, y: e.clientY };
        if (!from) return hover();
        if (dragging()) {
          box.classList.remove("snap");
          pill.hidden = true;
          pill.style.display = "none";
          if (!raf) raf = requestAnimationFrame(edge);
          show(selection());
        }
      });
      cover.addEventListener("pointerdown", (e) => {
        if (e.button) return;
        mouse = { x: e.clientX, y: e.clientY };
        hover();
        from = { x: e.clientX + scrollX, y: e.clientY + scrollY };
        cover.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      cover.addEventListener("pointerup", (e) => {
        if (!from) return;
        mouse = { x: e.clientX, y: e.clientY };
        const r = raf || dragging() ? selection() : target;
        if (r && r.w >= 4 && r.h >= 4) return finish(r);
        cancelAnimationFrame(raf);
        raf = 0;
        from = null;
      });
      cover.addEventListener("contextmenu", (e) => { e.preventDefault(); finish(null); });
      addEventListener("scroll", hover, { passive: true, signal: job.signal });
    });
  }

  // With several scroll areas on screen, let the person point at one.
  function pickScroller(job, areas) {
    return new Promise((resolve) => {
      const ui = overlay(`<div class="cover" style="cursor:pointer"><div class="box snap"></div>
        <div class="pill low">${LOGO}<span class="hint">Click the Part to Scroll and Snap</span>
        <span><kbd>Esc</kbd><span class="hint">Cancel</span></span></div></div>`);
      const cover = ui.$(".cover"), box = ui.$(".box");
      let chosen = areas[0];
      const finish = (el) => { release(); ui.remove(); resolve(el); };
      const release = hold((e) => {
        if (e.key === "Escape") finish(null);
        else if (e.key === "Enter") finish(chosen);
        else return false;
        return true;
      }, true);
      job.abort = () => finish(null);
      const at = (e) => {
        cover.style.pointerEvents = "none";
        let el = under(e.clientX, e.clientY);
        cover.style.pointerEvents = "";
        while (el && !areas.includes(el)) el = el.parentNode || el.host;
        chosen = el || areas[0];
        place(box, frameOf(chosen));
      };
      place(box, frameOf(chosen));
      cover.addEventListener("pointermove", at);
      cover.addEventListener("click", (e) => { at(e); finish(chosen); });
    });
  }

  // ---------- Modes ----------
  const single = async (job, r) => {
    await paint();
    const v = viewport();
    r ??= { x: 0, y: 0, w: px(v.w), h: px(v.h) };
    await shoot(job, { ...r, dx: 0, dy: 0 });
  };

  // Nothing here scrolls. Say so when the rest may be inside a frame that Kshan cannot scroll.
  const whole = async (job) => {
    const v = viewport();
    const framed = [...document.querySelectorAll("iframe,frame,embed,object")].some((el) => {
      const r = el.getBoundingClientRect();
      return r.width * r.height > v.w * v.h * 0.5;
    });
    if (framed) job.note = "Kshan cannot scroll inside this page, so only the visible view was snapped";
    await single(job);
  };

  const modes = {
    visible: (job) => single(job),

    async area(job) {
      const r = await pickArea(job);
      if (!r) return;
      if (r === "visible") return single(job);
      const v = viewport(), left = px(scrollX), top = px(scrollY);
      const x = clamp(px(r.x) - left, 0, px(v.w)), w = clamp(px(r.x + r.w) - left, 0, px(v.w)) - x;
      const from = px(r.y), to = px(r.y + r.h);
      if (from >= top && to <= top + px(v.h)) return single(job, { x, y: from - top, w, h: to - from });
      await paint();
      await sweep(job, { scroller: page(), from, to, clip: { x, w } });
    },

    async full(job) {
      const areas = scrollAreas();
      // Apps often scroll an inner panel instead of the page; take the biggest one.
      const size = (el) => { const f = frameOf(el); return f.w * f.h; };
      const scroller = areas.find(isPage) || areas.sort((a, b) => size(b) - size(a))[0] || (scrollsSideways(page()) && page());
      if (!scroller) return whole(job);
      await sweep(job, { scroller, across: true, follow: "full" });
    },

    async scroll(job) {
      const areas = scrollAreas();
      if (!areas.length) return whole(job);
      const scroller = areas.length > 1 ? await pickScroller(job, areas) : areas[0];
      if (!scroller) return;
      await paint();
      await sweep(job, { scroller, follow: "scroll", asSeen: true });
    }
  };

  async function start(mode) {
    // Starting again while a snap is running means "that is enough".
    if (active) {
      if (Date.now() - active.at < 700) return; // A double press, not a wish to stop.
      active.stop = "keep";
      active.abort?.();
      return;
    }
    const life = new AbortController();
    // crypto.randomUUID does not exist on http pages.
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");
    const job = active = { id, seq: 0, stop: "", note: "", patience: 8000, at: Date.now(), signal: life.signal };
    const info = { id: job.id, mode, title: document.title, url: location.href };
    // While this line is open the worker knows the page is still here. It clears up if it drops.
    let line;
    const connect = () => { try { line = chrome.runtime.connect({ name: job.id }); line.onDisconnect.addListener(connect); } catch {} };
    connect();
    try {
      await modes[mode](job);
      if (job.seq && job.stop !== "cancel") {
        await chrome.runtime.sendMessage({ type: "done", ...info, note: job.note, frames: job.seq });
      } else {
        await chrome.runtime.sendMessage({ type: "cancel", id: job.id });
      }
    } catch (e) {
      chrome.runtime.sendMessage({ type: "done", ...info, error: String(e?.message || e) }).catch(() => {});
    } finally {
      life.abort();
      line?.disconnect();
      active = null;
    }
  }

  return { start };
})();
