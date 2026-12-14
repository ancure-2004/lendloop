export type Category =
  | "power_tools"
  | "garden"
  | "kitchen"
  | "camping"
  | "automotive"
  | "electronics"
  | "other";

export type Condition = "like_new" | "good" | "fair";

export type Availability = "available" | "borrowed";

export type LoanStatus =
  | "pending"
  | "approved"
  | "declined"
  | "returned"
  | "cancelled";

export const CATEGORY_LABELS: Record<Category, string> = {
  power_tools: "Power Tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  automotive: "Automotive",
  electronics: "Electronics",
  other: "Other",
};

export const CONDITION_LABELS: Record<Condition, string> = {
  like_new: "Like New",
  good: "Good",
  fair: "Fair",
};

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  available: "Available",
  borrowed: "Borrowed",
};

export const AVAILABILITY_BADGE_CLASSES: Record<Availability, string> = {
  available: "bg-emerald-50 text-emerald-800 border-emerald-200",
  borrowed: "bg-amber-50 text-amber-800 border-amber-200",
};

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  returned: "Returned",
  cancelled: "Cancelled",
};

export const LOAN_STATUS_BADGE_CLASSES: Record<LoanStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  declined: "bg-stone-100 text-slate-600 border-stone-200",
  returned: "bg-slate-100 text-slate-700 border-slate-200",
  cancelled: "bg-rose-50 text-rose-800 border-rose-200",
};

export function categoryImage(category: Category): string {
  return `/assets/tools/${category}.png`;
}
