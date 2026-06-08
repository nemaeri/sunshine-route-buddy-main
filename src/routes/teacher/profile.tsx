import { createFileRoute } from "@tanstack/react-router";
import { ProfileManagement } from "@/components/ProfileManagement";

export const Route = createFileRoute("/teacher/profile")({
  component: () => <ProfileManagement compact />,
  head: () => ({ meta: [{ title: "My profile - Teacher" }] }),
});
