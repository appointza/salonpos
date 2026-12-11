import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/pages/OrgSlug/OrgSlug";

const title = "Book online — Salon booking page";
const description = "Public salon booking page: pick a location, service and stylist, then confirm your appointment online.";

import { parseReferralSearch } from "@/pages/Loyalty/referral-share-url";
import { parseLocationSearchParam } from "@/pages/Book/parse-loc-search";

export const Route = createFileRoute("/$orgSlug/")({
  validateSearch: (search: Record<string, unknown>) => ({
    loc: parseLocationSearchParam(search.loc),
    ref: parseReferralSearch(search),
  }),
  head: ({ params }) => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
    links: [{ rel: "canonical", href: `/${params.orgSlug}` }],
  }),
  component: Page,
});
