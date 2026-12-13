import { createContext, useContext } from "react";
import type {
  PaymentCategory,
  PaymentMethod,
  PaymentStatus,
  ResidentRegistration,
} from "../../lib/residents";

export interface RegistrationInput {
  token: string;
  studentRecordId: string;
  studentId: string;
  studentName: string;
  college: string;
  propertyId: string;
  propertyName: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  roomId: string;
  roomName: string;
  bedId: string;
  bedLabel: string;
  joiningDate: string;
  monthlyRent: number;
  securityDeposit: number;
  dueDay: number;
}

export interface PaymentInput {
  amount: number;
  date?: string;
  method: PaymentMethod;
  category: PaymentCategory;
  period?: string;
  reference?: string;
  notes?: string;
  status: PaymentStatus;
}

export interface ResidentActionResult {
  ok: boolean;
  error?: string;
  registration?: ResidentRegistration;
}

export interface ResidentContextValue {
  registrations: ResidentRegistration[];
  registrationsLoading: boolean;
  registrationsError: string | null;
  paymentsLoading: boolean;
  paymentsError: string | null;
  refreshRegistrations: () => Promise<void>;
  refreshPayments: () => Promise<void>;
  createRegistration: (input: RegistrationInput) => Promise<ResidentActionResult>;
  confirmRegistration: (id: string) => Promise<ResidentActionResult>;
  declineRegistration: (id: string, reason?: string) => Promise<ResidentActionResult>;
  finalizeRegistration: (id: string) => Promise<ResidentActionResult>;
  checkoutResident: (
    id: string,
    details?: { date: string; note?: string }
  ) => Promise<ResidentActionResult>;
  updateResident: (id: string, patch: Partial<ResidentRegistration>) => void;
  recordPayment: (
    admissionId: string,
    payment: PaymentInput
  ) => Promise<ResidentActionResult>;
  registrationsForStudent: (studentId: string) => ResidentRegistration[];
}

export const ResidentContext = createContext<ResidentContextValue | null>(null);

export function useResidents(): ResidentContextValue {
  const context = useContext(ResidentContext);
  if (!context) throw new Error("useResidents must be used inside ResidentProvider");
  return context;
}
