import { signedDownloadUrl } from "./auth";

/**
 * 全站唯一的音乐播放器。
 *
 * 之所以不放在 MediaViewer 里：播放实例必须活在 React 树之外，
 * 这样关掉播放界面、切分区、开文件都没影响，只要网页还开着歌就一直播。
 */

export interface Track {
  key: string;
  name: string;
  size?: number;
}

export type RepeatMode = "all" | "one" | "off";

export interface MusicState {
  tracks: Track[];
  index: number;
  playing: boolean;
  loading: boolean;
  time: number;
  duration: number;
  volume: number;
  muted: boolean;
  repeat: RepeatMode;
  shuffle: boolean;
  rate: number;
  error: string | null;
  /** 悬浮窗是否展开 */
  expanded: boolean;
}

const PREF_KEY = "flaredrive.music";

interface Prefs {
  volume?: number;
  muted?: boolean;
  repeat?: RepeatMode;
  shuffle?: boolean;
  rate?: number;
}

function readPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Prefs;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writePrefs() {
  try {
    localStorage.setItem(
      PREF_KEY,
      JSON.stringify({
        volume: state.volume,
        muted: state.muted,
        repeat: state.repeat,
        shuffle: state.shuffle,
        rate: state.rate,
      })
    );
  } catch {
    /* 隐私模式写入失败无所谓 */
  }
}

const prefs = readPrefs();

let state: MusicState = {
  tracks: [],
  index: -1,
  playing: false,
  loading: false,
  time: 0,
  duration: 0,
  volume:
    typeof prefs.volume === "number" && prefs.volume >= 0 && prefs.volume <= 1
      ? prefs.volume
      : 0.85,
  muted: Boolean(prefs.muted),
  repeat: prefs.repeat ?? "all",
  shuffle: Boolean(prefs.shuffle),
  rate:
    typeof prefs.rate === "number" && prefs.rate >= 0.5 && prefs.rate <= 2
      ? prefs.rate
      : 1,
  error: null,
  expanded: false,
};

const listeners = new Set<() => void>();

function set(patch: Partial<MusicState>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

export function musicState() {
  return state;
}

export function subscribeMusic(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

let audio: HTMLAudioElement | null = null;
let loadToken = 0;

function ensureAudio() {
  if (audio) return audio;
  const el = new Audio();
  el.preload = "metadata";
  el.volume = state.muted ? 0 : state.volume;
  el.playbackRate = state.rate;

  el.addEventListener("loadedmetadata", () => {
    set({
      duration: Number.isFinite(el.duration) ? el.duration : 0,
      loading: false,
    });
  });
  el.addEventListener("durationchange", () => {
    if (Number.isFinite(el.duration)) set({ duration: el.duration });
  });
  el.addEventListener("timeupdate", () => {
    set({ time: el.currentTime });
  });
  el.addEventListener("play", () => {
    set({ playing: true, error: null });
    syncSession("playing");
  });
  el.addEventListener("pause", () => {
    set({ playing: false });
    syncSession("paused");
  });
  el.addEventListener("waiting", () => set({ loading: true }));
  el.addEventListener("playing", () => set({ loading: false }));
  el.addEventListener("canplay", () => set({ loading: false }));
  el.addEventListener("error", () => {
    set({
      loading: false,
      playing: false,
      error: "这个文件浏览器播不了，可以下载后用本地播放器打开",
    });
  });
  el.addEventListener("ended", () => {
    if (state.repeat === "one") {
      el.currentTime = 0;
      void el.play();
      return;
    }
    const last = state.index >= state.tracks.length - 1;
    if (!last || state.repeat === "all") {
      void step(1, true);
    } else {
      set({ playing: false, time: 0 });
    }
  });

  bindSession();
  audio = el;
  return el;
}

function syncSession(playbackState?: MediaSessionPlaybackState) {
  const ms = typeof navigator !== "undefined" ? navigator.mediaSession : null;
  if (!ms) return;
  const track = state.tracks[state.index];
  try {
    if (track) {
      ms.metadata = new MediaMetadata({
        title: track.name,
        artist: "Flare Drive · 私人网盘",
        album: "正在播放",
        artwork: [{ src: ARTWORK, sizes: "256x256", type: "image/svg+xml" }],
      });
    }
    if (playbackState) ms.playbackState = playbackState;
  } catch {
    /* 部分浏览器不支持 MediaMetadata */
  }
}

/** 锁屏 / 系统媒体中心显示的小封面，画成和网页里一样的紫渐变 */
const ARTWORK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#a855f7"/>' +
      "</linearGradient></defs>" +
      '<rect width="256" height="256" rx="56" fill="url(#g)"/>' +
      '<circle cx="128" cy="128" r="66" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="3"/>' +
      '<path d="M150 88v56a18 18 0 1 1-12-17V98l-30 7v47a18 18 0 1 1-12-17v-45z" fill="#fff" opacity="0.92"/>' +
      "</svg>"
  );

function bindSession() {
  const ms = typeof navigator !== "undefined" ? navigator.mediaSession : null;
  if (!ms) return;
  const safe = (action: MediaSessionAction, fn: () => void) => {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      /* 不支持这个动作就跳过 */
    }
  };
  safe("play", () => void togglePlay());
  safe("pause", () => void togglePlay());
  safe("nexttrack", () => void step(1));
  safe("previoustrack", () => void prev());
  safe("seekbackward", () => seek(Math.max(0, (audio?.currentTime ?? 0) - 10)));
  safe("seekforward", () =>
    seek(Math.min(state.duration || 0, (audio?.currentTime ?? 0) + 10))
  );
}

async function load(index: number, autoplay: boolean) {
  const track = state.tracks[index];
  if (!track) return;
  const el = ensureAudio();
  // 连续点下一首时，只让最后一次的直链生效
  loadToken += 1;
  const token = loadToken;
  set({ index, time: 0, duration: 0, loading: true, error: null });
  try {
    const url = await signedDownloadUrl(track.key, { ttlSeconds: 6 * 3600 });
    if (token !== loadToken) return;
    el.src = url;
    el.playbackRate = state.rate;
    if (autoplay) await el.play();
  } catch (error) {
    if (token !== loadToken) return;
    const reason = error instanceof Error ? error.name : "";
    // 浏览器的自动播放策略拦住了：不算错误，让用户点一下播放键
    if (reason === "NotAllowedError" || reason === "AbortError") {
      set({ loading: false, playing: false });
      return;
    }
    set({
      loading: false,
      playing: false,
      error: error instanceof Error ? error.message : "加载失败",
    });
  }
}

async function step(dir: 1 | -1, _auto = false) {
  const total = state.tracks.length;
  if (!total) return;
  if (total === 1) {
    const el = ensureAudio();
    el.currentTime = 0;
    await el.play().catch(() => undefined);
    return;
  }
  let next = state.index;
  if (state.shuffle) {
    let guard = 0;
    do {
      next = Math.floor(Math.random() * total);
      guard += 1;
    } while (next === state.index && guard < 30);
  } else {
    next = (state.index + dir + total) % total;
  }
  await load(next, true);
}

/* ————————————————— 对外操作 ————————————————— */

export function playTracks(tracks: Track[], index = 0, expand = false) {
  const list = tracks.filter((track) => track && track.key);
  if (!list.length) return;
  const start = Math.min(Math.max(index, 0), list.length - 1);
  set({ tracks: list, expanded: state.expanded || expand });
  void load(start, true);
}

export function playIndex(index: number) {
  if (!state.tracks[index]) return;
  void load(index, true);
}

export function togglePlay() {
  if (!state.tracks.length) return;
  const el = ensureAudio();
  if (el.paused) {
    void el.play().catch(() => set({ playing: false }));
  } else {
    el.pause();
  }
}

export function next() {
  void step(1);
}

export function prev() {
  const el = ensureAudio();
  if (el.currentTime > 3) {
    seek(0);
    return;
  }
  void step(-1);
}

export function seek(seconds: number) {
  const el = ensureAudio();
  const target = Math.min(Math.max(seconds, 0), state.duration || seconds);
  el.currentTime = target;
  set({ time: target });
}

export function setVolume(value: number) {
  const el = ensureAudio();
  const v = Math.min(Math.max(value, 0), 1);
  el.volume = v;
  el.muted = v === 0;
  set({ volume: v, muted: v === 0 });
  writePrefs();
}

export function toggleMute() {
  const el = ensureAudio();
  const muted = !state.muted;
  el.muted = muted;
  set({ muted });
  writePrefs();
}

export function cycleRepeat() {
  const order: RepeatMode[] = ["all", "one", "off"];
  const index = order.indexOf(state.repeat);
  const repeat = order[(index + 1) % order.length];
  set({ repeat });
  writePrefs();
}

export function toggleShuffle() {
  set({ shuffle: !state.shuffle });
  writePrefs();
}

export function setRate(rate: number) {
  const el = ensureAudio();
  el.playbackRate = rate;
  set({ rate });
  writePrefs();
}

export function expandMusic(expanded = true) {
  set({ expanded });
}

export function stopMusic() {
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  set({
    tracks: [],
    index: -1,
    playing: false,
    loading: false,
    time: 0,
    duration: 0,
    error: null,
    expanded: false,
  });
  syncSession("none");
}

/** 让「最近 / 相册」等入口也能把当前文件排进播放列表 */
export function tracksFromTracks(items: Track[]) {
  return items.filter((item) => item && item.key);
}

export function formatClock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
