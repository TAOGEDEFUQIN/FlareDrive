import React, { forwardRef, useCallback, useMemo } from "react";

import { Box, Button, Card, Drawer, Fab, Grid, Typography } from "@mui/material";
import {
  Camera as CameraIcon,
  CreateNewFolder as CreateNewFolderIcon,
  DriveFolderUploadOutlined as FolderUploadIcon,
  Image as ImageIcon,
  Upload as UploadIcon,
} from "@mui/icons-material";
import { useUploadEnqueue } from "./app/transferQueue";
import { readPickedFolder, uploadDroppedTree } from "./app/folderUpload";

function IconCaptionButton({
  icon,
  caption,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  caption: string;
  hint?: string;
  onClick?: () => void;
}) {
  return (
    <Button
      color="inherit"
      onClick={onClick}
      sx={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 0.75,
        padding: "16px 8px",
        borderRadius: "16px",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.07)"
            : "rgba(99,102,241,0.12)",
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.03)"
            : "rgba(99,102,241,0.04)",
        "&:hover": {
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(139,92,246,0.14)"
              : "rgba(99,102,241,0.1)",
          borderColor: "rgba(99,102,241,0.45)",
        },
        "& .MuiSvgIcon-root": { color: "primary.main", fontSize: 30 },
      }}
    >
      {icon}
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {caption}
      </Typography>
      {hint && (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      )}
    </Button>
  );
}

export const UploadFab = forwardRef<HTMLButtonElement, { onClick: () => void }>(
  function ({ onClick }, ref) {
    return (
      <Fab
        ref={ref}
        aria-label="上传"
        variant="circular"
        size="large"
        onClick={onClick}
        sx={{
          position: "fixed",
          right: 24,
          bottom: { xs: "calc(82px + env(safe-area-inset-bottom))", sm: 24 },
          width: 62,
          height: 62,
          color: "#fff",
          background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 60%, #a855f7 100%)",
          boxShadow:
            "0 18px 34px -12px rgba(99,102,241,0.75), inset 0 1px 0 rgba(255,255,255,0.35)",
          transition: "transform .18s ease, box-shadow .18s ease",
          "&:hover": {
            transform: "translateY(-2px) scale(1.03)",
            background:
              "linear-gradient(135deg, #6d70f5 0%, #9364f8 60%, #b06bfa 100%)",
            boxShadow:
              "0 22px 40px -12px rgba(139,92,246,0.85), inset 0 1px 0 rgba(255,255,255,0.45)",
          },
        }}
      >
        <UploadIcon sx={{ fontSize: 28 }} />
      </Fab>
    );
  }
);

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

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={() => setOpen(false)}
      PaperProps={{
        sx: {
          borderRadius: "24px 24px 0 0",
          borderTop: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.9)",
          backgroundImage: (theme) =>
            theme.palette.mode === "dark"
              ? "linear-gradient(180deg, rgba(22,25,42,0.98), rgba(13,16,32,0.98))"
              : "linear-gradient(180deg, #ffffff, #f7f8ff)",
          boxShadow: "0 -20px 60px -30px rgba(18,22,45,0.5)",
          paddingBottom: "env(safe-area-inset-bottom)",
        },
      }}
    >
      <Card
        elevation={0}
        sx={{ padding: "10px 18px 22px", backgroundColor: "transparent" }}
      >
        <Box
          sx={{
            width: 44,
            height: 4,
            borderRadius: 999,
            margin: "6px auto 14px",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.16)"
                : "rgba(18,22,45,0.14)",
          }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          上传到：{cwd || "根目录"} · 也可以直接把文件拖进页面
        </Typography>
        <Grid container spacing={1.5}>
          <Grid item xs={6} sm={3}>
            <IconCaptionButton
              icon={<CameraIcon fontSize="large" />}
              caption="拍照上传"
              hint="调用摄像头"
              onClick={takePhoto}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <IconCaptionButton
              icon={<ImageIcon fontSize="large" />}
              caption="图片 / 视频"
              hint="从相册选择"
              onClick={uploadImage}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <IconCaptionButton
              icon={<UploadIcon fontSize="large" />}
              caption="上传文件"
              hint="任意格式"
              onClick={uploadFile}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <IconCaptionButton
              icon={<FolderUploadIcon fontSize="large" />}
              caption="上传文件夹"
              hint="保留里面的层级"
              onClick={handleFolderUpload}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <IconCaptionButton
              icon={<CreateNewFolderIcon fontSize="large" />}
              caption="新建文件夹"
              hint="当前目录下"
              onClick={() => {
                setOpen(false);
                onCreateFolder();
              }}
            />
          </Grid>
        </Grid>
      </Card>
    </Drawer>
  );
}

export default UploadDrawer;
