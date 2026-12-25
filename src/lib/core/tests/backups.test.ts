import { describe, expect, it } from "vitest";
import { backupDue, backupStamp, listBackups, makeBackup, type BackupDrive } from "$lib/core/sync/backups";

/** Folders and copied files kept in memory, as Drive would hold them. */
class MemoryDrive implements BackupDrive {
  items = new Map<string, { name: string; parent: string; folder: boolean; modified: string; props: Record<string, string>; trashed: boolean; from?: string }>();
  private next = 1;
  now = "2026-12-25T10:00:00.000Z";
  failAfter = Infinity;
  private copies = 0;

  constructor() {
    this.items.set("dantesync", { name: "DanteSync", parent: "root", folder: true, modified: this.now, props: {}, trashed: false });
  }
  async root() {
    return "dantesync";
  }
  async folder(name: string, parent: string) {
    const found = [...this.items].find(([, f]) => f.folder && !f.trashed && f.parent === parent && f.name === name);
    return found ? found[0] : this.createFolder(parent, name);
  }
  async folders(parent: string) {
    return [...this.items]
      .filter(([, f]) => f.folder && !f.trashed && f.parent === parent)
      .map(([id, f]) => ({ id, name: f.name, modified: f.modified, props: f.props }));
  }
  async createFolder(parent: string, name: string, props: Record<string, string> = {}) {
    const id = `d${this.next++}`;
    this.items.set(id, { name, parent, folder: true, modified: this.now, props: { ...props }, trashed: false });
    return id;
  }
  async setProps(id: string, props: Record<string, string>) {
    Object.assign(this.items.get(id)!.props, props);
  }
  async copy(id: string, parent: string, name: string) {
    if (++this.copies > this.failAfter) throw new Error("network");
    this.items.set(`c${this.next++}`, { name, parent, folder: false, modified: this.now, props: {}, trashed: false, from: id });
  }
  async trash(id: string) {
    this.items.get(id)!.trashed = true;
  }
  /** The paths of the files in a backup folder. */
  paths(id: string, base = ""): string[] {
    const out: string[] = [];
    for (const [child, f] of this.items) {
      if (f.trashed || f.parent !== id) continue;
      const path = base ? `${base}/${f.name}` : f.name;
      if (f.folder) out.push(...this.paths(child, path));
      else out.push(path);
    }
    return out.sort();
  }
}

const files = [
  { id: "a", path: "dante.yaml" },
  { id: "b", path: "Manuscript/010 Uno/010 Inizio.md" },
  { id: "c", path: "Manuscript/010 Uno/020 Seguito.md" },
  { id: "d", path: "Story Bible/Personaggi/Anna.md" },
];

describe("backups on Drive", () => {
  it("is due at the first sync of a new day or week", () => {
    const now = new Date(2026, 11, 25, 9, 0);
    expect(backupDue(undefined, "day", now)).toBe(true);
    expect(backupDue(new Date(2026, 11, 25, 8, 0).toISOString(), "day", now)).toBe(false);
    expect(backupDue(new Date(2026, 11, 24, 23, 0).toISOString(), "day", now)).toBe(true);
    expect(backupDue(new Date(2026, 11, 20, 9, 0).toISOString(), "week", now)).toBe(false);
    expect(backupDue(new Date(2026, 11, 18, 9, 0).toISOString(), "week", now)).toBe(true);
    expect(backupDue(undefined, "off", now)).toBe(false);
    expect(backupStamp(now)).toBe("2026-12-25 09.00");
  });

  it("copies every file with its folders, and lists the backup", async () => {
    const drive = new MemoryDrive();
    const seen: number[] = [];
    const made = await makeBackup(drive, "Il romanzo", files, 5, new Date(2026, 11, 25, 9, 5), (done) => seen.push(done));
    expect(made.name).toBe("2026-12-25 09.05");
    expect(drive.paths(made.id)).toEqual(files.map((f) => f.path).sort());
    expect(seen.at(-1)).toBe(4);
    expect((await listBackups(drive, "Il romanzo")).map((b) => b.name)).toEqual(["2026-12-25 09.05"]);
    expect(await listBackups(drive, "Un altro")).toEqual([]);
  });

  it("keeps only the last ones, and names two backups of the same minute apart", async () => {
    const drive = new MemoryDrive();
    for (let day = 20; day <= 25; day++) await makeBackup(drive, "R", files, 3, new Date(2026, 11, day, 9, 0));
    await makeBackup(drive, "R", files, 3, new Date(2026, 11, 25, 9, 0));
    expect((await listBackups(drive, "R")).map((b) => b.name)).toEqual(["2026-12-25 09.00 (2)", "2026-12-25 09.00", "2026-12-24 09.00"]);
  });

  it("does not count a backup cut short, and drops it later", async () => {
    const drive = new MemoryDrive();
    drive.failAfter = 2;
    await expect(makeBackup(drive, "R", files, 5, new Date(2026, 11, 24, 9, 0))).rejects.toThrow("network");
    expect(await listBackups(drive, "R")).toEqual([]);
    drive.failAfter = Infinity;
    drive.now = "2026-12-24T08:00:00.000Z";
    const partial = [...drive.items].find(([, f]) => f.props.partial === "1")![0];
    drive.items.get(partial)!.modified = "2026-12-24T08:00:00.000Z";
    await makeBackup(drive, "R", files, 5, new Date("2026-12-25T10:00:00.000Z"));
    expect(drive.items.get(partial)!.trashed).toBe(true);
    expect((await listBackups(drive, "R")).length).toBe(1);
  });
});
