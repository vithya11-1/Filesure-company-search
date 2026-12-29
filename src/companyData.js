import Papa from "papaparse";

const REQUIRED_COLUMNS = [
  "company_number",
  "name",
  "old_name",
  "state",
  "incorporated",
  "status",
  "paid_up_capital_inr",
];

export function parseCompanies(csvText) {
  const { data, errors, meta } = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });

  if (errors.length > 0) {
    throw new Error("The company dataset contains invalid CSV data.");
  }

  const missingColumns = REQUIRED_COLUMNS.filter(
    (column) => !meta.fields?.includes(column)
  );

  if (missingColumns.length > 0) {
    throw new Error(
      `Missing required columns: ${missingColumns.join(", ")}`
    );
  }

  if (data.length === 0) {
    throw new Error("The company dataset is empty.");
  }

  const seenNumbers = new Set();

  return data.map((row, index) => {
    const company = Object.fromEntries(
      REQUIRED_COLUMNS.map((column) => [
        column,
        String(row[column] ?? "").trim(),
      ])
    );

    if (!company.company_number || !company.name ||
        !company.state || !company.status) {
      throw new Error(`Invalid company record at row ${index + 2}.`);
    }

    if (seenNumbers.has(company.company_number)) {
      throw new Error(
        `Duplicate company number: ${company.company_number}`
      );
    }

    seenNumbers.add(company.company_number);

    const capital = Number(company.paid_up_capital_inr);

    if (
      !company.paid_up_capital_inr ||
      !Number.isSafeInteger(capital) ||
      capital < 0
    ) {
      throw new Error(`Invalid capital at row ${index + 2}.`);
    }

    return {
      ...company,
      paid_up_capital_inr: capital,
    };
  });
}

export async function loadCompanies() {
  const response = await fetch(
    `${import.meta.env.BASE_URL}companies.csv`
  );

  if (!response.ok) {
    throw new Error("Unable to load the company dataset.");
  }

  const csvText = await response.text();

  return parseCompanies(csvText);
}