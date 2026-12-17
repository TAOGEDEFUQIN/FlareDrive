import { Box } from "@mui/material";
import { DayBucket } from "./app/persona";
import { WeatherKind } from "./app/weather";

/** 每个时段的底色光斑：跟主题里的渐变打底互补 */
const PLUME: Record<DayBucket, [string, string]> = {
  dawn: ["rgba(66,64,150,0.55)", "rgba(96,70,150,0.45)"],
  morning: ["rgba(255,190,140,0.45)", "rgba(255,170,200,0.35)"],
  noon: ["rgba(120,205,255,0.4)", "rgba(170,240,255,0.3)"],
  afternoon: ["rgba(255,214,130,0.4)", "rgba(186,160,255,0.35)"],
  dusk: ["rgba(255,150,160,0.4)", "rgba(190,150,255,0.4)"],
  night: ["rgba(108,106,220,0.45)", "rgba(150,100,210,0.35)"],
};

const layerBase = {
  position: "absolute" as const,
  inset: 0,
  pointerEvents: "none" as const,
};

function Clouds({ heavy, night }: { heavy: boolean; night: boolean }) {
  const color = heavy
    ? night
      ? "rgba(150,160,190,0.5)"
      : "rgba(120,132,156,0.55)"
    : night
    ? "rgba(190,200,235,0.34)"
    : "rgba(255,255,255,0.75)";
  return (
    <Box component="span" sx={{ ...layerBase, overflow: "hidden" }}>
      {[
        { top: "6%", h: "26vh", w: "46vw", dur: "94s", delay: "-20s", op: 0.9 },
        { top: "32%", h: "22vh", w: "58vw", dur: "132s", delay: "-64s", op: 0.7 },
        { top: "58%", h: "30vh", w: "52vw", dur: "112s", delay: "-38s", op: 0.6 },
      ].map((c, i) => (
        <Box
          key={i}
          component="span"
          sx={{
            position: "absolute",
            top: c.top,
            left: 0,
            width: c.w,
            height: c.h,
            borderRadius: "50%",
            background: `radial-gradient(closest-side, ${color}, transparent 78%)`,
            filter: heavy ? "blur(34px)" : "blur(24px)",
            opacity: c.op,
            animation: `fdBgDrift ${c.dur} linear ${c.delay} infinite`,
          }}
        />
      ))}
    </Box>
  );
}

function Rain({ night }: { night: boolean }) {
  const streak = night
    ? "rgba(178,200,255,0.34)"
    : "rgba(255,255,255,0.42)";
  const band = (
    size: string,
    travel: string,
    keyframe: string,
    dur: string,
    delay: string,
    opacity: number
  ) => ({
    ...layerBase,
    backgroundImage: `repeating-linear-gradient(104deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 10px, ${streak} 10px, ${streak} 11px, rgba(255,255,255,0) 11px, rgba(255,255,255,0) 24px)`,
    backgroundSize: size,
    backgroundPosition: travel,
    opacity,
    animation: `${keyframe} ${dur} linear ${delay} infinite`,
  });
  return (
    <Box component="span" sx={layerBase}>
      <Box
        component="span"
        sx={band("240px 760px", "0 0", "fdBgRainA", "0.95s", "0s", 0.85)}
      />
      <Box
        component="span"
        sx={band("320px 620px", "0 0", "fdBgRainB", "1.5s", "-0.6s", 0.45)}
      />
    </Box>
  );
}

function Snow({ night }: { night: boolean }) {
  const flake = night ? "rgba(226,236,255,0.9)" : "rgba(255,255,255,0.95)";
  const dots = (
    size: string,
    dot: string,
    offset: string,
    dur: string,
    delay: string,
    op: number
  ) => ({
    ...layerBase,
    backgroundImage: `radial-gradient(circle at 50% 50%, ${flake} ${dot}, rgba(255,255,255,0) calc(${dot} + 1px))`,
    backgroundSize: size,
    backgroundPosition: offset,
    opacity: op,
    animation: `fdBgSnow ${dur} linear ${delay} infinite`,
  });
  return (
    <Box component="span" sx={layerBase}>
      <Box
        component="span"
        sx={dots("140px 140px", "2px", "0 0", "17s", "0s", 0.85)}
      />
      <Box
        component="span"
        sx={dots("90px 140px", "1.4px", "40px 60px", "11s", "-4s", 0.6)}
      />
      <Box
        component="span"
        sx={dots("210px 140px", "2.6px", "18px 100px", "25s", "-9s", 0.4)}
      />
    </Box>
  );
}

function Fog({ night }: { night: boolean }) {
  const tint = night ? "rgba(180,190,225,0.32)" : "rgba(255,255,255,0.6)";
  return (
    <Box component="span" sx={layerBase}>
      {[
        { top: "18%", h: "24vh", dur: "26s", delay: "0s", op: 0.75 },
        { top: "52%", h: "30vh", dur: "38s", delay: "-12s", op: 0.55 },
      ].map((f, i) => (
        <Box
          key={i}
          component="span"
          sx={{
            position: "absolute",
            top: f.top,
            left: "-10%",
            width: "120%",
            height: f.h,
            background: `linear-gradient(to bottom, transparent, ${tint}, transparent)`,
            filter: "blur(26px)",
            opacity: f.op,
            animation: `fdBgFog ${f.dur} ease-in-out ${f.delay} infinite alternate`,
          }}
        />
      ))}
    </Box>
  );
}

function Stars({ night }: { night: boolean }) {
  const star = (size: string, dur: string, delay: string, op: number) => ({
    ...layerBase,
    backgroundImage:
      "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.95) 1px, rgba(255,255,255,0) 1.8px)",
    backgroundSize: size,
    opacity: op,
    animation: `fdBgTwinkle ${dur} ease-in-out ${delay} infinite`,
  });
  return (
    <Box component="span" sx={layerBase}>
      <Box component="span" sx={star("180px 180px", "6.5s", "0s", 0.9)} />
      <Box component="span" sx={star("260px 260px", "9s", "-2.4s", 0.65)} />
      <Box component="span" sx={star("140px 140px", "4.5s", "-1.2s", 0.45)} />
      {night && (
        <Box
          component="span"
          sx={{
            position: "absolute",
            top: "8%",
            right: "8%",
            width: { xs: 46, sm: 64 },
            height: { xs: 46, sm: 64 },
            borderRadius: "50%",
            background:
              "radial-gradient(circle at 42% 38%, #fdfbf3, #e8e6f5 62%, #cfd0ec 100%)",
            boxShadow:
              "0 0 42px 16px rgba(203,206,255,0.35), 0 0 120px 40px rgba(150,160,240,0.18)",
            animation: "fdBgMoon 9s ease-in-out infinite",
          }}
        />
      )}
    </Box>
  );
}

function SunGlow() {
  return (
    <Box component="span" sx={layerBase}>
      <Box
        component="span"
        sx={{
          position: "absolute",
          top: "-16%",
          right: "-10%",
          width: "62vw",
          height: "62vw",
          maxWidth: 820,
          maxHeight: 820,
          borderRadius: "50%",
          background:
            "radial-gradient(circle at 50% 50%, rgba(255,236,178,0.9), rgba(255,205,130,0.42) 42%, rgba(255,190,140,0) 72%)",
          filter: "blur(18px)",
          animation: "fdBgSun 14s ease-in-out infinite",
        }}
      />
      {/* 缓慢掠过的一道光带 */}
      <Box
        component="span"
        sx={{
          position: "absolute",
          top: "-40%",
          left: "-40%",
          width: "40vw",
          height: "180vh",
          background:
            "linear-gradient(to right, rgba(255,255,255,0), rgba(255,246,214,0.34), rgba(255,255,255,0))",
          transform: "rotate(18deg)",
          filter: "blur(24px)",
          animation: "fdBgSweep 22s ease-in-out 3s infinite",
        }}
      />
    </Box>
  );
}

function DuskGlow() {
  return (
    <Box
      component="span"
      sx={{
        ...layerBase,
        background:
          "radial-gradient(120% 60% at 50% 108%, rgba(255,166,120,0.55), rgba(255,120,150,0.22) 46%, rgba(120,90,180,0) 76%)",
        animation: "fdBgSun 18s ease-in-out infinite",
      }}
    />
  );
}

function Lightning() {
  return (
    <Box
      component="span"
      sx={{
        ...layerBase,
        background:
          "linear-gradient(180deg, rgba(226,234,255,0.85), rgba(255,255,255,0.2))",
        mixBlendMode: "screen",
        animation: "fdBgFlash 13s linear 2s infinite",
      }}
    />
  );
}

/**
 * 整页背景：时段决定底色与天体（太阳、月亮、星、晚霞），
 * 天气决定叠加的动效（云飘、雨落、雪飘、雾移、雷闪）。
 */
export default function Backdrop({
  bucket,
  weather,
}: {
  bucket: DayBucket;
  weather: WeatherKind | null;
}) {
  const night = bucket === "night" || bucket === "dawn";
  const noonish = bucket === "noon";
  const day = bucket === "morning" || noonish || bucket === "afternoon";
  const kind: WeatherKind | null = weather;
  const [a, b] = PLUME[bucket] ?? PLUME.afternoon;

  return (
    <Box
      aria-hidden
      data-fd="backdrop"
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
        overflow: "hidden",
        "& span": { display: "block" },
      }}
    >
      {/* 底色光斑：每个时段不同的两团流光 */}
      <Box
        component="span"
        sx={{
          position: "absolute",
          top: "-12vh",
          left: "-8vw",
          width: "46vw",
          height: "46vw",
          maxWidth: 620,
          maxHeight: 620,
          borderRadius: "50%",
          background: a,
          filter: "blur(64px)",
          opacity: 0.9,
          transition: "background .8s ease",
          animation: "fdBgFloatA 28s ease-in-out infinite",
        }}
      />
      <Box
        component="span"
        sx={{
          position: "absolute",
          bottom: "-16vh",
          right: "-10vw",
          width: "52vw",
          height: "52vw",
          maxWidth: 720,
          maxHeight: 720,
          borderRadius: "50%",
          background: b,
          filter: "blur(64px)",
          opacity: 0.9,
          transition: "background .8s ease",
          animation: "fdBgFloatB 36s ease-in-out infinite",
        }}
      />

      {/* 时段天体 */}
      {day && (kind === null || kind === "clear") && <SunGlow />}
      {bucket === "dusk" && <DuskGlow />}
      {night && (kind === null || kind === "clear" || kind === "fog") && (
        <Stars night={kind === null || kind === "clear"} />
      )}

      {/* 天气动效 */}
      {kind === "cloudy" && <Clouds heavy={false} night={night} />}
      {kind === "overcast" && <Clouds heavy night={night} />}
      {kind === "rain" && <Rain night={night} />}
      {kind === "storm" && (
        <>
          <Rain night={night} />
          <Lightning />
        </>
      )}
      {kind === "snow" && <Snow night={night} />}
      {kind === "fog" && <Fog night={night} />}
    </Box>
  );
}
