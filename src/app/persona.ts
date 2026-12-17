export const NAME_KEY = "flaredrive.nickname";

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

export type DayBucket =
  | "dawn"
  | "morning"
  | "noon"
  | "afternoon"
  | "dusk"
  | "night"
  | "deepNight";

export function bucketOf(date: Date = new Date()): DayBucket {
  const hour = date.getHours();
  if (hour >= 5 && hour < 7) return "dawn";
  if (hour >= 7 && hour < 11) return "morning";
  if (hour >= 11 && hour < 13) return "noon";
  if (hour >= 13 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 19) return "dusk";
  if (hour >= 19 && hour < 23) return "night";
  return "deepNight";
}

export const BUCKET_GREETING: Record<DayBucket, string> = {
  dawn: "早上好",
  morning: "上午好",
  noon: "中午好",
  afternoon: "下午好",
  dusk: "傍晚好",
  night: "晚上好",
  deepNight: "夜深了",
};

export const BUCKET_HINT: Record<DayBucket, string> = {
  dawn: "天刚亮，慢慢来",
  morning: "新的一天，从整理文件开始",
  noon: "记得吃点东西再干活",
  afternoon: "下午茶时间，效率别透支",
  dusk: "忙完早点收工",
  night: "夜里安静，慢慢整理",
  deepNight: "已经很晚了，注意休息",
};

/** 白天用浅色主题，入夜自动切深色（用户手动切换后以手动为准） */
export function prefersDark(date: Date = new Date()) {
  const bucket = bucketOf(date);
  return bucket === "night" || bucket === "deepNight";
}
