import { FileItem } from "../FileGrid";
import { signedDownloadUrl } from "./auth";

/**
 * 相册缩略图地址池。
 *
 * 之前是一张一张 `await` 签名，400 张图光排队就要等很久；
 * 现在把签名结果缓在内存里（签名本身有效 12 小时），
 * 并且 6 路并发跑，切回来直接命中缓存，不用再等。
 */
const SIGN_TTL = 11 * 3600 * 1000;
const SKIP_SIZE = 20 * 1024 * 1024;

const memo = new Map<string, { url: string; at: number }>();

/** 已经有地址的直接同步取，用来让第二次进入相册零等待 */
export function cachedThumbUrl(key: string): string | undefined {
  const hit = memo.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > SIGN_TTL) {
    memo.delete(key);
    return undefined;
  }
  return hit.url;
}

function remember(key: string, url: string) {
  memo.set(key, { url, at: Date.now() });
  return url;
}

async function resolveUrl(file: FileItem): Promise<string> {
  const hit = cachedThumbUrl(file.key);
  if (hit) return hit;

  // 上传时生成过 144px 缩略图：几十 KB，网格里用它最省也最快
  const digest = file.customMetadata?.thumbnail;
  if (digest) {
    return remember(
      file.key,
      `/webdav/_$flaredrive$/thumbnails/${digest}.png`
    );
  }

  // 没有缩略图又特别大的原图先不拉，免得手机上流量和内存都吃不消
  if ((file.size ?? 0) > SKIP_SIZE) return "";
  const url = await signedDownloadUrl(file.key, { ttlSeconds: 12 * 3600 });
  return remember(file.key, url);
}

/**
 * 并发预热一批缩略图。每签好一小批就回调一次，网格能边出边显示，
 * 不再等全部签完才一次性渲染。
 */
export function primeThumbs(
  files: FileItem[],
  onUpdate: (ready: Record<string, string>) => void,
  concurrency = 6
): () => void {
  let alive = true;
  const queue = [...files];
  const flush = (ready: Record<string, string>) => {
    if (!Object.keys(ready).length) return;
    onUpdate({ ...ready });
    Object.keys(ready).forEach((key) => delete ready[key]);
  };

  const worker = async () => {
    const ready: Record<string, string> = {};
    while (alive && queue.length) {
      const file = queue.shift();
      if (!file) break;
      try {
        const url = await resolveUrl(file);
        if (url) ready[file.key] = url;
      } catch {
        /* 单张失败就留占位图，不影响其它 */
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
