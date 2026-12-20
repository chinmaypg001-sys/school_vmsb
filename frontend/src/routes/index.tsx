import { createFileRoute } from "@tanstack/react-router";
import { PortalSelectorPage } from "@/components/school-app";

export const Route = createFileRoute("/")({
  component: PortalSelectorPage,
});
