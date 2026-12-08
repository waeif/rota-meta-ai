import Image from "next/image";
import { cn } from "@/lib/cn";

type LogoProps = {
  className?: string;
  nameClassName?: string;
};

export function Logo({ className, nameClassName }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <Image
        src="/bartin-universitesi-logo-renkli.jpg"
        alt="Bartın Üniversitesi logosu"
        width={96}
        height={102}
        priority
        className="h-10 w-auto shrink-0 rounded-full mix-blend-multiply"
      />
      <span className={cn("block text-sm font-semibold leading-tight tracking-tight text-ink", nameClassName)}>
        Rota Meta AI
      </span>
    </div>
  );
}
