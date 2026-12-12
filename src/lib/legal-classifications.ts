export type LawyerPracticeCategory = "civil" | "criminal" | "both";
export type CaseLegalType = "civil" | "criminal";

export const CIVIL_SPECIALTIES = [
  "Property disputes",
  "Family disputes",
  "Contract disputes",
  "Consumer protection",
  "Real estate & RERA",
  "Employment & labour",
  "Civil recovery & insolvency",
  "Tenancy & eviction",
  "Intellectual property",
  "Tax & corporate advisory",
] as const;

export const CRIMINAL_SPECIALTIES = [
  "Criminal defence",
  "Cybercrime & IT Act",
  "Criminal litigation & trials",
  "Bail & anticipatory bail",
  "Economic offences & PMLA",
  "Negotiable Instruments (Sec. 138)",
  "Domestic & matrimonial offences",
  "Quashing & writ petitions",
] as const;

export function getSpecialtiesForCategory(
  cat: LawyerPracticeCategory | CaseLegalType
): string[] {
  if (cat === "civil") return [...CIVIL_SPECIALTIES];
  if (cat === "criminal") return [...CRIMINAL_SPECIALTIES];
  return [...CIVIL_SPECIALTIES, ...CRIMINAL_SPECIALTIES];
}

export function formatCategoryLabel(cat?: LawyerPracticeCategory | CaseLegalType | null): string {
  if (cat === "civil") return "Civil Law";
  if (cat === "criminal") return "Criminal Law";
  if (cat === "both") return "Civil & Criminal Law";
  return "General Practice";
}

export function formatFeeRange(min?: number | null, max?: number | null): string {
  if (typeof min !== "number" && typeof max !== "number") {
    return "Fee on consultation";
  }
  const fmt = (n: number) => `INR ${n.toLocaleString("en-IN")}`;
  if (typeof min === "number" && typeof max === "number" && min !== max) {
    return `${fmt(min)} – ${fmt(max)} / hearing`;
  }
  const single = typeof min === "number" ? min : (max as number);
  return `${fmt(single)} / hearing`;
}
