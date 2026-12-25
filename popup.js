/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";
const $ = (s) => document.querySelector(s);
const buttons = [...document.querySelectorAll("[data-mode]")];

let sent = false;
async function snap(mode) {
  if (sent) return;
  sent = true;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const delay = Number($("[name=delay]:checked").value);
  await chrome.runtime.sendMessage({ type: "snap", mode, tabId: tab.id, delay });
  window.close();
}

for (const b of buttons) b.onclick = () => snap(b.dataset.mode);
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // The place of the key counts too, for keyboards that type other digits.
  const b = buttons[(Number(e.key) || Number(e.code.replace(/^(Digit|Numpad)/, ""))) - 1];
  if (b) b.click();
});

chrome.storage.local.get({ autoCopy: true, autoSave: false, lastMode: "area" }).then((prefs) => {
  for (const id of ["autoCopy", "autoSave"]) {
    const box = document.getElementById(id);
    box.checked = prefs[id];
    box.onchange = () => chrome.storage.local.set({ [id]: box.checked });
  }
  // Enter repeats the last kind of snap.
  buttons.find((b) => b.dataset.mode === prefs.lastMode)?.focus();
});

chrome.commands.getAll().then((list) => {
  for (const { name, shortcut } of list) {
    const b = buttons.find((x) => x.dataset.mode === name);
    if (b) b.title = shortcut ? `Shortcut: ${shortcut}` : "Set a Shortcut at chrome://extensions/shortcuts";
  }
});
