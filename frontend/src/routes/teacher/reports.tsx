import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/components/school-app";

export const Route = createFileRoute("/teacher/reports")({
  component: ReportsPage,
});
