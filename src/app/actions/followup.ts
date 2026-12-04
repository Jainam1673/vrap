"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import { actionSchema, exceptionSchema } from "@/lib/domain/validation";
import { writeAudit } from "@/lib/data/queries";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

const findingSchema = z.object({
  vendorId: z.uuid(),
  title: z.string().trim().min(3),
  severity: z.enum(["low", "medium", "high", "critical"]),
  description: z.string().trim().optional(),
});

export async function createFinding(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("finding.create");
    const parsed = findingSchema.safeParse({
      vendorId: formData.get("vendorId"),
      title: formData.get("title"),
      severity: formData.get("severity"),
      description: formData.get("description") || undefined,
    });
    if (!parsed.success) return actionError(new Error("Enter a title and select a severity."));
    const supabase = await createClient();
    const { error } = await supabase.from("finding").insert({
      vendor_id: parsed.data.vendorId,
      title: parsed.data.title,
      severity: parsed.data.severity,
      description: parsed.data.description ?? null,
      status: "open",
      created_by: session.userId,
    });
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "finding.created", "vendor", parsed.data.vendorId, {
      title: parsed.data.title,
      severity: parsed.data.severity,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess("Finding recorded.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("finding.create");
    const parsed = actionSchema.safeParse({
      vendorId: formData.get("vendorId"),
      findingId: formData.get("findingId") || undefined,
      title: formData.get("title"),
      ownerName: formData.get("ownerName"),
      dueDate: formData.get("dueDate"),
    });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid action."));
    const supabase = await createClient();
    // Repositories use owner_user_id to decide which representative may update
    // an action; resolve a unique display name to a trusted DB user id.
    const { data: owners } = await supabase
      .from("user_profile")
      .select("id")
      .eq("display_name", parsed.data.ownerName);
    const ownerUserId = owners?.length === 1 ? owners[0].id : null;
    const { error } = await supabase.from("remediation_action").insert({
      vendor_id: parsed.data.vendorId,
      finding_id: parsed.data.findingId ?? null,
      title: parsed.data.title,
      owner_user_id: ownerUserId,
      owner_name: parsed.data.ownerName ?? null,
      due_date: parsed.data.dueDate ?? null,
      status: "open",
    });
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "action.created", "vendor", parsed.data.vendorId, {
      title: parsed.data.title,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    revalidatePath("/actions");
    return actionSuccess("Remediation action created.");
  } catch (error) {
    return actionError(error);
  }
}

export async function updateActionStatus(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession();
    const parsed = z
      .object({
        actionId: z.uuid(),
        vendorId: z.uuid(),
        status: z.enum(["open", "in_progress", "done"]),
      })
      .safeParse({
        actionId: formData.get("actionId"),
        vendorId: formData.get("vendorId"),
        status: formData.get("status"),
      });
    if (!parsed.success) return actionError(new Error("Invalid action status."));

    const supabase = await createClient();
    // Vendor representatives may only update actions on their assigned vendor;
    // RLS enforces the same restriction on the UPDATE statement.
    if (session.role === "vendor_representative") {
      const { data: assignment } = await supabase
        .from("user_vendor_assignment")
        .select("user_id")
        .eq("user_id", session.userId)
        .eq("vendor_id", parsed.data.vendorId)
        .maybeSingle();
      if (!assignment) return actionError(new Error("You are not assigned to this vendor."));
    }
    const { error } = await supabase
      .from("remediation_action")
      .update({ status: parsed.data.status })
      .eq("id", parsed.data.actionId)
      .eq("vendor_id", parsed.data.vendorId);
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "action.status_changed", "vendor", parsed.data.vendorId, {
      actionId: parsed.data.actionId,
      status: parsed.data.status,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    revalidatePath("/actions");
    return actionSuccess("Action status updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function proposeException(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("exception.propose");
    const parsed = exceptionSchema.safeParse({
      vendorId: formData.get("vendorId"),
      title: formData.get("title"),
      rationale: formData.get("rationale"),
      compensatingControls: formData.get("compensatingControls") || undefined,
      expiryDate: formData.get("expiryDate"),
    });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid exception."));
    const supabase = await createClient();
    const { error } = await supabase.from("risk_exception").insert({
      vendor_id: parsed.data.vendorId,
      title: parsed.data.title,
      rationale: parsed.data.rationale,
      compensating_controls: parsed.data.compensatingControls ?? null,
      expiry_date: parsed.data.expiryDate,
      status: "proposed",
      proposed_by: session.userId,
    });
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "exception.proposed", "vendor", parsed.data.vendorId, {
      title: parsed.data.title,
      expiryDate: parsed.data.expiryDate,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    revalidatePath("/exceptions");
    return actionSuccess("Exception proposed for approver decision.");
  } catch (error) {
    return actionError(error);
  }
}

export async function decideException(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("exception.decide");
    const parsed = z
      .object({
        exceptionId: z.uuid(),
        vendorId: z.uuid(),
        outcome: z.enum(["active", "retired"]),
      })
      .safeParse({
        exceptionId: formData.get("exceptionId"),
        vendorId: formData.get("vendorId"),
        outcome: formData.get("outcome"),
      });
    if (!parsed.success) return actionError(new Error("Invalid exception decision."));
    const supabase = await createClient();
    const { error } = await supabase
      .from("risk_exception")
      .update({
        status: parsed.data.outcome,
        decided_by: session.userId,
        decided_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.exceptionId)
      .eq("vendor_id", parsed.data.vendorId)
      .eq("status", "proposed");
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "exception.decided", "vendor", parsed.data.vendorId, {
      exceptionId: parsed.data.exceptionId,
      outcome: parsed.data.outcome,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    revalidatePath("/exceptions");
    return actionSuccess("Exception decision recorded.");
  } catch (error) {
    return actionError(error);
  }
}
