import { notFound } from "./utils";
import { listAll, RequestHandlerParams } from "./utils";

export async function handleRequestDelete({
  bucket,
  path,
  request,
}: RequestHandlerParams) {
  // 带 uploadId：取消一次未完成的分片上传，把已经占用的分片空间释放掉
  const uploadId = new URL(request.url).searchParams.get("uploadId");
  if (uploadId) {
    try {
      await bucket.resumeMultipartUpload(path, uploadId).abort();
    } catch (error) {
      // 已经完成或已被清理的上传任务：仍然返回 204，避免前端重试风暴
    }
    return new Response(null, { status: 204 });
  }

  if (path !== "") {
    const obj = await bucket.head(path);
    if (obj === null) return notFound();
    await bucket.delete(path);
    if (obj.httpMetadata?.contentType !== "application/x-directory")
      return new Response(null, { status: 204 });
  }

  // 彻底删除回收站里的文件夹时，子对象也在内部目录下，需要一起删掉
  const includeInternal = (path ?? "").startsWith("_$flaredrive$/");
  // 删文件夹要连子孙对象一起删，否则深层文件会变成看不见的孤儿占用空间
  const children = listAll(
    bucket,
    path === "" ? undefined : `${path}/`,
    path !== "",
    includeInternal
  );
  for await (const child of children) {
    await bucket.delete(child.key);
  }

  return new Response(null, { status: 204 });
}
