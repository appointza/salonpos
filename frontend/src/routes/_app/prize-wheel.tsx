import { lazy, useLayoutEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

const PRIZE_WHEEL_TITLE = "Guest prizes — Krios";

const PrizeWheelPage = lazy(() =>
  import("@/pages/PrizeWheel/PrizeWheel").then((m) => ({ default: m.PrizeWheelPage })),
);

const title = "Guest prizes — Krios";
const description = "One prize list for the walk-in and public booking game (spin wheel or scratch card).";

export const Route = createFileRoute("/_app/prize-wheel")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: function PrizeWheelRoute() {
    useLayoutEffect(() => {
      document.title = PRIZE_WHEEL_TITLE;
    }, []);
    return <PrizeWheelPage />;
  },
});
