import { describe, expect, it } from "vitest";
import { MemoryFs } from "$lib/core/fs";
import { md5 } from "$lib/core/sync/md5";
import { DriveClient, SYNC_FOLDER } from "$lib/core/sync/drive";
import { syncProject } from "$lib/core/sync/engine";

/** Just enough of Drive's REST API to run the adapter against: files, folders, trash, uploads. */
class FakeDrive {
  items = new Map<string, { name: string; mimeType: string; parents: string[]; trashed: boolean; content?: Uint8Array }>();
  calls: string[] = [];
  expireNext = false;
  private next = 1;

  fetch = async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    this.calls.push(`${method} ${url.pathname}`);
    if (new Headers(init.headers).get("Authorization") !== "Bearer ok") return new Response("no", { status: 401 });
    if (this.expireNext) {
      this.expireNext = false;
      return new Response("expired", { status: 401 });
    }
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
    const meta = (id: string) => {
      const f = this.items.get(id)!;
      return { id, name: f.name, mimeType: f.mimeType, parents: f.parents, ...(f.content ? { md5Checksum: md5(f.content) } : {}) };
    };
    const path = url.pathname.replace(/^\/(upload\/)?drive\/v3/, "");
    if (path === "/files" && method === "GET") {
      const q = url.searchParams.get("q")!;
      const parents = [...q.matchAll(/'([^']+)' in parents/g)].map((m) => m[1]);
      const name = /name = '([^']+)'/.exec(q)?.[1];
      const onlyFolders = q.includes("mimeType = 'application/vnd.google-apps.folder'");
      const files = [...this.items.keys()]
        .filter((id) => {
          const f = this.items.get(id)!;
          return !f.trashed && f.parents.some((p) => parents.includes(p)) && (!name || f.name === name) && (!onlyFolders || f.mimeType.endsWith("folder"));
        })
        .map(meta);
      return json({ files });
    }
    const body = init.body as Uint8Array | string | undefined;
    if (path === "/files" && method === "POST") {
      const id = `d${this.next++}`;
      if (url.searchParams.get("uploadType") === "multipart") {
        const raw = body as Uint8Array;
        const text = new TextDecoder("latin1").decode(raw);
        const boundary = /boundary=(\S+)/.exec(new Headers(init.headers).get("Content-Type")!)![1];
        const parts = text.split(`--${boundary}`);
        const m = JSON.parse(parts[1].split("\r\n\r\n")[1].trim());
        const start = text.indexOf("\r\n\r\n", text.indexOf(parts[2])) + 4;
        const end = text.lastIndexOf(`\r\n--${boundary}--`);
        this.items.set(id, { name: m.name, mimeType: "text/markdown", parents: m.parents, trashed: false, content: raw.slice(start, end) });
      } else {
        const m = JSON.parse(body as string);
        this.items.set(id, { name: m.name, mimeType: m.mimeType, parents: m.parents, trashed: false });
      }
      return json(meta(id));
    }
    const id = decodeURIComponent(path.replace("/files/", ""));
    const item = this.items.get(id);
    if (!item) return new Response("not found", { status: 404 });
    if (method === "GET") return url.searchParams.get("alt") === "media" ? new Response(item.content as BodyInit) : json(meta(id));
    if (method === "PATCH") {
      if (url.searchParams.get("uploadType") === "media") item.content = new Uint8Array(body as Uint8Array);
      else {
        const m = JSON.parse(body as string);
        if (m.name) item.name = m.name;
        if (m.trashed) item.trashed = true;
        const add = url.searchParams.get("addParents");
        const remove = url.searchParams.get("removeParents")?.split(",") ?? [];
        if (add) item.parents = [...item.parents.filter((p) => !remove.includes(p)), add];
      }
      return json(meta(id));
    }
    return new Response("?", { status: 400 });
  };

  /** The path of every file not in the trash, as the person would see it in DanteSync. */
  tree(): Record<string, string> {
    const pathOf = (id: string): string => {
      const f = this.items.get(id)!;
      const parent = f.parents[0];
      return parent === "root" ? f.name : `${pathOf(parent)}/${f.name}`;
    };
    const out: Record<string, string> = {};
    for (const [id, f] of this.items) if (!f.trashed && f.content) out[pathOf(id)] = new TextDecoder().decode(f.content);
    return out;
  }
}

const options = { device: "Mac", date: "2026-12-24", lang: "it" as const };

describe("Google Drive", () => {
  it("syncs a project into DanteSync and back to a second device", async () => {
    const drive = new FakeDrive();
    const client = new DriveClient(async () => "ok", drive.fetch);
    const mac = new MemoryFs({ "dante.yaml": "title: Prova\n", "Manoscritto/010 Arrivo.md": "C'era una volta. àèì", "Bibbia/Luca.md": "x" });
    await syncProject(mac, await client.project("Prova"), options);
    expect(drive.tree()).toEqual({
      [`${SYNC_FOLDER}/Prova/dante.yaml`]: "title: Prova\n",
      [`${SYNC_FOLDER}/Prova/Manoscritto/010 Arrivo.md`]: "C'era una volta. àèì",
      [`${SYNC_FOLDER}/Prova/Bibbia/Luca.md`]: "x",
    });
    expect(await client.projects()).toEqual(["Prova"]);

    const phone = new MemoryFs({});
    await syncProject(phone, await client.project("Prova"), { ...options, device: "iPhone" });
    expect(await phone.readText("Manoscritto/010 Arrivo.md")).toBe("C'era una volta. àèì");

    // A rename and a deletion on the phone reach Drive, with the same file ids.
    await phone.rename("Manoscritto/010 Arrivo.md", "Manoscritto/010 Partenza.md");
    await phone.remove("Bibbia/Luca.md");
    const ids = new Set(drive.items.keys());
    await syncProject(phone, await client.project("Prova"), { ...options, device: "iPhone" });
    expect(Object.keys(drive.tree()).sort()).toEqual([`${SYNC_FOLDER}/Prova/Manoscritto/010 Partenza.md`, `${SYNC_FOLDER}/Prova/dante.yaml`]);
    expect([...drive.items.keys()].every((id) => ids.has(id))).toBe(true);

    await syncProject(mac, await client.project("Prova"), options);
    expect(await mac.exists("Manoscritto/010 Partenza.md")).toBe(true);
    expect(await mac.exists("Manoscritto/010 Arrivo.md")).toBe(false);
  });

  it("asks for a new token once when Drive says the old one expired", async () => {
    const drive = new FakeDrive();
    const asked: boolean[] = [];
    const client = new DriveClient(async (renew) => (asked.push(!!renew), "ok"), drive.fetch);
    drive.expireNext = true;
    expect(await client.projects()).toEqual([]);
    expect(asked.slice(0, 2)).toEqual([false, true]);
  });
});

describe("Google Drive errors", () => {
  it("says which call failed when the browser gives no detail", async () => {
    const client = new DriveClient(async () => "ok", async () => {
      throw new TypeError("Load failed");
    });
    await expect(client.projects()).rejects.toThrow("Drive unreachable (GET /files): Load failed");
  });
});

describe("Google Drive, many files", () => {
  it("sends files together without making a folder twice, and tells the progress", async () => {
    const drive = new FakeDrive();
    const client = new DriveClient(async () => "ok", drive.fetch);
    const files: Record<string, string> = { "dante.yaml": "title: Tante\n" };
    for (let i = 0; i < 25; i++) files[`Manoscritto/Capitolo ${i % 3}/${String(i).padStart(3, "0")} Scena.md`] = `scena ${i}`;
    const fs = new MemoryFs(files);
    const progress: [number, number][] = [];
    await syncProject(fs, await client.project("Tante"), { ...options, onProgress: (d, t) => progress.push([d, t]) });
    const names = [...drive.items.values()].filter((f) => f.mimeType.endsWith("folder")).map((f) => f.name).sort();
    expect(names).toEqual(["Capitolo 0", "Capitolo 1", "Capitolo 2", SYNC_FOLDER, "Manoscritto", "Tante"].sort());
    expect(Object.keys(drive.tree())).toHaveLength(26);
    expect(progress[0]).toEqual([0, 26]);
    expect(progress.at(-1)).toEqual([26, 26]);
  });
});
