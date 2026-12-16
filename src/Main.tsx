import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Breadcrumbs,
  Button,
  CircularProgress,
  Link,
  Typography,
} from "@mui/material";
import {
  CloudUpload as CloudUploadIcon,
  FolderOpen as FolderOpenIcon,
  Home as HomeIcon,
  NoteAdd as NoteAddIcon,
} from "@mui/icons-material";

import FileGrid, {
  encodeKey,
  extractFilename,
  FileItem,
  isDirectory,
} from "./FileGrid";
import UploadDrawer, { UploadFab } from "./UploadDrawer";
import TextPadDrawer from "./TextPadDrawer";
import { NameDialog, ConfirmDialog } from "./Dialogs";
import { downloadFile, openFile } from "./app/auth";
import { copyPaste, fetchPath, SaveFileHandle } from "./app/transfer";
import {
  useDownloadEnqueue,
  useTransferQueue,
  useUploadEnqueue,
} from "./app/transferQueue";
import type { SortKey, ViewMode } from "./Header";

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        justifyContent: "center",
        alignItems: "center",
        height: "46vh",
        color: "text.secondary",
      }}
    >
      {children}
    </Box>
  );
}

function PathBreadcrumb({
  path,
  onCwdChange,
}: {
  path: string;
  onCwdChange: (newCwd: string) => void;
}) {
  const parts = path.replace(/\/$/, "").split("/");

  const chipSx = {
    fontSize: 13,
    color: "text.secondary",
    backgroundColor: (theme: any) =>
      theme.palette.mode === "dark"
        ? "rgba(26,29,48,0.7)"
        : "rgba(255,255,255,0.78)",
    border: "1px solid",
    borderColor: (theme: any) =>
      theme.palette.mode === "dark"
        ? "rgba(255,255,255,0.07)"
        : "rgba(255,255,255,0.9)",
    padding: "5px 12px",
    borderRadius: 999,
    display: "inline-flex",
    alignItems: "center",
    gap: 0.5,
    textDecoration: "none",
  } as const;

  return (
    <Breadcrumbs
      separator="›"
      sx={{ padding: "2px 4px", marginBottom: "14px", fontSize: 13 }}
    >
      <Box
        onClick={() => onCwdChange("")}
        sx={{ ...chipSx, cursor: "pointer" }}
      >
        <HomeIcon sx={{ fontSize: 16, color: "primary.main" }} />
        根目录
      </Box>
      {parts.map((part, index) =>
        index === parts.length - 1 ? (
          <Box key={index} sx={{ ...chipSx, color: "text.primary" }}>
            {part}
          </Box>
        ) : (
          <Link
            key={index}
            component="button"
            underline="none"
            sx={{ ...chipSx, cursor: "pointer" }}
            onClick={() => {
              onCwdChange(parts.slice(0, index + 1).join("/") + "/");
            }}
          >
            {part}
          </Link>
        )
      )}
    </Breadcrumbs>
  );
}

function Main({
  search,
  view,
  sort,
  onError,
}: {
  search: string;
  view: ViewMode;
  sort: SortKey;
  onError: (error: Error) => void;
}) {
  const [cwd, setCwd] = useState("");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUploadDrawer, setShowUploadDrawer] = useState(false);
  const [showTextPadDrawer, setShowTextPadDrawer] = useState(false);
  const [lastUploadKey, setLastUploadKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [renameTarget, setRenameTarget] = useState<FileItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [renameBusy, setRenameBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [createFolderBusy, setCreateFolderBusy] = useState(false);

  const dragDepth = useRef(0);
  const transferQueue = useTransferQueue();
  const uploadEnqueue = useUploadEnqueue();
  const downloadEnqueue = useDownloadEnqueue();

  const fetchFiles = useCallback(() => {
    fetchPath(cwd)
      .then((next) => setFiles(next))
      .catch(onError)
      .finally(() => setLoading(false));
  }, [cwd, onError]);

  useEffect(() => setLoading(true), [cwd]);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  useEffect(() => {
    const openCreateFolder = () => setCreateFolderOpen(true);
    window.addEventListener("flaredrive:create-folder", openCreateFolder);
    return () =>
      window.removeEventListener("flaredrive:create-folder", openCreateFolder);
  }, []);

  useEffect(() => {
    if (!transferQueue.length) return;
    const lastFile = transferQueue[transferQueue.length - 1];
    if (["pending", "in-progress"].includes(lastFile.status)) {
      setLastUploadKey(lastFile.remoteKey);
    } else if (lastUploadKey) {
      fetchFiles();
      setLastUploadKey(null);
    }
  }, [cwd, fetchFiles, lastUploadKey, transferQueue]);

  const visibleFiles = useMemo(() => {
    const filtered = search
      ? files.filter((file) =>
          file.key.toLowerCase().includes(search.toLowerCase())
        )
      : files;

    const sorted = [...filtered].sort((a, b) => {
      if (isDirectory(a) !== isDirectory(b)) return isDirectory(a) ? -1 : 1;
      switch (sort) {
        case "name-asc":
          return a.key.localeCompare(b.key, "zh-CN");
        case "name-desc":
          return b.key.localeCompare(a.key, "zh-CN");
        case "time-asc":
          return (
            new Date(a.uploaded).getTime() - new Date(b.uploaded).getTime()
          );
        case "size-asc":
          return a.size - b.size;
        case "size-desc":
          return b.size - a.size;
        default:
          return (
            new Date(b.uploaded).getTime() - new Date(a.uploaded).getTime()
          );
      }
    });
    return sorted;
  }, [files, search, sort]);

  const handleDownload = useCallback(
    async (file: FileItem) => {
      const name =
        file.key.replace(/\/$/, "").split("/").pop() ??
        extractFilename(file.key) ??
        "file";
      const picker = (
        window as unknown as {
          showSaveFilePicker?: (options?: {
            suggestedName?: string;
          }) => Promise<SaveFileHandle>;
        }
      ).showSaveFilePicker;

      // 大文件走多连接并行下载 + 直接写盘（单连接在这类线路上只有 ~0.7MB/s）
      if (picker && file.size >= 8 * 1000 * 1000) {
        try {
          const handle = await picker({ suggestedName: name });
          downloadEnqueue({
            key: file.key,
            name,
            size: file.size,
            handle,
          });
          window.dispatchEvent(new Event("flaredrive:show-progress"));
          return;
        } catch (error) {
          if ((error as Error)?.name === "AbortError") return; // 用户取消保存
          // 其余情况退回浏览器原生下载
        }
      }
      try {
        await downloadFile(file.key, name);
      } catch (error) {
        onError(error as Error);
      }
    },
    [downloadEnqueue, onError]
  );

  const handleOpen = useCallback(
    (file: FileItem) => {
      if (isDirectory(file)) {
        setCwd(file.key.endsWith("/") ? file.key : `${file.key}/`);
        return;
      }
      openFile(file.key).catch(onError);
    },
    [onError]
  );

  const handleShare = useCallback((file: FileItem) => {
    const url = new URL(
      `/webdav/${encodeKey(file.key)}`,
      window.location.href
    ).toString();
    if (navigator.share) {
      navigator.share({ url }).catch(() => undefined);
    } else {
      navigator.clipboard?.writeText(url).catch(() => undefined);
    }
  }, []);

  const submitRename = async (newName: string) => {
    if (!renameTarget || renameBusy) return;
    const isDir = isDirectory(renameTarget);
    const target = `${cwd}${newName}${isDir ? "/" : ""}`;
    if (target === renameTarget.key) {
      setRenameTarget(null);
      return;
    }
    setRenameBusy(true);
    try {
      await copyPaste(renameTarget.key, target, true);
      setRenameTarget(null);
      fetchFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setRenameBusy(false);
    }
  };

  const submitDelete = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/webdav/${encodeKey(deleteTarget.key)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(`删除失败：HTTP ${response.status}`);
      setDeleteTarget(null);
      fetchFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setDeleteBusy(false);
    }
  };

  const submitCreateFolder = async (name: string) => {
    if (name.includes("/")) {
      onError(new Error("文件夹名称不能包含 /"));
      return;
    }
    setCreateFolderBusy(true);
    try {
      const response = await fetch(`/webdav/${encodeKey(`${cwd}${name}`)}`, {
        method: "MKCOL",
      });
      if (!response.ok) throw new Error(`新建文件夹失败：HTTP ${response.status}`);
      setCreateFolderOpen(false);
      fetchFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setCreateFolderBusy(false);
    }
  };

  return (
    <Box
      sx={{ flexGrow: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        dragDepth.current -= 1;
        if (dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDragging(false);
        }
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        uploadEnqueue(
          ...Array.from(e.dataTransfer.files).map((file) => ({
            file,
            basedir: cwd,
          }))
        );
      }}
    >
      {cwd && <PathBreadcrumb path={cwd} onCwdChange={setCwd} />}

      <Box sx={{ flexGrow: 1, overflowY: "auto", padding: "0 4px 24px" }}>
        {loading ? (
          <Centered>
            <CircularProgress />
          </Centered>
        ) : (
          <FileGrid
            files={visibleFiles}
            view={view}
            onOpen={handleOpen}
            onRename={setRenameTarget}
            onDelete={setDeleteTarget}
            onDownload={(file) => {
              handleDownload(file);
            }}
            onShare={handleShare}
            emptyMessage={
              <Centered>
                <FolderOpenIcon sx={{ fontSize: 52, opacity: 0.35 }} />
                <Typography variant="body2">
                  {search ? "没有匹配的文件" : "这里还空空的，点右下角按钮上传文件"}
                </Typography>
              </Centered>
            }
          />
        )}
      </Box>

      <Button
        variant="contained"
        startIcon={<NoteAddIcon />}
        sx={{
          position: "fixed",
          bottom: 92,
          right: 24,
          zIndex: 999,
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(26,29,48,0.82)"
              : "rgba(255,255,255,0.86)",
          color: "primary.main",
          border: "1px solid rgba(99,102,241,0.28)",
          boxShadow: "0 16px 32px -22px rgba(18,22,45,0.6)",
          backdropFilter: "blur(12px)",
        }}
        onClick={() => setShowTextPadDrawer(true)}
      >
        记事本
      </Button>

      <UploadFab onClick={() => setShowUploadDrawer(true)} />

      {dragging && (
        <Box
          sx={{
            position: "fixed",
            inset: 14,
            zIndex: 2000,
            borderRadius: "26px",
            border: "2px dashed rgba(99,102,241,0.75)",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(18,22,45,0.72)"
                : "rgba(238,241,255,0.78)",
            backdropFilter: "blur(6px)",
            display: "flex",
            flexDirection: "column",
            gap: 1.5,
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <CloudUploadIcon sx={{ fontSize: 56, color: "primary.main" }} />
          <Typography sx={{ fontWeight: 700 }}>松手即上传到这里</Typography>
          <Typography variant="body2" color="text.secondary">
            当前目录：{cwd || "根目录"}
          </Typography>
        </Box>
      )}

      <UploadDrawer
        open={showUploadDrawer}
        setOpen={setShowUploadDrawer}
        cwd={cwd}
        onUpload={fetchFiles}
        onCreateFolder={() => setCreateFolderOpen(true)}
      />

      <TextPadDrawer
        open={showTextPadDrawer}
        setOpen={setShowTextPadDrawer}
        cwd={cwd}
        onUpload={fetchFiles}
      />

      <NameDialog
        open={Boolean(renameTarget)}
        title="重命名"
        label="新名称"
        defaultValue={renameTarget ? extractFilename(renameTarget.key) : ""}
        confirmText="保存"
        busy={renameBusy}
        onClose={() => setRenameTarget(null)}
        onSubmit={submitRename}
      />

      <NameDialog
        open={createFolderOpen}
        title="新建文件夹"
        label="文件夹名称"
        confirmText="创建"
        busy={createFolderBusy}
        onClose={() => setCreateFolderOpen(false)}
        onSubmit={submitCreateFolder}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="确认删除"
        danger
        confirmText="永久删除"
        busy={deleteBusy}
        description={
          deleteTarget
            ? `将永久删除：\n${extractFilename(deleteTarget.key)}\n\n删除后无法恢复。`
            : undefined
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={submitDelete}
      />
    </Box>
  );
}

export default Main;

