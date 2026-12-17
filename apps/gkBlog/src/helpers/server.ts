import { createHash } from "crypto";

import type { NextApiRequest } from "next";

const getHeaderValue = (
  value: string | string[] | undefined,
): string | undefined => {
  if (Array.isArray(value)) {
    return value[0]?.trim();
  }

  return value?.trim();
};

export const getClientIp = (req: NextApiRequest): string => {
  const forwarded = getHeaderValue(req.headers["x-forwarded-for"]);
  const firstForwarded = forwarded?.split(",")[0]?.trim();

  return (
    firstForwarded || getHeaderValue(req.headers["x-real-ip"]) || "localhost"
  );
};

export const getSessionId = (req: NextApiRequest) => {
  const salt = process.env.SALT_IP_ADDRESS;

  if (!salt) {
    throw new Error("SALT_IP_ADDRESS is not configured");
  }

  // hashes the user's IP address and combines it with
  // a salt to create a unique session ID that preserves
  // the user's privacy by obscuring their IP address.
  const currentSessionId = createHash("sha256")
    .update(`${getClientIp(req)}${salt}`, "utf-8")
    .digest("hex");

  return currentSessionId;
};
