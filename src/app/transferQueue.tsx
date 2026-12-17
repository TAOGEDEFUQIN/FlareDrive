import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  abortMultipartUpload,
  isPausedError,
  processTransferTask,
  SaveFileHandle,
  UploadSession,
} from "./transfer";

export interface TransferTask {
  id: string;
  type: "upload" | "download";
  status: "pending" | "in-progress" | "paused" | "completed" | "failed" | "canceled";
  remoteKey: string;
  file?: File;
  handle?: SaveFileHandle;
  name: string;
  loaded: number;
  total: number;
  error?: any;
}

interface TransferActions {
  pause: (id: string) => void;
  resume: (id: string) => void;
  cancel: (id: string) => void;
  /** 重试失败的任务（失败的任务也可以直接继续） */
  retry: (id: string) => void;
  clearFinished: () => void;
}

const TransferQueueContext = createContext<TransferTask[]>([]);
const SetTransferQueueContext = createContext<
  React.Dispatch<React.SetStateAction<TransferTask[]>>
>(() => {});
const TransferActionsContext = createContext<TransferActions>({
  pause: () => {},
  resume: () => {},
  cancel: () => {},
  retry: () => {},
  clearFinished: () => {},
});

export function useTransferQueue() {
  return useContext(TransferQueueContext);
}

export function useTransferActions() {
  return useContext(TransferActionsContext);
}

let taskSeq = 0;

export function useUploadEnqueue() {
  const setTransferTasks = useContext(SetTransferQueueContext);
  return (...requests: { basedir: string; file: File }[]) => {
    const newTasks = requests.map(
      ({ basedir, file }) =>
        ({
          id: `t${Date.now()}-${taskSeq++}`,
          type: "upload",
          status: "pending",
          name: file.name,
          file,
          remoteKey: basedir + file.name,
          loaded: 0,
          total: file.size,
        } as TransferTask)
    );
    setTransferTasks((tasks) => [...tasks, ...newTasks]);
  };
}

export function useDownloadEnqueue() {
  const setTransferTasks = useContext(SetTransferQueueContext);
  return (task: {
    key: string;
    name: string;
    size: number;
    handle: SaveFileHandle;
  }) => {
    setTransferTasks((tasks) => [
      ...tasks,
      {
        id: `d${Date.now()}-${taskSeq++}`,
        type: "download",
        status: "pending",
        name: task.name,
        remoteKey: task.key,
        handle: task.handle,
        loaded: 0,
        total: task.size,
      } as TransferTask,
    ]);
  };
}

export function TransferQueueProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [transferTasks, setTransferTasks] = useState<TransferTask[]>([]);
  const activeTaskId = useRef<string | null>(null);
  // 每个正在跑的任务一个中止器：暂停/取消都通过它掐断在途请求
  const controllers = useRef<Map<string, AbortController>>(new Map());
  // 分片上传的中途状态（uploadId + 已完成分片），用于暂停后续传
  const sessions = useRef<Map<string, UploadSession>>(new Map());
  const tasksRef = useRef<TransferTask[]>([]);
  tasksRef.current = transferTasks;

  const patchTask = (id: string, props: Partial<TransferTask>) =>
    setTransferTasks((tasks) =>
      tasks.map((task) => (task.id === id ? { ...task, ...props } : task))
    );

  const wake = () => setTransferTasks((tasks) => [...tasks]);

  const abortRemote = (task: TransferTask) => {
    const session = sessions.current.get(task.id);
    if (session) {
      void abortMultipartUpload(task.remoteKey, session.uploadId);
      sessions.current.delete(task.id);
    }
  };

  const pause = (id: string) => {
    const task = tasksRef.current.find((item) => item.id === id);
    if (!task) return;
    if (!["pending", "in-progress"].includes(task.status)) return;
    controllers.current.get(id)?.abort();
    patchTask(id, { status: "paused" });
  };

  const resume = (id: string) => {
    const task = tasksRef.current.find((item) => item.id === id);
    if (!task) return;
    if (!["paused", "failed"].includes(task.status)) return;
    patchTask(id, { status: "pending", error: undefined });
  };

  const cancel = (id: string) => {
    const task = tasksRef.current.find((item) => item.id === id);
    if (!task) return;
    if (["completed", "canceled"].includes(task.status)) return;
    controllers.current.get(id)?.abort();
    abortRemote(task);
    patchTask(id, { status: "canceled", error: undefined });
  };

  const retry = resume;

  const clearFinished = () => {
    setTransferTasks((tasks) =>
      tasks.filter(
        (task) => !["completed", "failed", "canceled"].includes(task.status)
      )
    );
  };

  useEffect(() => {
    if (activeTaskId.current) return;
    const next = transferTasks.find((task) => task.status === "pending");
    if (!next) return;

    const taskId = next.id;
    activeTaskId.current = taskId;
    const controller = new AbortController();
    controllers.current.set(taskId, controller);
    // 按 id 做纯函数式更新，避免依赖对象引用（StrictMode 下 updater 可能被调用两次）
    const patch = (props: Partial<TransferTask>) => patchTask(taskId, props);

    patch({ status: "in-progress" });
    const alreadyLoaded = next.loaded;

    processTransferTask({
      task: next,
      onTaskProgress: ({ loaded }) => patch({ loaded }),
      signal: controller.signal,
      session: sessions.current.get(taskId),
      onSession: (session) => sessions.current.set(taskId, session),
      floorLoaded: next.loaded,
    })
      .then(() => {
        sessions.current.delete(taskId);
        patch({ status: "completed", loaded: next.total });
      })
      .catch((error) => {
        // 取消后不再覆盖状态；暂停则保留已经传完的部分
        const current = tasksRef.current.find((item) => item.id === taskId);
        if (current?.status === "canceled") return;
        if (isPausedError(error) || controller.signal.aborted) {
          if (current?.status !== "paused") return;
          return;
        }
        patch({
          status: "failed",
          loaded: alreadyLoaded,
          error,
        });
      })
      .finally(() => {
        controllers.current.delete(taskId);
        activeTaskId.current = null;
        // 主动触发一次调度，确保队列里的下一个任务继续
        wake();
      });
  }, [transferTasks]);

  return (
    <TransferQueueContext.Provider value={transferTasks}>
      <SetTransferQueueContext.Provider value={setTransferTasks}>
        <TransferActionsContext.Provider
          value={{ pause, resume, cancel, retry, clearFinished }}
        >
          {children}
        </TransferActionsContext.Provider>
      </SetTransferQueueContext.Provider>
    </TransferQueueContext.Provider>
  );
}
