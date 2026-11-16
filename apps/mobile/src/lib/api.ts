import { fetch as expoFetch } from "expo/fetch";
import { File } from "expo-file-system";
import { API_BASE } from "../config";

export type Plan = "free" | "pro" | "lifetime";
export type PriceType = "monthly" | "annual" | "lifetime";
export type GetToken = () => Promise<string | null>;

export const isProPlan = (plan: Plan) => plan === "pro" || plan === "lifetime";

/** Raw shape returned by the backend (same contract the PWA consumes). */
interface ApiTask {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  reminderTime: string;
  isCompleted: boolean;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  dueAt: string;
  completed: boolean;
  createdAt: string;
}

export const mapTask = (t: ApiTask): Task => ({
  id: t.id,
  title: t.title,
  description: t.description,
  imageUrl: t.imageUrl,
  dueAt: t.reminderTime,
  completed: t.isCompleted,
  createdAt: t.createdAt,
});

export interface TaskInput {
  title?: string;
  description?: string;
  dueAt?: string;
  imageUrl?: string;
  completed?: boolean;
}

export const toApiPayload = (i: TaskInput) => ({
  ...(i.title !== undefined ? { title: i.title } : {}),
  ...(i.description !== undefined ? { description: i.description } : {}),
  ...(i.dueAt !== undefined ? { reminderTime: i.dueAt } : {}),
  ...(i.imageUrl !== undefined ? { imageUrl: i.imageUrl } : {}),
  ...(i.completed !== undefined ? { isCompleted: i.completed } : {}),
});

export interface UserProfile {
  id: string;
  email: string;
  plan: Plan;
  monthlyTasksUsed: number;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  opts: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown; getToken: GetToken },
): Promise<T> {
  if (!API_BASE) throw new ApiError(0, "App is missing EXPO_PUBLIC_API_BASE_URL.", "CONFIG");
  const token = await opts.getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: opts.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Network error. Check your connection and try again.", "NETWORK");
  }
  if (!res.ok) {
    let payload: { message?: string; code?: string } | undefined;
    try {
      payload = await res.json();
    } catch {
      /* non-JSON body */
    }
    throw new ApiError(res.status, payload?.message ?? res.statusText, payload?.code);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Tasks created from the PWA store imageUrl as "/tms-api/storage/<uid>/<file>"
 * (or the legacy "/api/storage/..."); resolve any of those, or a raw object
 * path, against this app's own API base. Returns null if unrecognised.
 */
export function resolveImageUri(imageUrl: string | null | undefined): string | null {
  if (!imageUrl || !API_BASE) return null;
  const m = imageUrl.match(/\/storage\/(.+)$/);
  if (m) return `${API_BASE}/storage/${m[1]}`;
  if (/^\/[^/]+\/[^/]+$/.test(imageUrl)) return `${API_BASE}/storage${imageUrl}`;
  return null;
}

/** What gets persisted on the task — identical to what the PWA writes. */
export const toStoredImageUrl = (objectPath: string) => `/tms-api/storage${objectPath}`;

export async function uploadImage(
  uri: string,
  getToken: GetToken,
): Promise<{ objectPath: string }> {
  if (!API_BASE) throw new ApiError(0, "App is missing EXPO_PUBLIC_API_BASE_URL.", "CONFIG");
  const token = await getToken();
  const form = new FormData();
  form.append("file", new File(uri));
  let res: Response;
  try {
    res = await expoFetch(`${API_BASE}/storage/upload`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("[uploadImage] Network failure:", error);
    throw new ApiError(0, `Image upload failed: ${detail}`, "NETWORK");
  }
  if (!res.ok) {
    let message = `Upload failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      /* keep generic */
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as { objectPath: string };
}
