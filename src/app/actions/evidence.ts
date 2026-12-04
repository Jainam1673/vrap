"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import { evidenceSchema } from "@/lib/domain/validation";
import { writeAudit } from "@/lib/data/queries";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

export async function createEvidence(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("response.update");
    const parsed = evidenceSchema.safeParse({
      vendorId: formData.get("vendorId"),
      title: formData.get("title"),
      type: formData.get("type"),
      filenameReference: formData.get("filenameReference"),
      owner: formData.get("owner") || undefined,
      validUntil: formData.get("validUntil") || undefined,
    });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid evidence metadata."));

    const supabase = await createClient();
    const { error } = await supabase.from("evidence").insert({
      vendor_id: parsed.data.vendorId,
      title: parsed.data.title,
      type: parsed.data.type,
      filename_reference: parsed.data.filenameReference,
      owner: parsed.data.owner ?? null,
      valid_until: parsed.data.validUntil ?? null,
      status: "submitted",
      created_by: session.userId,
    });
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "evidence.registered", "vendor", parsed.data.vendorId, {
      title: parsed.data.title,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess("Evidence metadata registered. No file was uploaded.");
  } catch (error) {
    return actionError(error);
  }
}

export async function reviewEvidence(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("evidence.review");
    const parsed = z
      .object({
        evidenceId: z.uuid(),
        vendorId: z.uuid(),
        status: z.enum(["submitted", "verified", "rejected", "clarification"]),
        reviewerNote: z.string().optional(),
      })
      .safeParse({
        evidenceId: formData.get("evidenceId"),
        vendorId: formData.get("vendorId"),
        status: formData.get("status"),
        reviewerNote: formData.get("reviewerNote") || "",
      });
    if (!parsed.success) return actionError(new Error("Invalid evidence review."));

    const supabase = await createClient();
    const { error } = await supabase
      .from("evidence")
      .update({ status: parsed.data.status, reviewer_note: parsed.data.reviewerNote || null })
      .eq("id", parsed.data.evidenceId)
      .eq("vendor_id", parsed.data.vendorId);
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "evidence.reviewed", "vendor", parsed.data.vendorId, {
      evidenceId: parsed.data.evidenceId,
      status: parsed.data.status,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess("Evidence review status updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function linkEvidence(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("response.update");
    const parsed = z
      .object({ responseId: z.uuid(), evidenceId: z.uuid(), assessmentId: z.uuid() })
      .safeParse({
        responseId: formData.get("responseId"),
        evidenceId: formData.get("evidenceId"),
        assessmentId: formData.get("assessmentId"),
      });
    if (!parsed.success) return actionError(new Error("Select a response and an evidence item."));

    const supabase = await createClient();
    const { error } = await supabase.from("response_evidence").insert({
      response_id: parsed.data.responseId,
      evidence_id: parsed.data.evidenceId,
    });
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "evidence.linked", "assessment", parsed.data.assessmentId, {
      responseId: parsed.data.responseId,
      evidenceId: parsed.data.evidenceId,
    });
    revalidatePath(`/assessments/${parsed.data.assessmentId}`);
    return actionSuccess("Evidence linked to the response.");
  } catch (error) {
    return actionError(error);
  }
}
