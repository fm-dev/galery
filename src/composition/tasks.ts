import "server-only";
import { listTasks } from "@/features/tasks/application/list-tasks";
import { demoTaskRepository } from "@/features/tasks/infrastructure/demo-task-repository";

// Hanya composition root yang memilih implementasi repository.
export const getTasks = (status?: unknown) =>
  listTasks(demoTaskRepository, status);
