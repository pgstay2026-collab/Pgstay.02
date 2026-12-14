import { createContext, useContext } from "react";
import type {
  BedStatus,
  EnquiryStatus,
  OwnerEnquiry,
  OwnerProfile,
  OwnerProperty,
  Room,
} from "../../lib/ownerData";

export interface CreatePropertyInput {
  name: string;
  propertyType: "Hostel" | "PG" | "Co-living";
  category: "Boys" | "Girls" | "Co-living";
  address: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  contactNumber: string;
  about?: string;
  amenities?: string[];
}

export interface SubmitVerificationInput {
  documentName?: string;
  uploadedDoc?: {
    storagePath: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  notes?: string;
}

export interface OwnerContextValue {
  profile: OwnerProfile;
  properties: OwnerProperty[];
  propertiesLoading: boolean;
  propertiesError: string | null;
  enquiries: OwnerEnquiry[];
  enquiriesLoading: boolean;
  enquiriesError: string | null;
  refreshProperties: () => Promise<void>;
  refreshEnquiries: () => Promise<void>;
  createProperty: (
    input: CreatePropertyInput
  ) => Promise<{ ok: boolean; property?: OwnerProperty; error?: string }>;
  addProperty: (property: OwnerProperty) => void;
  updateProperty: (
    id: string,
    patch: Partial<OwnerProperty>
  ) => Promise<{ ok: boolean; error?: string }>;
  addRoom: (propertyId: string, room: Room) => Promise<{ ok: boolean; error?: string }>;
  updateRoom: (
    propertyId: string,
    roomId: string,
    patch: Partial<Room>
  ) => Promise<{ ok: boolean; error?: string }>;
  removeRoom: (propertyId: string, roomId: string) => Promise<{ ok: boolean; error?: string }>;
  addBed: (
    propertyId: string,
    roomId: string,
    bedNumber: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updateBedNumber: (
    propertyId: string,
    roomId: string,
    bedId: string,
    bedNumber: string
  ) => Promise<{ ok: boolean; error?: string }>;
  removeBed: (
    propertyId: string,
    roomId: string,
    bedId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  setBedStatus: (
    propertyId: string,
    roomId: string,
    bedId: string,
    status: BedStatus
  ) => Promise<{ ok: boolean; error?: string }>;
  updateEnquiryStatus: (
    id: string,
    status: EnquiryStatus
  ) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (
    patch: Partial<OwnerProfile>
  ) => Promise<{ ok: boolean; error?: string }>;
  submitPropertyVerification: (
    propertyId: string,
    input?: SubmitVerificationInput
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
}

export const OwnerContext = createContext<OwnerContextValue | null>(null);

export function useOwner(): OwnerContextValue {
  const context = useContext(OwnerContext);
  if (!context) throw new Error("useOwner must be used inside OwnerProvider");
  return context;
}
