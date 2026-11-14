import "server-only";
import type { Task } from "../domain/task";
import type { TaskRepository } from "../domain/task-repository";

const tasks: readonly Task[] = [
  {
    id: "task-1",
    title: "Pisahkan aturan bisnis dari framework",
    status: "done",
  },
  {
    id: "task-2",
    title: "Uji use case tanpa server atau database",
    status: "done",
  },
  {
    id: "task-3",
    title: "Ganti repository demo dengan database pilihanmu",
    status: "pending",
  },
];

// shortcut: data contoh hanya dibaca; ganti adapter ini saat membutuhkan penyimpanan permanen.
export const demoTaskRepository: TaskRepository = {
  async findAll() {
    return tasks.map((task) => ({ ...task }));
  },
};
