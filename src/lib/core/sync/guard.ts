import { SYNC_FOLDER } from "./drive";

/**
 * The folders Google Drive for desktop keeps on the computer: "My Drive" on macOS and Windows
 * (in the language of the system), or the GoogleDrive-… folder in CloudStorage.
 */
const DRIVE_ROOT = /^(my drive|il mio drive|mi unidad|mon drive|meine ablage|mein drive|google ?drive.*)$/i;

/**
 * True when `path` lies inside the DanteSync folder of Google Drive for desktop. Dante keeps
 * that folder itself: a project opened from there writes files the sync does not expect, and
 * the next sync sees them as changes from a third device.
 */
export function insideSyncFolder(path: string): boolean {
  const parts = path.split(/[\\/]+/).filter(Boolean);
  const sync = parts.indexOf(SYNC_FOLDER);
  if (sync <= 0 || sync === parts.length - 1) return false;
  return parts.slice(0, sync).some((part) => DRIVE_ROOT.test(part));
}
