import { cleanupCreated } from "./src/registry";

export default async function globalTeardown() {
  await cleanupCreated();
}
