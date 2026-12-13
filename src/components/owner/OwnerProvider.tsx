import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  OWNER_PROFILE,
  type Bed,
  type BedStatus,
  type EnquiryStatus,
  type OwnerEnquiry,
  type OwnerProfile,
  type OwnerProperty,
  type Room,
  type VerificationStatus,
} from "../../lib/ownerData";
import type { Database } from "../../lib/database.types";
import { OwnerContext, type CreatePropertyInput } from "./ownerContext";
import { useResidents } from "../residents/residentContext";
import { useAuth } from "../auth/authContext";
import { supabase } from "../../lib/supabase";

type DbPropertyRow = Database["public"]["Tables"]["properties"]["Row"];
type DbRoomRow = Database["public"]["Tables"]["rooms"]["Row"];
type DbBedRow = Database["public"]["Tables"]["beds"]["Row"];

function toBedStatus(raw: string): BedStatus {
  if (raw === "Available" || raw === "Occupied" || raw === "Reserved" || raw === "Maintenance") {
    return raw;
  }
  return "Available";
}

const VALID_OWNER_ENQUIRY_STATUSES: ReadonlySet<string> = new Set([
  "New",
  "Awaiting Response",
  "Contacted",
  "Visit Scheduled",
  "Converted",
  "Closed",
]);

function toOwnerEnquiryStatus(raw: string | null | undefined): EnquiryStatus {
  if (raw && VALID_OWNER_ENQUIRY_STATUSES.has(raw)) {
    return raw as EnquiryStatus;
  }
  return "New";
}

const ALLOWED_OWNER_TRANSITIONS: Record<EnquiryStatus, EnquiryStatus[]> = {
  New: ["Awaiting Response", "Contacted", "Converted", "Closed"],
  "Awaiting Response": ["Contacted", "Converted", "Closed"],
  Contacted: ["Converted", "Closed"],
  "Visit Scheduled": ["Contacted", "Converted", "Closed"],
  Converted: [],
  Closed: [],
};

function formatEnquiryDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function mapDbBed(row: DbBedRow): Bed {
  return {
    id: row.id,
    label: row.bed_number,
    status: toBedStatus(row.status),
  };
}

function mapDbRoom(row: DbRoomRow, beds: Bed[]): Room {
  return {
    id: row.id,
    name: row.room_number,
    floor: row.floor,
    type: row.room_type === "Private" ? "Private" : "Shared",
    occupancyType: row.occupancy_type,
    capacity: row.capacity || beds.length,
    rent: Number(row.monthly_rent) || 0,
    securityDeposit: Number(row.security_deposit) || 0,
    note: row.description,
    beds,
  };
}

function toVerificationStatus(raw: string | undefined): VerificationStatus {
  if (
    raw === "Unverified" ||
    raw === "Pending Review" ||
    raw === "Additional Information Required" ||
    raw === "Verified" ||
    raw === "Rejected"
  ) {
    return raw;
  }
  return "Unverified";
}

function mapDbProperty(row: DbPropertyRow, rooms: Room[] = []): OwnerProperty {
  const images = Array.isArray(row.images)
    ? row.images.filter((item): item is string => typeof item === "string")
    : [];
  const amenities = Array.isArray(row.amenities)
    ? row.amenities.filter((item): item is string => typeof item === "string")
    : [];
  const houseRules = Array.isArray(row.house_rules)
    ? row.house_rules.filter((item): item is string => typeof item === "string")
    : [];

  return {
    id: row.id,
    name: row.name,
    locality: row.locality,
    address: row.address_line1,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    propertyType:
      row.property_type === "Hostel" ||
      row.property_type === "PG" ||
      row.property_type === "Co-living"
        ? row.property_type
        : "PG",
    category:
      row.gender_policy === "Boys"
        ? "Boys"
        : row.gender_policy === "Girls"
          ? "Girls"
          : "Co-living",
    verification: toVerificationStatus(row.verification_status),
    publication: row.publication_status === "Published" ? "Published" : "Unpublished",
    image: images[0] ?? "/images/property-1.jpg",
    gallery: images,
    about: row.description,
    amenities,
    houseRules,
    contactNumber: row.contact_phone ?? "",
    rooms,
  };
}

function assembleProperties(
  propRows: DbPropertyRow[],
  roomRows: DbRoomRow[],
  bedRows: DbBedRow[]
): OwnerProperty[] {
  const bedsByRoom = new Map<string, Bed[]>();
  for (const b of bedRows) {
    const list = bedsByRoom.get(b.room_id) ?? [];
    list.push(mapDbBed(b));
    bedsByRoom.set(b.room_id, list);
  }
  const roomsByProp = new Map<string, Room[]>();
  for (const r of roomRows) {
    const list = roomsByProp.get(r.property_id) ?? [];
    list.push(mapDbRoom(r, bedsByRoom.get(r.id) ?? []));
    roomsByProp.set(r.property_id, list);
  }
  return propRows.map((p) => mapDbProperty(p, roomsByProp.get(p.id) ?? []));
}

function buildPropertySlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = Date.now().toString(36);
  return base ? `${base}-${suffix}` : `property-${suffix}`;
}

export function OwnerProvider({ children }: { children: ReactNode }) {
  const { profile: authProfile, ownerRecord, refreshProfile, signOut } = useAuth();
  const [ownerType, setOwnerType] = useState<OwnerProfile["ownerType"]>(
    OWNER_PROFILE.ownerType
  );
  const profile = useMemo<OwnerProfile>(
    () => ({
      name: authProfile?.full_name ?? "",
      email: authProfile?.email ?? "",
      contactNumber: authProfile?.phone ?? "",
      ownerType,
      verification: toVerificationStatus(ownerRecord?.verification_status),
    }),
    [authProfile, ownerRecord, ownerType]
  );
  const [properties, setProperties] = useState<OwnerProperty[]>([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState<string | null>(null);
  const [rawEnquiries, setRawEnquiries] = useState<OwnerEnquiry[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(true);
  const [enquiriesError, setEnquiriesError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { registrations } = useResidents();

  const loadInventory = useCallback(async (ownerId: string) => {
    const [propRes, roomRes, bedRes] = await Promise.all([
      supabase
        .from("properties")
        .select("*")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false }),
      supabase
        .from("rooms")
        .select("*")
        .eq("owner_id", ownerId)
        .order("floor", { ascending: true })
        .order("room_number", { ascending: true }),
      supabase
        .from("beds")
        .select("*")
        .eq("owner_id", ownerId)
        .order("bed_number", { ascending: true }),
    ]);

    if (propRes.error) {
      return { ok: false as const, error: propRes.error.message || "Unable to load your properties." };
    }
    if (roomRes.error) {
      return { ok: false as const, error: roomRes.error.message || "Unable to load rooms." };
    }
    if (bedRes.error) {
      return { ok: false as const, error: bedRes.error.message || "Unable to load beds." };
    }

    return {
      ok: true as const,
      data: assembleProperties(propRes.data ?? [], roomRes.data ?? [], bedRes.data ?? []),
    };
  }, []);

  const fetchProperties = useCallback(async () => {
    if (!ownerRecord?.id) {
      setProperties([]);
      setPropertiesLoading(false);
      return;
    }

    setPropertiesLoading(true);
    setPropertiesError(null);

    const res = await loadInventory(ownerRecord.id);
    if (!res.ok) {
      setPropertiesError(res.error);
      setPropertiesLoading(false);
      return;
    }

    setProperties(res.data);
    setPropertiesLoading(false);
  }, [loadInventory, ownerRecord]);

  useEffect(() => {
    let active = true;
    const ownerId = ownerRecord?.id;

    if (!ownerId) {
      Promise.resolve().then(() => {
        if (!active) return;
        setProperties([]);
        setPropertiesLoading(false);
      });
      return () => {
        active = false;
      };
    }

    loadInventory(ownerId).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setPropertiesError(res.error);
      } else {
        setPropertiesError(null);
        setProperties(res.data);
      }
      setPropertiesLoading(false);
    });

    return () => {
      active = false;
    };
  }, [loadInventory, ownerRecord?.id]);

  const loadEnquiries = useCallback(async (ownerId: string) => {
    const { data, error } = await supabase.rpc("get_owner_enquiries");

    if (error) {
      return {
        ok: false as const,
        error: error.message || "Unable to load enquiries.",
      };
    }

    const mapped: OwnerEnquiry[] = (data ?? [])
      .filter((row) => row.owner_id === ownerId)
      .map((row) => ({
        id: row.id,
        enquiryCode: row.enquiry_code,
        studentName: row.student_name || "Student",
        studentEmail: row.student_email || undefined,
        studentPhone: row.phone_consent && row.student_phone ? row.student_phone : undefined,
        propertyId: row.property_id,
        propertyName: row.property_name || "PGStay Property",
        propertyLocality: "",
        roomInterest: row.preferred_room_type || undefined,
        preferredMoveInDate: row.preferred_move_in_date || undefined,
        message: row.message?.trim() || "Enquiry submitted via PGStay.",
        date: formatEnquiryDate(row.created_at),
        status: toOwnerEnquiryStatus(row.status),
      }));

    return { ok: true as const, data: mapped };
  }, []);

  const refreshEnquiries = useCallback(async () => {
    const ownerId = ownerRecord?.id;
    if (!ownerId) {
      setRawEnquiries([]);
      setEnquiriesError(null);
      setEnquiriesLoading(false);
      return;
    }

    setEnquiriesLoading(true);
    setEnquiriesError(null);
    const res = await loadEnquiries(ownerId);
    if (!res.ok) {
      setEnquiriesError(res.error);
    } else {
      setRawEnquiries(res.data);
    }
    setEnquiriesLoading(false);
  }, [loadEnquiries, ownerRecord?.id]);

  useEffect(() => {
    let active = true;
    const ownerId = ownerRecord?.id;
    if (!ownerId) {
      Promise.resolve().then(() => {
        if (!active) return;
        setRawEnquiries([]);
        setEnquiriesError(null);
        setEnquiriesLoading(false);
      });
      return () => {
        active = false;
      };
    }

    loadEnquiries(ownerId).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setEnquiriesError(res.error);
      } else {
        setEnquiriesError(null);
        setRawEnquiries(res.data);
      }
      setEnquiriesLoading(false);
    });

    return () => {
      active = false;
    };
  }, [loadEnquiries, ownerRecord?.id]);

  const enquiries = useMemo(() => {
    const localityByPropertyId = new Map(properties.map((p) => [p.id, p.locality]));
    return rawEnquiries.map((item) => ({
      ...item,
      propertyLocality: localityByPropertyId.get(item.propertyId) ?? "",
    }));
  }, [properties, rawEnquiries]);

  /* A bed assigned to a confirmed or pending resident is held on the board. */
  const propertiesWithResidents = useMemo(
    () =>
      properties.map((property) => ({
        ...property,
        rooms: property.rooms.map((room) => ({
          ...room,
          beds: room.beds.map((bed) => {
            const registration = registrations.find(
              (item) =>
                (item.status === "Active" || item.status === "Pending") &&
                item.propertyId === property.id &&
                item.roomId === room.id &&
                item.bedId === bed.id
            );
            if (!registration) return bed;
            return registration.status === "Active"
              ? { ...bed, status: "Occupied" as const, resident: registration.studentName }
              : {
                  ...bed,
                  status: "Reserved" as const,
                  resident: `${registration.studentName} (Pending)`,
                };
          }),
        })),
      })),
    [properties, registrations]
  );

  const addProperty = useCallback((property: OwnerProperty) => {
    setProperties((current) => [property, ...current]);
  }, []);

  const createProperty = useCallback(
    async (
      input: CreatePropertyInput
    ): Promise<{ ok: boolean; property?: OwnerProperty; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }

      const genderPolicy: "Boys" | "Girls" | "Co-ed" =
        input.category === "Boys"
          ? "Boys"
          : input.category === "Girls"
            ? "Girls"
            : "Co-ed";

      const insertPayload = {
        owner_id: ownerRecord.id,
        name: input.name.trim(),
        slug: buildPropertySlug(input.name),
        description: input.about?.trim() ?? "",
        property_type: input.propertyType,
        gender_policy: genderPolicy,
        address_line1: input.address.trim(),
        locality: input.locality.trim(),
        city: input.city.trim(),
        state: input.state.trim(),
        postal_code: input.postalCode.trim(),
        contact_phone: input.contactNumber.trim() || null,
        amenities: input.amenities ?? [],
      } as Database["public"]["Tables"]["properties"]["Insert"];

      const { data, error } = await supabase
        .from("properties")
        .insert(insertPayload)
        .select("*")
        .single();

      if (error || !data) {
        return {
          ok: false,
          error: error?.message || "Unable to create property. Please check your entries.",
        };
      }

      const mapped = mapDbProperty(data);
      setProperties((current) => [mapped, ...current]);
      await refreshProfile();
      return { ok: true, property: mapped };
    },
    [ownerRecord, refreshProfile]
  );

  const updateProperty = useCallback(
    async (
      id: string,
      patch: Partial<OwnerProperty>
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }

      const payload: Database["public"]["Tables"]["properties"]["Update"] = {};
      if (patch.name !== undefined) payload.name = patch.name.trim();
      if (patch.about !== undefined) payload.description = patch.about.trim();
      if (patch.propertyType !== undefined) payload.property_type = patch.propertyType;
      if (patch.category !== undefined) {
        payload.gender_policy =
          patch.category === "Boys"
            ? "Boys"
            : patch.category === "Girls"
              ? "Girls"
              : "Co-ed";
      }
      if (patch.address !== undefined) payload.address_line1 = patch.address.trim();
      if (patch.locality !== undefined) payload.locality = patch.locality.trim();
      if (patch.city !== undefined) payload.city = patch.city.trim();
      if (patch.state !== undefined) payload.state = patch.state.trim();
      if (patch.postalCode !== undefined) payload.postal_code = patch.postalCode.trim();
      if (patch.contactNumber !== undefined) {
        payload.contact_phone = patch.contactNumber.trim() || null;
      }
      if (patch.amenities !== undefined) payload.amenities = patch.amenities;
      if (patch.houseRules !== undefined) payload.house_rules = patch.houseRules;
      if (patch.gallery !== undefined) payload.images = patch.gallery;

      const { data, error } = await supabase
        .from("properties")
        .update(payload)
        .eq("id", id)
        .eq("owner_id", ownerRecord.id)
        .select("*")
        .single();

      if (error || !data) {
        return {
          ok: false,
          error: error?.message || "Unable to update property.",
        };
      }

      setProperties((current) =>
        current.map((property) =>
          property.id === id ? mapDbProperty(data, property.rooms) : property
        )
      );
      return { ok: true };
    },
    [ownerRecord]
  );

  const addRoom = useCallback(
    async (propertyId: string, room: Room): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }

      const roomPayload = {
        property_id: propertyId,
        owner_id: ownerRecord.id,
        floor: room.floor?.trim() || "Ground",
        room_number: room.name.trim(),
        room_type: room.type,
        occupancy_type:
          room.occupancyType?.trim() ||
          (room.type === "Private" ? "Private" : `${room.capacity}-sharing`),
        monthly_rent: Math.max(0, Number(room.rent) || 0),
        security_deposit: Math.max(0, Number(room.securityDeposit) || 0),
        description: room.note?.trim() ?? "",
      } as unknown as Database["public"]["Tables"]["rooms"]["Insert"];

      const { data: createdRoom, error: roomErr } = await supabase
        .from("rooms")
        .insert(roomPayload)
        .select("id")
        .single();

      if (roomErr || !createdRoom) {
        return { ok: false, error: roomErr?.message || "Unable to create room." };
      }

      const bedCount = Math.max(1, room.capacity);
      const bedPayloads = Array.from({ length: bedCount }, (_, index) => ({
        room_id: createdRoom.id,
        property_id: propertyId,
        owner_id: ownerRecord.id,
        bed_number: String.fromCharCode(65 + index),
        status: "Available",
      })) as unknown as Database["public"]["Tables"]["beds"]["Insert"][];

      const { error: bedErr } = await supabase.from("beds").insert(bedPayloads);
      if (bedErr) {
        await fetchProperties();
        return { ok: false, error: bedErr.message || "Room created, but beds failed to create." };
      }

      await fetchProperties();
      return { ok: true };
    },
    [fetchProperties, ownerRecord]
  );

  const updateRoom = useCallback(
    async (
      _propertyId: string,
      roomId: string,
      patch: Partial<Room>
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }

      const payload: Database["public"]["Tables"]["rooms"]["Update"] = {};
      if (patch.name !== undefined) payload.room_number = patch.name.trim();
      if (patch.floor !== undefined) payload.floor = patch.floor.trim() || "Ground";
      if (patch.type !== undefined) payload.room_type = patch.type;
      if (patch.occupancyType !== undefined) payload.occupancy_type = patch.occupancyType.trim();
      if (patch.rent !== undefined) payload.monthly_rent = Math.max(0, Number(patch.rent) || 0);
      if (patch.securityDeposit !== undefined) {
        payload.security_deposit = Math.max(0, Number(patch.securityDeposit) || 0);
      }
      if (patch.note !== undefined) payload.description = patch.note.trim();

      const { error } = await supabase
        .from("rooms")
        .update(payload)
        .eq("id", roomId)
        .eq("owner_id", ownerRecord.id);

      if (error) {
        return { ok: false, error: error.message || "Unable to update room." };
      }

      await fetchProperties();
      return { ok: true };
    },
    [fetchProperties, ownerRecord]
  );

  const removeRoom = useCallback(
    async (propertyId: string, roomId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }

      const targetProp = properties.find((p) => p.id === propertyId);
      const targetRoom = targetProp?.rooms.find((r) => r.id === roomId);
      if (targetRoom?.beds.some((b) => b.status === "Occupied")) {
        return {
          ok: false,
          error: "Cannot delete a room with occupied beds. Check out residents first.",
        };
      }

      const { error: bedsErr } = await supabase
        .from("beds")
        .delete()
        .eq("room_id", roomId)
        .eq("owner_id", ownerRecord.id);

      if (bedsErr) {
        return { ok: false, error: bedsErr.message || "Unable to remove beds in this room." };
      }

      const { error: roomErr } = await supabase
        .from("rooms")
        .delete()
        .eq("id", roomId)
        .eq("owner_id", ownerRecord.id);

      if (roomErr) {
        await fetchProperties();
        return { ok: false, error: roomErr.message || "Unable to delete room." };
      }

      await fetchProperties();
      return { ok: true };
    },
    [fetchProperties, ownerRecord, properties]
  );

  const addBed = useCallback(
    async (
      propertyId: string,
      roomId: string,
      bedNumber: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }
      const cleaned = bedNumber.trim();
      if (!cleaned) return { ok: false, error: "Enter a bed label." };

      const payload = {
        room_id: roomId,
        property_id: propertyId,
        owner_id: ownerRecord.id,
        bed_number: cleaned,
        status: "Available",
      } as unknown as Database["public"]["Tables"]["beds"]["Insert"];

      const { error } = await supabase.from("beds").insert(payload);
      if (error) {
        return { ok: false, error: error.message || "Unable to add bed." };
      }

      await fetchProperties();
      return { ok: true };
    },
    [fetchProperties, ownerRecord]
  );

  const updateBedNumber = useCallback(
    async (
      _propertyId: string,
      _roomId: string,
      bedId: string,
      bedNumber: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }
      const cleaned = bedNumber.trim();
      if (!cleaned) return { ok: false, error: "Bed label cannot be empty." };

      const { error } = await supabase
        .from("beds")
        .update({ bed_number: cleaned })
        .eq("id", bedId)
        .eq("owner_id", ownerRecord.id);

      if (error) {
        return { ok: false, error: error.message || "Unable to rename bed." };
      }

      await fetchProperties();
      return { ok: true };
    },
    [fetchProperties, ownerRecord]
  );

  const removeBed = useCallback(
    async (
      _propertyId: string,
      _roomId: string,
      bedId: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }

      const { error } = await supabase
        .from("beds")
        .delete()
        .eq("id", bedId)
        .eq("owner_id", ownerRecord.id);

      if (error) {
        return { ok: false, error: error.message || "Unable to remove bed." };
      }

      await fetchProperties();
      return { ok: true };
    },
    [fetchProperties, ownerRecord]
  );

  const setBedStatus = useCallback(
    async (
      _propertyId: string,
      _roomId: string,
      bedId: string,
      status: BedStatus
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }
      if (status === "Occupied") {
        return {
          ok: false,
          error: "Occupied status is managed automatically through resident admissions.",
        };
      }

      const { error } = await supabase
        .from("beds")
        .update({ status })
        .eq("id", bedId)
        .eq("owner_id", ownerRecord.id);

      if (error) {
        return { ok: false, error: error.message || "Unable to update bed status." };
      }

      await fetchProperties();
      return { ok: true };
    },
    [fetchProperties, ownerRecord]
  );

  const updateEnquiryStatus = useCallback(
    async (id: string, status: EnquiryStatus): Promise<{ ok: boolean; error?: string }> => {
      if (!ownerRecord?.id) {
        return { ok: false, error: "Authenticated owner record not found." };
      }

      const existing = rawEnquiries.find((item) => item.id === id);
      if (!existing) {
        return { ok: false, error: "Enquiry not found." };
      }
      if (existing.status === status) {
        return { ok: true };
      }

      const allowed = ALLOWED_OWNER_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(status)) {
        return {
          ok: false,
          error: `Cannot move an enquiry from "${existing.status}" to "${status}".`,
        };
      }

      const { error } = await supabase
        .from("enquiries")
        .update({ status })
        .eq("id", id)
        .eq("owner_id", ownerRecord.id);

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to update enquiry status.",
        };
      }

      await refreshEnquiries();
      return { ok: true };
    },
    [ownerRecord, rawEnquiries, refreshEnquiries]
  );

  const updateProfile = useCallback(
    async (patch: Partial<OwnerProfile>): Promise<{ ok: boolean; error?: string }> => {
      if (!authProfile?.id) {
        return { ok: false, error: "You must be signed in to update your profile." };
      }

      if (patch.name !== undefined || patch.contactNumber !== undefined) {
        const profileUpdate: { full_name?: string; phone?: string | null } = {};
        if (patch.name !== undefined) {
          const trimmed = patch.name.trim();
          if (!trimmed) return { ok: false, error: "Owner name cannot be empty." };
          profileUpdate.full_name = trimmed;
        }
        if (patch.contactNumber !== undefined) {
          profileUpdate.phone = patch.contactNumber.trim() || null;
        }

        const { error } = await supabase
          .from("profiles")
          .update(profileUpdate)
          .eq("id", authProfile.id);

        if (error) {
          return { ok: false, error: error.message || "Unable to update profile." };
        }
      }

      if (patch.ownerType !== undefined) {
        setOwnerType(patch.ownerType);
      }

      await refreshProfile();
      return { ok: true };
    },
    [authProfile, refreshProfile]
  );

  const logout = useCallback(async () => {
    await signOut();
    navigate("/");
  }, [navigate, signOut]);

  const value = useMemo(
    () => ({
      profile,
      properties: propertiesWithResidents,
      propertiesLoading,
      propertiesError,
      enquiries,
      enquiriesLoading,
      enquiriesError,
      refreshProperties: fetchProperties,
      refreshEnquiries,
      createProperty,
      addProperty,
      updateProperty,
      addRoom,
      updateRoom,
      removeRoom,
      addBed,
      updateBedNumber,
      removeBed,
      setBedStatus,
      updateEnquiryStatus,
      updateProfile,
      logout,
    }),
    [
      profile,
      propertiesWithResidents,
      propertiesLoading,
      propertiesError,
      enquiries,
      enquiriesLoading,
      enquiriesError,
      fetchProperties,
      refreshEnquiries,
      createProperty,
      addProperty,
      updateProperty,
      addRoom,
      updateRoom,
      removeRoom,
      addBed,
      updateBedNumber,
      removeBed,
      setBedStatus,
      updateEnquiryStatus,
      updateProfile,
      logout,
    ]
  );

  return <OwnerContext.Provider value={value}>{children}</OwnerContext.Provider>;
}
