import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  LinearProgress,
  Tooltip,
  Typography,
} from "@mui/material";
import { Refresh as RefreshIcon } from "@mui/icons-material";

import { humanReadableSize } from "./app/utils";

/** R2 免费额度：10 GB 存储 */
const QUOTA = 10 * 1024 * 1024 * 1024;

/** 统计要扫全桶，比较慢：结果缓 5 分钟，切回来先用旧数据顶上 */
const STATS_TTL = 5 * 60 * 1000;
let statsMemo: { at: number; data: Stats } | null = null;

export function cachedStats(): Stats | null {
  return statsMemo?.data ?? null;
}

async function fetchStats(): Promise<Stats> {
  const res = await fetch("/api/stats", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as Stats;
  statsMemo = { at: Date.now(), data };
  return data;
}

/** 空闲时先把统计跑一遍，进「存储」分区就不用干等 */
export async function primeStats() {
  if (statsMemo && Date.now() - statsMemo.at < STATS_TTL) return;
  try {
    await fetchStats();
  } catch {
    /* 预热失败无所谓，进分区还会再试 */
  }
}

interface Stats {
  bytes: number;
  objects: number;
  files: number;
  folders: number;
  trashBytes: number;
  trashObjects: number;
  rootBytes: number;
  topFolders: { prefix: string; bytes: number; objects: number }[];
  at: number;
  truncated: boolean;
}

function StorageView() {
  const [stats, setStats] = useState<Stats | null>(() => cachedStats());
  const [loading, setLoading] = useState(() => !cachedStats());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback((silent = false) => {
    const cached = cachedStats();
    if (cached) {
      // 有旧数据就直接显示，加载状态只在没有数据时出现
      setStats(cached);
      if (!silent) setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    fetchStats()
      .then((data) => setStats(data))
      .catch((err) => setError(err instanceof Error ? err.message : "统计失败"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    // 数据还新鲜就静默刷新，避免每次进分区都重扫一遍桶
    const fresh =
      statsMemo !== null && Date.now() - statsMemo.at < STATS_TTL;
    load(fresh);
  }, [load]);

  const used = stats?.bytes ?? 0;
  const percent = Math.min(100, (used / QUOTA) * 100);

  const folderTotal = Math.max(
    stats?.topFolders.reduce((sum, item) => sum + item.bytes, 0) ?? 1,
    1
  );

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          marginBottom: "8px",
        }}
      >
        <Typography sx={{ fontSize: 13.5, fontWeight: 700, flexGrow: 1 }}>
          存储空间
        </Typography>
        <Button
          size="small"
          variant="text"
          startIcon={<RefreshIcon />}
          onClick={() => {
            setLoading(true);
            load(true);
          }}
          disabled={loading}
          sx={{ fontSize: 12, borderRadius: 999, paddingY: 0.25 }}
        >
          重新统计
        </Button>
      </Box>

      <Box
        sx={{
          padding: "11px 14px 10px",
          borderRadius: "18px",
          marginBottom: "12px",
          background:
            "linear-gradient(135deg, rgba(99,102,241,0.16), rgba(139,92,246,0.1))",
          border: "1px solid rgba(99,102,241,0.28)",
          boxShadow: "0 26px 50px -40px rgba(99,102,241,0.9)",
          animation: "fdRise .55s cubic-bezier(.16,.9,.3,1) both",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.8 }}>
          <Typography sx={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>
            {loading && !stats ? "—" : humanReadableSize(used)}
          </Typography>
          <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
            / {humanReadableSize(QUOTA)} 免费额度
          </Typography>
          <Typography
            sx={{
              marginLeft: "auto",
              fontSize: 11,
              color: "text.secondary",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {error
              ? "统计失败"
              : stats
              ? `${percent.toFixed(1)}%`
              : "统计中…"}
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={Number.isFinite(percent) ? percent : 0}
          sx={{
            marginTop: 0.9,
            height: 6,
            borderRadius: 999,
            backgroundColor: "rgba(99,102,241,0.18)",
            "& .MuiLinearProgress-bar": {
              borderRadius: 999,
              background: "linear-gradient(90deg,#6366f1,#8b5cf6)",
            },
          }}
        />
        <Typography sx={{ fontSize: 10.5, color: "text.secondary", marginTop: 0.5 }}>
          {error
            ? `统计失败：${error}`
            : stats
            ? `还剩 ${humanReadableSize(Math.max(QUOTA - used, 0))}可用`
            : "正在统计…"}
        </Typography>
      </Box>

      {stats?.topFolders?.length ? (
        <Box
          sx={{
            padding: "16px 18px",
            borderRadius: "20px",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(20,23,40,0.62)"
                : "rgba(255,255,255,0.74)",
            border: "1px solid",
            borderColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.06)"
                : "rgba(255,255,255,0.9)",
            backdropFilter: "blur(14px)",
          }}
        >
          <Typography sx={{ fontSize: 12.5, fontWeight: 700, marginBottom: 1.2 }}>
            文件夹占用排行
          </Typography>
          {stats.topFolders.map((folder, index) => {
            const ratio = (folder.bytes / folderTotal) * 100;
            return (
              <Tooltip
                key={folder.prefix}
                title={`${folder.prefix} · ${folder.objects} 个对象`}
              >
                <Box sx={{ marginBottom: 1.1 }}>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 11.5,
                      marginBottom: 0.4,
                      color: "text.secondary",
                    }}
                  >
                    <Box
                      component="span"
                      sx={{
                        fontWeight: 600,
                        color: "text.primary",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: "55%",
                      }}
                    >
                      {folder.prefix}
                    </Box>
                    <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>
                      {humanReadableSize(folder.bytes)}
                    </Box>
                  </Box>
                  <Box
                    sx={{
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: "rgba(99,102,241,0.12)",
                      overflow: "hidden",
                    }}
                  >
                    <Box
                      sx={{
                        height: "100%",
                        width: `${Math.max(ratio, 1.5)}%`,
                        borderRadius: 999,
                        background:
                          index === 0
                            ? "linear-gradient(90deg,#6366f1,#a855f7)"
                            : "linear-gradient(90deg,#818cf8,#c4b5fd)",
                        transformOrigin: "left",
                        animation: `fdBarGrow .9s cubic-bezier(.16,.9,.3,1) ${
                          0.1 + index * 0.08
                        }s both`,
                      }}
                    />
                  </Box>
                </Box>
              </Tooltip>
            );
          })}
          <Typography sx={{ fontSize: 10.5, color: "text.secondary", marginTop: 0.5 }}>
            统计按存储桶真实对象计算，包含回收站里的文件。
          </Typography>
        </Box>
      ) : null}

      {loading && !stats && (
        <Box sx={{ display: "grid", placeItems: "center", padding: "24px" }}>
          <CircularProgress size={26} />
        </Box>
      )}
    </Box>
  );
}

export default StorageView;

