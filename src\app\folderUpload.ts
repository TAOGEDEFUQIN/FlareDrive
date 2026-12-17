import { createFolder } from "./transfer";

export interface DroppedFile {
  file: File;
  /** 相对于「拖入的那一层」的路径，例如 "相册/2026/01.jpg" */
  rel: string;
}

type DirReader = {
  readEntries: (
    ok: (entries: FsEntry[]) => void,
    fail?: (error: unknown) => void
  ) => void;
};

type FsEntry = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (file: File) => void, fail: (error: unknown) => void) => void;
  createReader?: () => DirReader;
};

function readAll(reader: DirReader) {
  return new Promise<FsEntry[]>((resolve) => {
    const acc: FsEntry[] = [];
    const step = () => {
      reader.readEntries(
        (batch) => {
          if (!batch.length) return resolve(acc);
          acc.push(...batch);
          step();
        },
        () => resolve(acc)
      );
    };
    step();
  });
}

/**
 * 从一次拖拽里读出整个文件夹结构。
 * 返回 null 表示「这次不是文件夹拖拽」，交给原来的单文件逻辑处理。
 */
export async function readDroppedTree(
  items: DataTransferItemList
): Promise<DroppedFile[] | null> {
  const roots: FsEntry[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (item.kind !== "file") continue;
    const entry = (
      item as DataTransferItem & { webkitGetAsEntry?: () => FsEntry | null }
    ).webkitGetAsEntry?.();
    if (entry) roots.push(entry);
  }
  if (!roots.length || !roots.some((entry) => entry.isDirectory)) return null;

  const out: DroppedFile[] = [];

  const walk = async (entry: FsEntry, prefix: string): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => {
        entry.file?.(resolve, reject);
      });
      out.push({ file, rel: `${prefix}${file.name}` });
      return;
    }
    if (!entry.createReader) return;
    const children = await readAll(entry.createReader());
    const next = `${prefix}${entry.name}/`;
    for (const child of children) {
      // 顺带把空目录也占个位，靠一个 0 字节占位不现实，这里只记目录
      await walk(child, next);
    }
  };

  for (const root of roots) {
    await walk(root, "");
  }
  return out;
}

/** 从 webkitRelativePath 里拆出文件与目录 */
export function readPickedFolder(files: File[]): DroppedFile[] {
  return files.map((file) => ({
    file,
    rel:
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name,
  }));
}

function dirsOf(files: DroppedFile[]) {
  const dirs = new Set<string>();
  for (const { rel } of files) {
    const parts = rel.split("/");
    parts.pop();
    let acc = "";
    for (const part of parts) {
      acc += `${part}/`;
      dirs.add(acc);
    }
  }
  return [...dirs].sort((a, b) => a.split("/").length - b.split("/").length);
}

/**
 * 把目录按层级建好，再按各自所在目录上传文件。
 * 已经存在的目录 MKCOL 会失败，直接忽略。
 */
export async function uploadDroppedTree(
  files: DroppedFile[],
  base: string,
  enqueue: (...requests: { file: File; basedir: string }[]) => void
) {
  const baseDir = base && !base.endsWith("/") ? `${base}/` : base;
  for (const dir of dirsOf(files)) {
    const trimmed = dir.replace(/\/$/, "");
    const cut = trimmed.lastIndexOf("/");
    const parent = cut >= 0 ? `${trimmed.slice(0, cut + 1)}` : "";
    const name = cut >= 0 ? trimmed.slice(cut + 1) : trimmed;
    try {
      await createFolder(`${baseDir}${parent}`, name);
    } catch {
      /* 目录已存在就继续 */
    }
  }

  enqueue(
    ...files.map(({ file, rel }) => {
      const cut = rel.lastIndexOf("/");
      const dir = cut >= 0 ? rel.slice(0, cut + 1) : "";
      return { file, basedir: `${baseDir}${dir}` };
    })
  );
}
