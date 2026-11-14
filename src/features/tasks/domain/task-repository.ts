import type { Task } from "./task";

export interface TaskRepository {
  findAll(): Promise<readonly Task[]>;
}
