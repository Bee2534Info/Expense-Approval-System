import { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { DevRoleSwitcher } from "../dev-role-switcher";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { LogOut, Bell } from "lucide-react";
import { type ExtendedUser } from "@/hooks/use-users";

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const extUser = user as ExtendedUser;

  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "4rem",
  } as React.CSSProperties;

  return (
    <SidebarProvider style={style}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="h-16 flex items-center justify-between px-4 lg:px-8 border-b border-border/40 bg-card/50 backdrop-blur-sm sticky top-0 z-40">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="-ml-2" />
              <div className="hidden sm:block">
                <h1 className="font-display font-bold text-lg text-foreground">SpendFlow</h1>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <DevRoleSwitcher />
              
              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground relative">
                <Bell className="w-5 h-5" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-destructive rounded-full" />
              </Button>

              <div className="h-8 w-px bg-border mx-1" />
              
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-end hidden sm:flex">
                  <span className="text-sm font-medium leading-none">{extUser?.firstName || 'User'}</span>
                  <span className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">{extUser?.role || 'REQUESTER'}</span>
                </div>
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm">
                  {extUser?.firstName?.[0] || 'U'}
                </div>
                <Button variant="ghost" size="icon" onClick={() => logout()} title="Logout">
                  <LogOut className="w-4 h-4 text-muted-foreground" />
                </Button>
              </div>
            </div>
          </header>
          
          <main className="flex-1 overflow-auto p-4 lg:p-8">
            <div className="max-w-7xl mx-auto w-full">
              {children}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
