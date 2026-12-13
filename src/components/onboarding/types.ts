export type StayIntent = "new" | "existing";

export type AccommodationType = "Boys" | "Girls" | "Co-living";

export interface Preferences {
  fullName: string;
  phone: string;
  university: string;
  locality: string;
  accommodation: AccommodationType | "";
  emergencyContactName: string;
  emergencyContactPhone: string;
  currentHostel: string;
  currentLocality: string;
}

export interface OnboardingErrors {
  intent?: string;
  fullName?: string;
  phone?: string;
  university?: string;
  locality?: string;
  accommodation?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  currentHostel?: string;
  currentLocality?: string;
}
