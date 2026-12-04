/**
 * Zod v4 input schemas for VRAP mutations.
 *
 * These validate untrusted input at the application boundary. They do not
 * replace server-side authorization (see ./authz.ts) or database RLS.
 * Evidence fields are METADATA ONLY: `filenameReference` is a reference, not
 * an upload or a stored file.
 */

import { z } from "zod";

const uuid = z.uuid();
const shortText = z.string().trim().min(1).max(200);
const rationaleText = z.string().trim().min(3).max(4000);
const optionalNote = z.string().trim().max(4000);
const rating = z.number().int().min(1).max(5).default(1);

export const vendorSchema = z
  .object({
    name: shortText,
    category: shortText.optional(),
    location: shortText.optional(),
    ownerName: shortText.optional(),
    contact: shortText.optional(),
    notes: optionalNote.optional(),
    personalData: z.boolean().default(false),
    aiUse: z.boolean().default(false),
    serviceCriticality: rating,
    dataSensitivity: rating,
    systemAccess: rating,
    geographicExposure: rating,
  })
  .strict();

export const responseUpdateSchema = z
  .object({
    assessmentId: uuid,
    questionId: uuid,
    answer: z.enum(["yes", "partial", "no", "na"]),
    comment: optionalNote.optional(),
  })
  .strict();

export const evidenceSchema = z
  .object({
    vendorId: uuid,
    title: shortText,
    type: shortText,
    filenameReference: shortText,
    owner: shortText.optional(),
    validUntil: z.iso.date().optional(),
  })
  .strict();

export const decisionSchema = z
  .object({
    assessmentId: uuid,
    decision: z.enum(["approved", "conditional", "on_hold", "rejected"]),
    rationale: rationaleText,
    reassessmentHorizonDays: z.number().int().min(1).optional(),
  })
  .strict();

export const exceptionSchema = z
  .object({
    vendorId: uuid,
    title: shortText,
    rationale: rationaleText,
    compensatingControls: optionalNote.optional(),
    expiryDate: z.iso.date(),
  })
  .strict();

export const actionSchema = z
  .object({
    vendorId: uuid,
    findingId: uuid.optional(),
    title: shortText,
    ownerName: shortText,
    dueDate: z.iso.date().optional(),
  })
  .strict();

export type VendorInput = z.infer<typeof vendorSchema>;
export type ResponseUpdateInput = z.infer<typeof responseUpdateSchema>;
export type EvidenceInput = z.infer<typeof evidenceSchema>;
export type DecisionInput = z.infer<typeof decisionSchema>;
export type ExceptionInput = z.infer<typeof exceptionSchema>;
export type ActionInput = z.infer<typeof actionSchema>;
