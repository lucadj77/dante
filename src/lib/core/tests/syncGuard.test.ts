import { describe, expect, it } from "vitest";
import { insideSyncFolder } from "$lib/core/sync/guard";

describe("the DanteSync folder on the computer", () => {
  it("is recognised in Google Drive for desktop", () => {
    expect(insideSyncFolder("/Users/luca/Library/CloudStorage/GoogleDrive-x@example.com/My Drive/DanteSync/Romanzo")).toBe(true);
    expect(insideSyncFolder("/Users/luca/Google Drive/Il mio Drive/DanteSync/Romanzo/Manoscritto")).toBe(true);
    expect(insideSyncFolder("G:\\My Drive\\DanteSync\\Romanzo")).toBe(true);
    expect(insideSyncFolder("/Users/luca/My Drive/DanteSync/Backups/Romanzo/2026-12-25 10.00")).toBe(true);
  });
  it("leaves other folders alone", () => {
    expect(insideSyncFolder("/Users/luca/Documents/DanteSync/Romanzo")).toBe(false);
    expect(insideSyncFolder("/Users/luca/Library/CloudStorage/GoogleDrive-x/My Drive/Romanzi/Romanzo")).toBe(false);
    expect(insideSyncFolder("/Users/luca/My Drive/DanteSync")).toBe(false);
    expect(insideSyncFolder("web:opfs:Romanzo")).toBe(false);
  });
});
