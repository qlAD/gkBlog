import { z } from "zod";

import type { NextApiResponse } from "next";

export const parseSlug = (value: unknown): string =>
  z.string().trim().min(1).max(200).parse(value);

export function logApiError(context: string, err: unknown) {
  const error = err instanceof Error ? err : new Error(String(err));

  // eslint-disable-next-line no-console
  console.error(
    JSON.stringify({
      level: "error",
      context,
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
    }),
  );
}

export function sendMethodNotAllowed<T>(res: NextApiResponse<T>) {
  res.status(405).json({ message: "Method Not Allowed" } as unknown as T);
}

export function handleApiError<T>(
  res: NextApiResponse<T>,
  err: unknown,
  context: string,
) {
  if (err instanceof z.ZodError) {
    res.status(400).json({
      message: "Bad Request",
      issues: err.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    } as unknown as T);

    return;
  }

  logApiError(context, err);
  res.status(500).json({ message: "Internal Server Error" } as unknown as T);
}
