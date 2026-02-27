import { useState } from "react";
import { useUsers, useUpdateUser } from "@/hooks/use-users";
import { useDepartments } from "@/hooks/use-departments";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function UsersPage() {
  const { data: users, isLoading } = useUsers();
  const { data: departments } = useDepartments();
  const { mutate: updateUser } = useUpdateUser();
  const { toast } = useToast();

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
      <div>
        <h2 className="text-3xl font-display font-bold tracking-tight">User Management</h2>
        <p className="text-muted-foreground mt-1">Assign roles and map users to departments.</p>
      </div>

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
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
