import { createTheme, Theme } from "@mui/material/styles";

export type ThemeMode = "light" | "dark";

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

export function pageBackground(mode: ThemeMode) {
  return mode === "dark"
    ? {
        "html, body, #root": { height: "100%" },
        "html, body": {
          backgroundImage:
            "radial-gradient(1100px 620px at 8% -10%, rgba(76,72,168,0.55) 0%, rgba(13,16,32,0) 60%)," +
            "radial-gradient(900px 520px at 96% 2%, rgba(120,74,180,0.45) 0%, rgba(13,16,32,0) 58%)," +
            "radial-gradient(900px 640px at 50% 115%, rgba(32,88,132,0.5) 0%, rgba(13,16,32,0) 62%)," +
            "linear-gradient(180deg,#0c0f1e 0%,#0a0c18 100%)",
          backgroundAttachment: "fixed",
          backgroundColor: "#0a0c18",
          backgroundRepeat: "no-repeat",
        },
      }
    : {
        "html, body, #root": { height: "100%" },
        "html, body": {
          backgroundImage:
            "radial-gradient(1200px 700px at 4% -14%, rgba(129,140,248,0.55) 0%, rgba(129,140,248,0) 62%)," +
            "radial-gradient(900px 560px at 94% -8%, rgba(192,132,252,0.45) 0%, rgba(192,132,252,0) 58%)," +
            "radial-gradient(900px 620px at 50% 118%, rgba(56,189,248,0.32) 0%, rgba(56,189,248,0) 62%)," +
            "linear-gradient(180deg,#f5f7fe 0%,#e9edfa 100%)",
          backgroundAttachment: "fixed",
          backgroundColor: "#eef1fa",
          backgroundRepeat: "no-repeat",
        },
      };
}


