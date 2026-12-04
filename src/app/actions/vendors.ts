"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import { vendorSchema } from "@/lib/domain/validation";
import { writeAudit } from "@/lib/data/queries";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

const dependencySchema = z.object({
  vendorId: z.guid(),
  serviceId: z.guid(),
  dependencyType: z.enum(["primary", "partial", "backup"]),
  concentrationPct: z.string().trim().optional(),
});
const resilienceSchema = z.object({
  vendorId: z.guid(),
  continuityPlanStatus: z.enum(["none", "draft", "approved"]),
  lastExerciseDate: z.string().optional(),
  lastExerciseOutcome: z.enum(["passed", "partial", "failed", "not_tested"]).optional(),
  rtoHours: z.string().optional(),
  notes: z.string().optional(),
});

function optionalDate(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

export async function createVendor(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("vendor.create");
    const parsed = vendorSchema.safeParse({
      name: formData.get("name"),
      category: formData.get("category") || undefined,
      location: formData.get("location") || undefined,
      ownerName: formData.get("ownerName") || undefined,
      contact: formData.get("contact") || undefined,
      notes: formData.get("notes") || undefined,
      personalData: formData.get("personalData") === "on",
      aiUse: formData.get("aiUse") === "on",
      serviceCriticality: Number(formData.get("serviceCriticality") ?? 1),
      dataSensitivity: Number(formData.get("dataSensitivity") ?? 1),
      systemAccess: Number(formData.get("systemAccess") ?? 1),
      geographicExposure: Number(formData.get("geographicExposure") ?? 1),
    });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid vendor details."));

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("vendor")
      .insert({
        name: parsed.data.name,
        category: parsed.data.category ?? null,
        location: parsed.data.location ?? null,
        owner_name: parsed.data.ownerName ?? null,
        contact: parsed.data.contact ?? null,
        notes: parsed.data.notes ?? null,
        personal_data: parsed.data.personalData,
        ai_use: parsed.data.aiUse,
        service_criticality: parsed.data.serviceCriticality,
        data_sensitivity: parsed.data.dataSensitivity,
        system_access: parsed.data.systemAccess,
        geographic_exposure: parsed.data.geographicExposure,
        lifecycle_status: "active",
      })
      .select("id")
      .single();
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "vendor.intake", "vendor", data.id, { name: parsed.data.name });

    if (formData.get("startAssessment") === "on") {
      const { data: template, error: templateError } = await supabase
        .from("questionnaire_template")
        .select("id")
        .eq("active", true)
        .limit(1)
        .maybeSingle();
      if (templateError) return actionError(templateError);
      if (!template) return actionError(new Error("No active questionnaire template is configured."));
      const dueDate = optionalDate(formData.get("assessmentDueDate")?.toString());
      const { data: assessment, error: assessmentError } = await supabase
        .from("assessment")
        .insert({
          vendor_id: data.id,
          template_id: template.id,
          version: 1,
          status: "draft",
          due_date: dueDate,
        })
        .select("id")
        .single();
      if (assessmentError) return actionError(assessmentError);
      await writeAudit(supabase, session.userId, "assessment.issued", "assessment", assessment.id, {
        vendorId: data.id,
        version: 1,
      });
    }

    revalidatePath("/vendors");
    return actionSuccess("Vendor registered.");
  } catch (error) {
    return actionError(error);
  }
}

export async function updateVendor(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("vendor.update");
    const parsed = vendorSchema
      .extend({
        id: z.guid(),
        lifecycleStatus: z.enum(["active", "under_review", "on_hold", "offboarded"]),
      })
      .safeParse({
        id: formData.get("id"),
        name: formData.get("name"),
        category: formData.get("category") || undefined,
        location: formData.get("location") || undefined,
        ownerName: formData.get("ownerName") || undefined,
        contact: formData.get("contact") || undefined,
        notes: formData.get("notes") || undefined,
        personalData: formData.get("personalData") === "on",
        aiUse: formData.get("aiUse") === "on",
        serviceCriticality: Number(formData.get("serviceCriticality") ?? 1),
        dataSensitivity: Number(formData.get("dataSensitivity") ?? 1),
        systemAccess: Number(formData.get("systemAccess") ?? 1),
        geographicExposure: Number(formData.get("geographicExposure") ?? 1),
        lifecycleStatus: formData.get("lifecycleStatus"),
      });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid vendor details."));

    const supabase = await createClient();
    const { error } = await supabase
      .from("vendor")
      .update({
        name: parsed.data.name,
        category: parsed.data.category ?? null,
        location: parsed.data.location ?? null,
        owner_name: parsed.data.ownerName ?? null,
        contact: parsed.data.contact ?? null,
        notes: parsed.data.notes ?? null,
        personal_data: parsed.data.personalData,
        ai_use: parsed.data.aiUse,
        service_criticality: parsed.data.serviceCriticality,
        data_sensitivity: parsed.data.dataSensitivity,
        system_access: parsed.data.systemAccess,
        geographic_exposure: parsed.data.geographicExposure,
        lifecycle_status: parsed.data.lifecycleStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id);
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "vendor.updated", "vendor", parsed.data.id, {
      lifecycleStatus: parsed.data.lifecycleStatus,
    });
    revalidatePath(`/vendors/${parsed.data.id}`);
    revalidatePath("/vendors");
    return actionSuccess("Vendor profile updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function mapService(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("vendor.update");
    const parsed = dependencySchema.safeParse({
      vendorId: formData.get("vendorId"),
      serviceId: formData.get("serviceId"),
      dependencyType: formData.get("dependencyType"),
      concentrationPct: formData.get("concentrationPct") || undefined,
    });
    if (!parsed.success) return actionError(new Error("Select a service and a valid dependency type."));
    const concentration = parsed.data.concentrationPct ? Number(parsed.data.concentrationPct) : null;
    if (concentration !== null && (!Number.isFinite(concentration) || concentration < 0 || concentration > 100)) {
      return actionError(new Error("Concentration must be between 0 and 100."));
    }

    const supabase = await createClient();
    const { error } = await supabase.from("vendor_service_dependency").insert({
      vendor_id: parsed.data.vendorId,
      service_id: parsed.data.serviceId,
      dependency_type: parsed.data.dependencyType,
      concentration_pct: concentration,
    });
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "service.mapped", "vendor", parsed.data.vendorId, {
      serviceId: parsed.data.serviceId,
      dependencyType: parsed.data.dependencyType,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess("Service dependency mapped.");
  } catch (error) {
    return actionError(error);
  }
}

export async function removeServiceMapping(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("vendor.update");
    const parsed = z.object({ vendorId: z.guid(), serviceId: z.guid() }).safeParse({
      vendorId: formData.get("vendorId"),
      serviceId: formData.get("serviceId"),
    });
    if (!parsed.success) return actionError(new Error("Invalid mapping."));
    const supabase = await createClient();
    const { error } = await supabase
      .from("vendor_service_dependency")
      .delete()
      .eq("vendor_id", parsed.data.vendorId)
      .eq("service_id", parsed.data.serviceId);
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "service.unmapped", "vendor", parsed.data.vendorId, {
      serviceId: parsed.data.serviceId,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess("Dependency removed.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createService(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("vendor.update");
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(200),
        criticality: z.number().int().min(1).max(5),
        ownerName: z.string().trim().max(200).optional(),
        description: z.string().trim().max(2000).optional(),
      })
      .safeParse({
        name: formData.get("name"),
        criticality: Number(formData.get("criticality")),
        ownerName: formData.get("ownerName") || undefined,
        description: formData.get("description") || undefined,
      });
    if (!parsed.success) return actionError(new Error(parsed.error.issues[0]?.message ?? "Invalid service details."));

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("business_service")
      .insert({
        name: parsed.data.name,
        criticality: parsed.data.criticality,
        owner_name: parsed.data.ownerName ?? null,
        description: parsed.data.description ?? null,
      })
      .select("id")
      .single();
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "service.created", "business_service", data.id, {
      name: parsed.data.name,
      criticality: parsed.data.criticality,
    });
    revalidatePath("/services");
    return actionSuccess("Business service added to the catalogue.");
  } catch (error) {
    return actionError(error);
  }
}

export async function saveResilience(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("resilience.update");
    const parsed = resilienceSchema.safeParse({
      vendorId: formData.get("vendorId"),
      continuityPlanStatus: formData.get("continuityPlanStatus"),
      lastExerciseDate: formData.get("lastExerciseDate") || undefined,
      lastExerciseOutcome: formData.get("lastExerciseOutcome") || undefined,
      rtoHours: formData.get("rtoHours") || undefined,
      notes: formData.get("notes") || undefined,
    });
    if (!parsed.success) return actionError(new Error("Invalid resilience record."));
    const rto = parsed.data.rtoHours ? Number(parsed.data.rtoHours) : null;
    if (rto !== null && (!Number.isFinite(rto) || rto < 0)) return actionError(new Error("RTO cannot be negative."));

    const supabase = await createClient();
    const { error } = await supabase.from("resilience_record").upsert({
      vendor_id: parsed.data.vendorId,
      continuity_plan_status: parsed.data.continuityPlanStatus,
      last_exercise_date: optionalDate(parsed.data.lastExerciseDate),
      last_exercise_outcome: parsed.data.lastExerciseOutcome ?? null,
      rto_hours: rto,
      notes: parsed.data.notes ?? null,
      readiness_status: "partially_ready",
      readiness_reasons: [],
      updated_at: new Date().toISOString(),
    });
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "resilience.updated", "vendor", parsed.data.vendorId, {
      continuityPlanStatus: parsed.data.continuityPlanStatus,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess("Resilience record saved.");
  } catch (error) {
    return actionError(error);
  }
}

export async function scheduleReassessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireSession("vendor.update");
    const parsed = z.object({ vendorId: z.guid(), date: z.iso.date() }).safeParse({
      vendorId: formData.get("vendorId"),
      date: formData.get("date"),
    });
    if (!parsed.success) return actionError(new Error("Choose a valid reassessment date."));
    const supabase = await createClient();
    const { error } = await supabase
      .from("vendor")
      .update({ next_reassessment_date: parsed.data.date, updated_at: new Date().toISOString() })
      .eq("id", parsed.data.vendorId);
    if (error) return actionError(error);
    await writeAudit(supabase, session.userId, "reassessment.scheduled", "vendor", parsed.data.vendorId, {
      date: parsed.data.date,
    });
    revalidatePath(`/vendors/${parsed.data.vendorId}`);
    return actionSuccess("Reassessment date recorded.");
  } catch (error) {
    return actionError(error);
  }
}
