/**
 * Resident records and the manual fee ledger.
 *
 * A registration starts as "Pending" after a QR scan and only becomes
 * "Active" once the student confirms it. Payments are recorded by hand —
 * there is no gateway and no online collection anywhere in this module.
 */

export type RegistrationStatus =
  | "Pending"
  | "Confirmed"
  | "Declined"
  | "Active"
  | "Checked Out";
export type PaymentMethod = "Cash" | "Bank transfer" | "UPI";
export type PaymentCategory = "Rent" | "Security Deposit" | "Other";
export type PaymentStatus = "Paid" | "Pending" | "Overdue";

export interface PaymentRecord {
  id: string;
  period: string;
  amount: number;
  dueDate: string;
  paidDate?: string;
  method?: PaymentMethod;
  category?: PaymentCategory;
  status?: PaymentStatus;
  /** Optional reference recorded by the owner. */
  reference?: string;
  /** Owner-only internal notes (never exposed to students). */
  notes?: string;
  createdAt?: string;
}

export interface ResidentRegistration {
  id: string;
  sourceKind?: "proposal" | "admission";
  referenceCode?: string;
  admissionCode?: string;
  /** The opaque identity token or student code associated with the record. */
  token: string;
  studentRecordId?: string;
  studentId: string;
  studentName: string;
  college: string;
  propertyId: string;
  propertyName: string;
  propertyArea?: string;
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
  /** Day of the month the rent falls due. */
  dueDay: number;
  paymentFrequency?: string;
  initialPaymentStatus?: string;
  status: RegistrationStatus;
  createdAt: string;
  expiresAt?: string;
  checkoutDate?: string;
  checkoutNote?: string;
  payments: PaymentRecord[];
}

export function paymentStatus(record: PaymentRecord): PaymentStatus {
  if (record.status) return record.status;
  if (record.paidDate) return "Paid";
  return new Date(record.dueDate).getTime() < Date.now() ? "Overdue" : "Pending";
}

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function nextDueDate(dueDay: number, from = new Date()): string {
  const date = new Date(from.getFullYear(), from.getMonth(), dueDay);
  if (date.getTime() < from.getTime()) {
    date.setMonth(date.getMonth() + 1);
  }
  return date.toISOString();
}

export function periodLabel(date = new Date()): string {
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

function monthsAgo(count: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() - count);
  return periodLabel(date);
}

function dueDateFor(monthsBack: number, day: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() - monthsBack);
  date.setDate(day);
  return date.toISOString();
}

export const SAMPLE_REGISTRATIONS: ResidentRegistration[] = [
  {
    id: "res-1",
    token: "",
    studentId: "PG-2025-0932",
    studentName: "Ananya S.",
    college: "VIT Hyderabad",
    propertyId: "fernwood-residency",
    propertyName: "Fernwood Residency",
    ownerName: "Fernwood Hospitality LLP",
    ownerPhone: "+91 98450 11223",
    ownerEmail: "ravi@fernwoodresidency.in",
    roomId: "fern-a",
    roomName: "A-201",
    bedId: "fern-a-bed-1",
    bedLabel: "A",
    joiningDate: "2026-07-01",
    monthlyRent: 9200,
    securityDeposit: 18400,
    dueDay: 5,
    status: "Active",
    createdAt: "2026-06-18",
    payments: [
      {
        id: "pay-1",
        period: monthsAgo(1),
        amount: 9200,
        dueDate: dueDateFor(1, 5),
        paidDate: dueDateFor(1, 4),
        method: "Bank transfer",
      },
      {
        id: "pay-2",
        period: periodLabel(),
        amount: 9200,
        dueDate: dueDateFor(0, 5),
        paidDate: dueDateFor(0, 3),
        method: "UPI",
      },
    ],
  },
  {
    id: "res-2",
    token: "",
    studentId: "PG-2025-1014",
    studentName: "Rahul M.",
    college: "VIT Hyderabad",
    propertyId: "fernwood-residency",
    propertyName: "Fernwood Residency",
    ownerName: "Fernwood Hospitality LLP",
    ownerPhone: "+91 98450 11223",
    ownerEmail: "ravi@fernwoodresidency.in",
    roomId: "fern-a3",
    roomName: "A-202",
    bedId: "fern-a3-bed-1",
    bedLabel: "A",
    joiningDate: "2026-08-10",
    monthlyRent: 7400,
    securityDeposit: 14800,
    dueDay: 8,
    status: "Active",
    createdAt: "2026-08-02",
    payments: [
      {
        id: "pay-3",
        period: monthsAgo(1),
        amount: 7400,
        dueDate: dueDateFor(1, 8),
        paidDate: dueDateFor(1, 9),
        method: "Cash",
      },
      {
        id: "pay-4",
        period: periodLabel(),
        amount: 7400,
        dueDate: dueDateFor(0, 8),
      },
    ],
  },
  {
    id: "res-3",
    token: "",
    studentId: "PG-2025-1187",
    studentName: "Nikhil R.",
    college: "Woxsen University",
    propertyId: "fernwood-residency",
    propertyName: "Fernwood Residency",
    ownerName: "Fernwood Hospitality LLP",
    ownerPhone: "+91 98450 11223",
    ownerEmail: "ravi@fernwoodresidency.in",
    roomId: "fern-a3",
    roomName: "A-202",
    bedId: "fern-a3-bed-2",
    bedLabel: "B",
    joiningDate: "2026-09-01",
    monthlyRent: 7400,
    securityDeposit: 14800,
    dueDay: 12,
    status: "Active",
    createdAt: "2026-08-26",
    payments: [
      {
        id: "pay-5",
        period: monthsAgo(1),
        amount: 7400,
        dueDate: dueDateFor(1, 12),
        paidDate: dueDateFor(1, 11),
        method: "UPI",
      },
      {
        id: "pay-6",
        period: periodLabel(),
        amount: 7400,
        dueDate: dueDateFor(0, 12),
        paidDate: dueDateFor(0, 12),
        method: "UPI",
      },
    ],
  },
  {
    id: "res-4",
    token: "",
    studentId: "PG-2024-0611",
    studentName: "Sandeep K.",
    college: "L&T Institute of Technology",
    propertyId: "cypress-house",
    propertyName: "Cypress House",
    ownerName: "Cypress House Ventures",
    ownerPhone: "+91 98450 33201",
    ownerEmail: "sameer@cypresshouse.in",
    roomId: "cyp-1",
    roomName: "First floor · 01",
    bedId: "cyp-1-bed-1",
    bedLabel: "A",
    joiningDate: "2026-06-15",
    monthlyRent: 7400,
    securityDeposit: 14800,
    dueDay: 3,
    status: "Active",
    createdAt: "2026-06-02",
    payments: [
      {
        id: "pay-7",
        period: monthsAgo(2),
        amount: 7400,
        dueDate: dueDateFor(2, 3),
        paidDate: dueDateFor(2, 3),
        method: "Cash",
      },
      {
        id: "pay-8",
        period: monthsAgo(1),
        amount: 7400,
        dueDate: dueDateFor(1, 3),
        paidDate: dueDateFor(1, 2),
        method: "Bank transfer",
      },
      {
        id: "pay-9",
        period: periodLabel(),
        amount: 7400,
        dueDate: dueDateFor(0, 3),
      },
    ],
  },
  {
    id: "res-5",
    token: "",
    studentId: "PG-2025-1044",
    studentName: "Abhishek T.",
    college: "L&T Institute of Technology",
    propertyId: "cypress-house",
    propertyName: "Cypress House",
    ownerName: "Cypress House Ventures",
    ownerPhone: "+91 98450 33201",
    ownerEmail: "sameer@cypresshouse.in",
    roomId: "cyp-1",
    roomName: "First floor · 01",
    bedId: "cyp-1-bed-2",
    bedLabel: "B",
    joiningDate: "2026-07-20",
    monthlyRent: 7400,
    securityDeposit: 14800,
    dueDay: 10,
    status: "Active",
    createdAt: "2026-07-11",
    payments: [
      {
        id: "pay-10",
        period: monthsAgo(1),
        amount: 7400,
        dueDate: dueDateFor(1, 10),
        paidDate: dueDateFor(1, 8),
        method: "UPI",
      },
      {
        id: "pay-11",
        period: periodLabel(),
        amount: 7400,
        dueDate: dueDateFor(0, 10),
      },
    ],
  },
  {
    id: "res-6",
    token: "",
    studentId: "PG-2024-0458",
    studentName: "Vivek P.",
    college: "University of Hyderabad",
    propertyId: "cypress-house",
    propertyName: "Cypress House",
    ownerName: "Cypress House Ventures",
    ownerPhone: "+91 98450 33201",
    ownerEmail: "sameer@cypresshouse.in",
    roomId: "cyp-1",
    roomName: "First floor · 01",
    bedId: "cyp-1-bed-3",
    bedLabel: "C",
    joiningDate: "2026-05-05",
    monthlyRent: 7400,
    securityDeposit: 14800,
    dueDay: 7,
    status: "Active",
    createdAt: "2026-04-28",
    payments: [
      {
        id: "pay-12",
        period: monthsAgo(1),
        amount: 7400,
        dueDate: dueDateFor(1, 7),
      },
      {
        id: "pay-13",
        period: periodLabel(),
        amount: 7400,
        dueDate: dueDateFor(0, 7),
        paidDate: dueDateFor(0, 6),
        method: "Cash",
      },
    ],
  },
  {
    id: "res-7",
    token: "",
    studentId: "PG-2025-1290",
    studentName: "Imran S.",
    college: "Symbiosis Hyderabad",
    propertyId: "cypress-house",
    propertyName: "Cypress House",
    ownerName: "Cypress House Ventures",
    ownerPhone: "+91 98450 33201",
    ownerEmail: "sameer@cypresshouse.in",
    roomId: "cyp-2",
    roomName: "First floor · 02",
    bedId: "cyp-2-bed-1",
    bedLabel: "A",
    joiningDate: "2026-09-15",
    monthlyRent: 7900,
    securityDeposit: 15800,
    dueDay: 15,
    status: "Active",
    createdAt: "2026-09-06",
    payments: [
      {
        id: "pay-14",
        period: monthsAgo(1),
        amount: 7900,
        dueDate: dueDateFor(1, 15),
        paidDate: dueDateFor(1, 13),
        method: "Bank transfer",
      },
      {
        id: "pay-15",
        period: periodLabel(),
        amount: 7900,
        dueDate: dueDateFor(0, 15),
      },
    ],
  },
  {
    id: "res-8",
    token: "",
    studentId: "PG-2024-0233",
    studentName: "Harish P.",
    college: "L&T Institute of Technology",
    propertyId: "cypress-house",
    propertyName: "Cypress House",
    ownerName: "Cypress House Ventures",
    ownerPhone: "+91 98450 33201",
    ownerEmail: "sameer@cypresshouse.in",
    roomId: "cyp-2",
    roomName: "First floor · 02",
    bedId: "cyp-2-bed-2",
    bedLabel: "B",
    joiningDate: "2026-01-10",
    monthlyRent: 7900,
    securityDeposit: 15800,
    dueDay: 20,
    status: "Checked Out",
    createdAt: "2025-12-28",
    payments: [
      {
        id: "pay-16",
        period: monthsAgo(6),
        amount: 7900,
        dueDate: dueDateFor(6, 20),
        paidDate: dueDateFor(6, 19),
        method: "Cash",
      },
    ],
  },
];
