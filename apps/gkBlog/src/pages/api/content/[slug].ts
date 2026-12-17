import {
  handleApiError,
  parseSlug,
  sendMethodNotAllowed,
} from "@/helpers/api-server";
import { getSessionId } from "@/helpers/server";
import {
  getContentMeta,
  getReactions,
  getReactionsBy,
  getSectionMeta,
} from "@/lib/meta";

import type { TApiResponse, TContentMetaDetail } from "@/types";
import type { NextApiRequest, NextApiResponse } from "next";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TContentMetaDetail | TApiResponse>,
) {
  try {
    if (req.method !== "GET") {
      sendMethodNotAllowed(res);
      return;
    }

    const slug = parseSlug(req.query.slug);
    const sessionId = getSessionId(req);
    const meta = await getContentMeta(slug);
    const metaSection = await getSectionMeta(slug);
    const reactionsDetail = await getReactions(slug);
    const reactionsDetailUser = await getReactionsBy(slug, sessionId);

    const reactionsSum =
      reactionsDetail.AMAZED +
      reactionsDetail.CLAPPING +
      reactionsDetail.THINKING;

    res.status(200).json({
      meta: {
        shares: meta.shares,
        views: meta.views,
        reactions: reactionsSum,
        reactionsDetail,
      },
      metaUser: {
        reactionsDetail: reactionsDetailUser,
      },
      metaSection,
    });
  } catch (err) {
    handleApiError(res, err, `GET /api/content/${String(req.query.slug)}`);
  }
}
