import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Box,
  ButtonBase,
  IconButton,
  Slider,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  CloseRounded as CloseIcon,
  DownloadRounded as DownloadIcon,
  GraphicEqRounded as WaveIcon,
  KeyboardArrowDownRounded as CollapseIcon,
  MusicNoteRounded as NoteIcon,
  PauseRounded as PauseIcon,
  PlayArrowRounded as PlayIcon,
  RepeatOneRounded as RepeatOneIcon,
  RepeatRounded as RepeatIcon,
  ShuffleRounded as ShuffleIcon,
  SkipNextRounded as NextIcon,
  SkipPreviousRounded as PrevIcon,
  VolumeOffRounded as MuteIcon,
  VolumeUpRounded as VolumeIcon,
} from "@mui/icons-material";

import { downloadFile } from "./app/auth";
import { reservedRightNow, useDragSpot, wasDragged } from "./app/float";
import {
  MusicState,
  cycleRepeat,
  expandMusic,
  formatClock,
  musicState,
  next,
  playIndex,
  prev,
  seek,
  setRate,
  setVolume,
  stopMusic,
  subscribeMusic,
  toggleMute,
  togglePlay,
  toggleShuffle,
} from "./app/music";

const RATES = [0.75, 1, 1.25, 1.5, 2];

function useMusic(): MusicState {
  return useSyncExternalStore(subscribeMusic, musicState, musicState);
}

function folderOf(key: string) {
  const parts = key.split("/");
  parts.pop();
  const dir = parts.join("/");
  return dir || "根目录";
}

const PILL = {
  background: (theme: { palette: { mode: string } }) =>
    theme.palette.mode === "dark"
      ? "rgba(18,21,38,0.9)"
      : "rgba(255,255,255,0.9)",
  border: "1px solid",
  borderColor: (theme: { palette: { mode: string } }) =>
    theme.palette.mode === "dark"
      ? "rgba(255,255,255,0.08)"
      : "rgba(255,255,255,0.95)",
  backdropFilter: "blur(22px) saturate(170%)",
  boxShadow: "0 26px 60px -34px rgba(18,22,45,0.85)",
} as const;

export default function MusicDock() {
  const s = useMusic();
  const track = s.index >= 0 ? s.tracks[s.index] : null;
  const hasTracks = s.tracks.length > 0;

  /* 小条可以拖走；拖到左右边缘会吸住，只露一小截，鼠标移上去再展开 */
  const drag = useDragSpot(
    "music",
    (size) => {
      const mobile = window.innerWidth < 600;
      return {
        x: window.innerWidth - 20 - size.w,
        y: window.innerHeight - (mobile ? 146 : 90) - size.h,
      };
    },
    {
      snap: (spot, size) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const y = Math.min(Math.max(spot.y, 8), Math.max(8, vh - size.h - 8));
        if (spot.x <= 26) return { x: -size.w + 16, y };
        /* 右边被侧栏占着时不往右吸，免得藏进聊天栏里 */
        if (reservedRightNow() === 0 && spot.x + size.w >= vw - 26)
          return { x: vw - 16, y };
        return { x: spot.x, y };
      },
    }
  );

  const [pillBox, setPillBox] = useState({ w: 230, h: 46 });
  const [peek, setPeek] = useState(false);

  useEffect(() => {
    const el = drag.ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (w && h) setPillBox({ w, h });
  }, [s.expanded, s.tracks.length, s.index, drag.ref]);

  // 空格播放/暂停、Esc 收起、← → 快进快退：只在「没有在输入框里打字」时接管
  useEffect(() => {
    if (!hasTracks) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      const typing =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        Boolean(target?.isContentEditable);
      if (typing) return;
      // 站内图片/视频播放器、弹窗自带键盘操作，别抢
      if (document.querySelector('[data-fd="viewer"], [role="dialog"]')) return;
      if (event.code === "Space") {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "Escape" && s.expanded) {
        expandMusic(false);
      } else if (event.key === "ArrowRight" && s.expanded) {
        seek(Math.min(s.duration || 0, s.time + 10));
      } else if (event.key === "ArrowLeft" && s.expanded) {
        seek(Math.max(0, s.time - 10));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasTracks, s.expanded, s.duration, s.time]);

  const progress = s.duration > 0 ? (s.time / s.duration) * 100 : 0;

  const download = useCallback(() => {
    if (!track) return;
    downloadFile(track.key, track.name).catch(() => undefined);
  }, [track]);

  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  const mobile = vw < 600;
  const spot = drag.spot;
  const docked: "left" | "right" | null = spot
    ? spot.x <= -1
      ? "left"
      : spot.x + pillBox.w >= vw - 15
      ? "right"
      : null
    : null;
  const pillHidden = Boolean(docked) && !peek;
  const pillX =
    docked === "left"
      ? peek
        ? 8
        : spot?.x ?? 8
      : docked === "right"
      ? peek
        ? vw - pillBox.w - 8
        : spot?.x ?? vw - 16
      : spot?.x ?? vw - pillBox.w - 20;
  const pillY = spot?.y ?? vh - 140;

  const panelW = mobile ? vw - 20 : Math.min(356, vw - 24);
  const panelBaseX =
    docked === "left"
      ? 10
      : docked === "right"
      ? vw - panelW - 10
      : pillX + pillBox.w - panelW;
  const panelLeft = Math.min(
    Math.max(panelBaseX, 10),
    Math.max(10, vw - panelW - 10)
  );
  const spaceAbove = pillY - 12;
  const placeAbove = !mobile && spaceAbove >= 320;
  const panelMaxH = mobile
    ? Math.min(vh * 0.68, 520)
    : Math.min(placeAbove ? spaceAbove : vh - pillY - pillBox.h - 22, 560);

  if (!hasTracks || !track) return null;

  return (
    <>
      {/* 收起态：跟随页面走的悬浮小条 */}
      {!s.expanded && (
        <>
          {pillHidden && (
            <Box
              onMouseEnter={() => setPeek(true)}
              onPointerEnter={() => setPeek(true)}
              onClick={() => setPeek(true)}
              aria-label="显示音乐播放器"
              sx={{
                position: "fixed",
                zIndex: 1150,
                ...(docked === "left" ? { left: 0 } : { right: 0 }),
                top: pillY,
                width: 14,
                height: 48,
                display: "grid",
                placeItems: "center",
                color: "#fff",
                borderRadius:
                  docked === "left" ? "0 14px 14px 0" : "14px 0 0 14px",
                background: "linear-gradient(160deg,#6366f1,#a855f7)",
                boxShadow: "0 16px 34px -20px rgba(99,102,241,0.95)",
                opacity: 0.92,
                "& svg": { fontSize: 12 },
                "&:hover": { opacity: 1 },
              }}
            >
              <NoteIcon />
            </Box>
          )}
          <Box
            ref={drag.ref}
            {...drag.bind}
            onMouseLeave={() => {
              if (docked) setPeek(false);
            }}
            sx={{
              position: "fixed",
              zIndex: 1150,
              left: pillX,
              top: pillY,
              opacity: spot ? 1 : 0,
              display: pillHidden ? "none" : "block",
              maxWidth: "calc(100vw - 16px)",
              touchAction: "none",
              transition: drag.dragging
                ? "none"
                : "left .3s cubic-bezier(.16,.9,.3,1), top .3s cubic-bezier(.16,.9,.3,1), opacity .2s",
            }}
          >
          <Box
            sx={{
              ...PILL,
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              padding: "5px 6px 5px 5px",
              borderRadius: "999px",
              overflow: "hidden",
              animation: "fdMusicPill .42s cubic-bezier(.16,.9,.3,1) both",
              "@keyframes fdMusicPill": {
                from: { opacity: 0, transform: "translateY(10px) scale(.94)" },
                to: { opacity: 1, transform: "translateY(0) scale(1)" },
              },
              "@keyframes fdMusicSpin": {
                from: { transform: "rotate(0deg)" },
                to: { transform: "rotate(360deg)" },
              },
              "&:hover": {
                boxShadow: "0 30px 66px -32px rgba(99,102,241,0.9)",
              },
              transition: "box-shadow .3s",
            }}
          >
            <ButtonBase
              onClick={() => {
                if (wasDragged(drag.moved)) return;
                expandMusic(true);
              }}
              aria-label="展开播放器"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                padding: "2px 6px 2px 2px",
                borderRadius: "999px",
                minWidth: 0,
              }}
            >
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  flexShrink: 0,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  background: "linear-gradient(135deg,#6366f1,#a855f7)",
                  color: "#fff",
                  boxShadow: "0 10px 20px -12px rgba(99,102,241,0.95)",
                  animation: "fdMusicSpin 9s linear infinite",
                  animationPlayState: s.playing ? "running" : "paused",
                  "& svg": { fontSize: 17 },
                }}
              >
                <NoteIcon />
              </Box>
              <Box sx={{ minWidth: 0, textAlign: "left" }}>
                <Typography
                  sx={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    lineHeight: 1.25,
                    maxWidth: { xs: 118, sm: 168 },
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {track.name}
                </Typography>
                <Typography
                  sx={{
                    fontSize: 10,
                    color: "text.secondary",
                    lineHeight: 1.2,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatClock(s.time)} / {formatClock(s.duration)}
                </Typography>
              </Box>
            </ButtonBase>

            <IconButton
              size="small"
              onClick={() => {
                if (wasDragged(drag.moved)) return;
                togglePlay();
              }}
              aria-label={s.playing ? "暂停" : "播放"}
              sx={{
                width: 30,
                height: 30,
                color: "#fff",
                background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                boxShadow: "0 10px 20px -14px rgba(99,102,241,0.95)",
                "&:hover": {
                  background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                },
              }}
            >
              {s.playing ? (
                <PauseIcon sx={{ fontSize: 17 }} />
              ) : (
                <PlayIcon sx={{ fontSize: 17 }} />
              )}
            </IconButton>

            <IconButton
              size="small"
              onClick={() => {
                if (wasDragged(drag.moved)) return;
                expandMusic(true);
              }}
              aria-label="展开"
              sx={{ width: 26, height: 26, color: "text.secondary" }}
            >
              <CollapseIcon
                sx={{ fontSize: 17, transform: "rotate(180deg)" }}
              />
            </IconButton>

            <IconButton
              size="small"
              onClick={() => {
                if (wasDragged(drag.moved)) return;
                stopMusic();
              }}
              aria-label="停止播放"
              sx={{ width: 26, height: 26, color: "text.secondary" }}
            >
              <CloseIcon sx={{ fontSize: 15 }} />
            </IconButton>

            <Box
              sx={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: 2,
                backgroundColor: "rgba(99,102,241,0.16)",
              }}
            >
              <Box
                sx={{
                  height: "100%",
                  width: `${progress}%`,
                  background: "linear-gradient(90deg,#6366f1,#a855f7)",
                  transition: "width .3s linear",
                }}
              />
            </Box>
          </Box>
          </Box>
        </>
      )}

      {/* 展开态：微信那种播放页 */}
      {s.expanded && (
        <Box
          sx={{
            position: "fixed",
            zIndex: 1150,
            left: mobile ? 10 : panelLeft,
            ...(mobile
              ? { bottom: "calc(12px + env(safe-area-inset-bottom))" }
              : placeAbove
              ? { bottom: vh - pillY + 10 }
              : { top: pillY + pillBox.h + 10 }),
            width: panelW,
            maxHeight: panelMaxH,
          }}
        >
          <Box
            sx={{
              ...PILL,
              display: "flex",
              flexDirection: "column",
              borderRadius: "24px",
              overflow: "hidden",
              animation: "fdMusicExpand .38s cubic-bezier(.16,.9,.3,1) both",
              "@keyframes fdMusicSpin": {
                from: { transform: "rotate(0deg)" },
                to: { transform: "rotate(360deg)" },
              },
              "@keyframes fdMusicExpand": {
                from: { opacity: 0, transform: "translateY(14px) scale(.96)" },
                to: { opacity: 1, transform: "translateY(0) scale(1)" },
              },
            }}
          >
            {/* 顶栏 */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                padding: "12px 12px 4px 16px",
              }}
            >
              <Typography
                sx={{
                  flex: 1,
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: "1.4px",
                  color: "text.secondary",
                }}
              >
                正在播放 · {s.tracks.length} 首
              </Typography>
              <Tooltip title="下载这首">
                <IconButton
                  size="small"
                  onClick={download}
                  sx={{ color: "text.secondary", width: 28, height: 28 }}
                >
                  <DownloadIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="收起（继续播放）">
                <IconButton
                  size="small"
                  onClick={() => expandMusic(false)}
                  sx={{ color: "text.secondary", width: 28, height: 28 }}
                >
                  <CollapseIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="停止并关闭">
                <IconButton
                  size="small"
                  onClick={stopMusic}
                  sx={{ color: "text.secondary", width: 28, height: 28 }}
                >
                  <CloseIcon sx={{ fontSize: 15 }} />
                </IconButton>
              </Tooltip>
            </Box>

            {/* 封面 + 曲名 */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                padding: "6px 16px 2px",
              }}
            >
              <Box
                sx={{
                  position: "relative",
                  width: { xs: 68, sm: 82 },
                  height: { xs: 68, sm: 82 },
                  flexShrink: 0,
                  borderRadius: "20px",
                  display: "grid",
                  placeItems: "center",
                  background:
                    "linear-gradient(135deg,#6366f1,#a855f7 62%,#f472b6)",
                  color: "#fff",
                  boxShadow: "0 22px 40px -26px rgba(99,102,241,1)",
                  overflow: "hidden",
                  animation: "fdMusicSpin 14s linear infinite",
                  animationPlayState: s.playing ? "running" : "paused",
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    inset: "34%",
                    borderRadius: "50%",
                    border: "2px solid rgba(255,255,255,0.42)",
                  },
                }}
              >
                <WaveIcon sx={{ fontSize: { xs: 26, sm: 30 }, opacity: 0.95 }} />
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                  sx={{
                    fontSize: { xs: 14.5, sm: 15.5 },
                    fontWeight: 700,
                    lineHeight: 1.3,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                    wordBreak: "break-all",
                  }}
                >
                  {track.name}
                </Typography>
                <Typography
                  sx={{
                    marginTop: "3px",
                    fontSize: 11,
                    color: "text.secondary",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {folderOf(track.key)}
                  {s.loading ? " · 缓冲中…" : ""}
                </Typography>
                {s.error && (
                  <Typography
                    sx={{ marginTop: "3px", fontSize: 10.5, color: "error.main" }}
                  >
                    {s.error}
                  </Typography>
                )}
              </Box>
            </Box>

            {/* 进度 */}
            <Box sx={{ padding: "2px 16px 0" }}>
              <Slider
                size="small"
                min={0}
                max={Math.max(s.duration, 1)}
                value={Math.min(s.time, Math.max(s.duration, 1))}
                onChange={(_, value) => seek(Number(value))}
                aria-label="播放进度"
                sx={{
                  color: "primary.main",
                  padding: "8px 0",
                  "& .MuiSlider-thumb": {
                    width: 11,
                    height: 11,
                    boxShadow: "0 4px 12px -4px rgba(99,102,241,0.9)",
                  },
                  "& .MuiSlider-rail": { opacity: 0.18 },
                }}
              />
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 10,
                  color: "text.secondary",
                  fontVariantNumeric: "tabular-nums",
                  marginTop: "-4px",
                }}
              >
                <span>{formatClock(s.time)}</span>
                <span>{formatClock(s.duration)}</span>
              </Box>
            </Box>

            {/* 主控制 */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "4px 18px 0",
              }}
            >
              <Tooltip title={s.shuffle ? "随机播放：开" : "随机播放：关"}>
                <IconButton
                  size="small"
                  onClick={toggleShuffle}
                  sx={{
                    color: s.shuffle ? "primary.main" : "text.secondary",
                    width: 34,
                    height: 34,
                  }}
                >
                  <ShuffleIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>

              <IconButton
                onClick={prev}
                aria-label="上一首"
                sx={{ color: "text.primary", width: 40, height: 40 }}
              >
                <PrevIcon sx={{ fontSize: 26 }} />
              </IconButton>

              <IconButton
                onClick={togglePlay}
                aria-label={s.playing ? "暂停" : "播放"}
                sx={{
                  width: 50,
                  height: 50,
                  color: "#fff",
                  background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                  boxShadow: "0 18px 34px -18px rgba(99,102,241,1)",
                  "&:hover": {
                    background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                  },
                }}
              >
                {s.playing ? (
                  <PauseIcon sx={{ fontSize: 27 }} />
                ) : (
                  <PlayIcon sx={{ fontSize: 27 }} />
                )}
              </IconButton>

              <IconButton
                onClick={next}
                aria-label="下一首"
                sx={{ color: "text.primary", width: 40, height: 40 }}
              >
                <NextIcon sx={{ fontSize: 26 }} />
              </IconButton>

              <Tooltip
                title={
                  s.repeat === "all"
                    ? "列表循环"
                    : s.repeat === "one"
                    ? "单曲循环"
                    : "不循环"
                }
              >
                <IconButton
                  size="small"
                  onClick={cycleRepeat}
                  sx={{
                    color:
                      s.repeat === "off" ? "text.secondary" : "primary.main",
                    width: 34,
                    height: 34,
                  }}
                >
                  {s.repeat === "one" ? (
                    <RepeatOneIcon sx={{ fontSize: 18 }} />
                  ) : (
                    <RepeatIcon sx={{ fontSize: 18 }} />
                  )}
                </IconButton>
              </Tooltip>
            </Box>

            {/* 音量 / 倍速 */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                padding: "2px 16px 0",
              }}
            >
              <IconButton
                size="small"
                onClick={toggleMute}
                aria-label={s.muted ? "取消静音" : "静音"}
                sx={{ color: "text.secondary", width: 28, height: 28 }}
              >
                {s.muted || s.volume === 0 ? (
                  <MuteIcon sx={{ fontSize: 17 }} />
                ) : (
                  <VolumeIcon sx={{ fontSize: 17 }} />
                )}
              </IconButton>
              <Slider
                size="small"
                min={0}
                max={1}
                step={0.01}
                value={s.muted ? 0 : s.volume}
                onChange={(_, value) => setVolume(Number(value))}
                aria-label="音量"
                sx={{
                  flex: 1,
                  color: "text.secondary",
                  padding: "8px 0",
                  "& .MuiSlider-thumb": { width: 9, height: 9 },
                  "& .MuiSlider-rail": { opacity: 0.2 },
                }}
              />
              <ButtonBase
                onClick={() => {
                  const at = RATES.indexOf(s.rate);
                  setRate(RATES[(at + 1) % RATES.length]);
                }}
                sx={{
                  padding: "3px 9px",
                  borderRadius: "999px",
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: s.rate === 1 ? "text.secondary" : "primary.main",
                  border: "1px solid",
                  borderColor:
                    s.rate === 1 ? "rgba(148,163,184,0.28)" : "rgba(99,102,241,0.4)",
                  backgroundColor:
                    s.rate === 1 ? "transparent" : "rgba(99,102,241,0.1)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {s.rate}×
              </ButtonBase>
            </Box>

            {/* 播放列表 */}
            <Box
              sx={{
                marginTop: "6px",
                borderTop: "1px solid",
                borderColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(255,255,255,0.07)"
                    : "rgba(99,102,241,0.1)",
                padding: "8px 8px 10px",
                overflowY: "auto",
                maxHeight: { xs: 148, sm: 176 },
                scrollbarWidth: "thin",
              }}
            >
              {s.tracks.map((item, index) => {
                const active = index === s.index;
                return (
                  <ButtonBase
                    key={`${item.key}-${index}`}
                    onClick={() => playIndex(index)}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      width: "100%",
                      padding: "7px 8px",
                      borderRadius: "12px",
                      textAlign: "left",
                      backgroundColor: active
                        ? "rgba(99,102,241,0.12)"
                        : "transparent",
                      transition: "background .25s",
                      "&:hover": {
                        backgroundColor: active
                          ? "rgba(99,102,241,0.16)"
                          : "rgba(99,102,241,0.07)",
                      },
                    }}
                  >
                    <Box
                      sx={{
                        width: 18,
                        flexShrink: 0,
                        display: "grid",
                        placeItems: "center",
                        color: active ? "primary.main" : "text.secondary",
                        fontSize: 10.5,
                        fontWeight: 700,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {active ? (
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "flex-end",
                            gap: "2px",
                            height: 12,
                            "@keyframes fdBars": {
                              "0%,100%": { transform: "scaleY(.35)" },
                              "50%": { transform: "scaleY(1)" },
                            },
                            "& span": {
                              display: "block",
                              width: "2.5px",
                              height: "100%",
                              borderRadius: 999,
                              backgroundColor: "primary.main",
                              transformOrigin: "bottom",
                              animation: "fdBars .9s ease-in-out infinite",
                              animationPlayState: s.playing ? "running" : "paused",
                            },
                            "& span:nth-of-type(2)": {
                              animationDelay: ".18s",
                            },
                            "& span:nth-of-type(3)": {
                              animationDelay: ".36s",
                            },
                          }}
                        >
                          <span />
                          <span />
                          <span />
                        </Box>
                      ) : (
                        index + 1
                      )}
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography
                        sx={{
                          fontSize: 12.5,
                          fontWeight: active ? 700 : 500,
                          lineHeight: 1.3,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          color: active ? "primary.main" : "text.primary",
                        }}
                      >
                        {item.name}
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: 10,
                          color: "text.secondary",
                          lineHeight: 1.3,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {folderOf(item.key)}
                      </Typography>
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        </Box>
      )}

    </>
  );
}
