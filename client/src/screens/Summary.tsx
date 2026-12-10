import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useApi } from "../context/AuthContext.js";
import { NO_FILTERS, filterErrors } from "../filterRules.js";
import { STATUS_LABEL, formatAmount, type SummaryReport } from "../format.js";

// Summary (F-09 contract §2.1): how the requests I may see stand for a period, and for a reviewer what they decided in
// it. The period lives in the address, so a reload or a copied link shows the same numbers.

type State =
  | { kind: "loading" }
  | { kind: "error" }
  // A 400: the messages are shown beside the fields.
  | { kind: "refused" }
  | { kind: "ready"; report: SummaryReport };

const FIELDS = [
  { name: "from", label: "From" },
  { name: "to", label: "To" },
] as const;

type Period = Record<(typeof FIELDS)[number]["name"], string>;
type Errors = Partial<Period>;

const periodOf = (search: string): Period => {
  const params = new URLSearchParams(search);
  return { from: params.get("from") ?? "", to: params.get("to") ?? "" };
};

export function Summary() {
  const api = useApi();
  const { search } = useLocation();
  const [, setParams] = useSearchParams();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [draft, setDraft] = useState(() => periodOf(search));
  const [errors, setErrors] = useState<Errors>({});
  const inputs = useRef<Partial<Record<keyof Period, HTMLInputElement | null>>>({});
  // Only the answer to the latest call counts.
  const latest = useRef(0);

  const refuse = useCallback((found: Errors) => {
    setErrors(found);
    const first = FIELDS.find(({ name }) => found[name]);
    if (first) inputs.current[first.name]?.focus();
  }, []);

  const load = useCallback(async () => {
    const call = ++latest.current;
    setState({ kind: "loading" });
    try {
      const res = await api(`/api/reports/summary${search}`);
      const body = res.ok || res.status === 400 ? await res.json() : null;
      if (call !== latest.current) return;
      if (res.ok) return setState({ kind: "ready", report: body });
      if (res.status === 400 && body?.error?.fields) {
        setState({ kind: "refused" });
        return refuse(body.error.fields);
      }
      setState({ kind: "error" });
    } catch {
      if (call === latest.current) setState({ kind: "error" });
    }
  }, [api, search, refuse]);

  // A new address, for example from "Back", replaces what the fields hold and loads its period.
  useEffect(() => {
    setDraft(periodOf(search));
    setErrors({});
    void load();
  }, [search, load]);

  function apply(event: FormEvent) {
    event.preventDefault();
    const values = { from: draft.from.trim(), to: draft.to.trim() };
    const { from, to } = filterErrors({ ...NO_FILTERS, ...values });
    if (from || to) return refuse({ from, to });
    setErrors({});
    const next = new URLSearchParams();
    for (const { name } of FIELDS) if (values[name] !== "") next.set(name, values[name]);
    setParams(next);
  }

  function clear() {
    setDraft({ from: "", to: "" });
    setErrors({});
    setParams(new URLSearchParams());
  }

  return (
    <section>
      <h1>Summary</h1>
      <form className="filters" noValidate onSubmit={apply} aria-label="Period">
        {FIELDS.map(({ name, label }) => (
          <div className="field" key={name}>
            <label htmlFor={`period-${name}`}>{label}</label>
            <input
              id={`period-${name}`}
              type="text"
              placeholder="YYYY-MM-DD"
              value={draft[name]}
              ref={(element) => {
                inputs.current[name] = element;
              }}
              onChange={(event) => setDraft((current) => ({ ...current, [name]: event.target.value }))}
              aria-invalid={errors[name] ? true : undefined}
              aria-describedby={errors[name] ? `period-${name}-error` : undefined}
            />
            {errors[name] && (
              <p id={`period-${name}-error`} className="field-error">
                {errors[name]}
              </p>
            )}
          </div>
        ))}
        <div className="actions">
          <button type="submit" className="primary">
            Apply
          </button>
          <button type="button" onClick={clear}>
            Clear
          </button>
        </div>
      </form>
      {state.kind === "loading" && (
        <div className="centered" role="status">
          <div className="spinner" aria-hidden="true" />
          <p>Loading the summary…</p>
        </div>
      )}
      {state.kind === "error" && (
        <div>
          <p role="alert" className="form-error">
            Something went wrong. Please try again.
          </p>
          <button type="button" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {state.kind === "ready" && <Report report={state.report} />}
    </section>
  );
}

function Report({ report }: { report: SummaryReport }) {
  return (
    <>
      {report.total.count === 0 && <p>No requests in this period.</p>}
      <table>
        <thead>
          <tr>
            <th scope="col">Status</th>
            <th scope="col">Requests</th>
            <th scope="col">Total amount (THB)</th>
          </tr>
        </thead>
        <tbody>
          {report.byStatus.map((row) => (
            <tr key={row.status}>
              <th scope="row">{STATUS_LABEL[row.status]}</th>
              <td className="amount">{row.count}</td>
              <td className="amount">{formatAmount(row.totalAmount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="amount">{report.total.count}</td>
            <td className="amount">{formatAmount(report.total.totalAmount)}</td>
          </tr>
        </tfoot>
      </table>
      {report.myDecisions && (
        <section aria-labelledby="my-decisions">
          <h2 id="my-decisions">Your decisions in this period</h2>
          <p>Approved: {report.myDecisions.approved}</p>
          <p>Rejected: {report.myDecisions.rejected}</p>
        </section>
      )}
    </>
  );
}
