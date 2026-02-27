import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Receipt } from "lucide-react";

export default function Login() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -right-1/2 w-full h-full bg-gradient-to-b from-blue-50 to-transparent rounded-full blur-3xl opacity-50" />
        <div className="absolute -bottom-1/2 -left-1/2 w-full h-full bg-gradient-to-t from-slate-100 to-transparent rounded-full blur-3xl opacity-50" />
      </div>

      <Card className="w-full max-w-md relative z-10 shadow-2xl border-slate-200/60 glass-card">
        <CardHeader className="text-center pb-8 pt-10">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 flex items-center justify-center shadow-xl mb-6">
            <Receipt className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-3xl font-display font-bold text-slate-900">SpendFlow</CardTitle>
          <CardDescription className="text-base mt-2">
            Enterprise Expense Management
          </CardDescription>
        </CardHeader>
        <CardContent className="pb-10">
          <Button 
            className="w-full h-12 text-base font-semibold shadow-lg hover:-translate-y-0.5 transition-all duration-300"
            onClick={() => window.location.href = "/api/login"}
          >
            Sign in with Replit
          </Button>
          <p className="text-center text-sm text-slate-500 mt-6">
            Secure authentication powered by Replit Auth
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
