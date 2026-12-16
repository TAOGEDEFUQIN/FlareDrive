import React, { useState } from "react";
import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ContentCopy as ContentCopyIcon,
  DeleteOutline as DeleteOutlineIcon,
  Download as DownloadIcon,
  DriveFileRenameOutline as RenameIcon,
  DriveFileMoveOutlined as MoveIcon,
  FolderOpen as FolderOpenIcon,
  Share as ShareIcon,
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
  emptyMessage,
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
  emptyMessage?: React.ReactNode;
}) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuFile, setMenuFile] = useState<FileItem | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);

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
    cursor: "pointer",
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
                gridTemplateColumns:
                  "repeat(auto-fill, minmax(228px, 1fr))",
                gap: "10px",
                paddingBottom: "96px",
              }
            : {
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                paddingBottom: "96px",
              }
        }
      >
        {files.map((file) => {
          const preview = thumbUrl(file);
          const accent = accentOf(file);
          const isOrigin = dragKey === file.key;
          const isTarget = Boolean(dragKey) && overKey === file.key && !isOrigin;
          const dropInto = isTarget && isDirectory(file);

          const dragStateSx = {
            ...(isOrigin ? { opacity: 0.42 } : null),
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

          const dragProps = {
            draggable: true,
            onDragStart: (e: React.DragEvent) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", file.key);
              setDragKey(file.key);
            },
            onDragEnd: () => {
              setDragKey(null);
              setOverKey(null);
            },
            onDragOver: (e: React.DragEvent) => {
              // 从系统拖进来的文件交给上传逻辑处理
              if (e.dataTransfer.types.includes("Files")) return;
              if (!dragKey || dragKey === file.key) return;
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "move";
              if (overKey !== file.key) setOverKey(file.key);
            },
            onDragLeave: () => {
              setOverKey((current) => (current === file.key ? null : current));
            },
            onDrop: (e: React.DragEvent) => {
              if (e.dataTransfer.types.includes("Files")) return;
              const key = dragKey || e.dataTransfer.getData("text/plain");
              e.preventDefault();
              e.stopPropagation();
              setDragKey(null);
              setOverKey(null);
              if (!key || key === file.key) return;
              const dragged = files.find((item) => item.key === key);
              if (!dragged) return;
              // 拖到文件夹上＝移动进去；拖到文件上＝调整先后顺序
              if (isDirectory(file)) onMoveInto(dragged, file);
              else onReorder(dragged, file);
            },
          };

          const quickSx = {
            position: "absolute",
            top: 10,
            right: 10,
            opacity: 0,
            transform: "translateY(-4px)",
            transition: "opacity .18s, transform .18s",
            pointerEvents: "auto",
          } as const;

          if (view === "list") {
            return (
              <Box
                key={file.key}
                role="button"
                tabIndex={0}
                {...dragProps}
                onClick={() => onOpen(file)}
                onKeyDown={(e) => e.key === "Enter" && onOpen(file)}
                onContextMenu={(e) => openMenu(e, file)}
                sx={{
                  ...commonSx,
                  ...dragStateSx,
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "10px 14px",
                  borderRadius: "14px",
                  cursor: "grab",
                  "&:active": { cursor: "grabbing" },
                }}
              >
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
                <Box className="fd-quick" sx={{ ...quickSx, position: "static", opacity: 1, transform: "none" }}>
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
              {...dragProps}
              onClick={() => onOpen(file)}
              onKeyDown={(e) => e.key === "Enter" && onOpen(file)}
              onContextMenu={(e) => openMenu(e, file)}
              sx={{
                ...commonSx,
                ...dragStateSx,
                borderRadius: "18px",
                padding: "14px",
                minHeight: 132,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "12px",
                cursor: "grab",
                "&:active": { cursor: "grabbing" },
              }}
            >
              <Box sx={{ display: "flex", alignItems: "flex-start" }}>
                <Box
                  sx={{
                    width: 52,
                    height: 52,
                    borderRadius: "15px",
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

              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    fontSize: 14,
                    fontWeight: 600,
                    lineHeight: 1.4,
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
                  sx={{ fontSize: 12, color: "text.secondary", marginTop: "4px" }}
                >
                  {isDirectory(file) ? "文件夹" : humanReadableSize(file.size)}
                  {" · "}
                  {formatTime(file.uploaded)}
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
    </>
  );
}

export default FileGrid;



