import React, { useMemo, useState } from "react";
import { Box, Button, InputBase, Typography } from "@mui/material";
import { useUploadEnqueue } from "./app/transferQueue";

/**
 * 记事本正文：写点文字，直接命名存进网盘当前文件夹。
 * 右侧聊天栏的「记事本」页签和宽屏外的抽屉共用这一份。
 */
export function NotePadBody({
  cwd,
  onUpload,
  onSaved,
}: {
  cwd: string;
  onUpload?: () => void;
  onSaved?: () => void;
}) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<string>("");
  const enqueue = useUploadEnqueue();

  const fileName = useMemo(() => {
    const base = (name || "随手笔记").trim().replace(/[\\/:*?"<>|]/g, "");
    return /\.(txt|md)$/i.test(base) ? base : `${base}.txt`;
  }, [name]);

  const save = () => {
    if (!text.trim()) return;
    const file = new File([new Blob([text], { type: "text/plain;charset=utf-8" })], fileName, {
      type: "text/plain",
    });
    enqueue({ file, basedir: cwd || "" });
    onUpload?.();
    setSaved(fileName);
    setText("");
    setName("");
    onSaved?.();
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, flexGrow: 1, p: "10px 12px 12px" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.75,
          height: 30,
          px: "10px",
          mb: "8px",
          borderRadius: "10px",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.06)"
              : "rgba(99,102,241,0.07)",
          border: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.09)"
              : "rgba(99,102,241,0.16)",
        }}
      >
        <Typography sx={{ fontSize: 11, color: "text.secondary", letterSpacing: "0.04em" }}>
          文件名
        </Typography>
        <InputBase
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="随手笔记"
          sx={{ flex: 1, minWidth: 0, fontSize: 12.5, color: "text.primary" }}
        />
        <Typography sx={{ fontSize: 11, color: "text.secondary" }}>.txt</Typography>
      </Box>

      <Box
        component="textarea"
        value={text}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
        placeholder="在这里写点什么…保存后会直接存进当前文件夹"
        sx={{
          flexGrow: 1,
          minHeight: 90,
          resize: "none",
          width: "100%",
          boxSizing: "border-box",
          borderRadius: "12px",
          border: "1px solid",
          borderColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.1)"
              : "rgba(99,102,241,0.16)",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(12,14,28,0.3)"
              : "rgba(255,255,255,0.82)",
          color: "text.primary",
          fontSize: 13,
          lineHeight: 1.7,
          p: "10px 12px",
          outline: "none",
          fontFamily: "inherit",
          "&::placeholder": { color: "text.secondary", opacity: 0.7 },
          "&:focus": { borderColor: "rgba(167,139,250,0.55)" },
        }}
      />

      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: "8px" }}>
        <Typography
          sx={{
            flex: 1,
            minWidth: 0,
            fontSize: 11,
            color: "text.secondary",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {saved ? `已存入「${cwd || "根目录"}」：${saved}` : `保存位置：${cwd || "根目录"}`}
        </Typography>
        <Button
          size="small"
          disableRipple
          onClick={save}
          disabled={!text.trim()}
          sx={{
            flexShrink: 0,
            height: 30,
            px: "14px",
            fontSize: 12,
            borderRadius: "9px",
            textTransform: "none",
            fontWeight: 600,
            color: "#fff",
            background: "linear-gradient(120deg,#8b7cf6,#a78bfa 55%,#8b7cf6)",
            boxShadow: "0 6px 16px rgba(139,124,246,0.32)",
            "&:hover": { background: "linear-gradient(120deg,#7d6df0,#9d80f8 55%,#7d6df0)" },
            "&.Mui-disabled": { color: "rgba(255,255,255,0.34)", background: "rgba(255,255,255,0.08)", boxShadow: "none" },
          }}
        >
          保存到网盘
        </Button>
      </Box>
    </Box>
  );
}

export default NotePadBody;
