/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";

// Bends what lies behind a bar near its rim, the way thick glass does. The plain blur in
// theme.css already works alone; this adds the lens on top of it.
function kshanGlass(el, name, { rim = 18, bend = 34 } = {}) {
  const NS = "http://www.w3.org/2000/svg";
  const make = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.append(n);
    return n;
  };
  const svg = make("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" }, document.body);
  const filter = make("filter", { id: name, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB", x: 0, y: 0 }, svg);
  const map = make("feImage", { x: 0, y: 0, preserveAspectRatio: "none", result: "map" }, filter);
  make("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 5, result: "soft" }, filter);
  make("feDisplacementMap", { in: "soft", in2: "map", scale: bend, xChannelSelector: "R", yChannelSelector: "G" }, filter);

  let last = "";
  const shape = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (!w || !h || last === `${w}x${h}`) return;
    last = `${w}x${h}`;
    const radius = Math.min(parseFloat(getComputedStyle(el).borderRadius) || 0, h / 2);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d"), img = g.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        // Distance to the rounded edge, and the direction that points out of it.
        const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
        const qx = Math.abs(px) - w / 2 + radius, qy = Math.abs(py) - h / 2 + radius;
        const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
        const depth = radius - out - Math.min(Math.max(qx, qy), 0);
        const pull = Math.max(0, 1 - depth / rim) ** 2;
        const nx = out ? Math.max(qx, 0) / out : qx > qy ? 1 : 0, ny = out ? Math.max(qy, 0) / out : qx > qy ? 0 : 1;
        img.data[i] = 128 - Math.sign(px) * nx * pull * 127;
        img.data[i + 1] = 128 - Math.sign(py) * ny * pull * 127;
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    for (const n of [filter, map]) { n.setAttribute("width", w); n.setAttribute("height", h); }
    map.setAttribute("href", c.toDataURL());
    el.style.setProperty("--lens", `url(#${name})`);
  };
  new ResizeObserver(() => requestAnimationFrame(shape)).observe(el);
}
