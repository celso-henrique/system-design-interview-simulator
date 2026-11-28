/** An error whose message is safe and useful to show in the UI as-is. */
export class UserFacingError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "UserFacingError";
  }
}

/** Converts any thrown value into a message that can be shown to the user. */
export function toUserMessage(error: unknown): string {
  if (error instanceof UserFacingError) return error.message;
  const message = error instanceof Error ? error.message : String(error);
  return `Provider error: ${message.slice(0, 300)}`;
}
