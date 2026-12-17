import { Box, Button, CircularProgress, IconButton, Tooltip, Typography } from "@mui/material";
import {
  DeleteForever as DeleteForeverIcon,
  DeleteSweep as DeleteSweepIcon,
  FolderZipOutlined as FolderZipIcon,
  RestoreFromTrash as RestoreIcon,
} from "@mui/icons-material";

import { TrashEntry, RETENTION_DAYS } from "./app/trash";
import { humanReadableSize } from "./app/utils";

function remainDays(at: number) {
  const left = at + RETENTION_DAYS * 86400000 - Date.now();
  return Math.max(0, Math.ceil(left / 86400000));
}

function TrashView({
  entries,
  loading,
  busyId,
  onRestore,
  onPurge,
  onEmpty,
}: {
  entries: TrashEntry[];
  loading: boolean;
  busyId: string | null;
  onRestore: (entry: TrashEntry) => void;
  onPurge: (entry: TrashEntry) => void;
  onEmpty: () => void;
}) {
  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", height: "38vh" }}>
        <CircularProgress size={30} />
      </Box>
    );
  }

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          marginBottom: "12px",
          flexWrap: "wrap",
        }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 700, flexGrow: 1 }}>
          回收站
          <Typography
            component="span"
            sx={{ fontSize: 11.5, fontWeight: 500, color: "text.secondary", marginLeft: 1 }}
          >
            删除的东西先放这里，{RETENTION_DAYS} 天后自动清空
          </Typography>
        </Typography>
        <Button
          size="small"
          variant="text"
          startIcon={<DeleteSweepIcon />}
          disabled={!entries.length}
          onClick={onEmpty}
          sx={{ fontSize: 12.5, borderRadius: 999 }}
        >
          清空回收站
        </Button>
      </Box>

      {!entries.length ? (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 1,
            height: "40vh",
            color: "text.secondary",
            textAlign: "center",
          }}
        >
          <Box
            sx={{
              width: 66,
              height: 66,
              borderRadius: "22px",
              display: "grid",
              placeItems: "center",
              backgroundColor: "rgba(99,102,241,0.12)",
              animation: "fdAvatarPop .8s cubic-bezier(.16,.9,.3,1) both",
            }}
          >
            <DeleteSweepIcon sx={{ fontSize: 30, color: "primary.main" }} />
          </Box>
          <Typography sx={{ fontWeight: 700, color: "text.primary", fontSize: 14 }}>
            回收站是空的
          </Typography>
          <Typography variant="body2" sx={{ fontSize: 12.5, maxWidth: 260 }}>
            以后在文件列表里删除，会先移动到这里，还能找回来。
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {entries.map((entry, index) => {
            const busy = busyId === entry.id;
            return (
              <Box
                key={entry.id}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  padding: "10px 12px",
                  borderRadius: "16px",
                  backgroundColor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(20,23,40,0.62)"
                      : "rgba(255,255,255,0.72)",
                  border: "1px solid",
                  borderColor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(255,255,255,0.9)",
                  boxShadow: "0 18px 36px -34px rgba(18,22,45,0.7)",
                  backdropFilter: "blur(14px)",
                  animation: `fdRise .7s cubic-bezier(.16,.9,.3,1) ${Math.min(
                    index,
                    10
                  ) * 0.05}s both`,
                  opacity: busy ? 0.6 : 1,
                  transition: "opacity .2s",
                }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    flexShrink: 0,
                    borderRadius: "12px",
                    display: "grid",
                    placeItems: "center",
                    color: "#d97706",
                    background: "linear-gradient(150deg,#fff3d8,#ffe1b0)",
                    "& svg": { fontSize: 22 },
                  }}
                >
                  <FolderZipIcon />
                </Box>
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Typography
                    sx={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {entry.name}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 11,
                      color: "text.secondary",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {entry.isDir ? "文件夹" : humanReadableSize(entry.size)} ·{" "}
                    {remainDays(entry.at)} 天后清理
                  </Typography>
                </Box>
                <Tooltip title="还原到原位置">
                  <span>
                    <IconButton
                      size="small"
                      disabled={busy}
                      onClick={() => onRestore(entry)}
                      sx={{ color: "primary.main" }}
                    >
                      <RestoreIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="彻底删除">
                  <span>
                    <IconButton
                      size="small"
                      disabled={busy}
                      onClick={() => onPurge(entry)}
                      sx={{ color: "#e11d48" }}
                    >
                      <DeleteForeverIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}

export default TrashView;
