import { existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync, statSync, unlinkSync, writeFileSync } from './shims/fs.js';

export const nativeFs = {
  stat(path) {
    if (!existsSync(path)) return null;
    const info = statSync(path);
    return { kind: info.isDirectory() ? 2 : 1, mode: info.mode, size: info.size, mtimeMs: info.mtimeMs };
  },
  mkdir(path) {
    try {
      mkdirSync(path);
      return true;
    } catch {
      return false;
    }
  },
  unlink(path) {
    try {
      unlinkSync(path);
      return true;
    } catch {
      return false;
    }
  },
  readdir(path) {
    try {
      return readdirSync(path);
    } catch {
      return undefined;
    }
  },
  rmdir(path) {
    try {
      rmdirSync(path);
      return true;
    } catch {
      return false;
    }
  },
  readFile(path) {
    try {
      return new Uint8Array(readFileSync(path)).buffer;
    } catch {
      return undefined;
    }
  },
  writeFile(path, buffer) {
    try {
      writeFileSync(path, new Uint8Array(buffer));
      return true;
    } catch {
      return false;
    }
  },
};
