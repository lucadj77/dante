// Where a project is kept in sync: Google Drive in the app and in the browser, a copy in
// memory in the tests. Paths are relative to the project's folder there and use "/".

import { md5 } from "./md5";

export interface RemoteFile {
  id: string;
  path: string;
  /** MD5 of the content, as Drive gives it. */
  md5: string;
}

export interface Remote {
  /** Every file of the project, in all its folders. */
  list(): Promise<RemoteFile[]>;
  download(id: string): Promise<Uint8Array>;
  /** Creates the file at `path`, or with `id` replaces the content of a file already there. */
  upload(path: string, content: Uint8Array, id?: string): Promise<RemoteFile>;
  /** Moves or renames a file, keeping its id. */
  move(id: string, path: string): Promise<RemoteFile>;
  /** Removes a file; Drive puts it in its trash. */
  remove(id: string): Promise<void>;
}

/** A remote kept in memory, for the tests: what another device would find on Drive. */
export class MemoryRemote implements Remote {
  files = new Map<string, { path: string; content: Uint8Array }>();
  private next = 1;

  async list(): Promise<RemoteFile[]> {
    return [...this.files].map(([id, f]) => ({ id, path: f.path, md5: md5(f.content) }));
  }

  async download(id: string): Promise<Uint8Array> {
    const file = this.files.get(id);
    if (!file) throw new Error(`No file ${id}`);
    return file.content;
  }

  async upload(path: string, content: Uint8Array, id?: string): Promise<RemoteFile> {
    if (id !== undefined && !this.files.has(id)) throw new Error(`No file ${id}`);
    const key = id ?? `f${this.next++}`;
    this.files.set(key, { path: id !== undefined ? this.files.get(id)!.path : path, content });
    return { id: key, path: this.files.get(key)!.path, md5: md5(content) };
  }

  async move(id: string, path: string): Promise<RemoteFile> {
    const file = this.files.get(id);
    if (!file) throw new Error(`No file ${id}`);
    file.path = path;
    return { id, path, md5: md5(file.content) };
  }

  async remove(id: string): Promise<void> {
    this.files.delete(id);
  }

  /** The text of the file at `path`, for the tests. */
  text(path: string): string | undefined {
    for (const f of this.files.values()) if (f.path === path) return new TextDecoder().decode(f.content);
    return undefined;
  }

  /** Writes a file as another device would, for the tests. */
  put(path: string, text: string): void {
    for (const [id, f] of this.files) {
      if (f.path === path) {
        this.files.set(id, { path, content: new TextEncoder().encode(text) });
        return;
      }
    }
    this.files.set(`f${this.next++}`, { path, content: new TextEncoder().encode(text) });
  }
}
