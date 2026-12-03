import { cn } from "@/lib/cn";

type LogoProps = {
  className?: string;
  nameClassName?: string;
};

export function Logo({ className, nameClassName }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent font-display text-xl font-medium text-white">
        R
      </span>
      <span className={cn("leading-tight", nameClassName)}>
        <span className="block text-sm font-semibold tracking-tight text-ink">Rota Meta AI</span>
        <span className="block text-[11px] text-muted">Kariyer Kulübü Paneli</span>
      </span>
    </div>
  );
}
