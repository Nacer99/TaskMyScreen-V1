import { useAuth } from "@clerk/expo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiRequest, mapTask, toApiPayload,
  type PriceType, type Plan, type Task, type TaskInput, type UserProfile,
} from "./api";

export const keys = {
  tasks: ["tasks", "list"] as const,
  task: (id: string) => ["tasks", "detail", id] as const,
  stats: ["tasks", "stats"] as const,
  profile: ["users", "profile"] as const,
};

function useToken() {
  const { getToken } = useAuth();
  return () => getToken();
}

export interface TaskStats { plan: Plan; monthlyTasksUsed: number; pending: number; completed: number }

/** Newest first — by createdAt, the field already returned by the API. */
export function useTasks() {
  const getToken = useToken();
  return useQuery<Task[]>({
    queryKey: keys.tasks,
    queryFn: async () => {
      const raw = await apiRequest<Parameters<typeof mapTask>[0][]>("/tasks", { getToken });
      return raw.map(mapTask).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    },
  });
}

export function useTask(id: string | undefined) {
  const getToken = useToken();
  return useQuery<Task>({
    queryKey: keys.task(id ?? ""),
    enabled: !!id,
    queryFn: async () => mapTask(await apiRequest(`/tasks/${id}`, { getToken })),
  });
}

export function useProfile() {
  const getToken = useToken();
  return useQuery<UserProfile>({
    queryKey: keys.profile,
    queryFn: () => apiRequest<UserProfile>("/users/profile", { getToken }),
  });
}

export function useStats() {
  const getToken = useToken();
  return useQuery<TaskStats>({
    queryKey: keys.stats,
    queryFn: () => apiRequest<TaskStats>("/tasks/stats", { getToken }),
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["tasks"] });
    qc.invalidateQueries({ queryKey: keys.profile });
  };
}

export function useCreateTask() {
  const getToken = useToken();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (data: Required<Pick<TaskInput, "title" | "dueAt">> & TaskInput) =>
      mapTask(await apiRequest("/tasks", { method: "POST", body: toApiPayload(data), getToken })),
    onSuccess: invalidate,
  });
}

export function useUpdateTask() {
  const getToken = useToken();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (v: { id: string; data: TaskInput }) =>
      mapTask(await apiRequest(`/tasks/${v.id}`, { method: "PATCH", body: toApiPayload(v.data), getToken })),
    onSuccess: invalidate,
  });
}

export function useDeleteTask() {
  const getToken = useToken();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/tasks/${id}`, { method: "DELETE", getToken }),
    onSuccess: invalidate,
  });
}

export function useCheckout() {
  const getToken = useToken();
  return useMutation({
    mutationFn: (priceType: PriceType) =>
      apiRequest<{ url: string | null }>("/billing/checkout", { method: "POST", body: { priceType }, getToken }),
  });
}

/** Server-verified confirmation — the app never marks a user Pro by itself. */
export function useCapture() {
  const getToken = useToken();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (orderId: string) =>
      apiRequest<{ plan: Plan }>("/billing/capture", { method: "POST", body: { orderId }, getToken }),
    onSuccess: invalidate,
  });
}
