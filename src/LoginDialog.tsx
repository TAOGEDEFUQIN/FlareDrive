import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CloudQueue as CloudIcon } from "@mui/icons-material";

import { setCred, verifyCredential } from "./app/auth";

function LoginDialog({ onSuccess }: { onSuccess: () => void }) {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user.trim() || !pass) {
      setError("账号和密码都要填写");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ok = await verifyCredential(user.trim(), pass);
      if (!ok) {
        setError("账号或密码不正确");
        setBusy(false);
        return;
      }
      setCred(user.trim(), pass);
      onSuccess();
    } catch {
      setError("网络连接失败，请稍后再试");
      setBusy(false);
    }
  };

  return (
    <Box
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 3000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 2,
        backgroundImage: (theme) =>
          theme.palette.mode === "dark"
            ? "radial-gradient(700px 480px at 12% 0%, rgba(76,72,168,0.9), transparent 65%), radial-gradient(620px 460px at 92% 100%, rgba(120,74,180,0.75), transparent 62%), rgba(10,13,26,0.72)"
            : "radial-gradient(700px 480px at 12% 0%, rgba(199,210,254,0.9), transparent 65%), radial-gradient(620px 460px at 92% 100%, rgba(216,180,254,0.75), transparent 62%), rgba(240,243,252,0.72)",
        backdropFilter: "blur(22px) saturate(150%)",
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: "min(94vw, 392px)",
          padding: "36px 32px 28px",
          borderRadius: "26px",
          backgroundColor: (theme) =>
            theme.palette.mode === "dark"
              ? "rgba(24,27,45,0.86)"
              : "rgba(255,255,255,0.84)",
          border: "1px solid rgba(255,255,255,0.55)",
          boxShadow: "0 40px 90px -40px rgba(49,46,129,0.6)",
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: "18px",
            display: "grid",
            placeItems: "center",
            marginBottom: "18px",
            backgroundImage: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            boxShadow: "0 18px 34px -16px rgba(99,102,241,0.85)",
            color: "#fff",
          }}
        >
          <CloudIcon fontSize="large" />
        </Box>
        <Typography variant="h5" sx={{ fontWeight: 750, marginBottom: "6px" }}>
          Flare Drive
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ marginBottom: "24px" }}
        >
          输入账号密码，进入你的私人云盘
        </Typography>

        <Stack spacing={2}>
          <TextField
            size="small"
            label="账号"
            autoComplete="username"
            value={user}
            onChange={(e) => setUser(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            fullWidth
          />
          <TextField
            size="small"
            label="密码"
            type="password"
            autoComplete="current-password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            fullWidth
          />
        </Stack>

        <Box sx={{ minHeight: 44, marginTop: "10px" }}>
          {error && (
            <Alert severity="error" sx={{ borderRadius: "12px", py: 0 }}>
              {error}
            </Alert>
          )}
        </Box>

        <Button
          fullWidth
          size="large"
          variant="contained"
          disabled={busy}
          onClick={submit}
          sx={{
            borderRadius: "13px",
            paddingY: "12px",
            fontSize: "15px",
            letterSpacing: "2px",
            backgroundImage: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            boxShadow: "0 20px 38px -18px rgba(99,102,241,0.9)",
          }}
        >
          {busy ? <CircularProgress size={20} color="inherit" /> : "登 录"}
        </Button>

        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", textAlign: "center", marginTop: "16px" }}
        >
          凭据只保存在本机浏览器中，不会上传到任何服务器
        </Typography>
      </Paper>
    </Box>
  );
}

export default LoginDialog;
