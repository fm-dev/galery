import type { PinRepository } from "../domain/pin";

export const listPins = (repository: PinRepository) => repository.findAll();
