import { Box, IconButton, Tooltip } from "@mui/material";
import {
  Close as CloseIcon,
  CreateNewFolder as CreateNewFolderIcon,
  DarkMode as DarkModeIcon,
  GridView as GridViewIcon,
  LightMode as LightModeIcon,
  Search as SearchIcon,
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
  mode,
  onToggleMode,
  onCreateFolder,
}: {
  searchOpen: boolean;
  onSearchOpenChange: (value: boolean) => void;
  showSearch: boolean;
  view: ViewMode;
  onViewChange: (value: ViewMode) => void;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onCreateFolder: () => void;
}) {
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

      <Tooltip title={mode === "dark" ? "切换到浅色" : "切换到深色"}>
        <IconButton
          onClick={onToggleMode}
          aria-label="切换主题"
          sx={{ display: { xs: "none", sm: "inline-flex" } }}
        >
          {mode === "dark" ? <LightModeIcon /> : <DarkModeIcon />}
        </IconButton>
      </Tooltip>

    </Box>
  );
}

export default Header;
