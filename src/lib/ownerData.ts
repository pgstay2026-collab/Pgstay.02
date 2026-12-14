export type BedStatus = "Available" | "Occupied" | "Reserved" | "Maintenance";
export type PropertyCategory = "Boys" | "Girls" | "Co-living";
export type VerificationStatus =
  | "Unverified"
  | "Pending Review"
  | "Additional Information Required"
  | "Verified"
  | "Rejected";
export type PublicationStatus = "Published" | "Unpublished";
export type EnquiryStatus =
  | "New"
  | "Awaiting Response"
  | "Contacted"
  | "Visit Scheduled"
  | "Converted"
  | "Closed";

export interface Bed {
  id: string;
  label: string;
  status: BedStatus;
  resident?: string;
}

export interface Room {
  id: string;
  name: string;
  floor?: string;
  type: "Shared" | "Private";
  occupancyType?: string;
  capacity: number;
  rent: number;
  securityDeposit?: number;
  note: string;
  beds: Bed[];
}

export interface OwnerVerificationHistoryEntry {
  id: string;
  date: string;
  event: string;
  note: string;
}

export interface OwnerProperty {
  id: string;
  name: string;
  locality: string;
  address: string;
  city: string;
  state?: string;
  postalCode?: string;
  propertyType?: "Hostel" | "PG" | "Co-living";
  category: PropertyCategory;
  verification: VerificationStatus;
  publication: PublicationStatus;
  rawPublicationStatus?: "Draft" | "Published" | "Unpublished" | "Archived";
  latestSubmissionId?: string;
  latestSubmissionStatus?: string;
  rejectionReason?: string | null;
  reviewerNotes?: string | null;
  verificationHistory?: OwnerVerificationHistoryEntry[];
  image: string;
  gallery: string[];
  about: string;
  amenities: string[];
  houseRules: string[];
  contactNumber: string;
  rooms: Room[];
}

export interface OwnerEnquiry {
  id: string;
  enquiryCode?: string;
  studentName: string;
  studentEmail?: string;
  studentPhone?: string;
  propertyId: string;
  propertyName: string;
  propertyLocality: string;
  roomInterest?: string;
  preferredMoveInDate?: string;
  message: string;
  date: string;
  status: EnquiryStatus;
}

export interface OwnerProfile {
  name: string;
  email: string;
  contactNumber: string;
  ownerType: "Individual Owner" | "Property Management Company";
  verification: VerificationStatus;
}

function beds(
  roomId: string,
  count: number,
  statuses: BedStatus[],
  residents: string[] = []
): Bed[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${roomId}-bed-${index + 1}`,
    label: String.fromCharCode(65 + index),
    status: statuses[index] ?? "Available",
    resident: residents[index],
  }));
}

export const OWNER_PROPERTIES: OwnerProperty[] = [
  {
    id: "fernwood-residency",
    name: "Fernwood Residency",
    locality: "Gachibowli",
    address: "Plot 42, Survey 118, Road No. 12, Gachibowli",
    city: "Hyderabad",
    category: "Co-living",
    verification: "Verified",
    publication: "Published",
    image: "/images/property-1.jpg",
    gallery: [
      "/images/property-1.jpg",
      "/images/interior-1.jpg",
      "/images/interior-3.jpg",
      "/images/interior-2.jpg",
    ],
    about:
      "A calm, professionally managed co-living residence a short walk from campus. Fernwood is built around a shaded central courtyard, with quiet study rooms on the upper floor and a resident warden on site through the day.",
    amenities: [
      "Home-cooked meals",
      "Wi-Fi and study desks",
      "Laundry service",
      "Housekeeping twice a week",
      "Common lounge and terrace",
      "24x7 security and CCTV",
    ],
    houseRules: [
      "No smoking inside the building",
      "Visitors allowed between 8 AM and 8 PM",
      "Quiet hours from 11 PM to 6 AM",
      "Pets are not permitted",
    ],
    contactNumber: "+914040112233",
    rooms: [
      {
        id: "fern-a",
        name: "A-201",
        type: "Shared",
        capacity: 2,
        rent: 9200,
        note: "Air-conditioned, with an attached bathroom",
        beds: beds("fern-a", 2, ["Available", "Available"]),
      },
      {
        id: "fern-a3",
        name: "A-202",
        type: "Shared",
        capacity: 3,
        rent: 7400,
        note: "Spacious room with a study table",
        beds: beds("fern-a3", 3, ["Available", "Available", "Reserved"]),
      },
      {
        id: "fern-b",
        name: "B-104",
        type: "Private",
        capacity: 1,
        rent: 11500,
        note: "Single occupancy with a study corner",
        beds: beds("fern-b", 1, ["Available"]),
      },
    ],
  },
  {
    id: "cypress-house",
    name: "Cypress House",
    locality: "Kondapur",
    address: "Road No. 36, Gulkonda Hills, Kondapur",
    city: "Hyderabad",
    category: "Boys",
    verification: "Verified",
    publication: "Published",
    image: "/images/property-2.jpg",
    gallery: [
      "/images/property-2.jpg",
      "/images/interior-2.jpg",
      "/images/interior-3.jpg",
      "/images/stay-7.jpg",
    ],
    about:
      "A compact, well-run hostel for men in Kondapur, close to the Woxsen and IT corridors. Rooms are simple and bright, with a rooftop dining area and a small gym on the ground floor.",
    amenities: [
      "Breakfast and dinner included",
      "Gym and common room",
      "Wi-Fi and study desks",
      "Weekly housekeeping",
      "Backup power and water",
      "Bicycle parking",
    ],
    houseRules: [
      "No smoking inside the building",
      "Guests allowed with prior approval",
      "Quiet hours from 11 PM to 6 AM",
      "No outside alcohol on the premises",
    ],
    contactNumber: "+914040445566",
    rooms: [
      {
        id: "cyp-1",
        name: "First floor · 01",
        type: "Shared",
        capacity: 3,
        rent: 7400,
        note: "Compact room, ideal for the academic year",
        beds: beds("cyp-1", 3, ["Available", "Available", "Available"]),
      },
      {
        id: "cyp-2",
        name: "First floor · 02",
        type: "Shared",
        capacity: 2,
        rent: 7900,
        note: "Attic floor rooms with a study table",
        beds: beds("cyp-2", 2, ["Available", "Available"]),
      },
    ],
  },
  {
    id: "maple-grove-hostel",
    name: "Maple Grove Hostel",
    locality: "Kukatpally",
    address: "No. 8, Rajiv Gruhakalpaty Road, Kukatpally",
    city: "Hyderabad",
    category: "Boys",
    verification: "Pending Review",
    publication: "Unpublished",
    image: "/images/stay-5.jpg",
    gallery: [
      "/images/stay-5.jpg",
      "/images/interior-2.jpg",
      "/images/interior-3.jpg",
      "/images/property-2.jpg",
    ],
    about:
      "An affordable, friendly hostel two minutes from the L&T gate. Maple Grove is popular with first-year students and keeps the monthly cost deliberately simple.",
    amenities: [
      "Meals included",
      "Wi-Fi and study desks",
      "Laundry on request",
      "Common television room",
      "CCTV and security gate",
    ],
    houseRules: [
      "No smoking inside the building",
      "Guests allowed between 8 AM and 8 PM",
      "Quiet hours from 11 PM to 6 AM",
      "Room changes are subject to availability",
    ],
    contactNumber: "+914040998877",
    rooms: [
      {
        id: "maple-1",
        name: "Ground floor · A",
        type: "Shared",
        capacity: 3,
        rent: 6800,
        note: "Compact room with a study table",
        beds: beds("maple-1", 3, ["Available", "Available", "Reserved"]),
      },
      {
        id: "maple-2",
        name: "Ground floor · B",
        type: "Shared",
        capacity: 2,
        rent: 7600,
        note: "Slightly larger room, upper floor",
        beds: beds("maple-2", 2, ["Available", "Available"]),
      },
    ],
  },
  {
    id: "lakeview-hostel",
    name: "Lakeview Hostel",
    locality: "Nanakramguda",
    address: "Lake View Road, Nanakramguda",
    city: "Hyderabad",
    category: "Boys",
    verification: "Pending Review",
    publication: "Unpublished",
    image: "/images/stay-8.jpg",
    gallery: [
      "/images/stay-8.jpg",
      "/images/interior-2.jpg",
      "/images/interior-3.jpg",
      "/images/stay-5.jpg",
    ],
    about:
      "A low-rise hostel looking onto the lake, with single rooms for students who value privacy. Common meals are served on the terrace each evening.",
    amenities: [
      "Meals included",
      "Lake-facing terrace",
      "Wi-Fi and study desks",
      "Weekly housekeeping",
      "CCTV and security gate",
    ],
    houseRules: [
      "No smoking inside the building",
      "Guests allowed between 8 AM and 8 PM",
      "Quiet hours from 11 PM to 6 AM",
      "No outside alcohol on the premises",
    ],
    contactNumber: "+914040667788",
    rooms: [
      {
        id: "lake-1",
        name: "Second floor · 01",
        type: "Private",
        capacity: 1,
        rent: 7900,
        note: "Lake-facing room, second floor",
        beds: beds("lake-1", 1, ["Available"]),
      },
      {
        id: "lake-2",
        name: "Second floor · 02",
        type: "Private",
        capacity: 1,
        rent: 7900,
        note: "Lake-facing room, second floor",
        beds: beds("lake-2", 1, ["Maintenance"]),
      },
    ],
  },
];

export const OWNER_ENQUIRIES: OwnerEnquiry[] = [];

export const OWNER_PROFILE: OwnerProfile = {
  name: "Ravi Kulkarni",
  email: "ravi@fernwoodresidency.in",
  contactNumber: "+91 98450 11223",
  ownerType: "Property Management Company",
  verification: "Verified",
};
