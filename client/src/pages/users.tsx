import { useState } from "react";
import { useUsers, useUpdateUser } from "@/hooks/use-users";
import { useCreateUser } from "@/hooks/use-create-user";
import { useDepartments } from "@/hooks/use-departments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Plus } from "lucide-react";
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

export default function UsersPage() {
  const { data: users, isLoading } = useUsers();
  const { data: departments } = useDepartments();
  const { mutate: updateUser } = useUpdateUser();
  const { mutate: createUser, isPending } = useCreateUser();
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
        // Super admins don't get a department assignment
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

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-3xl font-display font-bold tracking-tight">User Management</h2>
          <p className="text-muted-foreground mt-1">Assign roles and map users to departments.</p>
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

      <Card className="shadow-sm border-border/50">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users?.map((u) => (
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
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
