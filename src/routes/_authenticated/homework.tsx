import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CalendarDays, ClipboardList, Link as LinkIcon, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Card } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/homework")({
  component: HomeworkPage,
  head: () => ({ meta: [{ title: "Homework - JEC" }] }),
});

function HomeworkPage() {
  const { roles, user } = useAuth();
  const qc = useQueryClient();
  const canManage =
    roles.includes("super_admin") ||
    roles.includes("admin") ||
    roles.includes("head_teacher") ||
    roles.includes("teacher");

  const childrenQ = useQuery({
    enabled: !!user && roles.includes("parent") && !canManage,
    queryKey: ["homework-parent-children", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_parents")
        .select("students:student_id(id, first_name, last_name, class_id)")
        .eq("parent_id", user!.id);
      if (error) throw error;
      return (data ?? []).map((row: any) => row.students).filter(Boolean);
    },
  });

  const classIds = useMemo(
    () => [...new Set((childrenQ.data ?? []).map((child: any) => child.class_id).filter(Boolean))],
    [childrenQ.data],
  );

  const homeworkQ = useQuery({
    enabled: canManage || classIds.length > 0,
    queryKey: ["homework-list", canManage, classIds],
    queryFn: async () => {
      let query = (supabase as any)
        .from("homework")
        .select("*, classes:class_id(name, grade_level, stream), subjects:subject_id(name), terms:term_id(academic_year, term_number)")
        .order("due_date", { ascending: true });
      if (!canManage) query = query.in("class_id", classIds).eq("status", "published");
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <>
      <PageHeader
        title="Homework"
        description={canManage ? "Create and monitor class homework" : "Homework assigned to your children"}
        actions={canManage ? <HomeworkDialog onDone={() => qc.invalidateQueries({ queryKey: ["homework-list"] })} /> : null}
      />

      {!canManage && childrenQ.isLoading && (
        <Card className="p-6 text-sm text-muted-foreground">Loading homework...</Card>
      )}

      {homeworkQ.data?.length === 0 && (
        <Card className="p-6 text-sm text-muted-foreground">No homework has been published yet.</Card>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {homeworkQ.data?.map((item: any) => (
          <Card key={item.id} className="overflow-hidden">
            <div className="border-b border-border bg-secondary/40 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-brand-gold">
                    {item.subjects?.name ?? "General"}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-foreground">{item.title}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.classes?.name ?? "Class"} · Term {item.terms?.term_number ?? "-"} {item.terms?.academic_year ?? ""}
                  </p>
                </div>
                <span className="rounded-full bg-card px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {item.status}
                </span>
              </div>
            </div>
            <div className="space-y-4 p-5">
              <p className="text-sm leading-6 text-foreground whitespace-pre-wrap">{item.instructions}</p>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 font-semibold">
                  <CalendarDays className="size-4 text-brand-navy" />
                  Due {new Date(item.due_date).toLocaleDateString("en-GB")}
                </span>
                {item.attachment_url && (
                  <a
                    href={item.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 font-semibold text-brand-navy active:scale-[0.98]"
                  >
                    <LinkIcon className="size-4" />
                    Open attachment
                  </a>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function HomeworkDialog({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    class_id: "",
    subject_id: "",
    term_id: "",
    title: "",
    instructions: "",
    due_date: new Date().toISOString().slice(0, 10),
    attachment_url: "",
    status: "published",
  });

  const classesQ = useQuery({
    queryKey: ["homework-classes"],
    queryFn: async () => (await supabase.from("classes").select("id, name").order("name")).data ?? [],
  });
  const subjectsQ = useQuery({
    queryKey: ["homework-subjects"],
    queryFn: async () => (await supabase.from("subjects").select("id, name").order("name")).data ?? [],
  });
  const termsQ = useQuery({
    queryKey: ["homework-terms"],
    queryFn: async () =>
      (await supabase.from("terms").select("id, academic_year, term_number, is_current").order("academic_year", { ascending: false })).data ?? [],
  });

  const save = useMutation({
    mutationFn: async () => {
      const currentTerm = termsQ.data?.find((term: any) => term.is_current);
      const payload = {
        ...form,
        subject_id: form.subject_id || null,
        term_id: form.term_id || currentTerm?.id || null,
        attachment_url: form.attachment_url || null,
        assigned_by: user?.id ?? null,
      };
      const { error } = await (supabase as any).from("homework").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Homework published");
      setOpen(false);
      setForm({ ...form, title: "", instructions: "", attachment_url: "" });
      onDone();
    },
    onError: (error: any) => toast.error(error.message ?? "Failed to publish homework"),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-2 size-4" /> New homework</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="size-5 text-brand-navy" />
            Create homework
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <Label>Class</Label>
            <select
              value={form.class_id}
              onChange={(event) => setForm({ ...form, class_id: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select class</option>
              {classesQ.data?.map((klass: any) => <option key={klass.id} value={klass.id}>{klass.name}</option>)}
            </select>
          </div>
          <div>
            <Label>Subject</Label>
            <select
              value={form.subject_id}
              onChange={(event) => setForm({ ...form, subject_id: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">General</option>
              {subjectsQ.data?.map((subject: any) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
            </select>
          </div>
          <div>
            <Label>Term</Label>
            <select
              value={form.term_id}
              onChange={(event) => setForm({ ...form, term_id: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Use current term</option>
              {termsQ.data?.map((term: any) => (
                <option key={term.id} value={term.id}>
                  Term {term.term_number} · {term.academic_year}{term.is_current ? " (current)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Due date</Label>
            <Input type="date" value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>Title</Label>
            <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Mathematics revision exercise" />
          </div>
          <div className="md:col-span-2">
            <Label>Instructions</Label>
            <Textarea rows={5} value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>Attachment link</Label>
            <Input value={form.attachment_url} onChange={(event) => setForm({ ...form, attachment_url: event.target.value })} placeholder="https://..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={!form.class_id || !form.title || !form.due_date || save.isPending}>
            {save.isPending ? "Publishing..." : "Publish homework"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
