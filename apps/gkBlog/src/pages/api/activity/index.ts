import { handleApiError, sendMethodNotAllowed } from "@/helpers/api-server";
import { getContentActivity } from "@/lib/meta";

import type { TApiResponse, TContentActivity } from "@/types";
import type { NextApiRequest, NextApiResponse } from "next";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TContentActivity[] | TApiResponse>,
) {
  try {
    if (req.method !== "GET") {
      sendMethodNotAllowed(res);
      return;
    }

    const contentActivity = await getContentActivity();

    res.status(200).json(contentActivity);
  } catch (err) {
    handleApiError(res, err, "GET /api/activity");
  }
}
