import { FileItem, isDirectory } from "../FileGrid";
import { extractFilename } from "./utils";

/**
 * 「最近」「收藏」这类个人数据只存在本机浏览器里：
 * 私人网盘，不上传任何额外元数据到桶里，刷新/重开都还在。
 */
export interface LibraryEntry {
  file: FileItem;
  at: number;
}

const RECENT_KEY = "flaredrive.recent.v1";
const STAR_KEY = "flaredrive.stars.v1";
const RECENT_LIMIT = 80;

export const LIBRARY_EVENT = "flaredrive:library";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota */
  }
  window.dispatchEvent(new Event(LIBRARY_EVENT));
}

function sameKey(a: string, b: string) {
  const norm = (value: string) =>
    isDirKey(value) ? value.replace(/\/+$/, "") : value;
  return norm(a) === norm(b);
}

function isDirKey(key: string) {
  return key.endsWith("/");
}

export function readRecent() {
  return read<LibraryEntry[]>(RECENT_KEY, []);
}

/** 打开文件、上传完成都记一笔 */
export function pushRecent(file: FileItem) {
  const list = readRecent().filter((entry) => !sameKey(entry.file.key, file.key));
  list.unshift({ file, at: Date.now() });
  write(RECENT_KEY, list.slice(0, RECENT_LIMIT));
}

export function removeRecent(key: string) {
  write(
    RECENT_KEY,
    readRecent().filter((entry) => !sameKey(entry.file.key, key))
  );
}

export function clearRecent() {
  write(RECENT_KEY, []);
}

export function readStars() {
  return read<LibraryEntry[]>(STAR_KEY, []).sort((a, b) => b.at - a.at);
}

export function isStarred(key: string) {
  return readStars().some((entry) => sameKey(entry.file.key, key));
}

/** 返回切换后的状态：true 表示已收藏 */
export function toggleStar(file: FileItem) {
  const list = readStars();
  const exists = list.some((entry) => sameKey(entry.file.key, file.key));
  if (exists) {
    write(
      STAR_KEY,
      list.filter((entry) => !sameKey(entry.file.key, file.key))
    );
    return false;
  }
  write(STAR_KEY, [{ file, at: Date.now() }, ...list]);
  return true;
}

/** 收藏/最近列表里删除条目（文件真的被删掉时用来清理） */
export function forgetEverywhere(key: string) {
  const stars = readStars();
  const recents = readRecent();
  const nextStars = stars.filter((entry) => !sameKey(entry.file.key, key));
  const nextRecents = recents.filter((entry) => !sameKey(entry.file.key, key));
  if (nextStars.length !== stars.length) write(STAR_KEY, nextStars);
  if (nextRecents.length !== recents.length) write(RECENT_KEY, nextRecents);
}

export function describe(file: FileItem) {
  return isDirectory(file) ? "文件夹" : extractFilename(file.key);
}
