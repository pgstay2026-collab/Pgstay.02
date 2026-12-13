export type StayType = "Boys" | "Girls" | "Co-living";
export type RoomType = "Shared" | "Private";
export type AvailabilityTone = "open" | "limited";

export interface RoomOption {
  id: string;
  type: "Shared" | "Private";
  capacity: string;
  /** Total beds in the room. */
  beds: number;
  rent: number;
  /** Beds currently available. */
  available: number;
  note: string;
}

export interface Stay {
  id: string;
  name: string;
  locality: string;
  distance: string;
  college: string;
  address: string;
  city: string;
  type: StayType;
  roomType: RoomType;
  price: number;
  availability: string;
  availabilityTone: AvailabilityTone;
  verified: boolean;
  image: string;
  gallery: string[];
  about: string;
  amenities: string[];
  houseRules: string[];
  rooms: RoomOption[];
  ownerName: string;
  ownerPhone: string;
  mapQuery: string;
}

export const STAYS: Stay[] = [
  {
    id: "fernwood-residency",
    name: "Fernwood Residency",
    locality: "Gachibowli",
    distance: "1.2 km from VIT",
    college: "VIT Hyderabad",
    address: "Plot 42, Survey 118, Road No. 12, Gachibowli",
    city: "Hyderabad",
    type: "Co-living",
    roomType: "Shared",
    price: 9200,
    availability: "Available now",
    availabilityTone: "open",
    verified: true,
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
    rooms: [
      {
        id: "fern-shared-2",
        type: "Shared",
        capacity: "2-sharing",
        beds: 2,
        rent: 9200,
        available: 2,
        note: "Air-conditioned, with an attached bathroom",
      },
      {
        id: "fern-shared-3",
        type: "Shared",
        capacity: "3-sharing",
        beds: 3,
        rent: 7400,
        available: 2,
        note: "Spacious room with a study table",
      },
    ],
    ownerName: "Fernwood Hospitality LLP",
    ownerPhone: "+914040112233",
    mapQuery: "Gachibowli, Hyderabad",
  },
  {
    id: "cypress-house",
    name: "Cypress House",
    locality: "Kondapur",
    distance: "2.4 km from Woxsen",
    college: "Woxsen University",
    address: "Road No. 36, Gulkonda Hills, Kondapur",
    city: "Hyderabad",
    type: "Boys",
    roomType: "Shared",
    price: 7400,
    availability: "3 rooms left",
    availabilityTone: "limited",
    verified: true,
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
    rooms: [
      {
        id: "cypress-shared-2",
        type: "Shared",
        capacity: "2-sharing",
        beds: 2,
        rent: 7900,
        available: 2,
        note: "Attic floor rooms with a study table",
      },
      {
        id: "cypress-shared-3",
        type: "Shared",
        capacity: "3-sharing",
        beds: 3,
        rent: 7400,
        available: 1,
        note: "Compact room, ideal for the academic year",
      },
    ],
    ownerName: "Cypress House Ventures",
    ownerPhone: "+914040445566",
    mapQuery: "Kondapur, Hyderabad",
  },
  {
    id: "sattva-stay",
    name: "Sattva Stay",
    locality: "Madhapur",
    distance: "0.9 km from ISB",
    college: "ISB Hyderabad",
    address: "Road No. 12, Ayodhya Nagar, Madhapur",
    city: "Hyderabad",
    type: "Girls",
    roomType: "Private",
    price: 8600,
    availability: "Limited availability",
    availabilityTone: "limited",
    verified: false,
    image: "/images/property-3.jpg",
    gallery: [
      "/images/property-3.jpg",
      "/images/register-visual.jpg",
      "/images/interior-1.jpg",
      "/images/interior-3.jpg",
    ],
    about:
      "A quiet residence for women close to the Madhapur business district and ISB. Every floor has a warden, and the property runs a strict visitor and curfew policy for residents' families.",
    amenities: [
      "Meals cooked on site",
      "Wi-Fi and study desks",
      "Laundry and ironing",
      "CCTV on all floors",
      "On-call warden",
    ],
    houseRules: [
      "Visitors allowed between 9 AM and 7 PM with prior notice",
      "Curfew at 9 PM, gate closes at 9:30 PM",
      "No smoking inside the building",
      "Outside food is not permitted in rooms",
    ],
    rooms: [
      {
        id: "sattva-private",
        type: "Private",
        capacity: "Single occupancy",
        beds: 1,
        rent: 8600,
        available: 1,
        note: "Furnished room with an attached bathroom",
      },
    ],
    ownerName: "Sattva Stays",
    ownerPhone: "+914040778899",
    mapQuery: "Madhapur, Hyderabad",
  },
  {
    id: "the-fern-house",
    name: "The Fern House",
    locality: "HITEC City",
    distance: "3.1 km from IIIT Hyderabad",
    college: "IIIT Hyderabad",
    address: "Building 9, Cyber Towers, HITEC City",
    city: "Hyderabad",
    type: "Co-living",
    roomType: "Private",
    price: 11500,
    availability: "Available now",
    availabilityTone: "open",
    verified: true,
    image: "/images/stay-4.jpg",
    gallery: [
      "/images/stay-4.jpg",
      "/images/login-visual.jpg",
      "/images/interior-1.jpg",
      "/images/interior-2.jpg",
    ],
    about:
      "Premium studios and shared suites for graduate students, five minutes from the IT campus. Interiors are warm and considered, with a fully serviced common area and resident support.",
    amenities: [
      "Fully furnished rooms",
      "Weekly housekeeping",
      "Gym and co-working lounge",
      "Breakfast included",
      "Wi-Fi and study desks",
      "On-call maintenance",
    ],
    houseRules: [
      "No smoking inside the building",
      "Visitors allowed between 9 AM and 8 PM",
      "Quiet hours from 11 PM to 6 AM",
      "Pets are not permitted",
    ],
    rooms: [
      {
        id: "fernhouse-private",
        type: "Private",
        capacity: "Single occupancy",
        beds: 1,
        rent: 11500,
        available: 1,
        note: "Studio with a kitchenette",
      },
      {
        id: "fernhouse-shared",
        type: "Shared",
        capacity: "2-sharing",
        beds: 2,
        rent: 9800,
        available: 2,
        note: "Suite with an ensuite bathroom",
      },
    ],
    ownerName: "The Fern House Living",
    ownerPhone: "+914040223344",
    mapQuery: "HITEC City, Hyderabad",
  },
  {
    id: "maple-grove-hostel",
    name: "Maple Grove Hostel",
    locality: "Kukatpally",
    distance: "1.8 km from L&T",
    college: "L&T Institute of Technology",
    address: "No. 8, Rajiv Gruhakalpaty Road, Kukatpally",
    city: "Hyderabad",
    type: "Boys",
    roomType: "Shared",
    price: 6800,
    availability: "Available now",
    availabilityTone: "open",
    verified: false,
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
    rooms: [
      {
        id: "maple-shared-3",
        type: "Shared",
        capacity: "3-sharing",
        beds: 3,
        rent: 6800,
        available: 3,
        note: "Compact room with a study table",
      },
      {
        id: "maple-shared-2",
        type: "Shared",
        capacity: "2-sharing",
        beds: 2,
        rent: 7600,
        available: 2,
        note: "Slightly larger room, upper floor",
      },
    ],
    ownerName: "Maple Grove Hostels",
    ownerPhone: "+914040998877",
    mapQuery: "Kukatpally, Hyderabad",
  },
  {
    id: "aurora-stays",
    name: "Aurora Stays",
    locality: "Miyapur",
    distance: "2.6 km from Symbiosis",
    college: "Symbiosis Hyderabad",
    address: "Block C, Botanical Garden Road, Miyapur",
    city: "Hyderabad",
    type: "Girls",
    roomType: "Shared",
    price: 9800,
    availability: "2 rooms left",
    availabilityTone: "limited",
    verified: true,
    image: "/images/stay-6.jpg",
    gallery: [
      "/images/stay-6.jpg",
      "/images/interior-1.jpg",
      "/images/login-visual.jpg",
      "/images/interior-2.jpg",
    ],
    about:
      "A contemporary residence for women with landscaped terraces and a light-filled common lounge. Aurora keeps small groups per floor so residents know their neighbours.",
    amenities: [
      "Breakfast and dinner included",
      "Yoga and reading room",
      "Wi-Fi and study desks",
      "Laundry service",
      "CCTV on all floors",
      "On-call warden",
    ],
    houseRules: [
      "Visitors allowed between 9 AM and 7 PM",
      "Curfew at 9:30 PM",
      "No smoking inside the building",
      "Outside food is not permitted in rooms",
    ],
    rooms: [
      {
        id: "aurora-shared-2",
        type: "Shared",
        capacity: "2-sharing",
        beds: 2,
        rent: 9800,
        available: 2,
        note: "Corner room with a study table",
      },
      {
        id: "aurora-private",
        type: "Private",
        capacity: "Single occupancy",
        beds: 1,
        rent: 12400,
        available: 1,
        note: "Furnished room with an attached bathroom",
      },
    ],
    ownerName: "Aurora Living Spaces",
    ownerPhone: "+914040334455",
    mapQuery: "Miyapur, Hyderabad",
  },
  {
    id: "palm-grove-residence",
    name: "Palm Grove Residence",
    locality: "Gachibowli",
    distance: "2.0 km from VIT",
    college: "VIT Hyderabad",
    address: "Palm Grove Lane, Serilingampally, Gachibowli",
    city: "Hyderabad",
    type: "Co-living",
    roomType: "Shared",
    price: 8400,
    availability: "Available now",
    availabilityTone: "open",
    verified: true,
    image: "/images/stay-7.jpg",
    gallery: [
      "/images/stay-7.jpg",
      "/images/interior-3.jpg",
      "/images/interior-1.jpg",
      "/images/property-1.jpg",
    ],
    about:
      "Set among palms with wide verandas and open-air study tables, Palm Grove suits students who like a quieter, more residential rhythm to campus life.",
    amenities: [
      "Meals included",
      "Open-air study terrace",
      "Wi-Fi and study desks",
      "Laundry service",
      "Bicycle parking",
      "Backup power and water",
    ],
    houseRules: [
      "No smoking inside the building",
      "Visitors allowed between 8 AM and 8 PM",
      "Quiet hours from 11 PM to 6 AM",
      "Pets are not permitted",
    ],
    rooms: [
      {
        id: "palm-shared-2",
        type: "Shared",
        capacity: "2-sharing",
        beds: 2,
        rent: 8400,
        available: 2,
        note: "Veranda-facing room",
      },
      {
        id: "palm-shared-3",
        type: "Shared",
        capacity: "3-sharing",
        beds: 3,
        rent: 6900,
        available: 3,
        note: "Compact room, garden side",
      },
    ],
    ownerName: "Palm Grove Residencies",
    ownerPhone: "+914040556677",
    mapQuery: "Serilingampally, Hyderabad",
  },
  {
    id: "lakeview-hostel",
    name: "Lakeview Hostel",
    locality: "Nanakramguda",
    distance: "1.1 km from University of Hyderabad",
    college: "University of Hyderabad",
    address: "Lake View Road, Nanakramguda",
    city: "Hyderabad",
    type: "Boys",
    roomType: "Private",
    price: 7900,
    availability: "1 room left",
    availabilityTone: "limited",
    verified: false,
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
    rooms: [
      {
        id: "lakeview-private",
        type: "Private",
        capacity: "Single occupancy",
        beds: 1,
        rent: 7900,
        available: 1,
        note: "Lake-facing room, second floor",
      },
    ],
    ownerName: "Lakeview Hostel Trust",
    ownerPhone: "+914040667788",
    mapQuery: "Nanakramguda, Hyderabad",
  },
  {
    id: "solstice-stays",
    name: "Solstice Stays",
    locality: "Banjara Hills",
    distance: "1.7 km from Loyola",
    college: "Loyola College, Hyderabad",
    address: "Road No. 12, Banjara Hills",
    city: "Hyderabad",
    type: "Girls",
    roomType: "Private",
    price: 10500,
    availability: "Available now",
    availabilityTone: "open",
    verified: false,
    image: "/images/stay-9.jpg",
    gallery: [
      "/images/stay-9.jpg",
      "/images/register-visual.jpg",
      "/images/interior-1.jpg",
      "/images/login-visual.jpg",
    ],
    about:
      "A restored residence with arched verandas and lime-washed walls in Banjara Hills. Solstice is small by design, with a resident caretaker and a strong sense of community.",
    amenities: [
      "Home-cooked meals",
      "Jasmine garden and reading room",
      "Wi-Fi and study desks",
      "Laundry and ironing",
      "CCTV on all floors",
      "On-call warden",
    ],
    houseRules: [
      "Visitors allowed between 9 AM and 7 PM with prior notice",
      "Curfew at 9:30 PM",
      "No smoking inside the building",
      "Outside food is not permitted in rooms",
    ],
    rooms: [
      {
        id: "solstice-private",
        type: "Private",
        capacity: "Single occupancy",
        beds: 1,
        rent: 10500,
        available: 1,
        note: "Veranda room with an attached bathroom",
      },
    ],
    ownerName: "Solstice Stays",
    ownerPhone: "+914040445566",
    mapQuery: "Banjara Hills, Hyderabad",
  },
];

export interface StudentProfile {
  name: string;
  email: string;
  phone: string;
  studentId: string;
  college: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  locality: string;
  accommodation: StayType;
}

export const INITIAL_PROFILE: StudentProfile = {
  name: "Aarav Sharma",
  email: "aarav.sharma@vit.ac.in",
  phone: "",
  studentId: "PG-2026-0148",
  college: "VIT Hyderabad",
  emergencyContactName: "",
  emergencyContactPhone: "",
  locality: "Gachibowli",
  accommodation: "Co-living",
};

export type EnquiryStatus =
  | "New"
  | "Awaiting Response"
  | "Contacted"
  | "Visit Scheduled"
  | "Converted"
  | "Closed";

export interface Enquiry {
  id: string;
  enquiryCode?: string;
  stayId: string;
  stayName: string;
  locality: string;
  image: string;
  status: EnquiryStatus;
  sentOn: string;
  note: string;
  roomInterest?: string;
  preferredMoveInDate?: string;
}

export const INITIAL_ENQUIRIES: Enquiry[] = [];
