import type { Task } from "../domain/task";

export function TaskList({ tasks }: { tasks: readonly Task[] }) {
  if (tasks.length === 0) {
    return <p className="empty-state">Belum ada task untuk filter ini.</p>;
  }

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <li key={task.id}>
          <span className={`task-marker ${task.status}`} aria-hidden="true">
            {task.status === "done" ? "✓" : "·"}
          </span>
          <span>{task.title}</span>
          <span className={`badge ${task.status}`}>
            {task.status === "done" ? "Selesai" : "Berikutnya"}
          </span>
        </li>
      ))}
    </ul>
  );
}
