import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Breadcrumbs,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputBase,
  Link,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  CheckCircle as CheckCircleIcon,
  CloudUpload as CloudUploadIcon,
  DeleteOutline as DeleteOutlineIcon,
  Download as DownloadIcon,
  DriveFileMoveOutlined as MoveIcon,
  FolderOpen as FolderOpenIcon,
  Home as HomeIcon,
  NoteAdd as NoteAddIcon,
  OfflineBolt as SelectAllIcon,
  Search as SearchIcon,
  DriveFileRenameOutline as RenameIcon,
} from "@mui/icons-material";

import FileGrid, {
  encodeKey,
  extractFilename,
  FileItem,
  isDirectory,
} from "./FileGrid";
import UploadDock from "./UploadDrawer";
import TextPadDrawer from "./TextPadDrawer";
import { mediaKindOf, openMediaViewer } from "./MediaViewer";
import { playTracks } from "./app/music";
import { NameDialog, ConfirmDialog, MoveFolderDialog, FolderOption } from "./Dialogs";
import SectionNav, { Section } from "./SectionNav";
import LibraryView from "./LibraryView";
import TrashView from "./TrashView";
import StorageView, { primeStats } from "./StorageView";
import FileGridSkeleton from "./FileGridSkeleton";
import FileDetailDialog from "./FileDetailDialog";
import PhotosView from "./PhotosView";
import { invalidatePhotos, photosSnapshot, scanPhotos } from "./app/photos";
import { whenIdle } from "./app/cache";
import {
  readDroppedTree,
  uploadDroppedTree,
} from "./app/folderUpload";
import { pushShare } from "./app/shares";
import SharesDialog from "./SharesDialog";
import { downloadFile, openFile, signedShareUrl } from "./app/auth";
import { copyPaste, fetchPath, SaveFileHandle } from "./app/transfer";
import { rankMap, readOrder, writeOrder } from "./app/order";
import { humanReadableSize } from "./app/utils";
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
  purgeItem,
  restoreEntry,
  sweepExpired,
  trashSnapshot,
} from "./app/trash";
import {
  useDownloadEnqueue,
  useTransferQueue,
  useUploadEnqueue,
} from "./app/transferQueue";
import FileTools from "./Header";
import type { SortKey, ViewMode } from "./Header";
import { setCwd as publishCwd } from "./app/cwd";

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
  // 根目录时 parts 要是空数组，否则会多渲染一个空白的面包屑块，把整行撑宽
  const parts = path.replace(/\/$/, "").split("/").filter(Boolean);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const chipSx = (index: number) =>
    ({
      fontSize: 12,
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
      padding: "4px 10px",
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
        marginBottom: 0,
        minHeight: 28,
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
              width: 26,
              height: 26,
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
            <ArrowBackIcon sx={{ fontSize: 15 }} />
          </IconButton>
        </span>
      </Tooltip>
      <Breadcrumbs
        separator="›"
        sx={{ padding: "0 2px", fontSize: 12, flexWrap: "nowrap" }}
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

/**
 * 分区容器：第一次进入时挂载，之后就一直留在页面上，只切 display。
 * 这样来回点 Tab 不用重新挂载、重新请求、重新播放入场动画，切起来是瞬间的。
 */
function Pane({
  active,
  mounted,
  children,
}: {
  active: boolean;
  mounted: boolean;
  children: React.ReactNode;
}) {
  if (!mounted) return null;
  return (
    <Box
      className="fd-pane"
      sx={{ display: active ? "block" : "none" }}
    >
      {children}
    </Box>
  );
}

function Main({
  search,
  onSearchChange,
  view,
  onViewChange,
  sort,
  onSortChange,
  mode,
  onToggleMode,
  onCreateFolder,
  onError,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  view: ViewMode;
  onViewChange: (value: ViewMode) => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onCreateFolder: () => void;
  onError: (error: Error) => void;
}) {
  const [cwd, setCwd] = useState("");
  /* 右侧记事本要知道当前在哪个文件夹，把目录共享出去 */
  useEffect(() => {
    publishCwd(cwd);
  }, [cwd]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [exitPrompt, setExitPrompt] = useState(false);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<Section>(() => {
    try {
      const saved = localStorage.getItem("flaredrive.section");
      if (
        saved === "recent" ||
        saved === "stars" ||
        saved === "files"
      )
        return saved;
      // 回收站和存储已经搬进「问候框」面板，旧的记忆一律回到文件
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
  /* 上传区默认就展开摊在左下角，清屏时收起来 */
  const [showUploadDrawer, setShowUploadDrawer] = useState(
    () => typeof window !== "undefined" && window.innerWidth >= 600
  );
  const [showTextPadDrawer, setShowTextPadDrawer] = useState(false);
  const [lastUploadKey, setLastUploadKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [order, setOrder] = useState<string[]>(() => readOrder(""));

  const [renameTarget, setRenameTarget] = useState<FileItem | null>(null);
  const [detailTarget, setDetailTarget] = useState<FileItem | null>(null);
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

  // 多选批量操作
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);

  // 全盘搜索：当前目录找不到时，可以扩到整个网盘
  const [scopeAll, setScopeAll] = useState(false);
  const [allResults, setAllResults] = useState<LibraryEntry[]>([]);
  const [allLoading, setAllLoading] = useState(false);

  // 相册：把全盘的图片递归收一遍
  const [photoFiles, setPhotoFiles] = useState<FileItem[]>([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [sharesOpen, setSharesOpen] = useState(false);

  // 已经挂载过的分区：切回去直接复用，不再重新加载
  const [visited, setVisited] = useState<Section[]>(() => [section]);
  const [photoTick, setPhotoTick] = useState(0);
  const dirCache = useRef(
    new Map<string, { at: number; files: FileItem[] }>()
  );
  const lastSweep = useRef(0);

  const dragDepth = useRef(0);
  const recordedUploads = useRef<Set<string>>(new Set());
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

  /** 退场总时长：和 App.tsx 里 fdPaneOut / fdCardOut 的时间轴对齐（240ms），
      多留 10ms 余量，保证换内容时上一屏已经完整走完，不会被拦腰截断 */
  const EXIT_MS = 250;

  /** 切换前先让旧内容依次退场，再换新内容 */
  const runWithExit = useCallback((action: () => void, duration = EXIT_MS) => {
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
    }, duration);
  }, []);

  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  /** 顶栏的「上传」按钮：打开上传抽屉 */
  useEffect(() => {
    const openUpload = () => setShowUploadDrawer(true);
    window.addEventListener("flaredrive:upload", openUpload);
    return () => window.removeEventListener("flaredrive:upload", openUpload);
  }, []);

  /** 顶栏的用量卡：点一下跳到「存储」分区 */
  useEffect(() => {
    const go = (event: Event) => {
      const next = (event as CustomEvent).detail as Section | undefined;
      if (!next || next === section) return;
      runWithExit(() => {
        setVisited((prev) => (prev.includes(next) ? prev : [...prev, next]));
        setSection(next);
      }, EXIT_MS);
    };
    window.addEventListener("flaredrive:section", go);
    return () => window.removeEventListener("flaredrive:section", go);
  }, [section, runWithExit]);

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
    const cached = dirCache.current.get(cwd);
    if (cached && Date.now() - cached.at < 5 * 60 * 1000) {
      // 先拿上次的列表顶上，网络请求在后台校对，进目录不再先白屏转圈
      setFiles(cached.files);
      setLoading(false);
    } else {
      setFiles([]);
      setLoading(true);
    }
    return fetchPath(cwd)
      .then((next) => {
        dirCache.current.set(cwd, { at: Date.now(), files: next });
        setFiles(next);
        return next;
      })
      .catch((error) => {
        onError(error as Error);
        return [] as FileItem[];
      })
      .finally(() => setLoading(false));
  }, [cwd, onError]);

  useEffect(() => {
    setOrder(readOrder(cwd));
  }, [cwd]);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  /** 问候框里的回收站还原/清空之后，让当前目录也跟着刷新 */
  useEffect(() => {
    const refresh = () => {
      dirCache.current.delete(cwdRef.current);
      invalidatePhotos();
      setPhotoTick((tick) => tick + 1);
      fetchFiles();
    };
    window.addEventListener("flaredrive:refresh", refresh);
    return () => window.removeEventListener("flaredrive:refresh", refresh);
  }, [fetchFiles]);

  useEffect(() => {
    const openCreateFolder = () => setCreateFolderOpen(true);
    window.addEventListener("flaredrive:create-folder", openCreateFolder);
    return () =>
      window.removeEventListener("flaredrive:create-folder", openCreateFolder);
  }, []);

  // 换目录或换分区时退出多选，避免选中项和当前视图错位
  useEffect(() => {
    setSelecting(false);
    setSelected([]);
  }, [cwd, section]);

  // 分区第一次进入时挂载，之后常驻；换目录/换分区都把滚动位置归零，
  // 否则在列表下方进文件夹时，新内容会接着旧位置显示，看着像“跳了一下”
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    setVisited((prev) => (prev.includes(section) ? prev : [...prev, section]));
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [section, cwd]);

  // 首屏画完后趁浏览器空闲，把其它分区的数据先拉好，点 Tab 就是秒开
  useEffect(() => {
    whenIdle(() => {
      scanPhotos().catch(() => undefined);
      listTrash().catch(() => undefined);
      primeStats();
    });
  }, []);

  // 根目录读完后，顺手把一级文件夹的列表也预取回来（下一层也不用等）
  useEffect(() => {
    if (cwd || !files.length) return;
    const folders = files.filter(isDirectory).slice(0, 8);
    if (!folders.length) return;
    whenIdle(() => {
      folders.forEach((folder) => {
        const key = folder.key.endsWith("/") ? folder.key : `${folder.key}/`;
        if (dirCache.current.has(key)) return;
        fetchPath(key)
          .then((next) => {
            dirCache.current.set(key, { at: Date.now(), files: next });
          })
          .catch(() => undefined);
      });
    }, 3000);
  }, [cwd, files]);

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
    // 有缓存就先画出来，界面不会先空一下
    const cached = trashSnapshot();
    if (cached) setTrash(cached);
    setTrashLoading(!cached);
    try {
      if (sweep && Date.now() - lastSweep.current > 5 * 60 * 1000) {
        lastSweep.current = Date.now();
        try {
          await sweepExpired();
        } catch {
          /* 自动清理失败不影响浏览 */
        }
      }
      setTrash(await listTrash(true));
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

  // 首次进入先摸一下回收站数量，分区上的小红点才不会一直是 0
  useEffect(() => {
    refreshTrash(false).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // 上传成功的文件顺手记进「最近」，醒来就能看到自己传了什么
    if (lastFile.type === "upload" && lastFile.status === "completed") {
      if (!recordedUploads.current.has(lastFile.id)) {
        recordedUploads.current.add(lastFile.id);
        pushRecent({
          key: lastFile.remoteKey,
          size: lastFile.total,
          uploaded: new Date().toISOString(),
          httpMetadata: { contentType: lastFile.file?.type ?? "" },
        });
        // 新传的图要能马上出现在相册里
        invalidatePhotos();
        setPhotoTick((tick) => tick + 1);
      }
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
            ? {
                key: file.key,
                name: extractFilename(file.key),
                kind,
                thumbnail: file.customMetadata?.thumbnail,
                size: file.size,
              }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [visibleFiles]
  );

  /** 把同一目录下的音频排成播放列表，从当前这首开始播 */
  const playAudioFrom = useCallback((list: FileItem[], key: string) => {
    const tracks = list
      .filter((entry) => mediaKindOf(entry.key) === "audio")
      .map((entry) => ({
        key: entry.key,
        name: extractFilename(entry.key),
        size: entry.size,
      }));
    const at = tracks.findIndex((entry) => entry.key === key);
    const safe =
      tracks.length > 0 ? tracks : [{ key, name: extractFilename(key) }];
    playTracks(safe, at < 0 ? 0 : at, true);
  }, []);

  const handleOpen = useCallback(
    (file: FileItem) => {
      if (isDirectory(file)) {
        navigate(file.key.endsWith("/") ? file.key : `${file.key}/`);
        return;
      }
      pushRecent(file);
      // 音乐走全局播放器：关掉界面也继续播，右下角有悬浮窗
      if (mediaKindOf(file.key) === "audio") {
        playAudioFrom(visibleFiles, file.key);
        return;
      }
      // 视频 / 图片走站内播放器，其它类型仍交给浏览器
      if (mediaKindOf(file.key)) {
        const at = mediaItems.findIndex((item) => item.key === file.key);
        openMediaViewer(mediaItems, at < 0 ? 0 : at);
        return;
      }
      openFile(file.key).catch(onError);
    },
    [navigate, onError, mediaItems, visibleFiles, playAudioFrom]
  );

  /** 从「最近 / 收藏 / 相册」里打开：可能已经不在当前目录，单独播放 */
  const openLibraryItem = useCallback(
    (file: FileItem, list?: FileItem[], at?: number) => {
      if (isDirectory(file)) {
        setSection("files");
        navigate(file.key.endsWith("/") ? file.key : `${file.key}/`);
        return;
      }
      pushRecent(file);
      const kind = mediaKindOf(file.key);
      const source = list && list.length ? list : [file];
      if (kind === "audio") {
        playAudioFrom(source, file.key);
        return;
      }
      if (kind) {
        // 相册里点开时把同批图片一起带进去，左右就能直接翻
        const items = source
          .map((entry) => {
            const entryKind = mediaKindOf(entry.key);
            return entryKind
              ? {
                  key: entry.key,
                  name: extractFilename(entry.key),
                  kind: entryKind,
                  thumbnail: entry.customMetadata?.thumbnail,
                  size: entry.size,
                }
              : null;
          })
          .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
        const start =
          at === undefined ? 0 : items.findIndex((entry) => entry.key === file.key);
        openMediaViewer(items, Math.max(0, start));
        return;
      }
      openFile(file.key).catch(onError);
    },
    [navigate, onError, playAudioFrom]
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

  // 全盘搜索：递归扫一遍目录树，最多 200 条，够用又不至于把桶翻烂
  useEffect(() => {
    const query = search.trim().toLowerCase();
    if (!scopeAll || !query) {
      setAllResults([]);
      setAllLoading(false);
      return;
    }
    let alive = true;
    setAllLoading(true);
    const timer = window.setTimeout(async () => {
      const acc: FileItem[] = [];
      const walk = async (dir: string, depth: number): Promise<void> => {
        if (!alive || acc.length >= 200 || depth > 4) return;
        let items: FileItem[] = [];
        try {
          items = await fetchPath(dir);
        } catch {
          return;
        }
        for (const item of items) {
          if (!alive || acc.length >= 200) return;
          if (extractFilename(item.key).toLowerCase().includes(query)) {
            acc.push(item);
          }
          if (isDirectory(item) && depth < 4) {
            const next = item.key.endsWith("/") ? item.key : `${item.key}/`;
            await walk(next, depth + 1);
          }
        }
      };
      try {
        await walk("", 0);
      } catch {
        /* 某些目录读不到就跳过 */
      }
      if (!alive) return;
      setAllResults(
        acc.map((file) => ({
          file,
          at: new Date(file.uploaded).getTime() || Date.now(),
        }))
      );
      setAllLoading(false);
    }, 320);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [scopeAll, search]);

  // 搜索框清空时收起全盘模式
  useEffect(() => {
    if (!search.trim()) setScopeAll(false);
  }, [search]);

  // 顶部「更多 → 我分享的链接」
  useEffect(() => {
    const open = () => setSharesOpen(true);
    window.addEventListener("flaredrive:open-shares", open);
    return () => window.removeEventListener("flaredrive:open-shares", open);
  }, []);

  // 相册：扫描结果统一缓存在 app/photos 里，后台预热过就直接秒开
  const photosMounted = visited.includes("photos");
  useEffect(() => {
    if (!photosMounted) return;
    let alive = true;
    const snapshot = photosSnapshot();
    if (snapshot) {
      setPhotoFiles(snapshot);
      setPhotosLoading(false);
    } else {
      setPhotosLoading(true);
    }
    scanPhotos(photoTick > 0)
      .then((next) => {
        if (!alive) return;
        setPhotoFiles(next);
        setPhotosLoading(false);
      })
      .catch(() => {
        if (alive) setPhotosLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [photosMounted, photoTick]);

  // 桌面端键盘：Esc 退出多选、Ctrl/⌘+A 全选、Backspace 回上一级
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable)
        return;
      if (document.querySelector(".MuiDialog-root")) return;
      if (event.key === "Escape" && selecting) {
        setSelecting(false);
        setSelected([]);
        return;
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "a" &&
        selecting
      ) {
        event.preventDefault();
        setSelected(visibleFiles.map((file) => file.key));
        return;
      }
      if (event.key === "Backspace" && section === "files" && !selecting) {
        event.preventDefault();
        goUp();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting, section, visibleFiles, goUp]);

  // 分享：一个 7 天有效的分享页，对方不用登录就能预览/下载
  const handleShare = useCallback(
    async (file: FileItem) => {
      try {
        const path = await signedShareUrl(file.key, {
          ttlSeconds: 7 * 24 * 3600,
        });
        const url = new URL(path, window.location.href).toString();
        pushShare({
          key: file.key,
          name: extractFilename(file.key),
          url,
          exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,
          at: Date.now(),
        });
        if (navigator.share) {
          await navigator.share({ url }).catch(() => undefined);
        } else {
          await navigator.clipboard?.writeText(url).catch(() => undefined);
        }
      } catch (error) {
        onError(error as Error);
      }
    },
    [onError]
  );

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
      invalidatePhotos();
      setPhotoTick((tick) => tick + 1);
      fetchFiles();
      refreshTrash();
    } catch (error) {
      onError(error as Error);
    } finally {
      setDeleteBusy(false);
    }
  };

  /** 不进回收站，直接彻底删除（文件夹连里面的一起删） */
  const submitPurge = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    try {
      const key = deleteTarget.key;
      await purgeItem(deleteTarget);
      forgetEverywhere(key);
      setDeleteTarget(null);
      invalidatePhotos();
      setPhotoTick((tick) => tick + 1);
      fetchFiles();
      refreshTrash();
    } catch (error) {
      onError(error as Error);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleRestore = async (entry: TrashEntry) => {    if (trashBusy) return;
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

  // 列出所有文件夹（最多 3 层、120 个），单选/批量移动共用
  const collectFolders = async () => {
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

  // 打开「移动到…」时列出所有文件夹
  const openMoveDialog = async (file: FileItem) => {
    setMoveTarget(file);
    await collectFolders();
  };

  const exitSelecting = () => {
    setSelecting(false);
    setSelected([]);
  };

  const selectedFiles = useMemo(
    () => visibleFiles.filter((file) => selected.includes(file.key)),
    [visibleFiles, selected]
  );

  const bulkDownload = async () => {
    const targets = selectedFiles.filter((file) => !isDirectory(file));
    for (const file of targets) {
      const name =
        file.key.replace(/\/$/, "").split("/").pop() ??
        extractFilename(file.key) ??
        "file";
      try {
        await downloadFile(file.key, name);
      } catch (error) {
        onError(error as Error);
        break;
      }
    }
    exitSelecting();
  };

  const bulkDelete = async () => {
    if (!selectedFiles.length) return;
    setDeleteBusy(true);
    try {
      for (const file of selectedFiles) {
        await moveToTrash(file);
      }
      await refreshTrash();
      invalidatePhotos();
      setPhotoTick((tick) => tick + 1);
      fetchFiles();
      exitSelecting();
    } catch (error) {
      onError(error as Error);
    } finally {
      setDeleteBusy(false);
    }
  };

  const openBulkMove = async () => {
    if (!selectedFiles.length) return;
    setBulkMoveOpen(true);
    await collectFolders();
  };

  const bulkMoveTo = async (dir: string) => {
    setMoveBusy(true);
    setMovingName(`已选 ${selectedFiles.length} 项`);
    try {
      for (const file of selectedFiles) {
        const isDir = isDirectory(file);
        const dirWithSlash = dir && !dir.endsWith("/") ? `${dir}/` : dir;
        if (isDir && dirWithSlash.startsWith(file.key)) continue;
        const sourceDir = file.key.slice(0, file.key.lastIndexOf("/") + 1);
        if (dirWithSlash === sourceDir) continue;
        await copyPaste(
          file.key,
          `${dirWithSlash}${extractFilename(file.key)}${isDir ? "/" : ""}`,
          true,
          "移动"
        );
      }
      setBulkMoveOpen(false);
      setMoveTarget(null);
      fetchFiles();
      exitSelecting();
    } catch (error) {
      onError(error as Error);
    } finally {
      setMoveBusy(false);
      setMovingName(null);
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
      onDrop={async (e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        const items = e.dataTransfer.items;
        const plain = Array.from(e.dataTransfer.files);
        if (items && items.length) {
          try {
            const tree = await readDroppedTree(items);
            if (tree && tree.length) {
              await uploadDroppedTree(tree, cwd, uploadEnqueue);
              return;
            }
          } catch {
            /* 读不出目录结构就走普通文件上传 */
          }
        }
        uploadEnqueue(...plain.map((file) => ({ file, basedir: cwd })));
      }}
    >
      <Box
        sx={{
          display: { xs: "none", sm: "block" },
          /* 宽屏：这一行的长度和位置是固定的，内容铺开时它不动 */
          "@media (min-width:1600px)": {
            width: "var(--fd-nav-w, 100%)",
            position: "relative",
            left: "var(--fd-nav-shift, 0px)",
            transition: "left .42s cubic-bezier(.16,.9,.3,1)",
          },
        }}
      >
        <SectionNav
          value={section}
          onChange={(next) => {
            if (next === section) return;
            runWithExit(() => {
              setVisited((prev) =>
                prev.includes(next) ? prev : [...prev, next]
              );
              setSection(next);
            }, EXIT_MS);
          }}
          badge={{ trash: trash.length, stars: stars.length }}
        />
      </Box>

      {/* 路径行：左边是路径（或搜索框），右边是所有文件操作，一行装下。
          相册整行不要：新建文件夹、切视图在相册里用不上，去掉后图片直接顶上去 */}
      {section !== "photos" && (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: { xs: 0.4, sm: 0.75 },
          margin: "0 2px 8px",
          marginTop: { xs: "6px", sm: 0 },
        }}
      >
        {section === "files" && (
          <Box
            sx={{
              minWidth: 0,
              flexGrow: 1,
              flexShrink: 1,
              overflowX: "auto",
              overflowY: "hidden",
              scrollbarWidth: "none",
              "&::-webkit-scrollbar": { display: "none" },
            }}
          >
            {searchOpen ? (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  height: { xs: 30, sm: 32 },
                  padding: "0 11px",
                  borderRadius: 999,
                  backgroundColor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(12,15,28,0.7)"
                      : "rgba(255,255,255,0.94)",
                  border: "1px solid",
                  borderColor: "rgba(99,102,241,0.45)",
                  boxShadow: "0 0 0 3px rgba(99,102,241,0.1)",
                }}
              >
                <SearchIcon
                  sx={{ fontSize: 17, color: "text.secondary", flexShrink: 0 }}
                />
                <InputBase
                  autoFocus
                  fullWidth
                  placeholder="搜索文件或文件夹…"
                  value={search}
                  onChange={(event) => onSearchChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      onSearchChange("");
                      setSearchOpen(false);
                    }
                  }}
                  sx={{ fontSize: { xs: 12.5, sm: 13 } }}
                />
              </Box>
            ) : (
              <PathBreadcrumb
                path={cwd}
                onCwdChange={navigate}
                onBack={goUp}
                onDropFile={handleDropOnBreadcrumb}
              />
            )}
          </Box>
        )}

        {section !== "files" && <Box sx={{ flexGrow: 1 }} />}

        <FileTools
          searchOpen={searchOpen}
          onSearchOpenChange={(next) => {
            setSearchOpen(next);
            if (!next) onSearchChange("");
          }}
          showSearch={section === "files"}
          view={view}
          onViewChange={onViewChange}
          mode={mode}
          onToggleMode={onToggleMode}
          onCreateFolder={onCreateFolder}
        />
      </Box>
      )}

      <Box
        ref={scrollRef}
        data-fd="grid"
        className={leaving ? "fd-leave" : undefined}
        sx={{
          flexGrow: 1,
          overflowY: "auto",
          /* 手机：底下压着分区导航 + 音乐条，留够高度（含刘海屏安全区） */
          padding: {
            xs: "0 4px calc(184px + env(safe-area-inset-bottom))",
            sm: "0 4px 24px",
          },
        }}
      >
        <Pane active={section === "files"} mounted={visited.includes("files")}>
          <>
            {search.trim() && (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  margin: "2px 6px 10px",
                  flexWrap: "wrap",
                }}
              >
                <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                  搜索「{search.trim()}」
                </Typography>
                <ButtonBase
                  onClick={() => setScopeAll((value) => !value)}
                  sx={{
                    padding: "4px 11px",
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: scopeAll ? "#fff" : "primary.main",
                    background: scopeAll
                      ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                      : "rgba(99,102,241,0.12)",
                    transition: "background .25s, color .25s",
                  }}
                >
                  {scopeAll ? "正在搜整个网盘" : "只搜当前目录 · 点这里搜全盘"}
                </ButtonBase>
              </Box>
            )}

            {scopeAll && search.trim() ? (
              allLoading ? (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    padding: "18px 8px",
                    color: "text.secondary",
                    fontSize: 12.5,
                  }}
                >
                  <CircularProgress size={18} />
                  正在翻遍整个网盘…
                </Box>
              ) : (
                <LibraryView
                  entries={allResults}
                  starredKeys={starredKeys}
                  onOpen={openLibraryItem}
                  onDownload={handleDownload}
                  onStar={handleToggleStar}
                  onReveal={revealItem}
                  emptyTitle="全盘也没有找到"
                  emptyHint="换个更短的关键词试试，比如只输文件名里的一两个字。"
                />
              )
            ) : (
            <>
            {!loading && visibleFiles.length > 0 && (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  margin: "0 6px 8px",
                  animation: "fdLineIn .5s ease-out both",
                }}
              >
                <Typography
                  data-fd="summary"
                  sx={{
                    display: "block",
                    fontSize: 11.5,
                    color: "text.secondary",
                    minWidth: 0,
                    flexGrow: 1,
                  }}
                >
                  {visibleFiles.filter((file) => isDirectory(file)).length} 个文件夹
                  {" · "}
                  {visibleFiles.filter((file) => !isDirectory(file)).length} 个文件
                  {(() => {
                    const total = visibleFiles
                      .filter((file) => !isDirectory(file))
                      .reduce((sum, file) => sum + (file.size ?? 0), 0);
                    return total > 0 ? ` · 共 ${humanReadableSize(total)}` : "";
                  })()}
                </Typography>
                {/* 长按文件才会进选择模式，这一颗就是退出开关 */}
                {selecting && (
                  <ButtonBase
                    onClick={exitSelecting}
                    sx={{
                      flexShrink: 0,
                      padding: { xs: "3px 9px", sm: "3px 11px" },
                      borderRadius: 999,
                      fontSize: { xs: 11, sm: 11.5 },
                      fontWeight: 700,
                      color: "#fff",
                      background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                      boxShadow: "0 10px 20px -14px rgba(99,102,241,0.9)",
                      animation: "fdLineIn .3s ease-out both",
                    }}
                  >
                    完成
                  </ButtonBase>
                )}
              </Box>
            )}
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
                selectable={selecting}
                selectedKeys={new Set(selected)}
                onLongPress={(file) => {
                  if (selecting) return;
                  setSelecting(true);
                  setSelected([file.key]);
                }}
                onToggleSelect={(file) =>
                  setSelected((prev) =>
                    prev.includes(file.key)
                      ? prev.filter((key) => key !== file.key)
                      : [...prev, file.key]
                  )
                }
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
                onDetails={setDetailTarget}
                onDropDir={(file, dir) => runMove(file, dir)}
                emptyMessage={
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 1.2,
                      height: "46vh",
                      textAlign: "center",
                    }}
                  >
                    <Box
                      sx={{
                        width: 78,
                        height: 78,
                        borderRadius: "26px",
                        display: "grid",
                        placeItems: "center",
                        background:
                          "linear-gradient(150deg, rgba(99,102,241,0.18), rgba(139,92,246,0.12))",
                        border: "1px solid rgba(99,102,241,0.26)",
                        animation:
                          "fdAvatarPop .9s cubic-bezier(.16,.9,.3,1) both",
                      }}
                    >
                      <FolderOpenIcon
                        sx={{ fontSize: 34, color: "primary.main" }}
                      />
                    </Box>
                    <Typography
                      sx={{ fontSize: 14.5, fontWeight: 700, marginTop: 0.5 }}
                    >
                      {search ? "没有找到匹配的文件" : "这里是空的"}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ fontSize: 12.5, color: "text.secondary", maxWidth: 270 }}
                    >
                      {search
                        ? "换个关键词试试，或者清空搜索框看看全部文件。"
                        : "把文件拖进来就能上传，也可以点下面的按钮开始。"}
                    </Typography>
                    <Box sx={{ display: "flex", gap: 1, marginTop: 1 }}>
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<CloudUploadIcon />}
                        onClick={() => setShowUploadDrawer(true)}
                        sx={{ borderRadius: 999, fontSize: 12.5 }}
                      >
                        上传文件
                      </Button>
                      <Button
                        variant="outlined"
                        size="small"
                        onClick={() => setCreateFolderOpen(true)}
                        sx={{ borderRadius: 999, fontSize: 12.5 }}
                      >
                        新建文件夹
                      </Button>
                    </Box>
                  </Box>
                }
              />
            )}
            </>
            )}
          </>
        </Pane>

        <Pane active={section === "recent"} mounted={visited.includes("recent")}>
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
        </Pane>

        <Pane active={section === "photos"} mounted={visited.includes("photos")}>
          <PhotosView
            files={photoFiles}
            loading={photosLoading}
            onOpen={openLibraryItem}
            onUpload={() => setShowUploadDrawer(true)}
          />
        </Pane>

        <Pane active={section === "stars"} mounted={visited.includes("stars")}>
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
        </Pane>

        <Pane active={section === "trash"} mounted={visited.includes("trash")}>
          <TrashView
            entries={trash}
            loading={trashLoading}
            busyId={trashBusy}
            onRestore={handleRestore}
            onPurge={handlePurge}
            onEmpty={handleEmptyTrash}
          />
        </Pane>

        <Pane active={section === "storage"} mounted={visited.includes("storage")}>
          <StorageView />
        </Pane>
      </Box>

      {/* 手机上分区导航固定在底部，像个正经的 App */}
      {!selecting && (
        <Box
          sx={{
            display: { xs: "block", sm: "none" },
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1100,
          }}
        >
          <SectionNav
            variant="bar"
            value={section}
            onChange={(next) => {
              if (next === section) return;
              runWithExit(() => {
                setVisited((prev) =>
                  prev.includes(next) ? prev : [...prev, next]
                );
                setSection(next);
              }, EXIT_MS);
            }}
            badge={{ trash: trash.length, stars: stars.length }}
          />
        </Box>
      )}

      {section === "files" && !selecting && (
        <Button
          variant="contained"
          startIcon={<NoteAddIcon />}
          sx={{
          position: "fixed",
          bottom: { xs: "calc(152px + env(safe-area-inset-bottom))", sm: 92 },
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
          /* 宽屏右侧栏里已经有记事本页签了，这个浮层按钮就不用了 */
          "@media (min-width:1600px)": { display: "none" },
          /* 手机上记事本挪进右上角那页聊天的页签里，浮层按钮也不要了 */
          "@media (max-width:719.95px)": { display: "none" },
        }}
        onClick={() => setShowTextPadDrawer(true)}
      >
        记事本
      </Button>
      )}

      {section === "files" && !selecting && (
        <UploadDock
          open={showUploadDrawer}
          setOpen={setShowUploadDrawer}
          cwd={cwd}
          onUpload={fetchFiles}
        />
      )}

      {selecting && (
        <Box
          sx={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1300,
            display: "flex",
            alignItems: "center",
            gap: 1,
            padding: "10px 14px calc(10px + env(safe-area-inset-bottom))",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(16,19,34,0.86)"
                : "rgba(255,255,255,0.9)",
            borderTop: "1px solid",
            borderColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.08)"
                : "rgba(99,102,241,0.16)",
            backdropFilter: "blur(20px) saturate(160%)",
            boxShadow: "0 -18px 40px -30px rgba(18,22,45,0.8)",
            animation: "fdLineIn .35s cubic-bezier(.16,.9,.3,1) both",
          }}
        >
          <Typography
            sx={{
              fontSize: 12.5,
              fontWeight: 700,
              flexShrink: 0,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {selected.length ? `已选 ${selected.length} 项` : "点选文件"}
          </Typography>
          <Tooltip title="全选当前目录">
            <span>
              <IconButton
                size="small"
                aria-label="全选"
                onClick={() =>
                  setSelected(
                    selected.length === visibleFiles.length
                      ? []
                      : visibleFiles.map((file) => file.key)
                  )
                }
              >
                <SelectAllIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Box sx={{ flexGrow: 1 }} />
          {/* 手机上卡片没有悬停，重命名就从这条选中栏给一个入口 */}
          <Tooltip title="重命名">
            <span>
              <IconButton
                size="small"
                aria-label="重命名"
                disabled={selectedFiles.length !== 1}
                onClick={() =>
                  selectedFiles.length === 1 && setRenameTarget(selectedFiles[0])
                }
              >
                <RenameIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="下载所选文件">
            <span>
              <IconButton
                size="small"
                aria-label="下载所选"
                disabled={!selectedFiles.some((file) => !isDirectory(file))}
                onClick={bulkDownload}
              >
                <DownloadIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="移动到…">
            <span>
              <IconButton
                size="small"
                aria-label="移动所选"
                disabled={!selected.length}
                onClick={openBulkMove}
              >
                <MoveIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="移到回收站">
            <span>
              <IconButton
                size="small"
                aria-label="删除所选"
                disabled={!selected.length || deleteBusy}
                onClick={bulkDelete}
                sx={{ color: "error.main" }}
              >
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <ButtonBase
            onClick={exitSelecting}
            sx={{
              flexShrink: 0,
              padding: "6px 12px",
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 600,
              color: "primary.main",
              backgroundColor: "rgba(99,102,241,0.12)",
            }}
          >
            <CheckCircleIcon sx={{ fontSize: 16, marginRight: 0.5 }} />
            完成
          </ButtonBase>
        </Box>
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

      <UploadDock
        open={showUploadDrawer}
        setOpen={setShowUploadDrawer}
        cwd={cwd}
        onUpload={fetchFiles}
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
        title="删除"
        danger
        confirmText="移到回收站"
        secondaryText="彻底删除"
        secondaryHint="彻底删除不进回收站，直接销毁，无法还原。"
        onSecondary={submitPurge}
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

      <FileDetailDialog
        file={detailTarget}
        open={Boolean(detailTarget)}
        starred={Boolean(detailTarget && starredKeys.has(detailTarget.key))}
        onClose={() => setDetailTarget(null)}
        onToggleStar={handleToggleStar}
        onShare={handleShare}
        onDownload={handleDownload}
        onReveal={revealItem}
      />

      <MoveFolderDialog
        open={bulkMoveOpen}
        itemName={selectedFiles.length ? `已选 ${selectedFiles.length} 项` : undefined}
        folders={folderOptions}
        currentDir={cwd}
        loading={folderLoading}
        busy={moveBusy}
        onClose={() => setBulkMoveOpen(false)}
        onPick={(dir) => bulkMoveTo(dir)}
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

      <SharesDialog open={sharesOpen} onClose={() => setSharesOpen(false)} />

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



