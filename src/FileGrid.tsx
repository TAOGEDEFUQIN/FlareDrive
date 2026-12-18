import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Check as CheckIcon,
  ContentCopy as ContentCopyIcon,
  DeleteOutline as DeleteOutlineIcon,
  Download as DownloadIcon,
  DriveFileRenameOutline as RenameIcon,
  DriveFileMoveOutlined as MoveIcon,
  FolderOpen as FolderOpenIcon,
  InfoOutlined as InfoIcon,
  Share as ShareIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from "@mui/icons-material";

import MimeIcon, { MimeKind } from "./MimeIcon";
import { extractFilename, formatTime, humanReadableSize } from "./app/utils";

export interface FileItem {
  key: string;
  size: number;
  uploaded: string;
  httpMetadata: { contentType: string };
  customMetadata?: { thumbnail?: string };
}

export { encodeKey, extractFilename } from "./app/utils";

export function isDirectory(file: FileItem) {
  return file.httpMetadata?.contentType === "application/x-directory";
}

const ACCENTS: Record<string, { background: string; color: string }> = {
  image: {
    background: "linear-gradient(150deg,#dcfce7,#bbf3d3)",
    color: "#059669",
  },
  video: {
    background: "linear-gradient(150deg,#ede9fe,#ddd6fe)",
    color: "#7c3aed",
  },
  audio: {
    background: "linear-gradient(150deg,#fae8ff,#f5d0fe)",
    color: "#a21caf",
  },
  pdf: {
    background: "linear-gradient(150deg,#ffe4e6,#ffd0d6)",
    color: "#e11d48",
  },
  text: {
    background: "linear-gradient(150deg,#e0f2fe,#bae6fd)",
    color: "#0284c7",
  },
  doc: {
    background: "linear-gradient(150deg,#dbeafe,#bfdbfe)",
    color: "#2563eb",
  },
  sheet: {
    background: "linear-gradient(150deg,#d1fae5,#a7f3d0)",
    color: "#047857",
  },
  slide: {
    background: "linear-gradient(150deg,#ffedd5,#fed7aa)",
    color: "#ea580c",
  },
  archive: {
    background: "linear-gradient(150deg,#fef3c7,#fde68a)",
    color: "#b45309",
  },
  other: {
    background: "linear-gradient(150deg,#eef2ff,#e2e8ff)",
    color: "#4f46e5",
  },
};

function kindOf(file: FileItem) {
  const type = file.httpMetadata?.contentType ?? "";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";
  if (type === "application/pdf") return "pdf";

  const ext = extractFilename(file.key).split(".").pop()?.toLowerCase() ?? "";

  if (["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp", "heic"].includes(ext))
    return "image";
  if (["mp4", "mov", "webm", "mkv", "avi"].includes(ext)) return "video";
  if (["mp3", "wav", "flac", "m4a", "ogg"].includes(ext)) return "audio";
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "rtf", "pages"].includes(ext)) return "doc";
  if (["xls", "xlsx", "csv", "numbers"].includes(ext)) return "sheet";
  if (["ppt", "pptx", "key"].includes(ext)) return "slide";
  if (["zip", "rar", "7z", "tar", "gz", "dmg", "iso"].includes(ext))
    return "archive";
  if (
    type.startsWith("text/") ||
    ["txt", "md", "json", "log", "yaml", "yml", "html", "js", "ts", "py"].includes(
      ext
    )
  )
    return "text";
  return "other";
}

function accentOf(file: FileItem) {
  if (isDirectory(file))
    return {
      background: "linear-gradient(150deg,#fff3d8,#ffe1b0)",
      color: "#d97706",
    };
  return ACCENTS[kindOf(file)] ?? ACCENTS.other;
}

function iconKindOf(file: FileItem): MimeKind {
  return isDirectory(file) ? "folder" : (kindOf(file) as MimeKind);
}

function thumbUrl(file: FileItem) {
  const digest = file.customMetadata?.thumbnail;
  return digest
    ? `/webdav/_$flaredrive$/thumbnails/${digest}.png`
    : undefined;
}

function QuickActions({
  file,
  onRename,
  onDelete,
  onDownload,
}: {
  file: FileItem;
  onRename: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
}) {
  return (
    <Box
      sx={{
        display: "flex",
        gap: 0.25,
        padding: "4px",
        borderRadius: 999,
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(15,18,32,0.72)"
            : "rgba(255,255,255,0.82)",
        border: "1px solid rgba(255,255,255,0.6)",
        boxShadow: "0 10px 22px -14px rgba(18,22,45,0.6)",
        backdropFilter: "blur(10px)",
      }}
    >
      {!isDirectory(file) && (
        <Tooltip title="下载">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onDownload(file);
            }}
          >
            <DownloadIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      <Tooltip title="重命名">
        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            onRename(file);
          }}
        >
          <RenameIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Tooltip title="删除">
        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(file);
          }}
        >
          <DeleteOutlineIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}

function FileGrid({
  files,
  view,
  onOpen,
  onRename,
  onDelete,
  onDownload,
  onShare,
  onMoveInto,
  onReorder,
  onMoveTo,
  onDropDir,
  emptyMessage,
  starredKeys,
  onToggleStar,
  selectable,
  selectedKeys,
  onToggleSelect,
  onDetails,
  onLongPress,
}: {
  files: FileItem[];
  view: "grid" | "list";
  onOpen: (file: FileItem) => void;
  onRename: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
  onShare: (file: FileItem) => void;
  onMoveInto: (dragged: FileItem, folder: FileItem) => void;
  onReorder: (dragged: FileItem, target: FileItem) => void;
  onMoveTo: (file: FileItem) => void;
  onDropDir: (dragged: FileItem, dir: string) => void;
  emptyMessage?: React.ReactNode;
  starredKeys?: Set<string>;
  onToggleStar?: (file: FileItem) => void;
  selectable?: boolean;
  selectedKeys?: Set<string>;
  onToggleSelect?: (file: FileItem) => void;
  onDetails?: (file: FileItem) => void;
  /** 长按卡片：进入选择模式（替代常驻的「选择」按钮） */
  onLongPress?: (file: FileItem) => void;
}) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuFile, setMenuFile] = useState<FileItem | null>(null);
  const [drag, setDrag] = useState<{
    key: string;
    x: number;
    y: number;
    overKey: string | null;
    overDir: string | null;
  } | null>(null);

  const fileListRef = useRef(files);
  fileListRef.current = files;
  // 拖动状态同步存在 ref（state 只用于渲染），避免快速移动时读到旧值
  const dragRef = useRef<typeof drag>(null);
  const beginDrag = useCallback((key: string, x: number, y: number) => {
    const next = { key, x, y, overKey: null, overDir: null };
    dragRef.current = next;
    setDrag(next);
    document.body.classList.add("fd-pointer-drag");
  }, []);
  const pendingRef = useRef<{
    key: string;
    x: number;
    y: number;
    pointerId: number;
    timer: number | null;
    /** 手指长按满 0.3 秒后，滑动才算拖动，否则滑动就是滚页面 */
    armed: boolean;
    /** 长按进入选择模式的计时器 */
    longTimer: number | null;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const highlightedDirRef = useRef<HTMLElement | null>(null);

  const clearDirHighlight = useCallback(() => {
    const el = highlightedDirRef.current;
    if (!el) return;
    el.style.cssText = el.dataset.fdPrevStyle ?? "";
    delete el.dataset.fdPrevStyle;
    highlightedDirRef.current = null;
  }, []);

  const resolveDrop = useCallback(
    (x: number, y: number) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      const cardEl = el?.closest<HTMLElement>("[data-fd-key]");
      const dirEl = el?.closest<HTMLElement>("[data-fd-dir]");
      const currentKey = dragRef.current?.key;
      const overKey =
        cardEl && cardEl.dataset.fdKey !== currentKey
          ? cardEl.dataset.fdKey ?? null
          : null;
      const overDir = dirEl ? dirEl.dataset.fdDir ?? "" : null;

      if (dirEl !== highlightedDirRef.current) {
        clearDirHighlight();
        if (dirEl) {
          dirEl.dataset.fdPrevStyle = dirEl.style.cssText;
          dirEl.style.outline = "2px dashed #6366f1";
          dirEl.style.outlineOffset = "2px";
          dirEl.style.backgroundColor = "rgba(99,102,241,0.18)";
          highlightedDirRef.current = dirEl;
        }
      }

      const next = { ...(dragRef.current ?? { key: "", x, y }), x, y, overKey, overDir };
      dragRef.current = next as typeof drag;
      setDrag(next as typeof drag);
    },
    [clearDirHighlight]
  );

  // 指针跟随：鼠标按下移动 6px 即开始拖，触摸长按 0.32 秒开始拖
  useEffect(() => {
    const reset = () => {
      const pending = pendingRef.current;
      if (pending?.timer) window.clearTimeout(pending.timer);
      if (pending?.longTimer) window.clearTimeout(pending.longTimer);
      pendingRef.current = null;
      dragRef.current = null;
      setDrag(null);
      document.body.classList.remove("fd-pointer-drag");
      clearDirHighlight();
    };

    const onPointerMove = (event: PointerEvent) => {
      const pending = pendingRef.current;
      if (!dragRef.current && pending && pending.pointerId === event.pointerId) {
        const distance = Math.hypot(
          event.clientX - pending.x,
          event.clientY - pending.y
        );
        if (distance > 6) {
          if (pending.timer) {
            window.clearTimeout(pending.timer);
            pending.timer = null;
          }
          if (pending.longTimer) {
            window.clearTimeout(pending.longTimer);
            pending.longTimer = null;
          }
          if (event.pointerType === "mouse" || pending.armed) {
            suppressClickRef.current = true;
            pendingRef.current = null;
            beginDrag(pending.key, event.clientX, event.clientY);
          } else {
            // 手指还没按满 0.3 秒就滑动＝滚页面，不启动拖动
            pendingRef.current = null;
          }
        }
        return;
      }

      if (!dragRef.current) return;
      if (event.cancelable) event.preventDefault();
      resolveDrop(event.clientX, event.clientY);
    };

    const onPointerUp = () => {
      const current = dragRef.current;
      const pending = pendingRef.current;
      if (pending?.timer) window.clearTimeout(pending.timer);
      if (pending?.longTimer) window.clearTimeout(pending.longTimer);
      pendingRef.current = null;
      document.body.classList.remove("fd-pointer-drag");
      if (!current) {
        clearDirHighlight();
        return;
      }
      dragRef.current = null;
      const dragged = fileListRef.current.find(
        (item) => item.key === current.key
      );
      setDrag(null);
      clearDirHighlight();
      if (!dragged) return;

      if (current.overKey) {
        const target = fileListRef.current.find(
          (item) => item.key === current.overKey
        );
        if (target) {
          if (isDirectory(target)) onMoveInto(dragged, target);
          else onReorder(dragged, target);
          return;
        }
      }
      if (current.overDir !== null) onDropDir(dragged, current.overDir);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", reset);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", reset);
    };
  }, [
    beginDrag,
    clearDirHighlight,
    onDropDir,
    onMoveInto,
    onReorder,
    resolveDrop,
  ]);

  const closeMenu = () => {
    setMenuAnchor(null);
    setMenuFile(null);
  };

  if (files.length === 0) return <>{emptyMessage}</>;

  const openMenu = (event: React.MouseEvent<HTMLElement>, file: FileItem) => {
    event.preventDefault();
    setMenuAnchor(event.currentTarget);
    setMenuFile(file);
  };

  const commonSx = {
    position: "relative",
    cursor: "default",
    userSelect: "none",
    border: "1px solid",
    borderColor: (theme: any) =>
      theme.palette.mode === "dark"
        ? "rgba(255,255,255,0.07)"
        : "rgba(255,255,255,0.92)",
    backgroundColor: (theme: any) =>
      theme.palette.mode === "dark"
        ? "rgba(26,29,48,0.72)"
        : "rgba(255,255,255,0.84)",
    boxShadow: "0 12px 28px -26px rgba(18,22,45,0.65)",
    transition:
      "transform .18s cubic-bezier(.2,.8,.2,1), box-shadow .18s, background-color .18s, border-color .18s",
    "&:hover": {
      transform: "translateY(-2px)",
      borderColor: "rgba(99,102,241,0.4)",
      boxShadow: "0 22px 40px -26px rgba(79,70,229,0.6)",
      "& .fd-quick": { opacity: 1, transform: "translateY(0)" },
    },
    "&:focus-visible": {
      outline: "2px solid rgba(99,102,241,0.7)",
      outlineOffset: 2,
    },
  } as const;

  return (
    <>
      <Box
        sx={
          view === "grid"
            ? {
                display: "grid",
                gridTemplateColumns: {
                  /* 手机一排放三个，一屏能多看一倍的东西 */
                  xs: "repeat(3, minmax(0, 1fr))",
                  sm: "repeat(auto-fill, minmax(200px, 1fr))",
                  md: "repeat(auto-fill, minmax(232px, 1fr))",
                },
                gap: { xs: "7px", sm: "10px" },
                paddingBottom: { xs: "0px", sm: "96px" },
              }
            : {
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                paddingBottom: { xs: "0px", sm: "96px" },
              }
        }
      >
        {files.map((file) => {
          const preview = thumbUrl(file);
          const accent = accentOf(file);
          const starred = Boolean(starredKeys?.has(file.key));
          const selected = Boolean(selectable && selectedKeys?.has(file.key));
          const starButton = onToggleStar && !selectable ? (
            <IconButton
              size="small"
              aria-label={starred ? "取消收藏" : "收藏"}
              className="fd-star"
              onClick={(event) => {
                event.stopPropagation();
                event.preventDefault();
                onToggleStar(file);
              }}
              sx={{
                position: "absolute",
                bottom: { xs: 1, sm: 4 },
                right: { xs: 1, sm: 4 },
                zIndex: 2,
                padding: { xs: "2px", sm: "3px" },
                color: starred ? "#f59e0b" : "rgba(120,125,150,0.55)",
                transition: "transform .22s cubic-bezier(.16,.9,.3,1), color .22s",
                "&:hover": {
                  transform: "scale(1.16)",
                  backgroundColor: "rgba(245,158,11,0.14)",
                },
              }}
            >
              {starred ? (
                <StarIcon sx={{ fontSize: { xs: 14, sm: 17 } }} />
              ) : (
                <StarBorderIcon sx={{ fontSize: { xs: 14, sm: 17 } }} />
              )}
            </IconButton>
          ) : null;
          const isOrigin = drag?.key === file.key;
          const isTarget = Boolean(drag) && drag?.overKey === file.key && !isOrigin;
          const dropInto = isTarget && isDirectory(file);

          const dragStateSx = {
            ...(isOrigin ? { opacity: 0.35, transform: "scale(0.98)" } : null),
            ...(dropInto
              ? {
                  borderStyle: "dashed",
                  borderColor: "primary.main",
                  backgroundColor: "rgba(99,102,241,0.14)",
                  transform: "scale(1.02)",
                  boxShadow: "0 0 0 3px rgba(99,102,241,0.18)",
                }
              : null),
            ...(isTarget && !isDirectory(file)
              ? { boxShadow: "inset 0 3px 0 0 #6366f1" }
              : null),
          };

          const pointerProps = {
            "data-fd-key": file.key,
            draggable: false,
            onPointerDown: (event: React.PointerEvent) => {
              if (selectable) return; // 选择模式下不触发拖动
              if (event.pointerType === "mouse" && event.button !== 0) return;
              const stale = pendingRef.current;
              if (stale?.timer) window.clearTimeout(stale.timer);
              if (stale?.longTimer) window.clearTimeout(stale.longTimer);
              suppressClickRef.current = false;
              const isMouse = event.pointerType === "mouse";
              pendingRef.current = {
                key: file.key,
                x: event.clientX,
                y: event.clientY,
                pointerId: event.pointerId,
                armed: isMouse,
                timer: isMouse
                  ? null
                  : window.setTimeout(() => {
                      const pending = pendingRef.current;
                      if (pending) pending.armed = true;
                    }, 300),
                // 长按不动 → 直接进入选择模式，取代原来常驻的「选择」按钮
                longTimer: onLongPress
                  ? window.setTimeout(() => {
                      const pending = pendingRef.current;
                      if (!pending) return;
                      if (pending.timer) {
                        window.clearTimeout(pending.timer);
                        pending.timer = null;
                      }
                      pendingRef.current = null;
                      suppressClickRef.current = true;
                      onLongPress(file);
                    }, isMouse ? 520 : 620)
                  : null,
              };
            },
            onClick: () => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              if (selectable && onToggleSelect) {
                onToggleSelect(file);
                return;
              }
              onOpen(file);
            },
          };

          const selectBadge = selectable ? (
            <Box
              sx={{
                width: 20,
                height: 20,
                flexShrink: 0,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                border: "1.5px solid",
                borderColor: selected ? "primary.main" : "rgba(140,145,170,0.6)",
                backgroundColor: selected ? "primary.main" : "transparent",
                color: "#fff",
                transition: "background-color .2s, border-color .2s, transform .2s",
                transform: selected ? "scale(1)" : "scale(.92)",
                "& svg": { fontSize: 14 },
              }}
            >
              {selected && <CheckIcon sx={{ fontSize: 14 }} />}
            </Box>
          ) : null;

          const quickSx = {
            position: "absolute",
            top: 10,
            right: 10,
            opacity: 0,
            transform: "translateY(-4px)",
            transition: "opacity .18s, transform .18s",
            pointerEvents: "auto",
            /* 手指没有悬停：手机上别用这块看不见的区域挡住点开文件 */
            display: { xs: "none", sm: "block" },
          } as const;

          if (view === "list") {
            return (
              <Box
                key={file.key}
                role="button"
                tabIndex={0}
                className="fd-grid-item"
                {...pointerProps}
                onKeyDown={(e) => e.key === "Enter" && onOpen(file)}
                onContextMenu={(e) => openMenu(e, file)}
                sx={{
                  ...commonSx,
                  ...dragStateSx,
                  ...(selected
                    ? {
                        borderColor: "rgba(99,102,241,0.75)",
                        backgroundColor: "rgba(99,102,241,0.1)",
                      }
                    : null),
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "10px 14px",
                  borderRadius: "14px",
                  cursor: "default",
                  touchAction: "pan-y",
                }}
              >
                {selectBadge}
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    flex: "0 0 38px",
                    borderRadius: "11px",
                    display: "grid",
                    placeItems: "center",
                    ...accent,
                  }}
                >
                  {preview ? (
                    <Box
                      component="img"
                      src={preview}
                      alt=""
                      sx={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        borderRadius: "11px",
                      }}
                    />
                  ) : (
                    <MimeIcon contentType={file.httpMetadata.contentType} kind={iconKindOf(file)} />
                  )}
                </Box>
                <Typography
                  sx={{
                    flexGrow: 1,
                    fontSize: 14,
                    fontWeight: 600,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {extractFilename(file.key)}
                </Typography>
                <Typography
                  sx={{
                    fontSize: 12,
                    color: "text.secondary",
                    width: 130,
                    textAlign: "right",
                    display: { xs: "none", sm: "block" },
                  }}
                >
                  {isDirectory(file) ? "文件夹" : humanReadableSize(file.size)}
                </Typography>
                <Typography
                  sx={{
                    fontSize: 12,
                    color: "text.secondary",
                    width: 140,
                    textAlign: "right",
                    display: { xs: "none", sm: "block" },
                  }}
                >
                  {formatTime(file.uploaded)}
                </Typography>
                {onToggleStar && (
                  <IconButton
                    size="small"
                    aria-label={starred ? "取消收藏" : "收藏"}
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleStar(file);
                    }}
                    sx={{
                      color: starred ? "#f59e0b" : "rgba(120,125,150,0.5)",
                      transition: "transform .22s cubic-bezier(.16,.9,.3,1)",
                      "&:hover": { transform: "scale(1.14)" },
                    }}
                  >
                    {starred ? (
                      <StarIcon fontSize="small" />
                    ) : (
                      <StarBorderIcon fontSize="small" />
                    )}
                  </IconButton>
                )}
                <Box className="fd-quick" sx={{ ...quickSx, position: "static", opacity: 1, transform: "none", display: "block" }}>
                  <QuickActions
                    file={file}
                    onRename={onRename}
                    onDelete={onDelete}
                    onDownload={onDownload}
                  />
                </Box>
              </Box>
            );
          }

          return (
            <Box
              key={file.key}
              role="button"
              tabIndex={0}
              className="fd-grid-item"
              {...pointerProps}
              onKeyDown={(e) => e.key === "Enter" && onOpen(file)}
              onContextMenu={(e) => openMenu(e, file)}
              sx={{
                ...commonSx,
                ...dragStateSx,
                ...(starred
                  ? { borderColor: "rgba(245,158,11,0.42)" }
                  : null),
                ...(selected
                  ? {
                      borderColor: "rgba(99,102,241,0.8)",
                      backgroundColor: "rgba(99,102,241,0.12)",
                      boxShadow: "0 0 0 2px rgba(99,102,241,0.2)",
                    }
                  : null),
                borderRadius: { xs: "12px", sm: "18px" },
                padding: { xs: "8px", sm: "14px" },
                minHeight: { xs: 92, sm: 132 },
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: { xs: "6px", sm: "12px" },
                cursor: "default",
                touchAction: "pan-y",
              }}
            >
              {starButton}
              {selectable && (
                <Box sx={{ position: "absolute", top: 6, right: 6, zIndex: 2 }}>
                  {selectBadge}
                </Box>
              )}
              <Box sx={{ display: "flex", alignItems: "flex-start" }}>
                <Box
                  sx={{
                    width: { xs: 31, sm: 52 },
                    height: { xs: 31, sm: 52 },
                    borderRadius: { xs: "9px", sm: "15px" },
                    display: "grid",
                    placeItems: "center",
                    overflow: "hidden",
                    ...accent,
                  }}
                >
                  {preview ? (
                    <Box
                      component="img"
                      src={preview}
                      alt=""
                      sx={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <MimeIcon contentType={file.httpMetadata.contentType} kind={iconKindOf(file)} />
                  )}
                </Box>
                <Box className="fd-quick" sx={quickSx}>
                  <QuickActions
                    file={file}
                    onRename={onRename}
                    onDelete={onDelete}
                    onDownload={onDownload}
                  />
                </Box>
              </Box>

              <Box sx={{ minWidth: 0, paddingRight: "14px" }}>
                <Typography
                  sx={{
                    fontSize: { xs: 11.4, sm: 14 },
                    fontWeight: 600,
                    lineHeight: 1.3,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                    wordBreak: "break-word",
                  }}
                >
                  {extractFilename(file.key)}
                </Typography>
                <Typography
                  sx={{
                    fontSize: { xs: 9.2, sm: 12 },
                    color: "text.secondary",
                    marginTop: { xs: "1px", sm: "4px" },
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {isDirectory(file) ? "文件夹" : humanReadableSize(file.size)}
                  <Box
                    component="span"
                    sx={{ display: { xs: "none", sm: "inline" } }}
                  >
                    {" · "}
                    {formatTime(file.uploaded)}
                  </Box>
                </Typography>
              </Box>
            </Box>
          );
        })}
      </Box>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={closeMenu}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {menuFile && !isDirectory(menuFile) && (
          <MenuItem
            onClick={() => {
              onDownload(menuFile);
              closeMenu();
            }}
          >
            <DownloadIcon fontSize="small" /> 下载
          </MenuItem>
        )}
        {menuFile && isDirectory(menuFile) && (
          <MenuItem
            onClick={() => {
              onOpen(menuFile);
              closeMenu();
            }}
          >
            <FolderOpenIcon fontSize="small" /> 打开
          </MenuItem>
        )}
        {onToggleStar && menuFile && (
          <MenuItem
            onClick={() => {
              onToggleStar(menuFile);
              closeMenu();
            }}
          >
            {starredKeys?.has(menuFile.key) ? (
              <StarIcon fontSize="small" sx={{ color: "#f59e0b" }} />
            ) : (
              <StarBorderIcon fontSize="small" />
            )}
            {starredKeys?.has(menuFile.key) ? "取消收藏" : "收藏"}
          </MenuItem>
        )}
        {onDetails && menuFile && (
          <MenuItem
            onClick={() => {
              onDetails(menuFile);
              closeMenu();
            }}
          >
            <InfoIcon fontSize="small" /> 详情
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            if (menuFile) onMoveTo(menuFile);
            closeMenu();
          }}
        >
          <MoveIcon fontSize="small" /> 移动到…
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menuFile) onRename(menuFile);
            closeMenu();
          }}
        >
          <RenameIcon fontSize="small" /> 重命名
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menuFile) onShare(menuFile);
            closeMenu();
          }}
        >
          <ShareIcon fontSize="small" /> 复制分享链接
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menuFile) {
              navigator.clipboard
                ?.writeText(
                  new URL(
                    `/webdav/${menuFile.key
                      .split("/")
                      .map(encodeURIComponent)
                      .join("/")}`,
                    window.location.href
                  ).toString()
                )
                .catch(() => undefined);
            }
            closeMenu();
          }}
        >
          <ContentCopyIcon fontSize="small" /> 复制直链
        </MenuItem>
        <MenuItem
          sx={{ color: "error.main" }}
          onClick={() => {
            if (menuFile) onDelete(menuFile);
            closeMenu();
          }}
        >
          <DeleteOutlineIcon fontSize="small" /> 删除
        </MenuItem>
      </Menu>

      {drag &&
        (() => {
          const dragged = files.find((item) => item.key === drag.key);
          if (!dragged) return null;
          const target = drag.overKey
            ? files.find((item) => item.key === drag.overKey)
            : null;
          const hint = target
            ? isDirectory(target)
              ? `移入「${extractFilename(target.key)}」`
              : `放到「${extractFilename(target.key)}」前面`
            : drag.overDir !== null
            ? `移动到「${drag.overDir || "根目录"}」`
            : "松开即放下";
          return (
            <Box
              sx={{
                position: "fixed",
                left: drag.x + 16,
                top: drag.y + 12,
                zIndex: 3000,
                pointerEvents: "none",
                display: "flex",
                alignItems: "center",
                gap: 1,
                padding: "8px 14px",
                borderRadius: "12px",
                backgroundColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(30,34,56,0.95)"
                    : "rgba(255,255,255,0.96)",
                border: "1px solid rgba(99,102,241,0.55)",
                boxShadow: "0 18px 38px -18px rgba(18,22,45,0.65)",
                maxWidth: 280,
              }}
            >
              <Typography
                sx={{
                  fontSize: 13,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 170,
                }}
              >
                {extractFilename(dragged.key)}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                {hint}
              </Typography>
            </Box>
          );
        })()}
    </>
  );
}

export default FileGrid;



