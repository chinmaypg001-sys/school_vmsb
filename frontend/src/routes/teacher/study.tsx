import { createFileRoute } from "@tanstack/react-router";
import { TeacherStudyPage } from "@/components/school-app";

export const Route = createFileRoute("/teacher/study")({
  component: TeacherStudyPage,
});
