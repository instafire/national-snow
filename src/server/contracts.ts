import { z } from "zod";
import { CONTRACT_STATUSES } from "../lib/statuses";
import { db } from "./db";

const date = z.iso.date().nullable().default(null);
const contract = z.object({
  plan: z.string().trim().min(1).max(80).default("Seasonal"),
  season: z.string().trim().min(1).max(40).default("Nov–Apr"),
  status: z.enum(CONTRACT_STATUSES).default("active"),
  price_cents: z.number().int().nonnegative().nullable().default(null),
  start_date: date,
  end_date: date,
  trigger_cm: z.number().int().min(1).max(15).default(5),
  response_hrs: z.number().int().min(1).max(24).default(2),
});

export function validateContract(propertyId: number, input: unknown, excludeId = 0) {
  const result = contract.safeParse(input);
  if (!result.success)
    return { error: "Check the dates, status, price, trigger (1–15 cm) and response (1–24 hours)." } as const;
  const k = result.data;
  if (k.start_date && k.end_date && k.end_date < k.start_date)
    return { error: "End date must follow start date." } as const;
  if (
    k.status === "active" &&
    db
      .query(
        `SELECT id FROM contracts WHERE property_id=? AND status='active' AND id!=?
       AND COALESCE(start_date,'0000-01-01')<=? AND COALESCE(end_date,'9999-12-31')>=?`,
      )
      .get(propertyId, excludeId, k.end_date ?? "9999-12-31", k.start_date ?? "0000-01-01")
  )
    return {
      error:
        "Another active agreement covers these dates. Check the start and end dates, or save the renewal as pending.",
      conflict: true,
    } as const;
  return {
    values: [k.plan, k.season, k.trigger_cm, k.response_hrs, k.status, k.price_cents, k.start_date, k.end_date],
  } as const;
}
