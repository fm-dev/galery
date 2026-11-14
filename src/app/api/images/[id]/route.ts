import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getS3Connection } from "@/features/gallery/infrastructure/s3-connection";
import { findS3Image } from "@/features/gallery/infrastructure/s3-pin-repository";
import { imageContentType } from "@/features/gallery/infrastructure/s3-image";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^s3-[A-Za-z0-9_-]{1,1400}$/.test(id)) {
    return new Response("Gambar tidak ditemukan.", { status: 404 });
  }
  try {
    // Hanya gambar yang terdaftar di galeri boleh dibaca melalui endpoint ini.
    const image = await findS3Image(id);
    if (!image) return new Response("Gambar tidak ditemukan.", { status: 404 });
    const { client, bucket } = getS3Connection();
    const result = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: image.key }),
      {
        abortSignal: AbortSignal.any([
          request.signal,
          AbortSignal.timeout(30000),
        ]),
      },
    );
    if (!result.Body)
      return new Response("Gambar tidak tersedia.", { status: 502 });

    const download = new URL(request.url).searchParams.get("download") === "1";
    const fileName = image.key.split("/").at(-1) || "gambar";
    const headers = new Headers({
      "Content-Type": imageContentType(image.key) || "application/octet-stream",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(fileName).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)}`,
      "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
      "X-Content-Type-Options": "nosniff",
    });
    if (result.ContentLength !== undefined)
      headers.set("Content-Length", String(result.ContentLength));
    if (result.ETag) headers.set("ETag", result.ETag);
    return new Response(result.Body.transformToWebStream(), { headers });
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } })
      .$metadata?.httpStatusCode;
    if (status === 404)
      return new Response("Gambar tidak ditemukan.", { status: 404 });
    console.error("Gagal membaca gambar S3", {
      code: error instanceof Error ? error.name : "UnknownError",
      status,
    });
    return new Response("Gambar belum dapat dimuat. Coba lagi nanti.", {
      status: 502,
    });
  }
}
