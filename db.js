/*! Kshan © 2026 Devnetra Consultancy. Released under the MIT License; see LICENSE.txt. */
"use strict";

// Snaps live in IndexedDB on this device only.
// "snaps" holds one record per snap; "frames" holds the raw images it is stitched from.
const KshanDB = (() => {
  let opening;

  const open = () => (opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("kshan", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("snaps", { keyPath: "id" });
      req.result.createObjectStore("frames", { keyPath: ["id", "seq"] });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { opening = null; reject(req.error); };
  }));

  async function run(store, mode, work) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = work(tx.objectStore(store));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }

  const framesOf = (id) => IDBKeyRange.bound([id, 0], [id, Infinity]);
  const putSnap = (snap) => run("snaps", "readwrite", (s) => s.put(snap));
  const getSnap = (id) => run("snaps", "readonly", (s) => s.get(id));
  const putFrame = (frame) => run("frames", "readwrite", (s) => s.put(frame));
  const getFrames = (id) => run("frames", "readonly", (s) => s.getAll(framesOf(id)));
  const listSnaps = async () =>
    (await run("snaps", "readonly", (s) => s.getAll())).sort((a, b) => b.at - a.at);

  // Drops frames that a snap took but did not use.
  const trimFrames = (id, count) => run("frames", "readwrite", (s) => s.delete(IDBKeyRange.bound([id, count], [id, Infinity])));

  async function removeSnap(id) {
    await run("frames", "readwrite", (s) => s.delete(framesOf(id)));
    await run("snaps", "readwrite", (s) => s.delete(id));
  }

  // Keep only the newest snap, so its editor can be reloaded.
  async function prune() {
    for (const s of (await listSnaps()).slice(1)) await removeSnap(s.id);
  }

  // Frames without a snap are left over from one that never finished.
  async function sweepOrphans() {
    const known = new Set((await listSnaps()).map((s) => s.id));
    const keys = await run("frames", "readonly", (s) => s.getAllKeys());
    for (const id of new Set(keys.map((k) => k[0]))) if (!known.has(id)) await removeSnap(id);
  }

  return { putSnap, getSnap, putFrame, getFrames, trimFrames, listSnaps, removeSnap, prune, sweepOrphans };
})();
