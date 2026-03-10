import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { User } from "@shared/models/auth";

// Extended user type matching backend additions
export type ExtendedUser = User & { role?: string; departmentId?: number | null };

export function useUsers() {
  return useQuery({
    queryKey: [api.auth.users.path],
    queryFn: async () => {
      const res = await fetch(api.auth.users.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return await res.json() as ExtendedUser[];
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { role?: string; departmentId?: number | null; status?: string } }) => {
      const url = buildUrl(api.auth.updateUser.path, { id });
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update user");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.users.path] });
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const url = buildUrl(api.auth.deleteUser.path, { id });
      const res = await fetch(url, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to delete user");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.users.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/users/pending"] });
    },
  });
}
