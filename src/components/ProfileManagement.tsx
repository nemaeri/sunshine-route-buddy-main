import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Mail, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ProfileForm = {
  full_name: string;
  phone: string;
  location: string;
  emergency_contact: string;
};

function metadataValue(data: Record<string, unknown> | undefined, key: string) {
  const value = data?.[key];
  return typeof value === "string" ? value : "";
}

function profileErrorMessage(error: any) {
  const message = String(error?.message ?? "");
  if (message.includes("profiles_unique_phone_digits_idx")) {
    return "This phone number is already assigned to another user account.";
  }
  return error?.message ?? "Could not update profile";
}

export function ProfileManagement({ compact = false }: { compact?: boolean }) {
  const { user, roles } = useAuth();
  const initial = useMemo<ProfileForm>(() => {
    const meta = user?.user_metadata as Record<string, unknown> | undefined;
    return {
      full_name: metadataValue(meta, "full_name"),
      phone: metadataValue(meta, "phone"),
      location: metadataValue(meta, "location"),
      emergency_contact: metadataValue(meta, "emergency_contact"),
    };
  }, [user?.user_metadata]);
  const [form, setForm] = useState<ProfileForm>(initial);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const saveProfile = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          location: form.location.trim(),
          emergency_contact: form.emergency_contact.trim(),
        },
      });
      if (error) throw error;
    },
    onSuccess: () => toast.success("Profile updated"),
    onError: (error: any) => toast.error(profileErrorMessage(error)),
  });

  const changePassword = useMutation({
    mutationFn: async () => {
      if (password.length < 8) throw new Error("Password must be at least 8 characters.");
      if (password !== confirmPassword) throw new Error("Passwords do not match.");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Password changed");
      setPassword("");
      setConfirmPassword("");
    },
    onError: (error: any) => toast.error(error?.message ?? "Could not change password"),
  });

  return (
    <div className={compact ? "space-y-5" : "p-4 lg:p-6 max-w-[1100px] mx-auto space-y-6"}>
      <div>
        <h1 className="font-display font-bold text-2xl">My profile</h1>
        <p className="text-sm text-muted-foreground">Update your account details and manage your password.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="font-display font-bold text-lg">Personal details</h2>
            <p className="text-xs text-muted-foreground">These details stay with your login account.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label>Full name</Label>
              <Input
                className="mt-1 min-h-11"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Your full name"
              />
            </div>
            <div>
              <Label>Phone number</Label>
              <Input
                className="mt-1 min-h-11"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="07XX XXX XXX"
              />
            </div>
            <div>
              <Label>Town / location</Label>
              <Input
                className="mt-1 min-h-11"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Chokaa"
              />
            </div>
            <div className="md:col-span-2">
              <Label>Emergency contact</Label>
              <Input
                className="mt-1 min-h-11"
                value={form.emergency_contact}
                onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
                placeholder="Name and phone number"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => saveProfile.mutate()} disabled={saveProfile.isPending} className="min-h-11 active:scale-[0.98]">
              <Save className="size-4 mr-2" />
              {saveProfile.isPending ? "Saving..." : "Save profile"}
            </Button>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-lg bg-secondary flex items-center justify-center text-brand-navy">
                <Mail className="size-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg">Login account</h2>
                <p className="text-sm text-foreground mt-1 break-all">{user?.email ?? "No email"}</p>
                <p className="text-xs text-muted-foreground mt-1 capitalize">
                  {(roles.length ? roles : ["user"]).join(", ").replace(/_/g, " ")}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-4">
              <h2 className="font-display font-bold text-lg">Change password</h2>
              <p className="text-xs text-muted-foreground">Use at least 8 characters.</p>
            </div>
            <div className="space-y-4">
              <div>
                <Label>New password</Label>
                <Input
                  type="password"
                  className="mt-1 min-h-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="New password"
                />
              </div>
              <div>
                <Label>Confirm password</Label>
                <Input
                  type="password"
                  className="mt-1 min-h-11"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                />
              </div>
              <Button
                onClick={() => changePassword.mutate()}
                disabled={changePassword.isPending || password.length < 8 || !confirmPassword}
                className="w-full min-h-11 active:scale-[0.98]"
              >
                <ShieldCheck className="size-4 mr-2" />
                {changePassword.isPending ? "Updating..." : "Update password"}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
