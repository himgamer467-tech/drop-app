import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const base = "w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base outline-none focus:border-brand";

export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input className={cn(base, className)} {...p} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cn(base, "min-h-24", className)} {...p} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select className={cn(base, className)} {...p} />;

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "error" }) {
  return <p role={tone === "error" ? "alert" : "status"} className={cn("rounded-2xl border p-4 text-sm", tone === "error" ? "border-red-400 text-red-600 dark:text-red-300" : "border-dashed border-line text-muted")}>{children}</p>;
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div><h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>{children && <p className="mt-1 text-muted">{children}</p>}</div>;
}
