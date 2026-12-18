import { Box, useMediaQuery } from "@mui/material";

import GreetingBar from "./GreetingBar";
import { DayBucket } from "./app/persona";
import { WeatherInfo } from "./app/weather";

/**
 * 宽屏时左边那一整块空白别浪费：问候卡片直接钉在左栏一直显示，
 * 点它就是「存储 + 回收站 + 账号」。窄屏（没有空白栏）照旧跟在页面流最上面。
 */
export default function GreetingRail({
  nickname,
  weather,
  bucket,
  onOpenHub,
}: {
  nickname: string;
  weather: WeatherInfo | null;
  bucket: DayBucket;
  onOpenHub: () => void;
}) {
  /* 只有左边的空白栏真的装得下这张卡，才把它挪出去 */
  const wide = useMediaQuery("(min-width:1800px)");

  if (!wide) {
    return (
      <GreetingBar
        nickname={nickname}
        weather={weather}
        bucket={bucket}
        onOpenHub={onOpenHub}
      />
    );
  }

  return (
    <Box
      data-fd="greet"
      sx={{
        position: "fixed",
        left: 16,
        top: 14,
        zIndex: 1245,
        animation: "fdGreetIn .6s cubic-bezier(.16,.9,.3,1) both",
      }}
    >
      <GreetingBar
        variant="rail"
        nickname={nickname}
        weather={weather}
        bucket={bucket}
        onOpenHub={onOpenHub}
      />
    </Box>
  );
}
