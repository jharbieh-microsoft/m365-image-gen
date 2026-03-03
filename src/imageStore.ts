import { randomUUID } from "crypto";

type StoredImage = {
  buffer: Buffer;
  createdAt: number;
};

const IMAGE_TTL_MS = 1000 * 60 * 30;
const imageStore = new Map<string, StoredImage>();

const cleanupExpiredImages = () => {
  const now = Date.now();
  for (const [id, image] of imageStore.entries()) {
    if (now - image.createdAt > IMAGE_TTL_MS) {
      imageStore.delete(id);
    }
  }
};

export const saveGeneratedImage = (base64Png: string) => {
  cleanupExpiredImages();

  const id = randomUUID();
  imageStore.set(id, {
    buffer: Buffer.from(base64Png, "base64"),
    createdAt: Date.now(),
  });

  return id;
};

export const getGeneratedImage = (id: string) => {
  cleanupExpiredImages();
  return imageStore.get(id)?.buffer;
};
