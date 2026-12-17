import { Box } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import {
  BUCKET_GREETING,
  BUCKET_HINT,
  DayBucket,
  bucketOf,
} from "./app/persona";
import { WEATHER_ICON, WeatherInfo } from "./app/weather";

/** 从顶部弹出的问候消息：第一行只到昵称，第二行放天气/提示/日期 */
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
    const timer = window.setTimeout(() => setVisible(false), 8600);
    return () => window.clearTimeout(timer);
  }, []);

  const parts = useMemo(() => {
    const name = nickname || "朋友";
    const hour = new Date().getHours();
    const current = bucketOf(new Date());
    const greet = BUCKET_GREETING[current] ?? BUCKET_GREETING[bucket];
    const hint = BUCKET_HINT[current] ?? "";
    const period =
      hour < 6 ? "凌晨" : hour < 12 ? "上午" : hour < 18 ? "下午" : "晚上";
    const date = `${new Date().getMonth() + 1}月${new Date().getDate()}日`;

    const line2: string[] = [];
    if (weather?.ok) {
      const icon = WEATHER_ICON[weather.kind];
      const temp = weather.temp !== null ? ` ${weather.temp}°C` : "";
      line2.push(`${icon} ${weather.label}${temp}`);
    }
    if (hint) line2.push(hint);
    line2.push(`${date} ${period}`);

    return { head: `${greet}，${name}`, sub: line2.join(" · ") };
  }, [nickname, weather, bucket]);

  if (!visible) return null;

  return (
    <Box
      aria-live="polite"
      sx={{
        position: "fixed",
        top: 100,
        left: 0,
        right: 0,
        zIndex: 1300,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        padding: "0 16px",
        "@keyframes fdToastPop": {
          "0%": { opacity: 0, transform: "translateY(-150%) scale(0.96)" },
          "7%": { opacity: 1, transform: "translateY(0) scale(1)" },
          "10%": { transform: "translateY(-5px) scale(1)" },
          "13%": { transform: "translateY(0) scale(1)" },
          "88%": { opacity: 1, transform: "translateY(0) scale(1)" },
          "100%": { opacity: 0, transform: "translateY(-130%) scale(0.97)" },
        },
      }}
    >
      <Box
        sx={{
          animation: "fdToastPop 8.4s cubic-bezier(.22,.68,.36,1) forwards",
          maxWidth: 460,
          width: "fit-content",
          padding: "12px 20px 13px",
          borderRadius: "18px",
          border: "1px solid rgba(129,140,248,0.32)",
          boxShadow: "0 24px 60px -28px rgba(28,32,66,0.65)",
          backdropFilter: "blur(14px)",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(34,38,66,0.82)"
              : "rgba(255,255,255,0.88)",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: "0.2px",
            color: (theme) =>
              theme.palette.mode === "dark" ? "#f4f5ff" : "#1f2547",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          <Box
            component="span"
            sx={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              flex: "none",
              background: "linear-gradient(135deg,#6366f1,#a855f7)",
              boxShadow: "0 0 10px rgba(139,92,246,0.8)",
            }}
          />
          {parts.head}
        </Box>
        <Box
          sx={{
            marginTop: "4px",
            paddingLeft: "14px",
            fontSize: 12.5,
            lineHeight: 1.5,
            color: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(226,230,255,0.72)"
                : "rgba(45,52,92,0.68)",
            wordBreak: "break-word",
          }}
        >
          {parts.sub}
        </Box>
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
