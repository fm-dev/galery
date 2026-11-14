import "server-only";
import { listPins } from "@/features/gallery/application/list-pins";
import { s3PinRepository } from "@/features/gallery/infrastructure/s3-pin-repository";

export const getPins = () => listPins(s3PinRepository);
