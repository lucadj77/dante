// The project folders a browser was allowed to use, remembered between visits. The browser
// keeps the folder itself (a "handle") in IndexedDB; recent projects name it as "web:<id>".

import { BrowserFs } from "./browserFs";
import { inTauri } from "./tauriFs";

const DB = "dante";
const STORE = "folders";
export const WEB_PREFIX = "web:";

/** True in a Chromium browser, where Dante can work on a folder of the computer. */
export function webFolders(): boolean {
  return !inTauri() && typeof window !== "undefined" && "showDirectoryPicker" in window;
}

export const isWebPath = (path: string) => path.startsWith(WEB_PREFIX);

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

/** Every remembered folder, by its "web:" path. */
async function all(): Promise<Map<string, FileSystemDirectoryHandle>> {
  const [keys, values] = await Promise.all([
    run("readonly", (s) => s.getAllKeys()),
    run<FileSystemDirectoryHandle[]>("readonly", (s) => s.getAll()),
  ]);
  return new Map(keys.map((k, i) => [String(k), values[i]]));
}

/** Remembers a folder and returns its path; a folder already known keeps its path. */
export async function rememberFolder(handle: FileSystemDirectoryHandle): Promise<string> {
  for (const [path, known] of await all()) if (await known.isSameEntry(handle)) return path;
  const path = WEB_PREFIX + crypto.randomUUID();
  await run("readwrite", (s) => s.put(handle, path));
  return path;
}

export async function forgetFolder(path: string): Promise<void> {
  if (path.startsWith(BROWSER_PREFIX)) return;
  await run("readwrite", (s) => s.delete(path));
}

/**
 * Folders kept by the browser are named by path, not remembered as handles: Safari cannot
 * store a handle in IndexedDB ("The object can not be cloned").
 */
const BROWSER_PREFIX = WEB_PREFIX + "opfs:";

async function browserProjects(create = false): Promise<FileSystemDirectoryHandle> {
  return (await navigator.storage.getDirectory()).getDirectoryHandle("projects", { create });
}

/** The path of a project folder kept by the browser, among the recent projects. */
export const browserFolderPath = (handle: FileSystemDirectoryHandle) => BROWSER_PREFIX + handle.name;

/** Deletes a folder kept by the browser, such as one left half-filled by a failed download. */
export async function removeBrowserFolder(handle: FileSystemDirectoryHandle): Promise<void> {
  await (await browserProjects()).removeEntry(handle.name, { recursive: true });
}

export async function folderAt(path: string): Promise<FileSystemDirectoryHandle | null> {
  if (path.startsWith(BROWSER_PREFIX)) {
    try {
      return await (await browserProjects()).getDirectoryHandle(path.slice(BROWSER_PREFIX.length));
    } catch {
      return null;
    }
  }
  return (await run<FileSystemDirectoryHandle | undefined>("readonly", (s) => s.get(path))) ?? null;
}

/**
 * Makes sure Dante may change the folder, asking the writer when the browser wants it
 * (it must follow a click). False when refused.
 */
export async function allow(handle: FileSystemDirectoryHandle, ask = true): Promise<boolean> {
  // A folder kept by the browser (Safari has no permissions to ask for): always Dante's.
  if (typeof handle.queryPermission !== "function") return true;
  if ((await handle.queryPermission({ mode: "readwrite" })) === "granted") return true;
  return ask && (await handle.requestPermission({ mode: "readwrite" })) === "granted";
}

/** Asks the writer to choose a folder; null if they cancelled. */
export async function chooseFolder(startIn?: FileSystemHandle): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await window.showDirectoryPicker({ id: "dante-project", mode: "readwrite", startIn });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return null;
    throw e;
  }
}

/** The project folder at a remembered path, if it is still there and allowed. */
export async function webFs(path: string, ask = true): Promise<BrowserFs | null> {
  const handle = await folderAt(path);
  if (!handle || !(await allow(handle, ask))) return null;
  return new BrowserFs(handle, path);
}

/**
 * The path of the remembered project folder that holds `file` (a launcher opened with a
 * double-click) directly. Null when none does.
 */
export async function folderHolding(file: FileSystemHandle): Promise<string | null> {
  for (const [path, handle] of await all()) {
    try {
      if ((await handle.resolve(file))?.length === 1) return path;
    } catch {
      // A folder no longer there.
    }
  }
  return null;
}

/** Asks the browser to keep Dante's data even when the disk fills up. */
export function keepData(): void {
  void navigator.storage?.persist?.().catch(() => {});
}

/** True where the browser keeps folders of its own for Dante (OPFS): Safari, Firefox, Chromium. */
export function browserStorage(): boolean {
  return !inTauri() && typeof navigator !== "undefined" && typeof navigator.storage?.getDirectory === "function";
}

/**
 * A new empty folder kept by the browser, for a project brought from Drive. Its name follows
 * `name`, with a number when a folder of that name is already there.
 */
export async function newBrowserFolder(name: string): Promise<FileSystemDirectoryHandle> {
  const root = await browserProjects(true);
  const base = name.replace(/[\\/:*?"<>|]/g, "-").trim() || "Dante";
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? base : `${base} ${n}`;
    try {
      await root.getDirectoryHandle(candidate);
    } catch {
      keepData();
      return root.getDirectoryHandle(candidate, { create: true });
    }
  }
}
