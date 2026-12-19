import { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

import { AccountHubBody } from "./AccountHub";
import AvatarTile from "./AvatarTile";
import UploadDock from "./UploadDrawer";
import { DayBucket } from "./app/persona";
import { setSheet } from "./app/shell";
import { WeatherInfo } from "./app/weather";

/**
 * 手机：点左上角那块问候条，从左边推上来一整页「存储 + 回收站 + 账号 + 上传」。
 * 把电脑上左栏那一整列装进这一页里，盖住主界面，但留一条边能看见底下的东西。
 */
export default function PhoneHub({
  open,
  onClose,
  nickname,
  avatar,
  onAvatarChange,
  weather,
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
  onClose: () => void;
  nickname: string;
  avatar?: string;
  onAvatarChange?: (dataUrl: string) => void;
  weather: WeatherInfo | null;
  bucket?: DayBucket;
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
  const name = nickname.trim() || "朋友";
  const swipe = useRef<{ x: number; y: number } | null>(null);
  /* 第一次点开后才真正挂内容，平时别在后台偷偷拉存储与回收站 */
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  /* 拉开时锁住后面那一屏，别让文件列表跟着滚 */
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  /* 告诉外面「左边这页开着」，边缘手势和问候条才知道该不该让路 */
  useEffect(() => {
    setSheet("hub", open);
  }, [open]);
  useEffect(() => () => setSheet("hub", false), []);

  const badge =
    weather?.ok && weather.label
      ? `${weather.label}${weather.temp !== null ? ` ${weather.temp}°C` : ""}`
      : "";

  return (
    <Box
      data-fd="phonehub"
      aria-hidden={!open}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1400,
        pointerEvents: open ? "auto" : "none",
        visibility: open ? "visible" : "hidden",
        transition: "visibility 0s linear .4s",
        ...(open ? { transitionDelay: "0s" } : {}),
      }}
    >
      {/* 遮罩：点一下收回 */}
      <Box
        onClick={onClose}
        sx={{
          position: "absolute",
          inset: 0,
          backgroundColor: "rgba(8,10,22,0.42)",
          backdropFilter: "blur(3px)",
          opacity: open ? 1 : 0,
          transition: "opacity .32s cubic-bezier(.16,.9,.3,1)",
        }}
      />

      {/* 面板：从左边擦进来 */}
      <Box
        onTouchStart={(event) => {
          const touch = event.touches[0];
          swipe.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const touch = event.changedTouches[0];
          if (
            start.x - touch.clientX > 80 &&
            Math.abs(touch.clientY - start.y) < 80
          ) {
            onClose();
          }
        }}
        sx={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: "min(86vw, 400px)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          boxSizing: "border-box",
          padding:
            "calc(env(safe-area-inset-top) + 10px) 10px calc(env(safe-area-inset-bottom) + 10px)",
          borderTopRightRadius: "22px",
          borderBottomRightRadius: "22px",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(13,16,30,0.97)"
              : "rgba(250,251,255,0.97)",
          borderRight: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.95)",
          boxShadow: "26px 0 60px -40px rgba(18,22,45,0.9)",
          backdropFilter: "blur(24px) saturate(160%)",
          transform: open ? "none" : "translateX(-104%)",
          transition: "transform .4s cubic-bezier(.16,.9,.3,1)",
          /* 拉开的时候，里面的三块依次探进来 */
          "@keyframes fdSheetRise": {
            "0%": { opacity: 0, transform: "translateX(-18px) scale(.985)" },
            "100%": { opacity: 1, transform: "none" },
          },
        }}
      >
        {/* 头部：谁 + 天气 + 收起 */}
        <Box
          sx={{
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            gap: 1,
            padding: "2px 4px 0 6px",
            animation: open
              ? "fdSheetRise .46s cubic-bezier(.16,.9,.3,1) .04s both"
              : "none",
          }}
        >
          <AvatarTile
            name={name}
            avatar={avatar}
            size={34}
            radius="11px"
            fontSize={15}
            onChange={onAvatarChange}
          />
          <Box sx={{ minWidth: 0, flexGrow: 1 }}>
            <Typography
              sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}
            >
              {name}
            </Typography>
            <Typography
              sx={{
                fontSize: 11,
                color: "text.secondary",
                lineHeight: 1.3,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {badge ? `${badge} · 存储、回收站与账号` : "存储、回收站与账号"}
            </Typography>
          </Box>
          <ButtonBase
            onClick={onClose}
            aria-label="收起"
            sx={{
              flexShrink: 0,
              width: 30,
              height: 30,
              borderRadius: "10px",
              color: "text.secondary",
              "& svg": { fontSize: 19 },
            }}
          >
            <CloseRoundedIcon />
          </ButtonBase>
        </Box>

        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            animation: open
              ? "fdSheetRise .46s cubic-bezier(.16,.9,.3,1) .1s both"
              : "none",
          }}
        >
          {mounted && (
            <AccountHubBody
              active={open}
              mode={mode}
              onToggleMode={onToggleMode}
              onRenameNickname={onRenameNickname}
              onOpenShares={onOpenShares}
              onCleanup={onCleanup}
              onLogout={onLogout}
              onError={onError}
              onClose={onClose}
            />
          )}
        </Box>

        <Box
          sx={{
            flexShrink: 0,
            animation: open
              ? "fdSheetRise .46s cubic-bezier(.16,.9,.3,1) .16s both"
              : "none",
          }}
        >
          {mounted && <UploadDock inline cwd={cwd} onUpload={onUpload} />}
        </Box>
      </Box>
    </Box>
  );
}
