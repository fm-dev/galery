import sharp from "sharp";

// Entirely synthetic pixels; no gallery repository, credentials or S3 imports.
export async function GET() {
  const body = await sharp({ create: { width: 600, height: 400, channels: 3, background: "#b2c6a8" } }).png().toBuffer();
  return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/png" } });
}
