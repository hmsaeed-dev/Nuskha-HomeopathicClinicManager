import { PRODUCT } from '../../desktop/product';

/**
 * Single Source of Truth (SSOT) - Clinic Configuration
 * Starting values for a new clinic, which then edits them in Settings. They must
 * never name a real clinic. The software's own identity is in desktop/product.ts.
 */
export interface ClinicConfig {
  name: string;
  doctorName: string;
  subtitle: string;
  licenseNumber?: string;
  phone?: string;
  address?: string;
  currency: string;
  defaultConsultationFee: number;
  defaultCourseDays: number;
  sessionTimings: string;
  availableCourseDurations: number[];
}

export const CLINIC_CONFIG: ClinicConfig = {
  name: process.env.NEXT_PUBLIC_CLINIC_NAME || 'Homoeopathic Clinic',
  doctorName: process.env.NEXT_PUBLIC_DOCTOR_NAME || 'Doctor',
  subtitle: process.env.NEXT_PUBLIC_CLINIC_SUBTITLE || 'Homoeopathic Clinic',
  licenseNumber: process.env.NEXT_PUBLIC_CLINIC_LICENSE || '',
  phone: process.env.NEXT_PUBLIC_CLINIC_PHONE || '',
  address: process.env.NEXT_PUBLIC_CLINIC_ADDRESS || '',
  currency: process.env.NEXT_PUBLIC_CURRENCY || 'Rs.',
  defaultConsultationFee: Number(process.env.NEXT_PUBLIC_DEFAULT_FEE) || 500,
  defaultCourseDays: 15,
  sessionTimings: 'Morning & Evening Sessions',
  availableCourseDurations: [3, 7, 15, 21, 30],
};

/** The clinic's name, for clinics set up when it still defaulted to "Nuskha". */
export function getClinicName({ name, subtitle }: ClinicConfig): string {
  return name.trim() === PRODUCT.name ? subtitle : name;
}
