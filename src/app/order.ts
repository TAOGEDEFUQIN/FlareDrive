// 自定义排序（拖动调整位置）的本地持久化：每个目录一份 key 顺序表
const STORAGE_KEY = "flaredrive.order.v1";

type OrderMap = Record<string, string[]>;

function readMap(): OrderMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as OrderMap) : {};
  } catch {
    return {};
  }
}

export function readOrder(dir: string): string[] {
  const list = readMap()[dir];
  return Array.isArray(list) ? list : [];
}

export function writeOrder(dir: string, keys: string[]) {
  try {
    const map = readMap();
    map[dir] = keys;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* localStorage 不可用时忽略，仅本次会话生效 */
  }
}

export function resetOrder(dir: string) {
  try {
    const map = readMap();
    delete map[dir];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function rankMap(order: string[]) {
  const map = new Map<string, number>();
  order.forEach((key, index) => map.set(key, index));
  return map;
}
