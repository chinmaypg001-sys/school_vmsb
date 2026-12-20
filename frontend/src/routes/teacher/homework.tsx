import { createFileRoute } from "@tanstack/react-router";
import { HomeworkPage } from "@/components/school-app";

export const Route = createFileRoute("/teacher/homework")({
  component: HomeworkPage,
});
