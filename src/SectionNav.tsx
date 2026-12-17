import type { ReactElement } from "react";
import { Box } from "@mui/material";
import {
  AccessTime as RecentIcon,
  PieChartOutline as StorageIcon,
  DeleteOutline as TrashIcon,
  FolderOutlined as FilesIcon,
  StarBorder as StarIcon,
} from "@mui/icons-material";

export type Section = "files" | "recent" | "stars" | "trash" | "storage";

const ITEMS: { key: Section; label: string; icon: ReactElement }[] = [
  { key: "files", label: "文件", icon: <FilesIcon sx={{ fontSize: 17 }} /> },
  { key: "recent", label: "最近", icon: <RecentIcon sx={{ fontSize: 17 }} /> },
  { key: "stars", label: "收藏", icon: <StarIcon sx={{ fontSize: 17 }} /> },
  { key: "trash", label: "回收站", icon: <TrashIcon sx={{ fontSize: 17 }} /> },
  { key: "storage", label: "存储", icon: <StorageIcon sx={{ fontSize: 17 }} /> },
];

function SectionNav({
  value,
  onChange,
  badge,
}: {
  value: Section;
  onChange: (next: Section) => void;
  badge?: Partial<Record<Section, number>>;
}) {
  return (
    <Box
      data-fd="sections"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.75,
        marginBottom: "12px",
        padding: "4px",
        borderRadius: 999,
        overflowX: "auto",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(18,21,38,0.6)"
            : "rgba(255,255,255,0.62)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.07)"
            : "rgba(255,255,255,0.9)",
        boxShadow: "0 18px 40px -34px rgba(18,22,45,0.7)",
        backdropFilter: "blur(16px)",
        width: "fit-content",
        maxWidth: "100%",
        animation: "fdGreetIn .9s cubic-bezier(.16,.9,.3,1) .35s both",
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
              gap: 0.6,
              padding: "7px 13px",
              borderRadius: 999,
              flexShrink: 0,
              fontSize: 13,
              fontWeight: active ? 700 : 600,
              color: active ? "#fff" : "text.secondary",
              background: active
                ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                : "transparent",
              boxShadow: active
                ? "0 12px 26px -16px rgba(99,102,241,0.95)"
                : "none",
              transition:
                "background .35s cubic-bezier(.16,.9,.3,1), color .35s, box-shadow .35s, transform .25s",
              "&:hover": {
                color: active ? "#fff" : "text.primary",
                backgroundColor: active ? undefined : "rgba(99,102,241,0.1)",
              },
              "&:active": { transform: "scale(.96)" },
              animation: `fdGreetIn .8s cubic-bezier(.16,.9,.3,1) ${0.45 +
                index * 0.06}s both`,
            }}
          >
            {item.icon}
            {item.label}
            {count > 0 && (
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
          </Box>
        );
      })}
    </Box>
  );
}

export default SectionNav;
