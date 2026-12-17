import { encodeKey, FileItem } from "../FileGrid";
import { signedDownloadUrl } from "./auth";
import { TransferTask } from "./transferQueue";

const WEBDAV_ENDPOINT = "/webdav/";

export async function fetchPath(path: string) {
  const res = await fetch(`${WEBDAV_ENDPOINT}${encodeKey(path)}`, {
    method: "PROPFIND",
    headers: { Depth: "1" },
  });

  if (!res.ok) throw new Error("Failed to fetch");
  if (!res.headers.get("Content-Type")?.includes("application/xml"))
    throw new Error("Invalid response");

  const parser = new DOMParser();
  const text = await res.text();
  const document = parser.parseFromString(text, "application/xml");
  const items: FileItem[] = Array.from(document.querySelectorAll("response"))
    .filter(
      (response) =>
        decodeURIComponent(
          response.querySelector("href")?.textContent ?? ""
        ).slice(WEBDAV_ENDPOINT.length) !== path.replace(/\/$/, "")
    )
    .map((response) => {
      const href = response.querySelector("href")?.textContent;
      if (!href) throw new Error("Invalid response");
      const contentType = response.querySelector("getcontenttype")?.textContent;
      const size = response.querySelector("getcontentlength")?.textContent;
      const lastModified =
        response.querySelector("getlastmodified")?.textContent;
      const thumbnail = response.getElementsByTagNameNS(
        "flaredrive",
        "thumbnail"
      )[0]?.textContent;
      return {
        key: decodeURI(href).replace(/^\/webdav\//, ""),
        size: size ? Number(size) : 0,
        uploaded: lastModified!,
        httpMetadata: { contentType: contentType! },
        customMetadata: { thumbnail },
      } as FileItem;
    });
  return items;
}

const THUMBNAIL_SIZE = 144;

export async function generateThumbnail(file: File) {
  const canvas = document.createElement("canvas");
  canvas.width = THUMBNAIL_SIZE;
  canvas.height = THUMBNAIL_SIZE;
  var ctx = canvas.getContext("2d")!;

  if (file.type.startsWith("image/")) {
    const image = await new Promise<HTMLImageElement>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.src = URL.createObjectURL(file);
    });
    ctx.drawImage(image, 0, 0, THUMBNAIL_SIZE, THUMBNAIL_SIZE);
  } else if (file.type === "video/mp4") {
    // Generate thumbnail from video
    const video = await new Promise<HTMLVideoElement>(
      async (resolve, reject) => {
        const video = document.createElement("video");
        video.muted = true;
        video.src = URL.createObjectURL(file);
        setTimeout(() => reject(new Error("Video load timeout")), 2000);
        await video.play();
        video.pause();
        video.currentTime = 0;
        resolve(video);
      }
    );
    ctx.drawImage(video, 0, 0, THUMBNAIL_SIZE, THUMBNAIL_SIZE);
  } else if (file.type === "application/pdf") {
    const pdfjsLib = await import(
      // @ts-ignore
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs"
    );
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";
    const pdf = await pdfjsLib.getDocument(URL.createObjectURL(file)).promise;
    const page = await pdf.getPage(1);
    const { width, height } = page.getViewport({ scale: 1 });
    var scale = THUMBNAIL_SIZE / Math.max(width, height);
    const viewport = page.getViewport({ scale });
    const renderContext = { canvasContext: ctx, viewport };
    await page.render(renderContext).promise;
  }

  const thumbnailBlob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((blob) => resolve(blob!))
  );

  return thumbnailBlob;
}

export async function blobDigest(blob: Blob) {
  const digest = await crypto.subtle.digest("SHA-1", await blob.arrayBuffer());
  const digestArray = Array.from(new Uint8Array(digest));
  const digestHex = digestArray
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return digestHex;
}

/**
 * 分片参数（可在控制台用 localStorage 临时调优，无需重新部署）
 *   localStorage.setItem("flaredrive.partMB", "16")       // 分片大小，单位 MB
 *   localStorage.setItem("flaredrive.concurrency", "10")  // 并行分片上限
 *
 * 注意：Cloudflare Workers / Pages Functions 单个请求体上限为 100MB，
 * 分片不要超过 64MB。实测跨境链路上 8MB 分片单请求开销太大，
 * 16MB 分片能明显提速；并发同样不是越大越好，超过线路带宽后只会互相挤压。
 */
const DEFAULT_PART_MB = 16;
const DEFAULT_CONCURRENCY = 10;

function readNumberSetting(key: string, fallback: number, min: number, max: number) {
  try {
    const raw = Number(localStorage.getItem(key));
    if (!Number.isFinite(raw) || raw <= 0) return fallback;
    return Math.min(max, Math.max(min, raw));
  } catch {
    return fallback;
  }
}

export function uploadTuning() {
  const partMB = readNumberSetting("flaredrive.partMB", DEFAULT_PART_MB, 5, 64);
  const concurrency = Math.round(
    readNumberSetting("flaredrive.concurrency", DEFAULT_CONCURRENCY, 1, 24)
  );
  return { partMB, concurrency, partSize: partMB * 1000 * 1000 };
}

/** 下载调优：单连接在这类跨境线路上很慢，多路并行才跑得起来 */
export function downloadTuning() {
  const chunkMB = readNumberSetting("flaredrive.dlChunkMB", 4, 1, 32);
  const concurrency = Math.round(
    readNumberSetting("flaredrive.dlConcurrency", 12, 1, 24)
  );
  return { chunkMB, concurrency, chunkSize: chunkMB * 1000 * 1000 };
}

/** 小于该体积走单次 PUT，超过则走分片并行上传 */
export const SIZE_LIMIT = uploadTuning().partSize;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 指数退避 + 抖动，避免所有分片在同一时刻一起重试 */
function backoffDelay(attempt: number, base = 600) {
  return Math.min(8000, base * 2 ** (attempt - 1)) * (0.8 + Math.random() * 0.4);
}

function asError(value: unknown): Error {
  if (value instanceof Error) return value;
  if (typeof value === "string") return new Error(value);
  return new Error("网络异常（连接被中断或超时）");
}

interface XhrInit extends RequestInit {
  timeout?: number;
  signal?: AbortSignal;
  onUploadProgress?: (progressEvent: ProgressEvent) => void;
}

function xhrFetch(url: RequestInfo | URL, requestInit: XhrInit) {
  return new Promise<Response>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = requestInit.onUploadProgress ?? null;
    xhr.open(requestInit.method ?? "GET", url instanceof Request ? url.url : url);
    if (requestInit.timeout) xhr.timeout = requestInit.timeout;
    if (requestInit.signal) {
      if (requestInit.signal.aborted) {
        reject(new Error("请求已取消"));
        return;
      }
      requestInit.signal.addEventListener("abort", () => xhr.abort());
    }
    const headers = new Headers(requestInit.headers);
    headers.forEach((value, key) => xhr.setRequestHeader(key, value));
    xhr.onload = () => {
      const headers = xhr
        .getAllResponseHeaders()
        .trim()
        .split("\r\n")
        .filter(Boolean)
        .reduce((acc, header) => {
          const index = header.indexOf(":");
          const key = header.slice(0, index).trim();
          const value = header.slice(index + 1).trim();
          acc[key] = value;
          return acc;
        }, {} as Record<string, string>);
      resolve(new Response(xhr.responseText, { status: xhr.status, headers }));
    };
    xhr.onerror = () => reject(new Error("网络中断（连接被重置），正在重试…"));
    xhr.ontimeout = () => reject(new Error("请求超时，正在重试…"));
    xhr.onabort = () => reject(new Error("请求已取消"));
    if (
      requestInit.body instanceof Blob ||
      typeof requestInit.body === "string"
    ) {
      xhr.send(requestInit.body as XMLHttpRequestBodyInit);
    } else {
      xhr.send(null);
    }
  });
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if ((error as Error)?.name === "AbortError")
      throw new Error("请求超时，正在重试…");
    throw asError(error);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 自适应并发池（AIMD）：
 * - 分片在 8 秒内传完 → 慢速 +1（每 1.2 秒最多加一路）
 * - 分片超过 20 秒才完成或失败 → 立刻 -1，并冷却 6 秒不再加
 * 这样既能爬到线路的甜点并发，又不会一有报错就从 10 掉到 2、速度断崖。
 */
async function runPool<T>(
  items: T[],
  options: { start: number; max: number; min: number },
  worker: (item: T) => Promise<void>
) {
  const maxLimit = Math.max(options.min, options.max);
  let limit = Math.min(maxLimit, Math.max(options.min, Math.round(options.start)));
  let next = 0;
  let active = 0;
  let settled = false;
  let lastBump = 0;
  let coolUntil = 0;

  return new Promise<void>((resolve, reject) => {
    const pump = () => {
      if (settled) return;
      if (active >= limit || next >= items.length) return;
      const item = items[next];
      next += 1;
      active += 1;
      const startedAt = performance.now();
      worker(item)
        .then(() => {
          const elapsed = performance.now() - startedAt;
          const now = performance.now();
          if (elapsed > 20000 && limit > options.min) {
            // 这一路明显被堵住了：收一路，歇一会儿
            limit -= 1;
            coolUntil = now + 6000;
          } else if (
            limit < maxLimit &&
            now > coolUntil &&
            now - lastBump > 1200 &&
            elapsed < 8000
          ) {
            limit += 1;
            lastBump = now;
          }
        })
        .catch((error) => {
          limit = Math.max(options.min, limit - 1);
          coolUntil = performance.now() + 6000;
          if (!settled) {
            settled = true;
            reject(asError(error));
          }
        })
        .finally(() => {
          active -= 1;
          if (!settled && next >= items.length && active === 0) {
            settled = true;
            resolve();
            return;
          }
          pump();
        });
      pump();
    };
    pump();
  });
}

/** 分片上传卡住检测：连续 30 秒没新进度就中断，交给重试逻辑 */
function watchStall(controller: AbortController, tick: () => number) {
  return window.setInterval(() => {
    if (performance.now() - tick() > 30000) controller.abort();
  }, 3000);
}

export async function multipartUpload(
  key: string,
  file: File,
  options?: {
    headers?: Record<string, string>;
    onUploadProgress?: (progressEvent: {
      loaded: number;
      total: number;
    }) => void;
  }
) {
  const headers = options?.headers || {};
  headers["content-type"] = file.type || "application/octet-stream";

  const { partSize, concurrency } = uploadTuning();
  const uploadResponse = await fetch(`/webdav/${encodeKey(key)}?uploads`, {
    headers,
    method: "POST",
  });
  if (!uploadResponse.ok)
    throw new Error(`创建分片任务失败：HTTP ${uploadResponse.status}`);
  const { uploadId } = await uploadResponse.json<{ uploadId: string }>();
  const totalChunks = Math.max(1, Math.ceil(file.size / partSize));

  const parts = Array.from({ length: totalChunks }, (_, i) => i + 1);
  const partsLoaded = new Array<number>(totalChunks + 1).fill(0);
  const uploadRecords = new Map<number, { partNumber: number; etag: string }>();

  // 进度上报节流：并行分片时每个分片都会高频回调，这里合并到 ~7 次/秒
  let lastReportAt = 0;
  const reportProgress = (force = false) => {
    const now = performance.now();
    if (!force && now - lastReportAt < 140) return;
    lastReportAt = now;
    const loaded = partsLoaded.reduce((a, b) => a + b, 0);
    options?.onUploadProgress?.({
      loaded: Math.min(loaded, file.size),
      total: file.size,
    });
  };

  const uploadPart = async (partNumber: number) => {
    const chunk = file.slice(
      (partNumber - 1) * partSize,
      partNumber * partSize
    );
    const searchParams = new URLSearchParams({
      partNumber: partNumber.toString(),
      uploadId,
    });
    const uploadUrl = `/webdav/${encodeKey(key)}?${searchParams}`;
    const stall = { at: performance.now() };
    const onProgress = (progressEvent: ProgressEvent) => {
      stall.at = performance.now();
      // 重试时进度回退会让人以为坏了，这里保持单调递增
      partsLoaded[partNumber] = Math.max(
        partsLoaded[partNumber],
        progressEvent.loaded
      );
      reportProgress();
    };

    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      // 弱网/热点常见“卡住不动”：30 秒没有新进度就主动掐断重来
      const controller = new AbortController();
      const watchdog = watchStall(controller, () => stall.at);
      stall.at = performance.now();
      try {
        const response = await xhrFetch(uploadUrl, {
          method: "PUT",
          headers,
          body: chunk,
          timeout: 180000,
          signal: controller.signal,
          onUploadProgress: onProgress,
        });
        if (response.ok) {
          partsLoaded[partNumber] = chunk.size;
          reportProgress();
          const etag = response.headers.get("etag");
          if (!etag) throw new Error(`分片 ${partNumber} 未返回 ETag`);
          const record = { partNumber, etag };
          uploadRecords.set(partNumber, record);
          return record;
        }
        lastError = new Error(
          `分片 ${partNumber} 上传失败：HTTP ${response.status}`
        );
        // 4xx（除 429）说明参数/权限有问题，重试也没用
        if (!(response.status >= 500 || response.status === 429))
          throw lastError;
      } catch (error) {
        lastError = asError(error);
        if (lastError.message.includes("未返回 ETag")) throw lastError;
      } finally {
        window.clearInterval(watchdog);
      }
      partsLoaded[partNumber] = 0;
      await sleep(backoffDelay(attempt));
    }
    throw lastError ?? new Error(`分片 ${partNumber} 上传失败`);
  };

  try {
    await runPool(
      parts,
      { start: Math.min(6, concurrency), max: concurrency, min: 2 },
      async (partNumber) => {
        await uploadPart(partNumber);
      }
    );
    const uploadedParts = Array.from(uploadRecords.values()).sort(
      (a, b) => a.partNumber - b.partNumber
    );
    if (uploadedParts.length !== parts.length)
      throw new Error("部分分片未成功上传，请重试");
    const completeParams = new URLSearchParams({ uploadId });
    const response = await fetch(`/webdav/${encodeKey(key)}?${completeParams}`, {
      method: "POST",
      body: JSON.stringify({ parts: uploadedParts }),
    });
    if (!response.ok) throw new Error(`合并分片失败：${await response.text()}`);
    reportProgress(true);
    return response;
  } catch (error) {
    // 注意：这里不主动 DELETE，避免误删同名旧文件
    reportProgress(true);
    throw asError(error);
  }
}

export async function copyPaste(
  source: string,
  target: string,
  move = false,
  label?: string
) {
  const uploadUrl = `${WEBDAV_ENDPOINT}${encodeKey(source)}`;
  const destinationUrl = new URL(
    `${WEBDAV_ENDPOINT}${encodeKey(target)}`,
    window.location.href
  );
  const action = label ?? (move ? "移动" : "复制");
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetchWithTimeout(
        uploadUrl,
        { method: move ? "MOVE" : "COPY", headers: { Destination: destinationUrl.href } },
        180000
      );
      if (response.ok) return;
      lastError = new Error(`${action}失败：HTTP ${response.status}`);
      if (!(response.status >= 500 || response.status === 429)) break;
    } catch (error) {
      lastError = asError(error);
    }
    await sleep(backoffDelay(attempt, 1200));
  }
  throw lastError ?? new Error(`${action}失败`);
}

export async function createFolder(cwd: string, folderName: string) {
  if (!folderName || folderName.includes("/")) {
    throw new Error("Invalid folder name");
  }
  const folderKey = `${cwd}${folderName}`;
  const uploadUrl = `${WEBDAV_ENDPOINT}${encodeKey(folderKey)}`;
  await fetch(uploadUrl, { method: "MKCOL" });
}

export async function processTransferTask({
  task,
  onTaskProgress,
}: {
  task: TransferTask;
  onTaskProgress?: (event: { loaded: number; total: number }) => void;
}) {
  const { remoteKey, file } = task;

  if (task.type === "download") {
    return await downloadToHandle(remoteKey, task.total, task.handle!, onTaskProgress);
  }

  if (task.type !== "upload" || !file) throw new Error("Invalid task");
  let thumbnailDigest = null;

  if (
    file.type.startsWith("image/") ||
    file.type === "video/mp4" ||
    file.type === "application/pdf"
  ) {
    try {
      const thumbnailBlob = await generateThumbnail(file);
      const digestHex = await blobDigest(thumbnailBlob);

      const thumbnailUploadUrl = `/webdav/_$flaredrive$/thumbnails/${digestHex}.png`;
      try {
        await fetch(thumbnailUploadUrl, {
          method: "PUT",
          body: thumbnailBlob,
        });
        thumbnailDigest = digestHex;
      } catch (error) {
        console.log(`Upload ${digestHex}.png failed`);
      }
    } catch (error) {
      console.log(`Generate thumbnail failed`);
    }
  }

  const headers: { "fd-thumbnail"?: string } = {};
  if (thumbnailDigest) headers["fd-thumbnail"] = thumbnailDigest;
  if (file.size >= SIZE_LIMIT) {
    return await multipartUpload(remoteKey, file, {
      headers,
      onUploadProgress: onTaskProgress,
    });
  }

  // 小文件单次 PUT：失败必须显式报错并重试，否则会出现"显示完成但服务端没有"
  const uploadUrl = `${WEBDAV_ENDPOINT}${encodeKey(remoteKey)}`;
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const response = await xhrFetch(uploadUrl, {
        method: "PUT",
        headers,
        body: file,
        timeout: 180000,
        onUploadProgress: (event) =>
          onTaskProgress?.({ loaded: event.loaded, total: file.size }),
      });
      if (response.ok) return response;
      lastError = new Error(`上传失败：HTTP ${response.status}`);
      if (!(response.status >= 500 || response.status === 429)) break;
    } catch (error) {
      lastError = asError(error);
    }
    await sleep(backoffDelay(attempt));
  }
  throw lastError ?? new Error("上传失败");
}

export interface SaveFileHandle {
  createWritable: (options?: { keepExistingData?: boolean }) => Promise<{
    write: (data: {
      type: "write";
      position: number;
      data: ArrayBuffer;
    }) => Promise<void>;
    close: () => Promise<void>;
    abort?: () => Promise<void>;
  }>;
}

/**
 * 多连接并行下载并直接写盘（Chromium 的 File System Access API）。
 * 每条连接都带超时与重试；某个分片反复失败时自动拆成 1MB 小块再试，
 * 单个分片坏掉不会让整个文件前功尽弃。
 */
export async function downloadToHandle(
  key: string,
  size: number,
  handle: SaveFileHandle,
  onProgress?: (event: { loaded: number; total: number }) => void
) {
  const { chunkSize, concurrency } = downloadTuning();
  const total = size;
  const parts = Math.max(1, Math.ceil(total / chunkSize));
  const url = await signedDownloadUrl(key, { ttlSeconds: 6 * 3600 });
  const writable = await handle.createWritable();

  let loaded = 0;
  let lastReportAt = 0;
  const report = (force = false) => {
    const now = performance.now();
    if (!force && now - lastReportAt < 140) return;
    lastReportAt = now;
    onProgress?.({ loaded, total });
  };

  const writeRange = async (start: number, end: number) => {
    const expected = end - start + 1;
    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      try {
        const response = await fetchWithTimeout(
          url,
          { headers: { Range: `bytes=${start}-${end}` } },
          120000
        );
        if (response.status === 206 || response.status === 200) {
          const buffer = await response.arrayBuffer();
          if (buffer.byteLength !== expected)
            throw new Error(
              `分片长度不符：期望 ${expected}，实际 ${buffer.byteLength}`
            );
          await writable.write({ type: "write", position: start, data: buffer });
          loaded += buffer.byteLength;
          report();
          return;
        }
        lastError = new Error(`下载失败：HTTP ${response.status}`);
        if (!(response.status >= 500 || response.status === 429))
          throw lastError;
      } catch (error) {
        lastError = asError(error);
      }
      await sleep(backoffDelay(attempt, 500));
    }
    throw lastError ?? new Error("下载失败");
  };

  // 先按大分片拉；失败再拆成 1MB 小块，尽量把数据抠下来
  const fetchChunk = async (index: number) => {
    const start = index * chunkSize;
    const end = Math.min(total - 1, start + chunkSize - 1);
    try {
      await writeRange(start, end);
    } catch (error) {
      const small = 1000 * 1000;
      for (let offset = start; offset <= end; offset += small) {
        const subEnd = Math.min(end, offset + small - 1);
        await writeRange(offset, subEnd);
      }
    }
  };

  try {
    await runPool(
      Array.from({ length: parts }, (_, i) => i),
      { start: Math.min(6, concurrency), max: concurrency, min: 2 },
      fetchChunk
    );
    if (loaded !== total) {
      throw new Error(
        `下载不完整：已下载 ${loaded} / ${total} 字节，请重试`
      );
    }
    loaded = total;
    report(true);
    await writable.close();
  } catch (error) {
    try {
      await writable.abort?.();
    } catch {
      /* ignore */
    }
    throw asError(error);
  }
}
