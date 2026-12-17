import { verifyToken } from "./webdav/utils";

interface Env {
  BUCKET: R2Bucket;
  WEBDAV_PASSWORD: string;
}

const IMAGE_EXT = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "svg"];
const VIDEO_EXT = ["mp4", "webm", "ogv", "mov", "m4v"];
const AUDIO_EXT = ["mp3", "wav", "m4a", "aac", "flac", "ogg", "oga", "opus"];

function escapeHtml(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function humanSize(size: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = size;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function encodeKey(key: string) {
  return key.split("/").map(encodeURIComponent).join("/");
}

function page(title: string, body: string) {
  return new Response(
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="theme-color" content="#6366f1" />
<title>${escapeHtml(title)} · Flare Drive</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
    font-family:"PingFang SC","Microsoft YaHei","Segoe UI",system-ui,sans-serif;
    background:radial-gradient(circle at 15% 0,rgba(129,140,248,.32),transparent 45%),
      radial-gradient(circle at 85% 10%,rgba(168,85,247,.26),transparent 45%),#0d1020;
    color:#eef1ff;padding:24px}
  .card{width:min(560px,100%);border-radius:24px;padding:26px 24px;
    background:rgba(24,27,45,.72);border:1px solid rgba(255,255,255,.09);
    box-shadow:0 40px 80px -50px rgba(0,0,0,.9);backdrop-filter:blur(18px);
    animation:rise .6s cubic-bezier(.16,.9,.3,1) both}
  @keyframes rise{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}
  .badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;
    padding:5px 12px;border-radius:999px;background:rgba(99,102,241,.18);
    color:#c7c9ff;border:1px solid rgba(99,102,241,.35);margin-bottom:14px}
  h1{font-size:19px;line-height:1.35;margin:0 0 8px;word-break:break-all}
  .meta{font-size:12.5px;color:#9aa0bf;margin-bottom:18px}
  .preview{width:100%;border-radius:16px;margin-bottom:16px;display:block;background:#000}
  a.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;
    width:100%;padding:13px 18px;border-radius:14px;font-size:14px;font-weight:700;
    color:#fff;text-decoration:none;background:linear-gradient(135deg,#6366f1,#8b5cf6);
    box-shadow:0 20px 40px -22px rgba(99,102,241,.9)}
  a.btn:active{transform:scale(.99)}
  .tip{font-size:11.5px;color:#7d84a3;margin-top:14px;text-align:center}
</style></head><body><div class="card">${body}</div></body></html>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    }
  );
}

/**
 * 分享页：/s?p=<文件路径>&exp=<过期时间>&sig=<签名>
 * 收件人不用登录，打开就是一页漂亮的下载 / 预览页。
 */
export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const path = url.searchParams.get("p") ?? "";
  if (!path) {
    return page("链接不完整", `<h1>这个链接少了一点东西</h1>
      <div class="meta">请把完整的分享链接复制过来再打开。</div>`);
  }

  const valid = await verifyToken(
    context.env.WEBDAV_PASSWORD,
    path,
    url.searchParams
  );
  if (!valid) {
    return page(
      "链接已失效",
      `<div class="badge">链接已失效</div>
       <h1>这个分享链接过期或无效了</h1>
       <div class="meta">可以让对方重新生成一个分享链接（最长 7 天有效）。</div>`
    );
  }

  const cleanKey = path.replace(/\/+$/, "");
  const name = cleanKey.split("/").pop() || "文件";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";

  let size = 0;
  let contentType = "";
  try {
    const head = await context.env.BUCKET.head(cleanKey);
    size = head?.size ?? 0;
    contentType = head?.httpMetadata?.contentType ?? "";
  } catch {
    /* 读不到属性也照样给下载按钮 */
  }

  const exp = url.searchParams.get("exp") ?? "";
  const sig = url.searchParams.get("sig") ?? "";
  const direct = `/webdav/${encodeKey(cleanKey)}?exp=${encodeURIComponent(
    exp
  )}&sig=${encodeURIComponent(sig)}`;
  const download = `${direct}&dl=1`;

  const isImage =
    contentType.startsWith("image/") ||
    IMAGE_EXT.includes(ext) ||
    false;
  const isVideo = contentType.startsWith("video/") || VIDEO_EXT.includes(ext);
  const isAudio = contentType.startsWith("audio/") || AUDIO_EXT.includes(ext);

  const preview = isImage
    ? `<img class="preview" src="${direct}" alt="${escapeHtml(name)}" />`
    : isVideo
    ? `<video class="preview" src="${direct}" controls playsinline></video>`
    : isAudio
    ? `<audio class="preview" src="${direct}" controls style="background:transparent"></audio>`
    : "";

  return page(
    name,
    `<div class="badge">Flare Drive · 私人分享</div>
     <h1>${escapeHtml(name)}</h1>
     <div class="meta">${size ? humanSize(size) : "文件"}${
      isImage ? " · 图片" : isVideo ? " · 视频" : isAudio ? " · 音频" : ""
    }</div>
     ${preview}
     <a class="btn" href="${download}" rel="noopener">下载到本地</a>
     <div class="tip">此链接由小桃分享，过期后自动失效。</div>`
  );
};
