import { FileItem, isDirectory } from "../FileGrid";
import { fetchPath } from "./transfer";
import { extractFilename } from "./utils";

/** 手机拍照常见的那几个后缀都算图片 */
const IMAGE_RE = /\.(jpe?g|png|gif|webp|bmp|avif|heic|heif|svg)$/i;

export function isImageFile(file: FileItem) {
  return IMAGE_RE.test(extractFilename(file.key));
}

const LIMIT = 400;
const MAX_DEPTH = 5;
const TTL = 60 * 1000;

let cached: { at: number; files: FileItem[] } | null = null;
let inflight: Promise<FileItem[]> | null = null;

/** 已经在内存里的相册结果，切回来先用它秒画 */
export function photosSnapshot(): FileItem[] | null {
  return cached?.files ?? null;
}

export function invalidatePhotos() {
  cached = null;
}

async function walk(dir: string, depth: number, acc: FileItem[]) {
  if (acc.length >= LIMIT) return;
  let items: FileItem[] = [];
  try {
    items = await fetchPath(dir);
  } catch {
    return;
  }
  for (const item of items) {
    if (acc.length >= LIMIT) return;
    if (!isDirectory(item) && isImageFile(item)) acc.push(item);
  }
  for (const item of items) {
    if (acc.length >= LIMIT || depth >= MAX_DEPTH) return;
    if (isDirectory(item)) {
      const next = item.key.endsWith("/") ? item.key : `${item.key}/`;
      await walk(next, depth + 1, acc);
    }
  }
}

/**
 * 扫一遍全盘的图片。同一次扫描只跑一次（并发调用共用同一个 Promise），
 * 结果缓存 60 秒，所以「相册」和后台预热不会互相重复请求。
 */
export function scanPhotos(force = false): Promise<FileItem[]> {
  if (!force && cached && Date.now() - cached.at < TTL) {
    return Promise.resolve(cached.files);
  }
  if (inflight) return inflight;
  const acc: FileItem[] = [];
  inflight = walk("", 0, acc)
    .catch(() => undefined)
    .then(() => {
      cached = { at: Date.now(), files: acc };
      inflight = null;
      return acc;
    });
  return inflight;
}
