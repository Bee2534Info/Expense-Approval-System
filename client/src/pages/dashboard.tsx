import { useAuth } from "@/hooks/use-auth";
import { type ExtendedUser } from "@/hooks/use-users";
import { useOrgStats } from "@/hooks/use-stats";
import { useDepartments } from "@/hooks/use-departments";
import { useRequests } from "@/hooks/use-requests";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Activity, Building2, Receipt, Clock, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}

export default function Dashboard() {
  const { user } = useAuth();
  const role = (user as ExtendedUser)?.role || "REQUESTER";

  if (role === "SUPER_ADMIN") return <AdminDashboard />;
  if (role === "APPROVER") return <ApproverDashboard />;
  return <RequesterDashboard />;
}

function AdminDashboard() {
  const { data: stats, isLoading } = useOrgStats();
  const { data: departments } = useDepartments();

  // Mock data if API is missing
  const safeStats = stats || {
    totalBudget: 1500000,
    totalUtilized: 845000,
    totalPending: 24,
    activeDepartments: departments?.length || 5
  };

  const chartData = departments?.map(d => ({
    name: d.name,
    Budget: d.budget?.allocatedAmount ? Number(d.budget.allocatedAmount) : 0,
    Utilized: d.utilized || 0
  })) || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-3xl font-display font-bold tracking-tight">Organization Overview</h2>
        <p className="text-muted-foreground mt-2">High-level view of corporate spending and budgets.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard title="Total Budget" value={formatCurrency(safeStats.totalBudget || 0)} icon={DollarSign} trend="+5% from last year" />
        <MetricCard title="Utilized Budget" value={formatCurrency(safeStats.totalUtilized || 0)} icon={Activity} 
          trend={`${Math.round(((safeStats.totalUtilized || 0)/(safeStats.totalBudget || 1))*100)}% of total`} />
        <MetricCard title="Pending Requests" value={(safeStats.totalPending || 0).toString()} icon={Clock} />
        <MetricCard title="Active Departments" value={(safeStats.activeDepartments || 0).toString()} icon={Building2} />
      </div>

      <Card className="shadow-md border-border/50">
        <CardHeader>
          <CardTitle>Department Budget Allocation</CardTitle>
        </CardHeader>
        <CardContent className="h-[400px]">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b'}} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `$${v/1000}k`} tick={{fill: '#64748b'}} />
                <Tooltip cursor={{fill: '#f1f5f9'}} formatter={(value: number) => formatCurrency(value)} />
                <Bar dataKey="Budget" fill="#0f172a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Utilized" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
             <div className="flex h-full items-center justify-center text-muted-foreground">No budget data available</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ApproverDashboard() {
  const { user } = useAuth();
  const deptId = (user as ExtendedUser)?.departmentId;
  const { data: departments } = useDepartments();
  const myDept = departments?.find(d => d.id === deptId);
  const { data: pendingReqs } = useRequests({ departmentId: deptId, status: 'PENDING' });
  const [, setLocation] = useLocation();

  const allocated = myDept?.budget?.allocatedAmount ? Number(myDept.budget.allocatedAmount) : 0;
  const utilized = myDept?.utilized || 0;
  const remaining = allocated - utilized;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h2 className="text-3xl font-display font-bold tracking-tight">{myDept?.name || 'Department'} Dashboard</h2>
        <p className="text-muted-foreground mt-2">Manage approvals and monitor department spend.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <MetricCard title="Budget Allocated" value={formatCurrency(allocated)} icon={Building2} />
        <MetricCard title="Budget Remaining" value={formatCurrency(remaining)} icon={DollarSign} 
          trend={`${Math.round((remaining/allocated)*100 || 0)}% remaining`} />
        <MetricCard title="Needs Approval" value={pendingReqs?.length.toString() || "0"} icon={Clock} 
          action={<Button variant="outline" size="sm" onClick={() => setLocation('/approvals')}>View All</Button>}/>
      </div>

      <Card className="shadow-md border-border/50">
        <CardHeader>
          <CardTitle>Recent Action Items</CardTitle>
        </CardHeader>
        <CardContent>
          {pendingReqs && pendingReqs.length > 0 ? (
            <div className="space-y-4">
              {pendingReqs.slice(0, 5).map(req => (
                <div key={req.id} className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-border">
                  <div>
                    <h4 className="font-semibold">{req.title}</h4>
                    <p className="text-sm text-muted-foreground">{req.requester?.firstName} • {format(new Date(req.expenseDate), 'MMM d, yyyy')}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-lg">{formatCurrency(Number(req.amount))}</p>
                    <StatusBadge status={req.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground flex flex-col items-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-3" />
              <p>All caught up! No pending requests.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function RequesterDashboard() {
  const { data: myReqs } = useRequests({ mine: true });
  const [, setLocation] = useLocation();

  const pending = myReqs?.filter(r => r.status === 'PENDING').length || 0;
  const approvedTotal = myReqs?.filter(r => r.status === 'APPROVED').reduce((acc, curr) => acc + Number(curr.amount), 0) || 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold tracking-tight">My Expense Center</h2>
          <p className="text-muted-foreground mt-2">Track and manage your expense requests.</p>
        </div>
        <Button onClick={() => setLocation('/requests')} className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-md">
          <Receipt className="w-4 h-4 mr-2" /> New Request
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <MetricCard title="Total Approved" value={formatCurrency(approvedTotal)} icon={CheckCircle2} />
        <MetricCard title="Pending Requests" value={pending.toString()} icon={Clock} />
      </div>

      <Card className="shadow-md border-border/50">
        <CardHeader>
          <CardTitle>My Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {myReqs && myReqs.length > 0 ? (
            <div className="space-y-4">
              {myReqs.slice(0, 5).map(req => (
                <div key={req.id} className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-slate-50 transition-colors">
                  <div>
                    <h4 className="font-semibold text-foreground">{req.title}</h4>
                    <p className="text-sm text-muted-foreground">{req.category} • {format(new Date(req.submittedAt || Date.now()), 'MMM d, yyyy')}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-foreground mb-1">{formatCurrency(Number(req.amount))}</p>
                    <StatusBadge status={req.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground">
              <Receipt className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p>You haven't submitted any requests yet.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, trend, action }: { title: string, value: string, icon: any, trend?: string, action?: React.ReactNode }) {
  return (
    <Card className="shadow-sm hover:shadow-md transition-shadow duration-300 border-border/50">
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <h3 className="text-3xl font-display font-bold mt-2 tracking-tight">{value}</h3>
            {trend && <p className="text-xs text-emerald-600 font-medium mt-2">{trend}</p>}
          </div>
          <div className="p-3 bg-slate-100 rounded-xl">
            <Icon className="w-6 h-6 text-slate-700" />
          </div>
        </div>
        {action && <div className="mt-4 pt-4 border-t border-border/50">{action}</div>}
      </CardContent>
    </Card>
  );
}
