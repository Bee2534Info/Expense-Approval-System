import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useUpdateUser, type ExtendedUser } from "@/hooks/use-users";
import { useDepartments } from "@/hooks/use-departments";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader2, Settings2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export function DevRoleSwitcher() {
  const { user } = useAuth();
  const { mutate: updateUser, isPending } = useUpdateUser();
  const { data: departments } = useDepartments();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);

  const currentUser = user as ExtendedUser | null;

  if (!currentUser) return null;

  const handleRoleChange = (role: string) => {
    updateUser(
      { id: currentUser.id, data: { role } },
      { 
        onSuccess: () => {
          toast({ title: "Role updated", description: `You are now a ${role}` });
        }
      }
    );
  };

  const handleDeptChange = (deptId: string) => {
    const val = deptId === "none" ? null : parseInt(deptId, 10);
    updateUser(
      { id: currentUser.id, data: { departmentId: val } },
      { 
        onSuccess: () => {
          toast({ title: "Department updated" });
        }
      }
    );
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-2 bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100">
          <Settings2 className="w-4 h-4" />
          <span className="hidden sm:inline">Dev Tools</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-4" align="end">
        <div className="space-y-4">
          <h4 className="font-semibold text-sm">Testing Overrides</h4>
          <p className="text-xs text-muted-foreground">Change your role/department to test different views.</p>
          
          <div className="space-y-2">
            <Label className="text-xs">Role</Label>
            <Select 
              value={currentUser.role || "REQUESTER"} 
              onValueChange={handleRoleChange}
              disabled={isPending}
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                <SelectItem value="APPROVER">Approver</SelectItem>
                <SelectItem value="REQUESTER">Requester</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Department</Label>
            <Select 
              value={currentUser.departmentId?.toString() || "none"} 
              onValueChange={handleDeptChange}
              disabled={isPending}
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue placeholder="Select Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {departments?.map(d => (
                  <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isPending && (
            <div className="flex items-center text-xs text-muted-foreground">
              <Loader2 className="w-3 h-3 mr-2 animate-spin" /> Updating...
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
