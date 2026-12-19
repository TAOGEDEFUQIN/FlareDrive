import { encodeKey } from "./utils";

/** 昵称与头像存在桶里的私有配置对象中，换浏览器、清缓存后依然能读回来 */
const PROFILE_KEY = "_$flaredrive$/profile.json";

export type Profile = {
  nickname: string;
  /** 压缩过的头像，data:image/jpeg;base64,...，空串表示还没设置 */
  avatar: string;
};

function normalize(data: unknown): Profile {
  const raw = (data ?? {}) as { nickname?: unknown; avatar?: unknown };
  return {
    nickname: typeof raw.nickname === "string" ? raw.nickname.trim() : "",
    avatar:
      typeof raw.avatar === "string" && raw.avatar.startsWith("data:image/")
        ? raw.avatar
        : "",
  };
}

/**
 * 读桶里的配置。带上时间戳绕开浏览器和边缘节点的缓存，
 * 否则改完名字别的设备可能还拿到旧的那一份。
 */
export async function loadRemoteProfile(): Promise<Profile | null> {
  try {
    const response = await fetch(
      `/webdav/${encodeKey(PROFILE_KEY)}?t=${Date.now()}`,
      { cache: "no-store" }
    );
    if (!response.ok) return null;
    return normalize(await response.json());
  } catch (error) {
    return null;
  }
}

/** 写桶里的配置（昵称和头像一起写，避免互相覆盖） */
export async function saveRemoteProfile(profile: Profile): Promise<boolean> {
  try {
    const response = await fetch(`/webdav/${encodeKey(PROFILE_KEY)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(normalize(profile)),
    });
    return response.ok;
  } catch (error) {
    return false;
  }
}

/** 老接口还留着：只关心昵称的地方不必解构整个对象 */
export async function loadRemoteNickname(): Promise<string> {
  const profile = await loadRemoteProfile();
  return profile?.nickname ?? "";
}
