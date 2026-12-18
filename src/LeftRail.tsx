import { Box } from "@mui/material";

import GreetingBar from "./GreetingBar";
import { AccountHubBody } from "./AccountHub";
import { DayBucket } from "./app/persona";
import { WeatherInfo } from "./app/weather";

/**
 * 宽屏时左边那一整条空白栏：上面是问候卡，下面直接铺着
 * 存储 / 回收站 / 账号（和弹窗里是同一套内容），不用点开就有。
 */
export default function LeftRail({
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
  );
}
