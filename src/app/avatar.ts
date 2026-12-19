/**
 * 选一张图做头像：读进来、居中裁成正方形、缩到 192，
 * 存成 JPEG 的 dataURL（十几 KB），这样能直接塞进桶里的 profile.json，
 * 换台设备也能看到同一张脸。
 */
export function pickAvatar(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        resolve(await toAvatar(file));
      } catch (error) {
        resolve(null);
      }
    };
    /* 用户直接关掉选择框时不 resolve 也没关系：没有回调就不改头像 */
    input.click();
  });
}

export async function toAvatar(file: File, size = 192): Promise<string> {
  const bitmap = await loadImage(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const cover = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - cover) / 2;
  const sy = (bitmap.height - cover) / 2;
  ctx.drawImage(bitmap, sx, sy, cover, cover, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.84);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad image"));
    };
    img.src = url;
  });
}
