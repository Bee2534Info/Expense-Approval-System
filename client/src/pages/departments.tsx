import { useState } from "react";
import { useDepartments, useCreateDepartment, useSetDepartmentBudget } from "@/hooks/use-departments";
import { useUsers } from "@/hooks/use-users";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Plus, Wallet, Building2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}

export default function DepartmentsPage() {
  const { data: departments, isLoading } = useDepartments();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [budgetDialogDept, setBudgetDialogDept] = useState<any>(null);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-display font-bold tracking-tight">Departments</h2>
          <p className="text-muted-foreground mt-1">Manage organizational structure and budgets.</p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Add Department
        </Button>
      </div>

      <Card className="shadow-sm border-border/50">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Approver</TableHead>
              <TableHead className="text-right">Allocated Budget</TableHead>
              <TableHead className="text-right">Utilized</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments?.map((dept) => {
              const allocated = dept.budget?.allocatedAmount ? Number(dept.budget.allocatedAmount) : 0;
              const utilized = dept.utilized || 0;
              const utilizationPct = allocated > 0 ? (utilized / allocated) * 100 : 0;
              
              return (
                <TableRow key={dept.id}>
                  <TableCell className="font-medium flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    {dept.name}
                  </TableCell>
                  <TableCell><span className="bg-slate-100 px-2 py-1 rounded text-xs font-mono">{dept.code || 'N/A'}</span></TableCell>
                  <TableCell>{dept.approver ? `${dept.approver.firstName} ${dept.approver.lastName}` : 'Unassigned'}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(allocated)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end gap-1">
                      <span>{formatCurrency(utilized)}</span>
                      {allocated > 0 && (
                        <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className={`h-full ${utilizationPct > 90 ? 'bg-red-500' : utilizationPct > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`} 
                            style={{ width: `${Math.min(utilizationPct, 100)}%` }} 
                          />
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setBudgetDialogDept(dept)}>
                      <Wallet className="w-4 h-4 mr-2" /> Set Budget
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>

      <CreateDeptDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />
      {budgetDialogDept && (
        <SetBudgetDialog 
          department={budgetDialogDept} 
          open={!!budgetDialogDept} 
          onOpenChange={(open) => !open && setBudgetDialogDept(null)} 
        />
      )}
    </div>
  );
}

function CreateDeptDialog({ open, onOpenChange }: { open: boolean, onOpenChange: (o: boolean) => void }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const { mutate: create, isPending } = useCreateDepartment();
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    create({ name, code }, {
      onSuccess: () => {
        toast({ title: "Department created" });
        setName(""); setCode("");
        onOpenChange(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Department</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Department Name</Label>
            <Input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Engineering" />
          </div>
          <div className="space-y-2">
            <Label>Short Code</Label>
            <Input value={code} onChange={e => setCode(e.target.value)} placeholder="e.g. ENG" className="uppercase" />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>Create</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SetBudgetDialog({ department, open, onOpenChange }: { department: any, open: boolean, onOpenChange: (o: boolean) => void }) {
  const [amount, setAmount] = useState(department.budget?.allocatedAmount || "");
  const [reason, setReason] = useState("Annual Allocation");
  const { mutate: setBudget, isPending } = useSetDepartmentBudget();
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBudget({
      id: department.id,
      data: { allocatedAmount: Number(amount), periodType: 'MONTHLY', reason }
    }, {
      onSuccess: () => {
        toast({ title: "Budget updated" });
        onOpenChange(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set Budget: {department.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Allocated Amount (USD)</Label>
            <Input type="number" required value={amount} onChange={e => setAmount(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Reason / Note</Label>
            <Input required value={reason} onChange={e => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isPending}>Save Budget</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
