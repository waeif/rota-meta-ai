import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";

export type Stat = {
  label: string;
  value: number;
  hint: string;
  icon: IconName;
};

export function StatCard({ stat }: { stat: Stat }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">{stat.label}</p>
        <Icon name={stat.icon} className="size-4 shrink-0 text-accent" />
      </div>
      <p className="mt-4 font-display text-4xl font-medium text-ink tabular-nums">
        {stat.value.toLocaleString("tr-TR")}
      </p>
      <p className="mt-1 text-xs text-muted">{stat.hint}</p>
    </Card>
  );
}
