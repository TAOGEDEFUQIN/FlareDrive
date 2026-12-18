import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

/**
 * 可拖动悬浮元素的位置：全站一份，按名字存在 localStorage。
 * 上传按钮、聊天按钮、音乐条都共用这套，这样「按钮换了位置，弹出的面板跟着走」。
 */

export interface Spot {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
}

const PREFIX = "flaredrive.float.";
let spots: Record<string, Spot> = {};
let hydrated = false;
const subs = new Set<() => void>();

/** 右侧被侧栏占掉多少像素：悬浮件不往这块里放 */
let reservedRight = 0;
let reserveVersion = 0;

export function setReservedRight(px: number) {
  if (px === reservedRight) return;
  reservedRight = px;
  reserveVersion += 1;
  notify();
}

export function reservedRightNow() {
  return reservedRight;
}

function loadAll() {
  if (hydrated) return;
  hydrated = true;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const name = localStorage.key(i);
      if (!name || !name.startsWith(PREFIX)) continue;
      const raw = localStorage.getItem(name);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Spot;
      if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
        spots[name.slice(PREFIX.length)] = parsed;
      }
    }
  } catch {
    /* 隐私模式读不到就算了 */
  }
}

function notify() {
  subs.forEach((fn) => fn());
}

export function spotOf(key: string): Spot | null {
  loadAll();
  return spots[key] ?? null;
}

export function setSpot(key: string, spot: Spot, persist = true) {
  spots = { ...spots, [key]: spot };
  if (persist) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(spot));
    } catch {
      /* ignore */
    }
  }
  notify();
}

export function clearSpot(key: string) {
  const next = { ...spots };
  delete next[key];
  spots = next;
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
  notify();
}

export function useSpot(key: string): Spot | null {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    () => spotOf(key),
    () => null
  );
}

export function clampSpot(spot: Spot, size: Size, margin = 6): Spot {
  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  return {
    x: Math.min(
      Math.max(spot.x, margin),
      Math.max(margin, vw - size.w - margin - reservedRight)
    ),
    y: Math.min(Math.max(spot.y, margin), Math.max(margin, vh - size.h - margin)),
  };
}

/**
 * 拖动逻辑：指针按下记一点偏移，超过 5px 才算拖动（这样点按仍然能打开面板），
 * 松手时允许调用 snap 做吸边一类的处理。
 */
export function useDragSpot(
  key: string,
  fallback: (size: Size) => Spot,
  options?: { snap?: (spot: Spot, size: Size) => Spot }
) {
  const spot = useSpot(key);
  const ref = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{
    dx: number;
    dy: number;
    sx: number;
    sy: number;
    el: HTMLElement;
    id: number;
  } | null>(null);
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);

  /* 右侧栏出现/消失时，把被压住的悬浮件挪回可用区域 */
  const reserveTick = useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    () => reserveVersion,
    () => 0
  );

  const measure = (): Size => {
    const el = ref.current;
    if (!el) return { w: 0, h: 0 };
    return { w: el.offsetWidth, h: el.offsetHeight };
  };

  // 第一次出现：本地没记忆就落到默认位置（等布局完成再量尺寸）
  useEffect(() => {
    if (spot) return;
    let raf = 0;
    const place = () => {
      const size = measure();
      if (!size.w && !size.h) {
        raf = requestAnimationFrame(place);
        return;
      }
      setSpot(key, clampSpot(fallback(size), size));
    };
    raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spot, key]);

  // 转动窗口大小时别把元素甩到屏幕外
  useEffect(() => {
    const onResize = () => {
      const current = spotOf(key);
      if (!current) return;
      setSpot(key, clampSpot(current, measure()), false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // 侧栏占位变了：只往左收，不动用户自己贴左边的那点位置
  useEffect(() => {
    if (!reserveVersion) return;
    const current = spotOf(key);
    if (!current) return;
    const size = measure();
    if (!size.w) return;
    const vw = window.innerWidth;
    const maxX = Math.max(6, vw - size.w - 6 - reservedRight);
    if (current.x > maxX) setSpot(key, { x: maxX, y: current.y }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reserveTick, key]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = el.getBoundingClientRect();
    drag.current = {
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top,
      sx: event.clientX,
      sy: event.clientY,
      el,
      id: event.pointerId,
    };
    moved.current = false;
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const { dx, dy, sx, sy } = current;
    if (!moved.current) {
      if (Math.abs(event.clientX - sx) < 5 && Math.abs(event.clientY - sy) < 5)
        return;
      moved.current = true;
      // 确认是在拖了才捕获指针：直接按下就捕获会把 click 抢走，按钮就点不动了
      setDragging(true);
      try {
        current.el.setPointerCapture(current.id);
      } catch {
        /* ignore */
      }
    }
    setSpot(
      key,
      clampSpot({ x: event.clientX - dx, y: event.clientY - dy }, measure(), 2),
      false
    );
  };

  const finish = () => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    setDragging(false);
    try {
      current.el.releasePointerCapture(current.id);
    } catch {
      /* ignore */
    }
    const spotNow = spotOf(key);
    if (!spotNow) return;
    const size = measure();
    const next = options?.snap ? options.snap(spotNow, size) : spotNow;
    setSpot(key, next, true);
  };

  return {
    ref,
    spot,
    dragging,
    moved,
    bind: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finish,
      onPointerCancel: finish,
    },
  };
}

/** 松手判定：拖动过就别触发点击 */
export function wasDragged(moved: { current: boolean }) {
  if (moved.current) {
    moved.current = false;
    return true;
  }
  return false;
}
