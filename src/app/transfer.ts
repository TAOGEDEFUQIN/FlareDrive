import pLimit from "p-limit";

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
 *   localStorage.setItem("flaredrive.partMB", "16")   // 分片大小，单位 MB
 *   localStorage.setItem("flaredrive.concurrency", "8") // 并行分片数
 *
 * 注意：Cloudflare Workers / Pages Functions 单个请求体上限为 100MB（付费版更高），
 * 所以分片不要超过 64MB。实测（1.3GB 级文件）16MB × 8 并发比 32MB × 4 更快：
 * 前者约 4.7MB/s，后者约 1.7MB/s，单块 100MB × 2 并发约 1.5MB/s。
 */
const DEFAULT_PART_MB = 8;
const DEFAULT_CONCURRENCY = 16;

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

/** 下载调优：单连接在这类跨境线路上很慢，实测 16 路并行约是单路的 4~5 倍 */
export function downloadTuning() {
  const chunkMB = readNumberSetting("flaredrive.dlChunkMB", 4, 1, 32);
  const concurrency = Math.round(
    readNumberSetting("flaredrive.dlConcurrency", 16, 1, 24)
  );
  return { chunkMB, concurrency, chunkSize: chunkMB * 1000 * 1000 };
}

/** 小于该体积走单次 PUT，超过则走分片并行上传 */
export const SIZE_LIMIT = uploadTuning().partSize;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function xhrFetch(
  url: RequestInfo | URL,
  requestInit: RequestInit & {
    onUploadProgress?: (progressEvent: ProgressEvent) => void;
  }
) {
  return new Promise<Response>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = requestInit.onUploadProgress ?? null;
    xhr.open(
      requestInit.method ?? "GET",
      url instanceof Request ? url.url : url
    );
    const headers = new Headers(requestInit.headers);
    headers.forEach((value, key) => xhr.setRequestHeader(key, value));
    xhr.onload = () => {
      const headers = xhr
        .getAllResponseHeaders()
        .trim()
        .split("\r\n")
        .reduce((acc, header) => {
          const [key, value] = header.split(": ");
          acc[key] = value;
          return acc;
        }, {} as Record<string, string>);
      resolve(new Response(xhr.responseText, { status: xhr.status, headers }));
    };
    xhr.onerror = reject;
    if (
      requestInit.body instanceof Blob ||
      typeof requestInit.body === "string"
    ) {
      xhr.send(requestInit.body);
    }
  });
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
  headers["content-type"] = file.type;

  const { partSize, concurrency } = uploadTuning();
  const uploadResponse = await fetch(`/webdav/${encodeKey(key)}?uploads`, {
    headers,
    method: "POST",
  });
  if (!uploadResponse.ok)
    throw new Error(`创建分片任务失败：HTTP ${uploadResponse.status}`);
  const { uploadId } = await uploadResponse.json<{ uploadId: string }>();
  const totalChunks = Math.max(1, Math.ceil(file.size / partSize));

  const limit = pLimit(concurrency);
  const parts = Array.from({ length: totalChunks }, (_, i) => i + 1);
  const partsLoaded = new Array<number>(totalChunks + 1).fill(0);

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
    const onProgress = (progressEvent: ProgressEvent) => {
      partsLoaded[partNumber] = progressEvent.loaded;
      reportProgress();
    };

    let lastError: unknown = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await xhrFetch(uploadUrl, {
          method: "PUT",
          headers,
          body: chunk,
          onUploadProgress: onProgress,
        });
        if (response.ok) {
          partsLoaded[partNumber] = chunk.size;
          reportProgress();
          const etag = response.headers.get("etag");
          if (!etag) throw new Error(`分片 ${partNumber} 未返回 ETag`);
          return { partNumber, etag };
        }
        // 5xx / 429：退避后重试，其余状态码直接失败
        if (response.status >= 500 || response.status === 429) {
          const retryAfter = Number(response.headers.get("retry-after"));
          await sleep((retryAfter > 0 ? retryAfter : attempt * 1.5) * 1000);
          lastError = new Error(
            `分片 ${partNumber} 上传失败：HTTP ${response.status}`
          );
          continue;
        }
        throw new Error(`分片 ${partNumber} 上传失败：HTTP ${response.status}`);
      } catch (error) {
        lastError = error;
        await sleep(attempt * 1000);
      }
    }
    throw lastError ?? new Error(`分片 ${partNumber} 上传失败`);
  };

  try {
    const uploadedParts = await Promise.all(
      parts.map((i) => limit(() => uploadPart(i)))
    );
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
    throw error;
  }
}

export async function copyPaste(source: string, target: string, move = false) {
  const uploadUrl = `${WEBDAV_ENDPOINT}${encodeKey(source)}`;
  const destinationUrl = new URL(
    `${WEBDAV_ENDPOINT}${encodeKey(target)}`,
    window.location.href
  );
  const response = await fetch(uploadUrl, {
    method: move ? "MOVE" : "COPY",
    headers: { Destination: destinationUrl.href },
  });
  if (!response.ok) {
    throw new Error(
      `${move ? "重命名" : "复制"}失败：HTTP ${response.status}${
        response.status === 502 || response.status === 504
          ? "（文件较大时服务端复制较慢，请重试）"
          : ""
      }`
    );
  }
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
  } else {
    const uploadUrl = `${WEBDAV_ENDPOINT}${encodeKey(remoteKey)}`;
    return await xhrFetch(uploadUrl, {
      method: "PUT",
      headers,
      body: file,
      onUploadProgress: onTaskProgress,
    });
  }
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
 * 这类跨境线路上单连接吞吐很低，16 路并行实测约为单路的 4~5 倍，
 * 而且全程只占用 分片大小 × 并发数 的内存，1GB+ 的文件也不会撑爆浏览器。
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
  const url = await signedDownloadUrl(key);
  const limit = pLimit(concurrency);
  const writable = await handle.createWritable();

  let loaded = 0;
  let lastReportAt = 0;
  const report = (force = false) => {
    const now = performance.now();
    if (!force && now - lastReportAt < 140) return;
    lastReportAt = now;
    onProgress?.({ loaded, total });
  };

  const fetchRange = async (index: number) => {
    const start = index * chunkSize;
    const end = Math.min(total - 1, start + chunkSize - 1);
    const expected = end - start + 1;
    let lastError: unknown = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(url, {
          headers: { Range: `bytes=${start}-${end}` },
        });
        if (response.status === 206 || response.status === 200) {
          const buffer = await response.arrayBuffer();
          if (buffer.byteLength !== expected)
            throw new Error(`分片长度不符：期望 ${expected}，实际 ${buffer.byteLength}`);
          await writable.write({ type: "write", position: start, data: buffer });
          loaded += buffer.byteLength;
          report();
          return;
        }
        if (response.status >= 500 || response.status === 429) {
          await sleep(attempt * 800);
          lastError = new Error(`分片 ${index + 1} 下载失败：HTTP ${response.status}`);
          continue;
        }
        throw new Error(`下载失败：HTTP ${response.status}`);
      } catch (error) {
        lastError = error;
        await sleep(attempt * 700);
      }
    }
    throw lastError ?? new Error(`分片 ${index + 1} 下载失败`);
  };

  try {
    await Promise.all(
      Array.from({ length: parts }, (_, i) => limit(() => fetchRange(i)))
    );
    loaded = total;
    report(true);
    await writable.close();
  } catch (error) {
    try {
      await writable.abort?.();
    } catch {
      /* ignore */
    }
    throw error;
  }
}
