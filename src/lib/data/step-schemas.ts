import { z } from "zod";
import { ACTION_TYPES } from "@/lib/mission-engine/types";

const trimmed = (max: number) => z.string().trim().max(max);

export const stepCreateSchema = z.object({
  title: z.string().trim().min(3, "3 caractères minimum.").max(120, "120 caractères maximum."),
  stepType: z.enum(ACTION_TYPES),
});

export const stepUpdateSchema = z.object({
  title: z.string().trim().min(3, "3 caractères minimum.").max(120, "120 caractères maximum."),
  stepType: z.enum(ACTION_TYPES),
  objective: trimmed(400).optional().or(z.literal("")),
  context: trimmed(1500).optional().or(z.literal("")),
  instruction: trimmed(1500).optional().or(z.literal("")),
  estimatedMinutes: z.coerce.number().int("Nombre entier attendu.").min(1, "1 minute minimum.").max(240, "240 minutes maximum."),
  maxScore: z.coerce.number().int("Nombre entier attendu.").min(0, "0 minimum.").max(100, "100 maximum."),
  isOptional: z.union([z.literal("on"), z.literal("")]).optional(),
  successCriteria: trimmed(1000).optional().or(z.literal("")),
  feedbackSuccess: trimmed(1000).optional().or(z.literal("")),
  feedbackPartial: trimmed(1000).optional().or(z.literal("")),
  feedbackFailure: trimmed(1000).optional().or(z.literal("")),
});

export const stepIdSchema = z.object({ stepId: z.string().min(1) });
export const reorderSchema = z.object({ orderedIds: z.array(z.string().min(1)).min(1).max(60) });
