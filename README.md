# CompanyIndex — Intelligent Company Search

A responsive company search application developed for the FileSure take-home assessment.

CompanyIndex helps users discover company records even when they enter spelling mistakes, abbreviated company names, previous registered names or company identification numbers.

## Features

- Search by registered company name, previous name or CIN
- Typo-tolerant and case-insensitive search
- Company abbreviation normalization
- Relevance-based result ranking
- Matched text highlighting
- Previous-name and approximate-match indicators
- State and company status filters
- Sorting by name, incorporation date and paid-up capital
- Pagination and company detail views
- Copy company identification numbers
- Responsive desktop and mobile interface
- Helpful empty, error and long-input states

## Dataset

The application uses the fictional company dataset supplied by FileSure.

| Property | Value |
|---|---:|
| Company records | 600 |
| Unique company numbers | 600 |
| Unique registered names | 424 |
| Records with previous names | 90 |
| States | 10 |
| Company statuses | 4 |

Company identification numbers are used as unique identifiers because multiple records share identical registered company names.

## Technology Stack

- React
- Vite
- JavaScript
- Fuse.js
- Papa Parse
- Lucide React
- Custom CSS
- Vitest

## System Architecture

    CSV Dataset
         |
         v
    Data Parsing and Validation
         |
         v
    Normalized Search Index
         |
         v
    Hybrid Search Engine
         |
         v
    Filtering and Result Ranking
         |
         v
    Responsive React Interface

The entire application runs on the client side.

For a dataset of 600 records, a backend database or server-side search service would introduce unnecessary deployment complexity.

## Search Strategy

The hybrid search engine combines deterministic matching rules with fuzzy scoring.

Search priority:

1. Exact company identification number
2. Exact registered company name
3. Exact previous registered name
4. Normalized and partial name matches
5. Token-based approximate matches

Company names are normalized to handle capitalization, punctuation, spacing and abbreviations such as Pvt and Ltd.

An edit-distance algorithm supports character insertion, deletion, substitution and adjacent character swaps.

Fuse.js contributes relevance scores for accepted name matches. Explicit matching rules limit unrelated fuzzy results.

A valid exact company number returns a single unique record.

## Example Searches

| Input | Behaviour |
|---|---|
| Kaveriya Trading | Partial name search |
| Kavriya Trading | Missing-letter tolerance |
| Kaveriya Tradign | Adjacent letter swap |
| Kaveriya Trading Pvt Ltd | Abbreviation recognition |
| Everline Foods Pvt Ltd | Previous-name search |
| U63241UP2023PTC100000 | Unique company number lookup |

## Project Structure

    public/
      companies.csv
      favicon.svg

    src/
      App.jsx
      App.css
      index.css
      companyData.js
      companySearch.js
      companySearch.test.js
      main.jsx

    index.html
    vite.config.js
    package.json
    README.md

The data processing and search logic are separated from the React interface to improve maintainability and testability.

## Running Locally

Clone the repository and install dependencies:

```bash
npm install
npm run dev
```

Open the localhost URL displayed in the terminal.

## Testing

```bash
npx vitest run
```

The automated test suite contains 24 tests covering:

- CSV validation and dataset integrity
- Name normalization
- Duplicate registered names
- Previous-name searches
- Typo tolerance
- All 600 exact company number lookups
- Combined filters
- Sorting
- Invalid and excessively long input

## Production Build

```bash
npm run build
npm run lint
```

The production build is generated in the `dist` directory.

## Limitations

- The dataset contains fictional records, not live MCA data.
- Fuzzy matching is deliberately bounded to reduce false positives.
- The client-side architecture is designed for this dataset size. A much larger registry would benefit from indexed server-side search.
- Search input is limited to 120 characters.

## AI-Assisted Development

ChatGPT was used for architectural planning, implementation guidance, code generation, debugging, design refinement and automated test development.

The complete AI conversation history is provided separately in the `ai-chats` directory as required by the FileSure assessment.

## Acknowledgement

Developed by Vithya P for the FileSure take-home project.