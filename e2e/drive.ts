import { createHash } from "node:crypto";
import type { Page, Route } from "@playwright/test";

// A Google Drive kept in memory behind the addresses Dante calls, with a sign-in that says
// yes at once: enough to try the sync, with nothing leaving the computer.

const FOLDER = "application/vnd.google-apps.folder";
const ANY = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

interface Item {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  modifiedTime: string;
  appProperties: Record<string, string>;
  trashed: boolean;
  content?: Buffer;
  md5Checksum?: string;
}

const md5 = (b: Buffer) => createHash("md5").update(b).digest("hex");

export class FakeDrive {
  items = new Map<string, Item>();
  /** How many times something was asked of it. */
  calls = 0;

  private add(o: Partial<Item> & { name: string }): Item {
    const id = `f${this.items.size + 1}`;
    const item: Item = { mimeType: "text/plain", parents: ["root"], modifiedTime: new Date().toISOString(), appProperties: {}, trashed: false, ...o, id };
    this.items.set(id, item);
    return item;
  }

  /** The text of the file whose name ends so, as Drive has it; "" when it has none. */
  text(name: string): string {
    return this.file(name)?.content?.toString("utf8") ?? "";
  }

  file(name: string): Item | undefined {
    return [...this.items.values()].find((i) => !i.trashed && i.mimeType !== FOLDER && i.name.endsWith(name) && !this.isBackup(i));
  }

  private isBackup(item: Item): boolean {
    for (let at: Item | undefined = item; at; at = this.items.get(at.parents[0])) if (at.name === "Backups") return true;
    return false;
  }

  /** Changes a file as another device would. */
  write(name: string, change: (text: string) => string): void {
    const item = this.file(name)!;
    this.fill(item, Buffer.from(change(item.content!.toString("utf8"))));
  }

  private fill(item: Item, content: Buffer): void {
    item.content = content;
    item.md5Checksum = md5(content);
    item.modifiedTime = new Date().toISOString();
  }

  private matches(i: Item, q: string): boolean {
    if (i.trashed) return false;
    const name = /name = '((?:[^'\\]|\\.)*)'/.exec(q);
    if (name && i.name !== name[1].replace(/\\(.)/g, "$1")) return false;
    const type = /mimeType = '([^']*)'/.exec(q);
    if (type && i.mimeType !== type[1]) return false;
    const parents = [...q.matchAll(/'([^']*)' in parents/g)].map((m) => m[1]);
    return !parents.length || parents.some((p) => i.parents.includes(p));
  }

  private copy(source: Item, parent: string, name = source.name): Item {
    const made = this.add({ ...source, name, parents: [parent] });
    if (source.mimeType === FOLDER) for (const child of [...this.items.values()]) if (!child.trashed && child.parents.includes(source.id)) this.copy(child, made.id);
    return made;
  }

  handle = async (route: Route): Promise<void> => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: ANY });
    this.calls++;
    const json = (o: unknown) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(o, (k, v) => (k === "content" ? undefined : v)), headers: ANY });
    const path = url.pathname.replace(/^\/(upload\/)?drive\/v3/, "");
    const upload = url.searchParams.get("uploadType");
    if (path === "/files" && method === "GET") return json({ files: [...this.items.values()].filter((i) => this.matches(i, url.searchParams.get("q") ?? "")) });
    if (path === "/files" && method === "POST") {
      if (upload !== "multipart") return json(this.add(JSON.parse(request.postData() ?? "{}")));
      const body = request.postDataBuffer()!;
      const boundary = "--" + request.headers()["content-type"].split("boundary=")[1];
      const text = body.toString("latin1");
      const from = text.indexOf("\r\n\r\n", text.indexOf(boundary, boundary.length)) + 4;
      const item = this.add(JSON.parse(Buffer.from(text.split(boundary)[1].split("\r\n\r\n")[1], "latin1").toString("utf8")));
      this.fill(item, body.subarray(from, text.lastIndexOf(`\r\n${boundary}--`)));
      return json(item);
    }
    const [, id, copy] = /^\/files\/([^/]+)(\/copy)?$/.exec(path) ?? [];
    const item = this.items.get(decodeURIComponent(id ?? ""));
    if (!item) return route.fulfill({ status: 404, body: "{}", headers: ANY });
    if (copy) {
      const meta = JSON.parse(request.postData() ?? "{}");
      return json(this.copy(item, meta.parents[0], meta.name));
    }
    if (method === "GET") return url.searchParams.get("alt") === "media" ? route.fulfill({ status: 200, body: item.content ?? Buffer.alloc(0), headers: ANY }) : json(item);
    if (upload === "media") {
      this.fill(item, request.postDataBuffer() ?? Buffer.alloc(0));
      return json(item);
    }
    const meta = JSON.parse(request.postData() ?? "{}");
    Object.assign(item.appProperties, meta.appProperties);
    if (meta.name) item.name = meta.name;
    if (meta.trashed) item.trashed = true;
    const [add, remove] = [url.searchParams.get("addParents"), url.searchParams.get("removeParents")];
    if (add) item.parents = [...item.parents.filter((p) => !(remove ?? "").split(",").includes(p)), add];
    return json(item);
  };

  async attach(page: Page): Promise<void> {
    await page.route(/https:\/\/www\.googleapis\.com\/(upload\/)?drive\/.*/, this.handle);
    const body = `window.google={accounts:{oauth2:{initTokenClient:(c)=>({requestAccessToken(){setTimeout(()=>c.callback({access_token:"token",expires_in:3600}),50)}}),revoke(t,d){d&&d()}}}};`;
    await page.route("https://accounts.google.com/gsi/client", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body }));
  }
}
