import { useState } from "react";
import {
  Badge,
  Box,
  ButtonBase,
  IconButton,
  InputBase,
  ListItemIcon,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Check as CheckIcon,
  Close as CloseIcon,
  CloudDownload as CloudDownloadIcon,
  CloudUpload as CloudUploadIcon,
  CreateNewFolder as CreateNewFolderIcon,
  DarkMode as DarkModeIcon,
  GridView as GridViewIcon,
  LightMode as LightModeIcon,
  Logout as LogoutIcon,
  CleaningServices as CleaningServicesIcon,
  MoreHoriz as MoreHorizIcon,
  Person as PersonIcon,
  Search as SearchIcon,
  ShareOutlined as ShareOutlinedIcon,
  Sort as SortIcon,
  SwapVert as SwapVertIcon,
  ViewList as ViewListIcon,
} from "@mui/icons-material";

export type ViewMode = "grid" | "list";
export type SortKey =
  | "custom"
  | "name-asc"
  | "name-desc"
  | "time-desc"
  | "time-asc"
  | "size-desc"
  | "size-asc";

export const SORT_LABELS: Record<SortKey, string> = {
  custom: "自定义顺序（拖动调整）",
  "name-asc": "名称 A→Z",
  "name-desc": "名称 Z→A",
  "time-desc": "最新优先",
  "time-asc": "最早优先",
  "size-desc": "从大到小",
  "size-asc": "从小到大",
};

function Header({
  search,
  onSearchChange,
  view,
  onViewChange,
  sort,
  onSortChange,
  mode,
  onToggleMode,
  onShowProgress,
  onLogout,
  onCreateFolder,
  transferCount,
  transferPercent,
  transferType,
  nickname,
  onRenameNickname,
  onCleanup,
  onOpenShares,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  view: ViewMode;
  onViewChange: (value: ViewMode) => void;
  sort: SortKey;
  onSortChange: (value: SortKey) => void;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onShowProgress: () => void;
  onLogout: () => void;
  onCreateFolder: () => void;
  transferCount: number;
  transferPercent: number;
  transferType: "upload" | "download";
  nickname: string;
  onRenameNickname: () => void;
  onCleanup: () => void;
  onOpenShares: () => void;
}) {
  const [sortAnchor, setSortAnchor] = useState<null | HTMLElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreAnchor, setMoreAnchor] = useState<null | HTMLElement>(null);

  return (
    <Toolbar
      disableGutters
      data-fd="toolbar"
      sx={{
        gap: { xs: 0.75, sm: 1 },
        rowGap: { xs: 0.75, sm: 1 },
        margin: { xs: "8px 12px", sm: "12px 18px 12px" },
        padding: { xs: "6px 8px", sm: "10px 14px" },
        "& .MuiIconButton-root": { padding: { xs: "6px", sm: "8px" } },
        minHeight: "auto",
        flexWrap: { xs: "wrap", sm: "nowrap" },
        borderRadius: "20px",
        animation: "fdToolbarIn 1s cubic-bezier(.16,.9,.3,1) .22s both",
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(24,27,45,0.72)"
            : "rgba(255,255,255,0.72)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.08)"
            : "rgba(255,255,255,0.9)",
        boxShadow: "0 20px 45px -34px rgba(18,22,45,0.6)",
        backdropFilter: "blur(18px) saturate(160%)",
        position: "sticky",
        top: 12,
        zIndex: 10,
      }}
    >
      <Typography
        variant="h6"
        sx={{
          display: { xs: "none", sm: "block" },
          whiteSpace: "nowrap",
          backgroundImage: "linear-gradient(135deg,#6366f1,#8b5cf6)",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          fontSize: 17,
          marginRight: 0.5,
        }}
      >
        Flare Drive
      </Typography>

      {nickname && (
        <Typography
          sx={{
            display: { xs: "none", lg: "block" },
            whiteSpace: "nowrap",
            fontSize: 12,
            fontWeight: 600,
            color: "text.secondary",
            padding: "4px 10px",
            borderRadius: 999,
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          {nickname}
        </Typography>
      )}

      <Box
        sx={{
          display: { xs: searchOpen ? "flex" : "none", sm: "flex" },
          alignItems: "center",
          gap: 1,
          flexGrow: 1,
          order: { xs: 3, sm: 0 },
          flexBasis: { xs: "100%", sm: "auto" },
          minWidth: 0,
          padding: { xs: "2px 12px", sm: "3px 14px" },
          height: { xs: 38, sm: "auto" },
          borderRadius: 999,
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(12,15,28,0.65)"
              : "rgba(255,255,255,0.92)",
          border: "1px solid",
          borderColor: "divider",
          "&:focus-within": {
            borderColor: "rgba(99,102,241,0.55)",
            boxShadow: "0 0 0 4px rgba(99,102,241,0.13)",
          },
        }}
      >
        <SearchIcon fontSize="small" sx={{ color: "text.secondary" }} />
        <InputBase
          fullWidth
          autoFocus={searchOpen}
          placeholder="搜索文件或文件夹…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          sx={{ fontSize: 13.5 }}
        />
      </Box>

      <Tooltip title="新建文件夹">
        <IconButton onClick={onCreateFolder} aria-label="新建文件夹">
          <CreateNewFolderIcon />
        </IconButton>
      </Tooltip>

      {/* 手机上搜索收成一个图标，点开才展开输入框，省下一整行高度 */}
      <IconButton
        aria-label="搜索"
        onClick={() => setSearchOpen((open) => !open)}
        sx={{ display: { xs: "inline-flex", sm: "none" } }}
      >
        {searchOpen ? <CloseIcon /> : <SearchIcon />}
      </IconButton>

      <Tooltip title={view === "grid" ? "切换为列表" : "切换为卡片"}>
        <IconButton
          onClick={() => onViewChange(view === "grid" ? "list" : "grid")}
          aria-label="切换视图"
        >
          {view === "grid" ? <ViewListIcon /> : <GridViewIcon />}
        </IconButton>
      </Tooltip>

      <Tooltip title="排序">
        <IconButton
          onClick={(e) => setSortAnchor(e.currentTarget)}
          aria-label="排序"
          sx={{ display: { xs: "none", sm: "inline-flex" } }}
        >
          <SortIcon />
        </IconButton>
      </Tooltip>

      <Tooltip title={mode === "dark" ? "切换到浅色" : "切换到深色"}>
        <IconButton
          onClick={onToggleMode}
          aria-label="切换主题"
          sx={{ display: { xs: "none", sm: "inline-flex" } }}
        >
          {mode === "dark" ? <LightModeIcon /> : <DarkModeIcon />}
        </IconButton>
      </Tooltip>

      {/* 上传 / 下载入口常驻工具栏，不再藏进“更多” */}
      <ButtonBase
        onClick={onShowProgress}
        aria-label="传输进度"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.75,
          padding: "6px 12px 6px 10px",
          borderRadius: 999,
          flexShrink: 0,
          border: "1px solid",
          borderColor:
            transferCount > 0
              ? "rgba(99,102,241,0.55)"
              : (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(99,102,241,0.22)",
          backgroundColor: (theme) =>
            transferCount > 0
              ? "rgba(99,102,241,0.12)"
              : theme.palette.mode === "dark"
              ? "rgba(12,15,28,0.5)"
              : "rgba(255,255,255,0.7)",
          "&:hover": { backgroundColor: "rgba(99,102,241,0.18)" },
        }}
      >
        <Badge
          badgeContent={transferCount}
          color="primary"
          overlap="circular"
          sx={{ "& .MuiBadge-badge": { fontSize: 10, height: 16, minWidth: 16 } }}
        >
          {transferType === "download" ? (
            <CloudDownloadIcon sx={{ fontSize: 20, color: "primary.main" }} />
          ) : (
            <CloudUploadIcon sx={{ fontSize: 20, color: "primary.main" }} />
          )}
        </Badge>
        <Typography
          sx={{
            display: { xs: "none", sm: "block" },
            fontSize: 12.5,
            fontWeight: 600,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {transferCount > 0 ? `${transferPercent.toFixed(0)}%` : "传输"}
        </Typography>
      </ButtonBase>

      <IconButton
        aria-label="更多"
        onClick={(e) => setMoreAnchor(e.currentTarget)}
      >
        <MoreHorizIcon />
      </IconButton>

      <Menu
        anchorEl={sortAnchor}
        open={Boolean(sortAnchor)}
        onClose={() => setSortAnchor(null)}
      >
        {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
          <MenuItem
            key={key}
            selected={key === sort}
            onClick={() => {
              onSortChange(key);
              setSortAnchor(null);
            }}
          >
            <ListItemIcon sx={{ minWidth: "26px !important" }}>
              {key === sort ? (
                <CheckIcon fontSize="small" />
              ) : (
                <SwapVertIcon fontSize="small" />
              )}
            </ListItemIcon>
            {SORT_LABELS[key]}
          </MenuItem>
        ))}
      </Menu>

      <Menu
        anchorEl={moreAnchor}
        open={Boolean(moreAnchor)}
        onClose={() => setMoreAnchor(null)}
        MenuListProps={{ sx: { paddingTop: "4px", paddingBottom: "4px" } }}
      >
        <Box
          sx={{
            display: { xs: "block", sm: "none" },
            padding: "6px 16px 2px",
            fontSize: 11.5,
            fontWeight: 700,
            color: "text.secondary",
          }}
        >
          排序方式
        </Box>
        {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
          <MenuItem
            key={key}
            selected={key === sort}
            sx={{ display: { xs: "flex", sm: "none" } }}
            onClick={() => {
              onSortChange(key);
              setMoreAnchor(null);
            }}
          >
            <ListItemIcon sx={{ minWidth: "26px !important" }}>
              {key === sort ? (
                <CheckIcon fontSize="small" />
              ) : (
                <SwapVertIcon fontSize="small" />
              )}
            </ListItemIcon>
            {SORT_LABELS[key]}
          </MenuItem>
        ))}
        <MenuItem
          sx={{ display: { xs: "flex", sm: "none" } }}
          onClick={() => {
            setMoreAnchor(null);
            onToggleMode();
          }}
        >
          <ListItemIcon sx={{ minWidth: "26px !important" }}>
            {mode === "dark" ? (
              <LightModeIcon fontSize="small" />
            ) : (
              <DarkModeIcon fontSize="small" />
            )}
          </ListItemIcon>
          {mode === "dark" ? "切换到浅色" : "切换到深色"}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMoreAnchor(null);
            onRenameNickname();
          }}
        >
          <ListItemIcon sx={{ minWidth: "26px !important" }}>
            <PersonIcon fontSize="small" />
          </ListItemIcon>
          修改昵称
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMoreAnchor(null);
            onOpenShares();
          }}
        >
          <ListItemIcon sx={{ minWidth: "26px !important" }}>
            <ShareOutlinedIcon fontSize="small" />
          </ListItemIcon>
          我分享的链接
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMoreAnchor(null);
            onCleanup();
          }}
        >
          <ListItemIcon sx={{ minWidth: "26px !important" }}>
            <CleaningServicesIcon fontSize="small" />
          </ListItemIcon>
          清理残留分片
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMoreAnchor(null);
            onLogout();
          }}
        >
          <ListItemIcon sx={{ minWidth: "26px !important" }}>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          切换账号
        </MenuItem>
      </Menu>
    </Toolbar>
  );
}

export default Header;


