import { Box } from "@mui/material";

import GreetingBar from "./GreetingBar";
import { AccountHubBody } from "./AccountHub";
import { RailHandle, RailTab } from "./RailHandles";
import { DayBucket } from "./app/persona";
import { WeatherInfo } from "./app/weather";

/**
 * 宽屏时左边那一整条空白栏：上面是问候卡，下面直接铺着
 * 存储 / 回收站 / 账号（和弹窗里是同一套内容），不用点开就有。
 * 不想要的时候可以整条往左边收起来，中间的文件区会顺着占回去。
 */
export default function LeftRail({
  open,
  onToggle,
  nickname,
  weather,
  bucket,
  mode,
  onToggleMode,
  onRenameNickname,
  onOpenShares,
  onCleanup,
  onLogout,
  onError,
}: {
  open: boolean;
  onToggle: () => void;
  nickname: string;
  weather: WeatherInfo | null;
  bucket: DayBucket;
  mode: "light" | "dark";
  onToggleMode: () => void;
  onRenameNickname: () => void;
  onOpenShares: () => void;
  onCleanup: () => void;
  onLogout: () => void;
  onError: (error: Error) => void;
}) {
  return (
    <>
      <Box
        data-fd="leftrail"
        sx={{
          position: "fixed",
          left: 0,
          top: 14,
          bottom: 14,
          zIndex: 1245,
          display: "flex",
          alignItems: "flex-start",
          gap: "6px",
          transform: open ? "none" : "translateX(calc(-100% - 24px))",
          transition: "transform .4s cubic-bezier(.16,.9,.3,1)",
          pointerEvents: open ? "auto" : "none",
        }}
      >
        <Box
          sx={{
            width: 300,
            marginLeft: "16px",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            animation: "fdGreetIn .6s cubic-bezier(.16,.9,.3,1) both",
          }}
        >
          <Box sx={{ flexShrink: 0 }} data-fd="greet">
            <GreetingBar
              variant="rail"
              nickname={nickname}
              weather={weather}
              bucket={bucket}
              /* 左栏下面就是存储和账号，卡片本身不用再开弹窗 */
              onOpenHub={() => undefined}
            />
          </Box>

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

        <RailHandle side="left" title="收起左栏" onClick={onToggle} />
      </Box>

      {!open && <RailTab side="left" title="展开左栏" onClick={onToggle} />}
    </>
  );
}
