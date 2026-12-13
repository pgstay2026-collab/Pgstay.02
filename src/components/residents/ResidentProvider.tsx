import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type {
  PaymentCategory,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  RegistrationStatus,
  ResidentRegistration,
} from "../../lib/residents";
import { ResidentContext } from "./residentContext";
import type {
  PaymentInput,
  RegistrationInput,
  ResidentActionResult,
} from "./residentContext";
import { useAuth } from "../auth/authContext";
import { supabase } from "../../lib/supabase";

interface RpcJsonResponse {
  ok?: boolean;
  status?: string;
  message?: string;
  proposal_id?: string;
  reference_code?: string;
  expires_at?: string;
  admission_id?: string;
  admission_code?: string;
}

function mapProposalStatus(raw: string | null | undefined): RegistrationStatus {
  switch (raw) {
    case "Awaiting Student Confirmation":
      return "Pending";
    case "Student Confirmed":
      return "Confirmed";
    case "Student Declined":
    case "Expired":
    case "Cancelled":
      return "Declined";
    case "Finalized":
      return "Active";
    default:
      return "Pending";
  }
}

function mapAdmissionStatus(raw: string | null | undefined): RegistrationStatus {
  switch (raw) {
    case "Active":
      return "Active";
    case "Completed":
    case "Cancelled":
      return "Checked Out";
    default:
      return "Active";
  }
}

function parseRpcPayload(raw: unknown): RpcJsonResponse {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as RpcJsonResponse;
  }
  return {};
}

function toPaymentMethod(raw: string | null | undefined): PaymentMethod {
  if (raw === "Cash" || raw === "Bank transfer" || raw === "UPI") return raw;
  return "Cash";
}

function toPaymentCategory(raw: string | null | undefined): PaymentCategory {
  if (raw === "Rent" || raw === "Security Deposit" || raw === "Other") return raw;
  return "Rent";
}

function toPaymentStatus(raw: string | null | undefined): PaymentStatus {
  if (raw === "Paid" || raw === "Pending" || raw === "Overdue") return raw;
  return "Paid";
}

interface PaymentRowInput {
  id: string;
  admission_id: string;
  amount: number;
  payment_date: string | null;
  payment_method: string;
  category: string;
  period_label: string | null;
  reference_number: string | null;
  notes?: string | null;
  status: string;
  created_at: string;
}

function groupPaymentsByAdmission(
  rows: PaymentRowInput[],
  includeNotes: boolean
): Map<string, PaymentRecord[]> {
  const map = new Map<string, PaymentRecord[]>();
  for (const row of rows) {
    const record: PaymentRecord = {
      id: row.id,
      period: row.period_label?.trim() || row.category,
      amount: Number(row.amount ?? 0),
      dueDate: row.payment_date ?? row.created_at,
      paidDate: row.payment_date ?? undefined,
      method: toPaymentMethod(row.payment_method),
      category: toPaymentCategory(row.category),
      status: toPaymentStatus(row.status),
      reference: row.reference_number?.trim() || undefined,
      notes: includeNotes ? row.notes?.trim() || undefined : undefined,
      createdAt: row.created_at,
    };
    const existing = map.get(row.admission_id);
    if (existing) {
      existing.push(record);
    } else {
      map.set(row.admission_id, [record]);
    }
  }
  return map;
}

export function ResidentProvider({ children }: { children: ReactNode }) {
  const { role, ownerRecord, studentRecord, profile } = useAuth();
  const [registrations, setRegistrations] = useState<ResidentRegistration[]>([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(true);
  const [registrationsError, setRegistrationsError] = useState<string | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);

  const loadOwnerRegistrations = useCallback(async (ownerId: string) => {
    const [proposalsRes, admissionsRes, paymentsRes] = await Promise.all([
      supabase
        .from("owner_admission_proposal_details")
        .select("*")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false }),
      supabase
        .from("admissions")
        .select("*")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false }),
      supabase
        .from("admission_payments")
        .select(
          "id, admission_id, amount, payment_date, payment_method, category, period_label, reference_number, notes, status, created_at"
        )
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false }),
    ]);

    if (proposalsRes.error) {
      return {
        ok: false as const,
        error: proposalsRes.error.message || "Unable to load registration requests.",
      };
    }
    if (admissionsRes.error) {
      return {
        ok: false as const,
        error: admissionsRes.error.message || "Unable to load active residents.",
      };
    }

    const paymentsByAdmission = paymentsRes.error
      ? new Map<string, PaymentRecord[]>()
      : groupPaymentsByAdmission(paymentsRes.data ?? [], true);

    const proposalById = new Map(
      (proposalsRes.data ?? []).map((p) => [p.id ?? "", p])
    );

    const studentIds = Array.from(
      new Set([
        ...(proposalsRes.data ?? []).map((p) => p.student_id).filter(Boolean),
        ...(admissionsRes.data ?? []).map((a) => a.student_id).filter(Boolean),
      ])
    ) as string[];

    const studentCodeById = new Map<string, { code: string; university: string }>();
    if (studentIds.length > 0) {
      const { data: studentRows } = await supabase
        .from("students")
        .select("id, student_code, university")
        .in("id", studentIds);

      for (const s of studentRows ?? []) {
        studentCodeById.set(s.id, {
          code: s.student_code,
          university: s.university ?? "",
        });
      }
    }

    const admissionRecords: ResidentRegistration[] = (admissionsRes.data ?? []).map(
      (adm) => {
        const linkedProposal = proposalById.get(adm.proposal_id);
        const studentInfo = studentCodeById.get(adm.student_id);
        return {
          id: adm.id,
          sourceKind: "admission",
          admissionCode: adm.admission_code,
          referenceCode: linkedProposal?.reference_code ?? undefined,
          token: adm.admission_code,
          studentRecordId: adm.student_id,
          studentId: studentInfo?.code ?? adm.admission_code,
          studentName: linkedProposal?.student_name ?? "Resident",
          college: linkedProposal?.student_university ?? studentInfo?.university ?? "",
          propertyId: adm.property_id,
          propertyName: adm.property_name,
          propertyArea: adm.property_area ?? undefined,
          ownerName: profile?.full_name ?? "Property Owner",
          ownerPhone: profile?.phone ?? "",
          ownerEmail: profile?.email ?? "",
          roomId: adm.room_id,
          roomName: adm.room_label,
          bedId: adm.bed_id,
          bedLabel: adm.bed_number,
          joiningDate: adm.check_in_date,
          monthlyRent: Number(adm.monthly_rent ?? 0),
          securityDeposit: Number(adm.security_deposit ?? 0),
          dueDay: Math.min(28, Math.max(1, new Date(adm.check_in_date).getDate() || 5)),
          paymentFrequency: adm.payment_frequency,
          initialPaymentStatus: adm.initial_payment_status,
          status: mapAdmissionStatus(adm.status),
          createdAt: adm.created_at,
          checkoutDate: adm.completed_at ?? adm.cancelled_at ?? undefined,
          checkoutNote: adm.end_reason ?? undefined,
          payments: paymentsByAdmission.get(adm.id) ?? [],
        };
      }
    );

    const openProposalRecords: ResidentRegistration[] = (proposalsRes.data ?? [])
      .filter((p) => p.id && p.status !== "Finalized")
      .map((p) => {
        const studentInfo = p.student_id ? studentCodeById.get(p.student_id) : undefined;
        return {
          id: p.id!,
          sourceKind: "proposal",
          referenceCode: p.reference_code ?? undefined,
          token: p.reference_code ?? p.id!,
          studentRecordId: p.student_id ?? undefined,
          studentId: studentInfo?.code ?? p.reference_code ?? "",
          studentName: p.student_name ?? "Student",
          college: p.student_university ?? studentInfo?.university ?? "",
          propertyId: p.property_id ?? "",
          propertyName: p.property_name ?? "",
          ownerName: profile?.full_name ?? "Property Owner",
          ownerPhone: profile?.phone ?? "",
          ownerEmail: profile?.email ?? "",
          roomId: p.room_id ?? "",
          roomName: p.room_number ? `Room ${p.room_number}` : "Room",
          bedId: p.bed_id ?? "",
          bedLabel: p.bed_number ?? "",
          joiningDate: p.check_in_date ?? "",
          monthlyRent: Number(p.monthly_rent ?? 0),
          securityDeposit: Number(p.security_deposit ?? 0),
          dueDay: Math.min(
            28,
            Math.max(1, p.check_in_date ? new Date(p.check_in_date).getDate() || 5 : 5)
          ),
          paymentFrequency: p.payment_frequency ?? undefined,
          initialPaymentStatus: p.initial_payment_status ?? undefined,
          status: mapProposalStatus(p.status),
          createdAt: p.created_at ?? new Date().toISOString(),
          expiresAt: p.expires_at ?? undefined,
          payments: [],
        };
      });

    return {
      ok: true as const,
      data: [...admissionRecords, ...openProposalRecords],
    };
  }, [profile?.email, profile?.full_name, profile?.phone]);

  const loadStudentRegistrations = useCallback(
    async (studentId: string, studentCode: string) => {
      const [proposalsRes, admissionsRes, paymentsRes] = await Promise.all([
        supabase
          .from("admission_onboarding_proposals")
          .select(
            "id, reference_code, student_id, owner_id, property_id, room_id, bed_id, student_name, student_university, property_name, room_number, room_category, bed_number, check_in_date, expected_check_out_date, monthly_rent, security_deposit, payment_frequency, initial_payment_status, status, owner_initiated_at, student_responded_at, student_decline_reason, finalized_at, cancelled_at, expires_at, created_at, updated_at"
          )
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
        supabase
          .from("admissions")
          .select("*")
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
        supabase
          .from("admission_payments")
          .select(
            "id, admission_id, amount, payment_date, payment_method, category, period_label, reference_number, status, created_at"
          )
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
      ]);

      if (proposalsRes.error) {
        return {
          ok: false as const,
          error: proposalsRes.error.message || "Unable to load your registration requests.",
        };
      }
      if (admissionsRes.error) {
        return {
          ok: false as const,
          error: admissionsRes.error.message || "Unable to load your stay details.",
        };
      }

      const paymentsByAdmission = paymentsRes.error
        ? new Map<string, PaymentRecord[]>()
        : groupPaymentsByAdmission(paymentsRes.data ?? [], false);

      const admissionRecords: ResidentRegistration[] = (admissionsRes.data ?? []).map(
        (adm) => ({
          id: adm.id,
          sourceKind: "admission",
          admissionCode: adm.admission_code,
          token: adm.admission_code,
          studentRecordId: adm.student_id,
          studentId: studentCode,
          studentName: profile?.full_name ?? "Student",
          college: studentRecord?.university ?? "",
          propertyId: adm.property_id,
          propertyName: adm.property_name,
          propertyArea: adm.property_area ?? undefined,
          ownerName: "PGStay Verified Owner",
          ownerPhone: "",
          ownerEmail: "",
          roomId: adm.room_id,
          roomName: adm.room_label,
          bedId: adm.bed_id,
          bedLabel: adm.bed_number,
          joiningDate: adm.check_in_date,
          monthlyRent: Number(adm.monthly_rent ?? 0),
          securityDeposit: Number(adm.security_deposit ?? 0),
          dueDay: Math.min(28, Math.max(1, new Date(adm.check_in_date).getDate() || 5)),
          paymentFrequency: adm.payment_frequency,
          initialPaymentStatus: adm.initial_payment_status,
          status: mapAdmissionStatus(adm.status),
          createdAt: adm.created_at,
          checkoutDate: adm.completed_at ?? adm.cancelled_at ?? undefined,
          checkoutNote: adm.end_reason ?? undefined,
          payments: paymentsByAdmission.get(adm.id) ?? [],
        })
      );

      const openProposals: ResidentRegistration[] = (proposalsRes.data ?? [])
        .filter((p) => p.status !== "Finalized" && p.status !== "Student Declined" && p.status !== "Expired" && p.status !== "Cancelled")
        .map((p) => ({
          id: p.id,
          sourceKind: "proposal",
          referenceCode: p.reference_code,
          token: p.reference_code,
          studentRecordId: p.student_id,
          studentId: studentCode,
          studentName: p.student_name,
          college: p.student_university,
          propertyId: p.property_id,
          propertyName: p.property_name,
          ownerName: "PGStay Verified Owner",
          ownerPhone: "",
          ownerEmail: "",
          roomId: p.room_id,
          roomName: `Room ${p.room_number}`,
          bedId: p.bed_id,
          bedLabel: p.bed_number,
          joiningDate: p.check_in_date,
          monthlyRent: Number(p.monthly_rent ?? 0),
          securityDeposit: Number(p.security_deposit ?? 0),
          dueDay: Math.min(28, Math.max(1, new Date(p.check_in_date).getDate() || 5)),
          paymentFrequency: p.payment_frequency,
          initialPaymentStatus: p.initial_payment_status,
          status: mapProposalStatus(p.status),
          createdAt: p.created_at,
          expiresAt: p.expires_at,
          payments: [],
        }));

      return {
        ok: true as const,
        data: [...admissionRecords, ...openProposals],
      };
    },
    [profile?.full_name, studentRecord?.university]
  );

  const loadForRole = useCallback(async () => {
    if (role === "owner" && ownerRecord?.id) {
      return loadOwnerRegistrations(ownerRecord.id);
    }
    if (role === "student" && studentRecord?.id) {
      return loadStudentRegistrations(studentRecord.id, studentRecord.student_code);
    }
    return { ok: true as const, data: [] as ResidentRegistration[] };
  }, [loadOwnerRegistrations, loadStudentRegistrations, ownerRecord, role, studentRecord]);

  const refreshRegistrations = useCallback(async () => {
    setRegistrationsLoading(true);
    setRegistrationsError(null);
    setPaymentsLoading(true);
    setPaymentsError(null);
    const res = await loadForRole();
    if (!res.ok) {
      setRegistrationsError(res.error);
      setPaymentsError(res.error);
    } else {
      setRegistrations(res.data);
    }
    setRegistrationsLoading(false);
    setPaymentsLoading(false);
  }, [loadForRole]);

  const refreshPayments = useCallback(async () => {
    setPaymentsLoading(true);
    setPaymentsError(null);
    const res = await loadForRole();
    if (!res.ok) {
      setPaymentsError(res.error);
    } else {
      setRegistrations(res.data);
    }
    setPaymentsLoading(false);
  }, [loadForRole]);

  useEffect(() => {
    let active = true;
    loadForRole().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setRegistrationsError(res.error);
      } else {
        setRegistrationsError(null);
        setRegistrations(res.data);
      }
      setRegistrationsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadForRole]);

  const createRegistration = useCallback(
    async (input: RegistrationInput): Promise<ResidentActionResult> => {
      const { data, error } = await supabase.rpc("create_admission_proposal", {
        p_student_id: input.studentRecordId,
        p_property_id: input.propertyId,
        p_room_id: input.roomId,
        p_bed_id: input.bedId,
        p_check_in_date: input.joiningDate,
        p_monthly_rent: input.monthlyRent,
        p_security_deposit: input.securityDeposit,
        p_payment_frequency: "Monthly",
        p_initial_payment_status: "Not Paid",
      });

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to send registration request.",
        };
      }

      const payload = parseRpcPayload(data);
      if (!payload.ok) {
        return {
          ok: false,
          error: payload.message || "Unable to create registration proposal.",
        };
      }

      await refreshRegistrations();

      return {
        ok: true,
        registration: {
          id: payload.proposal_id ?? `prop-${Date.now()}`,
          sourceKind: "proposal",
          referenceCode: payload.reference_code,
          token: input.token,
          studentRecordId: input.studentRecordId,
          studentId: input.studentId,
          studentName: input.studentName,
          college: input.college,
          propertyId: input.propertyId,
          propertyName: input.propertyName,
          ownerName: input.ownerName,
          ownerPhone: input.ownerPhone,
          ownerEmail: input.ownerEmail,
          roomId: input.roomId,
          roomName: input.roomName,
          bedId: input.bedId,
          bedLabel: input.bedLabel,
          joiningDate: input.joiningDate,
          monthlyRent: input.monthlyRent,
          securityDeposit: input.securityDeposit,
          dueDay: input.dueDay,
          status: "Pending",
          createdAt: new Date().toISOString(),
          expiresAt: payload.expires_at,
          payments: [],
        },
      };
    },
    [refreshRegistrations]
  );

  const confirmRegistration = useCallback(
    async (id: string): Promise<ResidentActionResult> => {
      const { data, error } = await supabase.rpc("respond_to_admission_proposal", {
        p_proposal_id: id,
        p_decision: "confirm",
      });

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to confirm registration.",
        };
      }

      const payload = parseRpcPayload(data);
      if (!payload.ok) {
        return {
          ok: false,
          error: payload.message || "Unable to confirm registration.",
        };
      }

      await refreshRegistrations();
      return { ok: true };
    },
    [refreshRegistrations]
  );

  const declineRegistration = useCallback(
    async (id: string, reason?: string): Promise<ResidentActionResult> => {
      const { data, error } = await supabase.rpc("respond_to_admission_proposal", {
        p_proposal_id: id,
        p_decision: "decline",
        p_decline_reason: reason?.trim() || undefined,
      });

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to decline registration.",
        };
      }

      const payload = parseRpcPayload(data);
      if (!payload.ok) {
        return {
          ok: false,
          error: payload.message || "Unable to decline registration.",
        };
      }

      await refreshRegistrations();
      return { ok: true };
    },
    [refreshRegistrations]
  );

  const finalizeRegistration = useCallback(
    async (id: string): Promise<ResidentActionResult> => {
      const { data, error } = await supabase.rpc("finalize_admission", {
        p_proposal_id: id,
      });

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to finalize admission.",
        };
      }

      const payload = parseRpcPayload(data);
      if (!payload.ok) {
        return {
          ok: false,
          error: payload.message || "Unable to finalize admission.",
        };
      }

      await refreshRegistrations();
      return { ok: true };
    },
    [refreshRegistrations]
  );

  const checkoutResident = useCallback(
    async (
      id: string,
      details?: { date: string; note?: string }
    ): Promise<ResidentActionResult> => {
      const trimmedNote = details?.note?.trim();
      const dateLabel = details?.date?.trim();
      const reason =
        trimmedNote && dateLabel
          ? `Checkout ${dateLabel}: ${trimmedNote}`
          : trimmedNote
            ? trimmedNote
            : dateLabel
              ? `Checkout ${dateLabel}`
              : undefined;

      const { data, error } = await supabase.rpc("complete_or_cancel_admission", {
        p_admission_id: id,
        p_action: "complete",
        p_reason: reason,
      });

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to complete resident checkout.",
        };
      }

      const payload = parseRpcPayload(data);
      if (!payload.ok) {
        return {
          ok: false,
          error: payload.message || "Unable to complete resident checkout.",
        };
      }

      await refreshRegistrations();
      return { ok: true };
    },
    [refreshRegistrations]
  );

  const updateResident = useCallback(
    (_id: string, _patch: Partial<ResidentRegistration>) => {
      void _id;
      void _patch;
    },
    []
  );

  const recordPayment = useCallback(
    async (
      admissionId: string,
      payment: PaymentInput
    ): Promise<ResidentActionResult> => {
      if (!Number.isFinite(payment.amount) || payment.amount <= 0) {
        return { ok: false, error: "Payment amount must be greater than zero." };
      }

      if (payment.status === "Paid" && !payment.date?.trim()) {
        return {
          ok: false,
          error: "Payment date is required when recording a Paid entry.",
        };
      }

      const { data, error } = await supabase.rpc("record_admission_payment", {
        p_admission_id: admissionId,
        p_amount: payment.amount,
        p_payment_date: payment.date?.trim() || undefined,
        p_payment_method: payment.method,
        p_category: payment.category,
        p_period_label: payment.period?.trim() || undefined,
        p_reference_number: payment.reference?.trim() || undefined,
        p_notes: payment.notes?.trim() || undefined,
        p_status: payment.status,
      });

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to record payment.",
        };
      }

      const payload = parseRpcPayload(data);
      if (!payload.ok) {
        return {
          ok: false,
          error: payload.message || "Unable to record payment.",
        };
      }

      await refreshPayments();
      return { ok: true };
    },
    [refreshPayments]
  );

  const registrationsForStudent = useCallback(
    (studentId: string) =>
      registrations.filter((registration) => registration.studentId === studentId),
    [registrations]
  );

  const value = useMemo(
    () => ({
      registrations,
      registrationsLoading,
      registrationsError,
      paymentsLoading,
      paymentsError,
      refreshRegistrations,
      refreshPayments,
      createRegistration,
      confirmRegistration,
      declineRegistration,
      finalizeRegistration,
      checkoutResident,
      updateResident,
      recordPayment,
      registrationsForStudent,
    }),
    [
      registrations,
      registrationsLoading,
      registrationsError,
      paymentsLoading,
      paymentsError,
      refreshRegistrations,
      refreshPayments,
      createRegistration,
      confirmRegistration,
      declineRegistration,
      finalizeRegistration,
      checkoutResident,
      updateResident,
      recordPayment,
      registrationsForStudent,
    ]
  );

  return <ResidentContext.Provider value={value}>{children}</ResidentContext.Provider>;
}
