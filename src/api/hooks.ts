import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { backend, type Query } from "./backend";
import type {
  Category,
  DailyReport,
  FocusSession,
  Profile,
  StudySession,
  TableName,
  Task,
  Topic,
} from "./types";
import { useAuth } from "../auth/AuthProvider";
import { useToast } from "../components/Toast";

function useRows<T>(table: TableName, q: Query, enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [table, user?.id, q],
    queryFn: () => backend.select<T>(table, q),
    enabled: Boolean(user) && enabled,
  });
}

/** Create / update / delete for one table; refreshes every query on that table. */
export function useTable<T extends { id: string }>(table: TableName) {
  const qc = useQueryClient();
  const toast = useToast();
  const done = () => qc.invalidateQueries({ queryKey: [table] });
  const onError = (e: Error) => toast.error(e.message);
  const create = useMutation({
    mutationFn: (rows: Record<string, unknown>[]) => backend.insert<T>(table, rows),
    onSuccess: done,
    onError,
  });
  // Optimistic: the UI changes instantly, and rolls back if the save fails.
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      backend.update<T>(table, id, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: [table] });
      const snapshot = qc.getQueriesData<T[]>({ queryKey: [table] });
      qc.setQueriesData<T[]>({ queryKey: [table] }, (old) =>
        Array.isArray(old) ? old.map((r) => (r.id === id ? { ...r, ...patch } : r)) : old,
      );
      return { snapshot };
    },
    onError: (e: Error, _v, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      onError(e);
    },
    onSettled: done,
  });
  const remove = useMutation({
    mutationFn: (id: string) => backend.remove(table, id),
    onSuccess: done,
    onError,
  });
  return { create, update, remove };
}

export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["profiles", user?.id],
    queryFn: async () => (await backend.select<Profile>("profiles", { limit: 1 }))[0] ?? null,
    enabled: Boolean(user),
  });
}

export const useCategories = () =>
  useRows<Category>("categories", { order: [{ col: "sort_order" }, { col: "name" }], limit: 100 });

const range = (from: string, to: string): Query["filters"] => [
  ["day", "gte", from],
  ["day", "lte", to],
];

export const useTasks = (from: string, to: string) =>
  useRows<Task>("tasks", { filters: range(from, to), order: [{ col: "day" }, { col: "created_at" }], limit: 2000 });

/** Unfinished tasks from before `day` that were never rescheduled — never hidden. */
export const useOverdueTasks = (day: string) =>
  useRows<Task>("tasks", {
    filters: [["day", "lt", day], ["status", "neq", "completed"], ["carried_to", "is", null]],
    order: [{ col: "day", asc: false }],
    limit: 200,
  });

/** Tasks planned for an earlier day but ticked off today (shown under today's COMPLETED). */
export const useLateCompletedTasks = (day: string) =>
  useRows<Task>("tasks", {
    filters: [["day", "lt", day], ["status", "eq", "completed"], ["completed_at", "gte", new Date(`${day}T00:00:00`).toISOString()]],
    order: [{ col: "completed_at", asc: false }],
    limit: 200,
  });

export const useSessions = (from: string, to: string) =>
  useRows<StudySession>("study_sessions", {
    filters: range(from, to),
    order: [{ col: "day" }, { col: "start_time" }],
    limit: 2000,
  });

export const useFocus = (from: string, to: string) =>
  useRows<FocusSession>("focus_sessions", { filters: range(from, to), order: [{ col: "started_at" }], limit: 2000 });

export const useReports = () =>
  useRows<DailyReport>("daily_reports", { order: [{ col: "day", asc: false }], limit: 400 });

export const useTopics = () =>
  useRows<Topic>("topics", { order: [{ col: "section" }, { col: "sort_order" }, { col: "name" }], limit: 1000 });
