/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";

// Writes a PDF with one JPEG per page. `pages` is [{ jpeg, pw, ph, w, h, ih }]
// where pw/ph are picture pixels, w/h the page size and ih the picture height in points.
function kshanPdf(pages, title) {
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let size = 0;
  const put = (chunk) => {
    const bytes = typeof chunk === "string" ? enc.encode(chunk) : chunk;
    parts.push(bytes);
    size += bytes.length;
  };
  const object = (n, dict, stream) => {
    offsets[n] = size;
    put(`${n} 0 obj\n${dict}\n`);
    if (stream) { put("stream\n"); put(stream); put("\nendstream\n"); }
    put("endobj\n");
  };
  const n2 = (n) => Number(n.toFixed(2));
  const hex = "FEFF" + [...Array(title.length)].map((_, i) => title.charCodeAt(i).toString(16).padStart(4, "0")).join("").toUpperCase();

  put("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(" ")}] >>`);
  object(3, `<< /Title <${hex}> /Producer (Kshan by Devnetra Consultancy) >>`);
  pages.forEach((p, i) => {
    const id = 4 + i * 3;
    const draw = enc.encode(`q ${n2(p.w)} 0 0 ${n2(p.ih)} 0 ${n2(p.h - p.ih)} cm /P Do Q`);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(p.w)} ${n2(p.h)}] /Contents ${id + 1} 0 R /Resources << /XObject << /P ${id + 2} 0 R >> >> >>`);
    object(id + 1, `<< /Length ${draw.length} >>`, draw);
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${p.pw} /Height ${p.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>`, p.jpeg);
  });
  const count = offsets.length, xref = size;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let i = 1; i < count; i++) put(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
