import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { processTransferTask, SaveFileHandle } from "./transfer";

export interface TransferTask {
  id: string;
  type: "upload" | "download";
  status: "pending" | "in-progress" | "completed" | "failed";
  remoteKey: string;
  file?: File;
  handle?: SaveFileHandle;
  name: string;
  loaded: number;
  total: number;
  error?: any;
}

const TransferQueueContext = createContext<TransferTask[]>([]);
const SetTransferQueueContext = createContext<
  React.Dispatch<React.SetStateAction<TransferTask[]>>
>(() => {});

export function useTransferQueue() {
  return useContext(TransferQueueContext);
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

  useEffect(() => {
    if (activeTaskId.current) return;
    const next = transferTasks.find((task) => task.status === "pending");
    if (!next) return;

    const taskId = next.id;
    activeTaskId.current = taskId;
    // 按 id 做纯函数式更新，避免依赖对象引用（StrictMode 下 updater 可能被调用两次）
    const patch = (props: Partial<TransferTask>) =>
      setTransferTasks((tasks) =>
        tasks.map((task) => (task.id === taskId ? { ...task, ...props } : task))
      );

    patch({ status: "in-progress" });

    processTransferTask({
      task: next,
      onTaskProgress: ({ loaded }) => patch({ loaded }),
    })
      .then(() => {
        patch({ status: "completed", loaded: next.total });
      })
      .catch((error) => {
        patch({ status: "failed", error });
      })
      .finally(() => {
        activeTaskId.current = null;
        // 主动触发一次调度，确保队列里的下一个任务继续
        setTransferTasks((tasks) => [...tasks]);
      });
  }, [transferTasks]);

  return (
    <TransferQueueContext.Provider value={transferTasks}>
      <SetTransferQueueContext.Provider value={setTransferTasks}>
        {children}
      </SetTransferQueueContext.Provider>
    </TransferQueueContext.Provider>
  );
}
