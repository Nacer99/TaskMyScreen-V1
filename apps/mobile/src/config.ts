/**
 * Backend base URL, e.g. https://<cloud-run-host>/api — provided per
 * environment (EAS env / .env), never hardcoded, so the same app binary
 * logic works for staging and production.
 */
export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export const MONTHLY_LIMIT = 20;
