/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";

// Runs in the page only after the person starts a snap. Draws the picker, scrolls, and
// asks the service worker for each frame.
globalThis.__kshan ??= (() => {
  const OVERLAP = 80;        // Rows shared by two frames. The status pill sits inside them.
  const MAX_SIDE = 60000;    // Longest picture, in device pixels.
  const FULL_GROWTH = 15;    // Extra screens to follow when a full page keeps growing.
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const paint = () => Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), sleep(250)
  ]);
  const clamp = (n, a, b) => Math.min(Math.max(n, a), b);

  const CSS = `
    :host{all:initial!important;position:fixed!important;inset:0!important;width:auto!important;height:auto!important;
      margin:0!important;padding:0!important;border:0!important;background:none!important;overflow:hidden!important;
      z-index:2147483647!important;pointer-events:none!important;display:block!important}
    *{box-sizing:border-box}
    .cover{position:fixed;inset:0;pointer-events:auto;cursor:crosshair;touch-action:none;user-select:none}
    .box{position:fixed;left:0;top:0;border-radius:3px;outline:1.5px solid #b9f27c;
      box-shadow:0 0 0 200vmax #08090d73;pointer-events:none}
    .box.snap{transition:transform .12s cubic-bezier(.2,.8,.2,1),width .12s cubic-bezier(.2,.8,.2,1),height .12s cubic-bezier(.2,.8,.2,1)}
    .tag,.pill{font:600 12px/1 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#f4f5f7;
      background:#14171fc7;border:1px solid #ffffff3d;backdrop-filter:blur(14px) saturate(1.7) brightness(.7);font-variant-numeric:tabular-nums;white-space:nowrap}
    .tag{position:fixed;left:0;top:0;padding:6px 8px;border-radius:7px;pointer-events:none}
    .pill{position:fixed;left:50%;top:8px;transform:translateX(-50%);height:44px;display:flex;align-items:center;gap:10px;
      padding:0 7px 0 8px;border-radius:16px;box-shadow:inset 0 1px 0 #ffffff59,inset 0 0 12px #ffffff12,0 4px 12px #00000059;pointer-events:auto;overflow:hidden}
    .pill.low{top:auto;bottom:24px;pointer-events:none;padding-right:14px}
    .mark{flex:none;width:28px;height:28px;border-radius:22%;box-shadow:0 0 0 1px #ffffff33}
    .text{min-width:96px}
    kbd{font:600 11px/1 inherit;font-family:inherit;color:#d3d6dd;border:1px solid #ffffff2b;border-radius:5px;padding:3px 5px;margin-right:5px}
    .hint{color:#d3d6dd;font-weight:500}
    button{all:unset;cursor:pointer;height:30px;padding:0 12px;border-radius:8px;display:grid;place-items:center;font:inherit}
    button:focus-visible{outline:2px solid #b9f27c;outline-offset:1px}
    .keep{background:#b9f27c;color:#17210d}
    .drop{color:#d3d6dd;padding:0 8px}.drop:hover{color:#fff}
    .bar{position:absolute;left:0;bottom:0;height:2px;background:#b9f27c;width:0;transition:width .3s}
    @media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

  const LOGO = `<svg class="mark" viewBox="0 0 128 128"><rect width="128" height="128" rx="28"/><path fill="#fff" d="M29.6 86H38.5V73.5L44.3 67.1L56.7 86H67.3L50.5 61.2L66.8 42.3H55.9L45.2 54.9C42.3 58.4 40.3 61.2 38.4 64.2L38.5 54.3V42.3H29.6ZM85.5 86.6C94.1 86.6 100.2 82.3 100.2 75.9C100.2 71.2 97.1 68.3 90.8 67L84.9 65.9C81.8 65.2 80.7 64.1 80.7 62.4C80.7 60.5 82.9 59.1 85.8 59.1C89 59.1 90.8 60.7 91.5 62.9L99.3 61.6C98.1 56.2 93.4 52.8 85.7 52.8C77.4 52.8 71.9 56.7 71.9 63C71.9 67.9 75 71 81.3 72.3L87 73.5C89.9 74 91.2 75.1 91.2 76.8C91.2 78.8 89.1 80.2 85.8 80.2C82.2 80.2 80.1 78.7 79.2 75.6L71.1 77C72.2 83.1 77.6 86.6 85.5 86.6Z"/></svg>`; // docs/brand/kshan-logo.svg

  let active = null;

  // ---------- Overlay ----------
  function overlay(html) {
    const host = document.createElement("div");
    host.setAttribute("data-kshan", "");
    const root = host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];
    root.innerHTML = html;
    // A modal dialog makes everything outside it inert, so join it when one is open.
    let home = document.documentElement;
    try { home = [...document.querySelectorAll("dialog:modal")].pop() || home; } catch {}
    home.append(host);
    try { host.popover = "manual"; host.showPopover(); } catch {}
    return { host, $: (s) => root.querySelector(s), remove: () => host.remove() };
  }

  // Take keys and scrolling away from the page while Kshan is working.
  function hold(onKey, blockWheel) {
    const stop = new AbortController();
    const key = (e) => {
      if (onKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    addEventListener("keydown", key, { capture: true, signal: stop.signal });
    if (blockWheel) {
      for (const type of ["wheel", "touchmove"]) {
        addEventListener(type, (e) => e.preventDefault(), { capture: true, passive: false, signal: stop.signal });
      }
    }
    return () => stop.abort();
  }

  // ---------- Finding things on the page ----------
  const page = () => document.scrollingElement || document.documentElement;
  const isPage = (el) => el === page();
  const viewport = () => ({ x: 0, y: 0, w: page().clientWidth || innerWidth, h: document.compatMode === "BackCompat" ? innerHeight : document.documentElement.clientHeight });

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

  // Give pictures in view a moment to load.
  async function settle(job) {
    await paint();
    const until = Date.now() + 1500;
    const v = viewport();
    const waiting = () => [...document.images].some((img) => {
      if (img.complete) return false;
      const r = img.getBoundingClientRect();
      return r.width > 1 && r.bottom > 0 && r.top < v.h;
    });
    while (!job.stop && Date.now() < until && waiting()) await sleep(100);
    await paint();
  }

  // ---------- Frames ----------
  async function shoot(job, part) {
    for (;;) {
      while (document.hidden && !job.stop) await sleep(200);
      if (job.stop === "cancel") return false;
      const res = await chrome.runtime.sendMessage({
        type: "frame", id: job.id, seq: job.seq, part: { ...part, vw: innerWidth }
      });
      if (res?.ok) { job.seq++; return true; }
      if (!res?.away) throw new Error(res?.error || "The browser did not return a picture");
      if (job.stop) return false;
      await sleep(300);
    }
  }

  // Snap content rows [from, to) of a scroll area, one screen at a time.
  // `clip` limits the columns; `follow` keeps going while the page grows.
  async function sweep(job, { scroller, from, to, clip, follow, asSeen }) {
    const dpr = devicePixelRatio;
    const startTop = scroller.scrollTop, startLeft = scroller.scrollLeft;
    const end = () => {
      const total = scroller.scrollHeight;
      return follow === "scroll" ? total
        : follow === "full" ? Math.min(total, to + FULL_GROWTH * frameOf(scroller).h) : to;
    };
    const limit = from + MAX_SIDE / dpr;
    const stageSet = stage(scroller);
    const release = hold((e) => {
      if (e.key === "Escape") job.stop = "cancel";
      else if (e.key === "Enter") job.stop = "keep";
      return true;
    }, true);
    let ui, filled = from;
    try {
      for (let n = 0; filled < Math.min(end(), limit) - 0.5 && !(job.stop && n); n++) {
        if (n || !asSeen) {
          scroller.scrollTo({ top: n ? filled - Math.min(OVERLAP, frameOf(scroller).h / 2) : from, left: startLeft, behavior: "instant" });
        }
        stageSet.tidy({ first: !n, keepSticky: !n && asSeen });
        await settle(job);
        if (n) stageSet.tidy({ first: false });
        const f = frameOf(scroller), top = scroller.scrollTop;
        const shift = isPage(scroller) ? 0 : f.y - (scroller.getBoundingClientRect().top + scroller.clientTop);
        const seenFrom = top + shift;
        const bottom = Math.min(Math.floor((seenFrom + f.h) * dpr + 0.01) / dpr, end(), limit);
        if (bottom <= filled + 0.5) break;
        const start = Math.max(filled, seenFrom);
        const ok = await shoot(job, {
          x: clip ? clip.x : f.x, y: f.y + start - seenFrom,
          w: clip ? clip.w : f.w, h: bottom - start, dy: start - from
        });
        if (!ok) break;
        filled = bottom;
        // The first frame is taken before the pill appears; later frames hide it in the overlap.
        ui ??= progress(job);
        ui.update(filled - from, Math.min(end(), limit) - from, follow === "scroll");
      }
    } finally {
      release();
      ui?.remove();
      stageSet.restore();
      scroller.scrollTo({ top: startTop, left: startLeft, behavior: "instant" });
    }
    if (filled >= limit - 1) job.note = "This page is very long, so the snap stops at the largest size a picture can hold";
  }

  function progress(job) {
    const ui = overlay(`<div class="pill" role="status">${LOGO}<span class="text"></span>
      <button class="keep" title="Enter">Stop and keep</button><button class="drop" title="Esc">Cancel</button><i class="bar"></i></div>`);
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

  // Drag for any area, or click the highlighted block. Resolves to page coordinates.
  function pickArea(job) {
    return new Promise((resolve) => {
      const ui = overlay(`<div class="cover"><div class="box snap"></div><div class="tag" hidden></div>
        <div class="pill low">${LOGO}<span><span class="hint">Drag an area, or click a block</span></span>
        <span><kbd>Enter</kbd><span class="hint">Visible view</span></span><span><kbd>Esc</kbd><span class="hint">Cancel</span></span></div></div>`);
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
        else if (e.key === "Enter") finish({ ...viewport(), x: scrollX, y: scrollY });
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
        const x = Math.max(0, r.left), y = r.top + scrollY;
        target = { x: x + scrollX, y: Math.max(0, y), w: Math.min(v.w, r.right) - x, h: r.bottom + scrollY - Math.max(0, y) };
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
        if (e.button) return finish(null);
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
      cover.addEventListener("contextmenu", (e) => e.preventDefault());
      addEventListener("scroll", hover, { passive: true, signal: job.signal });
    });
  }

  // With several scroll areas on screen, let the person point at one.
  function pickScroller(job, areas) {
    return new Promise((resolve) => {
      const ui = overlay(`<div class="cover" style="cursor:pointer"><div class="box snap"></div>
        <div class="pill low">${LOGO}<span class="hint">Click the part to scroll and snap</span>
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
    await shoot(job, { x: r.x, y: r.y, w: r.w, h: r.h, dy: 0 });
  };

  const modes = {
    visible: (job) => single(job, viewport()),

    async area(job) {
      const r = await pickArea(job);
      if (!r) return;
      const v = viewport();
      if (r.y >= scrollY - 0.5 && r.y + r.h <= scrollY + v.h + 0.5) {
        return single(job, { ...r, x: r.x - scrollX, y: r.y - scrollY });
      }
      await paint();
      await sweep(job, { scroller: page(), from: r.y, to: r.y + r.h, clip: { x: r.x - scrollX, w: r.w } });
    },

    async full(job) {
      const areas = scrollAreas();
      // Apps often scroll an inner panel instead of the page; take the biggest one.
      const size = (el) => { const f = frameOf(el); return f.w * f.h; };
      const scroller = areas.find(isPage) || areas.sort((a, b) => size(b) - size(a))[0];
      if (!scroller) return single(job, viewport());
      await sweep(job, { scroller, from: 0, to: scroller.scrollHeight, follow: "full" });
    },

    async scroll(job) {
      const areas = scrollAreas();
      if (!areas.length) return single(job, viewport());
      const scroller = areas.length > 1 ? await pickScroller(job, areas) : areas[0];
      if (!scroller) return;
      await paint();
      const f = frameOf(scroller);
      const hiddenTop = isPage(scroller) ? 0 : f.y - (scroller.getBoundingClientRect().top + scroller.clientTop);
      await sweep(job, { scroller, from: scroller.scrollTop + hiddenTop, to: scroller.scrollHeight, follow: "scroll", asSeen: true });
    }
  };

  async function start(mode) {
    // Starting again while a snap is running means "that is enough".
    if (active) {
      active.stop = "keep";
      active.abort?.();
      return;
    }
    const life = new AbortController();
    const job = active = { id: crypto.randomUUID(), seq: 0, stop: "", note: "", signal: life.signal };
    const info = { id: job.id, mode, title: document.title, url: location.href };
    try {
      await modes[mode](job);
      if (job.seq && job.stop !== "cancel") {
        await chrome.runtime.sendMessage({ type: "done", ...info, note: job.note });
      } else {
        await chrome.runtime.sendMessage({ type: "cancel", id: job.id });
      }
    } catch (e) {
      chrome.runtime.sendMessage({ type: "done", ...info, error: String(e?.message || e) }).catch(() => {});
    } finally {
      life.abort();
      active = null;
    }
  }

  return { start };
})();
