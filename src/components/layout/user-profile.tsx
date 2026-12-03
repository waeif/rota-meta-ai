import { currentUser } from "@/lib/mock/user";
import { Icon } from "@/components/ui/icon";

export function UserProfile() {
  return (
    <div className="flex items-center gap-3 rounded-lg py-1 pl-1 pr-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sand text-xs font-semibold text-ink">
        {currentUser.initials}
      </span>
      <span className="hidden leading-tight sm:block">
        <span className="block text-sm font-medium text-ink">{currentUser.name}</span>
        <span className="block text-[11px] text-muted">{currentUser.role}</span>
      </span>
      <Icon name="chevron-down" className="hidden size-4 text-muted sm:block" />
    </div>
  );
}
