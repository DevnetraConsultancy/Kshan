# Changelog

All notable changes to Kshan. Dates are in YYYY-MM-DD.

## 1.4.5 — 2026-12-28
- The bottom of the menu has a small mail icon that opens the contact form on devnetra.in.

## 1.4.4 — 2026-12-26
- Fixed: the name in the menu, the wait buttons and the two title lines in the editor were up to one pixel off the middle of the logo. They are now centred in every font.

## 1.4.3 — 2026-12-25
One sweep over every kind of page, window and key that had not been tested before.

- Fixed: Area did nothing on PDF, SVG, XML and XHTML pages, and long snaps failed on XML pages.
- Fixed: the right-click menu was missing over text boxes, videos and sound players.
- Fixed: choosing an area closed the menu or list you wanted to snap.
- Fixed: a block inside a scrolling panel could take in the header above it.
- Fixed: a snap repeated rows when the window changed height, and mixed up columns when it changed width. It now adapts, or stops with a note.
- Fixed: rows could repeat when a slow picture without a size arrived late.
- Fixed: a double press, or a key held down, could end a long snap at once.
- Fixed: Esc and Enter did nothing when the cursor was inside a frame.
- Fixed: pictures of an unfinished snap stayed on the device until the browser restarted if its page was closed.
- Fixed: a right click to leave the area picker also opened the page's menu.
- Fixed: letter shortcuts did not work with a Bengali or other non-Latin keyboard.
- Fixed in the editor: Esc while moving a mark left it halfway, Ctrl+S did not save while typing text, and the file menu had no arrow keys.
- A PDF, or a page that scrolls inside a frame, now says that only the visible view was taken.

## 1.4.2 — 2026-12-25
- Fixed: the right-click menu was missing in Incognito windows. All four snaps are there now, once Kshan is allowed in Incognito.

## 1.4.1 — 2026-12-25
- Fixed: nothing happened on pages with a plain `http://` address. All four snaps work there now.

## 1.4.0 — 2026-12-25
- The interface is white with black, still flat and plain. The logo stays white on black.

## 1.3.0 — 2026-12-25
- A plain, flat black interface: no gradients, glass, bright edges or boxes around things. The chosen tile is only a little lighter.
- Simpler icons, and quieter secondary text.

## 1.2.0 — 2026-12-25
- Fixed: Full Page cut off the right side of pages wider than the window. It now takes the whole width.
- Fixed: at 125% and 150% screen scale, or with the page zoomed, a snap could lose or gain one pixel at the right edge, the last row or a join. All positions are now whole device pixels.
- Fixed: on a busy computer the selection box could be caught in the picture.
- The interface is only AMOLED black and white. The pen colours in the editor stay.
- A pixel audit checks every edge and join (`npm run audit`).

## 1.1.3 — 2026-12-25
- Smaller tiles in the menu with more room between them, and a chosen tile that lights up from inside.
- Labels use Title Case.

## 1.1.2 — 2026-12-25
- Fixed: the logo in the menu could show as a broken picture. It is now part of the page, not a separate file.

## 1.1.1 — 2026-12-25
- The **Ks** logo now has the same font, size, baseline and corners as the Ca, Sm and Su icons, everywhere it appears.

## 1.1.0 — 2026-12-25
- A liquid glass look for the menu, the editor bars and the bars shown on a page.
- Fixed: resizing the editor could list "ResizeObserver loop" on the extensions page.
- Removed the recent snaps from the menu. Only the latest snap is kept, until the next one.

## 1.0.1 — 2026-12-25
- The logo reads **Ks**, set like Sutra's **Su**.
- A smaller menu and tighter editor bars, so the snap gets more room.

## 1.0.0 — 2026-12-25
- Four snaps: **area**, **visible view**, **full page** and **scroll**.
- Copied automatically; optional automatic save.
- Editor with crop, arrow, box, pen, highlighter, text, numbered steps and hide.
- Save as PNG, JPG or PDF.
