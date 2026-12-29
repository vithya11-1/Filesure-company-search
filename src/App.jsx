import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Building2,
  Database,
  X,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Copy,
  Check,
  AlertCircle,
  SearchX,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";

import { loadCompanies } from "./companyData";
import {
  createSearchIndex,
  searchCompanies,
  normalizeName,
  MAX_QUERY_LENGTH,
} from "./companySearch";

import "./App.css";

const PAGE_SIZE = 10;

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

function StatusBadge({ status }) {
  const statusClass = status.toLowerCase().replaceAll(" ", "-");

  return (
    <span className={`status-badge ${statusClass}`}>
      <span className="status-dot" />
      {status}
    </span>
  );
}

function Highlight({ text, query }) {
  const words = normalizeName(query)
    .split(" ")
    .filter((word) => word.length >= 3);

  if (!words.length || !text) return text;

  const regex = new RegExp(
    `(${words.sort((a, b) => b.length - a.length).join("|")})`,
    "gi"
  );

  return text.split(regex).map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index}>{part}</mark>
    ) : (
      part
    )
  );
}

function MatchBadge({ match }) {
  if (!match) return null;

  let label = "Name match";

  if (match.field === "old_name") {
    label =
      match.kind === "fuzzy"
        ? "Previous name · approximate"
        : "Previous name match";
  } else if (match.field === "company_number") {
    label =
      match.kind === "fuzzy"
        ? "Similar company number"
        : "Company number match";
  } else if (match.kind === "fuzzy") {
    label = "Approximate match";
  } else if (match.kind === "exact") {
    label = "Exact name match";
  }

  return <span className="match-badge">{label}</span>;
}

function CompanyDetails({ company, onClose }) {
  const dialogRef = useRef(null);
  const [copyStatus, setCopyStatus] = useState("idle");

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(company.company_number);
      setCopyStatus("success");
    } catch {
      setCopyStatus("error");
    }
  }

  const fields = [
    ["Company number (CIN)", company.company_number],
    ["Previous name", company.old_name || "Not available"],
    ["Registered state", company.state],
    ["Incorporation date", formatDate(company.incorporated)],
    ["Paid-up capital", currencyFormatter.format(
      company.paid_up_capital_inr
    )],
  ];

  return (
    <dialog
      ref={dialogRef}
      className="company-dialog"
      aria-labelledby="details-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dialogRef.current.close();
        }
      }}
    >
      <div className="dialog-content">
        <div className="dialog-top">
          <div className="detail-icon">
            <Building2 size={28} />
          </div>

          <button
            className="icon-button"
            aria-label="Close company details"
            onClick={() => dialogRef.current.close()}
          >
            <X size={22} />
          </button>
        </div>

        <StatusBadge status={company.status} />

        <h2 id="details-title">{company.name}</h2>

        <div className="detail-fields">
          {fields.map(([label, value]) => (
            <div className="detail-field" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>

        <button
          className="primary-button copy-button"
          onClick={copyNumber}
        >
          {copyStatus === "success" ? (
            <Check size={17} />
          ) : (
            <Copy size={17} />
          )}

          {copyStatus === "success"
            ? "Company number copied"
            : "Copy company number"}
        </button>

        {copyStatus === "error" && (
          <p role="alert">
            Copy failed. You can select and copy the number manually.
          </p>
        )}

        <p className="dataset-note">
          This record is from the fictional FileSure assessment dataset.
        </p>
      </div>
    </dialog>
  );
}

function App() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [query, setQuery] = useState("");
  const [state, setState] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("relevance");
  const [page, setPage] = useState(1);

  const [selectedCompany, setSelectedCompany] = useState(null);

  useEffect(() => {
    let active = true;

    loadCompanies()
      .then((data) => {
        if (active) {
          setCompanies(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  const searchIndex = useMemo(
    () => createSearchIndex(companies),
    [companies]
  );

  const states = useMemo(
    () => [...new Set(companies.map((company) => company.state))].sort(),
    [companies]
  );

  const statuses = useMemo(
    () => [...new Set(companies.map((company) => company.status))].sort(),
    [companies]
  );

  const tooLong = query.length > MAX_QUERY_LENGTH;
  const hasFilters = state !== "all" || status !== "all";

  const results = useMemo(
    () => searchCompanies(searchIndex, {
      query,
      state,
      status,
      sort,
    }),
    [searchIndex, query, state, status, sort]
  );

  const totalPages = Math.max(
    1,
    Math.ceil(results.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;

  const visibleResults = results.slice(start, start + PAGE_SIZE);

  function updateQuery(value) {
    setQuery(value.slice(0, MAX_QUERY_LENGTH + 1));
    setPage(1);
  }

  function clearFilters() {
    setState("all");
    setStatus("all");
    setPage(1);
  }

  function resetAll() {
    setQuery("");
    setSort("relevance");
    clearFilters();
  }

  function retry() {
    setError("");
    setLoading(true);
    setAttempt((previous) => previous + 1);
  }

  function changePage(nextPage) {
    setPage(nextPage);

    document.getElementById("results-heading")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const examples = [
    "Kaveriya Trading",
    "Kavriya Trading",
    "Everline Foods Pvt Ltd",
  ];

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-icon">
              <Building2 size={23} strokeWidth={2.2} />
            </div>

            <div>
              <span className="brand-name">CompanyIndex</span>
              <span className="brand-subtitle">
                Indian company directory
              </span>
            </div>
          </div>

          <div className="header-dataset">
            <Database size={15} />
            <span>Assessment dataset</span>
          </div>
        </div>
      </header>

      <main className="main-container">

        {/* Search section */}

        <section className="search-hero">
          <div className="hero-content">
            <h1>Find the right company.</h1>

            <p className="hero-description">
              Search by registered name, previous name or
              company identification number.
            </p>

            <div className={`search-box ${tooLong ? "invalid" : ""}`}>
              <Search size={24} className="search-icon" />

              <input
                type="search"
                aria-label="Search for a company"
                aria-invalid={tooLong}
                aria-describedby={tooLong ? "query-error" : undefined}
                placeholder="Company name, old name or CIN..."
                value={query}
                onChange={(event) => updateQuery(event.target.value)}
              />

              {query && (
                <button
                  className="search-clear"
                  aria-label="Clear search"
                  onClick={() => updateQuery("")}
                >
                  <X size={21} />
                </button>
              )}
            </div>

            {tooLong && (
              <p className="query-warning" id="query-error" role="alert">
                Keep your search under {MAX_QUERY_LENGTH} characters.
              </p>
            )}

            <div className="search-examples">
              <span>Try:</span>

              {examples.map((example) => (
                <button
                  key={example}
                  onClick={() => updateQuery(example)}
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <div className="hero-stats">
            <div className="hero-stat">
              <strong>{loading ? "—" : companies.length}</strong>
              <span>Company records</span>
            </div>

            <div className="hero-stat">
              <strong>{loading ? "—" : states.length}</strong>
              <span>Indian states</span>
            </div>
          </div>
        </section>

        <div className="workspace">

          {/* Filters */}

          <aside className="filter-panel">
            <div className="filter-heading">
              <h2>
                <SlidersHorizontal size={18} />
                Filters
              </h2>

              {hasFilters && (
                <button className="text-button" onClick={clearFilters}>
                  Reset
                </button>
              )}
            </div>

            <div className="filter-controls">
              <div className="filter-field">
                <label htmlFor="state-filter">Registered state</label>

                <select
                  id="state-filter"
                  value={state}
                  disabled={loading || !!error}
                  onChange={(event) => {
                    setState(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All states</option>

                  {states.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filter-field">
                <label htmlFor="status-filter">Company status</label>

                <select
                  id="status-filter"
                  value={status}
                  disabled={loading || !!error}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All statuses</option>

                  {statuses.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="filter-tip">
              <Search size={18} />

              <div>
                <strong>Search tip</strong>
                <p>
                  A spelling mistake or an abbreviated company
                  name can still produce relevant results.
                </p>
              </div>
            </div>
          </aside>

          {/* Search results */}

          <section className="results-panel">

            <div className="results-header">
              <div>
                <h2 id="results-heading">
                  {query.trim() ? "Search results" : "All companies"}
                </h2>

                <p aria-live="polite">
                  {loading
                    ? "Loading company records..."
                    : error
                    ? "Dataset unavailable"
                    : `${results.length} ${
                        results.length === 1 ? "company" : "companies"
                      } found`}
                </p>
              </div>

              <div className="sort-control">
                <label htmlFor="sort-results">Sort by</label>

                <select
                  id="sort-results"
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="relevance">Relevance</option>
                  <option value="name">Name A–Z</option>
                  <option value="newest">Newest incorporated</option>
                  <option value="capital">Highest capital</option>
                </select>
              </div>
            </div>

            {hasFilters && (
              <div className="active-filters">
                {state !== "all" && (
                  <button onClick={() => {
                    setState("all");
                    setPage(1);
                  }}>
                    {state}
                    <X size={13} />
                  </button>
                )}

                {status !== "all" && (
                  <button onClick={() => {
                    setStatus("all");
                    setPage(1);
                  }}>
                    {status}
                    <X size={13} />
                  </button>
                )}
              </div>
            )}

            {loading ? (
              <div className="message-panel" role="status">
                <LoaderCircle className="spinner" size={36} />
                <h3>Loading company records</h3>
                <p>Please wait a moment.</p>
              </div>
            ) : error ? (
              <div className="message-panel" role="alert">
                <AlertCircle size={36} />
                <h3>Unable to load companies</h3>
                <p>{error}</p>

                <button className="primary-button" onClick={retry}>
                  <RotateCcw size={16} />
                  Retry
                </button>
              </div>
            ) : tooLong ? (
              <div className="message-panel">
                <AlertCircle size={36} />
                <h3>Your search is too long</h3>
                <p>
                  Enter a shorter company name or registration number.
                </p>

                <button className="primary-button" onClick={() => updateQuery("")}>
                  Clear search
                </button>
              </div>
            ) : results.length === 0 ? (
              <div className="message-panel">
                <SearchX size={40} />
                <h3>No matching companies</h3>
                <p>
                  Try a shorter company name, a different spelling,
                  a registration number or fewer filters.
                </p>

                {hasFilters && (
                  <button className="primary-button" onClick={clearFilters}>
                    Clear filters
                  </button>
                )}

                <button className="secondary-button" onClick={resetAll}>
                  Reset search
                </button>
              </div>
            ) : (
              <>
                <div className="table-container">
                  <table className="company-table">

                    <thead>
                      <tr>
                        <th scope="col">Company / CIN</th>
                        <th scope="col">State</th>
                        <th scope="col">Incorporated</th>
                        <th scope="col">Status</th>
                        <th scope="col">Paid-up capital</th>
                        <th scope="col">Details</th>
                      </tr>
                    </thead>

                    <tbody>
                      {visibleResults.map(({ company, match }) => (
                        <tr key={company.company_number}>

                          <td className="company-cell">
                            <div className="company-row-heading">
                              <Building2
                                className="company-row-icon"
                                size={19}
                              />

                              <div>
                                <span className="company-name">
                                  <Highlight
                                    text={company.name}
                                    query={query}
                                  />
                                </span>

                                <code className="company-cin">
                                  {company.company_number}
                                </code>

                                {match?.field === "old_name" && (
                                  <div className="previous-name">
                                    Previously:{" "}
                                    <Highlight
                                      text={company.old_name}
                                      query={query}
                                    />
                                  </div>
                                )}

                                <MatchBadge match={match} />
                              </div>
                            </div>
                          </td>

                          <td data-label="State">{company.state}</td>

                          <td data-label="Incorporated">
                            {formatDate(company.incorporated)}
                          </td>

                          <td data-label="Status">
                            <StatusBadge status={company.status} />
                          </td>

                          <td className="capital-cell" data-label="Paid-up capital">
                            {currencyFormatter.format(
                              company.paid_up_capital_inr
                            )}
                          </td>

                          <td className="details-cell">
                            <button
                              className="view-button"
                              aria-label={`View details of ${company.name}, ${company.company_number}`}
                              onClick={() => setSelectedCompany(company)}
                            >
                              <span>View</span>
                              <ArrowUpRight size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pagination">
                  <span>
                    Showing {start + 1}–
                    {Math.min(start + PAGE_SIZE, results.length)}
                    {" "}of {results.length}
                  </span>

                  <div className="page-controls">
                    <button
                      aria-label="Previous page"
                      disabled={currentPage === 1}
                      onClick={() => changePage(currentPage - 1)}
                    >
                      <ChevronLeft size={19} />
                    </button>

                    <span>
                      {currentPage} / {totalPages}
                    </span>

                    <button
                      aria-label="Next page"
                      disabled={currentPage === totalPages}
                      onClick={() => changePage(currentPage + 1)}
                    >
                      <ChevronRight size={19} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="site-footer">
        <span>CompanyIndex</span>
        <span>FileSure take-home project · Fictional dataset</span>
      </footer>

      {selectedCompany && (
        <CompanyDetails
          company={selectedCompany}
          onClose={() => setSelectedCompany(null)}
        />
      )}
    </>
  );
}

export default App;