import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";

export function NameDialog({
  open,
  title,
  label = "名称",
  defaultValue = "",
  confirmText = "确定",
  busy = false,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  label?: string;
  defaultValue?: string;
  confirmText?: string;
  busy?: boolean;
  onClose: () => void;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    if (open) setValue(defaultValue);
  }, [open, defaultValue]);

  const submit = () => {
    if (busy) return;
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          size="small"
          label={label}
          value={value}
          disabled={busy}
          sx={{ marginTop: 1 }}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
        {busy && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", marginTop: 1.5 }}
          >
            正在提交到服务器，文件较大时可能需要 1 分钟左右，请不要关闭页面。
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ padding: "8px 20px 16px" }}>
        <Button onClick={onClose} color="inherit" disabled={busy}>
          取消
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={!value.trim() || busy}
          startIcon={
            busy ? <CircularProgress size={15} color="inherit" /> : undefined
          }
        >
          {busy ? "处理中…" : confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmText = "确定",
  danger = false,
  busy = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmText?: string;
  danger?: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      {description && (
        <DialogContent>
          <DialogContentText
            component="div"
            sx={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}
          >
            {description}
          </DialogContentText>
        </DialogContent>
      )}
      <DialogActions sx={{ padding: "8px 20px 16px" }}>
        <Button onClick={onClose} color="inherit" disabled={busy}>
          取消
        </Button>
        <Button
          variant="contained"
          color={danger ? "error" : "primary"}
          onClick={onConfirm}
          disabled={busy}
          startIcon={
            busy ? <CircularProgress size={15} color="inherit" /> : undefined
          }
        >
          {busy ? "处理中…" : confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
