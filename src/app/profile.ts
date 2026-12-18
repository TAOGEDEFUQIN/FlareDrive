import { encodeKey } from "./utils";

/** 昵称存在桶里的私有配置对象中，换浏览器、清缓存后依然能读回来 */
const PROFILE_KEY = "_$flaredrive$/profile.json";

/**
 * 读桶里的昵称。带上时间戳绕开浏览器和边缘节点的缓存，
 * 否则改完名字别的设备可能还拿到旧的那一份。
 */
export async function loadRemoteNickname(): Promise<string> {
  try {
    const response = await fetch(
      `/webdav/${encodeKey(PROFILE_KEY)}?t=${Date.now()}`,
      { cache: "no-store" }
    );
    if (!response.ok) return "";
    const data = (await response.json()) as { nickname?: string };
    return typeof data?.nickname === "string" ? data.nickname.trim() : "";
  } catch (error) {
    return "";
  }
}

/** 写桶里的昵称，返回是否写成功（网络抖动时调用方可重试） */
export async function saveRemoteNickname(name: string): Promise<boolean> {
  try {
    const response = await fetch(`/webdav/${encodeKey(PROFILE_KEY)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nickname: name }),
    });
    return response.ok;
  } catch (error) {
    return false;
  }
}
