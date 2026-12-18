import { homedir } from "node:os";
import { win32 } from "node:path";

export function isAbsoluteFile(path: string): boolean {
  return win32.isAbsolute(path) && /^(?:[a-z]:[\\/]|[\\/]{2}[^?.\\/][^\\/]*[\\/][^\\/]+[\\/])/i.test(path)
    && !path.includes("\0");
}

export function resolveHarnessPath(p: string, home: string): string {
  const path = /^~[\\/]/.test(p) ? win32.join(home, p.slice(2)) : p;
  if (!isAbsoluteFile(path) || !/\.(toml|md)$/i.test(path)) {
    throw new Error("Cần đường dẫn tuyệt đối đến file .toml hoặc .md");
  }
  return win32.normalize(path);
}

export async function openHarnessFile(p: string, openPath: (p: string) => Promise<string>): Promise<void> {
  const error = await openPath(resolveHarnessPath(p, homedir()));
  if (error) throw new Error(error);
}
