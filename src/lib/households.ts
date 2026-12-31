// A household is the residents registered at a house. Every number here is
// counted from those people, never typed in or stored.
export type House = { id: string; label: string };

type Member = {
  full_name: string;
  email: string;
  phone: string | null;
  house_id: string | null;
  is_primary_contact: boolean;
};

export type Household<R extends Member = Member> = {
  house: House;
  /** The main contact first, then everyone else by name. */
  residents: R[];
  mainContact: R | undefined;
};

export type HouseSize = "all" | "0" | "1" | "2" | "3" | "4+";

export const HOUSE_SIZES: { value: HouseSize; label: string; describes: string }[] = [
  { value: "all", label: "All", describes: "All houses" },
  { value: "0", label: "Empty", describes: "Empty houses" },
  { value: "1", label: "1", describes: "Houses with 1 resident" },
  { value: "2", label: "2", describes: "Houses with 2 residents" },
  { value: "3", label: "3", describes: "Houses with 3 residents" },
  { value: "4+", label: "4+", describes: "Houses with 4 or more residents" },
];

// "House 2" comes before "House 10".
const byName = new Intl.Collator("en", { numeric: true, sensitivity: "base" }).compare;

export function groupHouseholds<R extends Member>(houses: House[], residents: R[]) {
  const living = new Map<string, R[]>(houses.map((house) => [house.id, []]));
  const unhoused: R[] = [];
  for (const resident of residents) {
    (living.get(resident.house_id ?? "") ?? unhoused).push(resident);
  }
  const byRole = (a: R, b: R) =>
    Number(b.is_primary_contact) - Number(a.is_primary_contact) || byName(a.full_name, b.full_name);

  const households: Household<R>[] = [...houses]
    .sort((a, b) => byName(a.label, b.label))
    .map((house) => {
      const people = living.get(house.id)!.sort(byRole);
      return { house, residents: people, mainContact: people.find((r) => r.is_primary_contact) };
    });
  return { households, unhoused: unhoused.sort(byRole) };
}

export function summariseHouseholds(households: Household[]) {
  const housed = households.reduce((sum, { residents }) => sum + residents.length, 0);
  return {
    houses: households.length,
    empty: households.filter(({ residents }) => residents.length === 0).length,
    /** Across every house, empty ones included, to one decimal place. */
    average: households.length === 0 ? 0 : Math.round((housed / households.length) * 10) / 10,
  };
}

export function hasSize({ residents }: Household, size: HouseSize): boolean {
  if (size === "all") return true;
  return size === "4+" ? residents.length >= 4 : residents.length === Number(size);
}

// People type phone numbers with spaces, and their own way of starting them.
const digits = (text: string) => text.replace(/\D/g, "").replace(/^(263|0)/, "");

export function matchesResident(person: Pick<Member, "full_name" | "email" | "phone">, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  if ([person.full_name, person.email].some((text) => text.toLowerCase().includes(needle))) return true;
  const number = /^[+\d\s()-]+$/.test(needle) ? digits(needle) : "";
  return number.length >= 3 && digits(person.phone ?? "").includes(number);
}

/** Whether the search found the house itself, or only someone who lives there. */
export function searchHousehold(household: Household, search: string): "house" | "resident" | null {
  const needle = search.trim().toLowerCase();
  if (household.house.label.toLowerCase().includes(needle)) return "house";
  return household.residents.some((r) => matchesResident(r, search)) ? "resident" : null;
}
