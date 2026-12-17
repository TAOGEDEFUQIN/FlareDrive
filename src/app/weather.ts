import type { SunTimes } from "./persona";

export type WeatherKind =
  | "clear"
  | "cloudy"
  | "overcast"
  | "rain"
  | "snow"
  | "fog"
  | "storm";

export interface WeatherInfo {
  kind: WeatherKind;
  label: string;
  temp: number | null;
  isDay: boolean;
  city?: string;
  ok: boolean;
  /** 所在地区的 IANA 时区，例如 Asia/Shanghai */
  timeZone?: string;
  /** 当日日出、日落（当地时间的当天第几分钟） */
  sunrise?: number;
  sunset?: number;
}

export const WEATHER_ICON: Record<WeatherKind, string> = {
  clear: "☀️",
  cloudy: "⛅",
  overcast: "☁️",
  rain: "🌧️",
  snow: "❄️",
  fog: "🌫️",
  storm: "⛈️",
};

const CACHE_KEY = "flaredrive.weather.v2";
const CACHE_MS = 30 * 60 * 1000;
/** 默认坐标：库尔勒 */
const DEFAULT_COORDS = { lat: 41.76, lon: 86.15 };

function mapCode(code: number): { kind: WeatherKind; label: string } {
  if (code === 0) return { kind: "clear", label: "晴" };
  if (code === 1) return { kind: "clear", label: "晴间多云" };
  if (code === 2) return { kind: "cloudy", label: "多云" };
  if (code === 3) return { kind: "overcast", label: "阴" };
  if (code === 45 || code === 48) return { kind: "fog", label: "雾" };
  if (code >= 51 && code <= 57) return { kind: "rain", label: "毛毛雨" };
  if (code >= 61 && code <= 67) return { kind: "rain", label: "下雨" };
  if (code >= 71 && code <= 77) return { kind: "snow", label: "下雪" };
  if (code >= 80 && code <= 82) return { kind: "rain", label: "阵雨" };
  if (code === 85 || code === 86) return { kind: "snow", label: "阵雪" };
  if (code >= 95) return { kind: "storm", label: "雷雨" };
  return { kind: "cloudy", label: "多云" };
}

function readCache(): WeatherInfo | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; data: WeatherInfo };
    if (!parsed?.data || Date.now() - parsed.at > CACHE_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(data: WeatherInfo) {
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ at: Date.now(), data })
    );
  } catch {
    /* ignore */
  }
}

function getCoords(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(DEFAULT_COORDS);
      return;
    }
    let settled = false;
    const done = (value: { lat: number; lon: number }) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = window.setTimeout(() => done(DEFAULT_COORDS), 4000);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        window.clearTimeout(timer);
        done({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
      },
      () => {
        window.clearTimeout(timer);
        done(DEFAULT_COORDS);
      },
      { timeout: 4000, maximumAge: 30 * 60 * 1000 }
    );
  });
}

export async function fetchWeather(): Promise<WeatherInfo | null> {
  const cached = readCache();
  if (cached) return cached;

  try {
    const { lat, lon } = await getCoords();
    const url =
      "https://api.open-meteo.com/v1/forecast?latitude=" +
      lat.toFixed(3) +
      "&longitude=" +
      lon.toFixed(3) +
      "&current=temperature_2m,weather_code,is_day" +
      "&daily=sunrise,sunset&forecast_days=1&timezone=auto";
    const response = await fetch(url, {
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      timezone?: string;
      current?: {
        temperature_2m?: number;
        weather_code?: number;
        is_day?: number;
      };
      daily?: {
        sunrise?: string[];
        sunset?: string[];
      };
    };
    const current = json?.current;
    if (!current) return null;
    const { kind, label } = mapCode(Number(current.weather_code ?? 2));
    const info: WeatherInfo = {
      kind,
      label,
      temp:
        typeof current.temperature_2m === "number"
          ? Math.round(current.temperature_2m)
          : null,
      isDay: Number(current.is_day) === 1,
      ok: true,
      timeZone: json?.timezone,
      sunrise: clockMinutes(json?.daily?.sunrise?.[0]),
      sunset: clockMinutes(json?.daily?.sunset?.[0]),
    };
    writeCache(info);
    return info;
  } catch {
    return null;
  }
}

/** "2026-12-17T09:52" → 592（当天第几分钟） */
function clockMinutes(iso?: string): number | undefined {
  if (!iso) return undefined;
  const time = iso.split("T")[1];
  if (!time) return undefined;
  const [hour, minute] = time.split(":");
  const h = Number(hour);
  const m = Number(minute);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return undefined;
  return h * 60 + m;
}

/** 从天气数据里取出该地区的日出日落，供时段划分使用 */
export function sunOf(info: WeatherInfo | null): SunTimes | null {
  if (!info?.ok || typeof info.sunrise !== "number" || typeof info.sunset !== "number") {
    return null;
  }
  return { sunrise: info.sunrise, sunset: info.sunset };
}

