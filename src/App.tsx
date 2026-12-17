import { ThemeProvider } from "@mui/material/styles";
import { CssBaseline, GlobalStyles, Snackbar, Stack } from "@mui/material";
import React, { useEffect, useMemo, useState } from "react";

import Header, { SortKey, ViewMode } from "./Header";
import LoginDialog from "./LoginDialog";
import Main from "./Main";
import ProgressDialog from "./ProgressDialog";
import TransferStrip, { summarize } from "./TransferStrip";import {
  TransferQueueProvider,
  useTransferQueue,
} from "./app/transferQueue";
import { clearCred, getCred, UNAUTHORIZED_EVENT } from "./app/auth";
import { buildTheme, pageBackground, ThemeMode } from "./theme";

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
}) {
  const [showProgressDialog, setShowProgressDialog] = useState(false);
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
        height: "100%",
        width: "100%",
        maxWidth: 1280,
        margin: "0 auto",
        padding: "0 18px 18px",
        boxSizing: "border-box",
      }}
    >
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
      />
      <TransferStrip onOpen={() => setShowProgressDialog(true)} />
      <Main search={search} view={view} sort={sort} onSortChange={setSort} onError={onError} />
      <ProgressDialog
        open={showProgressDialog}
        onClose={() => setShowProgressDialog(false)}
      />
    </Stack>
  );
}

function App() {
  const [mode, setMode] = useState<ThemeMode>(() =>
    readStored<ThemeMode>(
      "flaredrive.theme",
      window.matchMedia?.("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
    )
  );
  const [authed, setAuthed] = useState(() => Boolean(getCred()));
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>(() =>
    readStored<ViewMode>("flaredrive.view", "grid")
  );
  const [sort, setSort] = useState<SortKey>(() =>
    readStored<SortKey>("flaredrive.sort", "time-desc")
  );
  const [error, setError] = useState<Error | null>(null);

  const theme = useMemo(() => buildTheme(mode), [mode]);

  useEffect(() => {
    try {
      localStorage.setItem("flaredrive.theme", mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  useEffect(() => {
    const onUnauthorized = () => setAuthed(false);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () =>
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  // 开始并行下载时自动弹出传输面板，方便看进度与速度
  const handleLogout = () => {    clearCred();
    setAuthed(false);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles
        styles={[
          pageBackground(mode),
          {
            "body.fd-pointer-drag": { cursor: "grabbing" },
            "body.fd-pointer-drag *": {
              cursor: "grabbing !important",
              userSelect: "none",
            },
          },
        ]}
      />
      {!authed ? (
        <LoginDialog onSuccess={() => window.location.reload()} />
      ) : (
        <TransferQueueProvider>
          <Workspace
            mode={mode}
            onToggleMode={() =>
              setMode((current) => (current === "dark" ? "light" : "dark"))
            }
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
