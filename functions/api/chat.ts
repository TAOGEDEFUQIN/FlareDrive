/**
 * /api/chat —— 把前端的 WebSocket 转发给聊天用的 Durable Object。
 * 这样前端不用跨域，连的地址就是自己站点下的 /api/chat。
 */
import { verifyToken } from "../webdav/utils";

export const onRequest: any = async (context: any) => {
  const { request, env } = context;
  const namespace = env.CHAT_ROOM;

  if (!namespace) {
    return new Response(
      "Chat Worker 还没绑定：请在 Pages 项目的设置里添加 CHAT_ROOM 绑定",
      { status: 503 }
    );
  }

  if (!env.WEBDAV_USERNAME || !env.WEBDAV_PASSWORD) {
    return new Response("WebDAV 未启用", { status: 403 });
  }

  const auth = request.headers.get("Authorization");
  const expected = `Basic ${btoa(
    `${env.WEBDAV_USERNAME}:${env.WEBDAV_PASSWORD}`
  )}`;

  if (auth !== expected) {
    // 浏览器的 WebSocket 不能带自定义头，所以也接受带签名的令牌
    const url = new URL(request.url);
    const allowed = await verifyToken(
      env.WEBDAV_PASSWORD,
      "/chat",
      url.searchParams
    );
    if (!allowed) return new Response("Unauthorized", { status: 401 });
  }

  const id = namespace.idFromName("global");
  return namespace.get(id).fetch(request);
};
