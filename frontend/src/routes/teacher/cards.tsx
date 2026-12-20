import { createFileRoute } from "@tanstack/react-router";
import { CardsGeneratorPage } from "@/components/school-app";

export const Route = createFileRoute("/teacher/cards")({
  component: CardsGeneratorPage,
});
