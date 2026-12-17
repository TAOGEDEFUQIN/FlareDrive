/**
 * 残留分片管理（R2 未完成的分片上传）
 *
 * R2 的 Workers 绑定没有“列出所有未完成上传”的接口，只能靠 S3 API 的
 * ListMultipartUploads。这里用一个极简的 SigV4 签名直接打 R2 的 S3 端点。
 *
 * 配置放在桶内私有对象 _$flaredrive$/admin.json：
 *   {"accountId":"...","accessKeyId":"...","secretAccessKey":"...","bucket":"..."}
 * 没配置时接口返回 {configured:false}，前端给出提示。
 */

interface Env {
  BUCKET: R2Bucket;
  WEBDAV_PASSWORD: string;
}

interface R2AdminConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

const CONFIG_KEY = "_$flaredrive$/admin.json";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

/** AWS 规范的百分号编码：除 -_.~ 之外全部转义 */
function awsEncode(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

async function sha256Hex(data: string | ArrayBuffer) {
  const buffer =
    typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(data)
  );
}

/** 给 S3 请求做 SigV4 签名，返回可直接 fetch 的 headers */
async function signS3Request(
  config: R2AdminConfig,
  method: string,
  pathname: string,
  query: Record<string, string>
) {
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = await sha256Hex("");

  const canonicalQuery = Object.keys(query)
    .sort()
    .map((key) => `${awsEncode(key)}=${awsEncode(query[key])}`)
    .join("&");

  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    method,
    pathname,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = await hmac(
    new TextEncoder().encode(`AWS4${config.secretAccessKey}`),
    dateStamp
  );
  const kRegion = await hmac(kDate, "auto");
  const kService = await hmac(kRegion, "s3");
  const kSigning = await hmac(kService, "aws4_request");
  const signature = Array.from(new Uint8Array(await hmac(kSigning, stringToSign)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return {
    url: `https://${host}${pathname}${canonicalQuery ? `?${canonicalQuery}` : ""}`,
    headers: {
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization:
        `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, ` +
        `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

function parseTags(xml: string, tag: string) {
  const result: string[] = [];
  const pattern = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g");
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(xml)) !== null) result.push(match[1]);
  return result;
}

function decodeXml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function listUploads(config: R2AdminConfig) {
  const uploads: { key: string; uploadId: string; initiated: string }[] = [];
  let keyMarker = "";
  let uploadIdMarker = "";

  for (let page = 0; page < 10; page += 1) {
    const query: Record<string, string> = {
      uploads: "",
      "max-uploads": "1000",
    };
    if (keyMarker) query["key-marker"] = keyMarker;
    if (uploadIdMarker) query["upload-id-marker"] = uploadIdMarker;

    const signed = await signS3Request(
      config,
      "GET",
      `/${config.bucket}`,
      query
    );
    const response = await fetch(signed.url, { headers: signed.headers });
    if (!response.ok) {
      throw new Error(
        `列举未完成上传失败：HTTP ${response.status} ${await response.text()}`
      );
    }
    const xml = await response.text();
    for (const block of parseTags(xml, "Upload")) {
      const key = decodeXml(parseTags(block, "Key")[0] ?? "");
      const uploadId = decodeXml(parseTags(block, "UploadId")[0] ?? "");
      const initiated = parseTags(block, "Initiated")[0] ?? "";
      if (key && uploadId) uploads.push({ key, uploadId, initiated });
    }
    const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
    if (!truncated) break;
    keyMarker = decodeXml(parseTags(xml, "NextKeyMarker")[0] ?? "");
    uploadIdMarker = decodeXml(parseTags(xml, "NextUploadIdMarker")[0] ?? "");
    if (!keyMarker && !uploadIdMarker) break;
  }

  return uploads;
}

async function abortUpload(
  config: R2AdminConfig,
  key: string,
  uploadId: string
) {
  const pathname = `/${config.bucket}/${key
    .split("/")
    .map((segment) => awsEncode(segment))
    .join("/")}`;
  const signed = await signS3Request(config, "DELETE", pathname, { uploadId });
  const response = await fetch(signed.url, {
    method: "DELETE",
    headers: signed.headers,
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`取消失败：HTTP ${response.status}`);
  }
}

async function readConfig(bucket: R2Bucket) {
  const object = await bucket.get(CONFIG_KEY);
  if (!object) return null;
  try {
    const config = (await object.json()) as R2AdminConfig;
    if (
      !config?.accountId ||
      !config?.accessKeyId ||
      !config?.secretAccessKey ||
      !config?.bucket
    )
      return null;
    return config;
  } catch (error) {
    return null;
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: {
    password?: string;
    action?: string;
    key?: string;
    uploadId?: string;
    hours?: number;
  };
  try {
    body = await request.json();
  } catch (error) {
    return json({ error: "请求格式错误" }, 400);
  }

  if (!env.WEBDAV_PASSWORD || body.password !== env.WEBDAV_PASSWORD) {
    return json({ error: "密码不正确" }, 401);
  }

  const config = await readConfig(env.BUCKET);
  if (!config) return json({ configured: false, uploads: [] });

  try {
    if (body.action === "abort") {
      if (!body.key || !body.uploadId)
        return json({ error: "缺少 key 或 uploadId" }, 400);
      await abortUpload(config, body.key, body.uploadId);
      return json({ configured: true, aborted: { key: body.key } });
    }

    // 自动清理：只动「超过 1 天」的残留，避免掐掉正在进行的上传
    if (body.action === "sweep") {
      const hours = Number(body.hours ?? 24) || 24;
      const uploads = await listUploads(config);
      const stale = uploads.filter((item) => {
        const time = Date.parse(item.initiated);
        return Number.isNaN(time) || Date.now() - time > hours * 3600 * 1000;
      });
      let cleaned = 0;
      for (const item of stale) {
        try {
          await abortUpload(config, item.key, item.uploadId);
          cleaned += 1;
        } catch (error) {
          // 单条失败不影响其它条目
        }
      }
      return json({ configured: true, cleaned, remaining: uploads.length - cleaned });
    }

    const uploads = await listUploads(config);
    return json({ configured: true, uploads });
  } catch (error: any) {
    return json({ configured: true, error: String(error?.message ?? error) }, 500);
  }
};
