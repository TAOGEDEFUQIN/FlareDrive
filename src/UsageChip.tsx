import { Box, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { PlaylistAddCheckCircleOutlined } from "@mui/icons-material";

import { cachedStats, primeStats } from "./StorageView";
import { humanReadableSize } from "./app/utils";

/** R2 免费额度，和「存储」页保持一致 */
const QUOTA = 10 * 1024 * 1024 * 1024;

interface Summary {
  bytes: number;
  files: number;
  folders: number;
}

/**
 * 顶部右侧的用量小卡：一条细进度 + 已用/总量 + 文件数，
 * 点一下直接进「存储」看完整明细。不占额外一行，正好补上问候旁边的空白。
 */
export default function UsageChip() {
  const [data, setData] = useState<Summary | null>(() => {
    const stats = cachedStats();
    return stats ? { bytes: stats.bytes, files: stats.files, folders: stats.folders } : null;
  });

  useEffect(() => {
    let alive = true;
    const read = () => {
      const stats = cachedStats();
      if (stats && alive) {
        setData({ bytes: stats.bytes, files: stats.files, folders: stats.folders });
      }
    };
    read();
    primeStats().then(read).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const percent = data ? Math.min(100, (data.bytes / QUOTA) * 100) : 0;

  return (
    <Box
      component="button"
      type="button"
      onClick={() =>
        window.dispatchEvent(
          new CustomEvent("flaredrive:section", { detail: "storage" })
        )
      }
      aria-label="查看存储用量"
      sx={{
        all: "unset",
        cursor: "pointer",
        display: { xs: "none", md: "flex" },
        alignItems: "center",
        gap: 1.25,
        margin: "20px 18px 0 0",
        padding: "10px 16px",
        borderRadius: "18px",
        minWidth: 250,
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(22,25,42,0.66)"
            : "rgba(255,255,255,0.7)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.07)"
            : "rgba(255,255,255,0.9)",
        boxShadow: "0 22px 48px -34px rgba(18,22,45,0.6)",
        backdropFilter: "blur(18px) saturate(160%)",
        animation: "fdGreetIn .95s cubic-bezier(.16,.9,.3,1) .12s both",
        transition: "background .25s, box-shadow .25s, transform .25s",
        "&:hover": {
          transform: "translateY(-1px)",
          boxShadow: "0 26px 52px -32px rgba(18,22,45,0.7)",
        },
      }}
    >
      <Box
        sx={{
          width: 30,
          height: 30,
          flexShrink: 0,
          borderRadius: "10px",
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(135deg,rgba(99,102,241,0.16),rgba(168,85,247,0.16))",
          color: "primary.main",
        }}
      >
        <PlaylistAddCheckCircleOutlined sx={{ fontSize: 18 }} />
      </Box>

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 1,
          }}
        >
          <Typography
            sx={{
              fontSize: 12.5,
              fontWeight: 700,
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {data ? humanReadableSize(data.bytes) : "统计中…"}
            <Box
              component="span"
              sx={{ fontSize: 10.5, fontWeight: 600, color: "text.secondary", marginLeft: "4px" }}
            >
              / {humanReadableSize(QUOTA)}
            </Box>
          </Typography>
          <Typography
            sx={{
              fontSize: 10.5,
              color: "text.secondary",
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {data ? `${data.files} 个文件` : "即将就绪"}
          </Typography>
        </Box>

        <Box
          sx={{
            marginTop: "6px",
            height: 4,
            borderRadius: 999,
            overflow: "hidden",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.09)"
                : "rgba(19,26,43,0.08)",
          }}
        >
          <Box
            sx={{
              width: `${Math.max(percent, data ? 2 : 0)}%`,
              height: "100%",
              borderRadius: 999,
              background: "linear-gradient(90deg,#6366f1,#a855f7)",
              transition: "width .6s cubic-bezier(.16,.9,.3,1)",
            }}
          />
        </Box>
      </Box>
    </Box>
  );
}
