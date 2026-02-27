import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { type ExtendedUser } from "@/hooks/use-users";
import { useRequests, useCreateRequest, useApproveRequest, useDeclineRequest } from "@/hooks/use-requests";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Plus, Check, X, FileText, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";

const formSchema = z.object({
  title: z.string().min(3, "Title is required"),
  category: z.string().min(2, "Category is required"),
  amount: z.coerce.number().min(1, "Amount must be greater than 0"),
  description: z.string().optional(),
  expenseDate: z.string().min(1, "Date is required"),
  isRecurring: z.boolean().default(false),
});

export default function RequestsPage({ forApprover = false }: { forApprover?: boolean }) {
  const { user } = useAuth();
  const extUser = user as ExtendedUser;
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  
  const filters = forApprover 
    ? { departmentId: extUser.departmentId, status: 'PENDING' }
    : { mine: true };
    
  const { data: requests, isLoading } = useRequests(filters);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-display font-bold tracking-tight">
            {forApprover ? "Team Approvals" : "My Requests"}
          </h2>
          <p className="text-muted-foreground mt-1">
            {forApprover ? "Review and action pending requests from your department." : "Manage your expense requests."}
          </p>
        </div>
        {!forApprover && (
          <Button onClick={() => setIsCreateOpen(true)} className="shadow-md">
            <Plus className="w-4 h-4 mr-2" /> New Request
          </Button>
        )}
      </div>

      <Card className="shadow-sm border-border/50 overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50/80">
            <TableRow>
              <TableHead>Title</TableHead>
              {forApprover && <TableHead>Requester</TableHead>}
              <TableHead>Amount</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" /> Loading...
                </TableCell>
              </TableRow>
            ) : requests?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  No requests found.
                </TableCell>
              </TableRow>
            ) : (
              requests?.map((req) => (
                <TableRow key={req.id} className="hover:bg-slate-50/50 transition-colors">
                  <TableCell className="font-medium">
                    {req.title}
                    {req.isRecurring && <span className="ml-2 text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full uppercase tracking-wider">Recurring</span>}
                  </TableCell>
                  {forApprover && <TableCell>{req.requester?.firstName} {req.requester?.lastName}</TableCell>}
                  <TableCell className="font-semibold text-slate-900">${Number(req.amount).toLocaleString()}</TableCell>
                  <TableCell>{format(new Date(req.expenseDate), 'MMM d, yyyy')}</TableCell>
                  <TableCell><StatusBadge status={req.status} /></TableCell>
                  <TableCell className="text-right">
                    {forApprover && req.status === 'PENDING' ? (
                      <Button variant="outline" size="sm" onClick={() => setSelectedRequest(req)}>
                        Review
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => setSelectedRequest(req)}>
                        Details
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <CreateRequestDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />
      {selectedRequest && (
        <RequestDetailsDialog 
          request={selectedRequest} 
          open={!!selectedRequest} 
          onOpenChange={(open) => !open && setSelectedRequest(null)}
          isApprover={forApprover}
        />
      )}
    </div>
  );
}

function CreateRequestDialog({ open, onOpenChange }: { open: boolean, onOpenChange: (o: boolean) => void }) {
  const { user } = useAuth();
  const { mutate: createRequest, isPending } = useCreateRequest();
  const { toast } = useToast();
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", category: "", description: "", isRecurring: false }
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const extUser = user as ExtendedUser;
    if (!extUser.departmentId) {
      toast({ title: "Error", description: "You are not assigned to a department.", variant: "destructive" });
      return;
    }

    createRequest({
      ...values,
      departmentId: extUser.departmentId,
      requesterId: extUser.id,
      expenseDate: new Date(values.expenseDate),
      amount: values.amount.toString()
    } as any, {
      onSuccess: () => {
        toast({ title: "Success", description: "Request submitted successfully." });
        form.reset();
        onOpenChange(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create Expense Request</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input {...form.register("title")} placeholder="e.g. Q3 Marketing Tools" className="focus-visible:ring-primary" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Amount (USD)</Label>
              <Input type="number" step="0.01" {...form.register("amount")} placeholder="0.00" />
            </div>
            <div className="space-y-2">
              <Label>Date of Expense</Label>
              <Input type="date" {...form.register("expenseDate")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <select 
              {...form.register("category")}
              className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Select category...</option>
              <option value="Software">Software & Subscriptions</option>
              <option value="Travel">Travel & Lodging</option>
              <option value="Equipment">Office Equipment</option>
              <option value="Marketing">Marketing & Advertising</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea {...form.register("description")} placeholder="Provide justification..." className="resize-none" />
          </div>
          <div className="flex items-center space-x-2 pt-2">
            <Checkbox id="recurring" onCheckedChange={(c) => form.setValue("isRecurring", !!c)} />
            <Label htmlFor="recurring" className="text-sm font-normal">This is a recurring monthly expense</Label>
          </div>
          
          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Submit Request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RequestDetailsDialog({ request, open, onOpenChange, isApprover }: { request: any, open: boolean, onOpenChange: (o: boolean) => void, isApprover: boolean }) {
  const { mutate: approve, isPending: isApproving } = useApproveRequest();
  const { mutate: decline, isPending: isDeclining } = useDeclineRequest();
  const [comment, setComment] = useState("");
  const { toast } = useToast();

  const handleAction = (action: 'approve' | 'decline') => {
    if (action === 'decline' && !comment) {
      toast({ title: "Comment required", description: "Please provide a reason for declining.", variant: "destructive" });
      return;
    }

    const mutation = action === 'approve' ? approve : decline;
    mutation({ id: request.id, comment }, {
      onSuccess: () => {
        toast({ title: `Request ${action}d` });
        onOpenChange(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center justify-between pr-8">
            <DialogTitle>Expense Details</DialogTitle>
            <StatusBadge status={request.status} />
          </div>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className="p-4 bg-slate-50 rounded-xl border border-border">
            <h3 className="font-semibold text-lg">{request.title}</h3>
            <p className="text-3xl font-display font-bold mt-2 text-slate-900">${Number(request.amount).toLocaleString()}</p>
            <div className="grid grid-cols-2 gap-4 mt-4 text-sm text-muted-foreground">
              <div><strong className="block text-foreground">Category</strong> {request.category}</div>
              <div><strong className="block text-foreground">Date</strong> {format(new Date(request.expenseDate), 'MMM d, yyyy')}</div>
              {request.requester && (
                <div className="col-span-2"><strong className="block text-foreground">Requested By</strong> {request.requester.firstName} {request.requester.lastName}</div>
              )}
            </div>
          </div>
          
          {request.description && (
            <div>
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Description</Label>
              <p className="mt-1 text-sm bg-background p-3 rounded-md border">{request.description}</p>
            </div>
          )}

          {request.approverComment && (
            <div>
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Approver Comment</Label>
              <p className="mt-1 text-sm bg-amber-50 p-3 rounded-md border border-amber-100 text-amber-900">{request.approverComment}</p>
            </div>
          )}

          {isApprover && request.status === 'PENDING' && (
            <div className="space-y-2 pt-4 border-t">
              <Label>Action Comment</Label>
              <Textarea 
                placeholder="Optional for approval, required for decline..." 
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="resize-none"
              />
              <div className="flex gap-2 pt-2">
                <Button 
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white" 
                  onClick={() => handleAction('approve')}
                  disabled={isApproving || isDeclining}
                >
                  <Check className="w-4 h-4 mr-2" /> Approve
                </Button>
                <Button 
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white" 
                  onClick={() => handleAction('decline')}
                  disabled={isApproving || isDeclining}
                >
                  <X className="w-4 h-4 mr-2" /> Decline
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
