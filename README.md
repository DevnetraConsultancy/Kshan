<div align="center">

<img src="icons/icon128.png" width="88" height="88" alt="Kshan logo">

# Kshan

**Snap any part of a page, or all of it, in one click.**

<sub>क्षण · *“moment”*</sub>

<img src="docs/showcase/editor.jpg" alt="Kshan editor with a full-page snap" width="100%">

</div>

## Four snaps

| Snap | Key | What it does |
| --- | --- | --- |
| **Area** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>1</kbd> | Drag any area, or click a block. Drag to the screen edge to go past it. |
| **Visible View** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>2</kbd> | What you see now. |
| **Full Page** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>3</kbd> | Top to bottom, scrolled for you. |
| **Scroll** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>4</kbd> | Starts where you are and scrolls until you press Enter. Works on chats, feeds and side panels. |

Every snap is copied at once, so you can paste it straight away. The editor then offers crop, arrow, box, pen, highlighter, text, numbered steps and hide, and saves PNG, JPG or PDF.

<img src="docs/showcase/area.jpg" alt="Choosing an area" width="100%">

## Install

1. Unzip `Kshan-v1.2.0.zip`.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the `Kshan` folder.

If another extension already uses a key, set your own at `chrome://extensions/shortcuts`.

## Good to know

- Browser pages, such as settings and the web store, do not allow scrolling by extensions. Kshan snaps their visible view instead.
- Bars pinned to the page appear once. Items pinned to the bottom, such as chat bubbles, are left out of long snaps.
- One snap holds up to 60,000 device pixels in height.
- The browser allows two captures a second, so a long page takes about half a second per screen.

## Privacy

Kshan makes no network requests. Only your latest snap is kept, on your device, until you take the next one. See the [privacy policy](privacy-policy.html).

## For developers

Plain HTML, CSS and JavaScript, with no build step and no dependencies.

```
manifest.json   Manifest V3
background.js   Starts snaps, takes frames, opens the editor
capture.js      Runs in the page: area picker, scrolling, pinned bars
editor.*        Joins frames, mark-up, copy and save
glass.js        Glass lens on the editor bars
pdf.js          PDF writer
db.js           Latest snap, in IndexedDB
popup.*         Toolbar panel
theme.css       Shared colours
tests/run.cjs   End-to-end tests in Chromium (needs Playwright)
tests/audit.cjs Pixel audit: every edge and join, at 100, 125, 150 and 200% screen scale
```

`npm test` runs the tests. `npm run package` makes the folder and zip in `dist/`.

## About

<img src="docs/brand/devnetra-logo-dark-text.svg" alt="Devnetra Consultancy" width="140">

**Devnetra Consultancy** designs and builds thoughtful, privacy-first software. 📧 devnetraconsultancy@gmail.com

<sub>Released under the [MIT License](LICENSE.txt) · © 2026 Devnetra Consultancy</sub>
