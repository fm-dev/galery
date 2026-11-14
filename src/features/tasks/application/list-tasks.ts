import type { TaskRepository } from "../domain/task-repository";

export class InvalidTaskStatusError extends Error {
  constructor() {
    super(
      'Status harus "pending" atau "done". Hapus parameter untuk melihat semua task.',
    );
    this.name = "InvalidTaskStatusError";
  }
}

export async function listTasks(repository: TaskRepository, status?: unknown) {
  if (status !== undefined && status !== "pending" && status !== "done") {
    throw new InvalidTaskStatusError();
  }

  const tasks = await repository.findAll();
  return status === undefined
    ? tasks
    : tasks.filter((task) => task.status === status);
}
