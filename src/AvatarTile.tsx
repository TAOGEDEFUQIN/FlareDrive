import { Box, ButtonBase } from "@mui/material";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";

import { pickAvatar } from "./app/avatar";

/**
 * 圆角方块头像：有图就显示图，没图显示名字首字。
 * 点一下就能从本机挑一张图，挑完居中裁方、压到 192 再交给上层去存。
 */
export default function AvatarTile({
  name,
  avatar,
  size = 34,
  radius = "11px",
  fontSize = 15,
  onChange,
  editable = true,
}: {
  name: string;
  avatar?: string;
  size?: number;
  radius?: string;
  fontSize?: number;
  onChange?: (dataUrl: string) => void;
  editable?: boolean;
}) {
  const face = (
    <Box
      sx={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: radius,
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        background: "linear-gradient(135deg,#6366f1,#a855f7)",
        color: "#fff",
        fontWeight: 700,
        fontSize,
        boxShadow: "0 12px 22px -14px rgba(99,102,241,0.9)",
        transition: "transform .2s cubic-bezier(.2,.8,.2,1)",
      }}
    >
      {avatar ? (
        <Box
          component="img"
          src={avatar}
          alt={name || "头像"}
          sx={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        (name.trim() || "友").slice(0, 1).toUpperCase()
      )}
      {editable && onChange && (
        <>
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              backgroundColor: "rgba(10,12,24,0.42)",
              opacity: 0,
              transition: "opacity .2s ease",
              color: "#fff",
              "& svg": { fontSize: Math.round(size * 0.44) },
            }}
            className="fd-avatar-mask"
          >
            <PhotoCameraRoundedIcon />
          </Box>
          {/* 手机上没有 hover：右下角常驻一枚小相机，点一下就知道能换 */}
          <Box
            sx={{
              position: "absolute",
              right: -1,
              bottom: -1,
              width: Math.max(14, Math.round(size * 0.42)),
              height: Math.max(14, Math.round(size * 0.42)),
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              color: "#fff",
              backgroundColor: "rgba(79,70,229,0.95)",
              border: "1.5px solid",
              borderColor: (theme) =>
                theme.palette.mode === "dark" ? "#12152a" : "#fff",
              boxShadow: "0 6px 14px -8px rgba(18,22,45,0.9)",
              pointerEvents: "none",
              "& svg": { fontSize: Math.round(size * 0.3) },
            }}
          >
            <PhotoCameraRoundedIcon />
          </Box>
        </>
      )}
    </Box>
  );

  if (!editable || !onChange) return face;

  return (
    <ButtonBase
      aria-label="更换头像"
      onClick={async () => {
        const next = await pickAvatar();
        if (next) onChange(next);
      }}
      sx={{
        borderRadius: radius,
        flexShrink: 0,
        "&:hover .fd-avatar-mask": { opacity: 1 },
        "&:active": { transform: "scale(.96)" },
      }}
    >
      {face}
    </ButtonBase>
  );
}
