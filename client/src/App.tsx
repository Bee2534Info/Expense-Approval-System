import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { useAuth } from "@/hooks/use-auth";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

import { AppLayout } from "./components/layout/app-layout";
import Login from "./pages/login";
import Register from "./pages/register";
import ForgotPassword from "./pages/forgot-password";
import Dashboard from "./pages/dashboard";
import RequestsPage from "./pages/requests";
import DepartmentsPage from "./pages/departments";
import UsersPage from "./pages/users";
import AuditLogsPage from "./pages/audit-logs";

function ProtectedRoute({ component: Component, roles }: { component: any, roles?: string[] }) {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !user) {
      setLocation("/login");
    }
  }, [user, isLoading, setLocation]);

  if (isLoading) {
    return <div className="h-screen w-full flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  if (!user) return null;

  const userRole = (user as any).role || 'REQUESTER';
  if (roles && !roles.includes(userRole)) {
    return <div className="p-8 text-center"><h2 className="text-2xl font-bold">Unauthorized</h2><p>You don't have access to this page.</p></div>;
  }

  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/forgot-password" component={ForgotPassword} />
      
      <Route path="/">
        {() => <ProtectedRoute component={Dashboard} />}
      </Route>
      
      <Route path="/requests">
        {() => <ProtectedRoute component={RequestsPage} roles={['REQUESTER', 'APPROVER']} />}
      </Route>
      
      <Route path="/approvals">
        {() => <ProtectedRoute component={() => <RequestsPage forApprover={true} />} roles={['APPROVER']} />}
      </Route>

      <Route path="/departments">
        {() => <ProtectedRoute component={DepartmentsPage} roles={['SUPER_ADMIN']} />}
      </Route>
      
      <Route path="/users">
        {() => <ProtectedRoute component={UsersPage} roles={['SUPER_ADMIN']} />}
      </Route>

      <Route path="/audit-logs">
        {() => <ProtectedRoute component={AuditLogsPage} roles={['SUPER_ADMIN']} />}
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
