import {
  Box,
  CircularProgress,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Close as CloseIcon,
  Download as DownloadIcon,
  OpenInNew as OpenInNewIcon,
  Share as ShareIcon,
} from "@mui/icons-material";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { downloadFile, signedDownloadUrl, signedShareUrl } from "./app/auth";

const VIDEO_EXT = ["mp4", "webm", "ogv", "mov", "m4v"];
const AUDIO_EXT = ["mp3", "wav", "m4a", "aac", "flac", "ogg", "oga", "opus"];
const IMAGE_EXT = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "svg"];

export type MediaKind = "video" | "audio" | "image";

export interface MediaItem {
  key: string;
  name: string;
  kind: MediaKind;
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

export default function MediaViewer() {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const mediaRef2 = useRef<HTMLAudioElement | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const current = items && items.length ? items[index] : null;
  const kind = current?.kind ?? null;

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { items: MediaItem[]; index: number }
        | undefined;
      if (!detail?.items?.length) return;
      setItems(detail.items);
      setIndex(Math.min(Math.max(detail.index, 0), detail.items.length - 1));
      setZoom(1);
    };
    window.addEventListener("flaredrive:media", onOpen);
    return () => window.removeEventListener("flaredrive:media", onOpen);
  }, []);

  // 换文件时重新签一个直链（支持 Range，视频可任意拖动进度）
  useEffect(() => {
    if (!current) return;
    let alive = true;
    setLoading(true);
    setFailed(false);
    setUrl(null);
    setZoom(1);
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
      } else if (event.key === " " ) {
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
            onClick={() => url && window.open(url, "_blank", "noopener,noreferrer")}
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
          padding: "18px 56px",
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start || items.length < 2 || zoom !== 1) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          // 手机上左右一划就切上一张 / 下一张
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            step(dx < 0 ? 1 : -1);
          }
        }}
      >
        {(loading || !url) && !failed && (
          <CircularProgress size={34} sx={{ color: "rgba(255,255,255,0.7)" }} />
        )}

        {failed && (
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

        {url && kind === "image" && (
          <img
            key={url}
            src={url}
            alt={current.name}
            onError={() => setFailed(true)}
            onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
            style={{
              maxWidth: zoom === 1 ? "100%" : "none",
              maxHeight: zoom === 1 ? "100%" : "none",
              transform: zoom === 1 ? "none" : "scale(1.9)",
              transition: "transform .22s ease",
              borderRadius: zoom === 1 ? 12 : 0,
              objectFit: "contain",
              boxShadow: "0 30px 80px -40px rgba(0,0,0,0.9)",
              cursor: "zoom-in",
            }}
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
        ← → 切换文件 · 空格 播放/暂停 · Esc 关闭
        {kind === "image" ? " · 点击图片放大" : ""}
      </Box>
    </Box>
  );
}
