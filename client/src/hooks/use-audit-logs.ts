import { useQuery } from "@tanstack/react-query";
import type { AuditLog } from "@shared/schema";
import { api } from "@shared/routes";

interface AuditLogsParams {
  action?: string;
  entityType?: string;
  userId?: string;
  limit?: number;
  offset?: number;
}

async function fetchAuditLogs(params?: AuditLogsParams): Promise<AuditLog[]> {
  const queryParams = new URLSearchParams();
  if (params?.action) queryParams.append('action', params.action);
  if (params?.entityType) queryParams.append('entityType', params.entityType);
  if (params?.userId) queryParams.append('userId', params.userId);
  if (params?.limit) queryParams.append('limit', params.limit.toString());
  if (params?.offset) queryParams.append('offset', params.offset.toString());

  const url = `${api.auditLogs.list.path}${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
  const response = await fetch(url, { credentials: "include" });

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export function useAuditLogs(params?: AuditLogsParams) {
  return useQuery<AuditLog[]>({
    queryKey: [api.auditLogs.list.path, params],
    queryFn: () => fetchAuditLogs(params),
    staleTime: 1000 * 60, // 1 minute
  });
}
