import { encodeKey } from "./utils";

/** 昵称存在桶里的私有配置对象中，换浏览器、清缓存后依然能读回来 */
const PROFILE_KEY = "_$flaredrive$/profile.json";

export async function loadRemoteNickname(): Promise<string> {
  try {
    const response = await fetch(`/webdav/${encodeKey(PROFILE_KEY)}`, {
      headers: { "cache-control": "no-cache" },
    });
    if (!response.ok) return "";
    const data = (await response.json()) as { nickname?: string };
    return typeof data?.nickname === "string" ? data.nickname.trim() : "";
  } catch (error) {
    return "";
  }
}

export async function saveRemoteNickname(name: string) {
  try {
    await fetch(`/webdav/${encodeKey(PROFILE_KEY)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nickname: name }),
    });
  } catch (error) {
    /* 远程保存失败不影响本地 */
  }
}
