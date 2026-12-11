export const isTransientHttpStatus = (status: number) =>
  status === 408 || status === 429 || status >= 500;
