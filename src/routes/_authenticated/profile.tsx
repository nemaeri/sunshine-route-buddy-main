import { createFileRoute } from "@tanstack/react-router";
import { ProfileManagement } from "@/components/ProfileManagement";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfileManagement,
  head: () => ({ meta: [{ title: "My profile - JEC" }] }),
});
