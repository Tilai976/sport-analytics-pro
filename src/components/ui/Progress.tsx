import { cn } from "../../lib/utils";

interface ProgressProps {
  value: number;
  max?: number;
  className?: string;
  color?: string;
}

function Progress({ value, max = 100, className, color }: ProgressProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={cn("relative h-4 w-full overflow-hidden rounded-full bg-secondary", className)}>
      <div className={cn("h-full transition-all", color || "bg-primary")} style={{ width: `${percentage}%` }} />
    </div>
  );
}

export { Progress };
