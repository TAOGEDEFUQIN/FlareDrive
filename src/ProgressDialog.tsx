import {
  Alert,
  Box,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from "@mui/material";
import { useRef, useMemo, useState } from "react";
import { TransferTask, useTransferQueue } from "./app/transferQueue";
import { humanReadableSize } from "./app/utils";
import { uploadTuning, downloadTuning } from "./app/transfer";
import {
  CheckCircleOutline as CheckCircleOutlineIcon,
  ErrorOutline as ErrorOutlineIcon,
} from "@mui/icons-material";

interface Sample {
  at: number;
  loaded: number;
  speed: number;
}

function useSpeed(task: TransferTask) {
  const samples = useRef<Record<string, Sample>>({});
  const key = `${task.name}:${task.total}`;
  const now = performance.now();
  const prev = samples.current[key];
  let speed = 0;
  if (prev) {
    const dt = (now - prev.at) / 1000;
    const delta = task.loaded - prev.loaded;
    const instant = dt > 0.15 && delta > 0 ? delta / dt : 0;
    speed = instant > 0 ? prev.speed * 0.7 + instant * 0.3 : prev.speed;
  }
  samples.current[key] = { at: now, loaded: task.loaded, speed };
  return speed;
}

function TaskRow({ task }: { task: TransferTask }) {
  const speed = useSpeed(task);
  const percent =
    task.total > 0 ? Math.min(100, (task.loaded / task.total) * 100) : 0;
  const remaining =
    speed > 1 && task.status === "in-progress"
      ? (task.total - task.loaded) / speed
      : 0;

  const secondary =
    task.status === "in-progress"
      ? task.loaded >= task.total
        ? "所有分片已传到服务器，正在合并成完整文件…（大文件约需数十秒）"
        : `${humanReadableSize(task.loaded)} / ${humanReadableSize(
            task.total
          )} · ${percent.toFixed(0)}% · ${humanReadableSize(speed)}/s${
            remaining > 1 ? ` · 剩余约 ${Math.ceil(remaining / 60)} 分钟` : ""
          }`
      : task.status === "completed"
      ? `${humanReadableSize(task.total)} · 已完成`
      : task.status === "failed"
      ? `失败：${String(task.error?.message ?? "未知错误")}`
      : `${humanReadableSize(task.total)} · 排队中`;

  return (
    <Box sx={{ width: "100%" }}>
      <ListItem sx={{ pb: 0.5 }}>
        <ListItemText
          primary={task.name}
          secondary={secondary}
          primaryTypographyProps={{
            noWrap: true,
            fontWeight: 600,
            fontSize: 14,
          }}
          secondaryTypographyProps={{ fontSize: 12 }}
        />
        {task.status === "failed" ? (
          <Tooltip title={String(task.error?.message ?? "上传失败")}>
            <ErrorOutlineIcon color="error" />
          </Tooltip>
        ) : task.status === "completed" ? (
          <CheckCircleOutlineIcon color="success" />
        ) : task.status === "in-progress" ? (
          <CircularProgress
            variant="determinate"
            size={26}
            value={percent}
            thickness={5}
          />
        ) : null}
      </ListItem>
      {task.status === "in-progress" && (
        <LinearProgress
          variant="determinate"
          value={percent}
          sx={{ mx: 2, mb: 1.2, height: 6, borderRadius: 3 }}
        />
      )}
    </Box>
  );
}

function ProgressDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState(1);
  const transferQueue: TransferTask[] = useTransferQueue();
  const { partMB, concurrency } = uploadTuning();
  const { concurrency: dlConcurrency } = downloadTuning();

  const tasks = useMemo(() => {
    const taskType = tab === 0 ? "download" : "upload";
    return Object.values(transferQueue).filter(
      (task) => task.type === taskType
    );
  }, [tab, transferQueue]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>传输任务</DialogTitle>
      <Tabs
        value={tab}
        onChange={(_, newTab) => setTab(newTab)}
        sx={{ "& .MuiTab-root": { flexBasis: "50%" } }}
      >
        <Tab label="下载" />
        <Tab label="上传" />
      </Tabs>
      {tasks.length === 0 ? (
        <DialogContent>
          <Typography textAlign="center" color="text.secondary">
            暂无任务
          </Typography>
        </DialogContent>
      ) : (
        <DialogContent sx={{ padding: 0 }}>
          <List>
            {tasks.map((task) => (
              <TaskRow key={`${task.remoteKey}-${task.total}`} task={task} />
            ))}
          </List>
        </DialogContent>
      )}
      <Box sx={{ px: 3, pb: 2 }}>
        <Alert severity="info" icon={false} sx={{ py: 0.2 }}>
          <Typography variant="caption">
            上传：{partMB} MB × {concurrency} 并发；下载：{dlConcurrency} 路并行。
            仍嫌慢可在控制台执行{" "}
            <code>localStorage.setItem("flaredrive.concurrency","24")</code>{" "}
            后刷新（并发不是越大越好，超过线路带宽后会变慢）。
          </Typography>
        </Alert>
      </Box>
    </Dialog>
  );
}

export default ProgressDialog;
