export type VerificationStatus =
  | "Unverified"
  | "Verified"
  | "Pending Review"
  | "Additional Information Required"
  | "Rejected";
export type PublicationStatus = "Published" | "Unpublished";
export type AccountStatus = "Active" | "Suspended";
export type EnquiryStatus = "New" | "Responded" | "Closed";

export interface AdminDocument {
  id: string;
  name: string;
  kind: string;
  size: string;
  uploadedOn: string;
  storagePath?: string;
}

export interface AdminHistoryEntry {
  id: string;
  date: string;
  event: string;
  note: string;
}

export interface AdminOwner {
  id: string;
  name: string;
  email: string;
  phone: string;
  businessName: string;
  businessType: "Individual Owner" | "Property Management Company";
  propertyCount: number;
  verification: VerificationStatus;
  registeredOn: string;
  account: AccountStatus;
  documents: AdminDocument[];
  history: AdminHistoryEntry[];
  latestSubmissionId?: string;
  submissionStatus?: string;
  rejectionReason?: string | null;
}

export interface AdminProperty {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  locality: string;
  city: string;
  address: string;
  category: "Boys" | "Girls" | "Co-living";
  verification: VerificationStatus;
  publication: PublicationStatus;
  image: string;
  submittedOn: string;
  registeredOn: string;
  totalBeds: number;
  availableBeds: number;
  amenities: string[];
  documents: AdminDocument[];
  history: AdminHistoryEntry[];
  latestSubmissionId?: string;
  submissionStatus?: string;
  rejectionReason?: string | null;
}

export interface AdminStudent {
  id: string;
  name: string;
  studentId: string;
  email: string;
  college: string;
  registeredOn: string;
  account: AccountStatus;
  enquiries: number;
}

export interface AdminEnquiry {
  id: string;
  studentId?: string;
  studentName: string;
  propertyName: string;
  ownerName: string;
  locality: string;
  date: string;
  status: EnquiryStatus;
  roomInterest?: string;
}

export interface ActivityItem {
  id: string;
  time: string;
  title: string;
  detail: string;
  kind: "owner" | "property" | "decision" | "enquiry";
}

export const ADMIN_OWNERS: AdminOwner[] = [
  {
    id: "own-fernwood",
    name: "Ravi Kulkarni",
    email: "ravi@fernwoodresidency.in",
    phone: "+91 98450 11223",
    businessName: "Fernwood Hospitality LLP",
    businessType: "Property Management Company",
    propertyCount: 2,
    verification: "Verified",
    registeredOn: "14 Mar 2025",
    account: "Active",
    documents: [
      {
        id: "doc-1",
        name: "fernwood-gst-certificate.pdf",
        kind: "GST registration",
        size: "412 KB",
        uploadedOn: "14 Mar 2025",
      },
      {
        id: "doc-2",
        name: "fernwood-ownership-deed.pdf",
        kind: "Proof of ownership",
        size: "1.2 MB",
        uploadedOn: "14 Mar 2025",
      },
    ],
    history: [
      {
        id: "h-1",
        date: "16 Mar 2025",
        event: "Owner verified",
        note: "Documents reviewed and approved by the verification desk.",
      },
      {
        id: "h-2",
        date: "14 Mar 2025",
        event: "Registration received",
        note: "Owner signed up and submitted business documents.",
      },
    ],
  },
  {
    id: "own-cypress",
    name: "Sameer Kulkarni",
    email: "sameer@cypresshouse.in",
    phone: "+91 98450 33201",
    businessName: "Cypress House Ventures",
    businessType: "Property Management Company",
    propertyCount: 1,
    verification: "Verified",
    registeredOn: "02 Aug 2025",
    account: "Active",
    documents: [
      {
        id: "doc-3",
        name: "cypress-lease-agreement.pdf",
        kind: "Rental agreement",
        size: "886 KB",
        uploadedOn: "02 Aug 2025",
      },
    ],
    history: [
      {
        id: "h-3",
        date: "05 Aug 2025",
        event: "Owner verified",
        note: "Lease agreement and registry proof accepted.",
      },
    ],
  },
  {
    id: "own-priya",
    name: "Priya Nandakumar",
    email: "priya@solsticehomes.in",
    phone: "+91 99400 88120",
    businessName: "Solstice Homes",
    businessType: "Individual Owner",
    propertyCount: 1,
    verification: "Pending Review",
    registeredOn: "06 Dec 2026",
    account: "Active",
    documents: [
      {
        id: "doc-4",
        name: "solstice-tax-receipt.pdf",
        kind: "Proof of ownership",
        size: "528 KB",
        uploadedOn: "06 Dec 2026",
      },
    ],
    history: [
      {
        id: "h-4",
        date: "06 Dec 2026",
        event: "Registration received",
        note: "Owner submitted tax receipts for the building.",
      },
    ],
  },
  {
    id: "own-arun",
    name: "Arun Bhat",
    email: "arun.bhat@lakeline.co.in",
    phone: "+91 98860 41277",
    businessName: "Lake Line Living",
    businessType: "Individual Owner",
    propertyCount: 1,
    verification: "Pending Review",
    registeredOn: "08 Dec 2026",
    account: "Active",
    documents: [
      {
        id: "doc-5",
        name: "lakeline-id-proof.pdf",
        kind: "Identity proof",
        size: "318 KB",
        uploadedOn: "08 Dec 2026",
      },
    ],
    history: [
      {
        id: "h-5",
        date: "08 Dec 2026",
        event: "Registration received",
        note: "Identity proof uploaded. Ownership document outstanding.",
      },
    ],
  },
  {
    id: "own-harsh",
    name: "Harsh Vardhan",
    email: "harsh@maplegrovehostels.in",
    phone: "+91 90000 77421",
    businessName: "Maple Grove Hostels",
    businessType: "Property Management Company",
    propertyCount: 2,
    verification: "Pending Review",
    registeredOn: "09 Dec 2026",
    account: "Active",
    documents: [
      {
        id: "doc-6",
        name: "maplegrove-company-pan.pdf",
        kind: "Business registration",
        size: "740 KB",
        uploadedOn: "09 Dec 2026",
      },
      {
        id: "doc-7",
        name: "maplegrove-licence.pdf",
        kind: "Operating licence",
        size: "960 KB",
        uploadedOn: "09 Dec 2026",
      },
    ],
    history: [
      {
        id: "h-6",
        date: "09 Dec 2026",
        event: "Registration received",
        note: "Two properties submitted for verification.",
      },
    ],
  },
  {
    id: "own-fatima",
    name: "Fatima Rahman",
    email: "fatima@auroraliving.in",
    phone: "+91 96765 33012",
    businessName: "Aurora Living Spaces",
    businessType: "Individual Owner",
    propertyCount: 1,
    verification: "Verified",
    registeredOn: "19 Feb 2026",
    account: "Active",
    documents: [
      {
        id: "doc-8",
        name: "aurora-handover-letter.pdf",
        kind: "Authorisation letter",
        size: "402 KB",
        uploadedOn: "19 Feb 2026",
      },
    ],
    history: [
      {
        id: "h-7",
        date: "21 Feb 2026",
        event: "Owner verified",
        note: "Authorisation letter verified against the registry.",
      },
    ],
  },
  {
    id: "own-deepak",
    name: "Deepak Nair",
    email: "deepak.nair@novastays.in",
    phone: "+91 98470 55092",
    businessName: "Nova Stays",
    businessType: "Property Management Company",
    propertyCount: 3,
    verification: "Rejected",
    registeredOn: "22 Nov 2026",
    account: "Suspended",
    documents: [],
    history: [
      {
        id: "h-8",
        date: "27 Nov 2026",
        event: "Verification rejected",
        note: "Ownership documents could not be matched to the listed address.",
      },
      {
        id: "h-9",
        date: "22 Nov 2026",
        event: "Registration received",
        note: "Three properties submitted under one entity.",
      },
    ],
  },
];

export const ADMIN_PROPERTIES: AdminProperty[] = [
  {
    id: "prop-fernwood",
    name: "Fernwood Residency",
    ownerId: "own-fernwood",
    ownerName: "Ravi Kulkarni",
    locality: "Gachibowli",
    city: "Hyderabad",
    address: "Plot 42, Survey 118, Road No. 12, Gachibowli",
    category: "Co-living",
    verification: "Verified",
    publication: "Published",
    image: "/images/property-1.jpg",
    submittedOn: "21 Mar 2025",
    registeredOn: "24 Mar 2025",
    totalBeds: 6,
    availableBeds: 2,
    amenities: ["Meals included", "Wi-Fi and study desks", "Laundry service", "24x7 security"],
    documents: [
      {
        id: "pdoc-1",
        name: "fernwood-fire-noc.pdf",
        kind: "Fire safety certificate",
        size: "604 KB",
        uploadedOn: "21 Mar 2025",
      },
    ],
    history: [
      {
        id: "ph-1",
        date: "22 Mar 2025",
        event: "Property published",
        note: "Live for students near VIT Hyderabad.",
      },
      {
        id: "ph-2",
        date: "21 Mar 2025",
        event: "Property submitted",
        note: "First listing from Fernwood Hospitality LLP.",
      },
    ],
  },
  {
    id: "prop-cypress",
    name: "Cypress House",
    ownerId: "own-cypress",
    ownerName: "Sameer Kulkarni",
    locality: "Kondapur",
    city: "Hyderabad",
    address: "Road No. 36, Gulkonda Hills, Kondapur",
    category: "Boys",
    verification: "Verified",
    publication: "Published",
    image: "/images/property-2.jpg",
    submittedOn: "07 Aug 2025",
    registeredOn: "09 Aug 2025",
    totalBeds: 5,
    availableBeds: 1,
    amenities: ["Breakfast and dinner included", "Gym and common room", "Backup power and water"],
    documents: [
      {
        id: "pdoc-2",
        name: "cypress-fire-noc.pdf",
        kind: "Fire safety certificate",
        size: "512 KB",
        uploadedOn: "07 Aug 2025",
      },
    ],
    history: [
      {
        id: "ph-3",
        date: "08 Aug 2025",
        event: "Property published",
        note: "Live for students near Woxsen University.",
      },
    ],
  },
  {
    id: "prop-solstice",
    name: "Solstice Stays",
    ownerId: "own-priya",
    ownerName: "Priya Nandakumar",
    locality: "Banjara Hills",
    city: "Hyderabad",
    address: "Road No. 12, Banjara Hills",
    category: "Girls",
    verification: "Pending Review",
    publication: "Unpublished",
    image: "/images/stay-9.jpg",
    submittedOn: "06 Dec 2026",
    registeredOn: "06 Dec 2026",
    totalBeds: 14,
    availableBeds: 14,
    amenities: ["Home-cooked meals", "Jasmine garden", "Wi-Fi and study desks", "On-call warden"],
    documents: [
      {
        id: "pdoc-3",
        name: "solstice-encumbrance.pdf",
        kind: "Encumbrance certificate",
        size: "690 KB",
        uploadedOn: "06 Dec 2026",
      },
    ],
    history: [
      {
        id: "ph-4",
        date: "06 Dec 2026",
        event: "Property submitted",
        note: "Awaiting verification review.",
      },
    ],
  },
  {
    id: "prop-lakeview",
    name: "Lakeview Hostel",
    ownerId: "own-arun",
    ownerName: "Arun Bhat",
    locality: "Nanakramguda",
    city: "Hyderabad",
    address: "Lake View Road, Nanakramguda",
    category: "Boys",
    verification: "Pending Review",
    publication: "Unpublished",
    image: "/images/stay-8.jpg",
    submittedOn: "08 Dec 2026",
    registeredOn: "08 Dec 2026",
    totalBeds: 16,
    availableBeds: 12,
    amenities: ["Meals included", "Lake-facing terrace", "CCTV and security gate"],
    documents: [],
    history: [
      {
        id: "ph-5",
        date: "08 Dec 2026",
        event: "Property submitted",
        note: "Ownership document still outstanding from the owner.",
      },
    ],
  },
  {
    id: "prop-maple",
    name: "Maple Grove Hostel",
    ownerId: "own-harsh",
    ownerName: "Harsh Vardhan",
    locality: "Kukatpally",
    city: "Hyderabad",
    address: "No. 8, Rajiv Gruhakalpaty Road, Kukatpally",
    category: "Boys",
    verification: "Pending Review",
    publication: "Unpublished",
    image: "/images/stay-5.jpg",
    submittedOn: "09 Dec 2026",
    registeredOn: "09 Dec 2026",
    totalBeds: 22,
    availableBeds: 22,
    amenities: ["Meals included", "Wi-Fi and study desks", "Common television room"],
    documents: [
      {
        id: "pdoc-4",
        name: "maple-occupancy-certificate.pdf",
        kind: "Occupancy certificate",
        size: "820 KB",
        uploadedOn: "09 Dec 2026",
      },
    ],
    history: [
      {
        id: "ph-6",
        date: "09 Dec 2026",
        event: "Property submitted",
        note: "Awaiting verification review.",
      },
    ],
  },
  {
    id: "prop-aurora",
    name: "Aurora Stays",
    ownerId: "own-fatima",
    ownerName: "Fatima Rahman",
    locality: "Miyapur",
    city: "Hyderabad",
    address: "Block C, Botanical Garden Road, Miyapur",
    category: "Girls",
    verification: "Verified",
    publication: "Published",
    image: "/images/stay-6.jpg",
    submittedOn: "21 Feb 2026",
    registeredOn: "23 Feb 2026",
    totalBeds: 20,
    availableBeds: 4,
    amenities: ["Breakfast and dinner included", "Yoga and reading room", "Laundry service"],
    documents: [
      {
        id: "pdoc-5",
        name: "aurora-fire-noc.pdf",
        kind: "Fire safety certificate",
        size: "498 KB",
        uploadedOn: "21 Feb 2026",
      },
    ],
    history: [
      {
        id: "ph-7",
        date: "22 Feb 2026",
        event: "Property published",
        note: "Live for students near Symbiosis Hyderabad.",
      },
    ],
  },
  {
    id: "prop-palm",
    name: "Palm Grove Residence",
    ownerId: "own-fernwood",
    ownerName: "Ravi Kulkarni",
    locality: "Gachibowli",
    city: "Hyderabad",
    address: "Palm Grove Lane, Serilingampally, Gachibowli",
    category: "Co-living",
    verification: "Pending Review",
    publication: "Unpublished",
    image: "/images/stay-7.jpg",
    submittedOn: "11 Dec 2026",
    registeredOn: "11 Dec 2026",
    totalBeds: 26,
    availableBeds: 26,
    amenities: ["Meals included", "Open-air study terrace", "Bicycle parking"],
    documents: [
      {
        id: "pdoc-6",
        name: "palmgrove-fire-noc.pdf",
        kind: "Fire safety certificate",
        size: "575 KB",
        uploadedOn: "11 Dec 2026",
      },
    ],
    history: [
      {
        id: "ph-8",
        date: "11 Dec 2026",
        event: "Property submitted",
        note: "Second listing from Fernwood Hospitality LLP.",
      },
    ],
  },
  {
    id: "prop-nova",
    name: "Nova Business Suites",
    ownerId: "own-deepak",
    ownerName: "Deepak Nair",
    locality: "Hitech City",
    city: "Hyderabad",
    address: "Tower 3, Cyber Towers, Hitech City",
    category: "Co-living",
    verification: "Rejected",
    publication: "Unpublished",
    image: "/images/property-3.jpg",
    submittedOn: "22 Nov 2026",
    registeredOn: "22 Nov 2026",
    totalBeds: 30,
    availableBeds: 0,
    amenities: ["Furnished studios", "Gym", "Breakfast included"],
    documents: [],
    history: [
      {
        id: "ph-9",
        date: "27 Nov 2026",
        event: "Verification rejected",
        note: "Ownership documents could not be matched to the listed address.",
      },
    ],
  },
];

export const ADMIN_STUDENTS: AdminStudent[] = [
  {
    id: "stu-1",
    name: "Aarav Sharma",
    studentId: "PG-2026-0148",
    email: "aarav.sharma@vit.ac.in",
    college: "VIT Hyderabad",
    registeredOn: "02 Sep 2026",
    account: "Active",
    enquiries: 4,
  },
  {
    id: "stu-2",
    name: "Meera Iyer",
    studentId: "PG-2026-0172",
    email: "meera.iyer@woxsen.edu.in",
    college: "Woxsen University",
    registeredOn: "11 Sep 2026",
    account: "Active",
    enquiries: 2,
  },
  {
    id: "stu-3",
    name: "Karan Mehta",
    studentId: "PG-2026-0189",
    email: "karan.mehta@ltit.edu.in",
    college: "L&T Institute of Technology",
    registeredOn: "19 Sep 2026",
    account: "Active",
    enquiries: 1,
  },
  {
    id: "stu-4",
    name: "Sameer Qureshi",
    studentId: "PG-2026-0204",
    email: "sameer.q@ltit.edu.in",
    college: "L&T Institute of Technology",
    registeredOn: "27 Sep 2026",
    account: "Active",
    enquiries: 3,
  },
  {
    id: "stu-5",
    name: "Ishita Banerjee",
    studentId: "PG-2026-0231",
    email: "ishita.banerjee@isb.edu.in",
    college: "ISB Hyderabad",
    registeredOn: "05 Oct 2026",
    account: "Active",
    enquiries: 2,
  },
  {
    id: "stu-6",
    name: "Rohan Deshpande",
    studentId: "PG-2026-0248",
    email: "rohan.d@symbiosis.ac.in",
    college: "Symbiosis Hyderabad",
    registeredOn: "14 Oct 2026",
    account: "Active",
    enquiries: 1,
  },
  {
    id: "stu-7",
    name: "Tara Menon",
    studentId: "PG-2026-0273",
    email: "tara.menon@loyola.edu",
    college: "Loyola College, Hyderabad",
    registeredOn: "28 Oct 2026",
    account: "Active",
    enquiries: 5,
  },
  {
    id: "stu-8",
    name: "Arjun Reddy",
    studentId: "PG-2026-0296",
    email: "arjun.reddy@iiith.ac.in",
    college: "IIIT Hyderabad",
    registeredOn: "09 Nov 2026",
    account: "Active",
    enquiries: 1,
  },
  {
    id: "stu-9",
    name: "Nikita Joshi",
    studentId: "PG-2026-0311",
    email: "nikita.joshi@gmail.com",
    college: "Not verified",
    registeredOn: "21 Nov 2026",
    account: "Suspended",
    enquiries: 0,
  },
  {
    id: "stu-10",
    name: "Farhan Ali",
    studentId: "PG-2026-0338",
    email: "farhan.ali@vit.ac.in",
    college: "VIT Hyderabad",
    registeredOn: "03 Dec 2026",
    account: "Active",
    enquiries: 2,
  },
];

export const ADMIN_ENQUIRIES: AdminEnquiry[] = [
  {
    id: "aenq-1",
    studentName: "Aarav Sharma",
    propertyName: "Fernwood Residency",
    ownerName: "Ravi Kulkarni",
    locality: "Gachibowli",
    date: "14 Dec 2026",
    status: "New",
    roomInterest: "Shared · 2-sharing",
  },
  {
    id: "aenq-2",
    studentName: "Meera Iyer",
    propertyName: "Fernwood Residency",
    ownerName: "Ravi Kulkarni",
    locality: "Gachibowli",
    date: "13 Dec 2026",
    status: "Responded",
    roomInterest: "Shared · 3-sharing",
  },
  {
    id: "aenq-3",
    studentName: "Karan Mehta",
    propertyName: "Cypress House",
    ownerName: "Sameer Kulkarni",
    locality: "Kondapur",
    date: "12 Dec 2026",
    status: "New",
  },
  {
    id: "aenq-4",
    studentName: "Tara Menon",
    propertyName: "Cypress House",
    ownerName: "Sameer Kulkarni",
    locality: "Kondapur",
    date: "11 Dec 2026",
    status: "Responded",
    roomInterest: "Shared · 3-sharing",
  },
  {
    id: "aenq-5",
    studentName: "Ishita Banerjee",
    propertyName: "Aurora Stays",
    ownerName: "Fatima Rahman",
    locality: "Miyapur",
    date: "10 Dec 2026",
    status: "New",
  },
  {
    id: "aenq-6",
    studentName: "Sameer Qureshi",
    propertyName: "Maple Grove Hostel",
    ownerName: "Harsh Vardhan",
    locality: "Kukatpally",
    date: "10 Dec 2026",
    status: "Closed",
  },
  {
    id: "aenq-7",
    studentName: "Rohan Deshpande",
    propertyName: "Aurora Stays",
    ownerName: "Fatima Rahman",
    locality: "Miyapur",
    date: "08 Dec 2026",
    status: "Responded",
  },
  {
    id: "aenq-8",
    studentName: "Arjun Reddy",
    propertyName: "Lakeview Hostel",
    ownerName: "Arun Bhat",
    locality: "Nanakramguda",
    date: "07 Dec 2026",
    status: "New",
  },
  {
    id: "aenq-9",
    studentName: "Farhan Ali",
    propertyName: "Fernwood Residency",
    ownerName: "Ravi Kulkarni",
    locality: "Gachibowli",
    date: "05 Dec 2026",
    status: "Closed",
  },
];

export const ADMIN_ACTIVITY: ActivityItem[] = [
  {
    id: "act-1",
    time: "Today · 09:42",
    title: "Owner registered",
    detail: "Harsh Vardhan submitted Maple Grove Hostels for review.",
    kind: "owner",
  },
  {
    id: "act-2",
    time: "Today · 09:15",
    title: "Property submitted",
    detail: "Palm Grove Residence was submitted by Fernwood Hospitality LLP.",
    kind: "property",
  },
  {
    id: "act-3",
    time: "Yesterday · 17:30",
    title: "Verification rejected",
    detail: "Nova Business Suites was rejected — ownership could not be matched.",
    kind: "decision",
  },
  {
    id: "act-4",
    time: "Yesterday · 14:05",
    title: "Property published",
    detail: "Aurora Stays is now live for students near Symbiosis Hyderabad.",
    kind: "decision",
  },
  {
    id: "act-5",
    time: "12 Dec · 11:20",
    title: "Enquiry received",
    detail: "Aarav Sharma enquired about a 2-sharing room at Fernwood Residency.",
    kind: "enquiry",
  },
  {
    id: "act-6",
    time: "11 Dec · 16:45",
    title: "Owner registered",
    detail: "Arun Bhat joined and uploaded identity proof.",
    kind: "owner",
  },
  {
    id: "act-7",
    time: "10 Dec · 10:12",
    title: "Property published",
    detail: "Cypress House is now live for students near Woxsen University.",
    kind: "decision",
  },
];

export const ADMIN_STUDENT_TOTAL = 12480;
export const ADMIN_OWNER_TOTAL = 386;
