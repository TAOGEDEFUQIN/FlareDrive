import { Box, ButtonBase, Tooltip, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";

import GreetingBar from "./GreetingBar";
import { DayBucket } from "./app/persona";
import { WeatherInfo } from "./app/weather";

/**
 * 宽屏时左边那一整块空白别浪费：问候收成一个头像钉在左栏，
 * 点一下原地展开成完整的问候卡片，再点卡片才进「存储 + 回收站 + 账号」。
 * 窄屏（没有空白栏）照旧跟在页面流最上面。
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
  const [open, setOpen] = useState(false);
  const railRef = useRef<HTMLDivElement | null>(null);
  const initial = (nickname.trim() || "朋友").slice(0, 1).toUpperCase();

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const node = railRef.current;
      if (node && !node.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      {/* 窄屏：还是原来的位置，只是把右侧留给聊天按钮 */}
      <Box sx={{ display: { xs: "block", xl: "none" } }}>
        <GreetingBar
          nickname={nickname}
          weather={weather}
          bucket={bucket}
          onOpenHub={onOpenHub}
        />
      </Box>

      {/* 宽屏：钉在左侧空白栏 */}
      <Box
        ref={railRef}
        data-fd="greet"
        sx={{
          display: { xs: "none", xl: "block" },
          position: "fixed",
          left: 16,
          top: 14,
          zIndex: 1245,
        }}
      >
        {!open ? (
          <Tooltip title={`${nickname.trim() || "朋友"}，点开看看`} placement="right">
            <ButtonBase
              onClick={() => setOpen(true)}
              aria-label="问候与账号"
              aria-haspopup="dialog"
              sx={{
                width: 46,
                height: 46,
                borderRadius: "15px",
                display: "grid",
                placeItems: "center",
                color: "#fff",
                fontSize: 17,
                fontWeight: 700,
                background: "linear-gradient(135deg,#6366f1,#8b5cf6 65%,#a855f7)",
                boxShadow: "0 16px 34px -18px rgba(99,102,241,0.95)",
                border: "1px solid",
                borderColor: "rgba(255,255,255,0.28)",
                backdropFilter: "blur(10px)",
                transition: "transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",
                "&:hover": {
                  transform: "translateY(-1px) scale(1.04)",
                  boxShadow: "0 20px 40px -16px rgba(139,92,246,1)",
                },
                animation: "fdRise .5s cubic-bezier(.16,.9,.3,1) both",
              }}
            >
              {initial}
            </ButtonBase>
          </Tooltip>
        ) : (
          <Box sx={{ animation: "fdGreetIn .34s cubic-bezier(.16,.9,.3,1) both" }}>
            <GreetingBar
              variant="rail"
              nickname={nickname}
              weather={weather}
              bucket={bucket}
              onOpenHub={() => {
                setOpen(false);
                onOpenHub();
              }}
            />
            <Typography
              sx={{
                marginTop: "6px",
                paddingLeft: "4px",
                fontSize: 10.5,
                color: "text.secondary",
                opacity: 0.72,
                animation: "fdLineIn .3s ease-out both",
              }}
            >
              点卡片看存储与账号
            </Typography>
          </Box>
        )}
      </Box>
    </>
  );
}
