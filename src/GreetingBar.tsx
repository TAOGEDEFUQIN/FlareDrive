import { Box, Typography } from "@mui/material";
import { useMemo } from "react";
import { BUCKET_HINT, DayBucket, bucketOf } from "./app/persona";
import { WEATHER_ICON, WeatherInfo, WeatherKind, sunOf } from "./app/weather";

const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 第一行：像人说话那样开口，而不是「凌晨好」这种公文式问候 */
const HEAD: Record<DayBucket, (name: string) => string> = {
  dawn: (name) => `已经很晚了，${name}`,
  morning: (name) => `早上好呀，${name}`,
  noon: (name) => `中午啦，${name}`,
  afternoon: (name) => `下午好，${name}`,
  dusk: (name) => `天快黑了，${name}`,
  night: (name) => `晚上好，${name}`,
};

/** 第二行：天气现状 + 一句真正用得上的关心 */
function copyOf(
  kind: WeatherKind,
  temp: number | null,
  isDay: boolean,
  bucket: DayBucket
): { scene: string; care: string } {
  const cold = temp !== null && temp <= 3;
  const cool = temp !== null && temp > 3 && temp <= 11;
  const warm = temp !== null && temp >= 22 && temp < 30;
  const hot = temp !== null && temp >= 30;

  const scene: Record<WeatherKind, string> = {
    clear: !isDay ? "夜空很干净" : hot ? "日头很足" : "天很透亮",
    cloudy: "云有点厚",
    overcast: "天色沉",
    rain: "外面在下雨",
    snow: "外面在飘雪",
    fog: "起雾了",
    storm: "外面在打雷",
  };

  const risk: Record<WeatherKind, string> = {
    storm: "等雷雨过去再出门",
    snow: cold ? "路面滑又冷，别急着出门" : "路上滑，慢一点走",
    rain: cold || cool ? "又湿又冷，带伞再加件外套" : "出门记得带伞",
    fog: "能见度低，出门当心脚下",
    clear: "",
    cloudy: "",
    overcast: "",
  };

  const tempCare = hot
    ? "注意补水，别在太阳下久待"
    : cold
    ? "外面挺冷，裹严实点"
    : cool
    ? "出门加件外套"
    : warm
    ? "喝点水再忙"
    : "";

  // 凌晨：天气不是重点，重点是把人劝去睡觉
  if (bucket === "dawn") {
    const wet =
      kind === "snow" || kind === "rain" || kind === "storm"
        ? `${scene[kind]}，`
        : "";
    return { scene: "", care: `${wet}别熬了，早点休息` };
  }

  let care: string;
  switch (bucket) {
    case "night":
      care = risk[kind] || (cold ? "夜里凉，早点歇着" : "早点歇着");
      break;
    case "noon":
      care = risk[kind] || "先吃口热的再忙";
      break;
    case "afternoon":
      care =
        risk[kind] ||
        (cold ? "外面挺冷，穿暖点" : "喝口水，别一直盯着屏幕");
      break;
    case "dusk":
      care = [risk[kind] || tempCare, "忙完就收工吧"].filter(Boolean).join("，");
      break;
    default:
      care = risk[kind] || tempCare || "路上慢些";
  }

  return { scene: scene[kind], care };
}

/** 夜里放晴不该顶着太阳图标 */
function iconOf(kind: WeatherKind, isDay: boolean) {
  if (kind === "clear" && !isDay) return "🌙";
  return WEATHER_ICON[kind];
}

/** 常驻在页面左上角的问候：问候 + 昵称，下面一行把天气、气温与关心说成一整句 */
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
    const name = nickname.trim() || "朋友";
    const head = (HEAD[current] ?? HEAD[bucket])(name);

    const local = new Date(
      now.toLocaleString("en-US", timeZone ? { timeZone } : undefined)
    );
    const clock = Number.isNaN(local.getTime()) ? now : local;
    const date = `${clock.getMonth() + 1}月${clock.getDate()}日 ${
      WEEK[clock.getDay()]
    }`;

    let body: string;
    let badge = "";
    if (weather?.ok) {
      const { scene, care } = copyOf(
        weather.kind,
        weather.temp,
        weather.isDay,
        current
      );
      badge = `${iconOf(weather.kind, weather.isDay)} ${weather.label}${
        weather.temp !== null ? ` ${weather.temp}°C` : ""
      }`;
      const tail = [scene, care].filter(Boolean).join("，");
      body = tail ? `${tail} · ${date}` : date;
    } else {
      body = `${BUCKET_HINT[current] ?? BUCKET_HINT[bucket]} · ${date}`;
    }

    return { head, body, badge, initial: name.slice(0, 1).toUpperCase() };
  }, [nickname, weather, bucket]);

  return (
    <Box
      aria-live="polite"
      data-fd="greet"
      className="fd-greet"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: { xs: 1, sm: 1.75 },
        margin: { xs: "10px 12px 0", sm: "20px 18px 0" },
        padding: { xs: "6px 10px", sm: "12px 18px" },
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
          width: { xs: 26, sm: 42 },
          height: { xs: 26, sm: 42 },
          flexShrink: 0,
          borderRadius: { xs: "9px", sm: "14px" },
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(135deg,#6366f1,#a855f7)",
          color: "#fff",
          fontWeight: 700,
          fontSize: { xs: 11.5, sm: 18 },
          boxShadow: "0 14px 26px -16px rgba(99,102,241,0.9)",
          animation: "fdAvatarPop .85s cubic-bezier(.16,.9,.3,1) .35s both",
        }}
      >
        {lines.initial}
      </Box>

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.25,
          }}
        >
          <Typography
            sx={{
              fontSize: { xs: 13.5, sm: 18 },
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
          {lines.badge && (
            <Box
              sx={{
                flexShrink: 0,
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: { xs: "1px 7px", sm: "2px 9px" },
                borderRadius: "999px",
                fontSize: { xs: 10, sm: 11.5 },
                fontWeight: 600,
                letterSpacing: "0.2px",
                whiteSpace: "nowrap",
                color: "text.secondary",
                backgroundColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(255,255,255,0.07)"
                    : "rgba(99,102,241,0.09)",
                border: "1px solid",
                borderColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(99,102,241,0.16)",
                animation:
                  "fdLineIn .8s cubic-bezier(.16,.9,.3,1) .7s both",
              }}
            >
              {lines.badge}
            </Box>
          )}
        </Box>
        <Typography
          sx={{
            marginTop: "1px",
            fontSize: { xs: 10.2, sm: 12.5 },
            color: "text.secondary",
            lineHeight: 1.4,
            display: "-webkit-box",
            WebkitLineClamp: { xs: 1, sm: 2 },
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



