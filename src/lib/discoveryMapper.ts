import type { Database, Json } from "./database.types";
import type { RoomOption, Stay, StayType } from "./studentData";

export type DiscoveryPropertyRow =
  Database["public"]["Functions"]["get_public_property_discovery"]["Returns"][number];

interface RawRoomTier {
  room_type?: unknown;
  occupancy_type?: unknown;
  min_monthly_rent?: unknown;
  max_monthly_rent?: unknown;
  min_security_deposit?: unknown;
  total_active_beds?: unknown;
  available_beds?: unknown;
  has_vacancies?: unknown;
}

function toStringList(value: Json | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function toStayType(policy: string | null | undefined): StayType {
  if (policy === "Boys" || policy === "Girls" || policy === "Co-living") {
    return policy;
  }
  return "Co-living";
}

function parseRoomTiers(propertyId: string, raw: Json | null | undefined): RoomOption[] {
  if (!Array.isArray(raw)) return [];
  const options: RoomOption[] = [];

  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return;
    const tier = entry as RawRoomTier;
    const roomType = tier.room_type === "Private" ? "Private" : "Shared";
    const capacity =
      typeof tier.occupancy_type === "string" && tier.occupancy_type.trim()
        ? tier.occupancy_type.trim()
        : roomType;
    const beds = Number(tier.total_active_beds ?? 0);
    const available = Number(tier.available_beds ?? 0);
    const rent = Number(tier.min_monthly_rent ?? 0);

    options.push({
      id: `${propertyId}-${roomType}-${capacity}-${index}`,
      type: roomType,
      capacity,
      beds: Number.isFinite(beds) ? beds : 0,
      rent: Number.isFinite(rent) ? rent : 0,
      available: Number.isFinite(available) ? available : 0,
      note:
        Number.isFinite(rent) && rent > 0
          ? `₹${rent.toLocaleString("en-IN")} / month`
          : "Rent available on enquiry",
    });
  });

  return options;
}

export function mapDiscoveryPropertyToStay(row: DiscoveryPropertyRow): Stay {
  const id = row.id ?? "";
  const name = row.name?.trim() || "PGStay Property";
  const locality = row.locality?.trim() || "";
  const city = row.city?.trim() || "";
  const address = [row.address_line1, row.address_line2, locality]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .join(", ");

  const images = toStringList(row.images);
  const gallery = images.length > 0 ? images : ["/images/property-1.jpg"];
  const rooms = parseRoomTiers(id, row.room_tiers);

  const availableBeds = Number(row.available_beds ?? 0);
  const hasVacancies = Boolean(row.has_vacancies) && availableBeds > 0;
  const availability = hasVacancies
    ? availableBeds <= 3
      ? `${availableBeds} ${availableBeds === 1 ? "bed" : "beds"} left`
      : `${availableBeds} beds available`
    : "Currently full";
  const availabilityTone = hasVacancies && availableBeds > 3 ? "open" : "limited";

  const amenities = Array.from(
    new Set([
      ...toStringList(row.amenities),
      ...toStringList(row.facilities),
      ...toStringList(row.security_facilities),
    ])
  );

  const houseRules = toStringList(row.house_rules);
  const minRent = Number(row.min_monthly_rent ?? 0);

  return {
    id,
    name,
    locality,
    distance: row.landmark?.trim() ? `Near ${row.landmark.trim()}` : "",
    college: "",
    address: address || locality || city,
    city,
    type: toStayType(row.gender_policy),
    roomType: rooms[0]?.type ?? "Shared",
    price: Number.isFinite(minRent) ? minRent : 0,
    availability,
    availabilityTone,
    verified: true,
    image: gallery[0],
    gallery,
    about: row.description?.trim() || "Verified student accommodation listed on PGStay.",
    amenities,
    houseRules,
    rooms,
    ownerName: "PGStay Verified Owner",
    ownerPhone: "",
    mapQuery: [name, locality, city].filter(Boolean).join(", "),
  };
}
