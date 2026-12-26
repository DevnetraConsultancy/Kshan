<div align="center">

<img src="icons/icon128.png" width="88" height="88" alt="Kshan logo">

# Kshan

**Snap any part of a page, or all of it, in one click.**

<sub>क्षण · *“moment”* — because a good one should not take five clicks to keep</sub>

<br>

<a href="https://github.com/DevnetraConsultancy/Kshan/releases/latest"><img src="docs/button.svg" alt="Download Kshan" height="48"></a>

[![Release](https://img.shields.io/github/v/release/DevnetraConsultancy/Kshan?style=flat-square&color=000&labelColor=555&label=release)](https://github.com/DevnetraConsultancy/Kshan/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-000?style=flat-square)](LICENSE.txt)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-000?style=flat-square&logo=googlechrome&logoColor=white)](manifest.json)
[![Chrome 111+](https://img.shields.io/badge/Chrome-111%2B-000?style=flat-square)](#-install)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-000?style=flat-square)](#-for-developers)
[![No network requests](https://img.shields.io/badge/network%20requests-0-000?style=flat-square)](#-privacy)
[![Stars](https://img.shields.io/github/stars/DevnetraConsultancy/Kshan?style=flat-square&color=000)](https://github.com/DevnetraConsultancy/Kshan/stargazers)

[**Download**](https://github.com/DevnetraConsultancy/Kshan/releases/latest) &nbsp;·&nbsp;
[Four Snaps](#-four-snaps) &nbsp;·&nbsp;
[Tour](#-a-quick-tour) &nbsp;·&nbsp;
[Features](#-features) &nbsp;·&nbsp;
[Install](#-install) &nbsp;·&nbsp;
[Privacy](#-privacy) &nbsp;·&nbsp;
[FAQ](#-faq) &nbsp;·&nbsp;
[Changelog](CHANGELOG.md)

<br>

<img src="docs/showcase/hero.jpg" alt="A whole page snapped and marked up in the Kshan editor, with the Kshan menu beside it" width="100%">

</div>

<br>

<table>
<tr>
<td width="33%" valign="top">

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/zap.svg"><img src="docs/icons/light/zap.svg" width="20" height="20" align="absmiddle" alt=""></picture> One Click
Choose a snap and it is already on your clipboard. Paste it into a chat, a mail or a document.

</td>
<td width="33%" valign="top">

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/crosshair.svg"><img src="docs/icons/light/crosshair.svg" width="20" height="20" align="absmiddle" alt=""></picture> Exact to the Pixel
No cut edges, no repeated rows, no missing last line. [Every pixel is checked](#-checked-pixel-by-pixel) at four screen scales.

</td>
<td width="33%" valign="top">

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/shield-check.svg"><img src="docs/icons/light/shield-check.svg" width="20" height="20" align="absmiddle" alt=""></picture> Private
No account, no upload, no tracking. Kshan makes no network requests at all.

</td>
</tr>
</table>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/camera.svg"><img src="docs/icons/light/camera.svg" width="20" height="20" align="absmiddle" alt=""></picture> Four Snaps

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Snap | Keys | What it does |
| --- | --- | --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/scan.svg"><img src="docs/icons/light/scan.svg" width="20" height="20" align="absmiddle" alt=""></picture> | **Area** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>1</kbd> | Drag any area, or click a block to take exactly that block. Drag to the screen edge and the page scrolls along. |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/app-window.svg"><img src="docs/icons/light/app-window.svg" width="20" height="20" align="absmiddle" alt=""></picture> | **Visible View** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>2</kbd> | Just what you see now. |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/file-text.svg"><img src="docs/icons/light/file-text.svg" width="20" height="20" align="absmiddle" alt=""></picture> | **Full Page** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>3</kbd> | Top to bottom and side to side, scrolled for you. |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/monitor-down.svg"><img src="docs/icons/light/monitor-down.svg" width="20" height="20" align="absmiddle" alt=""></picture> | **Scroll** | <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>4</kbd> | Starts where you are and keeps going until you press <kbd>Enter</kbd>. Made for chats, feeds and side panels. |

> **Example:** a long recipe page. Press <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>3</kbd>, wait a few seconds, then press <kbd>Ctrl</kbd> <kbd>V</kbd> in a chat. The whole recipe is there, in one picture.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/map.svg"><img src="docs/icons/light/map.svg" width="20" height="20" align="absmiddle" alt=""></picture> A Quick Tour

<img src="docs/showcase/tour.jpg" alt="Annotated tour of the editor: copy, save, hide, highlight, numbered steps, boxes, crop and undo" width="100%">

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/list-checks.svg"><img src="docs/icons/light/list-checks.svg" width="20" height="20" align="absmiddle" alt=""></picture> Features

<table>
<tr>
<td width="50%" valign="top">

**Capture**

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/component.svg"><img src="docs/icons/light/component.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Smart blocks**: point at a card, picture or table and click<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/panel-right.svg"><img src="docs/icons/light/panel-right.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Inner panels**: works in apps that scroll a panel, not the page<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/move-horizontal.svg"><img src="docs/icons/light/move-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Wide pages**: Full Page takes the whole width too<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/pin.svg"><img src="docs/icons/light/pin.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Pinned bars appear once**, not on every screen<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/image.svg"><img src="docs/icons/light/image.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Lazy pictures** are given time to load<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/timer.svg"><img src="docs/icons/light/timer.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **3 or 5 second wait**, to open a menu before the snap

</td>
<td width="50%" valign="top">

**Mark Up**

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/move-up-right.svg"><img src="docs/icons/light/move-up-right.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Arrow, box, pen and text**<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/highlighter.svg"><img src="docs/icons/light/highlighter.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Highlighter** that keeps the words readable<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/list-ordered.svg"><img src="docs/icons/light/list-ordered.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Numbered steps** that count by themselves<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/eye-off.svg"><img src="docs/icons/light/eye-off.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Hide** phone numbers, names and keys<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/crop.svg"><img src="docs/icons/light/crop.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Crop**, and move any mark later<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/undo-2.svg"><img src="docs/icons/light/undo-2.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Undo and redo** for everything

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Save and Share**

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/copy-check.svg"><img src="docs/icons/light/copy-check.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Copied automatically**, and copied again when you ask<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/save.svg"><img src="docs/icons/light/save.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **PNG, JPG or PDF**<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/download.svg"><img src="docs/icons/light/download.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Save Automatically**, if you want every snap as a file<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/scan-search.svg"><img src="docs/icons/light/scan-search.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Full sharpness** on high-resolution screens

</td>
<td width="50%" valign="top">

**Quick to Use**

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/keyboard.svg"><img src="docs/icons/light/keyboard.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **A key for each snap**, and you can change them<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/repeat.svg"><img src="docs/icons/light/repeat.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Enter repeats** your last kind of snap from the menu<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/mouse-pointer-click.svg"><img src="docs/icons/light/mouse-pointer-click.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Right-click menu** on any page<br>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/toggle-right.svg"><img src="docs/icons/light/toggle-right.svg" width="16" height="16" align="absmiddle" alt=""></picture>&nbsp; **Two switches**, no settings page to learn

</td>
</tr>
</table>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/images.svg"><img src="docs/icons/light/images.svg" width="20" height="20" align="absmiddle" alt=""></picture> Gallery

<table>
<tr>
<td width="50%"><img src="docs/showcase/area.jpg" alt="Dragging an area, with its size shown below"><p align="center"><sub><b>Area</b> · drag it, or click a block</sub></p></td>
<td width="50%"><img src="docs/showcase/scroll.jpg" alt="A scrolling snap in progress with a Stop and Keep button"><p align="center"><sub><b>Scroll</b> · stop whenever you have enough</sub></p></td>
</tr>
<tr>
<td width="50%"><img src="docs/showcase/editor.jpg" alt="The editor with a box, an arrow, steps, a highlight and hidden numbers"><p align="center"><sub><b>Editor</b> · mark up, hide, crop</sub></p></td>
<td width="50%" align="center"><img src="docs/showcase/popup.png" alt="The Kshan menu with four snaps" width="264"><p align="center"><sub><b>Menu</b> · four snaps, two switches</sub></p></td>
</tr>
</table>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/keyboard.svg"><img src="docs/icons/light/keyboard.svg" width="20" height="20" align="absmiddle" alt=""></picture> Keyboard Shortcuts

| Keys | Action |
| --- | --- |
| <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>1</kbd> – <kbd>4</kbd> | Take a snap from any page |
| <kbd>1</kbd> – <kbd>4</kbd> | Take a snap from the open menu |
| <kbd>Enter</kbd> | Stop a long snap and keep it |
| <kbd>Esc</kbd> | Cancel |
| <kbd>Ctrl</kbd> <kbd>C</kbd> · <kbd>Ctrl</kbd> <kbd>S</kbd> | Copy or save, in the editor |
| <kbd>Ctrl</kbd> <kbd>Z</kbd> · <kbd>Ctrl</kbd> <kbd>Y</kbd> | Undo or redo |
| <kbd>C</kbd> <kbd>A</kbd> <kbd>R</kbd> <kbd>P</kbd> <kbd>M</kbd> <kbd>T</kbd> <kbd>N</kbd> <kbd>H</kbd> | Crop, Arrow, Box, Pen, Highlighter, Text, Step, Hide |
| <kbd>V</kbd> · <kbd>Del</kbd> | Move a mark, or delete it |
| <kbd>0</kbd> · <kbd>Ctrl</kbd> + wheel | Fit or actual size, zoom |

If another extension already uses a key, set your own at `chrome://extensions/shortcuts`.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/download.svg"><img src="docs/icons/light/download.svg" width="20" height="20" align="absmiddle" alt=""></picture> Install

1. Download **`Kshan-vX.Y.Z.zip`** from the [latest release](https://github.com/DevnetraConsultancy/Kshan/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped `Kshan` folder, the one with `manifest.json` in it.
4. Pin **Ks** to the toolbar, open any page and click it.

Prefer the source? Choose **Code › Download ZIP** at the top of this page, unzip it, and load that folder the same way.

> [!TIP]
> Keep the folder where it is after loading: Chrome runs the extension from it. Kshan needs Chrome 111 or later. Edge and Brave are built on the same engine. To use it in Incognito, open **Details** and turn on **Allow in Incognito**.

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/badge-check.svg"><img src="docs/icons/light/badge-check.svg" width="20" height="20" align="absmiddle" alt=""></picture> Verify Your Download

| File | SHA-256 |
| --- | --- |
| `Kshan-v1.4.4.zip` | `ef3876437ca994b2a8be3b6fc03b077752f753977414edb7538b708b1d518fba` |

```powershell
Get-FileHash .\Kshan-v1.4.4.zip
```

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/shield-check.svg"><img src="docs/icons/light/shield-check.svg" width="20" height="20" align="absmiddle" alt=""></picture> Privacy

| Kshan never… | |
| --- | --- |
| uploads your snaps | It makes no network requests at all |
| tracks you | No analytics, no telemetry, no ads, no account |
| watches your browsing | It sees a page only after you start a snap there |
| keeps a history | Only the latest snap is stored, on your device, until the next one |
| runs remote code | Everything ships inside the extension (Manifest V3) |

| Permission | Why |
| --- | --- |
| `activeTab`, `scripting` | See and scroll the current tab, only after you start a snap |
| `storage` | Remember your settings |
| `contextMenus` | The right-click menu |

Full details in the [privacy policy](privacy-policy.html).

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/scan.svg"><img src="docs/icons/light/scan.svg" width="20" height="20" align="absmiddle" alt=""></picture> Checked Pixel by Pixel

A screenshot tool that loses one line is worse than none. So Kshan is tested on sheets where **every pixel holds its own address**. If a snap cuts, repeats or shifts anything, the test names the exact pixel.

| Check | How much |
| --- | --- |
| Pixel audit | 72 snaps at 100, 125, 150 and 200% screen scale, and at three page zooms |
| End-to-end tests | 51 tests, run in a real Chromium at each scale |

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/circle-question-mark.svg"><img src="docs/icons/light/circle-question-mark.svg" width="20" height="20" align="absmiddle" alt=""></picture> FAQ

<details>
<summary><b>What is the difference between Full Page and Scroll?</b></summary>
<br><b>Full Page</b> always starts at the top and takes everything. <b>Scroll</b> starts where you are and stops when you say so, which suits chats and endless feeds.
</details>

<details>
<summary><b>Why does a long page take a few seconds?</b></summary>
<br>Chrome lets an extension take two pictures a second, so allow about half a second for each screen of the page.
</details>

<details>
<summary><b>Why can I only snap the visible view on some pages?</b></summary>
<br>Chrome does not let extensions scroll its own pages, such as settings and the Chrome Web Store. PDF files, and pages that scroll inside a frame, cannot be scrolled either. Kshan tells you when this happens.
</details>

<details>
<summary><b>Is there a size limit?</b></summary>
<br>Yes. One snap holds up to 60,000 pixels in height and 20,000 in width. Kshan tells you if a page is taller than that.
</details>

<details>
<summary><b>Something fixed to the bottom of the page is missing. Why?</b></summary>
<br>Chat bubbles and cookie bars would repeat on every screen, so long snaps leave them out. <b>Visible View</b> keeps them.
</details>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/code.svg"><img src="docs/icons/light/code.svg" width="20" height="20" align="absmiddle" alt=""></picture> For Developers

No build step and no dependencies: plain HTML, CSS and JavaScript.

```
manifest.json     Manifest V3
background.js     Starts snaps, takes frames, opens the editor
capture.js        Runs in the page: area picker, scrolling, pinned bars
editor.*          Joins frames, mark-up, copy and save
popup.*           Toolbar menu
theme.css         Shared colours
pdf.js, db.js     PDF writer, and the latest snap in IndexedDB
tests/run.cjs     End-to-end tests in Chromium (needs Playwright)
tests/audit.cjs   Pixel audit of every edge and join
tools/            Icons and packaging
```

```sh
npm test            # end-to-end tests
npm run audit       # pixel audit
npm run package     # folder and zip in dist/
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and checks, and [SECURITY.md](SECURITY.md) to report a vulnerability.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/building-2.svg"><img src="docs/icons/light/building-2.svg" width="20" height="20" align="absmiddle" alt=""></picture> About

<table>
  <tr>
    <td width="270" align="center" valign="middle">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/brand/devnetra-main-white.svg">
        <img src="docs/brand/devnetra-main-black.svg" alt="Devnetra Consultancy" width="240">
      </picture>
    </td>
    <td valign="middle">
      <strong>Devnetra Consultancy</strong> designs and builds thoughtful, privacy-first software.<br>
      Kshan answers a simple question: why should a screenshot take more than one click?
    </td>
  </tr>
</table>

### <picture><source media="(prefers-color-scheme: dark)" srcset="docs/icons/dark/layout-grid.svg"><img src="docs/icons/light/layout-grid.svg" width="20" height="20" align="absmiddle" alt=""></picture> More from Devnetra

<table>
<tr><th colspan="3" align="left"><br>Web Apps</th></tr>
<tr>
<td width="64" align="center"><a href="https://devnetra.in/sentinel"><img src="docs/logos/sentinel.png" width="36" height="36" alt="Sentinel logo"></a></td>
<td width="190"><a href="https://devnetra.in/sentinel"><b>Sentinel</b></a></td>
<td width="584">Geography, polity, maths, reasoning and static GK in one app</td>
</tr>
<tr>
<td width="64" align="center"><a href="https://devnetra.in/products/neeline"><img src="docs/logos/neeline.png" width="36" height="36" alt="NeeLine logo"></a></td>
<td width="190"><a href="https://devnetra.in/products/neeline"><b>NeeLine</b></a></td>
<td width="584">All of history on one number line</td>
</tr>
<tr>
<td width="64" align="center"><a href="https://devnetra.in/products/godwatch"><img src="docs/logos/godwatch.png" width="36" height="36" alt="GodWatch logo"></a></td>
<td width="190"><a href="https://devnetra.in/products/godwatch"><b>GodWatch</b></a></td>
<td width="584">A daily habit tracker with streaks and analytics</td>
</tr>
<tr>
<td width="64" align="center"><a href="https://devnetra.in/products/familyvista"><img src="docs/logos/familyvista.png" width="36" height="36" alt="FamilyVista logo"></a></td>
<td width="190"><a href="https://devnetra.in/products/familyvista"><b>FamilyVista</b></a></td>
<td width="584">Private family photo albums, shared by email</td>
</tr>
<tr>
<td width="64" align="center"><a href="https://devnetra.in/products/gammagym"><img src="docs/logos/gammagym.png" width="36" height="36" alt="GammaGym logo"></a></td>
<td width="190"><a href="https://devnetra.in/products/gammagym"><b>GammaGym</b></a></td>
<td width="584">A gym plan on your phone, set by set</td>
</tr>
<tr><th colspan="3" align="left"><br>Windows Software</th></tr>
<tr>
<td width="64" align="center"><a href="https://github.com/DevnetraConsultancy/NDM-Nee-Download-Manager"><img src="docs/logos/ndm.png" width="36" height="36" alt="NDM logo"></a></td>
<td width="190"><a href="https://github.com/DevnetraConsultancy/NDM-Nee-Download-Manager"><b>NDM</b></a></td>
<td width="584">A download manager with parallel connections, video and torrents</td>
</tr>
<tr><th colspan="3" align="left"><br>Chrome Extensions</th></tr>
<tr>
<td width="64" align="center"><a href="https://github.com/DevnetraConsultancy/Sutra-Fast-Bookmark-Manager"><img src="docs/logos/sutra.png" width="36" height="36" alt="Sutra logo"></a></td>
<td width="190"><a href="https://github.com/DevnetraConsultancy/Sutra-Fast-Bookmark-Manager"><b>Sutra</b></a></td>
<td width="584">A fast, private new tab with your bookmarks in groups</td>
</tr>
<tr>
<td width="64" align="center"><a href="https://github.com/DevnetraConsultancy/Smriti-Auto-Fast-Browser-Form-Filler"><img src="docs/logos/smriti.png" width="36" height="36" alt="Smriti logo"></a></td>
<td width="190"><a href="https://github.com/DevnetraConsultancy/Smriti-Auto-Fast-Browser-Form-Filler"><b>Smriti</b></a></td>
<td width="584">A private form filler: one click fills the whole form</td>
</tr>
<tr>
<td width="64" align="center"><a href="https://github.com/DevnetraConsultancy/Vismriti"><img src="docs/logos/vismriti.png" width="36" height="36" alt="Vismriti logo"></a></td>
<td width="190"><a href="https://github.com/DevnetraConsultancy/Vismriti"><b>Vismriti</b></a></td>
<td width="584">A cache cleaner that keeps you signed in</td>
</tr>
</table>

See them all at [devnetra.in/products](https://devnetra.in/products).

<div align="center">

<br>

If Kshan saves you a few clicks, star the repository and tell a friend who still crops by hand.

<a href="https://devnetra.in/connect?product=Kshan"><img src="docs/connect.svg" alt="Connect with Us" height="52"></a>

<br><br>

<sub>Released under the <a href="LICENSE.txt">MIT License</a> · © 2026 Devnetra Consultancy · Icons by <a href="https://lucide.dev">Lucide</a>, under the <a href="docs/icons/LICENSE.txt">ISC License</a></sub>

</div>
