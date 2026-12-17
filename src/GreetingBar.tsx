import { Box, Typography } from "@mui/material";
import { useMemo } from "react";
import { BUCKET_GREETING, BUCKET_HINT, DayBucket, bucketOf } from "./app/persona";
import { WEATHER_ICON, WeatherInfo, WeatherKind, sunOf } from "./app/weather";

const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 按天气 + 气温 + 时段给一句贴身的话，和天气读数连成一整句 */
function adviceFor(
  kind: WeatherKind,
  temp: number | null,
  isDay: boolean,
  bucket: DayBucket
): string {
  const cold = temp !== null && temp <= 3;
  const cool = temp !== null && temp > 3 && temp <= 11;
  const warm = temp !== null && temp >= 24 && temp < 30;
  const hot = temp !== null && temp >= 30;
  const dark = bucket === "night" || bucket === "dawn";

  switch (kind) {
    case "snow":
      return cold ? "路面滑，裹厚点、走慢点" : "外面在飘雪，路上慢一点";
    case "rain":
      return cold || cool ? "又湿又冷，带伞再加件外套" : "出门记得带伞";
    case "storm":
      return "有雷雨，别在外面久留";
    case "fog":
      return "雾有点重，出门当心脚下";
    case "overcast":
      if (cold) return "天色沉、气温低，穿厚点再出门";
      if (cool) return "云压得低，出门加件外套";
      return dark ? "云层厚，今晚看不见星" : "天色沉，屋里待着更舒服";
    case "cloudy":
      if (cold) return "阴冷的天，出门多穿一件";
      if (cool) return "云有点厚，风还算温和，记得加衣";
      return hot ? "云里透光，注意补水" : "云有点厚，风还算温和";
    case "clear":
      if (!isDay) return cold ? "夜空很干净，就是冷，裹严实点" : "夜空很干净，出门添件衣服";
      if (hot) return "日头很足，注意补水防晒";
      if (cold) return "阳光好但很冷，别被太阳骗了";
      if (warm) return "天很透亮，喝点水再忙";
      return "天很透亮，适合出去走走";
    default:
      return BUCKET_HINT[bucket];
  }
}

/** 常驻在页面左上角的问候：问候 + 昵称，下面一行把天气、气温、提醒与日期说成一句 */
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
    const sun = sunOf(weather);
    const timeZone = weather?.timeZone;
    const current = bucketOf(now, { sun, timeZone });
    const greet = BUCKET_GREETING[current] ?? BUCKET_GREETING[bucket];
    const name = nickname.trim() || "朋友";

    const local = new Date(
      now.toLocaleString("en-US", timeZone ? { timeZone } : undefined)
    );
    const clock = Number.isNaN(local.getTime()) ? now : local;
    const date = `${clock.getMonth() + 1}月${clock.getDate()}日 ${
      WEEK[clock.getDay()]
    }`;

    let body: string;
    if (weather?.ok) {
      const icon = WEATHER_ICON[weather.kind];
      const reading =
        weather.temp !== null
          ? `此刻${weather.label}，${weather.temp}°C`
          : `此刻${weather.label}`;
      body = `${icon} ${reading}，${adviceFor(
        weather.kind,
        weather.temp,
        weather.isDay,
        current
      )} · ${date}`;
    } else {
      body = `${BUCKET_HINT[current]} · ${date}`;
    }

    return {
      head: `${greet}，${name}`,
      body,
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
        animation: "fdGreetIn .95s cubic-bezier(.16,.9,.3,1) both",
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
          animation: "fdAvatarPop .85s cubic-bezier(.16,.9,.3,1) .35s both",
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
            animation: "fdLineIn .8s cubic-bezier(.16,.9,.3,1) .55s both",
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
            animation: "fdLineIn .8s cubic-bezier(.16,.9,.3,1) .75s both",
          }}
        >
          {lines.body}
        </Typography>
      </Box>
    </Box>
  );
}
