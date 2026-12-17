import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import {
  Download as DownloadIcon,
  FolderOpen as RevealIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  Close as CloseIcon,
} from "@mui/icons-material";

import { FileItem, isDirectory } from "./FileGrid";
import MimeIcon from "./MimeIcon";
import { LibraryEntry } from "./app/library";
import { extractFilename, humanReadableSize } from "./app/utils";

function dayLabel(timestamp: number) {
  const now = new Date();
  const date = new Date(timestamp);
  const startOf = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diffDays = Math.round((startOf(now) - startOf(date)) / 86400000);
  if (diffDays <= 0) return "今天";
  if (diffDays === 1) return "昨天";
  if (diffDays === 2) return "前天";
  if (diffDays < 7) return "这周";
  if (diffDays < 30) return "这个月";
  return "更早";
}

function clockOf(timestamp: number) {
  return new Date(timestamp).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function EntryRow({
  entry,
  index,
  starred,
  onOpen,
  onDownload,
  onStar,
  onReveal,
  onRemove,
}: {
  entry: LibraryEntry;
  index: number;
  starred: boolean;
  onOpen: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
  onStar: (file: FileItem) => void;
  onReveal: (file: FileItem) => void;
  onRemove?: (file: FileItem) => void;
}) {
  const file = entry.file;
  const dir = isDirectory(file);

  return (
    <Box
      data-fd-key={file.key}
      onClick={() => onOpen(file)}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        padding: "10px 12px",
        borderRadius: "16px",
        cursor: "pointer",
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(20,23,40,0.62)"
            : "rgba(255,255,255,0.72)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.06)"
            : "rgba(255,255,255,0.9)",
        boxShadow: "0 18px 36px -34px rgba(18,22,45,0.7)",
        backdropFilter: "blur(14px)",
        transition:
          "transform .24s cubic-bezier(.16,.9,.3,1), border-color .24s, background-color .24s",
        animation: `fdRise .7s cubic-bezier(.16,.9,.3,1) ${Math.min(
          index,
          12
        ) * 0.05}s both`,
        "&:hover": {
          transform: "translateY(-2px)",
          borderColor: "rgba(99,102,241,0.45)",
        },
      }}
    >
      <Box
        sx={{
          width: 40,
          height: 40,
          flexShrink: 0,
          borderRadius: "12px",
          display: "grid",
          placeItems: "center",
          color: dir ? "#d97706" : "primary.main",
          background: dir
            ? "linear-gradient(150deg,#fff3d8,#ffe1b0)"
            : "linear-gradient(150deg,#eef2ff,#e2e8ff)",
          "& svg": { fontSize: 22 },
        }}
      >
        <MimeIcon contentType={file.httpMetadata?.contentType} />
      </Box>

      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Typography
          sx={{
            fontSize: 13.5,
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
            fontSize: 11,
            color: "text.secondary",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {dir ? "文件夹" : humanReadableSize(file.size ?? 0)} ·{" "}
          {clockOf(entry.at)}
        </Typography>
      </Box>

      <Box
        sx={{ display: "flex", alignItems: "center", gap: 0.25 }}
        onClick={(event) => event.stopPropagation()}
      >
        <Tooltip title={starred ? "取消收藏" : "收藏"}>
          <IconButton size="small" onClick={() => onStar(file)}>
            {starred ? (
              <StarIcon fontSize="small" sx={{ color: "#f59e0b" }} />
            ) : (
              <StarBorderIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
        <Tooltip title="定位到所在文件夹">
          <IconButton size="small" onClick={() => onReveal(file)}>
            <RevealIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        {!dir && (
          <Tooltip title="下载">
            <IconButton size="small" onClick={() => onDownload(file)}>
              <DownloadIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        {onRemove && (
          <Tooltip title="从最近记录里移除">
            <IconButton size="small" onClick={() => onRemove(file)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>
    </Box>
  );
}

function LibraryView({
  entries,
  starredKeys,
  onOpen,
  onDownload,
  onStar,
  onReveal,
  onRemove,
  emptyTitle,
  emptyHint,
  groupByDay = false,
}: {
  entries: LibraryEntry[];
  starredKeys: Set<string>;
  onOpen: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
  onStar: (file: FileItem) => void;
  onReveal: (file: FileItem) => void;
  onRemove?: (file: FileItem) => void;
  emptyTitle: string;
  emptyHint: string;
  groupByDay?: boolean;
}) {
  if (!entries.length) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 1,
          height: "42vh",
          textAlign: "center",
          color: "text.secondary",
        }}
      >
        <Box
          sx={{
            width: 66,
            height: 66,
            borderRadius: "22px",
            display: "grid",
            placeItems: "center",
            backgroundColor: "rgba(99,102,241,0.12)",
            animation: "fdAvatarPop .8s cubic-bezier(.16,.9,.3,1) both",
          }}
        >
          <StarBorderIcon sx={{ fontSize: 30, color: "primary.main" }} />
        </Box>
        <Typography sx={{ fontWeight: 700, color: "text.primary", fontSize: 14 }}>
          {emptyTitle}
        </Typography>
        <Typography variant="body2" sx={{ fontSize: 12.5, maxWidth: 260 }}>
          {emptyHint}
        </Typography>
      </Box>
    );
  }

  if (!groupByDay) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {entries.map((entry, index) => (
          <EntryRow
            key={`${entry.file.key}-${entry.at}`}
            entry={entry}
            index={index}
            starred={starredKeys.has(entry.file.key)}
            onOpen={onOpen}
            onDownload={onDownload}
            onStar={onStar}
            onReveal={onReveal}
            onRemove={onRemove}
          />
        ))}
      </Box>
    );
  }

  let lastLabel = "";
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {entries.map((entry, index) => {
        const label = dayLabel(entry.at);
        const showLabel = label !== lastLabel;
        lastLabel = label;
        return (
          <Box key={`${entry.file.key}-${entry.at}`}>
            {showLabel && (
              <Typography
                sx={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  letterSpacing: 0.4,
                  color: "text.secondary",
                  margin: "10px 6px 6px",
                }}
              >
                {label}
              </Typography>
            )}
            <EntryRow
              entry={entry}
              index={index}
              starred={starredKeys.has(entry.file.key)}
              onOpen={onOpen}
              onDownload={onDownload}
              onStar={onStar}
              onReveal={onReveal}
              onRemove={onRemove}
            />
          </Box>
        );
      })}
    </Box>
  );
}

export default LibraryView;
