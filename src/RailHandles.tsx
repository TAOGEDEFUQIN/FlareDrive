import { Box, ButtonBase, Tooltip } from "@mui/material";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";

type Side = "left" | "right";

/** 贴在栏位内侧的收起按钮：细长一条，不抢版面 */
export function RailHandle({
  side,
  title,
  onClick,
}: {
  side: Side;
  title: string;
  onClick: () => void;
}) {
  return (
    <Tooltip title={title} placement={side === "left" ? "right" : "left"}>
      <ButtonBase
        onClick={onClick}
        aria-label={title}
        sx={{
          flexShrink: 0,
          alignSelf: "center",
          width: 18,
          height: 56,
          borderRadius: "10px",
          color: "text.secondary",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(22,25,42,0.7)"
              : "rgba(255,255,255,0.7)",
          border: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.95)",
          boxShadow: "0 14px 30px -26px rgba(18,22,45,0.7)",
          backdropFilter: "blur(14px)",
          transition: "color .2s, transform .2s, background .2s",
          "&:hover": {
            color: "primary.main",
            transform: side === "left" ? "translateX(-1px)" : "translateX(1px)",
          },
          "& svg": { fontSize: 15 },
        }}
      >
        {side === "left" ? <ChevronLeftRoundedIcon /> : <ChevronRightRoundedIcon />}
      </ButtonBase>
    </Tooltip>
  );
}

/** 栏位收起后留在屏幕边上的小拉手，点一下再展开 */
export function RailTab({
  side,
  title,
  onClick,
}: {
  side: Side;
  title: string;
  onClick: () => void;
}) {
  const left = side === "left";
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-label={title}
      title={title}
      sx={{
        all: "unset",
        cursor: "pointer",
        position: "fixed",
        top: "40%",
        zIndex: 1245,
        ...(left ? { left: 0 } : { right: 0 }),
        width: 24,
        height: 72,
        display: "grid",
        placeItems: "center",
        color: "#fff",
        borderRadius: left ? "0 14px 14px 0" : "14px 0 0 14px",
        background: "linear-gradient(160deg,#6366f1,#a855f7)",
        boxShadow: left
          ? "12px 0 30px -20px rgba(99,102,241,0.95)"
          : "-12px 0 30px -20px rgba(99,102,241,0.95)",
        opacity: 0.86,
        animation: "fdRailTabIn .3s ease-out both",
        "@keyframes fdRailTabIn": {
          "0%": { opacity: 0, transform: left ? "translateX(-10px)" : "translateX(10px)" },
          "100%": { opacity: 0.86, transform: "none" },
        },
        transition: "opacity .2s, width .2s",
        "&:hover": { opacity: 1, width: 28 },
        "& svg": { fontSize: 15 },
      }}
    >
      {left ? <ChevronRightRoundedIcon /> : <ChevronLeftRoundedIcon />}
    </Box>
  );
}
