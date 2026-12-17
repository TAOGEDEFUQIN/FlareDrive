import { Box, Typography } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import {
  BUCKET_GREETING,
  BUCKET_HINT,
  DayBucket,
  bucketOf,
} from "./app/persona";
import { WEATHER_ICON, WeatherInfo } from "./app/weather";

export default function Greeting({
  nickname,
  weather,
  bucket,
}: {
  nickname: string;
  weather: WeatherInfo | null;
  bucket: DayBucket;
}) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 16000);
    return () => window.clearTimeout(timer);
  }, []);

  const text = useMemo(() => {
    const name = nickname || "朋友";
    const hour = new Date().getHours();
    const current = bucketOf(new Date());
    const greet = BUCKET_GREETING[current] ?? BUCKET_GREETING[bucket];
    const weatherPart = weather?.ok
      ? ` ${WEATHER_ICON[weather.kind]} ${weather.label}${
          weather.temp !== null ? ` ${weather.temp}°C` : ""
        }`
      : "";
    const hint = BUCKET_HINT[current] ?? "";
    const period =
      hour < 6 ? "凌晨" : hour < 12 ? "上午" : hour < 18 ? "下午" : "晚上";
    const datePart = `${new Date().getMonth() + 1}月${new Date().getDate()}日 ${period}`;
    return `${greet}，${name}${weatherPart} · ${hint} · ${datePart}`;
  }, [nickname, weather, bucket]);

  if (!visible) return null;

  return (
    <Box
      aria-live="polite"
      sx={{
        position: "fixed",
        bottom: 186,
        left: 0,
        right: 0,
        zIndex: 1300,
        pointerEvents: "none",
        overflow: "hidden",
        "@keyframes fdDanmaku": {
          "0%": { transform: "translateX(102vw)" },
          "100%": { transform: "translateX(-105%)" },
        },
      }}
    >
      <Typography
        component="div"
        sx={{
          display: "inline-block",
          whiteSpace: "nowrap",
          padding: "7px 20px",
          borderRadius: 999,
          fontSize: 14,
          fontWeight: 600,
          letterSpacing: "0.3px",
          color: (theme) =>
            theme.palette.mode === "dark" ? "#f2f4ff" : "#232a4a",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(38,42,72,0.72)"
              : "rgba(255,255,255,0.8)",
          border: "1px solid rgba(129,140,248,0.35)",
          boxShadow: "0 14px 34px -24px rgba(30,34,70,0.7)",
          backdropFilter: "blur(10px)",
          animation: "fdDanmaku 13s linear forwards",
        }}
      >
        {text}
      </Typography>
    </Box>
  );
}

/** 背景里缓慢漂移的光斑，随时间段与天气换色 */
export function Ambient({ bucket }: { bucket: DayBucket }) {
  const colors: Record<DayBucket, [string, string]> = {
    dawn: ["rgba(255,183,140,0.5)", "rgba(255,157,196,0.42)"],
    morning: ["rgba(129,190,255,0.45)", "rgba(134,239,190,0.38)"],
    noon: ["rgba(96,205,255,0.42)", "rgba(125,211,252,0.4)"],
    afternoon: ["rgba(255,214,120,0.4)", "rgba(186,160,255,0.4)"],
    dusk: ["rgba(255,150,160,0.42)", "rgba(180,150,255,0.42)"],
    night: ["rgba(120,118,229,0.4)", "rgba(160,110,220,0.32)"],
    deepNight: ["rgba(88,86,180,0.34)", "rgba(120,80,170,0.28)"],
  };
  const [a, b] = colors[bucket] ?? colors.afternoon;

  return (
    <Box
      aria-hidden
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
        overflow: "hidden",
        "@keyframes fdFloatA": {
          "0%": { transform: "translate3d(0,0,0) scale(1)" },
          "50%": { transform: "translate3d(6vw,4vh,0) scale(1.08)" },
          "100%": { transform: "translate3d(0,0,0) scale(1)" },
        },
        "@keyframes fdFloatB": {
          "0%": { transform: "translate3d(0,0,0) scale(1.05)" },
          "50%": { transform: "translate3d(-5vw,-5vh,0) scale(0.95)" },
          "100%": { transform: "translate3d(0,0,0) scale(1.05)" },
        },
        "& span": {
          position: "absolute",
          display: "block",
          borderRadius: "50%",
          filter: "blur(60px)",
          transition: "background .8s ease",
        },
      }}
    >
      <Box
        component="span"
        sx={{
          top: "-12vh",
          left: "-8vw",
          width: "46vw",
          height: "46vw",
          maxWidth: 620,
          maxHeight: 620,
          background: a,
          animation: "fdFloatA 26s ease-in-out infinite",
        }}
      />
      <Box
        component="span"
        sx={{
          bottom: "-16vh",
          right: "-10vw",
          width: "52vw",
          height: "52vw",
          maxWidth: 720,
          maxHeight: 720,
          background: b,
          animation: "fdFloatB 34s ease-in-out infinite",
        }}
      />
    </Box>
  );
}
