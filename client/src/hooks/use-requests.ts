import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type CreateExpenseRequest, type ExpenseRequestWithDetails } from "@shared/routes";

export function useRequests(filters?: { departmentId?: number; status?: string; mine?: boolean }) {
  return useQuery({
    queryKey: [api.requests.list.path, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.departmentId) params.append("departmentId", filters.departmentId.toString());
      if (filters?.status) params.append("status", filters.status);
      if (filters?.mine) params.append("mine", "true");
      
      const url = `${api.requests.list.path}?${params.toString()}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch requests");
      return await res.json() as ExpenseRequestWithDetails[];
    },
  });
}

export function useCreateRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateExpenseRequest) => {
      const res = await fetch(api.requests.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create request");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.stats.orgDashboard.path] });
    },
  });
}

export function useApproveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, comment }: { id: number; comment?: string }) => {
      const url = buildUrl(api.requests.approve.path, { id });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to approve request");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.stats.orgDashboard.path] });
      queryClient.invalidateQueries({ queryKey: [api.departments.list.path] });
    },
  });
}

export function useDeclineRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, comment }: { id: number; comment: string }) => {
      const url = buildUrl(api.requests.decline.path, { id });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to decline request");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
    },
  });
}
