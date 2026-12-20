import { createFileRoute } from "@tanstack/react-router";
import { TeacherDashboard } from "@/components/school-app";

export const Route = createFileRoute("/teacher/")({
  component: TeacherDashboard,
});
