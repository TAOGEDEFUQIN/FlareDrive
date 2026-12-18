import { useEffect, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ContentCopy as CopyIcon,
  DeleteOutline as DeleteIcon,
  OpenInNew as OpenIcon,
  ShareOutlined as ShareIcon,
  Done as DoneIcon,
} from "@mui/icons-material";

import { ShareRecord, clearShares, readShares, removeShare } from "./app/shares";

function leftOf(exp: number) {
  const seconds = exp - Math.floor(Date.now() / 1000);
  if (seconds <= 0) return "已过期";
  const days = Math.floor(seconds / 86400);
  if (days >= 1) return `还有 ${days} 天`;
  const hours = Math.floor(seconds / 3600);
  if (hours >= 1) return `还有 ${hours} 小时`;
  return `还有 ${Math.max(1, Math.floor(seconds / 60))} 分钟`;
}

export default function SharesDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [items, setItems] = useState<ShareRecord[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setItems(readShares());
  }, [open]);

  const copy = async (record: ShareRecord) => {
    try {
      await navigator.clipboard.writeText(record.url);
      setCopied(record.key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      window.prompt("复制这个链接", record.url);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "22px",
          border: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.9)",
          backgroundImage: (theme) =>
            theme.palette.mode === "dark"
              ? "linear-gradient(180deg, rgba(22,25,42,0.98), rgba(13,16,32,0.98))"
              : "linear-gradient(180deg,#ffffff,#f7f8ff)",
        },
      }}
    >
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 17 }}>
        <ShareIcon sx={{ fontSize: 20, color: "primary.main" }} />
        我分享出去的链接
      </DialogTitle>
      <DialogContent sx={{ paddingTop: "6px !important" }}>
        <Typography sx={{ fontSize: 12, color: "text.secondary", marginBottom: 1.5 }}>
          链接默认 7 天有效，到期自动失效。这里只是帮你记一份，方便再复制。
        </Typography>

        {!items.length ? (
          <Box sx={{ padding: "26px 8px", textAlign: "center", color: "text.secondary", fontSize: 13 }}>
            还没有分享过文件。在文件上点「分享」就会记在这里。
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {items.map((item) => (
              <Box
                key={item.key}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  padding: "9px 12px",
                  borderRadius: "14px",
                  backgroundColor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(20,23,40,0.6)"
                      : "rgba(99,102,241,0.05)",
                  border: "1px solid",
                  borderColor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(99,102,241,0.12)",
                }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography
                    sx={{
                      fontSize: 13,
                      fontWeight: 600,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.name}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                    {leftOf(item.exp)}
                  </Typography>
                </Box>
                <Tooltip title="复制链接">
                  <IconButton size="small" onClick={() => copy(item)}>
                    {copied === item.key ? (
                      <DoneIcon fontSize="small" sx={{ color: "success.main" }} />
                    ) : (
                      <CopyIcon fontSize="small" />
                    )}
                  </IconButton>
                </Tooltip>
                <Tooltip title="打开看看">
                  <IconButton
                    size="small"
                    onClick={() => window.open(item.url, "_blank", "noopener,noreferrer")}
                  >
                    <OpenIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="从记录里删掉">
                  <IconButton
                    size="small"
                    onClick={() => {
                      removeShare(item.key);
                      setItems(readShares());
                    }}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ padding: "10px 20px 18px" }}>
        {items.length > 0 && (
          <ButtonBase
            onClick={() => {
              clearShares();
              setItems([]);
            }}
            sx={{ padding: "6px 12px", borderRadius: 999, fontSize: 12.5, color: "text.secondary" }}
          >
            清空记录
          </ButtonBase>
        )}
        <Box sx={{ flexGrow: 1 }} />
        <Button onClick={onClose} sx={{ borderRadius: 999, fontSize: 13 }}>
          关闭
        </Button>
      </DialogActions>
    </Dialog>
  );
}
