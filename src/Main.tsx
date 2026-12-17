import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Breadcrumbs,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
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
import { mediaKindOf, openMediaViewer } from "./MediaViewer";
import { NameDialog, ConfirmDialog, MoveFolderDialog, FolderOption } from "./Dialogs";
import SectionNav, { Section } from "./SectionNav";
import LibraryView from "./LibraryView";
import TrashView from "./TrashView";
import StorageView from "./StorageView";
import FileGridSkeleton from "./FileGridSkeleton";
import { downloadFile, openFile } from "./app/auth";
import { copyPaste, fetchPath, SaveFileHandle } from "./app/transfer";
import { rankMap, readOrder, writeOrder } from "./app/order";
import {
  LIBRARY_EVENT,
  LibraryEntry,
  forgetEverywhere,
  pushRecent,
  readRecent,
  readStars,
  removeRecent,
  toggleStar,
} from "./app/library";
import {
  TRASH_EVENT,
  TrashEntry,
  emptyTrash,
  listTrash,
  moveToTrash,
  purgeEntry,
  restoreEntry,
  sweepExpired,
} from "./app/trash";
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
  onDropFile,
  onBack,
}: {
  path: string;
  onCwdChange: (newCwd: string) => void;
  onDropFile: (dir: string, key: string) => void;
  onBack: () => void;
}) {
  const parts = path.replace(/\/$/, "").split("/");
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const chipSx = (index: number) =>
    ({
      fontSize: 13,
      color: "text.secondary",
      backgroundColor: (theme: any) =>
        overIndex === index
          ? "rgba(99,102,241,0.18)"
          : theme.palette.mode === "dark"
          ? "rgba(26,29,48,0.7)"
          : "rgba(255,255,255,0.78)",
      border: "1px solid",
      borderColor: (theme: any) =>
        overIndex === index
          ? "rgba(99,102,241,0.75)"
          : theme.palette.mode === "dark"
          ? "rgba(255,255,255,0.07)"
          : "rgba(255,255,255,0.9)",
      padding: "5px 12px",
      borderRadius: 999,
      display: "inline-flex",
      alignItems: "center",
      gap: 0.5,
      textDecoration: "none",
    } as const);

  const dropProps = (dir: string, index: number) => ({
    onDragOver: (e: React.DragEvent) => {
      if (e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      if (overIndex !== index) setOverIndex(index);
    },
    onDragLeave: () => {
      setOverIndex((current) => (current === index ? null : current));
    },
    onDrop: (e: React.DragEvent) => {
      if (e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      setOverIndex(null);
      const key = e.dataTransfer.getData("text/plain");
      if (key) onDropFile(dir, key);
    },
  });

  return (
    <Box
      data-fd="path"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        marginBottom: "14px",
        minHeight: 34,
        animation: "fdGreetIn .8s cubic-bezier(.16,.9,.3,1) .5s both",
      }}
    >
      <Tooltip title={path ? "返回上一级" : "已经在根目录了"}>
        <span>
          <IconButton
            size="small"
            aria-label="返回上一级"
            disabled={!path}
            onClick={onBack}
            sx={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              color: "primary.main",
              backgroundColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(26,29,48,0.7)"
                  : "rgba(255,255,255,0.78)",
              border: "1px solid",
              borderColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.07)"
                  : "rgba(255,255,255,0.9)",
              "&.Mui-disabled": { opacity: 0.35 },
            }}
          >
            <ArrowBackIcon sx={{ fontSize: 17 }} />
          </IconButton>
        </span>
      </Tooltip>
      <Breadcrumbs
        separator="›"
        sx={{ padding: "2px 4px", fontSize: 13, flexWrap: "wrap" }}
      >
        <Box
          {...dropProps("", -1)}
          data-fd-dir=""
          onClick={() => onCwdChange("")}
          sx={{ ...chipSx(-1), cursor: "pointer" }}
        >
          <HomeIcon sx={{ fontSize: 16, color: "primary.main" }} />
          根目录
        </Box>
        {parts.map((part, index) =>
          index === parts.length - 1 ? (
            <Box
              key={index}
              {...dropProps(parts.slice(0, index + 1).join("/") + "/", index)}
              data-fd-dir={parts.slice(0, index + 1).join("/") + "/"}
              sx={{ ...chipSx(index), color: "text.primary" }}
            >
              {part}
            </Box>
          ) : (
            <Link
              key={index}
              component="button"
              underline="none"
              {...dropProps(parts.slice(0, index + 1).join("/") + "/", index)}
              data-fd-dir={parts.slice(0, index + 1).join("/") + "/"}
              sx={{ ...chipSx(index), cursor: "pointer" }}
              onClick={() => {
                onCwdChange(parts.slice(0, index + 1).join("/") + "/");
              }}
            >
              {part}
            </Link>
          )
        )}
      </Breadcrumbs>
    </Box>
  );
}

function Main({
  search,
  view,
  sort,
  onSortChange,
  onError,
}: {
  search: string;
  view: ViewMode;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  onError: (error: Error) => void;
}) {
  const [cwd, setCwd] = useState("");
  const [exitPrompt, setExitPrompt] = useState(false);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<Section>(() => {
    try {
      const saved = localStorage.getItem("flaredrive.section");
      if (
        saved === "recent" ||
        saved === "stars" ||
        saved === "trash" ||
        saved === "storage" ||
        saved === "files"
      )
        return saved;
    } catch {
      /* ignore */
    }
    return "files";
  });
  const [recent, setRecent] = useState<LibraryEntry[]>(() => readRecent());
  const [stars, setStars] = useState<LibraryEntry[]>(() => readStars());
  const [trash, setTrash] = useState<TrashEntry[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const [trashBusy, setTrashBusy] = useState<string | null>(null);
  const [showUploadDrawer, setShowUploadDrawer] = useState(false);
  const [showTextPadDrawer, setShowTextPadDrawer] = useState(false);
  const [lastUploadKey, setLastUploadKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [order, setOrder] = useState<string[]>(() => readOrder(""));

  const [renameTarget, setRenameTarget] = useState<FileItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [renameBusy, setRenameBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [createFolderBusy, setCreateFolderBusy] = useState(false);

  const [moveTarget, setMoveTarget] = useState<FileItem | null>(null);
  const [moveBusy, setMoveBusy] = useState(false);
  const [movingName, setMovingName] = useState<string | null>(null);
  const [folderOptions, setFolderOptions] = useState<FolderOption[]>([]);
  const [folderLoading, setFolderLoading] = useState(false);

  const dragDepth = useRef(0);
  const transferQueue = useTransferQueue();
  const uploadEnqueue = useUploadEnqueue();
  const downloadEnqueue = useDownloadEnqueue();

  const cwdRef = useRef(cwd);
  cwdRef.current = cwd;

  const parentOf = (path: string) => {
    const trimmed = path.replace(/\/$/, "");
    if (!trimmed) return "";
    const index = trimmed.lastIndexOf("/");
    return index <= 0 ? "" : trimmed.slice(0, index + 1);
  };

  // 进入某一级目录：写一条历史记录，浏览器/手机返回键才能逐级回退
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef(0);

  /** 切换目录前先让旧列表依次退场，再换内容 */
  const runWithExit = useCallback((action: () => void) => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      action();
      return;
    }
    window.clearTimeout(leaveTimer.current);
    setLeaving(true);
    leaveTimer.current = window.setTimeout(() => {
      setLeaving(false);
      action();
    }, 250);
  }, []);

  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  const navigate = useCallback(
    (next: string) => {
      if (next === cwdRef.current) return;
      runWithExit(() => {
        try {
          window.history.pushState({ fd: true, cwd: next }, "");
        } catch {
          /* ignore */
        }
        setCwd(next);
      });
    },
    [runWithExit]
  );

  const goUp = useCallback(() => {
    const state = window.history.state as { fd?: boolean } | null;
    if (state?.fd) {
      window.history.back();
      return;
    }
    setCwd(parentOf(cwdRef.current));
  }, []);

  // 初始化：根目录下面垫一条记录，避免“返回即退出网页”
  useEffect(() => {
    const state = window.history.state as
      | { fd?: boolean; cwd?: string }
      | null;
    if (state?.fd) {
      if (typeof state.cwd === "string" && state.cwd !== cwdRef.current) {
        setCwd(state.cwd);
      }
      return;
    }
    try {
      window.history.replaceState({ fd: true, cwd: "" }, "");
      window.history.pushState({ fd: true, cwd: "", slack: true }, "");
    } catch {
      /* ignore */
    }
  }, []);

  // 返回键：有上级就回上级，已在根目录则询问是否退出
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const state = event.state as { fd?: boolean; cwd?: string } | null;
      if (!state?.fd) {
        setCwd("");
        return;
      }
      const target = typeof state.cwd === "string" ? state.cwd : "";
      if (target !== cwdRef.current) {
        setCwd(target);
        return;
      }
      if (!cwdRef.current) {
        // 再按一次就真的要离开了，先把垫底记录补回来并询问
        try {
          window.history.pushState({ fd: true, cwd: "", slack: true }, "");
        } catch {
          /* ignore */
        }
        setExitPrompt(true);
      } else {
        setCwd(parentOf(cwdRef.current));
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const leavePage = () => {
    setExitPrompt(false);
    try {
      window.close();
    } catch {
      /* ignore */
    }
    setTimeout(() => {
      if (!window.closed) window.location.replace("about:blank");
    }, 160);
  };

  const fetchFiles = useCallback(() => {
    fetchPath(cwd)
      .then((next) => setFiles(next))
      .catch(onError)
      .finally(() => setLoading(false));
  }, [cwd, onError]);

  useEffect(() => setLoading(true), [cwd]);

  // 每个目录一份自定义顺序
  useEffect(() => {
    setOrder(readOrder(cwd));
  }, [cwd]);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  useEffect(() => {
    const openCreateFolder = () => setCreateFolderOpen(true);
    window.addEventListener("flaredrive:create-folder", openCreateFolder);
    return () =>
      window.removeEventListener("flaredrive:create-folder", openCreateFolder);
  }, []);

  // 分区选择记住，下次打开直接回到上次的页面
  useEffect(() => {
    try {
      localStorage.setItem("flaredrive.section", section);
    } catch {
      /* ignore */
    }
  }, [section]);

  // 最近 / 收藏 / 回收站的数据变了就同步一次
  useEffect(() => {
    const sync = () => {
      setRecent(readRecent());
      setStars(readStars());
    };
    sync();
    window.addEventListener(LIBRARY_EVENT, sync);
    window.addEventListener(TRASH_EVENT, sync);
    return () => {
      window.removeEventListener(LIBRARY_EVENT, sync);
      window.removeEventListener(TRASH_EVENT, sync);
    };
  }, []);

  const refreshTrash = useCallback(async (sweep = false) => {
    setTrashLoading(true);
    try {
      if (sweep) {
        try {
          await sweepExpired();
        } catch {
          /* 自动清理失败不影响浏览 */
        }
      }
      setTrash(await listTrash());
    } catch (error) {
      onError(error as Error);
    } finally {
      setTrashLoading(false);
    }
  }, [onError]);

  // 打开回收站时才拉数据，进来顺手清掉过期的
  useEffect(() => {
    if (section !== "trash") return;
    refreshTrash(true);
  }, [section, refreshTrash]);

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

    const byName = (a: FileItem, b: FileItem) =>
      a.key.localeCompare(b.key, "zh-CN");
    const byNewest = (a: FileItem, b: FileItem) =>
      new Date(b.uploaded).getTime() - new Date(a.uploaded).getTime();
    const rank = sort === "custom" ? rankMap(order) : null;

    const sorted = [...filtered].sort((a, b) => {
      // 自定义顺序：完全按用户拖动排列的位置，文件夹不再强制置顶
      if (rank) {
        const ra = rank.get(a.key);
        const rb = rank.get(b.key);
        if (ra !== undefined && rb !== undefined) return ra - rb;
        if (ra !== undefined) return -1;
        if (rb !== undefined) return 1;
        return byNewest(a, b);
      }
      if (isDirectory(a) !== isDirectory(b)) return isDirectory(a) ? -1 : 1;
      switch (sort) {
        case "name-asc":
          return byName(a, b);
        case "name-desc":
          return byName(b, a);
        case "time-asc":
          return -byNewest(a, b);
        case "size-asc":
          return a.size - b.size;
        case "size-desc":
          return b.size - a.size;
        default:
          return byNewest(a, b);
      }
    });
    return sorted;
  }, [files, order, search, sort]);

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

  const mediaItems = useMemo(
    () =>
      visibleFiles
        .filter((file) => !isDirectory(file))
        .map((file) => {
          const kind = mediaKindOf(file.key);
          return kind
            ? { key: file.key, name: extractFilename(file.key), kind }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [visibleFiles]
  );

  const handleOpen = useCallback(
    (file: FileItem) => {
      if (isDirectory(file)) {
        navigate(file.key.endsWith("/") ? file.key : `${file.key}/`);
        return;
      }
      pushRecent(file);
      // 视频 / 音频 / 图片走站内播放器，其它类型仍交给浏览器
      if (mediaKindOf(file.key)) {
        const at = mediaItems.findIndex((item) => item.key === file.key);
        openMediaViewer(mediaItems, at < 0 ? 0 : at);
        return;
      }
      openFile(file.key).catch(onError);
    },
    [navigate, onError, mediaItems]
  );

  /** 从「最近 / 收藏」里打开：可能已经不在当前目录，单独播放 */
  const openLibraryItem = useCallback(
    (file: FileItem) => {
      if (isDirectory(file)) {
        setSection("files");
        navigate(file.key.endsWith("/") ? file.key : `${file.key}/`);
        return;
      }
      pushRecent(file);
      const kind = mediaKindOf(file.key);
      if (kind) {
        openMediaViewer(
          [{ key: file.key, name: extractFilename(file.key), kind }],
          0
        );
        return;
      }
      openFile(file.key).catch(onError);
    },
    [navigate, onError]
  );

  /** 收藏项定位到它所在的文件夹 */
  const revealItem = useCallback(
    (file: FileItem) => {
      if (isDirectory(file)) {
        setSection("files");
        navigate(file.key.endsWith("/") ? file.key : `${file.key}/`);
        return;
      }
      const parent = parentOf(file.key);
      setSection("files");
      if (parent === cwdRef.current) {
        setLoading(true);
        fetchPath(parent)
          .then((next) => setFiles(next))
          .catch(onError)
          .finally(() => setLoading(false));
        return;
      }
      navigate(parent);
    },
    [navigate, onError]
  );

  const handleToggleStar = useCallback((file: FileItem) => {
    toggleStar(file);
    setStars(readStars());
  }, []);

  const starredKeys = useMemo(
    () => new Set(stars.map((entry) => entry.file.key)),
    [stars]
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
      await moveToTrash(deleteTarget);
      setDeleteTarget(null);
      fetchFiles();
      refreshTrash();
    } catch (error) {
      onError(error as Error);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleRestore = async (entry: TrashEntry) => {
    if (trashBusy) return;
    setTrashBusy(entry.id);
    try {
      await restoreEntry(entry);
      await refreshTrash();
      fetchFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setTrashBusy(null);
    }
  };

  const handlePurge = async (entry: TrashEntry) => {
    if (trashBusy) return;
    setTrashBusy(entry.id);
    try {
      await purgeEntry(entry);
      forgetEverywhere(entry.originalKey);
      await refreshTrash();
    } catch (error) {
      onError(error as Error);
    } finally {
      setTrashBusy(null);
    }
  };

  const handleEmptyTrash = async () => {
    if (trashBusy) return;
    setTrashBusy("all");
    try {
      trash.forEach((entry) => forgetEverywhere(entry.originalKey));
      await emptyTrash();
      await refreshTrash();
    } catch (error) {
      onError(error as Error);
    } finally {
      setTrashBusy(null);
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

  // 拖动排序：把 dragged 放到 target 之前
  const handleReorder = (dragged: FileItem, target: FileItem) => {
    const keys = visibleFiles.map((file) => file.key);
    if (!keys.includes(dragged.key) || !keys.includes(target.key)) return;
    const next = keys.filter((key) => key !== dragged.key);
    next.splice(next.indexOf(target.key), 0, dragged.key);
    setOrder(next);
    writeOrder(cwd, next);
    onSortChange("custom");
  };

  // 移动：拖到文件夹上、拖到面包屑、或用「移动到…」对话框
  const runMove = async (file: FileItem, targetDir: string) => {
    const dir =
      targetDir && !targetDir.endsWith("/") ? `${targetDir}/` : targetDir;
    const name = extractFilename(file.key);
    const isDir = isDirectory(file);
    const sourceDir = file.key.slice(0, file.key.lastIndexOf("/") + 1);

    if (isDir && dir.startsWith(file.key)) {
      onError(new Error("不能把文件夹移动到它自己或它的子文件夹里"));
      return;
    }
    if (dir === sourceDir) {
      setMoveTarget(null);
      return;
    }

    setMoveBusy(true);
    setMovingName(name);
    try {
      await copyPaste(file.key, `${dir}${name}${isDir ? "/" : ""}`, true, "移动");
      setMoveTarget(null);
      fetchFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setMoveBusy(false);
      setMovingName(null);
    }
  };

  const handleMoveInto = (dragged: FileItem, folder: FileItem) => {
    runMove(dragged, folder.key);
  };

  const handleDropOnBreadcrumb = (dir: string, key: string) => {
    const file = files.find((item) => item.key === key);
    if (file) runMove(file, dir);
  };

  // 打开「移动到…」时列出所有文件夹（最多 3 层、120 个）
  const openMoveDialog = async (file: FileItem) => {
    setMoveTarget(file);
    setFolderOptions([]);
    setFolderLoading(true);
    const acc: FolderOption[] = [];
    const walk = async (dir: string, depth: number): Promise<void> => {
      if (acc.length >= 120) return;
      let items: FileItem[] = [];
      try {
        items = await fetchPath(dir);
      } catch {
        return;
      }
      for (const item of items) {
        if (!isDirectory(item)) continue;
        const key = item.key.endsWith("/") ? item.key : `${item.key}/`;
        acc.push({ key, label: extractFilename(item.key), depth });
        if (acc.length >= 120) return;
        if (depth < 2) await walk(key, depth + 1);
      }
    };
    try {
      await walk("", 0);
    } finally {
      setFolderOptions([...acc]);
      setFolderLoading(false);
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
      <SectionNav
        value={section}
        onChange={(next) => {
          if (next === section) return;
          runWithExit(() => setSection(next));
        }}
        badge={{ trash: trash.length, stars: stars.length }}
      />

      {section === "files" && (
        <PathBreadcrumb
          path={cwd}
          onCwdChange={navigate}
          onBack={goUp}
          onDropFile={handleDropOnBreadcrumb}
        />
      )}

      <Box
        data-fd="grid"
        className={leaving ? "fd-leave" : undefined}
        sx={{ flexGrow: 1, overflowY: "auto", padding: "0 4px 24px" }}
      >
        {section === "files" && (
          <>
            {sort === "custom" && !loading && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", margin: "0 6px 10px" }}
              >
                拖动卡片可调整顺序；把文件或文件夹拖到另一个文件夹上即可移入，拖到上方路径可移回上层。
              </Typography>
            )}
            {loading ? (
              <FileGridSkeleton view={view} />
            ) : (
              <FileGrid
                files={visibleFiles}
                view={view}
                starredKeys={starredKeys}
                onToggleStar={handleToggleStar}
                onOpen={handleOpen}
                onRename={setRenameTarget}
                onDelete={setDeleteTarget}
                onDownload={(file) => {
                  handleDownload(file);
                }}
                onShare={handleShare}
                onMoveInto={handleMoveInto}
                onReorder={handleReorder}
                onMoveTo={openMoveDialog}
                onDropDir={(file, dir) => runMove(file, dir)}
                emptyMessage={
                  <Centered>
                    <FolderOpenIcon sx={{ fontSize: 52, opacity: 0.35 }} />
                    <Typography variant="body2">
                      {search
                        ? "没有匹配的文件"
                        : "这里还空空的，点右下角按钮上传文件"}
                    </Typography>
                  </Centered>
                }
              />
            )}
          </>
        )}

        {section === "recent" && (
          <LibraryView
            entries={recent}
            starredKeys={starredKeys}
            onOpen={openLibraryItem}
            onDownload={handleDownload}
            onStar={handleToggleStar}
            onReveal={revealItem}
            onRemove={(file) => {
              removeRecent(file.key);
              setRecent(readRecent());
            }}
            emptyTitle="还没有最近打开的文件"
            emptyHint="看过的图片、视频和文档会自动出现在这里，方便接着看。"
            groupByDay
          />
        )}

        {section === "stars" && (
          <LibraryView
            entries={stars}
            starredKeys={starredKeys}
            onOpen={openLibraryItem}
            onDownload={handleDownload}
            onStar={handleToggleStar}
            onReveal={revealItem}
            emptyTitle="还没有收藏"
            emptyHint="在文件卡片上点一下星星，常用的文件就能固定在这里。"
          />
        )}

        {section === "trash" && (
          <TrashView
            entries={trash}
            loading={trashLoading}
            busyId={trashBusy}
            onRestore={handleRestore}
            onPurge={handlePurge}
            onEmpty={handleEmptyTrash}
          />
        )}

        {section === "storage" && <StorageView />}
      </Box>

      {section === "files" && (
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
      )}

      {section === "files" && (
        <UploadFab onClick={() => setShowUploadDrawer(true)} />
      )}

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
        title="移到回收站"
        danger
        confirmText="移到回收站"
        busy={deleteBusy}
        description={
          deleteTarget
            ? `将移动到回收站：\n${extractFilename(deleteTarget.key)}\n\n${
                isDirectory(deleteTarget) ? "里面的文件" : "它"
              }会一起进去，30 天内都能还原。`
            : undefined
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={submitDelete}
      />

      <MoveFolderDialog
        open={Boolean(moveTarget)}
        itemName={moveTarget ? extractFilename(moveTarget.key) : undefined}
        folders={folderOptions}
        currentDir={cwd}
        loading={folderLoading}
        busy={moveBusy}
        onClose={() => setMoveTarget(null)}
        onPick={(dir) => {
          if (moveTarget) runMove(moveTarget, dir);
        }}
      />

      <Dialog
        open={exitPrompt}
        onClose={() => setExitPrompt(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontSize: 17, fontWeight: 700 }}>
          要离开网盘吗？
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            现在已经在根目录，没有上一级文件夹了。继续返回会离开这个页面。
          </Typography>
        </DialogContent>
        <DialogActions sx={{ padding: "8px 20px 18px", gap: 1 }}>
          <Button onClick={() => setExitPrompt(false)} variant="text">
            留在页面
          </Button>
          <Button onClick={leavePage} variant="contained" color="error">
            离开页面
          </Button>
        </DialogActions>
      </Dialog>

      {movingName && (
        <Box
          sx={{
            position: "fixed",
            inset: 0,
            zIndex: 2100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(12,15,28,0.38)",
            backdropFilter: "blur(2px)",
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 1.5,
              padding: "22px 30px",
              borderRadius: "18px",
              backgroundColor: "background.paper",
              boxShadow: "0 30px 60px -30px rgba(12,15,28,0.65)",
            }}
          >
            <CircularProgress size={26} />
            <Typography sx={{ fontWeight: 700, fontSize: 14 }}>
              正在移动「{movingName}」
            </Typography>
            <Typography variant="caption" color="text.secondary">
              文件较大时服务端需要复制，约需 1 分钟，请不要关闭页面
            </Typography>
          </Box>
        </Box>
      )}
    </Box>
  );
}

export default Main;


