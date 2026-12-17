import { ThemeProvider } from "@mui/material/styles";
import { CssBaseline, GlobalStyles, Snackbar, Stack } from "@mui/material";
import React, { useEffect, useMemo, useState } from "react";

import Header, { SortKey, ViewMode } from "./Header";
import LoginDialog from "./LoginDialog";
import Main from "./Main";
import ProgressDialog from "./ProgressDialog";
import TransferStrip, { summarize } from "./TransferStrip";
import { Ambient } from "./Greeting";
import GreetingBar from "./GreetingBar";
import MediaViewer from "./MediaViewer";
import { NameDialog } from "./Dialogs";
import CleanupDialog from "./CleanupDialog";
import {
  TransferQueueProvider,
  useTransferQueue,
} from "./app/transferQueue";
import { clearCred, getCred, UNAUTHORIZED_EVENT } from "./app/auth";
import {
  DayBucket,
  bucketOf,
  prefersDark,
  readNickname,
  writeNickname,
} from "./app/persona";
import { WeatherInfo, fetchWeather } from "./app/weather";
import { loadRemoteNickname, saveRemoteNickname } from "./app/profile";
import { buildTheme, pageBackground, Scene, ThemeMode } from "./theme";

function readStored<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T) || fallback;
  } catch {
    return fallback;
  }
}

function Workspace({
  mode,
  onToggleMode,
  view,
  setView,
  sort,
  setSort,
  search,
  setSearch,
  onLogout,
  onError,
  nickname,
  onRenameNickname,
  weather,
  bucket,
}: {
  mode: ThemeMode;
  onToggleMode: () => void;
  view: ViewMode;
  setView: (next: ViewMode) => void;
  sort: SortKey;
  setSort: (next: SortKey) => void;
  search: string;
  setSearch: (value: string) => void;
  onLogout: () => void;
  onError: (error: Error) => void;
  nickname: string;
  onRenameNickname: () => void;
  weather: WeatherInfo | null;
  bucket: DayBucket;
}) {
  const [showProgressDialog, setShowProgressDialog] = useState(false);
  const [showCleanup, setShowCleanup] = useState(false);
  const tasks = useTransferQueue();
  const { count, percent, active } = summarize(tasks);
  const transferType =
    active.find((task) => task.status === "in-progress")?.type ??
    active[0]?.type ??
    "upload";

  // 大文件并行下载开始时自动弹出传输面板
  useEffect(() => {
    const onShowProgress = () => setShowProgressDialog(true);
    window.addEventListener("flaredrive:show-progress", onShowProgress);
    return () =>
      window.removeEventListener("flaredrive:show-progress", onShowProgress);
  }, []);

  return (
    <Stack
      sx={{
        position: "relative",
        zIndex: 1,
        height: "100%",
        width: "100%",
        maxWidth: 1280,
        margin: "0 auto",
        padding: "0 18px 18px",
        boxSizing: "border-box",
      }}
    >
      <GreetingBar nickname={nickname} weather={weather} bucket={bucket} />
      <Header
        search={search}
        onSearchChange={setSearch}
        view={view}
        onViewChange={setView}
        sort={sort}
        onSortChange={setSort}
        mode={mode}
        onToggleMode={onToggleMode}
        onShowProgress={() => setShowProgressDialog(true)}
        onLogout={onLogout}
        onCreateFolder={() =>
          window.dispatchEvent(new Event("flaredrive:create-folder"))
        }
        transferCount={count}
        transferPercent={percent}
        transferType={transferType}
        nickname={nickname}
        onRenameNickname={onRenameNickname}
        onCleanup={() => setShowCleanup(true)}
      />
      <TransferStrip onOpen={() => setShowProgressDialog(true)} />
      <Main search={search} view={view} sort={sort} onSortChange={setSort} onError={onError} />
      <ProgressDialog
        open={showProgressDialog}
        onClose={() => setShowProgressDialog(false)}
      />
      <CleanupDialog open={showCleanup} onClose={() => setShowCleanup(false)} />
    </Stack>
  );
}

function App() {
  const [mode, setMode] = useState<ThemeMode>(() =>
    readStored<ThemeMode>(
      "flaredrive.theme",
      prefersDark() ? "dark" : "light"
    )
  );
  const [authed, setAuthed] = useState(() => Boolean(getCred()));
  const [manualTheme, setManualTheme] = useState(
    () => readStored<string>("flaredrive.theme.manual", "") === "1"
  );
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>(() =>
    readStored<ViewMode>("flaredrive.view", "grid")
  );
  const [sort, setSort] = useState<SortKey>(() =>
    readStored<SortKey>("flaredrive.sort", "time-desc")
  );
  const [error, setError] = useState<Error | null>(null);

  const [nickname, setNickname] = useState(() => readNickname());
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [bucket, setBucket] = useState<DayBucket>(() => bucketOf());
  const [askName, setAskName] = useState(false);
  const [nameBusy, setNameBusy] = useState(false);

  const scene = useMemo<Scene>(
    () => ({ bucket, weather: weather?.ok ? weather.kind : null }),
    [bucket, weather]
  );

  const theme = useMemo(() => buildTheme(mode), [mode]);

  useEffect(() => {
    try {
      localStorage.setItem("flaredrive.theme", mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  // 用户没手动切过主题时，跟随时间自动切明暗（入夜转深色、天亮转浅色）
  useEffect(() => {
    if (manualTheme) return;
    setMode(prefersDark() ? "dark" : "light");
  }, [bucket, manualTheme]);

  // 每 60 秒刷新一次时段，跨过整点/日出日落时背景与问候会跟着变
  useEffect(() => {
    const tick = () => setBucket(bucketOf());
    tick();
    const timer = window.setInterval(tick, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // 天气：定位失败就按默认城市取，取不到就只用时间决定背景
  useEffect(() => {
    if (!authed) return;
    let alive = true;
    fetchWeather().then((info) => {
      if (alive && info) setWeather(info);
    });
    return () => {
      alive = false;
    };
  }, [authed]);

  // 只有真正没有昵称时才问一次：本地没有就尝试从桶里的配置读回来
  useEffect(() => {
    if (!authed || readNickname()) return;
    let alive = true;
    loadRemoteNickname().then((remote) => {
      if (!alive) return;
      if (remote) {
        writeNickname(remote);
        setNickname(remote);
      } else {
        setAskName(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [authed]);

  useEffect(() => {
    const onUnauthorized = () => setAuthed(false);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () =>
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  // 首次进入时按「问候 → 工具栏 → 路径 → 文件」的顺序依次入场
  useEffect(() => {
    document.body.classList.add("fd-intro");
    const timer = window.setTimeout(
      () => document.body.classList.remove("fd-intro"),
      1800
    );
    return () => {
      window.clearTimeout(timer);
      document.body.classList.remove("fd-intro");
    };
  }, []);

  // 开始并行下载时自动弹出传输面板，方便看进度与速度
  const handleLogout = () => {    clearCred();
    setAuthed(false);
  };

  const saveNickname = (value: string) => {
    const name = value.trim();
    if (!name) return;
    setNameBusy(true);
    writeNickname(name);
    saveRemoteNickname(name);
    setNickname(name);
    setAskName(false);
    setNameBusy(false);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles
        styles={[
          pageBackground(mode, scene),
          {
            /* 全局不用小手光标：文件、文件夹、按钮、链接一律默认箭头 */
            "*:not(input):not(textarea):not(select):not([contenteditable='true'])":
              { cursor: "default !important" },
            "input, textarea, [contenteditable='true']": { cursor: "text" },
            "body.fd-pointer-drag *": { userSelect: "none" },
            /* 卡片逐个浮现 */
            "@keyframes fdRise": {
              "0%": { opacity: 0, transform: "translateY(12px) scale(0.985)" },
              "100%": { opacity: 1, transform: "translateY(0) scale(1)" },
            },
            /* 整块元素从上方轻轻落下（问候栏、工具栏、面包屑） */
            "@keyframes fdGreetIn": {
              "0%": { opacity: 0, transform: "translateY(-14px) scale(0.98)" },
              "100%": { opacity: 1, transform: "translateY(0) scale(1)" },
            },
            "@keyframes fdAvatarPop": {
              "0%": { opacity: 0, transform: "scale(0.6) rotate(-8deg)" },
              "100%": { opacity: 1, transform: "scale(1) rotate(0deg)" },
            },
            "@keyframes fdLineIn": {
              "0%": { opacity: 0, transform: "translateY(8px)" },
              "100%": { opacity: 1, transform: "translateY(0)" },
            },
            ".fd-grid-item": {
              animation: "fdRise .42s cubic-bezier(.22,.68,.36,1) both",
            },
            ".fd-grid-item:nth-of-type(2)": { animationDelay: "35ms" },
            ".fd-grid-item:nth-of-type(3)": { animationDelay: "70ms" },
            ".fd-grid-item:nth-of-type(4)": { animationDelay: "105ms" },
            ".fd-grid-item:nth-of-type(5)": { animationDelay: "140ms" },
            ".fd-grid-item:nth-of-type(6)": { animationDelay: "175ms" },
            ".fd-grid-item:nth-of-type(7)": { animationDelay: "210ms" },
            ".fd-grid-item:nth-of-type(n+8)": { animationDelay: "245ms" },
            /* 首次进入时，卡片排在问候栏、工具栏、面包屑之后依次浮现 */
            ".fd-intro .fd-grid-item:nth-of-type(1)": { animationDelay: "400ms" },
            ".fd-intro .fd-grid-item:nth-of-type(2)": { animationDelay: "435ms" },
            ".fd-intro .fd-grid-item:nth-of-type(3)": { animationDelay: "470ms" },
            ".fd-intro .fd-grid-item:nth-of-type(4)": { animationDelay: "505ms" },
            ".fd-intro .fd-grid-item:nth-of-type(5)": { animationDelay: "540ms" },
            ".fd-intro .fd-grid-item:nth-of-type(6)": { animationDelay: "575ms" },
            ".fd-intro .fd-grid-item:nth-of-type(7)": { animationDelay: "610ms" },
            ".fd-intro .fd-grid-item:nth-of-type(n+8)": { animationDelay: "645ms" },
            "@keyframes fdBreathe": {
              "0%,100%": { transform: "scale(1)", boxShadow: "0 18px 36px -16px rgba(99,102,241,0.85)" },
              "50%": { transform: "scale(1.035)", boxShadow: "0 22px 44px -14px rgba(139,92,246,0.9)" },
            },
            ".MuiFab-root": {
              animation: "fdBreathe 5.5s ease-in-out infinite",
            },
            "@media (prefers-reduced-motion: reduce)": {
              ".fd-grid-item, .MuiFab-root, .MuiFab-root *": {
                animation: "none !important",
              },
              ".fd-enter, .fd-enter *": { animation: "none !important" },
            },
          },
        ]}
      />
      <Ambient bucket={bucket} />
      {!authed ? (
        <LoginDialog onSuccess={() => window.location.reload()} />
      ) : (
        <TransferQueueProvider>
          <Workspace
            mode={mode}
            onToggleMode={() => {
              setManualTheme(true);
              try {
                localStorage.setItem("flaredrive.theme.manual", "1");
              } catch {
                /* ignore */
              }
              setMode((current) => (current === "dark" ? "light" : "dark"));
            }}
            nickname={nickname}
            onRenameNickname={() => setAskName(true)}
            view={view}
            setView={(next) => {
              setView(next);
              try {
                localStorage.setItem("flaredrive.view", next);
              } catch {
                /* ignore */
              }
            }}
            sort={sort}
            setSort={(next) => {
              setSort(next);
              try {
                localStorage.setItem("flaredrive.sort", next);
              } catch {
                /* ignore */
              }
            }}
            search={search}
            setSearch={setSearch}
            onLogout={handleLogout}
            onError={setError}
            weather={weather}
            bucket={bucket}
          />
          <MediaViewer />
          <NameDialog
            open={askName}
            title={nickname ? "修改昵称" : "给自己起个名字"}
            label="昵称"
            defaultValue={nickname}
            confirmText="保存"
            busy={nameBusy}
            onClose={() => setAskName(false)}
            onSubmit={saveNickname}
          />
          <Snackbar
            autoHideDuration={5000}
            open={Boolean(error)}
            message={error?.message}
            onClose={() => setError(null)}
          />
        </TransferQueueProvider>
      )}
    </ThemeProvider>
  );
}

export default App;
