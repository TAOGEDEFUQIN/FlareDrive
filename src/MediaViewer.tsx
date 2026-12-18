import {
  Box,
  CircularProgress,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Add as ZoomInIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Close as CloseIcon,
  Download as DownloadIcon,
  FitScreen as FitIcon,
  OpenInNew as OpenInNewIcon,
  Remove as ZoomOutIcon,
  Share as ShareIcon,
} from "@mui/icons-material";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { downloadFile, signedDownloadUrl, signedShareUrl } from "./app/auth";
import { previewUrlFor } from "./app/thumbs";

const VIDEO_EXT = ["mp4", "webm", "ogv", "mov", "m4v"];
const AUDIO_EXT = ["mp3", "wav", "m4a", "aac", "flac", "ogg", "oga", "opus"];
const IMAGE_EXT = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "svg"];

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const DOUBLE_TAP_SCALE = 2.4;
/** 大于这个体积就不整块读进内存了，直接把直链给 <img>，边下边显示 */
const DIRECT_LIMIT = 26 * 1024 * 1024;
const CACHE_ENTRIES = 6;
const CACHE_BYTES = 64 * 1024 * 1024;

export type MediaKind = "video" | "audio" | "image";

export interface MediaItem {
  key: string;
  name: string;
  kind: MediaKind;
  /** 上传时生成的 144px 缩略图指纹，用来先糊一张占位图 */
  thumbnail?: string;
  size?: number;
}

export function mediaKindOf(key: string): MediaKind | null {
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (AUDIO_EXT.includes(ext)) return "audio";
  if (IMAGE_EXT.includes(ext)) return "image";
  return null;
}

/** 从任意位置唤起播放器：items 为同目录下的可播放文件，index 为起点 */
export function openMediaViewer(items: MediaItem[], index: number) {
  window.dispatchEvent(
    new CustomEvent("flaredrive:media", { detail: { items, index } })
  );
}

/* ————————————————— 图片内存缓存 —————————————————
 * /webdav 的响应是 no-store，浏览器不会缓存，所以每次打开都要重新下一遍。
 * 这里自己用 blob + objectURL 存最近看过的几张，重新打开、左右切换都是瞬开。
 */
const blobCache = new Map<string, { url: string; bytes: number; at: number }>();
const inflight = new Map<string, Promise<string>>();
let cachedBytes = 0;

function takeCached(key: string) {
  const hit = blobCache.get(key);
  if (!hit) return undefined;
  // 挪到末尾，保持“最近用过”的顺序
  blobCache.delete(key);
  hit.at = Date.now();
  blobCache.set(key, hit);
  return hit.url;
}

function storeCached(key: string, url: string, bytes: number) {
  blobCache.set(key, { url, bytes, at: Date.now() });
  cachedBytes += bytes;
  while (
    blobCache.size > 1 &&
    (blobCache.size > CACHE_ENTRIES || cachedBytes > CACHE_BYTES)
  ) {
    const oldestKey = blobCache.keys().next().value as string;
    if (oldestKey === key) break;
    const old = blobCache.get(oldestKey);
    blobCache.delete(oldestKey);
    if (old) {
      cachedBytes -= old.bytes;
      URL.revokeObjectURL(old.url);
    }
  }
}

/** 拿一张图的可显示地址：命中内存就直接返回，否则后台下下来 */
export function resolveImageUrl(key: string, size = 0) {
  const hit = takeCached(key);
  if (hit) return Promise.resolve(hit);
  const running = inflight.get(key);
  if (running) return running;

  const task = (async () => {
    const signed = await signedDownloadUrl(key, { ttlSeconds: 6 * 3600 });
    if (size > DIRECT_LIMIT) return signed;
    const res = await fetch(signed);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    storeCached(key, url, blob.size);
    return url;
  })()
    .catch((error) => {
      throw error;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, task);
  return task;
}

type GestureMode = "none" | "pan" | "pinch" | "swipe";

interface GestureState {
  mode: GestureMode;
  startX: number;
  startY: number;
  startTx: number;
  startTy: number;
  startDist: number;
  startScale: number;
  /** 这一轮手势里图被真正拖/缩过，松手后要吃掉随之而来的 click */
  moved: boolean;
}

const IDLE_GESTURE: GestureState = {
  mode: "none",
  startX: 0,
  startY: 0,
  startTx: 0,
  startTy: 0,
  startDist: 0,
  startScale: 1,
  moved: false,
};

/**
 * 图片舞台：滚轮 / 双指缩放，放大后按住就能拖着看，
 * 拖动范围会被限制住，不会把图拖出屏幕。
 */
function ImageStage({
  item,
  items,
  index,
  onStep,
  onClose,
}: {
  item: MediaItem;
  items: MediaItem[];
  index: number;
  onStep: (delta: number) => void;
  onClose: () => void;
}) {
  const [full, setFull] = useState<string | null>(() => takeCached(item.key) ?? null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  // 滚轮 / 双指过程中把过渡掐掉，图跟手；松手一会儿后恢复过渡
  const [instant, setInstant] = useState(false);
  const instantTimer = useRef<number | undefined>(undefined);
  const markInstant = useCallback(() => {
    setInstant(true);
    window.clearTimeout(instantTimer.current);
    instantTimer.current = window.setTimeout(() => setInstant(false), 160);
  }, []);
  useEffect(() => () => window.clearTimeout(instantTimer.current), []);
  useEffect(() => () => window.clearTimeout(suppressTimer.current), []);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<GestureState>({ ...IDLE_GESTURE });
  // 拖动 / 缩放 / 滑动切图之后，紧跟的那个 click 不能算“点空白关闭”
  const suppressClick = useRef(false);
  const suppressTimer = useRef<number | undefined>(undefined);
  // 手势回调里要读到最新的缩放/位移，用一份镜像避开闭包过期
  const live = useRef({ scale: 1, x: 0, y: 0 });
  live.current = { scale, x: pos.x, y: pos.y };

  const preview = useMemo(
    () => previewUrlFor(item.key, item.thumbnail),
    [item.key, item.thumbnail]
  );

  const load = useCallback(
    (target: MediaItem) => {
      setReady(false);
      setFailed(false);
      setFull(takeCached(target.key) ?? null);
      resolveImageUrl(target.key, target.size ?? 0)
        .then((url) => setFull(url))
        .catch(() => setFailed(true));
    },
    []
  );

  useEffect(() => {
    setScale(1);
    setPos({ x: 0, y: 0 });
    load(item);
  }, [item, load]);

  // 当前这张显示完，顺手把左右两张预取回来，左右切换就是瞬开
  useEffect(() => {
    if (!ready || items.length < 2) return;
    const timer = window.setTimeout(() => {
      [1, -1].forEach((delta) => {
        const next = items[(index + delta + items.length) % items.length];
        if (next && next.kind === "image") {
          resolveImageUrl(next.key, next.size ?? 0).catch(() => undefined);
        }
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [ready, index, items]);

  /** 按当前缩放把位移限制在图片边缘之内 */
  const clampPos = useCallback((nextScale: number, x: number, y: number) => {
    const wrap = wrapRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return { x, y };
    const maxX = Math.max(0, (img.clientWidth * nextScale - wrap.clientWidth) / 2);
    const maxY = Math.max(0, (img.clientHeight * nextScale - wrap.clientHeight) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  }, []);

  /** 以某个屏幕点为中心缩放（滚轮、双击、按钮都走它） */
  const zoomAt = useCallback(
    (target: number, clientX?: number, clientY?: number) => {
      const wrap = wrapRef.current;
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, target));
      const current = live.current;
      if (!wrap) {
        setScale(next);
        return;
      }
      const rect = wrap.getBoundingClientRect();
      const cx = clientX ?? rect.left + rect.width / 2;
      const cy = clientY ?? rect.top + rect.height / 2;
      const px = cx - (rect.left + rect.width / 2);
      const py = cy - (rect.top + rect.height / 2);
      const ratio = next / (current.scale || 1);
      const nextPos = clampPos(
        next,
        px - (px - current.x) * ratio,
        py - (py - current.y) * ratio
      );
      setScale(next);
      setPos(next === MIN_SCALE ? { x: 0, y: 0 } : nextPos);
    },
    [clampPos]
  );

  // 滚轮缩放要用非 passive 监听，才能拦住页面滚动
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const wrapEl = wrapRef.current;
      if (!wrapEl) return;
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0017);
      markInstant();
      zoomAt(live.current.scale * factor, event.clientX, event.clientY);
    };
    wrap.addEventListener("wheel", onWheel, { passive: false });
    return () => wrap.removeEventListener("wheel", onWheel);
  }, [zoomAt, markInstant]);

  const stepBy = (delta: number) => {
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, live.current.scale + delta));
    zoomAt(next);
  };

  return (
    <>
      <Box
        ref={wrapRef}
        onPointerDown={(event) => {
          if (event.button === 2) return;
          const target = event.currentTarget as HTMLElement;
          try {
            target.setPointerCapture(event.pointerId);
          } catch {
            /* 部分浏览器不支持捕获，不影响拖动 */
          }
          pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
          const current = live.current;

          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            gesture.current = {
              mode: "pinch",
              startX: (a.x + b.x) / 2,
              startY: (a.y + b.y) / 2,
              startTx: current.x,
              startTy: current.y,
              startDist: Math.hypot(a.x - b.x, a.y - b.y),
              startScale: current.scale,
              moved: false,
            };
            markInstant();
            return;
          }
          gesture.current = {
            mode: current.scale > MIN_SCALE ? "pan" : "swipe",
            startX: event.clientX,
            startY: event.clientY,
            startTx: current.x,
            startTy: current.y,
            startDist: 0,
            startScale: current.scale,
            moved: false,
          };
          if (current.scale > MIN_SCALE) setDragging(true);
        }}
        onPointerMove={(event) => {
          if (!pointers.current.has(event.pointerId)) return;
          pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
          const state = gesture.current;

          if (state.mode === "pinch" && pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            const midX = (a.x + b.x) / 2;
            const midY = (a.y + b.y) / 2;
            const ratio = distance / (state.startDist || distance || 1);
            const next = Math.min(
              MAX_SCALE,
              Math.max(MIN_SCALE, state.startScale * ratio)
            );
            state.moved = true;
            markInstant();
            setScale(next);
            setPos(
              clampPos(
                next,
                state.startTx + (midX - state.startX),
                state.startTy + (midY - state.startY)
              )
            );
            return;
          }

          if (state.mode === "pan") {
            if (
              Math.abs(event.clientX - state.startX) > 4 ||
              Math.abs(event.clientY - state.startY) > 4
            ) {
              state.moved = true;
            }
            setPos(
              clampPos(
                live.current.scale,
                state.startTx + (event.clientX - state.startX),
                state.startTy + (event.clientY - state.startY)
              )
            );
          }
        }}
        onPointerUp={(event) => {
          const start = gesture.current;
          pointers.current.delete(event.pointerId);

          // 拖过 / 缩过之后，松手会跟一个 click；不拦住它就会把查看器关掉
          if (start.moved) {
            suppressClick.current = true;
            window.clearTimeout(suppressTimer.current);
            suppressTimer.current = window.setTimeout(() => {
              suppressClick.current = false;
            }, 350);
          }

          if (start.mode === "swipe" && items.length > 1) {
            const dx = event.clientX - start.startX;
            const dy = event.clientY - start.startY;
            if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
              onStep(dx < 0 ? 1 : -1);
              suppressClick.current = true;
              window.clearTimeout(suppressTimer.current);
              suppressTimer.current = window.setTimeout(() => {
                suppressClick.current = false;
              }, 350);
            }
          }

          if (pointers.current.size === 1) {
            // 双指里抬起一根：剩下那根继续当拖动用
            const [only] = [...pointers.current.values()];
            gesture.current = {
              ...start,
              mode: live.current.scale > MIN_SCALE ? "pan" : "swipe",
              startX: only.x,
              startY: only.y,
              startTx: live.current.x,
              startTy: live.current.y,
            };
            return;
          }

          gesture.current = { ...IDLE_GESTURE };
          setDragging(false);
          if (live.current.scale <= MIN_SCALE) setPos({ x: 0, y: 0 });
        }}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          if (!pointers.current.size) {
            gesture.current = { ...IDLE_GESTURE };
            setDragging(false);
          }
        }}
        onDoubleClick={(event) => {
          const next =
            live.current.scale > MIN_SCALE ? MIN_SCALE : DOUBLE_TAP_SCALE;
          zoomAt(next, event.clientX, event.clientY);
        }}
        onClick={(event) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (event.target === event.currentTarget) onClose();
        }}
        sx={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          touchAction: "none",
          cursor:
            scale > MIN_SCALE ? (dragging ? "grabbing" : "grab") : "zoom-in",
        }}
      >
        {/* 先糊一张小图顶上，原图下来了再淡入替换 */}
        {preview && !ready && (
          <Box
            component="img"
            src={preview}
            alt=""
            aria-hidden
            sx={{
              position: "absolute",
              maxWidth: "94%",
              maxHeight: "94%",
              borderRadius: "12px",
              filter: "blur(16px)",
              transform: "scale(1.02)",
              opacity: 0.9,
            }}
          />
        )}

        {full && (
          <Box
            component="img"
            ref={imgRef}
            src={full}
            alt={item.name}
            draggable={false}
            onLoad={() => setReady(true)}
            onError={() => setFailed(true)}
            sx={{
              display: "block",
              maxWidth: "100%",
              maxHeight: "100%",
              width: "auto",
              height: "auto",
              borderRadius: scale > MIN_SCALE ? 0 : "12px",
              boxShadow: "0 30px 80px -40px rgba(0,0,0,0.9)",
              opacity: ready ? 1 : 0,
              transform: `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${scale})`,
              transition: dragging || instant
                ? "none"
                : "transform .22s cubic-bezier(.16,.9,.3,1), opacity .3s ease",
              willChange: "transform",
              userSelect: "none",
              cursor: "inherit",
            }}
          />
        )}

        {!full && !failed && (
          <CircularProgress size={34} sx={{ color: "rgba(255,255,255,0.7)" }} />
        )}

        {failed && (
          <Box sx={{ textAlign: "center", color: "rgba(255,255,255,0.75)" }}>
            <Typography sx={{ fontSize: 15, marginBottom: 1 }}>
              这张图暂时打不开
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: "rgba(255,255,255,0.45)" }}>
              可以点右上角「在新标签页打开」，或者下载下来本地看。
            </Typography>
          </Box>
        )}
      </Box>

      {/* 缩放控制条 */}
      <Box
        sx={{
          position: "absolute",
          left: "50%",
          bottom: 10,
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: 0.25,
          padding: "4px 8px",
          borderRadius: 999,
          backgroundColor: "rgba(14,17,32,0.72)",
          border: "1px solid rgba(255,255,255,0.12)",
          backdropFilter: "blur(14px)",
          boxShadow: "0 18px 40px -26px rgba(0,0,0,0.9)",
          zIndex: 2,
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <Tooltip title="缩小">
          <span>
            <IconButton
              size="small"
              disabled={scale <= MIN_SCALE}
              onClick={() => stepBy(-0.5)}
              sx={{ color: "rgba(255,255,255,0.85)" }}
            >
              <ZoomOutIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Typography
          sx={{
            minWidth: 46,
            textAlign: "center",
            fontSize: 12,
            fontWeight: 600,
            color: "rgba(255,255,255,0.9)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {Math.round(scale * 100)}%
        </Typography>
        <Tooltip title="放大">
          <span>
            <IconButton
              size="small"
              disabled={scale >= MAX_SCALE}
              onClick={() => stepBy(0.5)}
              sx={{ color: "rgba(255,255,255,0.85)" }}
            >
              <ZoomInIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="适应屏幕">
          <span>
            <IconButton
              size="small"
              disabled={scale <= MIN_SCALE && pos.x === 0 && pos.y === 0}
              onClick={() => {
                setScale(MIN_SCALE);
                setPos({ x: 0, y: 0 });
              }}
              sx={{ color: "rgba(255,255,255,0.85)" }}
            >
              <FitIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
    </>
  );
}

export default function MediaViewer() {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const mediaRef2 = useRef<HTMLAudioElement | null>(null);

  const current = items && items.length ? items[index] : null;
  const kind = current?.kind ?? null;

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { items: MediaItem[]; index: number }
        | undefined;
      if (!detail?.items?.length) return;
      // 音频已经交给全局音乐播放器了，这里只留视频和图片，避免两处同时出声
      const opened = detail.items[detail.index];
      const list = detail.items.filter((item) => item.kind !== "audio");
      if (!list.length) return;
      const start = opened
        ? list.findIndex((item) => item.key === opened.key)
        : -1;
      setItems(list);
      setIndex(start < 0 ? 0 : start);
    };
    window.addEventListener("flaredrive:media", onOpen);
    return () => window.removeEventListener("flaredrive:media", onOpen);
  }, []);

  // 视频 / 音频换文件时重新签一个直链（支持 Range，可任意拖进度）；
  // 图片交给 ImageStage 自己走内存缓存，不在这里重复签。
  useEffect(() => {
    if (!current) return;
    if (current.kind === "image") {
      setUrl(null);
      setLoading(false);
      setFailed(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setFailed(false);
    setUrl(null);
    signedDownloadUrl(current.key, { ttlSeconds: 6 * 3600 })
      .then((next) => {
        if (alive) {
          setUrl(next);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) {
          setLoading(false);
          setFailed(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [current]);

  const close = useCallback(() => {
    setItems(null);
    setUrl(null);
  }, []);

  const step = useCallback(
    (delta: number) => {
      if (!items?.length) return;
      setIndex((prev) => (prev + delta + items.length) % items.length);
    },
    [items]
  );

  useEffect(() => {
    if (!items) return;
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (event.key === "Escape") {
        close();
      } else if (event.key === "ArrowLeft") {
        step(-1);
      } else if (event.key === "ArrowRight") {
        step(1);
      } else if (event.key === " ") {
        const el = mediaRef.current ?? mediaRef2.current;
        if (!el) return;
        event.preventDefault();
        if (el.paused) el.play().catch(() => undefined);
        else el.pause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, close, step]);

  // 打开时锁住背景滚动
  useEffect(() => {
    if (!items) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [items]);

  const counter = useMemo(
    () => (items && items.length > 1 ? `${index + 1} / ${items.length}` : ""),
    [items, index]
  );

  if (!items || !current) return null;

  return (
    <Box
      data-fd="viewer"
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1500,
        backgroundColor: "rgba(8,10,20,0.92)",
        backdropFilter: "blur(6px)",
        display: "flex",
        flexDirection: "column",
        "@keyframes fdViewerIn": {
          "0%": { opacity: 0 },
          "100%": { opacity: 1 },
        },
        "@keyframes fdMediaIn": {
          "0%": { opacity: 0, transform: "scale(0.97)" },
          "100%": { opacity: 1, transform: "scale(1)" },
        },
        animation: "fdViewerIn .22s ease-out both",
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      {/* 顶部信息栏 */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          padding: "10px 14px",
          color: "rgba(255,255,255,0.92)",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          backgroundColor: "rgba(12,14,26,0.5)",
          zIndex: 3,
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 600,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {current.name}
          </Typography>
          <Typography
            sx={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: "2px" }}
          >
            {[kind === "video" ? "视频" : kind === "audio" ? "音频" : "图片", counter]
              .filter(Boolean)
              .join(" · ")}
          </Typography>
        </Box>
        <Tooltip title="在新标签页打开">
          <IconButton
            size="small"
            sx={{ color: "rgba(255,255,255,0.8)" }}
            onClick={async () => {
              const link =
                url ?? (await signedDownloadUrl(current.key, { ttlSeconds: 3600 }));
              window.open(link, "_blank", "noopener,noreferrer");
            }}
          >
            <OpenInNewIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="分享（7 天有效链接）">
          <IconButton
            size="small"
            sx={{ color: "rgba(255,255,255,0.8)" }}
            onClick={async () => {
              try {
                const path = await signedShareUrl(current.key, {
                  ttlSeconds: 7 * 24 * 3600,
                });
                const link = new URL(path, window.location.href).toString();
                if (navigator.share) {
                  await navigator.share({ url: link }).catch(() => undefined);
                } else {
                  await navigator.clipboard?.writeText(link).catch(() => undefined);
                }
              } catch {
                /* ignore */
              }
            }}
          >
            <ShareIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="下载">
          <IconButton
            size="small"
            sx={{ color: "rgba(255,255,255,0.8)" }}
            onClick={() => downloadFile(current.key, current.name).catch(() => undefined)}
          >
            <DownloadIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="关闭 (Esc)">
          <IconButton
            size="small"
            sx={{ color: "rgba(255,255,255,0.8)" }}
            onClick={close}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* 内容区 */}
      <Box
        sx={{
          position: "relative",
          flex: 1,
          minHeight: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: kind === "image" ? 0 : "18px 56px",
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {(loading || !url) && !failed && kind !== "image" && (
          <CircularProgress size={34} sx={{ color: "rgba(255,255,255,0.7)" }} />
        )}

        {failed && kind !== "image" && (
          <Box sx={{ textAlign: "center", color: "rgba(255,255,255,0.75)" }}>
            <Typography sx={{ fontSize: 15, marginBottom: 1 }}>
              这个文件暂时打不开
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: "rgba(255,255,255,0.45)" }}>
              可能是格式浏览器不支持，可以点右上角「在新标签页打开」或下载后本地播放。
            </Typography>
          </Box>
        )}

        {url && kind === "video" && (
          <video
            key={url}
            ref={mediaRef}
            src={url}
            controls
            autoPlay
            playsInline
            onError={() => setFailed(true)}
            style={{
              maxWidth: "100%",
              maxHeight: "100%",
              borderRadius: 14,
              backgroundColor: "#000",
              boxShadow: "0 30px 80px -40px rgba(0,0,0,0.9)",
            }}
          />
        )}

        {url && kind === "audio" && (
          <Box
            sx={{
              width: "min(520px, 100%)",
              padding: "26px 24px",
              borderRadius: "20px",
              background:
                "linear-gradient(160deg, rgba(99,102,241,0.28), rgba(16,18,34,0.9))",
              border: "1px solid rgba(255,255,255,0.1)",
              boxShadow: "0 30px 80px -40px rgba(0,0,0,0.9)",
              animation: "fdMediaIn .28s ease-out both",
            }}
          >
            <Typography
              sx={{
                color: "rgba(255,255,255,0.9)",
                fontSize: 15,
                fontWeight: 600,
                marginBottom: "14px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {current.name}
            </Typography>
            <audio
              key={url}
              ref={mediaRef2}
              src={url}
              controls
              autoPlay
              onError={() => setFailed(true)}
              style={{ width: "100%" }}
            />
          </Box>
        )}

        {kind === "image" && (
          <ImageStage
            key={current.key}
            item={current}
            items={items}
            index={index}
            onStep={step}
            onClose={close}
          />
        )}

        {items.length > 1 && (
          <>
            <IconButton
              onClick={() => step(-1)}
              sx={{
                position: "absolute",
                left: 8,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#fff",
                backgroundColor: "rgba(255,255,255,0.08)",
                zIndex: 2,
                "&:hover": { backgroundColor: "rgba(255,255,255,0.18)" },
              }}
            >
              <ChevronLeftIcon />
            </IconButton>
            <IconButton
              onClick={() => step(1)}
              sx={{
                position: "absolute",
                right: 8,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#fff",
                backgroundColor: "rgba(255,255,255,0.08)",
                zIndex: 2,
                "&:hover": { backgroundColor: "rgba(255,255,255,0.18)" },
              }}
            >
              <ChevronRightIcon />
            </IconButton>
          </>
        )}
      </Box>

      <Box
        sx={{
          padding: "8px 14px 12px",
          textAlign: "center",
          fontSize: 11.5,
          color: "rgba(255,255,255,0.38)",
        }}
      >
        {kind === "image"
          ? "滚轮或双指缩放 · 放大后按住拖动 · 双击放大/还原 · ← → 切换 · Esc 关闭"
          : "← → 切换文件 · 空格 播放/暂停 · Esc 关闭"}
      </Box>
    </Box>
  );
}

