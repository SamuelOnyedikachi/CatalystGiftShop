type TgWebApp = {
  ready: () => void;
  expand: () => void;
  colorScheme?: "light" | "dark";
  onEvent?: (e: string, cb: () => void) => void;
  HapticFeedback?: { impactOccurred: (s: string) => void };
};

export function getTg(): TgWebApp | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp;
}

export function initTelegram() {
  const tg = getTg();
  const apply = () => {
    const dark = tg?.colorScheme
      ? tg.colorScheme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
  };
  apply();
  if (tg) {
    tg.ready();
    tg.expand();
    tg.onEvent?.("themeChanged", apply);
  }
}

export const haptic = () => getTg()?.HapticFeedback?.impactOccurred("light");
