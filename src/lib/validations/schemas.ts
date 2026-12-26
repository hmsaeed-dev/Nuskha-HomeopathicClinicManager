import { z } from 'zod';

export const relationTypeSchema = z.enum(['s/o', 'w/o', 'd/o']);
export const genderSchema = z.enum(['Male', 'Female', 'Child']);
export const reactionTypeSchema = z.enum([
  'Decline',
  'No Change',
  'Improved',
  'First Visit',
]);
export const dispensingVehicleSchema = z.enum([
  'Pills (Globules)',
  'Drops (Water)',
  'Powder (Packets)',
  'Mother Tincture',
]);
export const feeStatusSchema = z.enum(['Paid', 'Free', 'Due']);

export const createPatientSchema = z.object({
  fullName: z.string().trim().min(1, 'Patient full name is required').max(150),
  relationType: relationTypeSchema,
  relativeName: z.string().trim().min(1, 'Relative name is required').max(150),
  age: z.coerce.number().int().min(0).max(150),
  gender: genderSchema,
  phone: z.string().trim().max(30).default(''),
  locality: z.string().trim().min(1, 'Locality is required').max(120),
  initialFee: z.coerce.number().min(0).max(1000000).optional(),
});

export const updatePatientSchema = z.object({
  fullName: z.string().trim().min(1, 'Patient full name is required').max(150),
  relationType: relationTypeSchema,
  relativeName: z.string().trim().min(1, 'Relative name is required').max(150),
  age: z.coerce.number().int().min(0).max(150),
  gender: genderSchema,
  phone: z.string().trim().max(30).default(''),
  locality: z.string().trim().min(1, 'Locality is required').max(120),
});

export const prescriptionItemSchema = z.object({
  id: z.string().trim().max(50).optional(),
  remedy: z.string().trim().min(1, 'Remedy name is required').max(150),
  potency: z.string().trim().min(1, 'Potency is required').max(50),
  vehicle: dispensingVehicleSchema,
  dosage: z.string().trim().max(250).default(''),
  isRepeat: z.boolean().optional(),
});

export const createVisitSchema = z.object({
  reaction: reactionTypeSchema,
  symptoms: z.string().trim().max(10000).default(''),
  prescriptions: z.array(prescriptionItemSchema).default([]),
  durationDays: z.coerce.number().int().min(1).max(365).optional(),
  fee: z.coerce.number().min(0).max(1000000),
  feeStatus: feeStatusSchema,
  idempotencyKey: z.string().trim().min(1).max(64).optional(),
});

export const updateClinicSettingsSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  doctorName: z.string().trim().min(1).max(120).optional(),
  subtitle: z.string().trim().min(1).max(200).optional(),
  licenseNumber: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(250).optional(),
  currency: z.string().trim().min(1).max(20).optional(),
  defaultConsultationFee: z.coerce.number().min(0).max(1000000).optional(),
  defaultCourseDays: z.coerce.number().int().min(1).max(365).optional(),
  availableCourseDurations: z.array(z.coerce.number().int().min(1).max(365)).min(1).optional(),
});
