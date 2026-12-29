import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseCompanies } from "./companyData";
import {
  createSearchIndex,
  searchCompanies,
  editDistance,
} from "./companySearch";

const csv = readFileSync(
  new URL("../public/companies.csv", import.meta.url),
  "utf8"
);

const companies = parseCompanies(csv);
const index = createSearchIndex(companies);

const search = (query, filters = {}) =>
  searchCompanies(index, { query, ...filters });

describe("Dataset integrity", () => {
  it("loads all 600 company records", () => {
    expect(companies).toHaveLength(600);
  });

  it("contains 600 unique company identification numbers", () => {
    const numbers = new Set(
      companies.map((company) => company.company_number)
    );

    expect(numbers.size).toBe(600);
  });

  it("contains 90 companies with previous names", () => {
    expect(
      companies.filter((company) => company.old_name)
    ).toHaveLength(90);
  });

  it("converts paid-up capital to numbers", () => {
    expect(
      companies.every(
        (company) =>
          typeof company.paid_up_capital_inr === "number"
      )
    ).toBe(true);
  });

  it("rejects a CSV with missing columns", () => {
    expect(() => parseCompanies("name\nExample")).toThrow();
  });
});

describe("Search functionality", () => {
  it("displays all companies for empty input", () => {
    expect(search("")).toHaveLength(600);
  });

  it("supports case-insensitive searches", () => {
    const upper = search("KAVERIYA TRADING");
    const lower = search("kaveriya trading");

    expect(upper).toEqual(lower);
  });

  it("prioritizes all five identical registered names", () => {
    const results = search(
      "Kaveriya Trading Private Limited"
    );

    expect(results.slice(0, 5)).toHaveLength(5);

    expect(
      results.slice(0, 5).every(
        ({ company }) =>
          company.name === "Kaveriya Trading Private Limited"
      )
    ).toBe(true);
  });

  it("recognizes abbreviated company names", () => {
    const results = search("Kaveriya Trading Pvt. Ltd.");

    expect(results[0].company.name).toBe(
      "Kaveriya Trading Private Limited"
    );
  });

  it("tolerates a missing letter", () => {
    const results = search("Kavriya Trading");

    expect(
      results.some(
        ({ company, match }) =>
          company.name === "Kaveriya Trading Private Limited" &&
          match.kind === "fuzzy"
      )
    ).toBe(true);
  });

  it("tolerates swapped letters", () => {
    const results = search("Kaveriya Tradign");

    expect(
      results.some(
        ({ company, match }) =>
          company.name === "Kaveriya Trading Private Limited" &&
          match.kind === "fuzzy"
      )
    ).toBe(true);
  });

  it("finds companies using previous names", () => {
    const results = search("Everline Foods Pvt Ltd");

    expect(results[0].company.name).toBe(
      "Quillon Agro India Private Limited"
    );

    expect(results[0].match.field).toBe("old_name");
  });

  it("finds every company using its exact identification number", () => {
    for (const company of companies) {
      const results = search(company.company_number);

      expect(results).toHaveLength(1);
      expect(results[0].company.company_number).toBe(
        company.company_number
      );
    }
  });

  it("tolerates a typo in a company number", () => {
    const results = search("U63241UP2023PTC100001");

    expect(
      results.some(
        ({ company }) =>
          company.company_number === "U63241UP2023PTC100000"
      )
    ).toBe(true);
  });

  it("returns no results for unrelated text", () => {
    expect(search("zxvqpwzkjq")).toHaveLength(0);
  });

  it("handles punctuation-only input", () => {
    expect(search("!!!")).toHaveLength(0);
  });

  it("handles excessively long input", () => {
    expect(search("x".repeat(121))).toHaveLength(0);
  });

  it("counts adjacent letter swaps as one edit", () => {
    expect(editDistance("trading", "tradign")).toBe(1);
  });
});

describe("Filtering and sorting", () => {
  it("filters companies by state", () => {
    const results = search("", { state: "Tamil Nadu" });

    expect(results).toHaveLength(52);
  });

  it("filters companies by status", () => {
    const results = search("", { status: "Active" });

    expect(results).toHaveLength(339);
  });

  it("combines state and status filters", () => {
    const results = search("", {
      state: "Tamil Nadu",
      status: "Active",
    });

    expect(results).toHaveLength(35);

    expect(
      results.every(
        ({ company }) =>
          company.state === "Tamil Nadu" &&
          company.status === "Active"
      )
    ).toBe(true);
  });

  it("respects filters during exact company number searches", () => {
    const results = search("U63241UP2023PTC100000", {
      state: "Tamil Nadu",
    });

    expect(results).toHaveLength(0);
  });

  it("sorts companies by paid-up capital", () => {
    const results = search("", { sort: "capital" });

    expect(results[0].company.paid_up_capital_inr).toBe(49900000);
  });

  it("sorts incorporation dates from newest to oldest", () => {
    const results = search("", { sort: "newest" });

    expect(
      results.every(
        ({ company }, index) =>
          index === 0 ||
          results[index - 1].company.incorporated >=
            company.incorporated
      )
    ).toBe(true);
  });
});