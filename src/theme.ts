import { createTheme, Theme } from "@mui/material/styles";
import type { DayBucket } from "./app/persona";
import type { WeatherKind } from "./app/weather";

export type ThemeMode = "light" | "dark";

export interface Scene {
  bucket: DayBucket;
  weather: WeatherKind | null;
}

const FONT_FAMILY = [
  "-apple-system",
  "BlinkMacSystemFont",
  '"Segoe UI"',
  '"PingFang SC"',
  '"HarmonyOS Sans SC"',
  '"Microsoft YaHei"',
  "sans-serif",
].join(",");

export function buildTheme(mode: ThemeMode): Theme {
  const isDark = mode === "dark";

  return createTheme({
    palette: {
      mode,
      primary: { main: isDark ? "#8b8cff" : "#5b5bd6" },
      secondary: { main: "#a855f7" },
      background: isDark
        ? { default: "#0d1020", paper: "rgba(23,26,44,0.82)" }
        : { default: "#f1f3fb", paper: "rgba(255,255,255,0.86)" },
      text: isDark
        ? { primary: "#eef1ff", secondary: "#a2a8c8" }
        : { primary: "#151a2e", secondary: "#6b7390" },
      divider: isDark ? "rgba(255,255,255,0.08)" : "rgba(19,26,43,0.08)",
    },
    shape: { borderRadius: 14 },
    typography: {
      fontFamily: FONT_FAMILY,
      button: { textTransform: "none", fontWeight: 600 },
      h6: { fontWeight: 700, letterSpacing: "0.2px" },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          "*::-webkit-scrollbar": { width: 10, height: 10 },
          "*::-webkit-scrollbar-track": { background: "transparent" },
          "*::-webkit-scrollbar-thumb": {
            background: isDark
              ? "rgba(139,140,255,0.35)"
              : "rgba(91,91,214,0.25)",
            borderRadius: 999,
            border: "2px solid transparent",
            backgroundClip: "padding-box",
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
            backdropFilter: "blur(18px) saturate(150%)",
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 999, paddingInline: 18 },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            transition: "background-color .18s, color .18s",
            "&:hover": {
              backgroundColor: isDark
                ? "rgba(139,140,255,0.16)"
                : "rgba(91,91,214,0.1)",
            },
          },
        },
      },
      MuiFab: {
        styleOverrides: {
          root: {
            backgroundImage: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            color: "#fff",
            boxShadow: "0 18px 36px -16px rgba(99,102,241,0.85)",
            "&:hover": {
              backgroundImage: "linear-gradient(135deg,#6f72f5,#9463f8)",
            },
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: 16,
            border: isDark
              ? "1px solid rgba(255,255,255,0.08)"
              : "1px solid rgba(255,255,255,0.9)",
            padding: 6,
            boxShadow: "0 28px 60px -26px rgba(10,14,35,0.45)",
          },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            minHeight: 40,
            fontSize: 13.5,
            gap: 10,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 22,
            border: isDark
              ? "1px solid rgba(255,255,255,0.08)"
              : "1px solid rgba(255,255,255,0.95)",
            boxShadow: "0 40px 90px -40px rgba(18,22,45,0.55)",
          },
        },
      },
      MuiBackdrop: {
        styleOverrides: {
          root: {
            backgroundColor: isDark
              ? "rgba(6,8,18,0.5)"
              : "rgba(18,22,45,0.16)",
            backdropFilter: "blur(2px)",
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { borderRadius: 10, fontSize: 12, padding: "6px 10px" },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: { borderRadius: 999, height: 6 },
          bar: { borderRadius: 999 },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundImage: "none",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
          },
        },
      },
    },
  });
}

/** 一天中各时段的光线配色（浅色 / 深色两套底） */
export const BUCKET_TINT: Record<
  DayBucket,
  { light: [string, string, string, string, string]; dark: [string, string, string, string, string] }
> = {
  // [左上、右上、底部、线性起、线性止]
  dawn: {
    light: [
      "rgba(255,196,150,0.55)",
      "rgba(255,170,200,0.45)",
      "rgba(255,214,170,0.4)",
      "#fff6ef",
      "#ffe9f0",
    ],
    dark: [
      "rgba(158,92,62,0.55)",
      "rgba(126,64,102,0.5)",
      "rgba(74,54,84,0.55)",
      "#1a1420",
      "#120e18",
    ],
  },
  morning: {
    light: [
      "rgba(147,197,253,0.55)",
      "rgba(167,243,208,0.45)",
      "rgba(186,230,253,0.4)",
      "#f3f8ff",
      "#e8f2ff",
    ],
    dark: [
      "rgba(46,86,140,0.55)",
      "rgba(36,104,96,0.45)",
      "rgba(32,64,110,0.55)",
      "#0c1220",
      "#0a0f1a",
    ],
  },
  noon: {
    light: [
      "rgba(125,211,252,0.6)",
      "rgba(165,243,252,0.45)",
      "rgba(191,219,254,0.45)",
      "#f1f9ff",
      "#e6f3ff",
    ],
    dark: [
      "rgba(28,104,150,0.55)",
      "rgba(30,120,140,0.42)",
      "rgba(30,72,130,0.55)",
      "#0b1220",
      "#080e18",
    ],
  },
  afternoon: {
    light: [
      "rgba(253,224,150,0.5)",
      "rgba(196,181,253,0.45)",
      "rgba(251,207,232,0.4)",
      "#fdf8ef",
      "#f4efff",
    ],
    dark: [
      "rgba(148,112,40,0.5)",
      "rgba(92,74,150,0.5)",
      "rgba(120,60,100,0.45)",
      "#161224",
      "#100d1c",
    ],
  },
  dusk: {
    light: [
      "rgba(253,164,175,0.55)",
      "rgba(196,181,253,0.5)",
      "rgba(251,191,120,0.4)",
      "#fff3f3",
      "#f6ecff",
    ],
    dark: [
      "rgba(150,60,80,0.5)",
      "rgba(96,64,150,0.5)",
      "rgba(120,80,50,0.45)",
      "#1b0f18",
      "#120c1c",
    ],
  },
  night: {
    light: [
      "rgba(165,180,252,0.5)",
      "rgba(216,180,254,0.45)",
      "rgba(147,197,253,0.4)",
      "#f4f4ff",
      "#eeeaff",
    ],
    dark: [
      "rgba(76,72,168,0.55)",
      "rgba(120,74,180,0.45)",
      "rgba(32,88,132,0.5)",
      "#0c0f1e",
      "#0a0c18",
    ],
  },
  deepNight: {
    light: [
      "rgba(148,163,240,0.4)",
      "rgba(180,160,240,0.35)",
      "rgba(120,160,220,0.3)",
      "#eeeefb",
      "#e6e6f6",
    ],
    dark: [
      "rgba(54,52,120,0.5)",
      "rgba(76,48,120,0.42)",
      "rgba(20,52,86,0.5)",
      "#080a14",
      "#06070f",
    ],
  },
};

/** 天气对底色的压色层 */
const WEATHER_VEIL: Record<WeatherKind, { light: string; dark: string }> = {
  clear: { light: "rgba(255,255,255,0)", dark: "rgba(0,0,0,0)" },
  cloudy: { light: "rgba(126,138,168,0.12)", dark: "rgba(20,24,40,0.28)" },
  overcast: { light: "rgba(112,122,150,0.2)", dark: "rgba(16,20,34,0.36)" },
  rain: { light: "rgba(70,100,135,0.24)", dark: "rgba(10,22,38,0.42)" },
  snow: { light: "rgba(214,232,248,0.34)", dark: "rgba(30,44,64,0.34)" },
  fog: { light: "rgba(168,176,190,0.28)", dark: "rgba(26,30,42,0.34)" },
  storm: { light: "rgba(56,66,92,0.32)", dark: "rgba(6,10,20,0.5)" },
};

export function sceneBackground(mode: ThemeMode, scene: Scene) {
  const tint = BUCKET_TINT[scene.bucket] ?? BUCKET_TINT.afternoon;
  const palette = mode === "dark" ? tint.dark : tint.light;
  const veil = WEATHER_VEIL[scene.weather ?? "clear"] ?? WEATHER_VEIL.clear;
  const [a1, a2, a3, c1, c2] = palette;
  const layers = [
    `radial-gradient(1200px 700px at 4% -14%, ${a1} 0%, transparent 62%)`,
    `radial-gradient(900px 560px at 94% -8%, ${a2} 0%, transparent 58%)`,
    `radial-gradient(900px 620px at 50% 118%, ${a3} 0%, transparent 62%)`,
    `linear-gradient(180deg, ${c1} 0%, ${c2} 100%)`,
  ];
  const veilColor = mode === "dark" ? veil.dark : veil.light;
  if (veilColor !== "rgba(255,255,255,0)" && veilColor !== "rgba(0,0,0,0)") {
    layers.unshift(`linear-gradient(180deg, ${veilColor} 0%, ${veilColor} 100%)`);
  }

  return {
    "html, body, #root": { height: "100%" },
    "html, body": {
      backgroundImage: layers.join(","),
      backgroundAttachment: "fixed",
      backgroundColor: mode === "dark" ? c2 : c1,
      backgroundRepeat: "no-repeat",
      transition: "background-color .6s ease",
    },
  };
}

export function pageBackground(mode: ThemeMode, scene?: Scene) {
  return sceneBackground(mode, scene ?? { bucket: "afternoon", weather: null });
}



