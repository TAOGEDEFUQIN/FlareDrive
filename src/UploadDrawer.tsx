import React, { forwardRef, useCallback, useEffect, useMemo, useState } from "react";

import { Box, ButtonBase, Fab, Typography } from "@mui/material";
import {
  Camera as CameraIcon,
  CloudDone as CloudDoneIcon,
  CloudDownload as CloudDownloadIcon,
  CloudUpload as CloudUploadIcon,
  CreateNewFolder as CreateNewFolderIcon,
  DriveFolderUploadOutlined as FolderUploadIcon,
  Image as ImageIcon,
  Upload as UploadIcon,
} from "@mui/icons-material";
import { useTransferQueue, useUploadEnqueue } from "./app/transferQueue";
import { useDragSpot, useSpot, wasDragged } from "./app/float";
import { readPickedFolder, uploadDroppedTree } from "./app/folderUpload";
import { summarize } from "./TransferStrip";

/* 右下角这一颗既当上传入口，也当传输状态指示灯：
   环形进度、跑马灯、脉冲和角标都是原来工具栏那颗传输按钮的效果搬过来的 */
const FAB_ANIM = {
  "@keyframes fdFabSpin": {
    "0%": { transform: "rotate(0deg)" },
    "100%": { transform: "rotate(360deg)" },
  },
  "@keyframes fdFabPulse": {
    "0%,100%": { opacity: 0.55, transform: "scale(1)" },
    "50%": { opacity: 0.18, transform: "scale(1.14)" },
  },
  "@keyframes fdDockIn": {
    "0%": { opacity: 0, transform: "translateY(16px) scale(.97)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdDockOut": {
    "0%": { opacity: 1, transform: "none" },
    "100%": { opacity: 0, transform: "translateX(120%)" },
  },
  "@keyframes fdDockPanelIn": {
    "0%": { opacity: 0, transform: "translateY(18px) scale(.96)" },
    "100%": { opacity: 1, transform: "none" },
  },
};

const FAB_POS = {
  right: 20,
  bottom: { xs: "calc(82px + env(safe-area-inset-bottom))", sm: 22 },
} as const;

export const UploadFab = forwardRef<HTMLButtonElement, { onClick: () => void }>(
  function ({ onClick }, ref) {
    const tasks = useTransferQueue();
    const { count, percent, active } = summarize(tasks);
    const running = active.find((task) => task.status === "in-progress");
    const kind = running?.type ?? active[0]?.type ?? "upload";

    // 按钮可以拖到任意角落：位置记在本地，下次打开还在原处
    const drag = useDragSpot("upload", (size) => {
      const mobile = window.innerWidth < 600;
      return {
        x: window.innerWidth - 20 - size.w,
        y:
          window.innerHeight -
          (mobile ? 82 + 14 : 22) -
          size.h,
      };
    });

    // 全部传完的那 2.6 秒里闪一下绿勾，和上面的读条保持一致
    const [done, setDone] = useState<"upload" | "download" | null>(null);
    const [hadActive, setHadActive] = useState(false);
    useEffect(() => {
      if (count > 0) {
        setHadActive(true);
        setDone(null);
        return;
      }
      if (!hadActive) return;
      setHadActive(false);
      const interrupted = tasks.some(
        (task) => task.status === "failed" || task.status === "canceled"
      );
      if (interrupted) return;
      setDone(kind);
      const timer = setTimeout(() => setDone(null), 2600);
      return () => clearTimeout(timer);
    }, [count, hadActive, kind, tasks]);

    const C = 2 * Math.PI * 34;
    const showRing = count > 0 || Boolean(done);
    const ringPercent = done ? 100 : percent;
    const ringColor = done ? "#22c55e" : "#a78bfa";

    return (
      <Box
        ref={drag.ref}
        {...drag.bind}
        sx={{
          position: "fixed",
          left: drag.spot ? `${drag.spot.x}px` : undefined,
          top: drag.spot ? `${drag.spot.y}px` : undefined,
          right: drag.spot ? undefined : FAB_POS.right,
          bottom: drag.spot ? undefined : FAB_POS.bottom,
          opacity: drag.spot ? 1 : 0,
          zIndex: 1200,
          width: 76,
          height: 76,
          display: "grid",
          placeItems: "center",
          touchAction: "none",
          ...FAB_ANIM,
        }}
      >
        {showRing && (
          <Box
            component="svg"
            viewBox="0 0 76 76"
            sx={{
              position: "absolute",
              inset: 0,
              transform: "rotate(-90deg)",
              pointerEvents: "none",
            }}
          >
            <circle
              cx="38"
              cy="38"
              r="34"
              fill="none"
              stroke={done ? "rgba(34,197,94,0.22)" : "rgba(139,92,246,0.24)"}
              strokeWidth="3"
            />
            <circle
              cx="38"
              cy="38"
              r="34"
              fill="none"
              stroke={ringColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - Math.min(100, Math.max(0, ringPercent)) / 100)}
              style={{ transition: "stroke-dashoffset .45s ease-out, stroke .3s" }}
            />
            {running && (
              <g
                style={{
                  transformOrigin: "38px 38px",
                  animation: "fdFabSpin 1.7s linear infinite",
                }}
              >
                <circle
                  cx="38"
                  cy="38"
                  r="34"
                  fill="none"
                  stroke="rgba(255,255,255,0.75)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="18 196"
                />
              </g>
            )}
          </Box>
        )}

        {running && (
          <Box
            sx={{
              position: "absolute",
              inset: 6,
              borderRadius: "50%",
              boxShadow: "0 0 0 10px rgba(139,92,246,0.28)",
              animation: "fdFabPulse 1.8s ease-in-out infinite",
              pointerEvents: "none",
            }}
          />
        )}

        <Fab
          ref={ref}
          aria-label={count > 0 ? `传输中 ${percent.toFixed(0)}%` : "上传与传输"}
          variant="circular"
          size="large"
          onClick={() => {
            if (wasDragged(drag.moved)) return;
            onClick();
          }}
          sx={{
            width: 62,
            height: 62,
            position: "relative",
            color: "#fff",
            background: done
              ? "linear-gradient(135deg,#16a34a 0%,#22c55e 60%,#4ade80 100%)"
              : "linear-gradient(135deg, #6366f1 0%, #8b5cf6 60%, #a855f7 100%)",
            boxShadow:
              "0 18px 34px -12px rgba(99,102,241,0.75), inset 0 1px 0 rgba(255,255,255,0.35)",
            transition: "transform .18s ease, box-shadow .18s ease",
            "&:hover": {
              transform: "translateY(-2px) scale(1.03)",
              boxShadow:
                "0 22px 40px -12px rgba(139,92,246,0.85), inset 0 1px 0 rgba(255,255,255,0.45)",
            },
          }}
        >
          {done ? (
            <CloudDoneIcon sx={{ fontSize: 28 }} />
          ) : count > 0 ? (
            <Typography
              component="span"
              sx={{
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: "-0.3px",
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
              }}
            >
              {percent.toFixed(0)}%
            </Typography>
          ) : (
            <UploadIcon sx={{ fontSize: 28 }} />
          )}

          {count > 0 && (
            <Box
              sx={{
                position: "absolute",
                top: 2,
                right: 2,
                minWidth: 17,
                height: 17,
                padding: "0 4px",
                borderRadius: 999,
                display: "grid",
                placeItems: "center",
                fontSize: 10,
                fontWeight: 800,
                color: "#fff",
                backgroundColor: "rgba(18,22,45,0.72)",
                border: "1px solid rgba(255,255,255,0.55)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {count}
            </Box>
          )}

          {!done && count > 0 && (
            <Box
              component="span"
              sx={{
                position: "absolute",
                bottom: 9,
                fontSize: 9,
                fontWeight: 700,
                opacity: 0.82,
                letterSpacing: "0.5px",
              }}
            >
              {kind === "download" ? "下载" : "上传"}
            </Box>
          )}
        </Fab>
      </Box>
    );
  }
);

function DockRow({
  index,
  total,
  closing,
  icon,
  title,
  hint,
  badge,
  onClick,
}: {
  index: number;
  total: number;
  closing: boolean;
  icon: React.ReactNode;
  title: string;
  hint?: string;
  badge?: string;
  onClick: () => void;
}) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        gap: 1,
        padding: "8px 9px",
        borderRadius: "12px",
        textAlign: "left",
        animation: closing
          ? "fdDockOut .26s ease-in both"
          : "fdDockIn .32s cubic-bezier(.16,.9,.3,1) both",
        animationDelay: closing
          ? `${(total - 1 - index) * 30}ms`
          : `${index * 45}ms`,
        transition: "background-color .2s",
        "&:hover": {
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(139,92,246,0.16)"
              : "rgba(99,102,241,0.09)",
        },
      }}
    >
      <Box
        sx={{
          width: 30,
          height: 30,
          flexShrink: 0,
          borderRadius: "10px",
          display: "grid",
          placeItems: "center",
          color: "primary.main",
          backgroundColor: "rgba(99,102,241,0.12)",
          "& svg": { fontSize: 18 },
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Typography sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.25 }}>
          {title}
        </Typography>
        {hint && (
          <Typography
            sx={{ fontSize: 10.5, color: "text.secondary", lineHeight: 1.3 }}
          >
            {hint}
          </Typography>
        )}
      </Box>
      {badge && (
        <Box
          sx={{
            flexShrink: 0,
            fontSize: 10.5,
            fontWeight: 700,
            color: "primary.main",
            backgroundColor: "rgba(99,102,241,0.12)",
            borderRadius: 999,
            padding: "2px 7px",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {badge}
        </Box>
      )}
    </ButtonBase>
  );
}

function UploadDrawer({
  open,
  setOpen,
  cwd,
  onUpload,
  onCreateFolder,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  cwd: string;
  onUpload: () => void;
  onCreateFolder: () => void;
}) {
  const uploadEnqueue = useUploadEnqueue();
  const tasks = useTransferQueue();
  const { count, percent, active } = summarize(tasks);
  const running = active.find((task) => task.status === "in-progress");
  // 上传浮层要贴着那颗可拖动的按钮
  const fabSpot = useSpot("upload");

  // 关闭时先把子元素依次退出屏幕，再真正卸载
  const [visible, setVisible] = useState(open);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (open) {
      setVisible(true);
      setClosing(false);
      return;
    }
    if (!visible) return;
    setClosing(true);
    const timer = setTimeout(() => {
      setVisible(false);
      setClosing(false);
    }, 470);
    return () => clearTimeout(timer);
  }, [open, visible]);

  const handleFolderUpload = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
    input.onchange = async () => {
      if (!input.files || !input.files.length) return;
      const tree = readPickedFolder(Array.from(input.files));
      setOpen(false);
      await uploadDroppedTree(tree, cwd, uploadEnqueue);
      onUpload();
    };
    input.click();
  }, [cwd, onUpload, setOpen, uploadEnqueue]);

  const handleUpload = useCallback(
    (action: string) => () => {
      const input = document.createElement("input");
      input.type = "file";
      switch (action) {
        case "photo":
          input.accept = "image/*";
          input.capture = "environment";
          break;
        case "image":
          input.accept = "image/*,video/*";
          break;
        case "file":
          input.accept = "*/*";
          break;
      }
      input.multiple = true;
      input.onchange = async () => {
        if (!input.files) return;
        const files = Array.from(input.files);
        uploadEnqueue(...files.map((file) => ({ file, basedir: cwd })));
        setOpen(false);
        onUpload();
      };
      input.click();
    },
    [cwd, onUpload, setOpen, uploadEnqueue]
  );

  const takePhoto = useMemo(() => handleUpload("photo"), [handleUpload]);
  const uploadImage = useMemo(() => handleUpload("image"), [handleUpload]);
  const uploadFile = useMemo(() => handleUpload("file"), [handleUpload]);

  if (!visible) return null;

  const rows = [
    {
      key: "file",
      icon: <UploadIcon />,
      title: "上传文件",
      hint: "任意格式，可多选",
      onClick: uploadFile,
    },
    {
      key: "image",
      icon: <ImageIcon />,
      title: "图片 / 视频",
      hint: "从相册里挑",
      onClick: uploadImage,
    },
    {
      key: "folder",
      icon: <FolderUploadIcon />,
      title: "上传文件夹",
      hint: "保留里面的层级",
      onClick: handleFolderUpload,
    },
    {
      key: "photo",
      icon: <CameraIcon />,
      title: "拍照上传",
      hint: "直接调摄像头",
      onClick: takePhoto,
    },
    {
      key: "new",
      icon: <CreateNewFolderIcon />,
      title: "新建文件夹",
      hint: `建在「${cwd || "根目录"}」里`,
      onClick: () => {
        setOpen(false);
        onCreateFolder();
      },
    },
  ];

  const total = rows.length + 1; // 末尾还有一行「传输任务」

  // 浮层跟着那颗按钮走：上面放不下就翻到下面
  const spot = fabSpot ?? {
    x: window.innerWidth - 96,
    y: window.innerHeight - 100,
  };
  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  const panelW = vw < 600 ? Math.min(vw - 24, 320) : 252;
  const panelLeft = Math.min(
    Math.max(spot.x + 76 - panelW, 8),
    Math.max(8, vw - panelW - 8)
  );
  const spaceAbove = spot.y - 16;
  const above = spaceAbove > 240;

  return (
    <>
      {!closing && (
        <Box
          onClick={() => setOpen(false)}
          sx={{
            position: "fixed",
            inset: 0,
            zIndex: 1180,
            backgroundColor: "rgba(10,12,24,0.18)",
            backdropFilter: "blur(1.5px)",
            animation: "fdFadeIn .2s ease-out both",
            "@keyframes fdFadeIn": {
              "0%": { opacity: 0 },
              "100%": { opacity: 1 },
            },
          }}
        />
      )}

      <Box
        sx={{
          position: "fixed",
          left: panelLeft,
          ...(above
            ? { bottom: vh - spot.y + 10, maxHeight: Math.min(panelW * 2.6, spaceAbove) }
            : { top: spot.y + 86, maxHeight: Math.min(panelW * 2.6, vh - spot.y - 100) }),
          zIndex: 1190,
          width: panelW,
          overflowY: "auto",
          padding: "9px",
          borderRadius: "18px",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(24,27,45,0.94)"
              : "rgba(255,255,255,0.96)",
          border: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.09)"
              : "rgba(255,255,255,0.95)",
          boxShadow: "0 26px 60px -30px rgba(18,22,45,0.65)",
          backdropFilter: "blur(20px) saturate(160%)",
          ...FAB_ANIM,
          ...(closing
            ? { animation: "fdDockOut .24s ease-in both", animationDelay: `${total * 30}ms` }
            : { animation: "fdDockPanelIn .34s cubic-bezier(.16,.9,.3,1) both" }),
        }}
      >
        <Typography
          sx={{
            padding: "2px 9px 6px",
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: "0.4px",
            color: "text.secondary",
          }}
        >
          上传到「{cwd || "根目录"}」
        </Typography>

        {rows.map((row, index) => (
          <DockRow
            key={row.key}
            index={index}
            total={total}
            closing={closing}
            icon={row.icon}
            title={row.title}
            hint={row.hint}
            onClick={row.onClick}
          />
        ))}

        <Box
          sx={{
            height: 1,
            margin: "6px 6px",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.08)"
                : "rgba(18,22,45,0.08)",
          }}
        />

        <DockRow
          index={rows.length}
          total={total}
          closing={closing}
          icon={
            running?.type === "download" ? (
              <CloudDownloadIcon />
            ) : (
              <CloudUploadIcon />
            )
          }
          title="传输任务"
          hint={
            count > 0
              ? `${running ? (running.type === "download" ? "正在下载" : "正在上传") : "排队中"} · ${percent.toFixed(0)}%`
              : "查看进度、暂停、续传"
          }
          badge={count > 0 ? `${count} 个` : undefined}
          onClick={() => {
            setOpen(false);
            window.dispatchEvent(new Event("flaredrive:show-progress"));
          }}
        />
      </Box>
    </>
  );
}
export default UploadDrawer;
