import { logger } from "@/utils/logger/logger";

type ErrorNotifier = (error: Error) => void;

let notifier: ErrorNotifier | null = null;

export const setErrorNotifier = (next: ErrorNotifier | null) => {
  notifier = next;
};

export const reportError = (error: unknown) => {
  logger.error(error);
  notifier?.(error instanceof Error ? error : new Error(String(error)));
};
