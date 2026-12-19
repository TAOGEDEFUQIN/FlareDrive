import { ThemeProvider } from "@mui/material/styles";
import {
  Box,
  CssBaseline,
  GlobalStyles,
  Snackbar,
  Stack,
  useMediaQuery,
} from "@mui/material";
import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { SortKey, ViewMode } from "./Header";
import LoginDialog from "./LoginDialog";
import Main from "./Main";
import ProgressDialog from "./ProgressDialog";
import TransferStrip from "./TransferStrip";
import Backdrop from "./Backdrop";
import GreetingBar from "./GreetingBar";
import LeftRail from "./LeftRail";
import AccountHub from "./AccountHub";
import PhoneHub from "./PhoneHub";
import ChatDock from "./ChatDock";
import MusicDock from "./MusicDock";
import MediaViewer from "./MediaViewer";
import { NameDialog } from "./Dialogs";
import CleanupDialog from "./CleanupDialog";
import { TransferQueueProvider } from "./app/transferQueue";
import { clearCred, getCred, UNAUTHORIZED_EVENT } from "./app/auth";
import { setReservedRight } from "./app/float";
import { isSheetOpen, subscribeSheet } from "./app/shell";
import { bindEdgeSwipes, anySheetOpen, requestSheet } from "./app/shell";
import { getCwd, subscribeCwd } from "./app/cwd";
import {
  DayBucket,
  NAME_KEY,
  bucketOf,
  prefersDark,
  readAvatar,
  readNickname,
  writeAvatar,
  writeNickname,
} from "./app/persona";
import { WeatherInfo, fetchWeather, sunOf } from "./app/weather";
import { loadRemoteProfile, saveRemoteProfile } from "./app/profile";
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
  avatar,
  onAvatarChange,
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
  avatar: string;
  onAvatarChange: (dataUrl: string) => void;
  weather: WeatherInfo | null;
  bucket: DayBucket;
}) {
  const [showProgressDialog, setShowProgressDialog] = useState(false);
  const [showCleanup, setShowCleanup] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  /* 手机聊天整页有没有拉开：拉开了就把左边问候条收一收 */
  const chatSheet = useSyncExternalStore(subscribeSheet, () =>
    isSheetOpen("chat")
  );

  /* 三栏（左：问候+存储，右：聊天）只在真的排得下时才开，否则退回单栏 */
  const wide = useMediaQuery("(min-width:1600px)");
  /* 手机：左右两栏的内容各自收进屏幕顶部那个按钮里，点开整页盖住主界面 */
  const phone = useMediaQuery("(max-width:719.95px)");

  /* 手机：没有任何面板打开时，从左边缘往右划出存储页、从右边缘往左划出聊天页 */
  useEffect(() => {
    if (!phone) return;
    return bindEdgeSwipes({
      enabled: () => !anySheetOpen(),
      onLeft: () => setHubOpen(true),
      onRight: () => requestSheet("chat"),
    });
  }, [phone]);

  /* 两侧栏可以各自往边上收，中间的文件区顺势占回地方；记在本地 */
  const [leftOpen, setLeftOpen] = useState(() => {
    try {
      return localStorage.getItem("flaredrive.rail.left") !== "0";
    } catch {
      return true;
    }
  });
  const [rightOpen, setRightOpen] = useState(() => {
    try {
      return localStorage.getItem("flaredrive.rail.right") !== "0";
    } catch {
      return true;
    }
  });
  const toggleRail = (side: "left" | "right") => {
    const next = side === "left" ? !leftOpen : !rightOpen;
    if (side === "left") setLeftOpen(next);
    else setRightOpen(next);
    try {
      localStorage.setItem(`flaredrive.rail.${side}`, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };
  /* 顶部那张问候卡 / 聊天头卡一直贴在两头：栏收起来后内容才往那边铺 */
  const leftInset = wide ? (leftOpen ? 316 : 16) : 0;
  const rightInset = wide ? (rightOpen ? 316 : 16) : 0;
  const bothHidden = wide && !leftOpen && !rightOpen;
  const cwd = useSyncExternalStore(subscribeCwd, getCwd, () => "");

  /* 宽度要按像素算，所以自己盯着视口 */
  const [vw, setVw] = useState(() =>
    typeof window === "undefined" ? 1920 : window.innerWidth
  );
  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /* 内容列：收哪边就往哪边顶到头；两边都收就两端顶到头 */
  const centerW = wide
    ? bothHidden
      ? vw - 32
      : Math.min(1280, vw - leftInset - rightInset)
    : 1280;
  const centerLeft = wide ? (leftInset - rightInset) / 2 : 0;

  // 传输面板：右下角按钮、进度条、下载开始都会走这个入口

  // 右侧聊天栏占着 300 + 两侧留白：悬浮件别往那块里跑
  useEffect(() => {
    setReservedRight(wide && rightOpen ? 332 : 0);
    return () => setReservedRight(0);
  }, [wide, rightOpen]);

  // 分区行尺寸与位置都锁死（和工作台开着时一模一样），内容铺开它不跟着动
  useEffect(() => {
    const root = document.documentElement;
    if (!wide) {
      root.style.setProperty("--fd-nav-w", "100%");
      root.style.setProperty("--fd-nav-shift", "0px");
      return () => {
        root.style.setProperty("--fd-nav-w", "100%");
        root.style.setProperty("--fd-nav-shift", "0px");
      };
    }
    const navW = Math.min(1244, vw - 668);
    const columnX = (vw - centerW) / 2 + centerLeft + 18;
    root.style.setProperty("--fd-nav-w", `${navW}px`);
    root.style.setProperty(
      "--fd-nav-shift",
      `${(vw - navW) / 2 - columnX}px`
    );
    return () => {
      root.style.setProperty("--fd-nav-w", "100%");
      root.style.setProperty("--fd-nav-shift", "0px");
    };
  }, [wide, vw, centerW, centerLeft]);

  // 分区行和左边的问候卡对齐同一个高度
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--fd-top-h",
      wide ? "56px" : "auto"
    );
    return () => {
      document.documentElement.style.setProperty("--fd-top-h", "auto");
    };
  }, [wide]);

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
        width: wide ? `${centerW}px` : "100%",
        maxWidth: wide ? "100%" : 1280,
        margin: "0 auto",
        left: centerLeft,
        transition:
          "width .42s cubic-bezier(.16,.9,.3,1), left .42s cubic-bezier(.16,.9,.3,1)",
        padding: wide
          ? "14px 18px calc(18px + var(--fd-music-h, 0px))"
          : phone
          ? "calc(54px + env(safe-area-inset-top) + 8px) 12px calc(18px + var(--fd-music-h, 0px))"
          : "0 18px calc(18px + var(--fd-music-h, 0px))",
        boxSizing: "border-box",
      }}
    >
      {/* 宽屏三栏：左栏问候 + 存储，中间内容，右栏聊天；两条栏都能往边上收 */}
      {wide ? (
        <LeftRail
          open={leftOpen}
          onToggle={() => toggleRail("left")}
          nickname={nickname}
          avatar={avatar}
          weather={weather}
          bucket={bucket}
          mode={mode}
          onToggleMode={onToggleMode}
          onRenameNickname={onRenameNickname}
          onOpenShares={() =>
            window.dispatchEvent(new Event("flaredrive:open-shares"))
          }
          onCleanup={() => setShowCleanup(true)}
          onLogout={onLogout}
          onError={onError}
          cwd={cwd}
          onUpload={() =>
            window.dispatchEvent(new Event("flaredrive:refresh"))
          }
        />
      ) : phone ? (
        <GreetingBar
          variant="phone"
          nickname={nickname}
          avatar={avatar}
          weather={weather}
          bucket={bucket}
          compact={chatSheet}
          onOpenHub={() => setHubOpen(true)}
        />
      ) : (
        <GreetingBar
          nickname={nickname}
          avatar={avatar}
          weather={weather}
          bucket={bucket}
          onOpenHub={() => setHubOpen(true)}
        />
      )}      {wide ? (
        <Box
          data-fd="rightrail"
          sx={{
            position: "fixed",
            right: 16,
            top: 14,
            bottom: 14,
            width: 300,
            zIndex: 1245,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <ChatDock
            nickname={nickname}
            mode="column"
            bodyOpen={rightOpen}
            onToggleBody={() => toggleRail("right")}
          />
        </Box>
      ) : (
        <ChatDock nickname={nickname} />
      )}
      <MusicDock />
      <TransferStrip onOpen={() => setShowProgressDialog(true)} />
      <Main
        search={search}
        onSearchChange={setSearch}
        view={view}
        onViewChange={setView}
        sort={sort}
        onSortChange={setSort}
        mode={mode}
        onToggleMode={onToggleMode}
        onCreateFolder={() =>
          window.dispatchEvent(new Event("flaredrive:create-folder"))
        }
        onError={onError}
      />
      <ProgressDialog
        open={showProgressDialog}
        onClose={() => setShowProgressDialog(false)}
      />
      <CleanupDialog open={showCleanup} onClose={() => setShowCleanup(false)} />
      {/* 手机：点左上角问候条，从左边推出整页「存储 / 回收站 / 账号 / 上传」 */}
      {phone && (
        <PhoneHub
          open={hubOpen}
          onClose={() => setHubOpen(false)}
          nickname={nickname}
          avatar={avatar}
          onAvatarChange={onAvatarChange}
          weather={weather}
          bucket={bucket}
          mode={mode}
          onToggleMode={onToggleMode}
          onRenameNickname={onRenameNickname}
          onOpenShares={() =>
            window.dispatchEvent(new Event("flaredrive:open-shares"))
          }
          onCleanup={() => {
            setHubOpen(false);
            setShowCleanup(true);
          }}
          onLogout={onLogout}
          onError={onError}
          cwd={cwd}
          onUpload={() =>
            window.dispatchEvent(new Event("flaredrive:refresh"))
          }
        />
      )}
      <AccountHub
        open={hubOpen && !phone}
        onClose={() => setHubOpen(false)}
        nickname={nickname}
        avatar={avatar}
        onAvatarChange={onAvatarChange}
        mode={mode}
        onToggleMode={onToggleMode}
        onRenameNickname={onRenameNickname}
        onOpenShares={() =>
          window.dispatchEvent(new Event("flaredrive:open-shares"))
        }
        onCleanup={() => {
          setHubOpen(false);
          setShowCleanup(true);
        }}
        onLogout={onLogout}
        onError={onError}
      />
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
  const [avatar, setAvatar] = useState(() => readAvatar());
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
    const now = new Date();
    setMode(
      prefersDark(now, { sun: sunOf(weather), timeZone: weather?.timeZone })
        ? "dark"
        : "light"
    );
  }, [bucket, manualTheme, weather]);

  // 每 60 秒刷新一次时段，跨过整点/日出日落时背景与问候会跟着变
  useEffect(() => {
    const tick = () =>
      setBucket(
        bucketOf(new Date(), {
          sun: sunOf(weather),
          timeZone: weather?.timeZone,
        })
      );
    tick();
    const timer = window.setInterval(tick, 60000);
    return () => window.clearInterval(timer);
  }, [weather]);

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

  // 昵称以桶里的配置为准：每次进入都对齐一次，别的设备改过名字这里就能跟上。
  // 桶里没有但本机有（老数据）就反向补传，两边都没有才弹框问一次。
  useEffect(() => {
    if (!authed) return;
    let alive = true;

    const sync = () => {
      loadRemoteProfile().then((remote) => {
        if (!alive) return;
        const local = readNickname();
        if (remote?.avatar && remote.avatar !== readAvatar()) {
          writeAvatar(remote.avatar);
          setAvatar(remote.avatar);
        }
        if (remote?.nickname && remote.nickname !== local) {
          writeNickname(remote.nickname);
          setNickname(remote.nickname);
          setAskName(false);
          return;
        }
        if (remote?.nickname) return;
        if (local) {
          saveRemoteProfile({ nickname: local, avatar: readAvatar() });
          return;
        }
        setAskName(true);
      });
    };

    sync();

    // 切回这个标签页时再对齐一次，避免另一台设备刚改完这边还是旧的
    const onVisible = () => {
      if (document.visibilityState === "visible") sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [authed]);

  // 同一个浏览器开了多个标签页时，改名立刻同步到其它标签
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== NAME_KEY) return;
      const next = (event.newValue ?? "").trim();
      if (next) setNickname(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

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
      2800
    );
    return () => {
      window.clearTimeout(timer);
      document.body.classList.remove("fd-intro");
    };
  }, []);

  // 开始并行下载时自动弹出传输面板，方便看进度与速度
  const handleLogout = () => {
    // 退出前让各块依次撤出，再回到登录页
    document.body.classList.add("fd-exiting");
    window.setTimeout(() => {
      document.body.classList.remove("fd-exiting");
      clearCred();
      setAuthed(false);
    }, 520);
  };

  const saveNickname = (value: string) => {
    const name = value.trim();
    if (!name) return;
    setNameBusy(true);
    writeNickname(name);
    setNickname(name);
    setAskName(false);
    // 先让界面立刻见效，同时确保桶里写上；失败就再试一次
    const payload = { nickname: name, avatar: readAvatar() };
    saveRemoteProfile(payload).then((ok) => {
      if (!ok) saveRemoteProfile(payload);
    });
    setNameBusy(false);
  };

  /* 换头像：先落本地立刻生效，再连同昵称一起写进桶里，别的设备就跟着换 */
  const saveAvatar = (dataUrl: string) => {
    writeAvatar(dataUrl);
    setAvatar(dataUrl);
    const payload = { nickname: readNickname(), avatar: dataUrl };
    saveRemoteProfile(payload).then((ok) => {
      if (!ok) saveRemoteProfile(payload);
    });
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
            /* 卡片：从下方带一点倾斜与虚化翻起来，落定时带轻微回弹 */
            "@keyframes fdRise": {
              "0%": {
                opacity: 0,
                transform: "translateY(30px) scale(0.9) rotateX(10deg)",
                filter: "blur(8px)",
              },
              "55%": { opacity: 1, filter: "blur(0px)" },
              "78%": { transform: "translateY(-4px) scale(1.012) rotateX(0deg)" },
              "100%": {
                opacity: 1,
                transform: "translateY(0) scale(1) rotateX(0deg)",
                filter: "blur(0px)",
              },
            },
            /* 卡片退场：向上抽走并收拢、虚化 */
            "@keyframes fdCardOut": {
              "0%": { opacity: 1, transform: "none", filter: "blur(0px)" },
              "100%": {
                opacity: 0,
                transform: "translateY(-22px) scale(0.92)",
                filter: "blur(5px)",
              },
            },
            /* 整块元素（问候栏、工具栏、面包屑）入场 */
            "@keyframes fdGreetIn": {
              "0%": {
                opacity: 0,
                transform: "translate(-22px,-18px) scale(0.94) rotate(-1.2deg)",
              },
              "68%": { opacity: 1, transform: "translate(3px,2px) scale(1.01) rotate(0deg)" },
              "100%": { opacity: 1, transform: "none" },
            },
            "@keyframes fdToolbarIn": {
              "0%": {
                opacity: 0,
                transform: "translateY(-38px) scale(0.97)",
                filter: "blur(10px)",
              },
              "70%": { opacity: 1, transform: "translateY(3px) scale(1.004)", filter: "blur(0px)" },
              "100%": { opacity: 1, transform: "none", filter: "blur(0px)" },
            },
            /* 问候栏上扫过的一道微光：扫完淡出，不在卡面上留白条 */
            "@keyframes fdShine": {
              "0%": {
                opacity: 0,
                transform: "translateX(-160%)",
              },
              "18%": { opacity: 1 },
              "78%": { opacity: 1 },
              "100%": {
                opacity: 0,
                transform: "translateX(340%)",
              },
            },
            "@keyframes fdAvatarPop": {
              "0%": { opacity: 0, transform: "scale(0.3) rotate(-25deg)" },
              "62%": { opacity: 1, transform: "scale(1.14) rotate(6deg)" },
              "100%": { opacity: 1, transform: "scale(1) rotate(0deg)" },
            },
            "@keyframes fdLineIn": {
              "0%": { opacity: 0, transform: "translateY(14px)", filter: "blur(4px)" },
              "100%": { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
            },
            /* 整页退出：各块依次抽走 */
            "@keyframes fdPartOut": {
              "0%": { opacity: 1, transform: "none" },
              "100%": {
                opacity: 0,
                transform: "translateY(-30px) scale(0.97)",
                filter: "blur(8px)",
              },
            },
            /* 分区整体退场：前 3/4 稳住，等卡片抽完，最后 70ms 才轻轻收一下尾 */
            "@keyframes fdPaneOut": {
              "0%": { opacity: 1, transform: "none", filter: "blur(0px)" },
              "72%": { opacity: 0.98, transform: "translateY(-3px)", filter: "blur(0px)" },
              "100%": {
                opacity: 0,
                transform: "translateY(-12px) scale(0.994)",
                filter: "blur(3px)",
              },
            },
            /* 新分区上来时也别硬切：轻微上浮淡入，接住上一屏的余韵 */
            "@keyframes fdPaneIn": {
              "0%": { opacity: 0, transform: "translateY(10px)" },
              "100%": { opacity: 1, transform: "none" },
            },
            ".fd-pane": {
              animation: "fdPaneIn .26s cubic-bezier(.16,.9,.3,1) both",
            },
            /* 非首次进入（切 Tab / 换目录）：卡片别再用首次入场那套慢动作，
               压到 0.44s + 26ms 阶梯，和整页淡入几乎同时落定 */
            "body:not(.fd-intro) .fd-grid-item": {
              animation: "fdRise .44s cubic-bezier(.16,.9,.3,1) both",
            },
            "body:not(.fd-intro) .fd-grid-item:nth-of-type(2)": {
              animationDelay: "26ms",
            },
            "body:not(.fd-intro) .fd-grid-item:nth-of-type(3)": {
              animationDelay: "52ms",
            },
            "body:not(.fd-intro) .fd-grid-item:nth-of-type(4)": {
              animationDelay: "78ms",
            },
            "body:not(.fd-intro) .fd-grid-item:nth-of-type(5)": {
              animationDelay: "104ms",
            },
            "body:not(.fd-intro) .fd-grid-item:nth-of-type(6)": {
              animationDelay: "130ms",
            },
            "body:not(.fd-intro) .fd-grid-item:nth-of-type(7)": {
              animationDelay: "156ms",
            },
            "body:not(.fd-intro) .fd-grid-item:nth-of-type(n+8)": {
              animationDelay: "182ms",
            },
            /* 骨架屏流光 */
            "@keyframes fdShimmer": {
              "0%": { backgroundPosition: "180% 0" },
              "100%": { backgroundPosition: "-60% 0" },
            },
            /* 存储占比条从左长出来 */
            "@keyframes fdBarGrow": {
              "0%": { transform: "scaleX(0)" },
              "100%": { transform: "scaleX(1)" },
            },
            /* 相册缩略图从下方淡入，带一点点放大 */
            "@keyframes fdPhotoIn": {
              "0%": { opacity: 0, transform: "translateY(14px) scale(.96)" },
              "100%": { opacity: 1, transform: "none" },
            },
            ".fd-greet": {
              position: "relative",
              overflow: "hidden",
              "&::after": {
                content: '""',
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: "45%",
                background:
                  "linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.5) 50%, transparent 100%)",
                pointerEvents: "none",
                opacity: 0,
                animation: "fdShine 1.9s cubic-bezier(.32,.7,.4,1) .75s both",
              },
            },
            ".fd-grid-item": {
              animation: "fdRise .92s cubic-bezier(.16,.9,.3,1) both",
            },
            ".fd-grid-item:nth-of-type(2)": { animationDelay: "75ms" },
            ".fd-grid-item:nth-of-type(3)": { animationDelay: "150ms" },
            ".fd-grid-item:nth-of-type(4)": { animationDelay: "225ms" },
            ".fd-grid-item:nth-of-type(5)": { animationDelay: "300ms" },
            ".fd-grid-item:nth-of-type(6)": { animationDelay: "375ms" },
            ".fd-grid-item:nth-of-type(7)": { animationDelay: "450ms" },
            ".fd-grid-item:nth-of-type(n+8)": { animationDelay: "525ms" },
            /* 首次进入时，卡片排在问候栏、工具栏、面包屑之后依次浮现 */
            ".fd-intro .fd-grid-item:nth-of-type(1)": { animationDelay: "760ms" },
            ".fd-intro .fd-grid-item:nth-of-type(2)": { animationDelay: "840ms" },
            ".fd-intro .fd-grid-item:nth-of-type(3)": { animationDelay: "920ms" },
            ".fd-intro .fd-grid-item:nth-of-type(4)": { animationDelay: "1000ms" },
            ".fd-intro .fd-grid-item:nth-of-type(5)": { animationDelay: "1080ms" },
            ".fd-intro .fd-grid-item:nth-of-type(6)": { animationDelay: "1160ms" },
            ".fd-intro .fd-grid-item:nth-of-type(7)": { animationDelay: "1240ms" },
            ".fd-intro .fd-grid-item:nth-of-type(n+8)": { animationDelay: "1320ms" },
            /* 切换目录时：整页先压着不动，卡片一张接一张向上抽走（150ms，8ms 阶梯，
               最晚 206ms 收完），最后整块再淡出收尾。
               总时长固定 240ms，和 Main 里换内容的时机严格对齐，不会被半路截断。 */
            ".fd-leave .fd-pane": {
              animation: "fdPaneOut 240ms cubic-bezier(.4,0,.6,1) both !important",
              pointerEvents: "none",
            },
            ".fd-leave .fd-grid-item": {
              animation:
                "fdCardOut 150ms cubic-bezier(.4,0,.7,.25) both !important",
              pointerEvents: "none",
            },
            ".fd-leave .fd-grid-item:nth-of-type(2)": { animationDelay: "8ms !important" },
            ".fd-leave .fd-grid-item:nth-of-type(3)": { animationDelay: "16ms !important" },
            ".fd-leave .fd-grid-item:nth-of-type(4)": { animationDelay: "24ms !important" },
            ".fd-leave .fd-grid-item:nth-of-type(5)": { animationDelay: "32ms !important" },
            ".fd-leave .fd-grid-item:nth-of-type(6)": { animationDelay: "40ms !important" },
            ".fd-leave .fd-grid-item:nth-of-type(7)": { animationDelay: "48ms !important" },
            ".fd-leave .fd-grid-item:nth-of-type(n+8)": { animationDelay: "56ms !important" },
            /* 退出登录时整页依次撤出 */
            "body.fd-exiting [data-fd]": {
              animation: "fdPartOut .36s cubic-bezier(.5,0,.75,.2) both !important",
            },
            'body.fd-exiting [data-fd="greet"]': { animationDelay: "0ms !important" },
            'body.fd-exiting [data-fd="toolbar"]': { animationDelay: "60ms !important" },
            'body.fd-exiting [data-fd="path"]': { animationDelay: "110ms !important" },
            "body.fd-exiting .fd-grid-item": {
              animation:
                "fdCardOut .3s cubic-bezier(.5,0,.75,.2) both !important",
              animationDelay: "150ms !important",
            },
            "@keyframes fdBreathe": {
              "0%,100%": { transform: "scale(1)", boxShadow: "0 18px 36px -16px rgba(99,102,241,0.85)" },
              "50%": { transform: "scale(1.035)", boxShadow: "0 22px 44px -14px rgba(139,92,246,0.9)" },
            },
            ".MuiFab-root": {
              animation: "fdBreathe 5.5s ease-in-out infinite",
            },
            /* —— 背景动效：时段的天体与天气的流动 —— */
            "@keyframes fdBgFloatA": {
              "0%": { transform: "translate3d(0,0,0) scale(1)" },
              "50%": { transform: "translate3d(6vw,4vh,0) scale(1.08)" },
              "100%": { transform: "translate3d(0,0,0) scale(1)" },
            },
            "@keyframes fdBgFloatB": {
              "0%": { transform: "translate3d(0,0,0) scale(1.05)" },
              "50%": { transform: "translate3d(-5vw,-5vh,0) scale(0.95)" },
              "100%": { transform: "translate3d(0,0,0) scale(1.05)" },
            },
            "@keyframes fdBgDrift": {
              "0%": { transform: "translateX(-62vw)" },
              "100%": { transform: "translateX(112vw)" },
            },
            "@keyframes fdBgRainA": {
              "0%": { backgroundPosition: "0 0" },
              "100%": { backgroundPosition: "-240px 760px" },
            },
            "@keyframes fdBgRainB": {
              "0%": { backgroundPosition: "0 0" },
              "100%": { backgroundPosition: "-320px 620px" },
            },
            "@keyframes fdBgSnow": {
              "0%": { backgroundPosition: "0 0" },
              "100%": { backgroundPosition: "24px 560px" },
            },
            "@keyframes fdBgFog": {
              "0%": { transform: "translateX(-4%)" },
              "100%": { transform: "translateX(4%)" },
            },
            "@keyframes fdBgTwinkle": {
              "0%,100%": { opacity: 0.24 },
              "50%": { opacity: 1 },
            },
            "@keyframes fdBgMoon": {
              "0%,100%": { transform: "scale(1)", opacity: 0.92 },
              "50%": { transform: "scale(1.05)", opacity: 1 },
            },
            "@keyframes fdBgSun": {
              "0%,100%": { transform: "scale(1)", opacity: 0.82 },
              "50%": { transform: "scale(1.1)", opacity: 1 },
            },
            "@keyframes fdBgSweep": {
              "0%": { transform: "translateX(0) rotate(18deg)", opacity: 0 },
              "16%": { opacity: 0.85 },
              "72%": { opacity: 0.45 },
              "100%": {
                transform: "translateX(125vw) rotate(18deg)",
                opacity: 0,
              },
            },
            "@keyframes fdBgFlash": {
              "0%,88%,100%": { opacity: 0 },
              "89%": { opacity: 0.72 },
              "90.5%": { opacity: 0 },
              "92%": { opacity: 0.42 },
              "93.5%": { opacity: 0 },
            },
            "@media (prefers-reduced-motion: reduce)": {
              ".fd-grid-item, .MuiFab-root, .MuiFab-root *": {
                animation: "none !important",
              },
              "[data-fd], [data-fd] *, .fd-greet::after": {
                animation: "none !important",
              },
              '[data-fd="backdrop"] span': { animation: "none !important" },
            },
          },
        ]}
      />
      <Backdrop bucket={bucket} weather={weather?.ok ? weather.kind : null} />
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
            avatar={avatar}
            onAvatarChange={saveAvatar}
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



