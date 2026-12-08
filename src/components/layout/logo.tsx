import Image from "next/image";
import { cn } from "@/lib/cn";

type LogoProps = {
  className?: string;
  nameClassName?: string;
  /** Koyu zeminde (rota menüsü) açık renk yazı. */
  tone?: "light" | "dark";
};

export function Logo({ className, nameClassName, tone = "light" }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {/* Logonun beyaz zemini krem rozetle kaynaşır; koyu menüde de aynı rozet görünür. */}
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#F7F4EF] ring-1 ring-[#D9C7B5]">
        <Image
          src="/bartin-universitesi-logo-renkli.jpg"
          alt="Bartın Üniversitesi logosu"
          width={96}
          height={102}
          priority
          className="h-8 w-auto mix-blend-multiply"
        />
      </span>
      <span
        className={cn(
          "block font-display text-[15px] font-semibold leading-tight tracking-tight",
          tone === "dark" ? "text-[#F7F4EF]" : "text-ink",
          nameClassName,
        )}
      >
        Rota Meta AI
      </span>
    </div>
  );
}
