import { Box } from "@mui/material";

import GreetingBar from "./GreetingBar";
import { AccountHubBody } from "./AccountHub";
import UploadDock from "./UploadDrawer";
import { RailHandle, RailTab } from "./RailHandles";
import { DayBucket } from "./app/persona";
import { WeatherInfo } from "./app/weather";

/**
 * 宽屏时左边那一整条空白栏：上面是问候卡，下面直接铺着
 * 存储 / 回收站 / 账号（和弹窗里是同一套内容），不用点开就有。
 * 顶上的问候卡常驻不动，只有下面这张卡可以往左边收起来。
 */
export default function LeftRail({
  open,
  onToggle,
  nickname,
  avatar,
  weather,
  bucket,
  mode,
  onToggleMode,
  onRenameNickname,
  onOpenShares,
  onCleanup,
  onLogout,
  onError,
  cwd,
  onUpload,
}: {
  open: boolean;
  onToggle: () => void;
  nickname: string;
  avatar?: string;
  weather: WeatherInfo | null;
  bucket: DayBucket;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onRenameNickname: () => void;
  onOpenShares: () => void;
  onCleanup: () => void;
  onLogout: () => void;
  onError: (error: Error) => void;
  cwd: string;
  onUpload: () => void;
}) {
  return (
    <>
      <Box
        data-fd="leftrail"
        sx={{
          position: "fixed",
          left: 16,
          top: 14,
          bottom: 14,
          width: 300,
          zIndex: 1245,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        {/* 顶部问候卡：不参与收起，一直在 */}
        <Box sx={{ flexShrink: 0 }} data-fd="greet">
          <GreetingBar
            variant="rail"
            nickname={nickname}
            avatar={avatar}
            weather={weather}
            bucket={bucket}
            /* 左栏下面就是存储和账号，卡片本身不用再开弹窗 */
            onOpenHub={() => undefined}
          />
        </Box>

        {/* 下面这张卡（存储/回收站/账号）可以整块往屏幕外收 */}
        <Box
          sx={{
            position: "relative",
            flexGrow: 1,
            minHeight: 0,
            display: "flex",
            alignItems: "stretch",
            transform: open ? "none" : "translateX(calc(-100% - 44px))",
            transition: "transform .42s cubic-bezier(.16,.9,.3,1)",
            pointerEvents: open ? "auto" : "none",
          }}
        >
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              animation: "fdGreetIn .62s cubic-bezier(.16,.9,.3,1) .12s both",
            }}
          >
            <Box sx={{ flex: 1, minHeight: 0, display: "flex" }}>
              <AccountHubBody
                active
                compact
                mode={mode}
                onToggleMode={onToggleMode}
                onRenameNickname={onRenameNickname}
                onOpenShares={onOpenShares}
                onCleanup={onCleanup}
                onLogout={onLogout}
                onError={onError}
              />
            </Box>
            {/* 上传入口直接铺在栏底，跟着这一栏一起收放 */}
            <Box sx={{ flexShrink: 0 }}>
              <UploadDock inline cwd={cwd} onUpload={onUpload} />
            </Box>
          </Box>
          <Box sx={{ position: "absolute", right: -24, top: "50%", marginTop: "-28px" }}>
            <RailHandle side="left" title="收起左栏" onClick={onToggle} />
          </Box>
        </Box>
      </Box>

      {!open && <RailTab side="left" title="展开左栏" onClick={onToggle} />}
    </>
  );
}
