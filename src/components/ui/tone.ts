export type Tone = "accent" | "neutral" | "success" | "warning" | "danger" | "info";

export const toneClasses: Record<Tone, string> = {
  accent: "bg-accent/10 text-accent ring-accent/20",
  neutral: "bg-subtle text-muted ring-line",
  success: "bg-[#eef2e8] text-[#56703f] ring-[#56703f]/20",
  warning: "bg-[#f8eedc] text-[#94651d] ring-[#94651d]/20",
  danger: "bg-[#f7e6e1] text-[#a2452f] ring-[#a2452f]/20",
  info: "bg-[#e9eef1] text-[#44627a] ring-[#44627a]/20",
};

export const toneDotClasses: Record<Tone, string> = {
  accent: "bg-accent",
  neutral: "bg-sand",
  success: "bg-[#56703f]",
  warning: "bg-[#c08a2e]",
  danger: "bg-[#a2452f]",
  info: "bg-[#44627a]",
};
