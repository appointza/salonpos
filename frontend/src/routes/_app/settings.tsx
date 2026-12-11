import { useLayoutEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/pages/Settings/Settings";

const title = "Settings — Krios";
const description = "Configure loyalty point conversion and the Meta WhatsApp Business API.";

export const Route = createFileRoute("/_app/settings")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
  }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: function SettingsRoute() {
    useLayoutEffect(() => {
      document.title = title;
    }, []);
    return <Page />;
  },
});
