import { createFileRoute, redirect } from "@tanstack/solid-router";

export const Route = createFileRoute("/stages/$id/")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/stages/$id/info",
      params,
      replace: true,
    });
  },
});
