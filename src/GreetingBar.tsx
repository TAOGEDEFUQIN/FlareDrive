import { Box, ButtonBase, Typography } from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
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

/** 常驻在页面左上角的问候：本身就是按钮，点开是「存储 + 账号」菜单 */
export default function GreetingBar({
  nickname,
  avatar,
  weather,
  bucket,
  onOpenHub,
  variant = "inline",
  compact = false,
}: {
  nickname: string;
  /** 自己传上去的头像（dataURL），没有就退回名字首字 */
  avatar?: string | null;
  weather: WeatherInfo | null;
  bucket: DayBucket;
  /** 点问候框打开「存储 + 回收站 + 账号」面板 */
  onOpenHub: () => void;
  /**
   * inline：跟在页面流里；rail：出现在左侧空白栏的固定卡片；
   * phone：贴在手机屏幕左上角、顶格的一条，点了从左边推出整页面板
   */
  variant?: "inline" | "rail" | "phone";
  /** 手机上调出聊天整页时收一收，把上面这条让给右边的按钮 */
  compact?: boolean;
}) {
  const rail = variant === "rail";
  const phone = variant === "phone";
  const tight = phone && compact;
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
    <>
    <ButtonBase
      aria-live="polite"
      aria-haspopup="dialog"
      onClick={onOpenHub}
      data-fd="greet"
      className="fd-greet"
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-start",
        textAlign: "left",
        gap: rail ? 1 : phone ? 1 : { xs: 0.85, sm: 1.4 },
        /* 宽屏左栏这张卡的高度，就是中间那条分区行的高度 */
        height: rail ? 56 : phone ? "calc(54px + env(safe-area-inset-top))" : "auto",
        boxSizing: "border-box",
        margin: rail ? 0 : phone ? 0 : { xs: "8px 10px 0", sm: "12px 18px 0" },
        padding: rail
          ? "8px 12px"
          : phone
          ? tight
            ? "calc(env(safe-area-inset-top) + 4px) 10px 4px 11px"
            : "calc(env(safe-area-inset-top) + 2px) 10px 2px 13px"
          : { xs: "5px 9px", sm: "9px 14px" },
        borderRadius: phone ? "0 0 18px 0" : { xs: "14px", sm: "16px" },
        width: rail ? "100%" : phone ? "auto" : "fit-content",
        maxWidth: rail ? "100%" : phone ? "none" : "calc(100% - 54px)",
        ...(phone
          ? {
              position: "fixed",
              top: 0,
              left: 0,
              /* 右边留出聊天那颗按钮的位置，两块各贴一角 */
              right: 56,
              zIndex: 1300,
            }
          : {}),
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? phone
              ? "rgba(15,18,33,0.92)"
              : "rgba(22,25,42,0.66)"
            : phone
            ? "rgba(255,255,255,0.92)"
            : "rgba(255,255,255,0.7)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.07)"
            : "rgba(255,255,255,0.9)",
        boxShadow: "0 18px 40px -32px rgba(18,22,45,0.6)",
        backdropFilter: "blur(18px) saturate(160%)",
        transition: "transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",
        "@keyframes fdPhoneBarIn": {
          "0%": { opacity: 0, transform: "translateY(-16px)" },
          "70%": { opacity: 1, transform: "translateY(2px)" },
          "100%": { opacity: 1, transform: "none" },
        },
        animation: phone
          ? "fdPhoneBarIn .52s cubic-bezier(.16,.9,.3,1) both"
          : "fdGreetIn .95s cubic-bezier(.16,.9,.3,1) both",
        "&:hover": {
          transform: "translateY(-1px)",
          boxShadow: "0 22px 44px -30px rgba(79,70,229,0.7)",
        },
      }}
    >
      <Box
        sx={{
          width: rail ? 32 : phone ? (tight ? 24 : 27) : { xs: 24, sm: 34 },
          height: rail ? 32 : phone ? (tight ? 24 : 27) : { xs: 24, sm: 34 },
          flexShrink: 0,
          borderRadius: rail ? "10px" : phone ? "9px" : { xs: "8px", sm: "11px" },
          display: "grid",
          placeItems: "center",
          overflow: "hidden",
          background: "linear-gradient(135deg,#6366f1,#a855f7)",
          color: "#fff",
          fontWeight: 700,
          fontSize: rail ? 14 : phone ? 12 : { xs: 11, sm: 15 },
          boxShadow: "0 12px 22px -14px rgba(99,102,241,0.9)",
          transition: "width .28s ease, height .28s ease",
          animation: "fdAvatarPop .85s cubic-bezier(.16,.9,.3,1) .35s both",
        }}
      >
        {avatar ? (
          <Box
            component="img"
            src={avatar}
            alt={nickname || "头像"}
            sx={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          lines.initial
        )}
      </Box>

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: phone ? 0.7 : { xs: 0.75, sm: 1.1 },
          }}
        >
          <Typography
            sx={{
              fontSize: rail ? 14 : phone ? 13.5 : { xs: 13, sm: 16.5 },
              fontWeight: 700,
              lineHeight: 1.2,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              animation: "fdLineIn .8s cubic-bezier(.16,.9,.3,1) .55s both",
            }}
          >
            {lines.head}
          </Typography>
          {lines.badge && !tight && (
            <Box
              sx={{
                flexShrink: 0,
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                padding: phone ? "0 6px" : { xs: "0 6px", sm: "1px 8px" },
                borderRadius: "999px",
                fontSize: rail ? 10.5 : phone ? 9 : { xs: 9, sm: 11 },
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
            fontSize: rail ? 11 : phone ? 10 : { xs: 9.8, sm: 11.8 },
            color: "text.secondary",
            lineHeight: 1.32,
            display: tight ? "none" : "-webkit-box",
            WebkitLineClamp: phone ? 1 : { xs: 1, sm: 2 },
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            animation: "fdLineIn .8s cubic-bezier(.16,.9,.3,1) .75s both",
          }}
        >
          {lines.body}
        </Typography>
      </Box>

      {/* 左栏那张卡片自己就是入口，不用再挂一个下拉箭头占宽度 */}
      {!rail && !tight && (
        <ExpandMoreRoundedIcon
          sx={{
            flexShrink: 0,
            fontSize: phone ? 15 : { xs: 16, sm: 18 },
            color: "text.secondary",
            opacity: 0.7,
            animation: "fdLineIn .8s cubic-bezier(.16,.9,.3,1) .8s both",
          }}
        />
      )}
    </ButtonBase>
    </>
  );
}



