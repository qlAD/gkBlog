import { ContentType } from "@prisma/client";
import { z } from "zod";

import {
  handleApiError,
  parseSlug,
  sendMethodNotAllowed,
} from "@/helpers/api-server";
import { getSessionId } from "@/helpers/server";
import { getViewsBy, setView } from "@/lib/meta";

import { MAX_VIEWS_PER_SESSION } from "@/constants/app";

import type { TApiResponse } from "@/types";
import type { NextApiRequest, NextApiResponse } from "next";

const payloadSchema = z.object({
  contentType: z.nativeEnum(ContentType),
  contentTitle: z.string().trim().min(1).max(300),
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
    const { contentType, contentTitle } = payloadSchema.parse(req.body);
    const currentViews = await getViewsBy(slug, sessionId);

    if (currentViews < MAX_VIEWS_PER_SESSION) {
      await setView({
        slug,
        contentType,
        contentTitle,
        sessionId,
      });

      res.status(200).json({ message: "Success" });
    } else {
      res.status(403).json({ message: "Max limit reached" });
    }
  } catch (err) {
    handleApiError(res, err, `POST /api/views/${String(req.query.slug)}`);
  }
}
