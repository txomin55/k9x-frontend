import { createFileRoute, redirect } from "@tanstack/solid-router";

export const Route = createFileRoute("/stages/$id/events/$eventId/")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/stages/$id/events/$eventId/classification",
      params,
      replace: true,
    });
  },
});
