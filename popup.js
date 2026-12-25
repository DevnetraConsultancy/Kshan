/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";
const $ = (s) => document.querySelector(s);
const buttons = [...document.querySelectorAll("[data-mode]")];

async function snap(mode) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const delay = Number($("[name=delay]:checked").value);
  await chrome.runtime.sendMessage({ type: "snap", mode, tabId: tab.id, delay });
  window.close();
}

for (const b of buttons) b.onclick = () => snap(b.dataset.mode);
// The shine on a tile follows the pointer.
for (const b of buttons) {
  b.onpointermove = (e) => { b.style.setProperty("--x", `${e.offsetX}px`); b.style.setProperty("--y", `${e.offsetY}px`); };
  b.onpointerleave = () => { b.style.removeProperty("--x"); b.style.removeProperty("--y"); };
}
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const b = buttons[Number(e.key) - 1];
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
    if (b) b.title = shortcut ? `${shortcut} works on any page` : "Set a shortcut at chrome://extensions/shortcuts";
  }
});
