import { encodeKey } from "./utils";

const STORAGE_KEY = "flaredrive.cred.v1";

export interface Credential {
  u: string;
  p: string;
}

export const UNAUTHORIZED_EVENT = "flaredrive:unauthorized";

export function getCred(): Credential | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Credential;
    if (!parsed || !parsed.u) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setCred(u: string, p: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ u, p }));
  } catch {
    /* ignore quota errors */
  }
}

export function clearCred() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function base64(input: string) {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

export function basicAuth(user: string, pass: string) {
  return `Basic ${base64(`${user}:${pass}`)}`;
}

function isWebdav(url: string) {
  try {
    const parsed = new URL(url, window.location.href);
    return (
      parsed.origin === window.location.origin &&
      parsed.pathname.startsWith("/webdav")
    );
  } catch {
    return false;
  }
}

let rawFetch: typeof window.fetch | null = null;

/**
 * 给所有 /webdav 请求自动带上 Basic 认证头，
 * 并且在没有凭据时直接返回 401（避免浏览器弹出原生登录框）。
 */
export function installAuthInterceptor() {
  const nativeFetch = window.fetch.bind(window);
  rawFetch = nativeFetch;

  window.fetch = function patchedFetch(
    input: RequestInfo | URL,
    init?: RequestInit
  ) {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
        ? input.toString()
        : input.url;

    if (!isWebdav(url)) return nativeFetch(input as RequestInfo, init);

    const cred = getCred();
    if (!cred) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      return Promise.resolve(
        new Response("Unauthorized", {
          status: 401,
          headers: { "Content-Type": "text/plain" },
        })
      );
    }

    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    );
    headers.set("Authorization", basicAuth(cred.u, cred.p));

    if (input instanceof Request && !init) {
      return nativeFetch(new Request(input, { headers }));
    }
    return nativeFetch(input as RequestInfo, { ...(init ?? {}), headers });
  } as typeof window.fetch;

  const nativeOpen = XMLHttpRequest.prototype.open;
  const nativeSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function patchedOpen(
    this: XMLHttpRequest & { __fdUrl?: string },
    method: string,
    url: string | URL,
    ...rest: [boolean?, string?, string?]
  ) {
    this.__fdUrl = typeof url === "string" ? url : url.toString();
    // @ts-ignore - 透传给原生 open
    return nativeOpen.call(this, method, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;

  XMLHttpRequest.prototype.send = function patchedSend(
    this: XMLHttpRequest & { __fdUrl?: string },
    body?: Document | XMLHttpRequestBodyInit | null
  ) {
    try {
      const cred = getCred();
      if (cred && this.__fdUrl && isWebdav(this.__fdUrl)) {
        this.setRequestHeader("Authorization", basicAuth(cred.u, cred.p));
      }
    } catch {
      /* ignore */
    }
    return nativeSend.call(this, body);
  };
}

export async function verifyCredential(user: string, pass: string) {
  const doFetch = rawFetch ?? window.fetch.bind(window);
  const response = await doFetch("/webdav/", {
    method: "PROPFIND",
    headers: { Depth: "0", Authorization: basicAuth(user, pass) },
  });
  return response.status === 207 || response.status === 200;
}

/** HMAC-SHA256 → 十六进制，与后端 functions/webdav/utils.ts 的 signToken 对应 */
async function signToken(secret: string, path: string, exp: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${path}\n${exp}`)
  );
  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * 生成带下载令牌的 /webdav 链接：
 * 浏览器可以直接用它做原生下载/预览（支持 Range、断点续传），
 * 不用把整个文件读成 Blob 塞进内存。
 */
export async function signedDownloadUrl(
  key: string,
  options?: { download?: boolean; ttlSeconds?: number }
) {
  const cred = getCred();
  if (!cred) throw new Error("登录状态已失效，请重新登录");
  const exp = Math.floor(Date.now() / 1000) + (options?.ttlSeconds ?? 3600);
  const sig = await signToken(cred.p, key, exp);
  const params = new URLSearchParams({
    exp: String(exp),
    sig,
  });
  if (options?.download) params.set("dl", "1");
  return `/webdav/${encodeKey(key)}?${params}`;
}

/**
 * 分享页链接：/s?p=路径&exp=过期&sig=签名
 * 收件人打开是一个漂亮的下载/预览页，不用登录。
 */
export async function signedShareUrl(
  key: string,
  options?: { ttlSeconds?: number }
) {
  const cred = getCred();
  if (!cred) throw new Error("登录状态已失效，请重新登录");
  const exp = Math.floor(Date.now() / 1000) + (options?.ttlSeconds ?? 7 * 86400);
  const sig = await signToken(cred.p, key, exp);
  const params = new URLSearchParams({
    p: key,
    exp: String(exp),
    sig,
  });
  return `/s?${params.toString()}`;
}

/** 原生下载：交给浏览器流式写入磁盘，大文件也不会占用内存 */
export async function downloadFile(key: string, filename?: string) {
  const url = await signedDownloadUrl(key, { download: true });
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.rel = "noopener";
  anchor.download = filename ?? key.replace(/\/$/, "").split("/").pop() ?? "file";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/** 直接预览：新标签页打开带令牌的地址，可流式播放、可拖动进度条 */
export async function openFile(key: string) {
  const url = await signedDownloadUrl(key);
  window.open(url, "_blank", "noopener,noreferrer");
}

