import { Box, Divider, ListItemIcon, MenuItem } from "@mui/material";
import {
  Check as CheckIcon,
  CleaningServices as CleaningServicesIcon,
  DarkMode as DarkModeIcon,
  LightMode as LightModeIcon,
  Logout as LogoutIcon,
  Person as PersonIcon,
  ShareOutlined as ShareOutlinedIcon,
  Storage as StorageIcon,
  SwapVert as SwapVertIcon,
} from "@mui/icons-material";
import { SORT_LABELS, SortKey } from "./Header";

const ICON_SX = { minWidth: "26px !important" } as const;

/**
 * 账号菜单的内容：问候框点开和右上角「···」共用同一份，
 * 避免两处的条目各写一遍后走形。
 */
export default function AccountMenuItems({
  close,
  mode,
  onToggleMode,
  sort,
  onSortChange,
  onRenameNickname,
  onOpenShares,
  onCleanup,
  onLogout,
  onOpenStorage,
  showCompactSort,
  storageHint,
}: {
  close: () => void;
  mode: "light" | "dark";
  onToggleMode: () => void;
  sort: SortKey;
  onSortChange: (value: SortKey) => void;
  onRenameNickname: () => void;
  onOpenShares: () => void;
  onCleanup: () => void;
  onLogout: () => void;
  onOpenStorage?: () => void;
  /** 手机上没有独立的排序/主题图标，收进菜单里 */
  showCompactSort?: boolean;
  storageHint?: string;
}) {
  return (
    <>
      {onOpenStorage && (
        <MenuItem
          onClick={() => {
            close();
            onOpenStorage();
          }}
        >
          <ListItemIcon sx={ICON_SX}>
            <StorageIcon fontSize="small" />
          </ListItemIcon>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.75 }}>
            存储空间
            {storageHint && (
              <Box
                component="span"
                sx={{ fontSize: 11, color: "text.secondary" }}
              >
                {storageHint}
              </Box>
            )}
          </Box>
        </MenuItem>
      )}

      {showCompactSort && (
        <>
          <Divider sx={{ margin: "4px 0" }} />
          <Box
            sx={{
              padding: "4px 16px 2px",
              fontSize: 11.5,
              fontWeight: 700,
              color: "text.secondary",
              display: { xs: "block", sm: "none" },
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
                close();
              }}
            >
              <ListItemIcon sx={ICON_SX}>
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
              close();
              onToggleMode();
            }}
          >
            <ListItemIcon sx={ICON_SX}>
              {mode === "dark" ? (
                <LightModeIcon fontSize="small" />
              ) : (
                <DarkModeIcon fontSize="small" />
              )}
            </ListItemIcon>
            {mode === "dark" ? "切换到浅色" : "切换到深色"}
          </MenuItem>
        </>
      )}

      <Divider sx={{ margin: "4px 0" }} />

      <MenuItem
        onClick={() => {
          close();
          onRenameNickname();
        }}
      >
        <ListItemIcon sx={ICON_SX}>
          <PersonIcon fontSize="small" />
        </ListItemIcon>
        修改昵称
      </MenuItem>
      <MenuItem
        onClick={() => {
          close();
          onOpenShares();
        }}
      >
        <ListItemIcon sx={ICON_SX}>
          <ShareOutlinedIcon fontSize="small" />
        </ListItemIcon>
        我分享的链接
      </MenuItem>
      <MenuItem
        onClick={() => {
          close();
          onCleanup();
        }}
      >
        <ListItemIcon sx={ICON_SX}>
          <CleaningServicesIcon fontSize="small" />
        </ListItemIcon>
        清理残留分片
      </MenuItem>
      <MenuItem
        onClick={() => {
          close();
          onLogout();
        }}
      >
        <ListItemIcon sx={ICON_SX}>
          <LogoutIcon fontSize="small" />
        </ListItemIcon>
        切换账号
      </MenuItem>
    </>
  );
}
