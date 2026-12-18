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
