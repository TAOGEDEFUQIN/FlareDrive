/** 本地记一份自己发出去的分享链接，方便回头再复制，不用重新生成 */

export interface ShareRecord {
  /** 后端对象路径，用来去重 */
  key: string;
  name: string;
  url: string;
  /** 秒级过期时间戳 */
  exp: number;
  at: number;
}

const KEY = "flaredrive.shares.v1";
const LIMIT = 100;
export const SHARES_EVENT = "flaredrive:shares";

export function readShares(): ShareRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ShareRecord =>
          Boolean(item && typeof item.url === "string" && typeof item.key === "string")
      )
      .sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

function persist(list: ShareRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT)));
  } catch {
    /* 存不下就算了，不影响分享本身 */
  }
  window.dispatchEvent(new Event(SHARES_EVENT));
}

export function pushShare(record: ShareRecord) {
  const rest = readShares().filter((item) => item.key !== record.key);
  persist([record, ...rest]);
}

export function removeShare(key: string) {
  persist(readShares().filter((item) => item.key !== key));
}

export function clearShares() {
  persist([]);
}
