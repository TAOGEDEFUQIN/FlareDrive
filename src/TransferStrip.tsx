import { Box, ButtonBase, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import {
  CloudDownload as CloudDownloadIcon,
  CloudDone as CloudDoneIcon,
  CloudUpload as CloudUploadIcon,
  Close as CloseIcon,
  Pause as PauseIcon,
  PlayArrow as PlayArrowIcon,
} from "@mui/icons-material";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  TransferTask,
  useTransferActions,
  useTransferQueue,
} from "./app/transferQueue";
import { humanReadableSize } from "./app/utils";

export function summarize(tasks: TransferTask[]) {
  const active = tasks.filter((task) =>
    ["pending", "in-progress", "paused"].includes(task.status)
  );
  const total = active.reduce((sum, task) => sum + task.total, 0);
  const loaded = active.reduce(
    (sum, task) => sum + Math.min(task.loaded, task.total),
    0
  );
  const percent = total > 0 ? Math.min(100, (loaded / total) * 100) : 0;
  return { active, count: active.length, total, loaded, percent };
}

/** 用采样差值估计当前总速度 */
function useAggregateSpeed(tasks: TransferTask[]) {
  const samples = useRef({ at: 0, loaded: 0, speed: 0 });
  const { loaded, count } = useMemo(() => {
    const active = tasks.filter((task) => task.status === "in-progress");
    return {
      loaded: active.reduce(
        (sum, task) => sum + Math.min(task.loaded, task.total),
        0
      ),
      count: active.length,
    };
  }, [tasks]);

  const now = performance.now();
  const sample = samples.current;
  if (!sample.at) {
    sample.at = now;
    sample.loaded = loaded;
  } else {
    const dt = (now - sample.at) / 1000;
    const delta = loaded - sample.loaded;
    const instant = dt > 0.4 && delta > 0 ? delta / dt : 0;
    if (instant > 0) sample.speed = sample.speed * 0.65 + instant * 0.35;
    else if (count === 0) sample.speed = 0;
    sample.at = now;
    sample.loaded = loaded;
  }
  return sample.speed;
}

const shimmerKeyframes = {
  "@keyframes fdShimmer": {
    "0%": { transform: "translateX(-100%)" },
    "100%": { transform: "translateX(320%)" },
  },
  "@keyframes fdPulse": {
    "0%,100%": { opacity: 1, transform: "scale(1)" },
    "50%": { opacity: 0.45, transform: "scale(0.82)" },
  },
};

export default function TransferStrip({ onOpen }: { onOpen: () => void }) {
  const tasks = useTransferQueue();
  const { pause, resume, cancel } = useTransferActions();
  const { active, count, percent } = summarize(tasks);
  const speed = useAggregateSpeed(tasks);
  const [flash, setFlash] = useState<"upload" | "download" | null>(null);
  const hadActive = useRef(false);
  const lastKind = useRef<"upload" | "download">("upload");

  const running = active.find((task) => task.status === "in-progress");
  // 进度条右侧按钮作用于“当前这一个”：正在跑的 > 暂停的 > 排队的
  const current =
    running ??
    active.find((task) => task.status === "paused") ??
    active.find((task) => task.status === "pending") ??
    active[0];

  useEffect(() => {
    if (count > 0) {
      hadActive.current = true;
      if (running) lastKind.current = running.type;
      return;
    }
    if (!hadActive.current) return;
    hadActive.current = false;
    // 失败或手动停止的任务不算“完成”，不要弹成功提示
    const interrupted = tasks.some(
      (task) => task.status === "failed" || task.status === "canceled"
    );
    if (interrupted) return;
    setFlash(lastKind.current);
    const timer = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(timer);
  }, [count, running, tasks]);

  if (!count && !flash) return null;

  const done = !count && flash;
  // 只有“真的在传、但速度很低”时才显示跑马灯光效；正常速度就是普通读条
  const transferring = active.some((task) => task.status === "in-progress");
  const slow = transferring && speed < 250 * 1024;
  const kind = running?.type ?? active[0]?.type ?? "upload";
  const Icon =
    done || (!count && flash === "download")
      ? done
        ? CloudDoneIcon
        : CloudDownloadIcon
      : kind === "download"
      ? CloudDownloadIcon
      : CloudUploadIcon;

  const label = done
    ? flash === "download"
      ? "下载完成"
      : "上传完成"
    : running
    ? `${running.type === "download" ? "正在下载" : "正在上传"} ${running.name}${
        count > 1 ? `（还有 ${count - 1} 个排队）` : ""
      }`
    : active.length > 0 && active.every((task) => task.status === "paused")
    ? `已暂停 · ${count} 个任务（点击继续）`
    : `等待中 · ${count} 个任务`;

  const detail = done
    ? "已保存到网盘"
    : `${percent.toFixed(0)}%${
        speed > 1024 * 1024 ? ` · ${humanReadableSize(speed)}/s` : ""
      }`;

  return (
    <ButtonBase
      onClick={onOpen}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.2,
        textAlign: "left",
        margin: "0 18px 10px",
        width: "calc(100% - 36px)",
        padding: "8px 14px 10px",
        borderRadius: "14px",
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(24,27,45,0.78)"
            : "rgba(255,255,255,0.82)",
        border: "1px solid",
        borderColor: done
          ? "rgba(34,197,94,0.45)"
          : (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.09)"
                : "rgba(255,255,255,0.95)",
        boxShadow: "0 18px 40px -34px rgba(18,22,45,0.6)",
        backdropFilter: "blur(14px)",
        ...shimmerKeyframes,
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 30,
          height: 30,
          borderRadius: "50%",
          flexShrink: 0,
          color: done ? "#22c55e" : "primary.main",
          backgroundColor: done
            ? "rgba(34,197,94,0.14)"
            : "rgba(99,102,241,0.14)",
          animation: done ? "none" : "fdPulse 1.6s ease-in-out infinite",
        }}
      >
        <Icon sx={{ fontSize: 18 }} />
      </Box>

      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography
            sx={{
              fontSize: 12.5,
              fontWeight: 600,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {label}
          </Typography>
          <Typography
            sx={{
              fontSize: 11.5,
              color: done ? "success.main" : "text.secondary",
              marginLeft: "auto",
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {detail}
          </Typography>
        </Box>

        <Stack direction="row" alignItems="center" spacing={0.6} sx={{ marginTop: "6px" }}>
          <Box
            sx={{
              position: "relative",
              flexGrow: 1,
              height: 6,
              borderRadius: 3,
              overflow: "hidden",
              backgroundColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.09)"
                  : "rgba(99,102,241,0.12)",
            }}
          >
            <Box
              sx={{
                height: "100%",
                width: `${done ? 100 : Math.max(percent, 2)}%`,
                borderRadius: 3,
                backgroundImage: done
                  ? "linear-gradient(90deg,#22c55e,#4ade80)"
                  : "linear-gradient(90deg,#6366f1,#8b5cf6,#a855f7)",
                transition: "width .35s ease-out",
              }}
            />
            {!done && slow && <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  width: "40%",
                  background:
                    "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.65) 50%, rgba(255,255,255,0) 100%)",
                  animation: "fdShimmer 1.5s linear infinite",
                }}
              />}
          </Box>
          {!done && current && (
            <>
              {(current.status === "in-progress" || current.status === "pending") &&
                current.type === "upload" && (
                  <Tooltip title="暂停（可续传）">
                    <IconButton
                      size="small"
                      sx={{ p: 0.3 }}
                      onClick={(event) => {
                        event.stopPropagation();
                        pause(current.id);
                      }}
                    >
                      <PauseIcon sx={{ fontSize: 17 }} />
                    </IconButton>
                  </Tooltip>
                )}
              {(current.status === "paused" || current.status === "failed") && (
                <Tooltip title="继续">
                  <IconButton
                    size="small"
                    sx={{ p: 0.3 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      resume(current.id);
                    }}
                  >
                    <PlayArrowIcon sx={{ fontSize: 17 }} />
                  </IconButton>
                </Tooltip>
              )}
              {current.status !== "canceled" && (
                <Tooltip title="停止当前任务">
                  <IconButton
                    size="small"
                    sx={{ p: 0.3 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      cancel(current.id);
                    }}
                  >
                    <CloseIcon sx={{ fontSize: 17 }} />
                  </IconButton>
                </Tooltip>
              )}
            </>
          )}
        </Stack>
      </Box>

      <Typography
        sx={{
          fontSize: 11,
          color: "text.secondary",
          flexShrink: 0,
          alignSelf: "center",
        }}
      >
        点击展开
      </Typography>
    </ButtonBase>
  );
}
