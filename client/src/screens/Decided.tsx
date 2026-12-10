import { Link } from "react-router-dom";
import { FilterBar } from "../components/FilterBar.js";
import { Pager } from "../components/Pager.js";
import { StatusBadge } from "../components/StatusBadge.js";
import {
  EVENT_LABEL, STATUS_LABEL, formatAmount, formatDateTime, type DecidedItem, type RequestStatus,
} from "../format.js";
import { useFilteredList } from "../useFilteredList.js";

const STATUSES = Object.keys(STATUS_LABEL) as RequestStatus[];

// Decided (F-08 contract §2.1): the requests I approved or rejected, newest decision first, with filters and with
// loading, empty, and error states. The status is the one the request has now.
export function Decided() {
  const { state, reload, filtered, bar, pager } = useFilteredList<DecidedItem>("/api/reviews/decided");

  return (
    <section>
      <h1>Decided</h1>
      <FilterBar {...bar} statuses={STATUSES} />
      {state.kind === "loading" && (
        <div className="centered" role="status">
          <div className="spinner" aria-hidden="true" />
          <p>Loading your decisions…</p>
        </div>
      )}
      {state.kind === "error" && (
        <div>
          <p role="alert" className="form-error">
            Something went wrong. Please try again.
          </p>
          <button type="button" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      )}
      {state.kind === "ready" && state.total === 0 && (
        <p>{filtered ? "No requests match these filters." : "You have not decided any requests yet."}</p>
      )}
      {state.kind === "ready" && state.requests.length > 0 && (
        <table className="stacked">
          <thead>
            <tr>
              <th scope="col">Number</th>
              <th scope="col">Title</th>
              <th scope="col">Requester</th>
              <th scope="col">Amount (THB)</th>
              <th scope="col">Current status</th>
              <th scope="col">Your decision</th>
              <th scope="col">Decided on</th>
            </tr>
          </thead>
          <tbody>
            {state.requests.map((request) => (
              <tr key={request.id}>
                <td className="number" data-label="Number">
                  <Link to={`/requests/${request.id}`}>{request.requestNumber}</Link>
                </td>
                <td data-label="Title">{request.title}</td>
                <td data-label="Requester">{request.requester.name}</td>
                <td className="amount" data-label="Amount (THB)">
                  {formatAmount(request.amount)}
                </td>
                <td data-label="Current status">
                  <StatusBadge status={request.status} />
                </td>
                <td data-label="Your decision">{EVENT_LABEL[request.myDecision.type]}</td>
                <td data-label="Decided on">{formatDateTime(request.myDecision.at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {pager && <Pager {...pager} />}
    </section>
  );
}
