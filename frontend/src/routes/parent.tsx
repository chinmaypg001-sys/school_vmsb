import { createFileRoute } from "@tanstack/react-router";
import { ParentPage } from "@/components/school-app";

export const Route = createFileRoute("/parent")({
  component: ParentPage,
});
