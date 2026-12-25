# Contributing to Kshan

Thank you for helping make Kshan better. Bug reports, ideas and pull requests are all welcome.

## Run it locally

1. Fork and clone the repository.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the repository folder.
3. After editing, press the reload icon on Kshan's card and refresh the page you want to snap.

There is no build step, and nothing to install to run the extension. The tests need Node.js and Playwright.

## Ground rules

- **Plain web platform.** HTML, CSS and JavaScript only; no frameworks or packages.
- **Private.** No network requests, no analytics, no remote code, and no new permission without a very good reason.
- **Exact.** A snap has every pixel once: no cut edges, no repeated rows, no Kshan bar in the picture. Measure in whole device pixels.
- **Leave no trace.** After a snap the page is just as it was, scroll position included.
- **Plain look.** Black and white, flat, few words. Labels use Title Case.
- **Accessible.** Buttons and inputs need labels, and the menu and editor tools have keys.

## Before you open a pull request

- Run `npm test`. It opens Chromium and takes real snaps at several screen scales. `ONLY="full page" npm test` runs part of it.
- Run `npm run audit` if you touched `capture.js` or `editor.js`. It checks every pixel of a snap.
- Check that `chrome://extensions` shows no errors for Kshan.
- Bump `version` in `manifest.json` and add a line to `CHANGELOG.md` if users will notice the change.

## Commit messages

A short summary line in the imperative ("Add WebP export"), then a blank line and the reason, if it is not obvious.

By contributing you agree your work is released under the [MIT License](LICENSE.txt), and that you follow our [Code of Conduct](CODE_OF_CONDUCT.md).
