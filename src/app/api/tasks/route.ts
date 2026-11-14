import { getTasks } from "@/composition/tasks";
import { InvalidTaskStatusError } from "@/features/tasks/application/list-tasks";

export async function GET(request: Request) {
  const values = new URL(request.url).searchParams.getAll("status");
  const status = values.length > 1 ? values : values[0];

  try {
    return Response.json({ data: await getTasks(status) });
  } catch (error) {
    if (error instanceof InvalidTaskStatusError) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    console.error("Gagal mengambil tasks", error);
    return Response.json(
      { error: "Gagal mengambil task. Coba lagi nanti." },
      { status: 500 },
    );
  }
}
