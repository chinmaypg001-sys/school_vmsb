import { createFileRoute } from "@tanstack/react-router";
import { AttendancePage } from "@/components/school-app";

export const Route = createFileRoute("/teacher/attendance")({
  component: AttendancePage,
});
