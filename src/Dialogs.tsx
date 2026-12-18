import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import {
  Folder as FolderIcon,
  Home as HomeIcon,
} from "@mui/icons-material";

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

export interface FolderOption {
  key: string;
  label: string;
  depth: number;
}

export function MoveFolderDialog({
  open,
  itemName,
  folders,
  currentDir,
  loading = false,
  busy = false,
  onClose,
  onPick,
}: {
  open: boolean;
  itemName?: string;
  folders: FolderOption[];
  currentDir: string;
  loading?: boolean;
  busy?: boolean;
  onClose: () => void;
  onPick: (dirKey: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (open) setSelected(null);
  }, [open]);

  const disabled = selected === null || selected === currentDir || busy;

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>移动到…</DialogTitle>
      <DialogContent sx={{ paddingTop: "4px !important" }}>
        {itemName && (
          <Typography variant="body2" color="text.secondary" sx={{ marginBottom: 1 }}>
            将「{itemName}」移动到：
          </Typography>
        )}
        {loading ? (
          <Box display="flex" justifyContent="center" paddingY={3}>
            <CircularProgress size={22} />
          </Box>
        ) : (
          <List dense sx={{ maxHeight: 320, overflowY: "auto" }}>
            <ListItemButton
              selected={selected === ""}
              onClick={() => setSelected("")}
              sx={{ borderRadius: 1 }}
            >
              <ListItemIcon sx={{ minWidth: 32 }}>
                <HomeIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="根目录" />
            </ListItemButton>
            {folders.map((folder) => (
              <ListItemButton
                key={folder.key}
                selected={selected === folder.key}
                disabled={folder.key === currentDir}
                onClick={() => setSelected(folder.key)}
                sx={{ borderRadius: 1, paddingLeft: `${16 + folder.depth * 16}px` }}
              >
                <ListItemIcon sx={{ minWidth: 32 }}>
                  <FolderIcon fontSize="small" sx={{ color: "warning.main" }} />
                </ListItemIcon>
                <ListItemText
                  primary={folder.label}
                  secondary={folder.key === currentDir ? "当前所在位置" : undefined}
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions sx={{ padding: "8px 20px 16px" }}>
        <Button onClick={onClose} color="inherit" disabled={busy}>
          取消
        </Button>
        <Button
          variant="contained"
          disabled={disabled}
          onClick={() => selected !== null && onPick(selected)}
          startIcon={busy ? <CircularProgress size={15} color="inherit" /> : undefined}
        >
          {busy ? "移动中…" : "移动到这里"}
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
  secondaryText,
  secondaryHint,
  onSecondary,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmText?: string;
  danger?: boolean;
  busy?: boolean;
  /** 第二个动作，比如「彻底删除」：不进回收站，直接删掉 */
  secondaryText?: string;
  secondaryHint?: string;
  onSecondary?: () => void;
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
          {secondaryHint && (
            <DialogContentText
              component="div"
              sx={{
                marginTop: 1.25,
                fontSize: 12,
                color: "text.secondary",
                whiteSpace: "pre-wrap",
              }}
            >
              {secondaryHint}
            </DialogContentText>
          )}
        </DialogContent>
      )}
      <DialogActions sx={{ padding: "8px 20px 16px", flexWrap: "wrap", gap: 0.5 }}>
        <Button onClick={onClose} color="inherit" disabled={busy}>
          取消
        </Button>
        {secondaryText && onSecondary && (
          <Button
            onClick={onSecondary}
            color="error"
            variant="outlined"
            disabled={busy}
            sx={{ borderColor: "rgba(239,68,68,0.42)" }}
          >
            {secondaryText}
          </Button>
        )}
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
