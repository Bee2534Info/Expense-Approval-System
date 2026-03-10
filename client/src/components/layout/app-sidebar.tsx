import { useLocation } from "wouter";
import { LayoutDashboard, Receipt, Building2, Users, FileBarChart2, Activity } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/use-auth";
import { type ExtendedUser } from "@/hooks/use-users";

export function AppSidebar() {
  const [location, setLocation] = useLocation();
  const { user } = useAuth();
  const role = (user as ExtendedUser)?.role || "REQUESTER";

  const navItems = [
    { title: "Dashboard", icon: LayoutDashboard, url: "/", roles: ["SUPER_ADMIN", "APPROVER", "REQUESTER"] },
    { title: "My Requests", icon: Receipt, url: "/requests", roles: ["REQUESTER", "APPROVER"] },
    { title: "Team Approvals", icon: FileBarChart2, url: "/approvals", roles: ["APPROVER"] },
    { title: "Departments", icon: Building2, url: "/departments", roles: ["SUPER_ADMIN"] },
    { title: "Users & Roles", icon: Users, url: "/users", roles: ["SUPER_ADMIN"] },
    { title: "Audit Logs", icon: Activity, url: "/audit-logs", roles: ["SUPER_ADMIN"] },
  ];

  const visibleItems = navItems.filter(item => item.roles.includes(role));

  return (
    <Sidebar className="border-r border-border/50">
      <SidebarContent>
        <div className="p-6 pb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20 mb-6">
            <Receipt className="w-6 h-6 text-white" />
          </div>
          <SidebarGroupLabel className="px-0 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Main Menu
          </SidebarGroupLabel>
        </div>
        
        <SidebarGroup className="pt-0">
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleItems.map((item) => {
                const isActive = location === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton 
                      isActive={isActive}
                      onClick={() => setLocation(item.url)}
                      tooltip={item.title}
                      className={`
                        font-medium transition-all duration-200
                        ${isActive 
                          ? "bg-accent/10 text-accent font-semibold" 
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary"}
                      `}
                    >
                      <item.icon className={`w-5 h-5 mr-3 ${isActive ? "text-accent" : ""}`} />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
