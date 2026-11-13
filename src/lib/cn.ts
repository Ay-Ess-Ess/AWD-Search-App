import { clsx, type ClassValue } from "clsx";

/** Joins class names and drops empty values: `cn("a", isOn && "b")`. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
