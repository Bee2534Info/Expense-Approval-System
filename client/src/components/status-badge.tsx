import { Badge } from "@/components/ui/badge";

export function StatusBadge({ status }: { status: string }) {
  let variant: "default" | "secondary" | "destructive" | "outline" = "default";
  let className = "";

  switch (status.toUpperCase()) {
    case "APPROVED":
    case "ACTIVE":
      variant = "default";
      className = "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 border-emerald-200";
      break;
    case "PENDING":
    case "SUBMITTED":
      variant = "secondary";
      className = "bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 border-amber-200";
      break;
    case "DECLINED":
    case "CANCELLED":
    case "STOPPED":
      variant = "destructive";
      className = "bg-red-500/10 text-red-700 hover:bg-red-500/20 border-red-200";
      break;
    case "DRAFT":
    case "PAUSED":
      variant = "outline";
      className = "bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200";
      break;
    default:
      variant = "secondary";
  }

  return (
    <Badge variant={variant} className={`font-medium ${className}`}>
      {status}
    </Badge>
  );
}
