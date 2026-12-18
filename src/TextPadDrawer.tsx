// TextPadDrawer.tsx
import React from "react";
import { Box, Drawer, IconButton, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import NotePadBody from "./NotePad";

interface TextPadDrawerProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  cwd: string;
  onUpload: () => void;
}

const TextPadDrawer: React.FC<TextPadDrawerProps> = ({ open, setOpen, cwd, onUpload }) => (
  <Drawer anchor="right" open={open} onClose={() => setOpen(false)}>
    <Box
      sx={{
        width: { xs: "86vw", sm: 400 },
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "linear-gradient(180deg,#20233a,#161828)",
        color: "#fff",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2, pt: 1.5 }}>
        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>记事本</Typography>
        <IconButton size="small" onClick={() => setOpen(false)} sx={{ color: "rgba(255,255,255,0.7)" }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      <Box sx={{ flexGrow: 1, minHeight: 0, display: "flex" }}>
        <NotePadBody cwd={cwd} onUpload={onUpload} onSaved={() => setOpen(false)} />
      </Box>
    </Box>
  </Drawer>
);

export default TextPadDrawer;
