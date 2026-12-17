import { Box } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { BUCKET_GREETING, DayBucket, bucketOf } from "./app/persona";
import { WEATHER_ICON, WeatherInfo, WeatherKind } from "./app/weather";

const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const KIND_TIP: Record<WeatherKind, string> = {
  clear: "天很透亮，出门晒晒太阳",
  cloudy: "云有点厚，风还算温和",
  overcast: "天色阴沉，屋里待着更舒服",
  rain: "外面在下雨，出门记得带伞",
  snow: "外面在飘雪，路上慢一点",
  fog: "起雾了，出门当心脚下",
  storm: "有雷雨，尽量别在外面久留",
};

const CLEAR_NIGHT_TIP = "夜空很干净，出门记得添件衣服";

const BUCKET_TIP: Record<DayBucket, string> = {
  dawn: "天刚亮，一切慢慢来",
  morning: "新的一天，先理一理手头的活儿",
  noon: "中午了，先吃点东西再忙",
  afternoon: "下午容易犯困，喝口水再继续",
  dusk: "天色暗下来了，忙完早点收工",
  night: "夜里安静，适合慢慢整理文件",
  deepNight: "已经很晚了，早点休息",
};

/** 顶部依次弹出的两条问候：先「问候 + 昵称」，再「天气 + 今天的日期」 */
export default function Greeting({
  nickname,
  weather,
  bucket,
}: {
  nickname: string;
  weather: WeatherInfo | null;
  bucket: DayBucket;
}) {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setGone(true), 8300);
    return () => window.clearTimeout(timer);
  }, []);

  const lines = useMemo(() => {
    const now = new Date();
    const current = bucketOf(now);
    const greet = BUCKET_GREETING[current] ?? BUCKET_GREETING[bucket];
    const head = `${greet}，${nickname || "朋友"}`;

    const date = `今天 ${now.getMonth() + 1}月${now.getDate()}日 ${
      WEEK[now.getDay()]
    }`;

    let body: string;
    if (weather?.ok) {
      const icon = WEATHER_ICON[weather.kind];
      const temp = weather.temp !== null ? `${weather.temp}°C，` : "";
      const tip =
        weather.kind === "clear" && !weather.isDay
          ? CLEAR_NIGHT_TIP
          : KIND_TIP[weather.kind] ?? "";
      body = `${icon} ${weather.label} ${temp}${tip}`;
    } else {
      body = BUCKET_TIP[current] ?? "";
    }
    return { head, body: `${body}。${date}` };
  }, [nickname, weather, bucket]);

  if (gone) return null;

  const card = {
    gridArea: "1 / 1",
    borderRadius: "20px",
    border: "1px solid rgba(129,140,248,0.32)",
    boxShadow: "0 26px 64px -30px rgba(24,28,60,0.7)",
    backdropFilter: "blur(14px)",
    backgroundColor: (theme: { palette: { mode: string } }) =>
      theme.palette.mode === "dark"
        ? "rgba(33,37,66,0.86)"
        : "rgba(255,255,255,0.92)",
    width: "fit-content",
    maxWidth: "100%",
  };

  return (
    <Box
      aria-live="polite"
      sx={{
        position: "fixed",
        top: 86,
        left: 0,
        right: 0,
        zIndex: 1300,
        display: "grid",
        justifyItems: "center",
        pointerEvents: "none",
        padding: "0 16px",
        "@keyframes fdToastPlay": {
          "0%": { opacity: 0, transform: "translateY(-160%) scale(0.96)" },
          "10%": { opacity: 1, transform: "translateY(0) scale(1)" },
          "13%": { transform: "translateY(-4px) scale(1)" },
          "16%": { transform: "translateY(0) scale(1)" },
          "84%": { opacity: 1, transform: "translateY(0) scale(1)" },
          "100%": { opacity: 0, transform: "translateY(-140%) scale(0.97)" },
        },
      }}
    >
      {/* 第一条：只到昵称 */}
      <Box
        sx={{
          ...card,
          animation: "fdToastPlay 3.3s cubic-bezier(.22,.68,.36,1) both",
          padding: "14px 24px",
          fontSize: 21,
          fontWeight: 700,
          letterSpacing: "0.4px",
          whiteSpace: "nowrap",
          color: (theme) =>
            theme.palette.mode === "dark" ? "#f5f6ff" : "#1e2445",
        }}
      >
        {lines.head}
      </Box>

      {/* 第二条：天气 + 日期，接在第一条收回之后弹出 */}
      <Box
        sx={{
          ...card,
          animation:
            "fdToastPlay 4.6s cubic-bezier(.22,.68,.36,1) 3.4s both",
          padding: "13px 22px",
          maxWidth: 520,
          fontSize: 16,
          fontWeight: 500,
          lineHeight: 1.55,
          color: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(230,234,255,0.9)"
              : "rgba(38,45,84,0.82)",
        }}
      >
        {lines.body}
      </Box>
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
