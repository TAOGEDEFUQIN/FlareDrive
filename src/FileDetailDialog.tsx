import { useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Close as CloseIcon,
  ContentCopy as CopyIcon,
  Download as DownloadIcon,
  FolderOpen as RevealIcon,
  FolderOpen as FolderIcon,
  Share as ShareIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from "@mui/icons-material";

import { FileItem, isDirectory } from "./FileGrid";
import MimeIcon from "./MimeIcon";
import { encodeKey, extractFilename, formatTime, humanReadableSize } from "./app/utils";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: "flex", gap: 1.5, paddingY: "4px" }}>
      <Typography
        sx={{
          width: 62,
          flexShrink: 0,
          fontSize: 11.5,
          color: "text.secondary",
        }}
      >
        {label}
      </Typography>
      <Typography
        sx={{
          fontSize: 12,
          fontWeight: 500,
          wordBreak: "break-all",
          minWidth: 0,
        }}
      >
        {value}
      </Typography>
    </Box>
  );
}

function FileDetailDialog({
  file,
  open,
  starred,
  onClose,
  onToggleStar,
  onShare,
  onDownload,
  onReveal,
}: {
  file: FileItem | null;
  open: boolean;
  starred: boolean;
  onClose: () => void;
  onToggleStar: (file: FileItem) => void;
  onShare: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
  onReveal: (file: FileItem) => void;
}) {
  const [copied, setCopied] = useState(false);
  if (!file) return null;
  const dir = isDirectory(file);
  const thumb = file.customMetadata?.thumbnail;

  const copyPath = () => {
    const url = new URL(
      `/webdav/${encodeKey(file.key)}`,
      window.location.href
    ).toString();
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "22px",
          backdropFilter: "blur(20px)",
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          padding: "22px 20px 16px",
          display: "flex",
          gap: 2,
          alignItems: "center",
          background:
            "linear-gradient(135deg, rgba(99,102,241,0.16), rgba(139,92,246,0.08))",
        }}
      >
        <Box
          sx={{
            width: 62,
            height: 62,
            flexShrink: 0,
            borderRadius: "18px",
            display: "grid",
            placeItems: "center",
            overflow: "hidden",
            color: dir ? "#d97706" : "primary.main",
            background: dir
              ? "linear-gradient(150deg,#fff3d8,#ffe1b0)"
              : "linear-gradient(150deg,#eef2ff,#e2e8ff)",
            "& svg": { fontSize: 30 },
          }}
        >
          {thumb ? (
            <Box
              component="img"
              src={`/webdav/_$flaredrive$/thumbnails/${thumb}.png`}
              alt=""
              sx={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : dir ? (
            <FolderIcon sx={{ fontSize: 30 }} />
          ) : (
            <MimeIcon contentType={file.httpMetadata?.contentType} />
          )}
        </Box>
        <Box sx={{ minWidth: 0, flexGrow: 1, paddingRight: 3 }}>
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 700,
              lineHeight: 1.3,
              wordBreak: "break-all",
            }}
          >
            {extractFilename(file.key)}
          </Typography>
          <Typography sx={{ fontSize: 11.5, color: "text.secondary", marginTop: 0.4 }}>
            {dir ? "文件夹" : humanReadableSize(file.size ?? 0)} ·{" "}
            {formatTime(file.uploaded)}
          </Typography>
        </Box>
        <IconButton
          size="small"
          onClick={onClose}
          sx={{ position: "absolute", top: 8, right: 8 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ padding: "14px 20px 8px" }}>
        <Row label="位置" value={file.key.split("/").slice(0, -1).join("/") || "根目录"} />
        <Row
          label="类型"
          value={
            dir
              ? "文件夹"
              : file.httpMetadata?.contentType || "未知类型"
          }
        />
        {!dir && <Row label="大小" value={humanReadableSize(file.size ?? 0)} />}
        <Row label="修改时间" value={formatTime(file.uploaded)} />
        <Row label="路径" value={`/${file.key.replace(/\/$/, "")}`} />

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", marginTop: 1.5 }}>
          <Button
            size="small"
            variant="text"
            startIcon={starred ? <StarIcon /> : <StarBorderIcon />}
            onClick={() => onToggleStar(file)}
            sx={{ fontSize: 12, borderRadius: 999, color: starred ? "#f59e0b" : undefined }}
          >
            {starred ? "已收藏" : "收藏"}
          </Button>
          {!dir && (
            <Button
              size="small"
              variant="text"
              startIcon={<DownloadIcon />}
              onClick={() => onDownload(file)}
              sx={{ fontSize: 12, borderRadius: 999 }}
            >
              下载
            </Button>
          )}
          <Button
            size="small"
            variant="text"
            startIcon={<ShareIcon />}
            onClick={() => onShare(file)}
            sx={{ fontSize: 12, borderRadius: 999 }}
          >
            分享链接
          </Button>
          <Button
            size="small"
            variant="text"
            startIcon={<RevealIcon />}
            onClick={() => {
              onReveal(file);
              onClose();
            }}
            sx={{ fontSize: 12, borderRadius: 999 }}
          >
            所在文件夹
          </Button>
          <Tooltip title={copied ? "已复制" : "复制直链（需要登录）"}>
            <Button
              size="small"
              variant="text"
              startIcon={<CopyIcon />}
              onClick={copyPath}
              sx={{ fontSize: 12, borderRadius: 999 }}
            >
              {copied ? "已复制" : "直链"}
            </Button>
          </Tooltip>
        </Box>
      </DialogContent>
    </Dialog>
  );
}

export default FileDetailDialog;
