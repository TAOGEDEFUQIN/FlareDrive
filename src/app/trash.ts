import { FileItem, isDirectory } from "../FileGrid";
import { copyPaste } from "./transfer";
import { encodeKey, extractFilename } from "./utils";

/**
 * 私人网盘的「回收站」：删除只是把对象移动到 `_$flaredrive$/trash/` 下，
 * 目录结构用一份 index.json 记录，30 天后自动清理。
 * 这样误删了还能一键还原，比直接永久删除安全得多。
 */
export interface TrashEntry {
  id: string;
  name: string;
  originalKey: string;
  size: number;
  isDir: boolean;
  at: number;
  contentType: string;
  thumbnail?: string;
}

const TRASH_PREFIX = "_$flaredrive$/trash/";
const INDEX_KEY = `${TRASH_PREFIX}index.json`;
export const RETENTION_DAYS = 30;
export const TRASH_EVENT = "flaredrive:trash";

function notify() {
  window.dispatchEvent(new Event(TRASH_EVENT));
}

function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

async function readIndex(): Promise<TrashEntry[]> {
  try {
    const res = await fetch(`/webdav/${encodeKey(INDEX_KEY)}`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as TrashEntry[]) : [];
  } catch {
    return [];
  }
}

async function writeIndex(entries: TrashEntry[]) {
  const res = await fetch(`/webdav/${encodeKey(INDEX_KEY)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entries, null, 2),
  });
  if (!res.ok) throw new Error(`回收站记录写入失败：HTTP ${res.status}`);
  listMemo = null;
  notify();
}

async function objectExists(key: string) {
  const tries = isDirKey(key) ? [key, key.replace(/\/+$/, "")] : [key];
  for (const candidate of tries) {
    try {
      const res = await fetch(`/webdav/${encodeKey(candidate)}`, {
        method: "HEAD",
      });
      if (res.ok) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

function isDirKey(key: string) {
  return key.endsWith("/");
}

function withSuffix(key: string, n: number) {
  const dir = isDirKey(key);
  const trimmed = dir ? key.replace(/\/+$/, "") : key;
  const slash = trimmed.lastIndexOf("/");
  const parent = slash >= 0 ? trimmed.slice(0, slash + 1) : "";
  const name = trimmed.slice(slash + 1);
  const dot = dir ? -1 : name.lastIndexOf(".");
  const suffix = n === 1 ? "（恢复）" : `（恢复${n}）`;
  const next =
    dot > 0
      ? `${name.slice(0, dot)}${suffix}${name.slice(dot)}`
      : `${name}${suffix}`;
  return `${parent}${next}${dir ? "/" : ""}`;
}

async function trashObjectOf(entry: TrashEntry) {
  return `${TRASH_PREFIX}${entry.id}${entry.isDir ? "/" : ""}`;
}

/** 列表缓 30 秒：切回回收站先用内存里的，避免每次都转圈 */
const LIST_TTL = 30 * 1000;
let listMemo: { at: number; entries: TrashEntry[] } | null = null;

export function trashSnapshot(): TrashEntry[] | null {
  return listMemo?.entries ?? null;
}

export async function listTrash(force = false) {
  if (!force && listMemo && Date.now() - listMemo.at < LIST_TTL) {
    return listMemo.entries;
  }
  const entries = (await readIndex()).sort((a, b) => b.at - a.at);
  listMemo = { at: Date.now(), entries };
  return entries;
}

async function deleteTrashObject(entry: TrashEntry) {
  const key = await trashObjectOf(entry);
  const res = await fetch(`/webdav/${encodeKey(key)}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404)
    throw new Error(`删除失败：HTTP ${res.status}`);
}

/** 把文件/文件夹移进回收站 */
export async function moveToTrash(file: FileItem) {
  const entries = await readIndex();
  const dir = isDirectory(file);
  const entry: TrashEntry = {
    id: newId(),
    name: dir ? extractFilename(file.key) : extractFilename(file.key),
    originalKey: file.key,
    size: file.size ?? 0,
    isDir: dir,
    at: Date.now(),
    contentType: file.httpMetadata?.contentType ?? "",
    thumbnail: file.customMetadata?.thumbnail,
  };
  await copyPaste(
    file.key,
    `${TRASH_PREFIX}${entry.id}${dir ? "/" : ""}`,
    true,
    "移到回收站"
  );
  entries.unshift(entry);
  await writeIndex(entries);
  return entry;
}

/** 还原到原位置；同名已存在时自动加「（恢复）」 */
export async function restoreEntry(entry: TrashEntry) {
  let target = entry.originalKey;
  let guard = 0;
  while ((await objectExists(target)) && guard < 20) {
    guard += 1;
    target = withSuffix(entry.originalKey, guard);
  }
  if (entry.isDir && !target.endsWith("/")) target = `${target}/`;
  await copyPaste(await trashObjectOf(entry), target, true, "还原");
  const entries = (await readIndex()).filter((item) => item.id !== entry.id);
  await writeIndex(entries);
  return target;
}

/** 彻底删除一条 */
export async function purgeEntry(entry: TrashEntry) {
  await deleteTrashObject(entry);
  const entries = (await readIndex()).filter((item) => item.id !== entry.id);
  await writeIndex(entries);
}

/**
 * 不进回收站，直接彻底删掉。
 * 服务端 DELETE 对文件夹会连前缀下的所有子对象一起删，所以这里一次请求就够。
 */
export async function purgeItem(file: FileItem) {
  const res = await fetch(`/webdav/${encodeKey(file.key)}`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 404)
    throw new Error(`删除失败：HTTP ${res.status}`);
  listMemo = null;
  notify();
}

/** 清空回收站 */
export async function emptyTrash() {
  const entries = await readIndex();
  for (const entry of entries) {
    try {
      await deleteTrashObject(entry);
    } catch {
      /* 单条失败不影响其它 */
    }
  }
  await writeIndex([]);
}

/** 超过保留期的自动清掉，返回清理条数 */
export async function sweepExpired(retentionDays = RETENTION_DAYS) {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const entries = await readIndex();
  const expired = entries.filter((entry) => entry.at < cutoff);
  if (!expired.length) return 0;
  for (const entry of expired) {
    try {
      await deleteTrashObject(entry);
    } catch {
      /* ignore */
    }
  }
  const keep = entries.filter((entry) => entry.at >= cutoff);
  await writeIndex(keep);
  return expired.length;
}
