/**
 * 手机端两张整页面板（左：存储/账号/上传，右：聊天/记事本）的开合状态。
 * 组件之间要共享它，才能做到「聊天拉开时左边的问候条自己缩一缩」这类联动。
 */
export type SheetSide = "hub" | "chat";

let state: Record<SheetSide, boolean> = { hub: false, chat: false };
const listeners = new Set<() => void>();

export function setSheet(side: SheetSide, open: boolean) {
  if (state[side] === open) return;
  state = { ...state, [side]: open };
  listeners.forEach((fn) => fn());
}

export const isSheetOpen = (side: SheetSide) => state[side];

/** 任意一张面板开着：给主界面做轻微压暗 / 收窄用 */
export const anySheetOpen = () => state.hub || state.chat;

export function subscribeSheet(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* 从屏幕边缘往里划时，由外面喊一声「开」，真正拥有开关状态的那块自己拉开 */
const openers: Record<SheetSide, Set<() => void>> = {
  hub: new Set(),
  chat: new Set(),
};

export function requestSheet(side: SheetSide) {
  openers[side].forEach((fn) => fn());
}

export function onSheetRequest(side: SheetSide, handler: () => void) {
  openers[side].add(handler);
  return () => {
    openers[side].delete(handler);
  };
}

/**
 * 手机端边缘手势：从左边缘往右划 → 存储页；从右边缘往左划 → 聊天页。
 * 只在没有面板打开时生效，划得够远（42px）才算数，竖向滑动直接放过。
 */
export function bindEdgeSwipes(handlers: {
  enabled: () => boolean;
  onLeft: () => void;
  onRight: () => void;
}) {
  let start: { x: number; y: number } | null = null;

  const onStart = (event: TouchEvent) => {
    if (!handlers.enabled()) return;
    const touch = event.touches[0];
    if (!touch) return;
    const width = window.innerWidth;
    start =
      touch.clientX <= 32 || touch.clientX >= width - 32
        ? { x: touch.clientX, y: touch.clientY }
        : null;
  };

  const onMove = (event: TouchEvent) => {
    if (!start) return;
    const touch = event.touches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) {
      start = null;
      return;
    }
    const fromLeft = start.x <= 32;
    if (fromLeft && dx > 42) {
      start = null;
      handlers.onLeft();
    } else if (!fromLeft && dx < -42) {
      start = null;
      handlers.onRight();
    }
  };

  const onEnd = () => {
    start = null;
  };

  window.addEventListener("touchstart", onStart, { passive: true });
  window.addEventListener("touchmove", onMove, { passive: true });
  window.addEventListener("touchend", onEnd, { passive: true });
  window.addEventListener("touchcancel", onEnd, { passive: true });

  return () => {
    window.removeEventListener("touchstart", onStart);
    window.removeEventListener("touchmove", onMove);
    window.removeEventListener("touchend", onEnd);
    window.removeEventListener("touchcancel", onEnd);
  };
}
