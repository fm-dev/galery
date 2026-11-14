import { describe, expect, it, vi } from "vitest";
import type { TaskRepository } from "../domain/task-repository";
import { InvalidTaskStatusError, listTasks } from "./list-tasks";

const tasks = [
  { id: "1", title: "Siapkan domain", status: "done" },
  { id: "2", title: "Hubungkan database", status: "pending" },
] as const;

describe("listTasks", () => {
  it("mengembalikan semua task tanpa filter", async () => {
    expect(await listTasks({ findAll: async () => tasks })).toEqual(tasks);
  });

  it.each(["pending", "done"] as const)(
    "memfilter status %s",
    async (status) => {
      const result = await listTasks({ findAll: async () => tasks }, status);
      expect(result).toEqual(tasks.filter((task) => task.status === status));
      expect(tasks).toHaveLength(2);
    },
  );

  it.each(["all", "", "invalid", ["pending", "done"], null, 1])(
    "menolak input status tidak valid: %j",
    async (status) => {
      const findAll = vi.fn(async () => tasks);
      await expect(listTasks({ findAll }, status)).rejects.toBeInstanceOf(
        InvalidTaskStatusError,
      );
      expect(findAll).not.toHaveBeenCalled();
    },
  );

  it("mengembalikan list kosong jika tidak ada task", async () => {
    expect(await listTasks({ findAll: async () => [] }, "pending")).toEqual([]);
  });

  it("meneruskan kegagalan repository agar adapter bisa menangani error", async () => {
    const failure = new Error("Database unavailable");
    const repository: TaskRepository = {
      findAll: async () => {
        throw failure;
      },
    };
    await expect(listTasks(repository)).rejects.toBe(failure);
  });
});
