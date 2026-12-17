import type { ReactElement } from "react";
import { Box } from "@mui/material";
import {
  AccessTime as RecentIcon,
  PhotoLibraryOutlined as PhotosIcon,
  PieChartOutline as StorageIcon,
  DeleteOutline as TrashIcon,
  FolderOutlined as FilesIcon,
  StarBorder as StarIcon,
} from "@mui/icons-material";

export type Section =
  | "files"
  | "recent"
  | "photos"
  | "stars"
  | "trash"
  | "storage";

const ITEMS: { key: Section; label: string; icon: ReactElement }[] = [
  { key: "files", label: "文件", icon: <FilesIcon sx={{ fontSize: 17 }} /> },
  { key: "recent", label: "最近", icon: <RecentIcon sx={{ fontSize: 17 }} /> },
  { key: "photos", label: "相册", icon: <PhotosIcon sx={{ fontSize: 17 }} /> },
  { key: "stars", label: "收藏", icon: <StarIcon sx={{ fontSize: 17 }} /> },
  { key: "trash", label: "回收站", icon: <TrashIcon sx={{ fontSize: 17 }} /> },
  { key: "storage", label: "存储", icon: <StorageIcon sx={{ fontSize: 17 }} /> },
];

function SectionNav({
  value,
  onChange,
  badge,
  variant = "top",
}: {
  value: Section;
  onChange: (next: Section) => void;
  badge?: Partial<Record<Section, number>>;
  variant?: "top" | "bar";
}) {
  const isBar = variant === "bar";
  return (
    <Box
      data-fd="sections"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: { xs: isBar ? 0.25 : 0.75, sm: 0.75 },
        marginBottom: isBar ? 0 : "12px",
        padding: isBar
          ? "6px 6px calc(6px + env(safe-area-inset-bottom))"
          : "4px",
        borderRadius: isBar ? "18px 18px 0 0" : 999,
        overflowX: isBar ? "hidden" : "auto",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
        backgroundColor: (theme) =>
          isBar
            ? theme.palette.mode === "dark"
              ? "rgba(13,16,30,0.94)"
              : "rgba(255,255,255,0.96)"
            : theme.palette.mode === "dark"
            ? "rgba(18,21,38,0.6)"
            : "rgba(255,255,255,0.62)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.07)"
            : "rgba(255,255,255,0.9)",
        boxShadow: isBar
          ? "0 -18px 40px -30px rgba(18,22,45,0.9)"
          : "0 18px 40px -34px rgba(18,22,45,0.7)",
        backdropFilter: "blur(18px)",
        width: isBar ? "100%" : "fit-content",
        maxWidth: "100%",
        animation: isBar ? undefined : "fdGreetIn .9s cubic-bezier(.16,.9,.3,1) .35s both",
      }}
    >
      {ITEMS.map((item, index) => {
        const active = item.key === value;
        const count = badge?.[item.key] ?? 0;
        return (
          <Box
            key={item.key}
            component="button"
            type="button"
            onClick={() => onChange(item.key)}
            sx={{
              all: "unset",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: isBar ? "column" : "row",
              gap: isBar ? "2px" : 0.6,
              padding: isBar ? "6px 2px" : "7px 13px",
              borderRadius: isBar ? "12px" : 999,
              flexShrink: isBar ? 1 : 0,
              flexGrow: isBar ? 1 : 0,
              minWidth: 0,
              fontSize: isBar ? 10.5 : 13,
              fontWeight: active ? 700 : 600,
              color: active ? "#fff" : "text.secondary",
              background: active
                ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                : "transparent",
              boxShadow: active
                ? "0 12px 26px -18px rgba(99,102,241,0.95)"
                : "none",
              transition:
                "background .35s cubic-bezier(.16,.9,.3,1), color .35s, box-shadow .35s, transform .25s",
              "&:hover": {
                color: active ? "#fff" : "text.primary",
                backgroundColor: active ? undefined : "rgba(99,102,241,0.1)",
              },
              "&:active": { transform: "scale(.94)" },
              "& svg": isBar ? { fontSize: 19 } : undefined,
              animation: isBar
                ? undefined
                : `fdGreetIn .8s cubic-bezier(.16,.9,.3,1) ${0.45 +
                    index * 0.06}s both`,
            }}
          >
            {item.icon}
            <Box component="span" sx={{ whiteSpace: "nowrap" }}>
              {item.label}
            </Box>
            {count > 0 && !isBar && (
              <Box
                component="span"
                sx={{
                  minWidth: 16,
                  height: 16,
                  padding: "0 4px",
                  borderRadius: 999,
                  fontSize: 10.5,
                  lineHeight: "16px",
                  textAlign: "center",
                  fontWeight: 700,
                  backgroundColor: active
                    ? "rgba(255,255,255,0.28)"
                    : "rgba(99,102,241,0.16)",
                  color: active ? "#fff" : "primary.main",
                }}
              >
                {count > 99 ? "99+" : count}
              </Box>
            )}
            {count > 0 && isBar && (
              <Box
                component="span"
                sx={{
                  display: "block",
                  width: 4,
                  height: 4,
                  borderRadius: "50%",
                  marginTop: "1px",
                  backgroundColor: active ? "#fff" : "primary.main",
                }}
              />
            )}
          </Box>
        );
      })}
    </Box>
  );
}

export default SectionNav;
