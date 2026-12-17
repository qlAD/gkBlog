import { ContentType, ReactionType } from "@prisma/client";
import { z } from "zod";

import {
  handleApiError,
  parseSlug,
  sendMethodNotAllowed,
} from "@/helpers/api-server";
import { getSessionId } from "@/helpers/server";
import { getReactionsBy, setReaction } from "@/lib/meta";

import { MAX_REACTIONS_PER_SESSION } from "@/constants/app";

import type { TApiResponse, TContentMetaDetail } from "@/types";
import type { NextApiRequest, NextApiResponse } from "next";

const payloadSchema = z.object({
  contentType: z.nativeEnum(ContentType),
  contentTitle: z.string().trim().min(1).max(300),
  type: z.nativeEnum(ReactionType),
  count: z.number().int().positive().max(MAX_REACTIONS_PER_SESSION).default(1),
  section: z.string().trim().max(200).nullish(),
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TContentMetaDetail | TApiResponse>,
) {
  try {
    if (req.method !== "POST") {
      sendMethodNotAllowed(res);
      return;
    }

    const slug = parseSlug(req.query.slug);
    const sessionId = getSessionId(req);
    const { contentType, contentTitle, type, count, section } =
      payloadSchema.parse(req.body);

    // get current user reactions count
    const reactionsDetailUser = await getReactionsBy(slug, sessionId);
    const currentCount = reactionsDetailUser[type];

    if (currentCount < MAX_REACTIONS_PER_SESSION) {
      // ensure that the count is not 0 and has not exceeded the maximum limit
      const quota = Math.min(
        Math.max(1, count),
        MAX_REACTIONS_PER_SESSION - currentCount,
      );

      await setReaction({
        slug,
        contentType,
        contentTitle,
        sessionId,
        type,
        count: quota,
        section: section ?? undefined,
      });

      res.status(200).json({ message: "Success" });
    } else {
      res.status(403).json({ message: "Max limit reached" });
    }
  } catch (err) {
    handleApiError(res, err, `POST /api/reactions/${String(req.query.slug)}`);
  }
}
