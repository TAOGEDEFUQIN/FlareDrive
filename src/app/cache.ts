/**
 * 分区之间的内存缓存。
 *
 * 以前每次点 Tab 都是「卸载 → 重新请求 → 转圈 → 出现」，
 * 所以切换总会卡一下。现在数据先放进这份缓存里，进分区先用旧数据秒画出来，
 * 再在后台悄悄更新，视觉上就没有空窗期了。
 */
export interface Cached<T> {
  value: T;
  at: number;
}

const store = new Map<string, Cached<unknown>>();

export function cacheGet<T>(key: string): T | undefined {
  return store.get(key)?.value as T | undefined;
}

export function cacheAge(key: string): number {
  const hit = store.get(key);
  return hit ? Date.now() - hit.at : Number.POSITIVE_INFINITY;
}

export function cacheSet<T>(key: string, value: T) {
  store.set(key, { value, at: Date.now() });
}

export function cacheDelete(key: string) {
  store.delete(key);
}

/** 浏览器空闲时再跑后台预热，不跟首屏抢带宽 */
export function whenIdle(task: () => void, timeout = 2500) {
  if (typeof window === "undefined") return;
  const ric = (
    window as unknown as {
      requestIdleCallback?: (
        cb: () => void,
        options?: { timeout: number }
      ) => number;
    }
  ).requestIdleCallback;
  if (ric) {
    ric(() => task(), { timeout });
    return;
  }
  window.setTimeout(task, 500);
}
