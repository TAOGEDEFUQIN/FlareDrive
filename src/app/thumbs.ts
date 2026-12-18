import { FileItem } from "../FileGrid";
import { signedDownloadUrl } from "./auth";
import { encodeKey } from "./utils";

/**
 * 相册缩略图池。
 *
 * 两个提速点：
 * 1. 签名地址缓存在内存（签名本身有效 12 小时），而且是并发签，不再一张一张排队；
 * 2. 第一次看过的大图，会在本机裁一张最长边 720 的小图，存进桶里的
 *    `_$flaredrive$/thumbnails/`（跟上传时生成的缩略图同一个目录，边缘缓存一年），
 *    以后每次进相册拉的都是几十 KB 的小图，不用再等几 MB 的原图。
 */
const SIGN_TTL = 11 * 3600 * 1000;
const SKIP_SIGN_SIZE = 40 * 1024 * 1024;
const THUMB_MAX = 720;
const CAN_DECODE = /\.(jpe?g|png|webp|bmp|avif)$/i;
const MANIFEST_KEY = "flaredrive.photothumbs.v1";

const memo = new Map<string, { url: string; at: number }>();

let manifest: Record<string, string> | null = null;

function readManifest() {
  if (manifest) return manifest;
  try {
    const raw = localStorage.getItem(MANIFEST_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    manifest =
      parsed && typeof parsed === "object"
        ? (parsed as Record<string, string>)
        : {};
  } catch {
    manifest = {};
  }
  return manifest!;
}

function writeManifest() {
  try {
    localStorage.setItem(MANIFEST_KEY, JSON.stringify(manifest ?? {}));
  } catch {
    /* 配额满了就只当次有效 */
  }
}

function hashOf(input: string) {
  let hash = 5381;
  for (let index = 0; index < input.length; index += 1) {
    hash = ((hash * 33) ^ input.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

function idOf(file: FileItem) {
  return file.customMetadata?.thumbnail || `k${hashOf(file.key)}`;
}

/** 已经有地址的直接同步取，用来让再次进入相册零等待 */
export function cachedThumbUrl(key: string): string | undefined {
  const hit = memo.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > SIGN_TTL) {
    memo.delete(key);
    return undefined;
  }
  return hit.url;
}

/**
 * 给大图查看器用的“先看这张糊的”：优先用生成过的 720px 小图，
 * 其次用上传时生成的 144px 缩略图（都是秒开的几十 KB 小文件）。
 */
export function previewUrlFor(
  key: string,
  digest?: string
): string | undefined {
  const id = digest || `k${hashOf(key)}`;
  const known = readManifest()[id];
  if (known) return known;
  if (digest) return `/webdav/_$flaredrive$/thumbnails/${digest}.png`;
  return undefined;
}

function remember(key: string, url: string) {
  memo.set(key, { url, at: Date.now() });
  return url;
}

async function resolveUrl(file: FileItem): Promise<string> {
  const hit = cachedThumbUrl(file.key);
  if (hit) return hit;

  const known = readManifest()[idOf(file)];
  if (known) return remember(file.key, known);

  // 实在太大、又还没生成过小图的，先不硬拉
  if ((file.size ?? 0) > SKIP_SIGN_SIZE) return "";
  const url = await signedDownloadUrl(file.key, { ttlSeconds: 12 * 3600 });
  return remember(file.key, url);
}

/**
 * 把已经显示在页面上的那张图直接缩一张小图存进桶里。
 * 用的是浏览器已经加载好的 <img>，不会为生成缩略图再下一遍原图。
 */
async function buildThumbFromElement(
  file: FileItem,
  element: HTMLImageElement
): Promise<string | null> {
  const width = element.naturalWidth;
  const height = element.naturalHeight;
  if (!width || !height) return null;
  const scale = Math.min(1, THUMB_MAX / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(element, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((next) => resolve(next), "image/jpeg", 0.72)
  );
  if (!blob) return null;

  const id = idOf(file);
  const path = `_$flaredrive$/thumbnails/${id}-w${THUMB_MAX}.jpg`;
  const res = await fetch(`/webdav/${encodeKey(path)}`, {
    method: "PUT",
    headers: { "Content-Type": "image/jpeg" },
    body: blob,
  });
  if (!res.ok) return null;
  const url = `/webdav/${encodeKey(path)}`;
  readManifest()[id] = url;
  writeManifest();
  remember(file.key, url);
  return url;
}

const done = new Set<string>();
const waiting: { file: FileItem; element: HTMLImageElement }[] = [];
let working = false;

/**
 * 图片在网格里显示出来后调用：悄悄补一张 720px 小图。
 * 串行执行，一次会话最多补 40 张，够把常看的照片都攒下来。
 */
export function thumbFromElement(
  file: FileItem,
  element: HTMLImageElement,
  onGenerated?: (key: string, url: string) => void
) {
  const id = idOf(file);
  if (done.has(id) || readManifest()[id]) return;
  if ((file.size ?? 0) < 320 * 1024) return;
  if (!CAN_DECODE.test(file.key)) return;
  done.add(id);
  waiting.push({ file, element });
  if (working) return;
  working = true;
  (async () => {
    while (waiting.length) {
      const task = waiting.shift();
      if (!task) break;
      try {
        const url = await buildThumbFromElement(task.file, task.element);
        if (url && onGenerated) onGenerated(task.file.key, url);
      } catch {
        /* 单张失败就跳过 */
      }
    }
    working = false;
  })();
}

/**
 * 并发签好一批图片的地址。每签好一小批就回调一次，网格能边出边显示。
 */
export function primeThumbs(
  files: FileItem[],
  onUpdate: (ready: Record<string, string>) => void,
  concurrency = 6
): () => void {
  let alive = true;
  const pending = [...files];

  const flush = (ready: Record<string, string>) => {
    if (!Object.keys(ready).length) return;
    onUpdate({ ...ready });
    Object.keys(ready).forEach((key) => delete ready[key]);
  };

  const worker = async () => {
    const ready: Record<string, string> = {};
    while (alive && pending.length) {
      const file = pending.shift();
      if (!file) break;
      try {
        const url = await resolveUrl(file);
        if (url) ready[file.key] = url;
      } catch {
        /* 单张失败留占位图，不影响其它 */
      }
      if (Object.keys(ready).length >= 4) flush(ready);
    }
    if (alive) flush(ready);
  };

  for (let index = 0; index < Math.min(concurrency, files.length); index += 1) {
    worker();
  }

  return () => {
    alive = false;
  };
}
