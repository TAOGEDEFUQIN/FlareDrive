import { useState } from "react";
import {
  Badge,
  Box,
  ButtonBase,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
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

/**
 * 路径行的右侧工具组：搜索只留一个图标，点开才铺开输入框，
 * 其余操作都在这一行里，不再单独占顶部一整行。
 */
function Header({
  searchOpen,
  onSearchOpenChange,
  showSearch,
  view,
  onViewChange,
  sort,
  onSortChange,
  mode,
  onToggleMode,
  onCreateFolder,
  transferCount,
  transferPercent,
  transferType,
}: {
  searchOpen: boolean;
  onSearchOpenChange: (value: boolean) => void;
  showSearch: boolean;
  view: ViewMode;
  onViewChange: (value: ViewMode) => void;
  sort: SortKey;
  onSortChange: (value: SortKey) => void;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onCreateFolder: () => void;
  transferCount: number;
  transferPercent: number;
  transferType: "upload" | "download";
}) {
  const [sortAnchor, setSortAnchor] = useState<null | HTMLElement>(null);

  return (
    <Box
      data-fd="toolbar"
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: { xs: 0.25, sm: 0.4 },
        flexShrink: 0,
        "& .MuiIconButton-root": {
          padding: { xs: "5px", sm: "6px" },
          borderRadius: "10px",
        },
        "& .MuiSvgIcon-root": { fontSize: { xs: 19, sm: 20 } },
      }}
    >
      {showSearch && (
        <Tooltip title={searchOpen ? "关闭搜索" : "搜索"}>
          <IconButton
            aria-label="搜索"
            onClick={() => onSearchOpenChange(!searchOpen)}
            sx={
              searchOpen
                ? {
                    color: "primary.main",
                    backgroundColor: "rgba(99,102,241,0.14)",
                  }
                : undefined
            }
          >
            {searchOpen ? <CloseIcon /> : <SearchIcon />}
          </IconButton>
        </Tooltip>
      )}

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

      {/* 上传 / 下载入口常驻，手机上只留图标 */}
      <ButtonBase
        onClick={() => window.dispatchEvent(new Event("flaredrive:show-progress"))}
        aria-label="传输进度"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.6,
          padding: { xs: "4px 7px 4px 5px", sm: "5px 11px 5px 9px" },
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
            <CloudDownloadIcon sx={{ fontSize: 19, color: "primary.main" }} />
          ) : (
            <CloudUploadIcon sx={{ fontSize: 19, color: "primary.main" }} />
          )}
        </Badge>
        <Typography
          sx={{
            display: { xs: "none", sm: "block" },
            fontSize: 12,
            fontWeight: 600,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {transferCount > 0 ? `${transferPercent.toFixed(0)}%` : "传输"}
        </Typography>
      </ButtonBase>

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
    </Box>
  );
}

export default Header;
