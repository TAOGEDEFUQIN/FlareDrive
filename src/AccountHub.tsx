import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Box,
  ButtonBase,
  CircularProgress,
  Dialog,
  IconButton,
  Typography,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CloudQueueRoundedIcon from "@mui/icons-material/CloudQueueRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";

import StorageView from "./StorageView";
import TrashView from "./TrashView";
import AccountMenuItems from "./AccountMenu";
import { forgetEverywhere } from "./app/library";
import {
  TRASH_EVENT,
  TrashEntry,
  emptyTrash,
  listTrash,
  purgeEntry,
  restoreEntry,
  trashSnapshot,
} from "./app/trash";

export type HubTab = "storage" | "trash" | "account";

const TABS: { key: HubTab; label: string; icon: ReactNode }[] = [
  { key: "storage", label: "存储", icon: <CloudQueueRoundedIcon /> },
  { key: "trash", label: "回收站", icon: <DeleteOutlineRoundedIcon /> },
  { key: "account", label: "账号", icon: <PersonOutlineRoundedIcon /> },
];

type HubBodyProps = {
  /** 面板是不是正被看着：只有看着的时候才去拉回收站、才响应刷新事件 */
  active: boolean;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onRenameNickname: () => void;
  onOpenShares: () => void;
  onCleanup: () => void;
  onLogout: () => void;
  onError: (error: Error) => void;
  /** 窄屏弹窗里点菜单项后要收起来；左栏常驻时不需要 */
  onClose?: () => void;
  /** 左栏那一条很窄，间距和内边距都收一收 */
  compact?: boolean;
};

/**
 * 存储 / 回收站 / 账号 三块内容本体：
 * 窄屏用在弹出的面板里，宽屏直接铺在左边那一栏，一直看得见。
 */
export function AccountHubBody({
  active,
  mode,
  onToggleMode,
  onRenameNickname,
  onOpenShares,
  onCleanup,
  onLogout,
  onError,
  onClose,
  compact = false,
}: HubBodyProps) {
  const [tab, setTab] = useState<HubTab>("storage");
  const [entries, setEntries] = useState<TrashEntry[]>(
    () => trashSnapshot() ?? []
  );
  const [loading, setLoading] = useState(() => !trashSnapshot());
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTrash = useCallback(
    async (force = false) => {
      const cached = trashSnapshot();
      if (cached) setEntries(cached);
      setLoading(!cached);
      try {
        setEntries(await listTrash(force));
      } catch (error) {
        onError(error as Error);
      } finally {
        setLoading(false);
      }
    },
    [onError]
  );

  // 每次真正看到它都回到存储页，跟「点开就是存储」的预期一致
  useEffect(() => {
    if (active) setTab("storage");
  }, [active]);

  useEffect(() => {
    if (!active || tab !== "trash") return;
    void loadTrash(false);
  }, [active, tab, loadTrash]);

  useEffect(() => {
    if (!active) return;
    const sync = () => {
      if (tab === "trash") void loadTrash(true);
    };
    window.addEventListener(TRASH_EVENT, sync);
    return () => window.removeEventListener(TRASH_EVENT, sync);
  }, [active, tab, loadTrash]);

  const refreshFiles = () => {
    window.dispatchEvent(new Event("flaredrive:refresh"));
  };

  const handleRestore = async (entry: TrashEntry) => {
    if (busyId) return;
    setBusyId(entry.id);
    try {
      await restoreEntry(entry);
      await loadTrash(true);
      refreshFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setBusyId(null);
    }
  };

  const handlePurge = async (entry: TrashEntry) => {
    if (busyId) return;
    setBusyId(entry.id);
    try {
      await purgeEntry(entry);
      forgetEverywhere(entry.originalKey);
      await loadTrash(true);
      refreshFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setBusyId(null);
    }
  };

  const handleEmpty = async () => {
    if (busyId) return;
    setBusyId("all");
    try {
      entries.forEach((entry) => forgetEverywhere(entry.originalKey));
      await emptyTrash();
      await loadTrash(true);
      refreshFiles();
    } catch (error) {
      onError(error as Error);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        flex: 1,
        ...(compact
          ? {
              borderRadius: "20px",
              backgroundColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(20,23,40,0.72)"
                  : "rgba(255,255,255,0.72)",
              border: "1px solid",
              borderColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.07)"
                  : "rgba(255,255,255,0.9)",
              boxShadow: "0 18px 40px -34px rgba(18,22,45,0.7)",
              backdropFilter: "blur(18px) saturate(160%)",
              overflow: "hidden",
            }
          : {}),
      }}
    >
      {/* 三个分区 */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: compact ? 0.4 : 0.5,
          margin: compact ? "8px 8px 4px" : { xs: "2px 14px 6px", sm: "2px 20px 8px" },
          padding: "3px",
          borderRadius: "14px",
          flexShrink: 0,
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.05)"
              : "rgba(99,102,241,0.08)",
        }}
      >
        {TABS.map((item) => {
          const activeTab = item.key === tab;
          return (
            <ButtonBase
              key={item.key}
              onClick={() => setTab(item.key)}
              sx={{
                flex: 1,
                minWidth: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: compact ? 0.35 : 0.6,
                padding: compact ? "6px 2px" : "7px 6px",
                borderRadius: "11px",
                fontSize: compact ? 11.5 : 12.5,
                fontWeight: activeTab ? 700 : 600,
                color: activeTab ? "#fff" : "text.secondary",
                background: activeTab
                  ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                  : "transparent",
                boxShadow: activeTab
                  ? "0 12px 24px -18px rgba(99,102,241,0.95)"
                  : "none",
                transition:
                  "background .32s cubic-bezier(.16,.9,.3,1), color .3s",
                "& svg": { fontSize: compact ? 14 : 16 },
                "&:hover": {
                  color: activeTab ? "#fff" : "text.primary",
                },
              }}
            >
              {item.icon}
              {item.label}
              {item.key === "trash" && entries.length > 0 && (
                <Box
                  component="span"
                  sx={{
                    minWidth: 15,
                    height: 15,
                    padding: "0 4px",
                    borderRadius: 999,
                    fontSize: 10,
                    lineHeight: "15px",
                    fontWeight: 700,
                    backgroundColor: activeTab
                      ? "rgba(255,255,255,0.3)"
                      : "rgba(99,102,241,0.18)",
                    color: activeTab ? "#fff" : "primary.main",
                  }}
                >
                  {entries.length > 99 ? "99+" : entries.length}
                </Box>
              )}
            </ButtonBase>
          );
        })}
      </Box>

      {/* 内容区 */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overscrollBehavior: "contain",
          padding: compact
            ? "2px 10px 12px"
            : {
                xs: "4px 14px calc(18px + env(safe-area-inset-bottom))",
                sm: "4px 20px 20px",
              },
          scrollbarWidth: "thin",
        }}
      >
        <Box
          key={tab}
          sx={{ animation: "fdRise .42s cubic-bezier(.16,.9,.3,1) both" }}
        >
          {tab === "storage" && <StorageView />}

          {tab === "trash" && (
            <TrashView
              entries={entries}
              loading={loading}
              busyId={busyId}
              onRestore={handleRestore}
              onPurge={handlePurge}
              onEmpty={handleEmpty}
            />
          )}

          {tab === "account" && (
            <Box
              sx={{
                "& .MuiMenuItem-root": {
                  borderRadius: "13px",
                  margin: "3px 0",
                  fontSize: compact ? 13 : 14,
                  paddingTop: compact ? "7px" : "9px",
                  paddingBottom: compact ? "7px" : "9px",
                },
                "& .MuiDivider-root": { margin: "6px 0" },
              }}
            >
              <AccountMenuItems
                close={() => onClose?.()}
                mode={mode}
                onToggleMode={onToggleMode}
                showThemeItem
                onRenameNickname={onRenameNickname}
                onOpenShares={onOpenShares}
                onCleanup={onCleanup}
                onLogout={onLogout}
              />
            </Box>
          )}
        </Box>
      </Box>

      {tab === "trash" && busyId === "all" && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 1,
            padding: "6px 0 10px",
            fontSize: 12,
            color: "text.secondary",
          }}
        >
          <CircularProgress size={13} />
          正在清空回收站…
        </Box>
      )}
    </Box>
  );
}

/**
 * 窄屏：点问候框弹出的「一体化」面板
 * （存储统计、回收站、账号操作都在这里，分区导航就不用再留这两个入口）
 */
export default function AccountHub({
  open,
  onClose,
  nickname,
  mode,
  onToggleMode,
  onRenameNickname,
  onOpenShares,
  onCleanup,
  onLogout,
  onError,
}: Omit<HubBodyProps, "active" | "compact"> & {
  open: boolean;
  nickname: string;
}) {
  const name = nickname.trim() || "朋友";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      sx={{
        "& .MuiDialog-container": {
          alignItems: { xs: "flex-end", sm: "center" },
        },
        "& .MuiDialog-paper": {
          borderRadius: { xs: "24px 24px 0 0", sm: "26px" },
          maxHeight: { xs: "92vh", sm: "86vh" },
          display: "flex",
          flexDirection: "column",
          backgroundImage: "none",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(16,19,34,0.97)"
              : "rgba(255,255,255,0.97)",
          border: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.95)",
          boxShadow: "0 40px 80px -50px rgba(18,22,45,0.9)",
          backdropFilter: "blur(24px) saturate(160%)",
          overflow: "hidden",
        },
      }}
    >
      {/* 手机上是从底下顶上来的面板，加一道拖手好认 */}
      <Box
        sx={{
          display: { xs: "flex", sm: "none" },
          justifyContent: "center",
          padding: "8px 0 0",
          flexShrink: 0,
        }}
      >
        <Box
          sx={{
            width: 38,
            height: 4,
            borderRadius: 999,
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.2)"
                : "rgba(18,22,45,0.14)",
          }}
        />
      </Box>

      {/* 头部：问候 + 关闭 */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.15,
          padding: { xs: "14px 14px 8px", sm: "18px 20px 10px" },
        }}
      >
        <Box
          sx={{
            width: 34,
            height: 34,
            flexShrink: 0,
            borderRadius: "11px",
            display: "grid",
            placeItems: "center",
            background: "linear-gradient(135deg,#6366f1,#a855f7)",
            color: "#fff",
            fontWeight: 700,
            fontSize: 15,
            boxShadow: "0 12px 22px -14px rgba(99,102,241,0.9)",
          }}
        >
          {name.slice(0, 1).toUpperCase()}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            sx={{
              fontSize: 15.5,
              fontWeight: 700,
              lineHeight: 1.25,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {name}
          </Typography>
          <Typography
            sx={{ fontSize: 11.5, color: "text.secondary", lineHeight: 1.3 }}
          >
            存储、回收站与账号
          </Typography>
        </Box>
        <IconButton
          size="small"
          onClick={onClose}
          aria-label="关闭"
          sx={{ color: "text.secondary" }}
        >
          <CloseRoundedIcon sx={{ fontSize: 19 }} />
        </IconButton>
      </Box>

      <AccountHubBody
        active={open}
        mode={mode}
        onToggleMode={onToggleMode}
        onRenameNickname={onRenameNickname}
        onOpenShares={onOpenShares}
        onCleanup={onCleanup}
        onLogout={onLogout}
        onError={onError}
        onClose={onClose}
      />
    </Dialog>
  );
}
