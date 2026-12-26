import {
  DISPENSING_VEHICLE_VALUES,
  getReactionMeta,
  POTENCIES,
  REACTIONS,
  type DispensingVehicle,
  type ReactionType,
} from "./vocab";

// Re-exported so existing callers keep working while the vocabulary registry
// remains the only place where these values are declared.
export {
  DEMOGRAPHIC_COHORTS,
  DURATION_PRESETS,
  FEE_STATUSES,
  FEE_STATUS_VALUES,
  GENDERS,
  getDurationOptions,
  getFeeStatusMeta,
  getGenderLabel,
  getReactionMeta,
  getRelationLabel,
  POTENCIES,
  RELATIONS,
  REACTIONS,
  REACTION_TYPES,
  VEHICLES,
} from "./vocab";

export type { ReactionOption as ReactionMeta } from "./vocab";

/** Visual metadata and styling classes for clinical reactions */
export const REACTION_CONFIG = Object.fromEntries(
  REACTIONS.map((reaction) => [reaction.value, getReactionMeta(reaction.value)])
) as Record<ReactionType, ReturnType<typeof getReactionMeta>>;

/** Homoeopathic Dispensing Vehicles */
export const DISPENSING_VEHICLES: readonly DispensingVehicle[] =
  DISPENSING_VEHICLE_VALUES;

/** Common Potencies */
export const COMMON_POTENCIES: readonly string[] = POTENCIES;

/** Placeholder text of the visit that registration opens. */
export const REGISTRATION_SYMPTOMS = "Walk-in registration";

/** True for a visit that holds only a token and fee: the patient was never seen. */
export function isRegistrationOnly(visit: {
  symptoms: string;
  durationDays?: number;
  prescriptions: readonly unknown[];
}): boolean {
  return (
    visit.symptoms === REGISTRATION_SYMPTOMS &&
    visit.durationDays === undefined &&
    visit.prescriptions.length === 0
  );
}

/**
 * Geographic Locality Presets
 */
export const LOCALITY_PRESETS: readonly string[] = [
  "Taxila Cantt",
  "Mohallah Farooqia",
  "Wah Model Town",
  "Lala Rukh",
  "Sarai Kala",
  "Museum Road",
  "Faisal Hills",
] as const;
