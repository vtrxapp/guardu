import { describe, expect, test } from "vitest";
import {
  groupHouseholds,
  hasSize,
  matchesResident,
  searchHousehold,
  summariseHouseholds,
  type HouseSize,
} from "@/lib/households";

const houses = [
  { id: "h10", label: "House 10" },
  { id: "h2", label: "House 2" },
  { id: "h3", label: "House 3" },
];
const person = (full_name: string, house_id: string | null, main = false) => ({
  full_name,
  house_id,
  is_primary_contact: main,
  email: `${full_name.split(" ")[0].toLowerCase()}@example.com`,
  phone: "+263771000001" as string | null,
});
const residents = [
  person("Sarah Moyo", "h2"),
  person("John Moyo", "h2", true),
  person("Daniel Moyo", "h2"),
  person("Lisa Moyo", "h2"),
  person("Rudo Dube", "h10", true),
  person("Lost Person", null),
  person("Somewhere Else", "house-of-another-estate"),
];
const { households, unhoused } = groupHouseholds(houses, residents);

describe("grouping", () => {
  test("puts houses in number order, with the main contact first", () => {
    expect(households.map((h) => [h.house.label, h.residents.length])).toEqual([
      ["House 2", 4],
      ["House 3", 0],
      ["House 10", 1],
    ]);
    expect(households[0].residents.map((r) => r.full_name)).toEqual(["John Moyo", "Daniel Moyo", "Lisa Moyo", "Sarah Moyo"]);
    expect(households[0].mainContact?.full_name).toBe("John Moyo");
    expect(households[1].mainContact).toBeUndefined();
  });

  test("never drops or misplaces someone whose house isn't in the list", () => {
    expect(unhoused.map((r) => r.full_name)).toEqual(["Lost Person", "Somewhere Else"]);
  });
});

describe("summary", () => {
  test("counts people and houses", () => {
    expect(summariseHouseholds(households)).toEqual({ houses: 3, empty: 1, average: 1.7 });
  });
  test("an estate with no houses", () => {
    expect(summariseHouseholds([])).toEqual({ houses: 0, empty: 0, average: 0 });
  });
});

test("size filters", () => {
  const found = (size: HouseSize) => households.filter((h) => hasSize(h, size)).map((h) => h.house.label);
  expect(found("all")).toHaveLength(3);
  expect(found("0")).toEqual(["House 3"]);
  expect(found("1")).toEqual(["House 10"]);
  expect(found("2")).toEqual([]);
  expect(found("4+")).toEqual(["House 2"]);
});

describe("search", () => {
  test("finds the house, or someone living in it", () => {
    expect(searchHousehold(households[0], "house 2")).toBe("house");
    expect(searchHousehold(households[0], " sarah ")).toBe("resident");
    expect(searchHousehold(households[0], "rudo")).toBeNull();
    expect(searchHousehold(households[1], "")).toBe("house");
  });

  test("phone numbers however they are written", () => {
    const john = residents[1];
    for (const typed of ["0771000001", "077 100", "+263 77 100 0001", "771000001"]) expect(matchesResident(john, typed)).toBe(true);
    expect(matchesResident(john, "0712")).toBe(false);
    // A house number isn't a phone number.
    expect(matchesResident(john, "10")).toBe(false);
    expect(matchesResident({ ...john, phone: null }, "0771000001")).toBe(false);
  });
});
