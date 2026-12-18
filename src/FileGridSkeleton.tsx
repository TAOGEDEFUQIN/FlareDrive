import { Box } from "@mui/material";

/**
 * 目录加载骨架屏：比转圈更“像网盘”，
 * 形状和真实卡片一致，数据到了直接替换，不会跳一下。
 */
function FileGridSkeleton({ view }: { view: "grid" | "list" }) {
  const shimmer = {
    backgroundImage: (theme: any) =>
      theme.palette.mode === "dark"
        ? "linear-gradient(100deg, rgba(255,255,255,0.04) 20%, rgba(255,255,255,0.12) 40%, rgba(255,255,255,0.04) 60%)"
        : "linear-gradient(100deg, rgba(255,255,255,0.5) 20%, rgba(255,255,255,0.95) 40%, rgba(255,255,255,0.5) 60%)",
    backgroundSize: "220% 100%",
    animation: "fdShimmer 1.5s linear infinite",
  } as const;

  const card = (index: number) => (
    <Box
      key={index}
      sx={{
        borderRadius: "18px",
        padding: view === "list" ? "14px 16px" : "16px",
        minHeight: view === "list" ? 64 : 106,
        display: "flex",
        flexDirection: view === "list" ? "row" : "column",
        alignItems: view === "list" ? "center" : "flex-start",
        gap: view === "list" ? 1.5 : 1,
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(24,27,45,0.5)"
            : "rgba(255,255,255,0.55)",
        border: "1px solid",
        borderColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.05)"
            : "rgba(255,255,255,0.8)",
        animation: `fdRise .52s cubic-bezier(.16,.9,.3,1) ${index * 0.035}s both`,
      }}
    >
      <Box
        sx={{
          width: view === "list" ? 36 : 40,
          height: view === "list" ? 36 : 40,
          flexShrink: 0,
          borderRadius: "12px",
          ...shimmer,
        }}
      />
      <Box sx={{ flexGrow: 1, minWidth: 0, width: "100%" }}>
        <Box
          sx={{
            height: 10,
            width: `${55 + ((index * 13) % 30)}%`,
            marginBottom: 0.75,
            borderRadius: "10px",
            ...shimmer,
          }}
        />
        <Box
          sx={{ height: 8, width: "38%", borderRadius: "10px", ...shimmer }}
        />
      </Box>
    </Box>
  );

  return (
    <Box
      aria-busy
      sx={{
        display: "grid",
        gridTemplateColumns:
          view === "list"
            ? "1fr"
            : {
                xs: "repeat(2, minmax(0,1fr))",
                sm: "repeat(auto-fill, minmax(200px, 1fr))",
                md: "repeat(auto-fill, minmax(232px, 1fr))",
              },
        gap: { xs: 1.25, sm: 1.75 },
      }}
    >
      {Array.from({ length: view === "list" ? 7 : 8 }).map((_, index) =>
        card(index)
      )}
    </Box>
  );
}

export default FileGridSkeleton;

