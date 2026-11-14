import "server-only";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { unstable_cache } from "next/cache";
import { categories, type Pin, type PinRepository } from "../domain/pin";
import { getS3Connection } from "./s3-connection";
import { imageContentType, s3ImageToPin } from "./s3-image";

export const s3PinRepository: PinRepository = {
  async findAll() {
    const { client, bucket, prefix } = getS3Connection();
    return unstable_cache(
      async () => {
        const pins: Pin[] = [];
        let token: string | undefined;
        do {
          const page = await client.send(
            new ListObjectsV2Command({
              Bucket: bucket,
              Prefix: prefix,
              MaxKeys: 1000,
              ContinuationToken: token,
            }),
            { abortSignal: AbortSignal.timeout(15000) },
          );
          for (const object of page.Contents || []) {
            if (object.Key && object.Size && imageContentType(object.Key)) {
              pins.push(s3ImageToPin(object.Key, object.LastModified));
            }
          }
          const next = page.IsTruncated
            ? page.NextContinuationToken
            : undefined;
          if (page.IsTruncated && (!next || next === token)) {
            throw new Error(
              "S3 tidak mengembalikan token halaman berikutnya yang valid.",
            );
          }
          token = next;
        } while (token);
        return pins;
      },
      [
        "s3-gallery",
        process.env.S3_ENDPOINT || "",
        bucket,
        prefix,
        categories.join("|"),
      ],
      { revalidate: 60 },
    )();
  },
};

export async function findS3Image(id: string) {
  const pins = await s3PinRepository.findAll();
  const pin = pins.find((item) => item.id === id);
  if (!pin) return null;
  return {
    pin,
    key: Buffer.from(pin.id.slice(3), "base64url").toString("utf8"),
  };
}
