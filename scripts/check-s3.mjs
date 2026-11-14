import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import {
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from "@aws-sdk/client-s3";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const required = [
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  console.error(`Isi environment berikut di .env.local: ${missing.join(", ")}`);
  process.exit(1);
}

let endpoint;
try {
  endpoint = new URL(process.env.S3_ENDPOINT);
  assert(
    endpoint.protocol === "https:" &&
      !endpoint.username &&
      !endpoint.password &&
      !endpoint.search &&
      !endpoint.hash,
  );
  assert(
    endpoint.pathname === "/",
    "Gunakan endpoint layanan, tanpa nama bucket di path.",
  );
} catch {
  console.error(
    "S3_ENDPOINT harus berupa URL HTTPS layanan S3, tanpa kredensial, path bucket, atau query.",
  );
  process.exit(1);
}

const pathStyle = process.env.S3_FORCE_PATH_STYLE ?? "false";
if (!["true", "false"].includes(pathStyle)) {
  console.error("S3_FORCE_PATH_STYLE harus true atau false.");
  process.exit(1);
}

const bucket = process.env.S3_BUCKET.trim();
const client = new S3Client({
  endpoint: endpoint.href,
  region: process.env.S3_REGION?.trim() || "us-east-1",
  forcePathStyle: pathStyle === "true",
  maxAttempts: 1,
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID.trim(),
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY.trim(),
  },
});

let failures = 0;
async function check(label, operation) {
  try {
    const result = await operation();
    console.log(`PASS ${label}: ${result}`);
  } catch (error) {
    failures++;
    // Jangan cetak objek error SDK: bisa memuat detail request bertanda tangan.
    const code = String(error?.name || "UnknownError").replace(
      /[^a-zA-Z0-9_]/g,
      "",
    );
    const status =
      Number(error?.$metadata?.httpStatusCode) || "tidak ada respons";
    console.error(`FAIL ${label}: ${code}, HTTP ${status}`);
  }
}

const send = (command) =>
  client.send(command, { abortSignal: AbortSignal.timeout(15000) });

console.log(`Tes S3 baca saja — endpoint ${endpoint.origin}, bucket ${bucket}`);
try {
  await check("HeadBucket", async () => {
    const response = await send(new HeadBucketCommand({ Bucket: bucket }));
    assert.equal(response.$metadata.httpStatusCode, 200);
    return "bucket dapat diakses";
  });

  let sample;
  await check("ListObjectsV2", async () => {
    const response = await send(
      new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 5 }),
    );
    assert.equal(response.$metadata.httpStatusCode, 200);
    const objects = response.Contents || [];
    sample = objects.find((object) => object.Key && object.Size > 0);
    return `${objects.length} objek di halaman pertama${response.IsTruncated ? "; masih ada halaman berikutnya" : ""}`;
  });

  if (sample) {
    await check("HeadObject", async () => {
      const response = await send(
        new HeadObjectCommand({ Bucket: bucket, Key: sample.Key }),
      );
      assert.equal(response.$metadata.httpStatusCode, 200);
      return "metadata satu objek dapat dibaca";
    });
    await check("GetObject", async () => {
      const response = await send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: sample.Key,
          Range: "bytes=0-1023",
        }),
      );
      if (
        !response.Body ||
        response.ContentLength === undefined ||
        response.ContentLength > 1024
      ) {
        response.Body?.destroy?.();
        throw new Error("RangeNotBounded");
      }
      const bytes = await response.Body.transformToByteArray();
      assert(bytes.length > 0 && bytes.length <= 1024);
      return `${bytes.length} byte terbaca; isi dan nama objek tidak dicetak`;
    });
  } else {
    console.log(
      "SKIP HeadObject/GetObject: halaman pertama tidak berisi objek dengan data.",
    );
  }
} finally {
  client.destroy();
}

console.log("Tidak ada upload, penghapusan, atau perubahan izin bucket.");
process.exitCode = failures ? 1 : 0;
