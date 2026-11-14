import "server-only";
import { S3Client } from "@aws-sdk/client-s3";

let connection:
  { client: S3Client; bucket: string; prefix: string } | undefined;

export function getS3Connection() {
  if (connection) return connection;
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Konfigurasi S3 belum lengkap. Periksa .env.local pada server.",
    );
  }
  const url = new URL(endpoint);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "Endpoint S3 harus berupa URL HTTPS layanan tanpa path atau kredensial.",
    );
  }
  const pathStyle = process.env.S3_FORCE_PATH_STYLE ?? "false";
  if (pathStyle !== "true" && pathStyle !== "false") {
    throw new Error("S3_FORCE_PATH_STYLE harus true atau false.");
  }
  connection = {
    bucket,
    prefix: process.env.S3_PREFIX || "",
    client: new S3Client({
      endpoint: url.href,
      region: process.env.S3_REGION || "us-east-1",
      forcePathStyle: pathStyle === "true",
      // Nevaobjects menolak signature GET saat SDK menambahkan checksum opsional.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      maxAttempts: 2,
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
  return connection;
}
