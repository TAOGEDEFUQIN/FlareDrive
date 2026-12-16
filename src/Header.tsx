import { useState } from "react";
import {
  Box,
  Divider,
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
  CreateNewFolder as CreateNewFolderIcon,
  DarkMode as DarkModeIcon,
  GridView as GridViewIcon,
  LightMode as LightModeIcon,
  Logout as LogoutIcon,
  MoreHoriz as MoreHorizIcon,
  Search as SearchIcon,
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
}) {
  const [sortAnchor, setSortAnchor] = useState<null | HTMLElement>(null);
  const [moreAnchor, setMoreAnchor] = useState<null | HTMLElement>(null);

  return (
    <Toolbar
      disableGutters
      sx={{
        gap: 1,
        padding: "10px 14px",
        margin: "18px 18px 12px",
        minHeight: "auto",
        borderRadius: "20px",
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

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexGrow: 1,
          minWidth: 0,
          padding: "3px 14px",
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
        >
          <SortIcon />
        </IconButton>
      </Tooltip>

      <Tooltip title={mode === "dark" ? "切换到浅色" : "切换到深色"}>
        <IconButton onClick={onToggleMode} aria-label="切换主题">
          {mode === "dark" ? <LightModeIcon /> : <DarkModeIcon />}
        </IconButton>
      </Tooltip>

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
      >
        <MenuItem
          onClick={() => {
            setMoreAnchor(null);
            onShowProgress();
          }}
        >
          传输进度
        </MenuItem>
        <Divider sx={{ marginY: 0.5 }} />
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
