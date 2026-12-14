import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type {
  AccountStatus,
  ActivityItem,
  AdminDocument,
  AdminEnquiry,
  AdminOwner,
  AdminProperty,
  AdminStudent,
  EnquiryStatus,
  PublicationStatus,
  VerificationStatus,
} from "../../lib/adminData";
import type { Database, Json } from "../../lib/database.types";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/authContext";
import { AdminContext, type ReviewDecision } from "./adminContext";

const FALLBACK_PROPERTY_IMAGE = "/images/featured-fernwood.jpg";

type OwnerRow = Database["public"]["Tables"]["owners"]["Row"];
type StudentRow = Database["public"]["Tables"]["students"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type PropertyRow = Database["public"]["Tables"]["properties"]["Row"];
type BedRow = Pick<Database["public"]["Tables"]["beds"]["Row"], "id" | "property_id" | "status">;
type OwnerSubRow = Database["public"]["Tables"]["owner_verification_submissions"]["Row"];
type OwnerEventRow = Database["public"]["Tables"]["owner_verification_events"]["Row"];
type PropSubRow = Database["public"]["Tables"]["property_verification_submissions"]["Row"];
type PropEventRow = Database["public"]["Tables"]["property_verification_events"]["Row"];
type EnquiryRow = Database["public"]["Tables"]["enquiries"]["Row"];

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toVerificationStatus(raw: string | null | undefined): VerificationStatus {
  if (
    raw === "Verified" ||
    raw === "Pending Review" ||
    raw === "Additional Information Required" ||
    raw === "Rejected" ||
    raw === "Unverified"
  ) {
    return raw;
  }
  return "Unverified";
}

function toAccountStatus(raw: string | null | undefined): AccountStatus {
  return raw === "Active" ? "Active" : "Suspended";
}

function toCategory(genderPolicy: string | null | undefined): "Boys" | "Girls" | "Co-living" {
  if (genderPolicy === "Boys") return "Boys";
  if (genderPolicy === "Girls") return "Girls";
  return "Co-living";
}

function toEnquiryStatus(raw: string | null | undefined): EnquiryStatus {
  if (raw === "New" || raw === "Pending") return "New";
  if (raw === "Closed" || raw === "Cancelled" || raw === "Rejected" || raw === "Converted") {
    return "Closed";
  }
  return "Responded";
}

function toRpcDecision(decision: ReviewDecision): "Verified" | "Rejected" | "Additional Information Required" {
  if (decision === "Approved") return "Verified";
  if (decision === "Rejected") return "Rejected";
  return "Additional Information Required";
}

function toStringArray(json: Json | null | undefined): string[] {
  if (!Array.isArray(json)) return [];
  return json.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function extractDocuments(
  meta: Json | null | undefined,
  fallbackKind: string,
  dateIso: string,
  idPrefix: string
): AdminDocument[] {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return [];
  const obj = meta as Record<string, Json | undefined>;
  const fileName = typeof obj.file_name === "string" && obj.file_name.trim() ? obj.file_name : null;
  const storagePath =
    typeof obj.storage_path === "string" && obj.storage_path.trim() ? obj.storage_path.trim() : undefined;
  const docType =
    typeof obj.document_type === "string" && obj.document_type.trim()
      ? obj.document_type
      : fallbackKind;
  const sizeBytes = typeof obj.size_bytes === "number" ? obj.size_bytes : null;
  if (!fileName && !docType) return [];
  const sizeLabel =
    sizeBytes && sizeBytes > 0
      ? sizeBytes >= 1024 * 1024
        ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`
      : "Submitted";

  return [
    {
      id: `${idPrefix}-doc`,
      name: fileName ?? docType,
      kind: docType,
      size: sizeLabel,
      uploadedOn: formatShortDate(dateIso),
      storagePath,
    },
  ];
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const { role, signOut } = useAuth();
  const navigate = useNavigate();

  const [owners, setOwners] = useState<AdminOwner[]>([]);
  const [properties, setProperties] = useState<AdminProperty[]>([]);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [enquiries, setEnquiries] = useState<AdminEnquiry[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const clearActionError = useCallback(() => setActionError(null), []);

  const loadAdminData = useCallback(async () => {
    if (role !== "admin") {
      setLoading(false);
      return;
    }

    const seq = ++loadSeqRef.current;
    setLoading(true);
    setError(null);

    const [
      ownersRes,
      studentsRes,
      profilesRes,
      propsRes,
      bedsRes,
      ownerSubsRes,
      ownerEventsRes,
      propSubsRes,
      propEventsRes,
      enquiriesRes,
    ] = await Promise.all([
      supabase.from("owners").select("*").order("created_at", { ascending: false }),
      supabase.from("students").select("*").order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, role, account_status, created_at"),
      supabase.from("properties").select("*").order("created_at", { ascending: false }),
      supabase.from("beds").select("id, property_id, status"),
      supabase
        .from("owner_verification_submissions")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("owner_verification_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("property_verification_submissions")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("property_verification_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(200),
    ]);

    if (seq !== loadSeqRef.current) return;

    const firstError =
      ownersRes.error ||
      studentsRes.error ||
      profilesRes.error ||
      propsRes.error ||
      bedsRes.error ||
      ownerSubsRes.error ||
      ownerEventsRes.error ||
      propSubsRes.error ||
      propEventsRes.error ||
      enquiriesRes.error;

    if (firstError) {
      setError(firstError.message || "Unable to load admin operations data.");
      setLoading(false);
      return;
    }

    const ownerRows = (ownersRes.data ?? []) as OwnerRow[];
    const studentRows = (studentsRes.data ?? []) as StudentRow[];
    const profileRows = (profilesRes.data ?? []) as Pick<
      ProfileRow,
      "id" | "full_name" | "email" | "phone" | "role" | "account_status" | "created_at"
    >[];
    const propRows = (propsRes.data ?? []) as PropertyRow[];
    const bedRows = (bedsRes.data ?? []) as BedRow[];
    const ownerSubRows = (ownerSubsRes.data ?? []) as OwnerSubRow[];
    const ownerEventRows = (ownerEventsRes.data ?? []) as OwnerEventRow[];
    const propSubRows = (propSubsRes.data ?? []) as PropSubRow[];
    const propEventRows = (propEventsRes.data ?? []) as PropEventRow[];
    const enquiryRows = (enquiriesRes.data ?? []) as EnquiryRow[];

    const profileById = new Map(profileRows.map((p) => [p.id, p]));
    const ownerById = new Map(ownerRows.map((o) => [o.id, o]));
    const studentById = new Map(studentRows.map((s) => [s.id, s]));
    const propById = new Map(propRows.map((p) => [p.id, p]));

    const propCountByOwner = new Map<string, number>();
    for (const p of propRows) {
      propCountByOwner.set(p.owner_id, (propCountByOwner.get(p.owner_id) ?? 0) + 1);
    }

    const bedStatsByProp = new Map<string, { total: number; available: number }>();
    for (const b of bedRows) {
      const current = bedStatsByProp.get(b.property_id) ?? { total: 0, available: 0 };
      current.total += 1;
      if (b.status === "Available") current.available += 1;
      bedStatsByProp.set(b.property_id, current);
    }

    const enquiryCountByStudent = new Map<string, number>();
    for (const e of enquiryRows) {
      enquiryCountByStudent.set(e.student_id, (enquiryCountByStudent.get(e.student_id) ?? 0) + 1);
    }

    const latestOwnerSubByOwner = new Map<string, OwnerSubRow>();
    for (const sub of ownerSubRows) {
      if (!latestOwnerSubByOwner.has(sub.owner_id)) {
        latestOwnerSubByOwner.set(sub.owner_id, sub);
      }
    }

    const ownerEventsByOwner = new Map<string, OwnerEventRow[]>();
    for (const ev of ownerEventRows) {
      const list = ownerEventsByOwner.get(ev.owner_id) ?? [];
      list.push(ev);
      ownerEventsByOwner.set(ev.owner_id, list);
    }

    const latestPropSubByProp = new Map<string, PropSubRow>();
    for (const sub of propSubRows) {
      if (!latestPropSubByProp.has(sub.property_id)) {
        latestPropSubByProp.set(sub.property_id, sub);
      }
    }

    const propEventsByProp = new Map<string, PropEventRow[]>();
    for (const ev of propEventRows) {
      const list = propEventsByProp.get(ev.property_id) ?? [];
      list.push(ev);
      propEventsByProp.set(ev.property_id, list);
    }

    const mappedOwners: AdminOwner[] = ownerRows.map((owner) => {
      const prof = profileById.get(owner.user_id);
      const latestSub = latestOwnerSubByOwner.get(owner.id);
      const events = ownerEventsByOwner.get(owner.id) ?? [];
      const ownerName = prof?.full_name || latestSub?.legal_name || "Owner";
      const businessName = latestSub?.business_name || ownerName;

      return {
        id: owner.id,
        name: ownerName,
        email: prof?.email || "—",
        phone: prof?.phone || "—",
        businessName,
        businessType:
          latestSub?.business_name && latestSub.business_name !== latestSub.legal_name
            ? "Property Management Company"
            : "Individual Owner",
        propertyCount: propCountByOwner.get(owner.id) ?? 0,
        verification: toVerificationStatus(owner.verification_status),
        registeredOn: formatShortDate(owner.created_at),
        account: toAccountStatus(prof?.account_status),
        documents: latestSub
          ? extractDocuments(
              latestSub.evidence_metadata,
              latestSub.id_document_type || "Ownership proof",
              latestSub.submitted_at || latestSub.created_at,
              latestSub.id
            )
          : [],
        history: events.map((ev) => ({
          id: ev.id,
          date: formatShortDate(ev.created_at),
          event: ev.event_type,
          note: ev.explanation,
        })),
        latestSubmissionId: latestSub?.id,
        submissionStatus: latestSub?.status,
        rejectionReason: latestSub?.rejection_reason ?? null,
      };
    });

    const ownerNameById = new Map(mappedOwners.map((o) => [o.id, o.businessName || o.name]));

    const mappedProperties: AdminProperty[] = propRows.map((prop) => {
      const bedStats = bedStatsByProp.get(prop.id) ?? { total: 0, available: 0 };
      const latestSub = latestPropSubByProp.get(prop.id);
      const events = propEventsByProp.get(prop.id) ?? [];
      const images = toStringArray(prop.images);
      const amenities = toStringArray(prop.amenities);

      return {
        id: prop.id,
        name: prop.name,
        ownerId: prop.owner_id,
        ownerName: ownerNameById.get(prop.owner_id) || "Owner",
        locality: prop.locality,
        city: prop.city,
        address: prop.address_line1,
        category: toCategory(prop.gender_policy),
        verification: toVerificationStatus(prop.verification_status),
        publication: prop.publication_status === "Published" ? "Published" : "Unpublished",
        image: images[0] ?? FALLBACK_PROPERTY_IMAGE,
        submittedOn: formatShortDate(latestSub?.submitted_at || prop.created_at),
        registeredOn: formatShortDate(prop.created_at),
        totalBeds: bedStats.total,
        availableBeds: bedStats.available,
        amenities,
        documents: latestSub
          ? extractDocuments(
              latestSub.evidence_metadata,
              "Ownership proof",
              latestSub.submitted_at || latestSub.created_at,
              latestSub.id
            )
          : [],
        history: events.map((ev) => ({
          id: ev.id,
          date: formatShortDate(ev.created_at),
          event: ev.event_type,
          note: ev.explanation,
        })),
        latestSubmissionId: latestSub?.id,
        submissionStatus: latestSub?.status,
        rejectionReason: latestSub?.rejection_reason ?? null,
      };
    });

    const mappedStudents: AdminStudent[] = studentRows.map((student) => {
      const prof = profileById.get(student.user_id);
      return {
        id: student.id,
        name: prof?.full_name || "Student",
        studentId: student.student_code,
        email: prof?.email || "—",
        college: student.university,
        registeredOn: formatShortDate(student.created_at),
        account: toAccountStatus(prof?.account_status),
        enquiries: enquiryCountByStudent.get(student.id) ?? 0,
      };
    });

    const mappedEnquiries: AdminEnquiry[] = enquiryRows.map((enq) => {
      const st = studentById.get(enq.student_id);
      const stProf = st ? profileById.get(st.user_id) : undefined;
      const prop = propById.get(enq.property_id);
      const owner = ownerById.get(enq.owner_id);
      const ownProf = owner ? profileById.get(owner.user_id) : undefined;

      return {
        id: enq.id,
        studentId: enq.student_id,
        studentName: stProf?.full_name || "Student",
        propertyName: prop?.name || "Property",
        ownerName: ownerNameById.get(enq.owner_id) || ownProf?.full_name || "Owner",
        locality: prop?.locality || "—",
        date: formatShortDate(enq.created_at),
        status: toEnquiryStatus(enq.status),
        roomInterest: enq.preferred_room_type || undefined,
      };
    });

    const activityItems: ActivityItem[] = [
      ...propEventRows.slice(0, 10).map((ev) => ({
        id: `pev-${ev.id}`,
        time: formatDateTime(ev.created_at),
        title: `${propById.get(ev.property_id)?.name ?? "Property"} · ${ev.event_type}`,
        detail: ev.explanation,
        kind: (ev.new_status === "Verified" || ev.new_status === "Rejected"
          ? "decision"
          : "property") as ActivityItem["kind"],
        sortAt: new Date(ev.created_at).getTime(),
      })),
      ...ownerEventRows.slice(0, 10).map((ev) => ({
        id: `oev-${ev.id}`,
        time: formatDateTime(ev.created_at),
        title: `${ownerNameById.get(ev.owner_id) ?? "Owner"} · ${ev.event_type}`,
        detail: ev.explanation,
        kind: (ev.new_status === "Verified" || ev.new_status === "Rejected"
          ? "decision"
          : "owner") as ActivityItem["kind"],
        sortAt: new Date(ev.created_at).getTime(),
      })),
      ...enquiryRows.slice(0, 10).map((enq) => {
        const st = studentById.get(enq.student_id);
        const stName = (st ? profileById.get(st.user_id)?.full_name : undefined) || "Student";
        return {
          id: `enq-${enq.id}`,
          time: formatDateTime(enq.created_at),
          title: `New enquiry · ${propById.get(enq.property_id)?.name ?? "Property"}`,
          detail: `${stName} enquired for ${enq.preferred_room_type}`,
          kind: "enquiry" as const,
          sortAt: new Date(enq.created_at).getTime(),
        };
      }),
    ]
      .sort((a, b) => b.sortAt - a.sortAt)
      .slice(0, 8)
      .map(({ id, time, title, detail, kind }) => ({ id, time, title, detail, kind }));

    setOwners(mappedOwners);
    setProperties(mappedProperties);
    setStudents(mappedStudents);
    setEnquiries(mappedEnquiries);
    setRecentActivity(activityItems);
    setLoading(false);
  }, [role]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadAdminData();
    });
    return () => {
      active = false;
    };
  }, [loadAdminData]);

  const decideOwner = useCallback(
    async (id: string, decision: ReviewDecision, reason?: string): Promise<boolean> => {
      if (role !== "admin") {
        setActionError("Only authenticated administrators can review owners.");
        return false;
      }

      const owner = owners.find((item) => item.id === id);
      if (!owner?.latestSubmissionId) {
        setActionError("No reviewable owner verification submission was found.");
        return false;
      }

      setActionError(null);
      const rpcDecision = toRpcDecision(decision);
      const trimmedReason = reason?.trim() || "";

      const { error: rpcError } = await supabase.rpc("admin_review_owner_verification", {
        p_submission_id: owner.latestSubmissionId,
        p_decision: rpcDecision,
        p_explanation: trimmedReason || `Decision recorded: ${rpcDecision}.`,
        p_reviewer_notes: trimmedReason || undefined,
        p_rejection_reason:
          rpcDecision === "Rejected"
            ? trimmedReason || "Rejected by Platform Admin."
            : undefined,
      });

      if (rpcError) {
        setActionError(rpcError.message || "Unable to record owner verification decision.");
        return false;
      }

      await loadAdminData();
      return true;
    },
    [loadAdminData, owners, role]
  );

  const decideProperty = useCallback(
    async (id: string, decision: ReviewDecision, reason?: string): Promise<boolean> => {
      if (role !== "admin") {
        setActionError("Only authenticated administrators can review properties.");
        return false;
      }

      const property = properties.find((item) => item.id === id);
      if (!property?.latestSubmissionId) {
        setActionError("No reviewable property verification submission was found.");
        return false;
      }

      setActionError(null);
      const rpcDecision = toRpcDecision(decision);
      const trimmedReason = reason?.trim() || "";

      const { error: rpcError } = await supabase.rpc("admin_review_property_verification", {
        p_submission_id: property.latestSubmissionId,
        p_decision: rpcDecision,
        p_explanation: trimmedReason || `Decision recorded: ${rpcDecision}.`,
        p_reviewer_notes: trimmedReason || undefined,
        p_rejection_reason:
          rpcDecision === "Rejected"
            ? trimmedReason || "Rejected by Platform Admin."
            : undefined,
      });

      if (rpcError) {
        setActionError(rpcError.message || "Unable to record property verification decision.");
        return false;
      }

      await loadAdminData();
      return true;
    },
    [loadAdminData, properties, role]
  );

  const setPublication = useCallback(
    async (id: string, status: PublicationStatus): Promise<boolean> => {
      if (role !== "admin") {
        setActionError("Only authenticated administrators can change publication status.");
        return false;
      }

      const property = properties.find((item) => item.id === id);
      if (!property) {
        setActionError("Property not found.");
        return false;
      }

      if (status === "Published") {
        if (property.verification !== "Verified") {
          setActionError("Only Verified properties can be published to students.");
          return false;
        }
        if (property.totalBeds <= 0) {
          setActionError("Cannot publish an incomplete property without rooms and beds.");
          return false;
        }
      }

      setActionError(null);
      const { error: rpcError } = await supabase.rpc("admin_set_property_publication_status", {
        p_property_id: id,
        p_publication_status: status,
        p_reason:
          status === "Published"
            ? "Published by Platform Admin after verification."
            : "Unpublished by Platform Admin.",
      });

      if (rpcError) {
        setActionError(rpcError.message || "Unable to update publication status.");
        return false;
      }

      await loadAdminData();
      return true;
    },
    [loadAdminData, properties, role]
  );

  const setOwnerAccount = useCallback(
    async (_id: string, _status: AccountStatus): Promise<boolean> => {
      void _id;
      void _status;
      setActionError("Account suspension requires a dedicated backend admin moderation RPC.");
      return false;
    },
    []
  );

  const setStudentAccount = useCallback(
    async (_id: string, _status: AccountStatus): Promise<boolean> => {
      void _id;
      void _status;
      setActionError("Account suspension requires a dedicated backend admin moderation RPC.");
      return false;
    },
    []
  );

  const getVerificationDocumentUrl = useCallback(
    async (storagePath: string): Promise<{ ok: boolean; url?: string; error?: string }> => {
      if (role !== "admin") {
        return { ok: false, error: "Only authenticated administrators can access verification documents." };
      }
      const trimmed = storagePath.trim();
      if (!trimmed) {
        return { ok: false, error: "No document file path was recorded for this submission." };
      }
      const { data, error: signError } = await supabase.storage
        .from("verification-documents")
        .createSignedUrl(trimmed, 300);
      if (signError || !data?.signedUrl) {
        return {
          ok: false,
          error: signError?.message || "Unable to generate a temporary link for this document.",
        };
      }
      return { ok: true, url: data.signedUrl };
    },
    [role]
  );

  const logout = useCallback(() => {
    void signOut().then(() => navigate("/login", { replace: true }));
  }, [navigate, signOut]);

  const value = useMemo(
    () => ({
      owners,
      properties,
      students,
      enquiries,
      recentActivity,
      loading,
      error,
      actionError,
      clearActionError,
      refreshAdminData: loadAdminData,
      decideOwner,
      decideProperty,
      setOwnerAccount,
      setStudentAccount,
      setPublication,
      getVerificationDocumentUrl,
      logout,
    }),
    [
      owners,
      properties,
      students,
      enquiries,
      recentActivity,
      loading,
      error,
      actionError,
      clearActionError,
      loadAdminData,
      decideOwner,
      decideProperty,
      setOwnerAccount,
      setStudentAccount,
      setPublication,
      getVerificationDocumentUrl,
      logout,
    ]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
