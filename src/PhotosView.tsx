import { useEffect, useMemo, useState } from "react";
import { Box, ButtonBase, Skeleton, Typography } from "@mui/material";
import {
  ImageOutlined as ImageIcon,
  CloudUpload as UploadIcon,
} from "@mui/icons-material";

import { FileItem } from "./FileGrid";
import { extractFilename } from "./app/utils";
import { isImageFile } from "./app/photos";
import { cachedThumbUrl, primeThumbs, thumbFromElement } from "./app/thumbs";

export { isImageFile };

function monthLabel(timestamp: number) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "不知什么时候";
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`;
}

function dayLabel(timestamp: number) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getDate()} 日`;
}

function timeLabel(timestamp: number) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function stampOf(file: FileItem) {
  const value = new Date(file.uploaded).getTime();
  return Number.isNaN(value) ? 0 : value;
}

export default function PhotosView({
  files,
  loading,
  onOpen,
  onUpload,
}: {
  files: FileItem[];
  loading: boolean;
  onOpen: (file: FileItem, list?: FileItem[], index?: number) => void;
  onUpload: () => void;
}) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  const photos = useMemo(
    () =>
      files
        .filter(isImageFile)
        .map((file) => ({ file, at: stampOf(file) }))
        .sort((a, b) => b.at - a.at)
        .map((item, index) => ({ ...item, idx: index })),
    [files]
  );

  const flatFiles = useMemo(() => photos.map((item) => item.file), [photos]);

  // 先用内存里已经签好的地址铺满，再并发把剩下的补上（一边补一边显示）
  useEffect(() => {
    const list = photos.map((item) => item.file);
    const known: Record<string, string> = {};
    for (const file of list) {
      const url = cachedThumbUrl(file.key);
      if (url) known[file.key] = url;
    }
    if (Object.keys(known).length) setThumbs((prev) => ({ ...known, ...prev }));
    return primeThumbs(list, (ready) =>
      setThumbs((prev) => ({ ...ready, ...prev }))
    );
  }, [photos]);

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { file: FileItem; at: number; idx: number }[]
    >();
    for (const item of photos) {
      const key = monthLabel(item.at);
      const list = map.get(key);
      if (list) list.push(item);
      else map.set(key, [item]);
    }
    return [...map.entries()];
  }, [photos]);

  if (loading) {
    return (
      <Box sx={{ columnCount: { xs: 2, sm: 3, md: 4 }, columnGap: "8px", padding: "0 4px" }}>
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton
            key={index}
            variant="rounded"
            animation="wave"
            sx={{
              breakInside: "avoid",
              marginBottom: "8px",
              height: 110 + ((index * 37) % 90),
              borderRadius: "14px",
              backgroundColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(99,102,241,0.08)",
            }}
          />
        ))}
      </Box>
    );
  }

  if (!photos.length) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 1.25,
          padding: "56px 24px",
          textAlign: "center",
        }}
      >
        <Box
          sx={{
            width: 78,
            height: 78,
            borderRadius: "26px",
            display: "grid",
            placeItems: "center",
            background:
              "linear-gradient(135deg, rgba(99,102,241,0.22), rgba(168,85,247,0.22))",
            border: "1px solid rgba(99,102,241,0.28)",
            color: "primary.main",
          }}
        >
          <ImageIcon sx={{ fontSize: 36 }} />
        </Box>
        <Typography sx={{ fontSize: 15, fontWeight: 700 }}>相册还是空的</Typography>
        <Typography sx={{ fontSize: 12.5, color: "text.secondary", maxWidth: 280 }}>
          传几张图片进来，这里会按月份自动排好，点开就能看大图。
        </Typography>
        <ButtonBase
          onClick={onUpload}
          sx={{
            marginTop: 1,
            display: "inline-flex",
            alignItems: "center",
            gap: 0.75,
            padding: "8px 18px",
            borderRadius: 999,
            color: "#fff",
            fontSize: 13,
            fontWeight: 700,
            background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            boxShadow: "0 16px 30px -18px rgba(99,102,241,0.95)",
          }}
        >
          <UploadIcon sx={{ fontSize: 18 }} />
          上传图片
        </ButtonBase>
      </Box>
    );
  }

    return (
    <Box sx={{ padding: "0 4px" }}>
      <Typography
        sx={{
          margin: "0 6px 10px",
          fontSize: 11.5,
          color: "text.secondary",
        }}
      >
        按时间倒序 · 共 {photos.length} 张图片
      </Typography>

      {groups.map(([month, items], groupIndex) => (
        <Box key={month} sx={{ marginBottom: "6px" }}>
          <Typography
            sx={{
              margin: "6px 6px 8px",
              fontSize: 13.5,
              fontWeight: 700,
              animation: `fdGreetIn .7s cubic-bezier(.16,.9,.3,1) ${
                groupIndex * 0.05
              }s both`,
            }}
          >
            {month}
            <Box
              component="span"
              sx={{ marginLeft: "6px", fontSize: 11.5, fontWeight: 500, color: "text.secondary" }}
            >
              {items.length} 张
            </Box>
          </Typography>

          <Box
            sx={{
              columnCount: { xs: 2, sm: 3, md: 4 },
              columnGap: "8px",
            }}
          >
            {items.map(({ file, at, idx }, index) => {
              const src = thumbs[file.key];
              return (
                <ButtonBase
                  key={file.key}
                  data-fd-key={file.key}
                  onClick={() => onOpen(file, flatFiles, idx)}
                  sx={{
                    display: "block",
                    width: "100%",
                    breakInside: "avoid",
                    marginBottom: "8px",
                    borderRadius: "14px",
                    overflow: "hidden",
                    position: "relative",
                    border: "1px solid",
                    borderColor: (theme) =>
                      theme.palette.mode === "dark"
                        ? "rgba(255,255,255,0.08)"
                        : "rgba(255,255,255,0.9)",
                    boxShadow: "0 18px 34px -30px rgba(18,22,45,0.8)",
                    transition:
                      "transform .35s cubic-bezier(.16,.9,.3,1), box-shadow .35s",
                    animation: `fdPhotoIn .8s cubic-bezier(.16,.9,.3,1) ${
                      (idx % 12) * 0.035
                    }s both`,
                    "&:hover": {
                      transform: "translateY(-2px) scale(1.01)",
                      boxShadow: "0 24px 44px -28px rgba(18,22,45,0.9)",
                      "& .fd-photo-meta": { opacity: 1, transform: "none" },
                      "& img": { transform: "scale(1.04)" },
                    },
                    "&:active": { transform: "scale(.985)" },
                  }}
                >
                  <Box
                    sx={{
                      display: "block",
                      minHeight: 90,
                      backgroundColor: (theme) =>
                        theme.palette.mode === "dark"
                          ? "rgba(255,255,255,0.05)"
                          : "rgba(99,102,241,0.07)",
                    }}
                  >
                    {src ? (
                      <Box
                        component="img"
                        src={src}
                        alt={extractFilename(file.key)}
                        loading="lazy"
                        decoding="async"
                        onLoad={(event) => {
                          // 显示出来的大图顺手缩一张存起来，下次进相册就快了
                          const node = event.currentTarget as HTMLImageElement;
                          thumbFromElement(file, node, (key, url) =>
                            setThumbs((prev) => ({ ...prev, [key]: url }))
                          );
                        }}
                        sx={{
                          display: "block",
                          width: "100%",
                          height: "auto",
                          transition: "transform .6s cubic-bezier(.16,.9,.3,1)",
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          display: "grid",
                          placeItems: "center",
                          height: 110,
                          color: "primary.main",
                        }}
                      >
                        <ImageIcon sx={{ fontSize: 26, opacity: 0.5 }} />
                      </Box>
                    )}
                  </Box>

                  <Box
                    className="fd-photo-meta"
                    sx={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 0,
                      padding: "16px 9px 7px",
                      textAlign: "left",
                      background:
                        "linear-gradient(to top, rgba(10,12,24,0.78), rgba(10,12,24,0))",
                      opacity: { xs: 1, sm: 0 },
                      transform: { xs: "none", sm: "translateY(6px)" },
                      transition: "opacity .35s, transform .35s",
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "#fff",
                        lineHeight: 1.3,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        textShadow: "0 1px 6px rgba(0,0,0,0.5)",
                      }}
                    >
                      {extractFilename(file.key)}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: 10,
                        color: "rgba(255,255,255,0.78)",
                        lineHeight: 1.35,
                      }}
                    >
                      {dayLabel(at)} {timeLabel(at)}
                    </Typography>
                  </Box>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );
}


