import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUsers, useUpdateUser, useDeleteUser } from "@/hooks/use-users";
import { useCreateUser } from "@/hooks/use-create-user";
import { useDepartments } from "@/hooks/use-departments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Plus, Check, X, Clock, UserPlus, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";

const createUserSchema = z.object({
  email: z.string().email("Invalid email"),
  firstName: z.string().min(1, "First name required"),
  lastName: z.string().min(1, "Last name required"),
  role: z.string().default("REQUESTER"),
  departmentId: z.string().optional(),
});

function usePendingUsers() {
  return useQuery<any[]>({
    queryKey: ["/api/users/pending"],
    queryFn: async () => {
      const res = await fetch("/api/users/pending", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });
}

function useApproveUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const res = await fetch(`/api/users/${userId}/approve`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to approve");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
    },
  });
}

function useRejectUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const res = await fetch(`/api/users/${userId}/reject`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to reject");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
    },
  });
}

export default function UsersPage() {
  const { data: users, isLoading } = useUsers();
  const { data: departments } = useDepartments();
  const { data: pendingUsers } = usePendingUsers();
  const { mutate: updateUser } = useUpdateUser();
  const { mutate: createUser, isPending } = useCreateUser();
  const { mutate: approveUser, isPending: isApproving } = useApproveUser();
  const { mutate: rejectUser, isPending: isRejecting } = useRejectUser();
  const { mutate: deleteUser, isPending: isDeleting } = useDeleteUser();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);

  const form = useForm<z.infer<typeof createUserSchema>>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: "",
      firstName: "",
      lastName: "",
      role: "REQUESTER",
      departmentId: "none",
    },
  });

  const onSubmit = (data: z.infer<typeof createUserSchema>) => {
    createUser(
      {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role,
        departmentId: data.role === "SUPER_ADMIN" ? undefined : (data.departmentId && data.departmentId !== "none" ? parseInt(data.departmentId) : undefined),
      },
      {
        onSuccess: () => {
          toast({ title: "User created successfully" });
          form.reset({ departmentId: "none" });
          setShowForm(false);
        },
        onError: (error: any) => {
          toast({ title: "Error", description: error.message, variant: "destructive" });
        },
      }
    );
  };

  const handleRoleChange = (userId: string, role: string) => {
    updateUser({ id: userId, data: { role } }, {
      onSuccess: () => toast({ title: "Role updated" })
    });
  };

  const handleDeptChange = (userId: string, deptIdStr: string) => {
    const deptId = deptIdStr === "none" ? null : parseInt(deptIdStr, 10);
    updateUser({ id: userId, data: { departmentId: deptId } }, {
      onSuccess: () => toast({ title: "Department updated" })
    });
  };

  const handleApprove = (userId: string) => {
    approveUser(userId, {
      onSuccess: () => toast({ title: "User approved" }),
      onError: () => toast({ title: "Failed to approve user", variant: "destructive" }),
    });
  };

  const handleReject = (userId: string) => {
    rejectUser(userId, {
      onSuccess: () => toast({ title: "User rejected" }),
      onError: () => toast({ title: "Failed to reject user", variant: "destructive" }),
    });
  };

  const handleDelete = (userId: string) => {
    deleteUser(userId, {
      onSuccess: () => toast({ title: "User deleted successfully" }),
      onError: (error: any) => toast({ title: "Failed to delete user", description: error.message, variant: "destructive" }),
    });
  };

  const activeUsers = users?.filter(u => u.status === "ACTIVE") || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-3xl font-display font-bold tracking-tight">User Management</h2>
          <p className="text-muted-foreground mt-1">Manage users, approve sign-ups, and assign roles.</p>
        </div>
        <Button 
          onClick={() => setShowForm(!showForm)}
          className="gap-2"
          data-testid="button-add-user"
        >
          <Plus className="w-4 h-4" /> Add User
        </Button>
      </div>

      {showForm && (
        <Card className="shadow-md border-border/50">
          <CardHeader>
            <CardTitle>Create New User</CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input placeholder="user@example.com" {...field} data-testid="input-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John" {...field} data-testid="input-first-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Doe" {...field} data-testid="input-last-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <FormControl>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger data-testid="select-role">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                              <SelectItem value="APPROVER">Approver</SelectItem>
                              <SelectItem value="REQUESTER">Requester</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {form.watch("role") !== "SUPER_ADMIN" && (
                  <FormField
                    control={form.control}
                    name="departmentId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department {form.watch("role") === "APPROVER" ? "" : "(Optional)"}</FormLabel>
                        <FormControl>
                          <Select value={field.value || "none"} onValueChange={field.onChange}>
                            <SelectTrigger data-testid="select-department">
                              <SelectValue placeholder="No department" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No Department</SelectItem>
                              {departments?.map(d => (
                                <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <div className="flex gap-2">
                  <Button type="submit" disabled={isPending} data-testid="button-create-user">
                    {isPending ? "Creating..." : "Create User"}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setShowForm(false)}
                    data-testid="button-cancel"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {pendingUsers && pendingUsers.length > 0 && (
        <Card className="shadow-md border-amber-200 bg-amber-50/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-800">
              <Clock className="w-5 h-5" />
              Pending Approvals ({pendingUsers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingUsers.map((u: any) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs">
                          <UserPlus className="w-4 h-4" />
                        </div>
                        {u.firstName} {u.lastName}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{u.email}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "N/A"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          className="gap-1 bg-green-600 hover:bg-green-700"
                          onClick={() => handleApprove(u.id)}
                          disabled={isApproving || isRejecting}
                          data-testid={`button-approve-user-${u.id}`}
                        >
                          <Check className="w-4 h-4" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="gap-1"
                          onClick={() => handleReject(u.id)}
                          disabled={isApproving || isRejecting}
                          data-testid={`button-reject-user-${u.id}`}
                        >
                          <X className="w-4 h-4" /> Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-sm border-border/50">
        <CardHeader>
          <CardTitle>Active Users ({activeUsers.length})</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Status</TableHead>
              {currentUser?.role === "SUPER_ADMIN" && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {activeUsers.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                      {u.firstName?.[0] || u.email?.[0]?.toUpperCase()}
                    </div>
                    {u.firstName} {u.lastName}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">{u.email}</TableCell>
                <TableCell>
                  <Select value={u.role || "REQUESTER"} onValueChange={(v) => handleRoleChange(u.id, v)}>
                    <SelectTrigger className="w-32 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                      <SelectItem value="APPROVER">Approver</SelectItem>
                      <SelectItem value="REQUESTER">Requester</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  {u.role === "SUPER_ADMIN" ? (
                    <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                      All Departments
                    </Badge>
                  ) : (
                    <Select 
                      value={u.departmentId?.toString() || "none"} 
                      onValueChange={(v) => handleDeptChange(u.id, v)}
                    >
                      <SelectTrigger className="w-48 h-8 text-xs">
                        <SelectValue placeholder="Unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Unassigned</SelectItem>
                        {departments?.map(d => (
                          <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    Active
                  </Badge>
                </TableCell>
                {currentUser?.role === "SUPER_ADMIN" && (
                  <TableCell>
                    {u.id !== currentUser.id ? (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            disabled={isDeleting}
                            data-testid={`button-delete-user-${u.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete User</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete {u.firstName} {u.lastName} ({u.email})? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(u.id)}
                              className="bg-red-600 hover:bg-red-700"
                              data-testid="button-confirm-delete"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : (
                      <span className="text-xs text-muted-foreground">You</span>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
