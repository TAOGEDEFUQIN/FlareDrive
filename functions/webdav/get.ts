import { notFound } from "./utils";
import { RequestHandlerParams } from "./utils";

export async function handleRequestGet({
  bucket,
  path,
  request,
}: RequestHandlerParams) {
  const obj = await bucket.get(path, {
    onlyIf: request.headers,
    range: request.headers,
  });
  if (obj === null) return notFound();
  if (!("body" in obj))
    return new Response("Preconditions failed", { status: 412 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("ETag", obj.httpEtag);

  // R2 命中 Range 时会把 range 信息带回来，这里补上 206 与 Content-Range，
  // 否则浏览器/下载器无法断点续传，也无法做多连接并行下载。
  const range = (obj as unknown as {
    range?: { offset?: number; length?: number };
  }).range;
  const requestedRange = request.headers.get("Range");
  let status = 200;
  if (
    requestedRange &&
    range &&
    typeof range.offset === "number" &&
    typeof range.length === "number"
  ) {
    status = 206;
    const total = Math.max(obj.size, range.offset + range.length);
    headers.set(
      "Content-Range",
      `bytes ${range.offset}-${range.offset + range.length - 1}/${total}`
    );
    headers.set("Content-Length", String(range.length));
  }

  if (path.startsWith("_$flaredrive$/thumbnails/")) {
    headers.set("Cache-Control", "max-age=31536000");
  } else {
    // 文件内容不走边缘缓存，避免 206 分片与完整内容互相污染、以及重新上传后拿到旧文件
    headers.set("Cache-Control", "private, no-store");
  }

  const url = new URL(request.url);
  if (url.searchParams.get("dl") === "1") {
    const filename = path.split("/").pop() ?? "download";
    headers.set(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`
    );
  }

  return new Response(obj.body, { status, headers });
}
