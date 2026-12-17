import { handleApiError, sendMethodNotAllowed } from "@/helpers/api-server";
import { getAllContentMeta } from "@/lib/meta";

import type { TApiResponse, TContentMeta } from "@/types";
import type { NextApiRequest, NextApiResponse } from "next";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Record<string, TContentMeta> | TApiResponse>,
) {
  try {
    if (req.method !== "GET") {
      sendMethodNotAllowed(res);
      return;
    }

    const result = await getAllContentMeta();

    res.status(200).json(result);
  } catch (err) {
    handleApiError(res, err, "GET /api/content");
  }
}
