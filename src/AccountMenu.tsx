import { Box, Divider, ListItemIcon, MenuItem } from "@mui/material";
import {
  CleaningServices as CleaningServicesIcon,
  DarkMode as DarkModeIcon,
  LightMode as LightModeIcon,
  Logout as LogoutIcon,
  Person as PersonIcon,
  ShareOutlined as ShareOutlinedIcon,
  Storage as StorageIcon,
} from "@mui/icons-material";

const ICON_SX = { minWidth: "26px !important" } as const;

/**
 * 账号菜单的内容：现在只有问候框一个入口，点开就是存储 + 账号相关操作。
 */
export default function AccountMenuItems({
  close,
  mode,
  onToggleMode,
  onRenameNickname,
  onOpenShares,
  onCleanup,
  onLogout,
  onOpenStorage,
  showThemeItem,
  storageHint,
}: {
  close: () => void;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onRenameNickname: () => void;
  onOpenShares: () => void;
  onCleanup: () => void;
  onLogout: () => void;
  onOpenStorage?: () => void;
  /** 手机上没有独立的主题图标，收进菜单里 */
  showThemeItem?: boolean;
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

      {showThemeItem && (
        <>
          <Divider sx={{ margin: "4px 0" }} />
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
