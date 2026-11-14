export type TaskStatus = "pending" | "done";

export type Task = Readonly<{
  id: string;
  title: string;
  status: TaskStatus;
}>;
