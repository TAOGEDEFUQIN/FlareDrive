import { getCred } from "./auth";
import { encodeKey } from "./utils";

/**
 * 设备之间的小聊天室：
 * 消息就放在桶里同一个 JSON 里（_$flaredrive$/chat.json），
 * 谁打开页面谁轮询一下，既不用另外架服务，也顺手把记录留住了。
 */
const CHAT_KEY = "_$flaredrive$/chat.json";
const DEVICE_KEY = "flaredrive.chat.device";
const ALIAS_KEY = "flaredrive.chat.alias";
const SEEN_KEY = "flaredrive.chat.seen";
const MAX = 200;

export interface ChatMessage {
  id: string;
  name: string;
  /** 这台设备自己的小名，比如「手机 3F2A」，用来区分同一个人手上的不同设备 */
  alias?: string;
  text: string;
  at: number;
  device: string;
}

export function myDeviceId(): string {
  try {
    const saved = localStorage.getItem(DEVICE_KEY);
    if (saved) return saved;
    const made = `d${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36)}`;
    localStorage.setItem(DEVICE_KEY, made);
    return made;
  } catch (error) {
    return "d0";
  }
}

/** 没有自定义名字时的默认小名：按设备类型 + 设备号后四位 */
export function defaultAlias(): string {
  const id = myDeviceId().replace(/[^a-z0-9]/gi, "");
  const code = id.slice(-4).toUpperCase();
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua);
  return `${mobile ? "手机" : "电脑"} ${code}`;
}

export function myAlias(): string {
  try {
    const saved = localStorage.getItem(ALIAS_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch (error) {
    /* ignore */
  }
  return defaultAlias();
}

export function saveAlias(alias: string) {
  try {
    const clean = alias.trim().slice(0, 16);
    if (clean) localStorage.setItem(ALIAS_KEY, clean);
  } catch (error) {
    /* ignore */
  }
}

/** 同一个设备号永远得到同一个色相，用来给每个发送方一个固定颜色 */
export function hueOf(device: string): number {
  let hash = 0;
  for (let i = 0; i < device.length; i += 1) {
    hash = (hash * 31 + device.charCodeAt(i)) % 360;
  }
  return hash;
}

export function makeMessage(name: string, text: string, alias?: string): ChatMessage {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: name || "匿名设备",
    alias: alias?.trim() || myAlias(),
    text,
    at: Date.now(),
    device: myDeviceId(),
  };
}

function normalize(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is ChatMessage => {
      const msg = item as ChatMessage;
      return Boolean(msg && typeof msg.text === "string" && typeof msg.at === "number");
    })
    .map((msg) => ({
      id: String(msg.id ?? `${msg.at}`),
      name: String(msg.name ?? "设备"),
      alias: typeof msg.alias === "string" ? msg.alias : undefined,
      text: msg.text,
      at: msg.at,
      device: String(msg.device ?? ""),
    }));
}

export function mergeMessages(a: ChatMessage[], b: ChatMessage[]): ChatMessage[] {
  const map = new Map<string, ChatMessage>();
  [...a, ...b].forEach((msg) => {
    if (msg && msg.text) map.set(msg.id, msg);
  });
  return [...map.values()]
    .sort((x, y) => x.at - y.at || x.id.localeCompare(y.id))
    .slice(-MAX);
}

export async function fetchChat(): Promise<ChatMessage[]> {
  try {
    const response = await fetch(
      `/webdav/${encodeKey(CHAT_KEY)}?t=${Date.now()}`,
      { cache: "no-store" }
    );
    if (!response.ok) return [];
    const data = (await response.json()) as { messages?: unknown } | unknown[];
    const raw = Array.isArray(data) ? data : (data as { messages?: unknown })?.messages;
    return normalize(raw);
  } catch (error) {
    return [];
  }
}

async function putChat(list: ChatMessage[]): Promise<boolean> {
  try {
    const response = await fetch(`/webdav/${encodeKey(CHAT_KEY)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ v: 1, messages: list }),
    });
    return response.ok;
  } catch (error) {
    return false;
  }
}

/** 写入前先读一遍再合并，多台设备同时发也不会互相盖掉 */
export async function sendChat(message: ChatMessage): Promise<ChatMessage[]> {
  let merged = [message];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const remote = await fetchChat();
    merged = mergeMessages(remote, [message]);
    const ok = await putChat(merged);
    if (!ok) continue;
    if (attempt === 2) return merged;
    const check = await fetchChat();
    if (check.some((item) => item.id === message.id)) return check;
  }
  return merged;
}

export async function clearChat(): Promise<boolean> {
  return putChat([]);
}

export function readSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY) ?? 0) || 0;
  } catch (error) {
    return 0;
  }
}

export function writeSeen(at: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(at));
  } catch (error) {
    /* ignore */
  }
}

/* ---------------- 实时推送：WebSocket 直连 Durable Object ---------------- */

/** Pages 上没有绑定 CHAT_ROOM 时的备用地址，直接连 Worker */
const CHAT_WS_FALLBACK = "flaredrive-chat.1966054738.workers.dev";

async function hmacHex(secret: string, payload: string) {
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
    new TextEncoder().encode(payload)
  );
  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function normalizeMessages(raw: unknown): ChatMessage[] {
  return normalize(raw);
}

/** 先试自己站点的 /api/chat，不通再退回 Worker 的域名 */
export async function chatSocketUrls(): Promise<string[]> {
  const cred = getCred();
  if (!cred) return [];
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const sig = await hmacHex(cred.p, `/chat\n${exp}`);
  const query = `exp=${exp}&sig=${sig}`;
  const secure = window.location.protocol === "https:";
  const scheme = secure ? "wss" : "ws";
  return [
    `${scheme}://${window.location.host}/api/chat?${query}`,
    `wss://${CHAT_WS_FALLBACK}/ws?${query}`,
  ];
}

export interface ChatLink {
  close: () => void;
  send: (payload: unknown) => boolean;
}

export interface ChatHandlers {
  onHistory: (messages: ChatMessage[]) => void;
  onMessage: (message: ChatMessage) => void;
  onStatus: (connected: boolean) => void;
}

/**
 * 建立长连接：连上之后消息是服务端主动推过来的，没有轮询。
 * 断了会自己重连，两个地址轮流试。
 */
export function connectChat(handlers: ChatHandlers): ChatLink {
  let closed = false;
  let socket: WebSocket | null = null;
  let attempt = 0;
  let retry: number | undefined;

  const schedule = (delay: number) => {
    if (closed) return;
    window.clearTimeout(retry);
    retry = window.setTimeout(() => {
      void connect();
    }, delay);
  };

  const connect = async () => {
    if (closed) return;
    let urls: string[] = [];
    try {
      urls = await chatSocketUrls();
    } catch (error) {
      urls = [];
    }
    if (!urls.length) {
      handlers.onStatus(false);
      schedule(6000);
      return;
    }
    const url = urls[attempt % urls.length];
    let opened = false;
    try {
      socket = new WebSocket(url);
    } catch (error) {
      attempt += 1;
      schedule(3000);
      return;
    }

    socket.onopen = () => {
      opened = true;
      attempt = 0;
      handlers.onStatus(true);
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as {
          type?: string;
          messages?: unknown;
          message?: unknown;
        };
        if (data.type === "history") {
          handlers.onHistory(normalizeMessages(data.messages));
        } else if (data.type === "message" && data.message) {
          const list = normalizeMessages([data.message]);
          if (list[0]) handlers.onMessage(list[0]);
        }
      } catch (error) {
        /* 忽略脏包 */
      }
    };

    socket.onclose = () => {
      socket = null;
      handlers.onStatus(false);
      if (!opened) attempt += 1;
      // 连不上时逐步放慢重试，别一直打请求
      schedule(opened ? 1500 : Math.min(900 * attempt, 15000));
    };

    socket.onerror = () => {
      /* onclose 会紧跟着来 */
    };
  };

  void connect();

  return {
    close: () => {
      closed = true;
      window.clearTimeout(retry);
      try {
        socket?.close();
      } catch (error) {
        /* ignore */
      }
      socket = null;
    },
    send: (payload: unknown) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      try {
        socket.send(JSON.stringify(payload));
        return true;
      } catch (error) {
        return false;
      }
    },
  };
}
