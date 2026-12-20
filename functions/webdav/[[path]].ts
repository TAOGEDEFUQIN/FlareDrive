import { notFound, parseBucketPath, verifyToken } from "./utils";
import { handleRequestCopy } from "./copy";
import { handleRequestDelete } from "./delete";
import { handleRequestGet } from "./get";
import { handleRequestHead } from "./head";
import { handleRequestMkcol } from "./mkcol";
import { handleRequestMove } from "./move";
import { handleRequestPropfind } from "./propfind";
import { handleRequestPut } from "./put";
import { RequestHandlerParams } from "./utils";
import { handleRequestPost } from "./post";

/**
 * 受限伙伴账号（可选）：只允许读写存档目录，其余路径一律拒绝。
 * 用于把云存档共享给朋友，而不暴露网盘里的其他文件。
 */
const PARTNER_ROOT = "GameSaves";
const PARTNER_METHODS = ["GET", "HEAD", "PROPFIND", "PUT", "MKCOL", "DELETE"];

function isPartnerPathAllowed(path: string) {
  if (path.split("/").includes("..")) return false;
  return path === PARTNER_ROOT || path.startsWith(`${PARTNER_ROOT}/`);
}

async function handleRequestOptions() {
  return new Response(null, {
    headers: {
      Allow: Object.keys(HANDLERS).join(", "),
      DAV: "1",
    },
  });
}

async function handleMethodNotAllowed() {
  return new Response(null, { status: 405 });
}

const HANDLERS: Record<
  string,
  (context: RequestHandlerParams) => Promise<Response>
> = {
  PROPFIND: handleRequestPropfind,
  MKCOL: handleRequestMkcol,
  HEAD: handleRequestHead,
  GET: handleRequestGet,
  POST: handleRequestPost,
  PUT: handleRequestPut,
  COPY: handleRequestCopy,
  MOVE: handleRequestMove,
  DELETE: handleRequestDelete,
};

export const onRequest: PagesFunction<{
  WEBDAV_USERNAME: string;
  WEBDAV_PASSWORD: string;
  WEBDAV_PUBLIC_READ?: string;
  PARTNER_USERNAME?: string;
  PARTNER_PASSWORD?: string;
}> = async function (context) {
  const env = context.env;
  const request: Request = context.request;
  if (request.method === "OPTIONS") return handleRequestOptions();

  const [bucket, path] = parseBucketPath(context);
  if (!bucket) return notFound();

  const skipAuth =
    (env.WEBDAV_PUBLIC_READ === "1" &&
      ["GET", "HEAD", "PROPFIND"].includes(request.method)) ||
    // 缩略图地址是内容摘要，无法被猜到，允许 <img> 直接加载（否则图床页会显示裂图）
    (["GET", "HEAD"].includes(request.method) &&
      path.startsWith("_$flaredrive$/thumbnails/"));

  if (!skipAuth) {
    if (!env.WEBDAV_USERNAME || !env.WEBDAV_PASSWORD)
      return new Response("WebDAV protocol is not enabled", { status: 403 });

    const auth = request.headers.get("Authorization");
    if (!auth) {
      // 没有 Basic 认证时，允许带有效下载令牌的 GET / HEAD（用于浏览器原生下载与预览）
      const allowToken =
        ["GET", "HEAD"].includes(request.method) &&
        (await verifyToken(
          env.WEBDAV_PASSWORD,
          path,
          new URL(request.url).searchParams
        ));
      if (allowToken) {
        const method: string = (context.request as Request).method;
        const handler = HANDLERS[method] ?? handleMethodNotAllowed;
        return handler({ bucket, path, request: context.request });
      }
      return new Response("Unauthorized", {
        status: 401,
        headers: { "WWW-Authenticate": `Basic realm="WebDAV"` },
      });
    }
    const expectedAuth = `Basic ${btoa(
      `${env.WEBDAV_USERNAME}:${env.WEBDAV_PASSWORD}`
    )}`;
    if (auth !== expectedAuth) {
      const partnerAuth =
        env.PARTNER_USERNAME && env.PARTNER_PASSWORD
          ? `Basic ${btoa(`${env.PARTNER_USERNAME}:${env.PARTNER_PASSWORD}`)}`
          : "";
      const isPartner = partnerAuth !== "" && auth === partnerAuth;
      if (!isPartner) return new Response("Unauthorized", { status: 401 });
      if (!isPartnerPathAllowed(path))
        return new Response("Forbidden: this account can only access GameSaves", {
          status: 403,
        });
      if (!PARTNER_METHODS.includes(request.method))
        return new Response("Forbidden: method not allowed for this account", {
          status: 403,
        });
    }
  }

  const method: string = (context.request as Request).method;
  const handler = HANDLERS[method] ?? handleMethodNotAllowed;
  return handler({ bucket, path, request: context.request });
};
