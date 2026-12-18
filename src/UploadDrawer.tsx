import React, { useCallback, useEffect, useState } from "react";

import { Box, ButtonBase, Typography } from "@mui/material";
import {
  CloudDownload as CloudDownloadIcon,
  CloudUpload as CloudUploadIcon,
  DriveFolderUploadOutlined as FolderUploadIcon,
  ExpandLessRounded as ExpandLessIcon,
  ExpandMoreRounded as ExpandMoreIcon,
  Image as ImageIcon,
  Upload as UploadIcon,
} from "@mui/icons-material";
import { useTransferQueue, useUploadEnqueue } from "./app/transferQueue";
import { readPickedFolder, uploadDroppedTree } from "./app/folderUpload";
import { summarize } from "./TransferStrip";

/* 左下角这一块固定钉着：展开就是上传入口本身，收起只剩一个小胶囊 */
const ANIM = {
  "@keyframes fdDockIn": {
    "0%": { opacity: 0, transform: "translateY(16px) scale(.97)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdDockOut": {
    "0%": { opacity: 1, transform: "none" },
    "100%": { opacity: 0, transform: "translateX(-110%)" },
  },
  "@keyframes fdDockPanelIn": {
    "0%": { opacity: 0, transform: "translateY(16px) scale(.96)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdDockPanelOut": {
    "0%": { opacity: 1, transform: "none" },
    "100%": { opacity: 0, transform: "translateY(14px) scale(.97)" },
  },
  "@keyframes fdDockPulse": {
    "0%,100%": { opacity: 1 },
    "50%": { opacity: 0.35 },
  },
};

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
        padding: "7px 8px",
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
          width: 28,
          height: 28,
          flexShrink: 0,
          borderRadius: "9px",
          display: "grid",
          placeItems: "center",
          color: "primary.main",
          backgroundColor: "rgba(99,102,241,0.12)",
          "& svg": { fontSize: 17 },
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Typography
          sx={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.25 }}
        >
          {title}
        </Typography>
        {hint && (
          <Typography
            sx={{ fontSize: 10, color: "text.secondary", lineHeight: 1.3 }}
          >
            {hint}
          </Typography>
        )}
      </Box>
      {badge && (
        <Box
          sx={{
            flexShrink: 0,
            fontSize: 10,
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

export default function UploadDock({
  open = true,
  setOpen,
  cwd,
  onUpload,
  inline = false,
}: {
  open?: boolean;
  setOpen?: (open: boolean) => void;
  cwd: string;
  onUpload: () => void;
  /** inline：直接嵌在左栏里，跟着栏一起收放，没有自己的收起按钮 */
  inline?: boolean;
}) {
  const uploadEnqueue = useUploadEnqueue();
  const tasks = useTransferQueue();
  const { count, percent, active } = summarize(tasks);
  const running = active.find((task) => task.status === "in-progress");

  // 收起来先把子项依次撤出，再真正收起，不要硬切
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
    }, 380);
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
      await uploadDroppedTree(tree, cwd, uploadEnqueue);
      onUpload();
    };
    input.click();
  }, [cwd, onUpload, uploadEnqueue]);

  const pickFiles = useCallback(
    (accept: string) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.multiple = true;
      input.onchange = async () => {
        if (!input.files) return;
        const files = Array.from(input.files);
        uploadEnqueue(...files.map((file) => ({ file, basedir: cwd })));
        onUpload();
      };
      input.click();
    },
    [cwd, onUpload, uploadEnqueue]
  );

  const rows = [
    {
      key: "file",
      icon: <UploadIcon />,
      title: "上传文件",
      hint: "任意格式，可多选",
      onClick: () => pickFiles("*/*"),
    },
    {
      key: "image",
      icon: <ImageIcon />,
      title: "图片 / 视频",
      hint: "从相册里挑",
      onClick: () => pickFiles("image/*,video/*"),
    },
    {
      key: "folder",
      icon: <FolderUploadIcon />,
      title: "上传文件夹",
      hint: "保留里面的层级",
      onClick: handleFolderUpload,
    },
  ];

  const total = rows.length + 1; // 末尾还有一行「传输任务」
  const shown = inline || visible;

  const panel = (
    <Box
      sx={{
        width: "100%",
        padding: "7px",
        borderRadius: inline ? "20px" : "18px",
        backgroundColor: (theme) =>
          inline
            ? theme.palette.mode === "dark"
              ? "rgba(20,23,40,0.72)"
              : "rgba(255,255,255,0.72)"
            : theme.palette.mode === "dark"
            ? "rgba(22,25,42,0.9)"
            : "rgba(255,255,255,0.92)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.07)"
            : "rgba(255,255,255,0.9)",
        boxShadow: "0 18px 40px -34px rgba(18,22,45,0.7)",
        backdropFilter: "blur(18px) saturate(160%)",
        animation: inline
          ? "fdGreetIn .62s cubic-bezier(.16,.9,.3,1) .18s both"
          : closing
          ? "fdDockPanelOut .16s ease-in both"
          : "fdDockPanelIn .32s cubic-bezier(.16,.9,.3,1) both",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          padding: "2px 4px 4px 7px",
        }}
      >
        <Typography
          sx={{
            flexGrow: 1,
            minWidth: 0,
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: "0.2px",
            color: "text.secondary",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          上传到「{cwd || "根目录"}」
        </Typography>
        {!inline && (
          <ButtonBase
            onClick={() => setOpen?.(false)}
            aria-label="收起上传"
            sx={{
              flexShrink: 0,
              width: 22,
              height: 22,
              borderRadius: "7px",
              color: "text.secondary",
              "&:hover": { color: "primary.main" },
              "& svg": { fontSize: 16 },
            }}
          >
            <ExpandMoreIcon />
          </ButtonBase>
        )}
      </Box>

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
          margin: "5px 6px",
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
            ? `${
                running
                  ? running.type === "download"
                    ? "正在下载"
                    : "正在上传"
                  : "排队中"
              } · ${percent.toFixed(0)}%`
            : "查看进度、暂停、续传"
        }
        badge={count > 0 ? `${count}` : undefined}
        onClick={() =>
          window.dispatchEvent(new Event("flaredrive:show-progress"))
        }
      />
    </Box>
  );

  if (inline) {
    return (
      <Box data-fd="uploaddock" sx={{ width: "100%", ...ANIM }}>
        {panel}
      </Box>
    );
  }

  return (
    <Box
      data-fd="uploaddock"
      sx={{
        position: "fixed",
        left: { xs: 12, sm: 18 },
        bottom: {
          xs: "calc(76px + env(safe-area-inset-bottom))",
          sm: "calc(18px + env(safe-area-inset-bottom))",
        },
        zIndex: 1200,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        maxWidth: "calc(100vw - 24px)",
        /* 宽屏时上传已经嵌进左侧栏了，这个浮层就不用了 */
        "@media (min-width:1600px)": { display: "none" },
        /* 手机上上传挪进了左上角那页「存储 / 账号」里，底下不再挂一个 */
        "@media (max-width:719.95px)": { display: "none" },
        ...ANIM,
      }}
    >
      {shown ? (
        <Box sx={{ width: { xs: "min(224px, calc(100vw - 96px))", sm: 224 } }}>
          {panel}
        </Box>
      ) : (
        <ButtonBase
          onClick={() => setOpen?.(true)}
          aria-label="展开上传"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            padding: "6px 10px 6px 8px",
            borderRadius: 999,
            color: "text.primary",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(22,25,42,0.9)"
                : "rgba(255,255,255,0.92)",
            border: "1px solid",
            borderColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.08)"
                : "rgba(255,255,255,0.95)",
            boxShadow: "0 20px 44px -30px rgba(18,22,45,0.8)",
            backdropFilter: "blur(20px) saturate(160%)",
            animation: "fdDockPanelIn .3s cubic-bezier(.16,.9,.3,1) both",
            "&:hover": { color: "primary.main" },
          }}
        >
          <Box
            sx={{
              width: 26,
              height: 26,
              borderRadius: "9px",
              display: "grid",
              placeItems: "center",
              color: "#fff",
              background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
              boxShadow: "0 10px 20px -14px rgba(99,102,241,0.95)",
              animation: count > 0 ? "fdDockPulse 1.8s ease-in-out infinite" : "none",
              "& svg": { fontSize: 16 },
            }}
          >
            {count > 0 ? (
              <Typography
                component="span"
                sx={{
                  fontSize: 9.5,
                  fontWeight: 800,
                  lineHeight: 1,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {percent.toFixed(0)}%
              </Typography>
            ) : (
              <UploadIcon />
            )}
          </Box>
          <Typography sx={{ fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>
            上传
          </Typography>
          <ExpandLessIcon sx={{ fontSize: 15, color: "text.secondary" }} />
        </ButtonBase>
      )}
    </Box>
  );
}
