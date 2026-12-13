import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
}

export default function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className="grid h-9 w-9 place-items-center rounded-full text-[var(--forest-deep)] transition duration-300 hover:bg-[var(--badge)] active:scale-95 lg:h-11 lg:w-11"
    >
      {isDark ? <Moon size={20} strokeWidth={1.7} /> : <Sun size={21} strokeWidth={1.6} className="lg:h-[26px] lg:w-[26px]" />}
    </button>
  );
}
