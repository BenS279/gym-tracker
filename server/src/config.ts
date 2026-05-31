export const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? "default";
export const API_DEBUG = process.env.API_DEBUG === "true";

export function dbErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    console.error("Database error:", err.message);
  } else {
    console.error("Database error:", err);
  }
  if (API_DEBUG && err instanceof Error) {
    return err.message;
  }
  return "A database error occurred.";
}
