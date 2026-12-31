import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryFs } from "$lib/core/fs";
import { conflictOf } from "$lib/core/conflicts";
import { md5 } from "$lib/core/sync/md5";
import { merge3 } from "$lib/core/sync/merge";
import { MemoryRemote } from "$lib/core/sync/remote";
import { SYNC_STATE, SyncRefusedError, conflictCopyName, restartSync, syncProject } from "$lib/core/sync/engine";

const options = { device: "iPhone", date: "2026-12-24", lang: "it" as const };
const scene = "Manoscritto/010 Arrivo.md";

async function synced(files: Record<string, string>) {
  const fs = new MemoryFs({ "dante.yaml": "title: Prova\n", ...files });
  const remote = new MemoryRemote();
  await syncProject(fs, remote, options);
  return { fs, remote };
}

describe("md5", () => {
  it("matches the known values", () => {
    expect(md5("")).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5("The quick brown fox jumps over the lazy dog")).toBe("9e107d9d372bb6826bd81d3542a419d6");
    expect(md5("àèìòù")).toBe(md5(new TextEncoder().encode("àèìòù")));
    for (const n of [55, 56, 63, 64, 65, 1000, 100_000]) {
      const text = "àb".repeat(n);
      expect(md5(text)).toBe(createHash("md5").update(text).digest("hex"));
    }
  });
});

describe("three-way merge", () => {
  const base = "uno\ndue\ntre\nquattro\ncinque";
  it("takes the changes of both sides when they do not touch", () => {
    expect(merge3(base, "UNO\ndue\ntre\nquattro\ncinque", "uno\ndue\ntre\nquattro\nCINQUE")).toBe("UNO\ndue\ntre\nquattro\nCINQUE");
    expect(merge3(base, "uno\ndue\ntre\nquattro\ncinque\nsei", "zero\nuno\ndue\ntre\nquattro\ncinque")).toBe("zero\nuno\ndue\ntre\nquattro\ncinque\nsei");
  });
  it("fails when both change the same line differently", () => {
    expect(merge3(base, "uno\nDUE\ntre\nquattro\ncinque", "uno\nDue!\ntre\nquattro\ncinque")).toBeNull();
  });
  it("accepts the same change made on both sides", () => {
    expect(merge3(base, "uno\nDUE\ntre\nquattro\ncinque", "uno\nDUE\ntre\nquattro\ncinque")).toBe("uno\nDUE\ntre\nquattro\ncinque");
  });
});

describe("sync", () => {
  it("sends a new project and keeps Dante's own data out", async () => {
    const { fs, remote } = await synced({ [scene]: "C'era una volta.", ".dante/presence.json": "{}", ".trash/vecchia.md": "x" });
    expect(remote.text(scene)).toBe("C'era una volta.");
    expect(remote.text("dante.yaml")).toBe("title: Prova\n");
    expect(remote.text(".dante/presence.json")).toBeUndefined();
    expect(remote.text(".trash/vecchia.md")).toBeUndefined();
    expect(JSON.parse(await fs.readText(SYNC_STATE)).files[scene].md5).toBe(md5("C'era una volta."));
  });

  it("brings here what changed on Drive, and sends what changed here", async () => {
    const { fs, remote } = await synced({ [scene]: "uno", "Manoscritto/020 Notte.md": "due" });
    remote.put(scene, "uno, cambiato sul telefono");
    await fs.writeText("Manoscritto/020 Notte.md", "due, cambiato qui");
    const report = await syncProject(fs, remote, options);
    expect(report.downloaded).toEqual([scene]);
    expect(report.uploaded).toEqual(["Manoscritto/020 Notte.md"]);
    expect(await fs.readText(scene)).toBe("uno, cambiato sul telefono");
    expect(remote.text("Manoscritto/020 Notte.md")).toBe("due, cambiato qui");
    // A second run finds nothing to do.
    const again = await syncProject(fs, remote, options);
    expect(Object.values(again).every((list) => list.length === 0)).toBe(true);
  });

  it("merges changes to different paragraphs of the same scene", async () => {
    const { fs, remote } = await synced({ [scene]: "Primo.\n\nSecondo.\n\nTerzo." });
    remote.put(scene, "Primo, dal telefono.\n\nSecondo.\n\nTerzo.");
    await fs.writeText(scene, "Primo.\n\nSecondo.\n\nTerzo, dal computer.");
    const report = await syncProject(fs, remote, options);
    expect(report.merged).toEqual([scene]);
    expect(await fs.readText(scene)).toBe("Primo, dal telefono.\n\nSecondo.\n\nTerzo, dal computer.");
    expect(remote.text(scene)).toBe("Primo, dal telefono.\n\nSecondo.\n\nTerzo, dal computer.");
  });

  it("keeps a conflict copy when both change the same paragraph", async () => {
    const { fs, remote } = await synced({ [scene]: "Primo." });
    remote.put(scene, "Primo, dal telefono.");
    await fs.writeText(scene, "Primo, dal computer.");
    const report = await syncProject(fs, remote, options);
    const copy = "Manoscritto/010 Arrivo (copia in conflitto di iPhone 2026-12-24).md";
    expect(report.conflicts).toEqual([copy]);
    expect(await fs.readText(scene)).toBe("Primo, dal computer.");
    expect(await fs.readText(copy)).toBe("Primo, dal telefono.");
    expect(remote.text(copy)).toBe("Primo, dal telefono.");
    expect(conflictOf(copy, (p) => p === scene)).not.toBeNull();
  });

  it("deletes on each side what the other deleted, here into the trash", async () => {
    const { fs, remote } = await synced({ [scene]: "uno", "Note/idea.md": "idea" });
    for (const [id, f] of remote.files) if (f.path === scene) remote.files.delete(id);
    await fs.remove("Note/idea.md");
    const report = await syncProject(fs, remote, options);
    expect(report.trashedHere).toEqual([scene]);
    expect(report.removedThere).toEqual(["Note/idea.md"]);
    expect(await fs.exists(scene)).toBe(false);
    expect(await fs.readText(".trash/010 Arrivo.md")).toBe("uno");
    expect(remote.text("Note/idea.md")).toBeUndefined();
  });

  it("follows a rename on either side without sending the file again", async () => {
    const { fs, remote } = await synced({ [scene]: "uno", "Note/idea.md": "idea" });
    await fs.rename(scene, "Manoscritto/010 Partenza.md");
    for (const f of remote.files.values()) if (f.path === "Note/idea.md") f.path = "Note/Idee/idea.md";
    const before = remote.files.size;
    const report = await syncProject(fs, remote, options);
    expect(report.renamed).toEqual(
      expect.arrayContaining([
        { from: scene, to: "Manoscritto/010 Partenza.md" },
        { from: "Note/idea.md", to: "Note/Idee/idea.md" },
      ]),
    );
    expect(remote.files.size).toBe(before);
    expect(remote.text("Manoscritto/010 Partenza.md")).toBe("uno");
    expect(await fs.readText("Note/Idee/idea.md")).toBe("idea");
  });

  it("adds up the writing of the same person on two devices", async () => {
    const log = (added: number, minutes: number) => JSON.stringify({ user: "Luca", days: { "2026-12-24": { added, removed: 0, minutes } } });
    const { fs, remote } = await synced({ ".dante/sessions/luca.json": log(100, 10), ".dante/presence/luca.json": "{}" });
    expect(remote.text(".dante/presence/luca.json")).toBeUndefined();
    remote.put(".dante/sessions/luca.json", log(130, 15)); // 30 words on the phone
    await fs.writeText(".dante/sessions/luca.json", log(150, 20)); // 50 here
    const report = await syncProject(fs, remote, options);
    expect(report.merged).toEqual([".dante/sessions/luca.json"]);
    const day = JSON.parse(await fs.readText(".dante/sessions/luca.json")).days["2026-12-24"];
    expect(day).toEqual({ added: 180, removed: 0, minutes: 25 });
  });

  it("refuses to empty a synced project when Drive answers with nothing", async () => {
    const { fs } = await synced({ [scene]: "uno" });
    await expect(syncProject(fs, new MemoryRemote(), options)).rejects.toBeInstanceOf(SyncRefusedError);
    expect(await fs.readText(scene)).toBe("uno");
  });

  it("names conflict copies in English too, and never twice the same", () => {
    const taken = new Set(["a (iPhone's conflicted copy 2026-12-24).md"]);
    expect(conflictCopyName("a.md", { ...options, lang: "en" }, (p) => taken.has(p))).toBe("a (iPhone's conflicted copy 2026-12-24 (2)).md");
  });
});

describe("starting again", () => {
  it("sends this device's copy to an emptied Drive folder after restartSync", async () => {
    const { fs } = await synced({ [scene]: "mio" });
    const emptied = new MemoryRemote();
    await expect(syncProject(fs, emptied, options)).rejects.toBeInstanceOf(SyncRefusedError);
    await restartSync(fs);
    await syncProject(fs, emptied, options);
    expect(emptied.text(scene)).toBe("mio");
    expect(emptied.text("dante.yaml")).toBe("title: Prova\n");
  });

  describe("text saved here while the sync runs", () => {
    /** A remote whose downloads take long enough for the writer to save `text` in `path`. */
    function slow(remote: MemoryRemote, fs: MemoryFs, path: string, text: string) {
      const download = remote.download.bind(remote);
      remote.download = async (id: string) => {
        await fs.writeText(path, text);
        return download(id);
      };
    }

    it("is not covered by the version from Drive", async () => {
      const { fs, remote } = await synced({ [scene]: "uno" });
      remote.put(scene, "uno, cambiato sul telefono");
      slow(remote, fs, scene, "uno, e una frase scritta qui");
      const report = await syncProject(fs, remote, options);
      expect(await fs.readText(scene)).toBe("uno, e una frase scritta qui");
      expect(report.postponed).toEqual([scene]);
      expect(report.downloaded).toEqual([]);
      // The next sync sees a file changed on both sides, and keeps both versions.
      remote.download = MemoryRemote.prototype.download.bind(remote);
      const next = await syncProject(fs, remote, options);
      expect(next.postponed).toEqual([]);
      expect(await fs.readText(scene)).toBe("uno, e una frase scritta qui");
      expect(next.conflicts).toHaveLength(1);
      expect(await fs.readText(next.conflicts[0])).toBe("uno, cambiato sul telefono");
    });

    it("is not covered by a merge made from the text of before", async () => {
      const { fs, remote } = await synced({ [scene]: "uno\ndue\ntre" });
      await fs.writeText(scene, "UNO\ndue\ntre");
      remote.put(scene, "uno\ndue\nTRE");
      slow(remote, fs, scene, "UNO, ancora\ndue\ntre");
      const report = await syncProject(fs, remote, options);
      expect(report.postponed).toEqual([scene]);
      expect(await fs.readText(scene)).toBe("UNO, ancora\ndue\ntre");
      remote.download = MemoryRemote.prototype.download.bind(remote);
      await syncProject(fs, remote, options);
      expect(await fs.readText(scene)).toBe("UNO, ancora\ndue\nTRE");
    });

    it("keeps a file out of the trash, and a new file from being replaced", async () => {
      const other = "Manoscritto/020 Notte.md";
      const { fs, remote } = await synced({ [scene]: "uno", [other]: "due" });
      remote.put(scene, "uno, cambiato sul telefono");
      await remote.remove((await remote.list()).find((f) => f.path === other)!.id);
      slow(remote, fs, other, "due, ripresa qui");
      const report = await syncProject(fs, remote, options);
      expect(report.trashedHere).toEqual([]);
      expect(await fs.readText(other)).toBe("due, ripresa qui");
      expect(report.postponed).toContain(other);
    });
  });
});

describe("files the system says are as they were", () => {
  /** A disk that tells when each file was written, and notes which ones are read. */
  class DiskFs extends MemoryFs {
    read: string[] = [];
    private clock = 0;
    private times = new Map<string, number>();
    async writeText(path: string, content: string) {
      this.times.set(path, ++this.clock);
      await super.writeText(path, content);
    }
    async rename(from: string, to: string) {
      await super.rename(from, to);
      this.times.set(to, this.times.get(from) ?? 0);
    }
    async readBytes(path: string) {
      this.read.push(path);
      return super.readBytes(path);
    }
    async signatures(skip: string[]) {
      return new Map([...this.files].filter(([p]) => !skip.includes(p.split("/")[0])).map(([p, text]) => [p, `${text.length}:${this.times.get(p) ?? 0}`]));
    }
  }

  it("reads again only what changed, and still sends, fetches and deletes the right files", async () => {
    const fs = new DiskFs({ "dante.yaml": "title: A\n", "Manuscript/010 A.md": "Uno.", "Manuscript/020 B.md": "Due.", "Manuscript/030 C.md": "Tre." });
    const remote = new MemoryRemote();
    await syncProject(fs, remote, options);
    fs.read = [];
    expect((await syncProject(fs, remote, options)).uploaded).toEqual([]);
    expect(fs.read).toEqual([]);

    // Same length: only the time tells.
    await fs.writeText("Manuscript/010 A.md", "Sei.");
    fs.read = [];
    expect((await syncProject(fs, remote, options)).uploaded).toEqual(["Manuscript/010 A.md"]);
    expect(new Set(fs.read)).toEqual(new Set(["Manuscript/010 A.md"]));

    // Changed there: what is here is read once more before it is replaced.
    const b = (await remote.list()).find((f) => f.path === "Manuscript/020 B.md")!;
    await remote.upload(b.path, new TextEncoder().encode("Due e mezzo."), b.id);
    const c = (await remote.list()).find((f) => f.path === "Manuscript/030 C.md")!;
    await remote.remove(c.id);
    const report = await syncProject(fs, remote, options);
    expect(report.downloaded).toEqual(["Manuscript/020 B.md"]);
    expect(report.trashedHere).toEqual(["Manuscript/030 C.md"]);
    expect(await fs.readText("Manuscript/020 B.md")).toBe("Due e mezzo.");
    fs.read = [];
    await syncProject(fs, remote, options);
    expect(await syncProject(fs, remote, options)).toMatchObject({ uploaded: [], downloaded: [], conflicts: [] });
  });

  it("follows a file renamed here without reading it", async () => {
    const fs = new DiskFs({ "dante.yaml": "title: A\n", "Manuscript/010 A.md": "Uno." });
    const remote = new MemoryRemote();
    await syncProject(fs, remote, options);
    await fs.rename("Manuscript/010 A.md", "Manuscript/020 A.md");
    const report = await syncProject(fs, remote, options);
    expect(report.renamed).toEqual([{ from: "Manuscript/010 A.md", to: "Manuscript/020 A.md" }]);
    expect((await remote.list()).map((f) => f.path).sort()).toEqual(["Manuscript/020 A.md", "dante.yaml"]);
  });
});
