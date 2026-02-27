import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";

export interface OrgStats {
  totalBudget: number;
  totalUtilized: number;
  totalPending: number;
  activeDepartments: number;
  recentActivity: any[]; // Adjust based on actual payload
}

export function useOrgStats() {
  return useQuery({
    queryKey: [api.stats.orgDashboard.path],
    queryFn: async () => {
      const res = await fetch(api.stats.orgDashboard.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch org stats");
      return await res.json() as OrgStats;
    },
  });
}
