import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  IconButton,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import {
  ChatBubbleOutlineRounded as ChatIcon,
  CloseRounded as CloseIcon,
  DeleteOutlineRounded as TrashIcon,
  EditRounded as EditIcon,
  SendRounded as SendIcon,
  StickyNote2Outlined as NoteIcon,
} from "@mui/icons-material";

import {
  ChatMessage,
  ChatLink,
  clearChat,
  connectChat,
  fetchChat,
  hueOf,
  makeMessage,
  mergeMessages,
  myAlias,
  myDeviceId,
  readSeen,
  saveAlias,
  sendChat,
  writeSeen,
} from "./app/chat";
import { getCwd, subscribeCwd } from "./app/cwd";
import { setSheet } from "./app/shell";
import { onSheetRequest } from "./app/shell";
import { RailHandle, RailTab } from "./RailHandles";
import NotePadBody from "./NotePad";

const ANIM = {
  /* 右上角的下拉：从图标底下抽出来 */
  "@keyframes fdChatIn": {
    "0%": { opacity: 0, transform: "translateY(-16px) scale(.97)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdChatOut": {
    "0%": { opacity: 1, transform: "none" },
    "100%": { opacity: 0, transform: "translateY(-12px) scale(.98)" },
  },
  /* 手机端：整页从右边擦进来盖住主界面（抖音那种效果） */
  "@keyframes fdCoverInRight": {
    "0%": { transform: "translateX(102%)" },
    "100%": { transform: "none" },
  },
  "@keyframes fdCoverOutRight": {
    "0%": { transform: "none" },
    "100%": { transform: "translateX(102%)" },
  },
  "@keyframes fdChatRow": {
    "0%": { opacity: 0, transform: "translateY(8px)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdChatFade": {
    "0%": { opacity: 0 },
    "100%": { opacity: 1 },
  },
  /* 手机端：从屏幕底下顶上来的半屏抽屉 */
  "@keyframes fdSheetUp": {
    "0%": { opacity: 0.6, transform: "translateY(100%)" },
    "100%": { opacity: 1, transform: "none" },
  },
  "@keyframes fdSheetDown": {
    "0%": { opacity: 1, transform: "none" },
    "100%": { opacity: 0.4, transform: "translateY(100%)" },
  },
};

function clockOf(at: number) {
  const date = new Date(at);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** 谁能看懂这条是谁发的：账号昵称 + 这台设备的小名 */
function labelOf(message: ChatMessage) {
  const alias = message.alias?.trim();
  if (!alias) return message.name;
  if (!message.name || message.name === alias) return alias;
  return `${message.name} · ${alias}`;
}

function Bubble({
  message,
  mine,
  index,
  showName,
}: {
  message: ChatMessage;
  mine: boolean;
  index: number;
  showName: boolean;
}) {
  const hue = hueOf(message.device);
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
        {!mine && showName && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              marginBottom: "2px",
            }}
          >
            <Box
              sx={{
                width: 6,
                height: 6,
                flexShrink: 0,
                borderRadius: "50%",
                backgroundColor: `hsl(${hue} 78% 56%)`,
              }}
            />
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 700,
                lineHeight: 1.3,
                color: `hsl(${hue} 58% 42%)`,
              }}
            >
              {labelOf(message)}
            </Typography>
          </Box>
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

export default function ChatDock({
  nickname,
  mode = "dock",
  bodyOpen = true,
  onToggleBody,
}: {
  nickname: string;
  /** column：宽屏右侧那一栏常驻；dock：右上角图标点开的下拉 */
  mode?: "dock" | "column";
  /** 只有 column 用：下方聊天卡是否展开（顶部那张头卡常驻） */
  bodyOpen?: boolean;
  onToggleBody?: () => void;
}) {
  const column = mode === "column";
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [seenAt, setSeenAt] = useState(() => readSeen());
  const [live, setLive] = useState(false);
  const linkRef = useRef<ChatLink | null>(null);
  /* 只要成功连过一次，就说明服务端有完整历史，断线时不要再拿旧文件覆盖 */
  const everLive = useRef(false);
  const [alias, setAlias] = useState(() => myAlias());
  const [aliasOpen, setAliasOpen] = useState(false);
  const [aliasDraft, setAliasDraft] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);
  /* 宽屏右栏里：聊天 / 记事本 两个页签 */
  const [tab, setTab] = useState<"chat" | "note">(() => {
    try {
      return localStorage.getItem("flaredrive.rail.tab") === "note"
        ? "note"
        : "chat";
    } catch {
      return "chat";
    }
  });
  const switchTab = (next: "chat" | "note") => {
    setTab(next);
    try {
      localStorage.setItem("flaredrive.rail.tab", next);
    } catch {
      /* ignore */
    }
  };
  const cwd = useSyncExternalStore(subscribeCwd, getCwd, () => "");

  /* 右上角图标固定，面板从它底下往下展开；电脑端可拖左下角改大小 */
  const [panelSize, setPanelSize] = useState(() => {
    try {
      const raw = localStorage.getItem("flaredrive.chat.size");
      if (raw) {
        const parsed = JSON.parse(raw) as { w: number; h: number };
        if (parsed.w >= 280 && parsed.h >= 240) return parsed;
      }
    } catch {
      /* ignore */
    }
    return { w: 340, h: 470 };
  });
  const resizing = useRef<{ sx: number; sy: number; w: number; h: number } | null>(
    null
  );

  const device = useMemo(() => myDeviceId(), []);

  const onResizeDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    resizing.current = {
      sx: event.clientX,
      sy: event.clientY,
      w: panelSize.w,
      h: panelSize.h,
    };
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  };

  /* 面板贴着右上角，往左拖才是「变宽」 */
  const onResizeMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = resizing.current;
    if (!start) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(
      Math.max(start.w - (event.clientX - start.sx), 280),
      Math.max(300, vw - 32)
    );
    const h = Math.min(
      Math.max(start.h + (event.clientY - start.sy), 240),
      Math.max(280, vh - 96)
    );
    setPanelSize({ w, h });
  };

  const onResizeUp = () => {
    if (!resizing.current) return;
    resizing.current = null;
    try {
      localStorage.setItem("flaredrive.chat.size", JSON.stringify(panelSize));
    } catch {
      /* ignore */
    }
  };

  /* 优先走 WebSocket：服务端一有消息就推过来，没有任何轮询延迟 */
  useEffect(() => {
    const link = connectChat({
      onHistory: (list) => {
        setMessages(list);
        setPending([]);
      },
      onMessage: (message) => {
        setMessages((prev) => mergeMessages(prev, [message]));
        setPending((prev) => prev.filter((item) => item.id !== message.id));
      },
      onStatus: (connected) => {
        if (connected) everLive.current = true;
        setLive(connected);
      },
    });
    linkRef.current = link;
    return () => {
      link.close();
      linkRef.current = null;
    };
  }, []);

  /* 长连接完全不可用时才退回轮询（旧文件存储），避免覆盖服务端历史 */
  useEffect(() => {
    if (live || everLive.current) return;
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
  }, [live]);

  /* 面板打开或来新消息时更新已读位置 */
  useEffect(() => {
    if (!open && !column) return;
    if (column && tab !== "chat") return;
    const latest = messages.reduce((max, msg) => Math.max(max, msg.at), 0);
    if (latest > seenAt) {
      writeSeen(latest);
      setSeenAt(latest);
    }
  }, [open, column, tab, messages, seenAt]);

  const close = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 200);
  }, []);
  /* 手机那一页一直挂着，靠位移收放，不用等退场动画播完 */
  const closeCover = useCallback(() => setOpen(false), []);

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
    if (!open && !column) return;
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [open, column, view.length]);

  const handleSend = useCallback(async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const message = makeMessage(nickname, text, alias);
    setDraft("");
    setPending((prev) => [...prev, message]);
    setSending(true);
    if (linkRef.current?.send({ type: "message", ...message })) {
      setSending(false);
      return;
    }
    const list = await sendChat(message);
    setMessages(list);
    setPending((prev) => prev.filter((item) => item.id !== message.id));
    setSending(false);
  }, [alias, draft, nickname, sending]);

  const applyAlias = useCallback(() => {
    saveAlias(aliasDraft || alias);
    setAlias(myAlias());
    setAliasOpen(false);
  }, [alias, aliasDraft]);

  const handleClear = useCallback(async () => {
    setMessages([]);
    setPending([]);
    if (linkRef.current?.send({ type: "clear" })) return;
    await clearChat();
  }, []);

  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  /* 手机：聊成一整页从右边推出来，顶部那条按钮栏留着不盖；平板按电脑那套走 */
  const mobile = useMediaQuery("(max-width:719.95px)");
  const edge = mobile ? 10 : 18;
  const triggerTop = mobile ? 8 : 12;
  const triggerH = mobile ? 36 : 42;
  const panelW = mobile ? vw - 20 : Math.min(panelSize.w, vw - 40);
  const panelTop = triggerTop + triggerH + 10;
  const panelMaxH = Math.max(220, Math.min(panelSize.h, vh - panelTop - 18));

  /* 手机这一页的顶边：让出屋顶那两颗按钮，免得把它们盖住 */
  const phoneTop = "calc(54px + env(safe-area-inset-top))";

  /* 跟着手指拉：右滑收、左滑开，松手看拉到哪决定留还是回 */
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number; axis: "" | "x" | "y" } | null>(null);

  const onCoverTouchStart = (event: React.TouchEvent) => {
    if (!mobile) return;
    const touch = event.touches[0];
    dragStart.current = { x: touch.clientX, y: touch.clientY, axis: "" };
  };
  const onCoverTouchMove = (event: React.TouchEvent) => {
    const start = dragStart.current;
    if (!mobile || !start) return;
    const touch = event.touches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (!start.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      if (start.axis === "x") setDragging(true);
    }
    if (start.axis !== "x") return;
    setDragX(Math.max(0, Math.min(dx, vw)));
  };
  const onCoverTouchEnd = () => {
    const start = dragStart.current;
    dragStart.current = null;
    if (!mobile) return;
    const pulled = dragX;
    setDragging(false);
    setDragX(0);
    if (start && pulled > 90) closeCover();
  };

  /* 头卡上那张「聊天/记事本」的联动状态，左边问候条会跟着缩一缩 */
  useEffect(() => {
    setSheet("chat", mobile && open);
  }, [mobile, open]);
  useEffect(() => () => setSheet("chat", false), []);

  /* 从屏幕右边缘往里划时，外面喊一声就把这一页拉开 */
  useEffect(() => onSheetRequest("chat", () => setOpen(true)), []);

  /* 抽屉拉开时别让后面的文件列表跟着滚 */
  useEffect(() => {
    if (!open || column || !mobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, column, mobile]);

  const glassCard = {
    backgroundColor: (theme: { palette: { mode: string } }) =>
      theme.palette.mode === "dark"
        ? "rgba(20,23,40,0.74)"
        : "rgba(255,255,255,0.74)",
    border: "1px solid",
    borderColor: (theme: { palette: { mode: string } }) =>
      theme.palette.mode === "dark"
        ? "rgba(255,255,255,0.07)"
        : "rgba(255,255,255,0.9)",
    boxShadow: "0 18px 40px -34px rgba(18,22,45,0.7)",
    backdropFilter: "blur(18px) saturate(160%)",
  };

  /* 头卡里的内容：dock 下拉和宽屏右栏的头卡共用一份 */
  const headerNode = (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        padding: "10px 10px 8px 13px",
        ...(column
          ? {}
          : {
              borderBottom: "1px solid",
              borderColor: (theme: { palette: { mode: string } }) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.07)"
                  : "rgba(99,102,241,0.1)",
            }),
      }}
    >
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <Typography sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
            设备聊天
          </Typography>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "3px",
              padding: "1px 6px",
              borderRadius: 999,
              backgroundColor: live
                ? "rgba(34,197,94,0.14)"
                : "rgba(148,163,184,0.18)",
            }}
          >
            <Box
              sx={{
                width: 5,
                height: 5,
                borderRadius: "50%",
                backgroundColor: live ? "#22c55e" : "#94a3b8",
              }}
            />
            <Typography
              sx={{
                fontSize: 9,
                fontWeight: 700,
                lineHeight: 1.5,
                color: live ? "#16a34a" : "text.secondary",
              }}
            >
              {live ? "实时" : "同步中"}
            </Typography>
          </Box>
        </Box>
        <ButtonBase
          onClick={() => {
            setAliasDraft(alias);
            setAliasOpen(true);
          }}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            padding: "0 3px 0 0",
            borderRadius: "7px",
            color: "text.secondary",
            "&:hover": { color: "primary.main" },
          }}
        >
          <Box
            sx={{
              width: 7,
              height: 7,
              flexShrink: 0,
              borderRadius: "50%",
              backgroundColor: `hsl(${hueOf(device)} 78% 56%)`,
            }}
          />
          <Typography sx={{ fontSize: 10.5, lineHeight: 1.3 }}>
            本机：{alias}
          </Typography>
          <EditIcon sx={{ fontSize: 12 }} />
        </ButtonBase>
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
      {mobile && !column && (
        <IconButton
          size="small"
          onClick={close}
          aria-label="收起聊天"
          sx={{ color: "text.secondary", width: 30, height: 30 }}
        >
          <CloseIcon sx={{ fontSize: 18 }} />
        </IconButton>
      )}
    </Box>
  );

  const listNode = (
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
            showName={
              message.device !== device &&
              (index === 0 || view[index - 1].device !== message.device)
            }
          />
        ))
      )}
    </Box>
  );

  const inputNode = (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-end",
        gap: 0.8,
        padding: "8px 9px 9px",
        borderTop: "1px solid",
        borderColor: (theme: { palette: { mode: string } }) =>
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
          /* 手机上小于 16px 会被 iOS 自动放大整页 */
          fontSize: mobile ? 16 : 13,
          fontFamily: "inherit",
          lineHeight: 1.5,
          color: "text.primary",
          borderRadius: "12px",
          border: "1px solid",
          borderColor: (theme: { palette: { mode: string } }) =>
            theme.palette.mode === "dark"
              ? "rgba(255,255,255,0.1)"
              : "rgba(99,102,241,0.16)",
          backgroundColor: (theme: { palette: { mode: string } }) =>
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
  );

  /* 聊天 / 记事本 两个页签：宽屏右栏和手机整页共用一份 */
  const tabsNode = (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.4,
        margin: "8px 8px 4px",
        padding: "3px",
        borderRadius: "14px",
        flexShrink: 0,
        backgroundColor: (theme: { palette: { mode: string } }) =>
          theme.palette.mode === "dark"
            ? "rgba(255,255,255,0.05)"
            : "rgba(99,102,241,0.08)",
      }}
    >
      {(
        [
          { key: "chat", label: "聊天", icon: <ChatIcon /> },
          { key: "note", label: "记事本", icon: <NoteIcon /> },
        ] as const
      ).map((item) => {
        const activeTab = item.key === tab;
        return (
          <ButtonBase
            key={item.key}
            onClick={() => switchTab(item.key)}
            sx={{
              flex: 1,
              minWidth: 0,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.35,
              padding: "7px 2px",
              borderRadius: "11px",
              fontSize: 12,
              fontWeight: activeTab ? 700 : 600,
              color: activeTab ? "#fff" : "text.secondary",
              background: activeTab
                ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                : "transparent",
              boxShadow: activeTab
                ? "0 12px 24px -18px rgba(99,102,241,0.95)"
                : "none",
              transition:
                "background .32s cubic-bezier(.16,.9,.3,1), color .3s",
              "& svg": { fontSize: 15 },
              "&:hover": {
                color: activeTab ? "#fff" : "text.primary",
              },
            }}
          >
            {item.icon}
            {item.label}
            {item.key === "chat" && unread > 0 && (
              <Box
                component="span"
                sx={{
                  minWidth: 15,
                  height: 15,
                  padding: "0 4px",
                  borderRadius: 999,
                  fontSize: 10,
                  lineHeight: "15px",
                  fontWeight: 700,
                  backgroundColor: activeTab
                    ? "rgba(255,255,255,0.3)"
                    : "rgba(99,102,241,0.18)",
                  color: activeTab ? "#fff" : "primary.main",
                }}
              >
                {unread > 99 ? "99+" : unread}
              </Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );

  const aliasDialog = (
    <Dialog
      open={aliasOpen}
      onClose={() => setAliasOpen(false)}
      PaperProps={{
        sx: {
          borderRadius: "18px",
          backgroundColor: (theme: { palette: { mode: string } }) =>
            theme.palette.mode === "dark"
              ? "rgba(24,27,45,0.98)"
              : "rgba(255,255,255,0.98)",
        },
      }}
    >
      <Box sx={{ width: { xs: 250, sm: 290 }, padding: "16px 16px 12px" }}>
        <Typography sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.3 }}>
          这台设备叫什么
        </Typography>
        <Typography
          sx={{
            fontSize: 11,
            color: "text.secondary",
            lineHeight: 1.5,
            marginTop: "2px",
            marginBottom: "10px",
          }}
        >
          只用来在聊天里区分设备，不影响账号昵称。
        </Typography>
        <TextField
          autoFocus
          fullWidth
          size="small"
          value={aliasDraft}
          onChange={(event) => setAliasDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") applyAlias();
          }}
          inputProps={{ maxLength: 16 }}
          placeholder="比如 手机 3F2A"
          sx={{ "& input": { fontSize: 13 } }}
        />
        <Box
          sx={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 1,
            marginTop: "12px",
          }}
        >
          <Button
            size="small"
            onClick={() => setAliasOpen(false)}
            sx={{ borderRadius: 999, fontSize: 12 }}
          >
            取消
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={applyAlias}
            sx={{ borderRadius: 999, fontSize: 12 }}
          >
            保存
          </Button>
        </Box>
      </Box>
    </Dialog>
  );

  /* —— 宽屏右栏：上面一张常驻的头卡，下面一张可收起的聊天/记事本卡 —— */
  if (column) {
    return (
      <>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            height: "100%",
            width: "100%",
            minHeight: 0,
          }}
        >
          <Box
            data-fd="chathead"
            sx={{
              flexShrink: 0,
              minHeight: 56,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              borderRadius: "18px",
              overflow: "hidden",
              ...glassCard,
              animation: "fdGreetIn .6s cubic-bezier(.16,.9,.3,1) .06s both",
            }}
          >
            {headerNode}
          </Box>

          <Box
            sx={{
              position: "relative",
              flexGrow: 1,
              minHeight: 0,
              display: "flex",
              transform: bodyOpen ? "none" : "translateX(calc(100% + 44px))",
              transition: "transform .42s cubic-bezier(.16,.9,.3,1)",
              pointerEvents: bodyOpen ? "auto" : "none",
            }}
          >
            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
                borderRadius: "20px",
                overflow: "hidden",
                ...glassCard,
                animation: "fdGreetIn .62s cubic-bezier(.16,.9,.3,1) .12s both",
              }}
            >
              {tabsNode}

              {tab === "chat" ? (
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    flexGrow: 1,
                    minHeight: 0,
                  }}
                >
                  {listNode}
                  {inputNode}
                </Box>
              ) : (
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    flexGrow: 1,
                    minHeight: 0,
                  }}
                >
                  <NotePadBody cwd={cwd} />
                </Box>
              )}
            </Box>

            <Box
              sx={{
                position: "absolute",
                left: -24,
                top: "50%",
                marginTop: "-28px",
              }}
            >
              <RailHandle
                side="right"
                title="收起聊天栏"
                onClick={() => onToggleBody?.()}
              />
            </Box>
          </Box>
        </Box>

        {!bodyOpen && (
          <RailTab
            side="right"
            title="展开聊天栏"
            onClick={() => onToggleBody?.()}
          />
        )}
        {aliasDialog}
      </>
    );
  }

  return (
    <>
      <Box
        sx={{
          position: "fixed",
          top: mobile ? 0 : { xs: 8, sm: 12 },
          right: mobile ? 0 : { xs: 10, sm: 18 },
          zIndex: 1245,
        }}
      >
        <Tooltip title="设备聊天">
          <ButtonBase
            onClick={() => (mobile && open ? closeCover() : setOpen(true))}
            aria-label="设备聊天"
            aria-haspopup="dialog"
            sx={{
              flexShrink: 0,
              boxSizing: "border-box",
              width: mobile ? 52 : { xs: 36, sm: 42 },
              height: mobile
                ? "calc(54px + env(safe-area-inset-top))"
                : { xs: 36, sm: 42 },
              paddingTop: mobile ? "env(safe-area-inset-top)" : 0,
              borderRadius: mobile ? "0 0 0 18px" : { xs: "12px", sm: "14px" },
              position: "relative",
              color: "primary.main",
              backgroundColor: (theme) =>
                theme.palette.mode === "dark"
                  ? mobile
                    ? "rgba(15,18,33,0.92)"
                    : "rgba(26,29,48,0.7)"
                  : mobile
                  ? "rgba(255,255,255,0.92)"
                  : "rgba(255,255,255,0.78)",
              border: mobile ? "none" : "1px solid",
              borderColor: (theme) =>
                theme.palette.mode === "dark"
                  ? "rgba(255,255,255,0.09)"
                  : "rgba(255,255,255,0.9)",
              boxShadow: mobile
                ? "0 18px 40px -32px rgba(18,22,45,0.6)"
                : "0 14px 30px -22px rgba(18,22,45,0.7)",
              backdropFilter: mobile ? "blur(18px) saturate(160%)" : "blur(14px)",
              transition: "transform .18s ease",
              "&:hover": { transform: mobile ? "none" : "translateY(-1px)" },
            }}
          >
            {mobile && open ? (
              <CloseIcon sx={{ fontSize: 20 }} />
            ) : (
              <ChatIcon sx={{ fontSize: mobile ? 20 : { xs: 19, sm: 21 } }} />
            )}
            {unread > 0 && (
              <Box
                sx={{
                  position: "absolute",
                  top: mobile ? "calc(env(safe-area-inset-top) + 9px)" : -3,
                  right: mobile ? 9 : -3,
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
      </Box>

      {(open || (mobile && !column)) && (
        <>
          <Box
            onClick={mobile ? closeCover : close}
            sx={{
              position: "fixed",
              inset: mobile ? `${phoneTop} 0 0 0` : 0,
              zIndex: 1240,
              backgroundColor: mobile
                ? "rgba(10,12,24,0.34)"
                : "rgba(10,12,24,0.12)",
              backdropFilter: mobile ? "blur(2px)" : "none",
              opacity: mobile ? (open ? 1 : 0) : 1,
              pointerEvents: open ? "auto" : "none",
              transition: mobile
                ? "opacity .3s cubic-bezier(.16,.9,.3,1)"
                : undefined,
              animation: mobile ? undefined : "fdChatFade .18s ease-out both",
              ...ANIM,
            }}
          />
          <Box
            onTouchStart={mobile ? onCoverTouchStart : undefined}
            onTouchMove={mobile ? onCoverTouchMove : undefined}
            onTouchEnd={mobile ? onCoverTouchEnd : undefined}
            onTouchCancel={mobile ? onCoverTouchEnd : undefined}
            sx={
              mobile
                ? {
                    position: "fixed",
                    top: phoneTop,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 1250,
                    display: "flex",
                    flexDirection: "column",
                    boxSizing: "border-box",
                    paddingBottom: "env(safe-area-inset-bottom)",
                    borderTopLeftRadius: "20px",
                    overflow: "hidden",
                    backgroundColor: (theme) =>
                      theme.palette.mode === "dark"
                        ? "rgba(13,16,30,0.985)"
                        : "rgba(252,252,255,0.99)",
                    boxShadow: "-26px 0 60px -42px rgba(18,22,45,0.95)",
                    backdropFilter: "blur(24px) saturate(160%)",
                    transform: open
                      ? `translateX(${dragX}px)`
                      : "translateX(100%)",
                    transition: dragging
                      ? "none"
                      : `transform .36s cubic-bezier(.16,.9,.3,1), visibility 0s linear ${
                          open ? "0s" : ".36s"
                        }`,
                    visibility: open ? "visible" : "hidden",
                    pointerEvents: open ? "auto" : "none",
                  }
                : {
                    position: "fixed",
                    top: panelTop,
                    right: edge,
                    width: panelW,
                    zIndex: 1250,
                    display: "flex",
                    flexDirection: "column",
                    maxHeight: panelMaxH,
                    borderRadius: "18px",
                    overflow: "hidden",
                    transformOrigin: "top right",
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
                  }
            }
          >
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                flexGrow: 1,
                minHeight: 0,
                opacity: mobile && !open ? 0 : 1,
                transform: mobile && !open ? "translateX(22px)" : "none",
                transition: mobile
                  ? "opacity .26s ease, transform .36s cubic-bezier(.16,.9,.3,1)"
                  : undefined,
              }}
            >
              {headerNode}
              {mobile && tabsNode}
              {mobile && tab === "note" ? (
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    flexGrow: 1,
                    minHeight: 0,
                    padding: "0 4px",
                  }}
                >
                  <NotePadBody cwd={cwd} />
                </Box>
              ) : (
                <>
                  {listNode}
                  {inputNode}
                </>
              )}
            </Box>

            {/* 电脑端左下角的缩放把手：往左拉变宽，往下拉变高 */}
            {!mobile && (
              <Box
                onPointerDown={onResizeDown}
                onPointerMove={onResizeMove}
                onPointerUp={onResizeUp}
                onPointerCancel={onResizeUp}
                sx={{
                  position: "absolute",
                  left: 0,
                  bottom: 0,
                  width: 18,
                  height: 18,
                  display: "grid",
                  placeItems: "center",
                  touchAction: "none",
                  color: "text.secondary",
                  opacity: 0.55,
                  "&::before": {
                    content: '""',
                    width: 8,
                    height: 8,
                    borderLeft: "2px solid currentColor",
                    borderBottom: "2px solid currentColor",
                    borderRadius: "0 0 0 3px",
                  },
                  "&:hover": { opacity: 1 },
                }}
              />
            )}
          </Box>
        </>
      )}
      {aliasDialog}
    </>
  );
}
