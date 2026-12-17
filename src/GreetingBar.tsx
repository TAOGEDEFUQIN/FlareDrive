import { Box, Typography } from "@mui/material";
import { useMemo } from "react";
import { BUCKET_GREETING, BUCKET_HINT, DayBucket, bucketOf } from "./app/persona";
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

/** 常驻在页面左上角的问候：问候 + 昵称，下面一行是天气、提示与日期 */
export default function GreetingBar({
  nickname,
  weather,
  bucket,
}: {
  nickname: string;
  weather: WeatherInfo | null;
  bucket: DayBucket;
}) {
  const lines = useMemo(() => {
    const now = new Date();
    const current = bucketOf(now);
    const greet = BUCKET_GREETING[current] ?? BUCKET_GREETING[bucket];
    const name = nickname.trim() || "朋友";

    const date = `${now.getMonth() + 1}月${now.getDate()}日 ${
      WEEK[now.getDay()]
    }`;

    let hint: string;
    let weatherPart = "";
    if (weather?.ok) {
      weatherPart = `${WEATHER_ICON[weather.kind]} ${weather.label}${
        weather.temp !== null ? ` ${weather.temp}°C` : ""
      } · `;
      hint =
        weather.kind === "clear" && !weather.isDay
          ? CLEAR_NIGHT_TIP
          : KIND_TIP[weather.kind] ?? BUCKET_HINT[current];
    } else {
      hint = BUCKET_HINT[current];
    }

    return {
      head: `${greet}，${name}`,
      body: `${weatherPart}${hint} · ${date}`,
      initial: name.slice(0, 1).toUpperCase(),
    };
  }, [nickname, weather, bucket]);

  return (
    <Box
      aria-live="polite"
      data-fd="greet"
      className="fd-greet"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: { xs: 1.25, sm: 1.75 },
        margin: { xs: "14px 14px 0", sm: "20px 18px 0" },
        padding: { xs: "10px 14px", sm: "12px 18px" },
        borderRadius: "18px",
        width: "fit-content",
        maxWidth: "calc(100% - 28px)",
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(22,25,42,0.66)"
            : "rgba(255,255,255,0.7)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.07)"
            : "rgba(255,255,255,0.9)",
        boxShadow: "0 22px 48px -34px rgba(18,22,45,0.6)",
        backdropFilter: "blur(18px) saturate(160%)",
        animation: "fdGreetIn .55s cubic-bezier(.22,.68,.36,1) both",
      }}
    >
      <Box
        sx={{
          width: { xs: 34, sm: 42 },
          height: { xs: 34, sm: 42 },
          flexShrink: 0,
          borderRadius: { xs: "11px", sm: "14px" },
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(135deg,#6366f1,#a855f7)",
          color: "#fff",
          fontWeight: 700,
          fontSize: { xs: 15, sm: 18 },
          boxShadow: "0 14px 26px -16px rgba(99,102,241,0.9)",
          animation: "fdAvatarPop .5s cubic-bezier(.22,.68,.36,1) .18s both",
        }}
      >
        {lines.initial}
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{
            fontSize: { xs: 15.5, sm: 18 },
            fontWeight: 700,
            lineHeight: 1.25,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            animation: "fdLineIn .5s cubic-bezier(.22,.68,.36,1) .3s both",
          }}
        >
          {lines.head}
        </Typography>
        <Typography
          sx={{
            marginTop: "2px",
            fontSize: { xs: 11.5, sm: 12.5 },
            color: "text.secondary",
            lineHeight: 1.4,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            animation: "fdLineIn .5s cubic-bezier(.22,.68,.36,1) .46s both",
          }}
        >
          {lines.body}
        </Typography>
      </Box>
    </Box>
  );
}
