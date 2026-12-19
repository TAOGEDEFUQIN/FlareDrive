export const NAME_KEY = "flaredrive.nickname";
export const AVATAR_KEY = "flaredrive.avatar";

export function readNickname(): string {
  try {
    return localStorage.getItem(NAME_KEY) || "";
  } catch {
    return "";
  }
}

export function writeNickname(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name.trim());
  } catch {
    /* ignore */
  }
}

/** 头像是一张压小的 dataURL，和昵称一样存在本机并同步到桶里 */
export function readAvatar(): string {
  try {
    return localStorage.getItem(AVATAR_KEY) || "";
  } catch {
    return "";
  }
}

export function writeAvatar(dataUrl: string) {
  try {
    if (dataUrl) localStorage.setItem(AVATAR_KEY, dataUrl);
    else localStorage.removeItem(AVATAR_KEY);
  } catch {
    /* ignore */
  }
}

/** 六个时段：凌晨、早上、中午、下午、傍晚、晚上 */
export type DayBucket =
  | "dawn"
  | "morning"
  | "noon"
  | "afternoon"
  | "dusk"
  | "night";

/** 所在地区的日出、日落，换算成当地时间的「当天第几分钟」 */
export interface SunTimes {
  sunrise: number;
  sunset: number;
}

/** 拿不到日出日落时的中性值（春分前后） */
const DEFAULT_SUN: SunTimes = { sunrise: 6 * 60 + 20, sunset: 18 * 60 + 40 };

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** 取指定时区下的「当天第几分钟」；没给时区就按本机时间 */
export function minuteOfDay(date: Date = new Date(), timeZone?: string): number {
  if (!timeZone) return date.getHours() * 60 + date.getMinutes();
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);
    let hour = -1;
    let minute = 0;
    for (const part of parts) {
      if (part.type === "hour") hour = Number(part.value) % 24;
      if (part.type === "minute") minute = Number(part.value);
    }
    if (hour < 0 || Number.isNaN(hour)) throw new Error("no hour");
    return hour * 60 + minute;
  } catch {
    return date.getHours() * 60 + date.getMinutes();
  }
}

export interface BucketOptions {
  /** 所在地区的日出日落，来自天气接口 */
  sun?: SunTimes | null;
  /** 所在地区的 IANA 时区，例如 Asia/Shanghai */
  timeZone?: string;
}

/**
 * 按「所在地区」的日出日落切时段，而不是一律按 8 点、12 点切：
 * 凌晨（日出前）→ 早上（日出后）→ 中午（11:00）→ 下午（14:00）→ 傍晚（日落前后）→ 晚上（日落后）。
 * 日出日落的落点再夹进人类作息区间，避免西部 9 点还算凌晨、夏天 22 点已算入夜。
 */
export function bucketOf(
  date: Date = new Date(),
  options: BucketOptions = {}
): DayBucket {
  const sun = options.sun ?? DEFAULT_SUN;
  const now = minuteOfDay(date, options.timeZone);

  const morningStart = clamp(sun.sunrise - 80, 5 * 60, 7 * 60 + 30);
  const noonStart = 11 * 60;
  const afternoonStart = 14 * 60;
  const duskStart = clamp(sun.sunset - 70, 17 * 60, 20 * 60);
  const nightStart = clamp(sun.sunset + 45, duskStart + 40, 22 * 60);

  if (now < morningStart) return "dawn";
  if (now < noonStart) return "morning";
  if (now < afternoonStart) return "noon";
  if (now < duskStart) return "afternoon";
  if (now < nightStart) return "dusk";
  return "night";
}

export const BUCKET_GREETING: Record<DayBucket, string> = {
  dawn: "已经很晚了",
  morning: "早上好呀",
  noon: "中午啦",
  afternoon: "下午好",
  dusk: "天快黑了",
  night: "晚上好",
};

export const BUCKET_HINT: Record<DayBucket, string> = {
  dawn: "这个点还没睡，别熬了",
  morning: "新的一天，慢慢来就好",
  noon: "先吃口热的，再忙",
  afternoon: "喝口水，起身活动一下",
  dusk: "忙完就收工吧",
  night: "夜里安静，早点歇着",
};

/** 夜里与凌晨用深色主题（用户手动切换后以手动为准） */
export function prefersDark(
  date: Date = new Date(),
  options: BucketOptions = {}
) {
  const bucket = bucketOf(date, options);
  return bucket === "night" || bucket === "dawn";
}


