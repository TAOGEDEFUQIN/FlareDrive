interface Env {
  BUCKET: R2Bucket;
}

interface FolderUsage {
  prefix: string;
  bytes: number;
  objects: number;
}

interface Stats {
  bytes: number;
  objects: number;
  files: number;
  folders: number;
  trashBytes: number;
  trashObjects: number;
  rootBytes: number;
  topFolders: FolderUsage[];
  at: number;
  truncated: boolean;
}

const INTERNAL_PREFIX = "_$flaredrive$/";

async function walk(
  bucket: R2Bucket,
  prefix?: string,
  maxPages = 200
): Promise<{ bytes: number; objects: number; files: number; folders: number; truncated: boolean }> {
  let cursor: string | undefined;
  let bytes = 0;
  let objects = 0;
  let folders = 0;
  let pages = 0;
  for (;;) {
    const page = await bucket.list({ prefix, cursor, limit: 1000 });
    for (const object of page.objects) {
      objects += 1;
      bytes += object.size ?? 0;
      if (
        object.httpMetadata?.contentType === "application/x-directory" ||
        object.key.endsWith("/")
      )
        folders += 1;
    }
    pages += 1;
    if (!page.truncated || !page.cursor || pages >= maxPages) {
      return {
        bytes,
        objects,
        files: Math.max(objects - folders, 0),
        folders,
        truncated: page.truncated && pages >= maxPages,
      };
    }
    cursor = page.cursor;
  }
}

/**
 * 存储用量统计：只返回大小与数量，不返回任何文件名。
 * 顺便按顶层文件夹拆一下，方便在「存储」页做占比条。
 */
export const onRequestGet: PagesFunction<Env> = async (context) => {
  const bucket = context.env.BUCKET;
  if (!bucket) {
    return new Response(JSON.stringify({ error: "未绑定存储桶" }), {
      status: 500,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }

  // 顶层：拿到根目录文件 + 顶层文件夹列表（分页，带 delimiter）
  let cursor: string | undefined;
  const prefixes: string[] = [];
  let rootBytes = 0;
  let rootObjects = 0;
  let rootFiles = 0;
  let pages = 0;
  for (;;) {
    const page = await bucket.list({ cursor, delimiter: "/", limit: 1000 });
    for (const object of page.objects) {
      if (object.key.startsWith(INTERNAL_PREFIX)) continue;
      rootObjects += 1;
      rootBytes += object.size ?? 0;
      if (!object.key.endsWith("/")) rootFiles += 1;
    }
    for (const prefix of page.delimitedPrefixes ?? []) {
      if (!prefix.startsWith(INTERNAL_PREFIX)) prefixes.push(prefix);
    }
    pages += 1;
    if (!page.truncated || !page.cursor || pages > 20) break;
    cursor = page.cursor;
  }

  const topFolders: FolderUsage[] = [];
  let folderBytes = 0;
  let folderObjects = 0;
  for (const prefix of prefixes.slice(0, 12)) {
    const usage = await walk(bucket, prefix, 60);
    folderBytes += usage.bytes;
    folderObjects += usage.objects;
    topFolders.push({
      prefix: prefix.replace(/\/$/, ""),
      bytes: usage.bytes,
      objects: usage.objects,
    });
  }
  topFolders.sort((a, b) => b.bytes - a.bytes);

  const trash = await walk(bucket, `${INTERNAL_PREFIX}trash/`, 30);

  const stats: Stats = {
    bytes: rootBytes + folderBytes + trash.bytes,
    objects: rootObjects + folderObjects + trash.objects,
    files: rootFiles + Math.max(folderObjects - topFolders.length, 0),
    folders: topFolders.length,
    trashBytes: trash.bytes,
    trashObjects: trash.objects,
    rootBytes,
    topFolders,
    at: Date.now(),
    truncated: prefixes.length > 12,
  };

  return new Response(JSON.stringify(stats), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
};
