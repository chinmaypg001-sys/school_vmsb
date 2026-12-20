import { createFileRoute } from "@tanstack/react-router";
import { TeacherDailyQuizPage } from "@/components/school-app";

export const Route = createFileRoute("/teacher/daily-quiz")({
  component: TeacherDailyQuizPage,
});
