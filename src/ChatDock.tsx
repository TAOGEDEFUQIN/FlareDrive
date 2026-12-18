import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Box, ButtonBase, IconButton, Tooltip, Typography } from "@mui/material";
import {
  ChatBubbleOutlineRounded as ChatIcon,
  DeleteOutlineRounded as TrashIcon,
  SendRounded as SendIcon,
} from "@mui/icons-material";

import {
  ChatMessage,
  clearChat,
  fetchChat,
  makeMessage,
  mergeMessages,
  myDeviceId,
  readSeen,
  sendChat,
  writeSeen,
} from "./app/chat";

const ANIM = {
  "@keyframes fdChatIn": {
    "0%": { opacity: 0, transform: "translateY(18px) scale(.96)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdChatOut": {
    "0%": { opacity: 1, transform: "none" },
    "100%": { opacity: 0, transform: "translateY(14px) scale(.97)" },
  },
  "@keyframes fdChatRow": {
    "0%": { opacity: 0, transform: "translateY(8px)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdChatFade": {
    "0%": { opacity: 0 },
    "100%": { opacity: 1 },
  },
};

function clockOf(at: number) {
  const date = new Date(at);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function Bubble({
  message,
  mine,
  index,
}: {
  message: ChatMessage;
  mine: boolean;
  index: number;
}) {
  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: mine ? "flex-end" : "flex-start",
        animation: "fdChatRow .28s ease-out both",
        animationDelay: `${Math.min(index, 6) * 26}ms`,
      }}
    >
      <Box
        sx={{
          maxWidth: "82%",
          padding: "7px 10px 6px",
          borderRadius: mine ? "13px 13px 4px 13px" : "13px 13px 13px 4px",
          color: mine ? "#fff" : "text.primary",
          background: mine
            ? "linear-gradient(135deg,#6366f1 0%,#8b5cf6 70%,#a855f7 100%)"
            : (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.07)"
                  : "rgba(255,255,255,0.92)",
          border: mine
            ? "none"
            : (theme) =>
                theme.palette.mode === "dark"
                  ? "1px solid rgba(255,255,255,0.08)"
                  : "1px solid rgba(99,102,241,0.14)",
          boxShadow: mine
            ? "0 10px 22px -16px rgba(99,102,241,0.9)"
            : "0 8px 20px -18px rgba(18,22,45,0.6)",
        }}
      >
        {!mine && (
          <Typography
            sx={{
              fontSize: 10,
              fontWeight: 700,
              color: "primary.main",
              lineHeight: 1.3,
              marginBottom: "1px",
            }}
          >
            {message.name}
          </Typography>
        )}
        <Typography
          sx={{
            fontSize: 13,
            lineHeight: 1.45,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {message.text}
        </Typography>
        <Typography
          sx={{
            fontSize: 9.5,
            lineHeight: 1,
            marginTop: "3px",
            textAlign: "right",
            opacity: 0.62,
          }}
        >
          {clockOf(message.at)}
        </Typography>
      </Box>
    </Box>
  );
}

export default function ChatDock({ nickname }: { nickname: string }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [seenAt, setSeenAt] = useState(() => readSeen());
  const listRef = useRef<HTMLDivElement | null>(null);

  const device = useMemo(() => myDeviceId(), []);

  /* 轮询：页面在后台时先停一下，回来立刻补一次 */
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.hidden) return;
      const list = await fetchChat();
      if (alive) setMessages(list);
    };
    tick();
    const timer = setInterval(tick, 2600);
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  /* 面板打开或来新消息时更新已读位置 */
  useEffect(() => {
    if (!open) return;
    const latest = messages.reduce((max, msg) => Math.max(max, msg.at), 0);
    if (latest > seenAt) {
      writeSeen(latest);
      setSeenAt(latest);
    }
  }, [open, messages, seenAt]);

  const close = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 200);
  }, []);

  const view = useMemo(() => {
    const confirmed = new Set(messages.map((msg) => msg.id));
    return mergeMessages(
      messages,
      pending.filter((msg) => !confirmed.has(msg.id))
    );
  }, [messages, pending]);

  const unread = useMemo(
    () =>
      messages.filter((msg) => msg.at > seenAt && msg.device !== device).length,
    [messages, seenAt, device]
  );

  useEffect(() => {
    if (!open) return;
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [open, view.length]);

  const handleSend = useCallback(async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const message = makeMessage(nickname, text);
    setDraft("");
    setPending((prev) => [...prev, message]);
    setSending(true);
    const list = await sendChat(message);
    setMessages(list);
    setPending((prev) => prev.filter((item) => item.id !== message.id));
    setSending(false);
  }, [draft, nickname, sending]);

  const handleClear = useCallback(async () => {
    await clearChat();
    setMessages([]);
    setPending([]);
  }, []);

  return (
    <>
      <Tooltip title="设备聊天">
        <ButtonBase
          onClick={() => setOpen(true)}
          aria-label="设备聊天"
          sx={{
            flexShrink: 0,
            width: { xs: 36, sm: 42 },
            height: { xs: 36, sm: 42 },
            marginLeft: "auto",
            marginTop: { xs: 0, sm: 3 },
            borderRadius: { xs: "12px", sm: "14px" },
            position: "relative",
            color: "primary.main",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(26,29,48,0.7)"
                : "rgba(255,255,255,0.78)",
            border: "1px solid",
            borderColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.09)"
                : "rgba(255,255,255,0.9)",
            boxShadow: "0 14px 30px -22px rgba(18,22,45,0.7)",
            backdropFilter: "blur(14px)",
            transition: "transform .18s ease",
            "&:hover": { transform: "translateY(-1px)" },
          }}
        >
          <ChatIcon sx={{ fontSize: { xs: 19, sm: 21 } }} />
          {unread > 0 && (
            <Box
              sx={{
                position: "absolute",
                top: -3,
                right: -3,
                minWidth: 16,
                height: 16,
                padding: "0 4px",
                borderRadius: 999,
                display: "grid",
                placeItems: "center",
                fontSize: 9.5,
                fontWeight: 800,
                color: "#fff",
                backgroundColor: "#ef4444",
                border: "1.5px solid",
                borderColor: (theme) =>
                  theme.palette.mode === "dark" ? "#12152a" : "#fff",
              }}
            >
              {unread > 9 ? "9+" : unread}
            </Box>
          )}
        </ButtonBase>
      </Tooltip>

      {open && (
        <>
          <Box
            onClick={close}
            sx={{
              position: "fixed",
              inset: 0,
              zIndex: 1240,
              backgroundColor: "rgba(10,12,24,0.12)",
              animation: "fdChatFade .18s ease-out both",
              ...ANIM,
            }}
          />
          <Box
            sx={{
              position: "fixed",
              right: { xs: 10, sm: 18 },
              left: { xs: 10, sm: "auto" },
              width: { xs: "auto", sm: 330 },
              bottom: {
                xs: "calc(78px + env(safe-area-inset-bottom))",
                sm: 20,
              },
              zIndex: 1250,
              display: "flex",
              flexDirection: "column",
              maxHeight: { xs: "68vh", sm: "min(560px, 72vh)" },
              borderRadius: "18px",
              overflow: "hidden",
              backgroundColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(22,25,42,0.96)"
                  : "rgba(255,255,255,0.97)",
              border: "1px solid",
              borderColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(255,255,255,0.95)",
              boxShadow: "0 30px 70px -34px rgba(18,22,45,0.7)",
              backdropFilter: "blur(22px) saturate(160%)",
              ...ANIM,
              animation: closing
                ? "fdChatOut .2s ease-in both"
                : "fdChatIn .28s cubic-bezier(.16,.9,.3,1) both",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                padding: "10px 10px 8px 13px",
                borderBottom: "1px solid",
                borderColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(255,255,255,0.07)"
                    : "rgba(99,102,241,0.1)",
              }}
            >
              <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
                  设备聊天
                </Typography>
                <Typography
                  sx={{ fontSize: 10.5, color: "text.secondary", lineHeight: 1.3 }}
                >
                  同一账号的其他设备都能看到
                </Typography>
              </Box>
              <Tooltip title="清空记录">
                <IconButton
                  size="small"
                  onClick={handleClear}
                  sx={{ color: "text.secondary", width: 28, height: 28 }}
                >
                  <TrashIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            </Box>

            <Box
              ref={listRef}
              sx={{
                flexGrow: 1,
                overflowY: "auto",
                padding: "10px",
                display: "flex",
                flexDirection: "column",
                gap: "7px",
                minHeight: 120,
              }}
            >
              {view.length === 0 ? (
                <Typography
                  sx={{
                    margin: "auto",
                    fontSize: 11.5,
                    color: "text.secondary",
                    textAlign: "center",
                    lineHeight: 1.6,
                  }}
                >
                  还没有消息。
                  <br />
                  在另一台设备上打开这个网页，就能互相说话了。
                </Typography>
              ) : (
                view.map((message, index) => (
                  <Bubble
                    key={message.id}
                    message={message}
                    mine={message.device === device}
                    index={index}
                  />
                ))
              )}
            </Box>

            <Box
              sx={{
                display: "flex",
                alignItems: "flex-end",
                gap: 0.8,
                padding: "8px 9px 9px",
                borderTop: "1px solid",
                borderColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(255,255,255,0.07)"
                    : "rgba(99,102,241,0.1)",
              }}
            >
              <Box
                component="textarea"
                value={draft}
                onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                  setDraft(event.target.value)
                }
                onKeyDown={(event: React.KeyboardEvent<HTMLTextAreaElement>) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="说点什么…"
                rows={1}
                sx={{
                  flexGrow: 1,
                  resize: "none",
                  maxHeight: 96,
                  padding: "8px 10px",
                  fontSize: 13,
                  fontFamily: "inherit",
                  lineHeight: 1.5,
                  color: "text.primary",
                  borderRadius: "12px",
                  border: "1px solid",
                  borderColor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(255,255,255,0.1)"
                      : "rgba(99,102,241,0.16)",
                  backgroundColor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(255,255,255,0.04)"
                      : "rgba(248,249,255,0.9)",
                  outline: "none",
                  cursor: "text",
                  "&:focus": {
                    borderColor: "rgba(139,92,246,0.55)",
                  },
                }}
              />
              <ButtonBase
                onClick={() => void handleSend()}
                disabled={!draft.trim() || sending}
                sx={{
                  flexShrink: 0,
                  width: 36,
                  height: 36,
                  borderRadius: "12px",
                  color: "#fff",
                  background: draft.trim()
                    ? "linear-gradient(135deg,#6366f1 0%,#8b5cf6 65%,#a855f7 100%)"
                    : "rgba(148,163,184,0.45)",
                  boxShadow: draft.trim()
                    ? "0 12px 26px -16px rgba(99,102,241,0.9)"
                    : "none",
                  transition: "background .2s, transform .15s",
                  "&:hover": { transform: draft.trim() ? "translateY(-1px)" : "none" },
                }}
              >
                <SendIcon sx={{ fontSize: 17 }} />
              </ButtonBase>
            </Box>
          </Box>
        </>
      )}
    </>
  );
}
