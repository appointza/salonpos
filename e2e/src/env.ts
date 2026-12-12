import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env") });

export const e2eRoot = root;
export const repoRoot = path.resolve(root, "..");
export const authFile = path.join(root, ".auth/admin.json");
export const registryFile = path.join(root, ".auth/created.jsonl");

export function baseURL() {
  return process.env.BASE_URL || "http://localhost:8080";
}

export function requireAdmin() {
  const mobile = (process.env.E2E_ADMIN_MOBILE || "").trim();
  const password = process.env.E2E_ADMIN_PASSWORD || "";
  if (!mobile || !password) {
    throw new Error(
      "Set E2E_ADMIN_MOBILE and E2E_ADMIN_PASSWORD (see e2e/.env.example). Credentials are never committed.",
    );
  }
  return { mobile, password };
}
