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

/** 下载文件：先取成 blob 再触发保存，这样一定能带上认证头 */
export async function downloadFile(key: string, filename?: string) {
  const response = await window.fetch(`/webdav/${encodeKey(key)}`);
  if (!response.ok) throw new Error(`下载失败：HTTP ${response.status}`);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename ?? key.replace(/\/$/, "").split("/").pop() ?? "file";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
}

/** 直接预览（打开新标签页）：同样先取 blob，避免未认证 */
export async function openFile(key: string) {
  const response = await window.fetch(`/webdav/${encodeKey(key)}`);
  if (!response.ok) throw new Error(`打开失败：HTTP ${response.status}`);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
}
