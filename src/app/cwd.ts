/* 当前所在目录：Main 里导航时写进来，右侧记事本用它决定存到哪个文件夹 */
let current = "";
const subs = new Set<() => void>();

export function setCwd(next: string) {
  if (next === current) return;
  current = next;
  subs.forEach((fn) => fn());
}

export function getCwd() {
  return current;
}

export function subscribeCwd(fn: () => void) {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}
