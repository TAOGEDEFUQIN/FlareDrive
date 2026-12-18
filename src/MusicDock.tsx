import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Box, IconButton, Slider, Typography } from "@mui/material";
import {
  MusicNoteRounded as NoteIcon,
  PauseRounded as PauseIcon,
  PlayArrowRounded as PlayIcon,
  SkipNextRounded as NextIcon,
  SkipPreviousRounded as PrevIcon,
} from "@mui/icons-material";

import {
  MusicState,
  formatClock,
  musicState,
  next,
  prev,
  seek,
  subscribeMusic,
  togglePlay,
} from "./app/music";

function useMusic(): MusicState {
  return useSyncExternalStore(subscribeMusic, musicState, musicState);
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

/**
 * 底部正中的小播放器：一直在那儿，不收起、也不关。
 * 上一首 / 暂停 / 下一首 + 一条能拖的进度条，要停就按暂停。
 */
export default function MusicDock() {
  const s = useMusic();
  const track = s.index >= 0 ? s.tracks[s.index] : null;
  const hasTrack = Boolean(track);

  /* 量一下高度，好给文件区留出地方，别让内容被它挡住 */
  const pillRef = useRef<HTMLDivElement | null>(null);
  const [pillH, setPillH] = useState(46);
  const [drag, setDrag] = useState<number | null>(null);

  useEffect(() => {
    const el = pillRef.current;
    if (!el) return;
    const h = el.offsetHeight;
    if (h) setPillH(h);
  }, [s.index, s.tracks.length, hasTrack]);

  useEffect(() => {
    /* 手机上小条浮在底部导航栏之上，文件区本来就留了 170，不用再让 */
    const desktop = window.innerWidth >= 600;
    const h = desktop ? pillH + 30 : 0;
    document.documentElement.style.setProperty("--fd-music-h", `${h}px`);
    return () => {
      document.documentElement.style.setProperty("--fd-music-h", "0px");
    };
  }, [pillH]);

  // 空格播放/暂停、← → 快进快退：只在「没有在输入框里打字」时接管
  useEffect(() => {
    if (!hasTrack) return;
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
      } else if (event.key === "ArrowRight") {
        seek(Math.min(s.duration || 0, s.time + 10));
      } else if (event.key === "ArrowLeft") {
        seek(Math.max(0, s.time - 10));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasTrack, s.duration, s.time]);

  const progress = s.duration > 0 ? (s.time / s.duration) * 100 : 0;

  const jumpTo = useCallback(
    (percent: number) => {
      if (!s.duration) return;
      seek((percent / 100) * s.duration);
    },
    [s.duration]
  );

  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  /* 平板按电脑这一套排，只有窄屏手机才精简掉进度条 */
  const compact = vw < 720;
  const enabled = hasTrack;

  const controlSx = {
    flexShrink: 0,
    width: 28,
    height: 28,
    color: "text.secondary",
    "& svg": { fontSize: 19 },
    "&.Mui-disabled": { color: "rgba(148,163,184,0.45)" },
  } as const;

  return (
    <Box
      data-fd="musicpill"
      sx={{
        position: "fixed",
        zIndex: 1150,
        left: "50%",
        bottom: {
          xs: "calc(74px + env(safe-area-inset-bottom))",
          sm: "calc(14px + env(safe-area-inset-bottom))",
        },
        transform: "translateX(-50%)",
        width: compact ? "min(94vw, 420px)" : "min(600px, calc(100vw - 32px))",
      }}
    >
      <Box
        ref={pillRef}
        sx={{
          ...PILL,
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: compact ? "4px" : "8px",
          padding: compact ? "5px 6px 6px 6px" : "6px 12px 6px 8px",
          borderRadius: "16px",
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
          "&:hover": { boxShadow: "0 30px 66px -32px rgba(99,102,241,0.9)" },
          transition: "box-shadow .3s",
        }}
      >
        <Box
          sx={{
            width: 34,
            height: 34,
            flexShrink: 0,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            color: "#fff",
            background: enabled
              ? "linear-gradient(135deg,#6366f1,#a855f7)"
              : "rgba(148,163,184,0.32)",
            boxShadow: enabled ? "0 10px 20px -12px rgba(99,102,241,0.95)" : "none",
            animation: "fdMusicSpin 9s linear infinite",
            animationPlayState: s.playing ? "running" : "paused",
            "& svg": { fontSize: 17 },
          }}
        >
          <NoteIcon />
        </Box>

        <Box
          sx={{
            minWidth: 0,
            flexGrow: compact ? 1 : 0,
            flexShrink: 1,
            flexBasis: compact ? "auto" : 168,
            maxWidth: compact ? undefined : 210,
          }}
        >
          <Typography
            sx={{
              fontSize: 12.5,
              fontWeight: 600,
              lineHeight: 1.25,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: enabled ? "text.primary" : "text.secondary",
            }}
          >
            {track?.name || "还没有在放歌"}
          </Typography>
          <Typography
            sx={{
              fontSize: 10,
              color: "text.secondary",
              lineHeight: 1.3,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {enabled
              ? `${formatClock(s.time)} / ${formatClock(s.duration)}`
              : "点一个音频文件就能听"}
          </Typography>
        </Box>

        <IconButton
          size="small"
          onClick={prev}
          disabled={!enabled}
          aria-label="上一首"
          sx={{ ...controlSx, width: 26, height: 26 }}
        >
          <PrevIcon />
        </IconButton>

        <IconButton
          size="small"
          onClick={togglePlay}
          disabled={!enabled}
          aria-label={s.playing ? "暂停" : "播放"}
          sx={{
            flexShrink: 0,
            width: 32,
            height: 32,
            color: "#fff",
            background: enabled
              ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
              : "rgba(148,163,184,0.45)",
            boxShadow: enabled ? "0 10px 20px -14px rgba(99,102,241,0.95)" : "none",
            "&:hover": {
              background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
            },
            "&.Mui-disabled": { color: "rgba(255,255,255,0.72)" },
          }}
        >
          {s.playing ? (
            <PauseIcon sx={{ fontSize: 18 }} />
          ) : (
            <PlayIcon sx={{ fontSize: 18 }} />
          )}
        </IconButton>

        <IconButton
          size="small"
          onClick={next}
          disabled={!enabled}
          aria-label="下一首"
          sx={{ ...controlSx, width: 26, height: 26 }}
        >
          <NextIcon />
        </IconButton>

        {!compact && (
          <Slider
            size="small"
            min={0}
            max={100}
            step={0.5}
            value={drag ?? progress}
            onChange={(_, value) => setDrag(Number(value))}
            onChangeCommitted={(_, value) => {
              jumpTo(Number(value));
              setDrag(null);
            }}
            disabled={!enabled || s.duration <= 0}
            aria-label="播放进度"
            sx={{
              flexGrow: 1,
              minWidth: 110,
              color: "primary.main",
              padding: "10px 0",
              "& .MuiSlider-thumb": {
                width: 10,
                height: 10,
                boxShadow: "0 4px 12px -4px rgba(99,102,241,0.9)",
              },
              "& .MuiSlider-rail": { opacity: 0.18 },
              "& .MuiSlider-track": { border: "none" },
              "&.Mui-disabled": { color: "rgba(148,163,184,0.4)" },
            }}
          />
        )}

        {/* 手机上没地方放进度条，就用底部那条细线示意 */}
        {compact && (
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
        )}
      </Box>
    </Box>
  );
}
