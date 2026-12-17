import { ContentType, ShareType } from "@prisma/client";
import { z } from "zod";

import {
  handleApiError,
  parseSlug,
  sendMethodNotAllowed,
} from "@/helpers/api-server";
import { getSessionId } from "@/helpers/server";
import { getSharesBy, setShare } from "@/lib/meta";

import { MAX_SHARES_PER_SESSION } from "@/constants/app";

import type { TApiResponse } from "@/types";
import type { NextApiRequest, NextApiResponse } from "next";

const payloadSchema = z.object({
  contentType: z.nativeEnum(ContentType),
  contentTitle: z.string().trim().min(1).max(300),
  type: z.nativeEnum(ShareType),
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TApiResponse>,
) {
  try {
    if (req.method !== "POST") {
      sendMethodNotAllowed(res);
      return;
    }

    const slug = parseSlug(req.query.slug);
    const sessionId = getSessionId(req);
    const { contentType, contentTitle, type } = payloadSchema.parse(req.body);
    const currentShares = await getSharesBy(slug, sessionId);

    if (currentShares < MAX_SHARES_PER_SESSION) {
      await setShare({
        slug,
        contentType,
        contentTitle,
        sessionId,
        type,
      });

      res.status(200).json({ message: "Success" });
    } else {
      res.status(403).json({ message: "Max limit reached" });
    }
  } catch (err) {
    handleApiError(res, err, `POST /api/shares/${String(req.query.slug)}`);
  }
}
