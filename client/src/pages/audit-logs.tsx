import { useAuditLogs } from "@/hooks/use-audit-logs";
import { useUsers } from "@/hooks/use-users";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Activity, Calendar, User, Package } from "lucide-react";
import { useState, useMemo } from "react";

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-blue-50 text-blue-700 border-blue-200",
  APPROVE: "bg-green-50 text-green-700 border-green-200",
  DECLINE: "bg-red-50 text-red-700 border-red-200",
  STOP_RECURRING: "bg-orange-50 text-orange-700 border-orange-200",
  UPDATE_BUDGET: "bg-purple-50 text-purple-700 border-purple-200",
};

export default function AuditLogsPage() {
  const { data: logs, isLoading } = useAuditLogs({ limit: 200 });
  const { data: users } = useUsers();
  
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [entityTypeFilter, setEntityTypeFilter] = useState<string>("all");
  const [userFilter, setUserFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredLogs = useMemo(() => {
    if (!logs) return [];

    return logs.filter(log => {
      const matchAction = actionFilter === "all" || log.action === actionFilter;
      const matchEntity = entityTypeFilter === "all" || log.entityType === entityTypeFilter;
      const matchUser = userFilter === "all" || log.userId === userFilter;
      const matchSearch = !searchQuery || 
        JSON.stringify(log.details).toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.userId.toLowerCase().includes(searchQuery.toLowerCase());
      
      return matchAction && matchEntity && matchUser && matchSearch;
    });
  }, [logs, actionFilter, entityTypeFilter, userFilter, searchQuery]);

  const uniqueActions = useMemo(() => {
    if (!logs) return [];
    return [...new Set(logs.map(l => l.action))].sort();
  }, [logs]);

  const uniqueEntityTypes = useMemo(() => {
    if (!logs) return [];
    return [...new Set(logs.map(l => l.entityType))].sort();
  }, [logs]);

  const getActionColor = (action: string) => {
    return ACTION_COLORS[action] || "bg-slate-50 text-slate-700 border-slate-200";
  };

  const getUserName = (userId: string) => {
    const user = users?.find(u => u.id === userId);
    return user ? `${user.firstName} ${user.lastName}` : userId;
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-display font-bold tracking-tight">Audit Logs</h2>
        <p className="text-muted-foreground mt-2">Track all user actions and system events across the organization.</p>
      </div>

      <Card className="shadow-md border-border/50">
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Search</label>
              <Input 
                placeholder="Search by user or details..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="input-search-logs"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Action</label>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger data-testid="select-action-filter">
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {uniqueActions.filter(action => action && action.trim()).map(action => (
                    <SelectItem key={action} value={action}>{action}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Entity Type</label>
              <Select value={entityTypeFilter} onValueChange={setEntityTypeFilter}>
                <SelectTrigger data-testid="select-entity-filter">
                  <SelectValue placeholder="All Entity Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Entity Types</SelectItem>
                  {uniqueEntityTypes.filter(type => type && type.trim()).map(type => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">User</label>
              <Select value={userFilter} onValueChange={setUserFilter}>
                <SelectTrigger data-testid="select-user-filter">
                  <SelectValue placeholder="All Users" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Users</SelectItem>
                  {users?.map(user => {
                    const trimmedId = (user.id || "").trim();
                    if (!trimmedId) return null;
                    return (
                      <SelectItem key={trimmedId} value={trimmedId}>
                        {user.firstName} {user.lastName}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>
          {(actionFilter !== "all" || entityTypeFilter !== "all" || userFilter !== "all" || searchQuery) && (
            <Button 
              variant="outline" 
              onClick={() => {
                setActionFilter("all");
                setEntityTypeFilter("all");
                setUserFilter("all");
                setSearchQuery("");
              }}
              data-testid="button-clear-filters"
            >
              Clear Filters
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-md border-border/50">
        <CardHeader>
          <CardTitle>Activity History</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">{filteredLogs.length} of {logs?.length || 0} events</p>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading audit logs...</div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No audit logs found.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map((log, idx) => (
                <div key={`${log.id}-${idx}`} className="border border-border/50 rounded-lg p-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className={`inline-block px-2.5 py-1 rounded text-sm font-semibold border ${getActionColor(log.action)}`}>
                          {log.action}
                        </span>
                        <span className="inline-block px-2.5 py-1 rounded text-sm bg-slate-100 text-slate-700 border border-slate-200">
                          {log.entityType}
                        </span>
                        {log.entityId && (
                          <span className="text-xs text-muted-foreground">
                            ID: {log.entityId}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1 text-sm">
                        <div className="flex items-center gap-2 text-foreground">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{getUserName(log.userId)}</span>
                        </div>
                        {log.details && Object.keys(log.details).length > 0 && (
                          <div className="text-xs text-muted-foreground bg-slate-50 p-2 rounded mt-1">
                            {Object.entries(log.details).map(([key, value]) => (
                              <div key={key}>
                                <span className="font-mono">{key}:</span> {JSON.stringify(value)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                      <Calendar className="w-4 h-4" />
                      {format(new Date(log.createdAt), 'MMM d, yyyy HH:mm')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
