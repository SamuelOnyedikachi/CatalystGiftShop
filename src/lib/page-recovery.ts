import { isModuleNotFoundError } from "@tanstack/router-core";

// A failed import can stay cached for the lifetime of the current document.
export function recoverPage(error: unknown, reload: () => void, retry: () => void) {
  if (isModuleNotFoundError(error)) {
    reload();
    return;
  }
  retry();
}