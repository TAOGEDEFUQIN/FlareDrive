import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Close as CloseIcon,
  DeleteSweep as DeleteSweepIcon,
  Refresh as RefreshIcon,
} from "@mui/icons-material";
import { getCred } from "./app/auth";

interface IncompleteUpload {
  key: string;
  uploadId: string;
  initiated: string;
}

function formatTime(value: string) {
  if (!value) return "未知时间";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CleanupDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [configured, setConfigured] = useState(true);
  const [uploads, setUploads] = useState<IncompleteUpload[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const call = useCallback(
    async (payload: Record<string, string>) => {
      const cred = getCred();
      const response = await fetch("/api/r2-multipart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, password: cred?.p ?? "" }),
      });
      const data: any = await response.json();
      if (!response.ok) {
        throw new Error(data?.error ?? `请求失败（HTTP ${response.status}）`);
      }
      return data;
    },
    []
  );

  const scan = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      let cleaned = 0;
      try {
        const sweep = await call({ action: "sweep", hours: "24" });
        cleaned = Number(sweep?.cleaned ?? 0);
      } catch (err) {
        /* 自动清理失败不阻断手动扫描 */
      }
      const data = await call({ action: "list" });
      setConfigured(data.configured !== false);
      setUploads((data.uploads ?? []) as IncompleteUpload[]);
      if (data.error) setError(String(data.error));
      if (cleaned > 0) setNotice(`已自动清理 ${cleaned} 条超过 1 天的残留分片`);
    } catch (err: any) {
      setError(String(err?.message ?? err));
    } finally {
      setLoading(false);
    }
  }, [call]);

  useEffect(() => {
    if (open) scan();
  }, [open, scan]);

  const abortOne = async (item: IncompleteUpload) => {
    setWorking(item.uploadId);
    setError("");
    try {
      await call({ action: "abort", key: item.key, uploadId: item.uploadId });
      setUploads((list) =>
        list.filter((entry) => entry.uploadId !== item.uploadId)
      );
      setNotice(`已清理：${item.key}`);
    } catch (err: any) {
      setError(String(err?.message ?? err));
    } finally {
      setWorking(null);
    }
  };

  const abortAll = async () => {
    setWorking("__all__");
    setError("");
    let done = 0;
    for (const item of uploads) {
      try {
        await call({ action: "abort", key: item.key, uploadId: item.uploadId });
        done += 1;
        setUploads((list) =>
          list.filter((entry) => entry.uploadId !== item.uploadId)
        );
      } catch (err: any) {
        setError(String(err?.message ?? err));
      }
    }
    setWorking(null);
    setNotice(done > 0 ? `已清理 ${done} 条残留分片` : "没有可清理的条目");
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ paddingRight: 6, fontSize: 18 }}>
        清理残留分片
        <IconButton
          onClick={onClose}
          aria-label="关闭"
          sx={{ position: "absolute", right: 12, top: 10 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          放弃或中断的上传会在存储里留下一段「未完成分片」：文件列表里看不到，但会占空间。
          这里可以把它们一次性清掉，不影响任何正常文件。每次打开这张面板，超过 1 天的残留会自动清理。
        </Typography>

        {!configured && (
          <Alert severity="info" sx={{ mb: 1.5 }}>
            还没有配置 R2 管理凭据，暂时无法扫描。把 R2 的 API 令牌告诉我即可开启。
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 1.5 }}>
            {error}
          </Alert>
        )}

        {notice && (
          <Alert severity="success" sx={{ mb: 1.5 }}>
            {notice}
          </Alert>
        )}

        {loading ? (
          <Stack alignItems="center" sx={{ py: 4 }}>
            <CircularProgress size={26} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              正在扫描…
            </Typography>
          </Stack>
        ) : uploads.length === 0 ? (
          <Box
            sx={{
              py: 4,
              textAlign: "center",
              borderRadius: 3,
              border: "1px dashed",
              borderColor: "divider",
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {configured ? "没有残留分片，很干净" : "等待配置后扫描"}
            </Typography>
          </Box>
        ) : (
          <Stack spacing={1}>
            {uploads.map((item) => (
              <Stack
                key={item.uploadId}
                direction="row"
                alignItems="center"
                spacing={1}
                sx={{
                  padding: "8px 12px",
                  borderRadius: 2.5,
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Tooltip title={item.key}>
                    <Typography
                      sx={{
                        fontSize: 13,
                        fontWeight: 600,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.key}
                    </Typography>
                  </Tooltip>
                  <Typography
                    sx={{ fontSize: 11.5, color: "text.secondary" }}
                  >
                    发起于 {formatTime(item.initiated)}
                  </Typography>
                </Box>
                <Chip
                  label="未完成"
                  size="small"
                  sx={{ height: 20, fontSize: 11 }}
                />
                <Button
                  size="small"
                  color="error"
                  disabled={Boolean(working)}
                  onClick={() => abortOne(item)}
                  sx={{ minWidth: 0, fontSize: 12.5 }}
                >
                  {working === item.uploadId ? "清理中…" : "清理"}
                </Button>
              </Stack>
            ))}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ padding: "10px 18px", gap: 1 }}>
        <Button
          onClick={scan}
          startIcon={<RefreshIcon />}
          disabled={loading || Boolean(working)}
          sx={{ fontSize: 13 }}
        >
          重新扫描
        </Button>
        <Box sx={{ flexGrow: 1 }} />
        {uploads.length > 0 && (
          <>
            <Divider orientation="vertical" flexItem />
            <Button
              color="error"
              variant="contained"
              disableElevation
              startIcon={<DeleteSweepIcon />}
              onClick={abortAll}
              disabled={Boolean(working)}
              sx={{ fontSize: 13 }}
            >
              {working === "__all__" ? "清理中…" : `全部清理（${uploads.length}）`}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default CleanupDialog;
