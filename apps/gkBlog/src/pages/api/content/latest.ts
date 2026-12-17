import { handleApiError, sendMethodNotAllowed } from "@/helpers/api-server";
import { getNewPosts } from "@/lib/meta";

import type { TApiResponse } from "@/types";
import type { NextApiRequest, NextApiResponse } from "next";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<
    | {
        slug: string;
        title: string;
        createdAt: Date;
      }[]
    | TApiResponse
  >,
) {
  try {
    if (req.method !== "GET") {
      sendMethodNotAllowed(res);
      return;
    }

    const newPosts = await getNewPosts();

    res.status(200).json(newPosts);
  } catch (err) {
    handleApiError(res, err, "GET /api/content/latest");
  }
}
