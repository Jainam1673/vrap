"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import { responseUpdateSchema, decisionSchema } from "@/lib/domain/validation";
import { calculateInherentRisk } from "@/lib/domain/scoring";
import { assessmentCompleteness, canTransition } from "@/lib/domain/workflow";
import { writeAudit } from "@/lib/data/queries";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

export async function issueAssessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("assessment.issue");
    const parsed = z.object({ vendorId: z.guid(), dueDate: z.iso.date() }).safeParse({
      vendorId: formData.get("vendorId"),
      dueDate: formData.get("dueDate") || undefined,
    });
    if (!parsed.success) return actionError(new Error("Provide a valid vendor and due date."));

    const supabase = await createClient();
    const { data: template, error: templateError } = await supabase
      .from("questionnaire_template")
      .select("id")
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    if (templateError) return actionError(templateError);
    if (!template) return actionError(new Error("No active questionnaire template is configured."));

    const { data: existing, error: versionError } = await supabase
      .from("assessment")
      .select("version")
      .eq("vendor_id", parsed.data.vendorId)
      .order("version", { ascending: false })
      .limit(1);
    if (versionError) return actionError(versionError);
    const version = (existing?.[0]?.version ?? 0) + 1;

    const { data, error } = await supabase
      .from("assessment")
      .insert({
        vendor_id: parsed.data.vendorId,
        template_id: template.id,
        version,
        status: "draft",
        due_date: parsed.data.dueDate ?? null,
      })
      .select("id")
      .single();
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "assessment.issued", "assessment", data.id, {
      vendorId: parsed.data.vendorId,
      version,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    revalidatePath("/assessments");
    return actionSuccess(`Assessment version ${version} issued.`);
  } catch (error) {
    return actionError(error);
  }
}

export async function updateResponse(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("response.update");
    const parsed = responseUpdateSchema.safeParse({
      assessmentId: formData.get("assessmentId"),
      questionId: formData.get("questionId"),
      answer: formData.get("answer"),
      comment: formData.get("comment") || undefined,
    });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid response."));

    const supabase = await createClient();
    const { data: assessment, error: assessmentError } = await supabase
      .from("assessment")
      .select("id, status, template_id")
      .eq("id", parsed.data.assessmentId)
      .maybeSingle();
    if (assessmentError) return actionError(assessmentError);
    if (!assessment) return actionError(new Error("Assessment not found or not available to your account."));
    if (assessment.status === "decision" || assessment.status === "in_review") {
      return actionError(new Error("Responses are locked once review has started."));
    }
    const { data: question, error: questionError } = await supabase
      .from("question")
      .select("id, template_id")
      .eq("id", parsed.data.questionId)
      .maybeSingle();
    if (questionError) return actionError(questionError);
    if (!question || question.template_id !== assessment.template_id) {
      return actionError(new Error("This question does not belong to the assessment template."));
    }

    // Column-level RLS grants only permit answer/comment writes. Audit columns
    // are set by a BEFORE trigger, so they are never included in the payload.
    const { data: existing, error: lookupError } = await supabase
      .from("response")
      .select("id")
      .eq("assessment_id", parsed.data.assessmentId)
      .eq("question_id", parsed.data.questionId)
      .maybeSingle();
    if (lookupError) return actionError(lookupError);

    const mutation = existing
      ? supabase
          .from("response")
          .update({ answer: parsed.data.answer, comment: parsed.data.comment ?? null })
          .eq("id", existing.id)
      : supabase.from("response").insert({
          assessment_id: parsed.data.assessmentId,
          question_id: parsed.data.questionId,
          answer: parsed.data.answer,
          comment: parsed.data.comment ?? null,
        });
    const { error } = await mutation;
    if (error) return actionError(error);
    void session;
    revalidatePath(`/assessments/${parsed.data.assessmentId}`);
    return actionSuccess("Response saved.");
  } catch (error) {
    return actionError(error);
  }
}

export async function submitAssessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  let submittedAssessmentId: string | null = null;
  try {
    const session = await requireSession("response.update");
    const parsed = z.object({ assessmentId: z.guid() }).safeParse({ assessmentId: formData.get("assessmentId") });
    if (!parsed.success) return actionError(new Error("Invalid assessment."));
    const supabase = await createClient();
    const [{ data: assessment, error: assessmentError }, { data: questions, error: questionError }, { data: responses, error: responseError }] =
      await Promise.all([
        supabase.from("assessment").select("id, status").eq("id", parsed.data.assessmentId).maybeSingle(),
        supabase.from("question").select("id, prompt"),
        supabase.from("response").select("question_id, answer").eq("assessment_id", parsed.data.assessmentId),
      ]);
    if (assessmentError || questionError || responseError) {
      return actionError(assessmentError ?? questionError ?? responseError);
    }
    if (!assessment) return actionError(new Error("Assessment not found or not available to your account."));
    if (assessment.status !== "draft" || !canTransition("draft", "vendor_complete")) {
      return actionError(new Error("Only a draft assessment can be submitted."));
    }
    const completeness = assessmentCompleteness(
      (questions ?? []).map((question) => ({
        questionId: question.id,
        prompt: question.prompt,
        answer: responses?.find((response) => response.question_id === question.id)?.answer ?? null,
      })),
    );
    if (!completeness.complete) {
      return actionError(
        new Error(`Answer all ${completeness.total} questions before submission. Missing: ${completeness.missing.join("; ")}.`),
      );
    }

    const { data, error } = await supabase
      .from("assessment")
      .update({ status: "vendor_complete", submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", parsed.data.assessmentId)
      .eq("status", "draft")
      .select("id")
      .maybeSingle();
    if (error) return actionError(error);
    if (!data) return actionError(new Error("The assessment changed while submitting. Reload and try again."));
    await writeAudit(supabase, session.userId, "assessment.submitted", "assessment", parsed.data.assessmentId, {});
    revalidatePath(`/assessments/${parsed.data.assessmentId}`);
    submittedAssessmentId = parsed.data.assessmentId;
  } catch (error) {
    return actionError(error);
  }
  // Redirect outside try/catch so the Next.js redirect sentinel is not swallowed.
  if (submittedAssessmentId) redirect(`/assessments/${submittedAssessmentId}?submitted=1`);
  return actionSuccess("Assessment submitted for review.");
}

export async function saveRecommendation(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("recommendation.submit");
    const parsed = z
      .object({
        assessmentId: z.guid(),
        rationale: z.string().trim().min(10),
        recommendation: z.enum(["approve", "conditional", "on_hold", "reject"]),
      })
      .safeParse({
        assessmentId: formData.get("assessmentId"),
        rationale: formData.get("rationale"),
        recommendation: formData.get("recommendation"),
      });
    if (!parsed.success) return actionError(new Error("Record a rationale of at least 10 characters and a recommendation."));
    const supabase = await createClient();
    const { data: assessment, error: lookupError } = await supabase
      .from("assessment")
      .select("vendor_id")
      .eq("id", parsed.data.assessmentId)
      .maybeSingle();
    if (lookupError) return actionError(lookupError);
    if (!assessment) return actionError(new Error("Assessment not found."));

    const { error } = await supabase
      .from("assessment")
      .update({
        status: "in_review",
        reviewer_rationale: parsed.data.rationale,
        recommendation: parsed.data.recommendation,
        recommendation_by: session.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.assessmentId)
      .in("status", ["vendor_complete", "in_review"]);
    if (error) return actionError(error);

    // Persist an explainable score snapshot when the reviewer records the
    // recommendation. Versioned records let later decisions keep the formula
    // that produced them; an incomplete input is never coerced to zero.
    const [{ data: vendor }, { data: dependencies }] = await Promise.all([
      supabase.from("vendor").select("*").eq("id", assessment.vendor_id).maybeSingle(),
      supabase.from("vendor_service_dependency").select("concentration_pct").eq("vendor_id", assessment.vendor_id),
    ]);
    if (vendor) {
      const maxConcentration = (dependencies ?? []).reduce(
        (max, d) => Math.max(max, Number(d.concentration_pct ?? 0)),
        0,
      );
      const score = calculateInherentRisk({
        serviceCriticality: vendor.service_criticality,
        dataSensitivity: vendor.data_sensitivity,
        systemAccess: vendor.system_access,
        geographicExposure: vendor.geographic_exposure,
        ...(maxConcentration > 0
          ? { dependencyConcentration: Math.max(1, Math.ceil(maxConcentration / 20)) }
          : {}),
      });
      if (score.score !== null && score.band) {
        const { error: scoreError } = await supabase.from("risk_score_record").insert({
          assessment_id: parsed.data.assessmentId,
          calculation_version: score.calculationVersion,
          inherent_score: score.score,
          inherent_band: score.band.key,
          breakdown: { breakdown: score.breakdown, missing: score.missing },
        });
        if (scoreError) return actionError(scoreError);
      }
    }

    await writeAudit(supabase, session.userId, "recommendation.recorded", "assessment", parsed.data.assessmentId, {
      recommendation: parsed.data.recommendation,
    });
    revalidatePath(`/assessments/${parsed.data.assessmentId}`);
    return actionSuccess("Recommendation recorded. Awaiting approver decision.");
  } catch (error) {
    return actionError(error);
  }
}

export async function requestChanges(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("recommendation.submit");
    const parsed = z
      .object({
        assessmentId: z.guid(),
        reason: z.string().trim().min(5),
      })
      .safeParse({
        assessmentId: formData.get("assessmentId"),
        reason: formData.get("reason"),
      });
    if (!parsed.success) return actionError(new Error("Record a reason of at least 5 characters."));
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("assessment")
      .update({
        status: "draft",
        submitted_at: null,
        reviewer_rationale: parsed.data.reason,
        recommendation_by: session.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.assessmentId)
      .in("status", ["vendor_complete", "in_review"])
      .select("id")
      .maybeSingle();
    if (error) return actionError(error);
    if (!data) return actionError(new Error("Only a submitted or in-review assessment can be returned to the vendor."));
    await writeAudit(supabase, session.userId, "assessment.changes_requested", "assessment", parsed.data.assessmentId, {
      reason: parsed.data.reason,
    });
    revalidatePath(`/assessments/${parsed.data.assessmentId}`);
    return actionSuccess("Assessment returned to the vendor for completion. Prior decision history is unchanged.");
  } catch (error) {
    return actionError(error);
  }
}

export async function recordDecision(_state: ActionState, formData: FormData): Promise<ActionState> {
  let decidedAssessmentId: string | null = null;
  try {
    const session = await requireSession("decision.record");
    const parsed = decisionSchema.safeParse({
      assessmentId: formData.get("assessmentId"),
      decision: formData.get("decision"),
      rationale: formData.get("rationale"),
      reassessmentHorizonDays: formData.get("reassessmentHorizonDays")
        ? Number(formData.get("reassessmentHorizonDays"))
        : undefined,
    });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid decision."));

    const supabase = await createClient();
    const { data: assessment, error: lookupError } = await supabase
      .from("assessment")
      .select("id, vendor_id, status")
      .eq("id", parsed.data.assessmentId)
      .maybeSingle();
    if (lookupError) return actionError(lookupError);
    if (!assessment) return actionError(new Error("Assessment not found."));
    if (assessment.status !== "in_review") {
      return actionError(new Error("Only an assessment with a recorded recommendation can be decided."));
    }

    const horizon = parsed.data.reassessmentHorizonDays ? Number(parsed.data.reassessmentHorizonDays) : null;
    if (horizon !== null && (!Number.isInteger(horizon) || horizon < 1)) {
      return actionError(new Error("Review horizon must be a positive whole number of days."));
    }
    const { error } = await supabase
      .from("assessment")
      .update({
        status: "decision",
        decision: parsed.data.decision,
        decision_rationale: parsed.data.rationale,
        decision_by: session.userId,
        decision_at: new Date().toISOString(),
        reassessment_horizon_days: horizon,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.assessmentId);
    if (error) return actionError(error);

    if (horizon !== null) {
      const nextDate = new Date(Date.now() + horizon * 86_400_000).toISOString().slice(0, 10);
      await supabase
        .from("vendor")
        .update({ next_reassessment_date: nextDate, updated_at: new Date().toISOString() })
        .eq("id", assessment.vendor_id);
    }

    if (parsed.data.decision === "conditional") {
      const { error: actionErrorResult } = await supabase.from("remediation_action").insert({
        vendor_id: assessment.vendor_id,
        title: "Conditional approval follow-up",
        owner_name: "Assigned reviewer",
        due_date: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
        status: "open",
      });
      if (actionErrorResult) return actionError(actionErrorResult);
    }

    await writeAudit(supabase, session.userId, "decision.recorded", "assessment", parsed.data.assessmentId, {
      decision: parsed.data.decision,
      horizonDays: horizon,
    });
    revalidatePath(`/assessments/${parsed.data.assessmentId}`);
    revalidatePath(`/vendors/${assessment.vendor_id}`);
    decidedAssessmentId = parsed.data.assessmentId;
  } catch (error) {
    return actionError(error);
  }
  if (decidedAssessmentId) redirect(`/assessments/${decidedAssessmentId}?decided=1`);
  return actionSuccess("Human decision recorded.");
}

export async function triggerReassessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("assessment.issue");
    const parsed = z
      .object({
        vendorId: z.guid(),
        reason: z.string().trim().min(5),
        dueDate: z.iso.date().optional(),
      })
      .safeParse({
        vendorId: formData.get("vendorId"),
        reason: formData.get("reason"),
        dueDate: formData.get("dueDate") || undefined,
      });
    if (!parsed.success) return actionError(new Error("Provide a reason of at least 5 characters."));

    const supabase = await createClient();
    const { data: template, error: templateError } = await supabase
      .from("questionnaire_template")
      .select("id")
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    if (templateError) return actionError(templateError);
    if (!template) return actionError(new Error("No active questionnaire template is configured."));

    const { data: existing, error: versionError } = await supabase
      .from("assessment")
      .select("version")
      .eq("vendor_id", parsed.data.vendorId)
      .order("version", { ascending: false })
      .limit(1);
    if (versionError) return actionError(versionError);
    const version = (existing?.[0]?.version ?? 0) + 1;

    const { data: assessment, error } = await supabase
      .from("assessment")
      .insert({
        vendor_id: parsed.data.vendorId,
        template_id: template.id,
        version,
        status: "draft",
        due_date: parsed.data.dueDate ?? null,
      })
      .select("id")
      .single();
    if (error) return actionError(error);

    const { error: triggerError } = await supabase.from("reassessment_trigger").insert({
      vendor_id: parsed.data.vendorId,
      assessment_id: assessment.id,
      reason: parsed.data.reason,
      triggered_by: session.userId,
    });
    if (triggerError) return actionError(triggerError);

    await writeAudit(supabase, session.userId, "reassessment.triggered", "assessment", assessment.id, {
      vendorId: parsed.data.vendorId,
      version,
      reason: parsed.data.reason,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess(`New assessment version ${version} created. Prior history is preserved.`);
  } catch (error) {
    return actionError(error);
  }
}
