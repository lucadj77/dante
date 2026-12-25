// Google Drive as the remote of a project: Drive's REST API (v3) with the drive.file scope,
// so Dante sees only the files and folders it made. Every project is a folder inside
// "DanteSync", at the top of the person's Drive. Paths are relative to the project's folder.

import type { Remote, RemoteFile } from "./remote";

export const SYNC_FOLDER = "DanteSync";
const FOLDER = "application/vnd.google-apps.folder";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

/** Gives a valid access token; called again after a 401 with `renew` true. */
export type TokenSource = (renew?: boolean) => Promise<string>;

export class DriveError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  md5Checksum?: string;
  parents?: string[];
  modifiedTime?: string;
  appProperties?: Record<string, string>;
}

/** Marks Dante's folders that are not projects, such as the one holding the backups. */
const KIND = "dante";

const quote = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

export class DriveClient {
  constructor(private token: TokenSource, private fetcher: typeof fetch = fetch.bind(globalThis)) {}

  async request(url: string, init: RequestInit = {}): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      const token = await this.token(attempt > 0);
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      let res: Response;
      try {
        res = await this.fetcher(url, { ...init, headers });
      } catch (e) {
        // The browser gives no detail ("Load failed", "Failed to fetch"): say which call it was.
        const where = new URL(url);
        const detail = e instanceof Error ? e.message : String(e);
        throw new DriveError(0, `Drive unreachable (${init.method ?? "GET"} ${where.pathname.replace(/^\/(upload\/)?drive\/v3/, "$1")}${where.searchParams.get("uploadType") ? " " + where.searchParams.get("uploadType") : ""}${where.searchParams.get("alt") ? " " + where.searchParams.get("alt") : ""}): ${detail}`);
      }
      if (res.ok) return res;
      // An expired token is renewed once; Drive asks to slow down with 429, 5xx and a 403
      // that names a rate limit.
      const text = await res.text().catch(() => "");
      const slowDown = res.status === 429 || res.status >= 500 || (res.status === 403 && /rateLimitExceeded/i.test(text));
      const retry = (res.status === 401 && attempt === 0) || (slowDown && attempt < 5);
      if (!retry) throw new DriveError(res.status, `Drive ${res.status}: ${text}`);
      if (res.status !== 401) await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }

  async json<T>(url: string, init?: RequestInit): Promise<T> {
    return (await this.request(url, init)).json() as Promise<T>;
  }

  /** Every item (not in the trash) matching `q`, page after page. */
  async find(q: string): Promise<DriveItem[]> {
    const out: DriveItem[] = [];
    let page: string | undefined;
    do {
      const params = new URLSearchParams({
        q: `${q} and trashed = false`,
        fields: "nextPageToken,files(id,name,mimeType,md5Checksum,parents,modifiedTime,appProperties)",
        pageSize: "1000",
        spaces: "drive",
      });
      if (page) params.set("pageToken", page);
      const res = await this.json<{ files: DriveItem[]; nextPageToken?: string }>(`${API}/files?${params}`);
      out.push(...res.files);
      page = res.nextPageToken;
    } while (page);
    return out;
  }

  /** The folder `name` in `parent`, made if missing; `kind` tells Dante's own folders from projects. */
  async folder(name: string, parent: string, kind?: string): Promise<string> {
    const found = (await this.find(`name = ${quote(name)} and ${quote(parent)} in parents and mimeType = '${FOLDER}'`)).filter((f) => f.appProperties?.[KIND] === kind);
    if (found.length) return found[0].id;
    return this.createFolder(parent, name, kind ? { [KIND]: kind } : undefined);
  }

  async createFolder(parent: string, name: string, props?: Record<string, string>): Promise<string> {
    const made = await this.json<DriveItem>(`${API}/files?fields=id`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent], ...(props ? { appProperties: props } : {}) }),
    });
    return made.id;
  }

  /** The folders in `parent`, with Dante's marks. */
  async folders(parent: string): Promise<{ id: string; name: string; modified: string; props: Record<string, string> }[]> {
    return (await this.find(`${quote(parent)} in parents and mimeType = '${FOLDER}'`)).map((f) => ({ id: f.id, name: f.name, modified: f.modifiedTime ?? "", props: f.appProperties ?? {} }));
  }

  async setProps(id: string, props: Record<string, string>): Promise<void> {
    await this.request(`${API}/files/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appProperties: props }),
    });
  }

  /** A copy made by Drive itself: nothing is sent from this device. */
  async copy(id: string, parent: string, name: string): Promise<void> {
    await this.request(`${API}/files/${encodeURIComponent(id)}/copy?fields=id`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, parents: [parent] }),
    });
  }

  /** Puts a file or folder in Drive's trash, where it stays for 30 days. */
  async trash(id: string): Promise<void> {
    await this.request(`${API}/files/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trashed: true }),
    });
  }

  async root(): Promise<string> {
    return this.folder(SYNC_FOLDER, "root");
  }

  /** The folders of the projects synced so far, by name. */
  async projects(): Promise<string[]> {
    const root = await this.root();
    return (await this.folders(root)).filter((f) => !f.props[KIND]).map((f) => f.name).sort();
  }

  /** The remote of a folder by its id, such as a backup to bring back. */
  remote(id: string): DriveRemote {
    return new DriveRemote(this, id);
  }

  /** The remote of one project, making its folder on Drive if needed. */
  async project(name: string): Promise<DriveRemote> {
    return new DriveRemote(this, await this.folder(name, await this.root()));
  }
}

export class DriveRemote implements Remote {
  /** Folder ids by path ("" is the project's folder). */
  private folders = new Map<string, string>();

  constructor(private drive: DriveClient, readonly rootId: string) {
    this.folders.set("", rootId);
  }

  async list(): Promise<RemoteFile[]> {
    const files: RemoteFile[] = [];
    this.folders = new Map([["", this.rootId]]);
    // Breadth first, a few folders per request so a deep project needs few calls.
    let level: [string, string][] = [["", this.rootId]];
    while (level.length) {
      const next: [string, string][] = [];
      for (let i = 0; i < level.length; i += 30) {
        const batch = level.slice(i, i + 30);
        const pathOf = new Map(batch.map(([path, id]) => [id, path]));
        const items = await this.drive.find(`(${batch.map(([, id]) => `${quote(id)} in parents`).join(" or ")})`);
        for (const item of items) {
          const parent = (item.parents ?? []).find((p) => pathOf.has(p));
          if (parent === undefined) continue;
          const base = pathOf.get(parent)!;
          const path = base ? `${base}/${item.name}` : item.name;
          if (item.mimeType === FOLDER) {
            this.folders.set(path, item.id);
            next.push([path, item.id]);
          } else if (item.md5Checksum) {
            // Google Docs and other files without content of their own are left out.
            files.push({ id: item.id, path, md5: item.md5Checksum });
          }
        }
      }
      level = next;
    }
    return files;
  }

  /** Folders being made, so that files sent together into a new folder do not make it twice. */
  private making = new Map<string, Promise<string>>();

  private async folderOf(path: string): Promise<string> {
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    return this.folderAt(dir);
  }

  private async folderAt(dir: string): Promise<string> {
    const known = this.folders.get(dir);
    if (known) return known;
    let pending = this.making.get(dir);
    if (!pending) {
      const parent = dir.includes("/") ? dir.slice(0, dir.lastIndexOf("/")) : "";
      const name = dir.slice(dir.lastIndexOf("/") + 1);
      pending = this.folderAt(parent).then(async (parentId) => {
        const id = await this.drive.folder(name, parentId);
        this.folders.set(dir, id);
        return id;
      });
      this.making.set(dir, pending);
      pending.finally(() => this.making.delete(dir)).catch(() => {});
    }
    return pending;
  }

  async download(id: string): Promise<Uint8Array> {
    const res = await this.drive.request(`${API}/files/${encodeURIComponent(id)}?alt=media`);
    return new Uint8Array(await res.arrayBuffer());
  }

  async upload(path: string, content: Uint8Array, id?: string): Promise<RemoteFile> {
    const fields = "id,name,md5Checksum";
    let item: DriveItem;
    if (id !== undefined) {
      item = await this.drive.json<DriveItem>(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=${fields}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/octet-stream" },
        body: content as BodyInit,
      });
    } else {
      const name = path.slice(path.lastIndexOf("/") + 1);
      const parent = await this.folderOf(path);
      const boundary = `dante${Math.random().toString(36).slice(2)}`;
      const head = new TextEncoder().encode(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [parent] })}\r\n` +
          `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
      );
      const tail = new TextEncoder().encode(`\r\n--${boundary}--`);
      const body = new Uint8Array(head.length + content.length + tail.length);
      body.set(head);
      body.set(content, head.length);
      body.set(tail, head.length + content.length);
      item = await this.drive.json<DriveItem>(`${UPLOAD}/files?uploadType=multipart&fields=${fields}`, {
        method: "POST",
        headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
        body: body as BodyInit,
      });
    }
    return { id: item.id, path, md5: item.md5Checksum ?? "" };
  }

  async move(id: string, path: string): Promise<RemoteFile> {
    const current = await this.drive.json<DriveItem>(`${API}/files/${encodeURIComponent(id)}?fields=parents`);
    const parent = await this.folderOf(path);
    const params = new URLSearchParams({ fields: "id,name,md5Checksum" });
    const old = (current.parents ?? []).filter((p) => p !== parent);
    if (old.length || !(current.parents ?? []).includes(parent)) {
      params.set("addParents", parent);
      if (old.length) params.set("removeParents", old.join(","));
    }
    const item = await this.drive.json<DriveItem>(`${API}/files/${encodeURIComponent(id)}?${params}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: path.slice(path.lastIndexOf("/") + 1) }),
    });
    return { id: item.id, path, md5: item.md5Checksum ?? "" };
  }

  async remove(id: string): Promise<void> {
    // In Drive's trash, where the person can bring it back for 30 days.
    await this.drive.trash(id);
  }
}
