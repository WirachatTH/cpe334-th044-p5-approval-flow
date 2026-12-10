// The pager under a list (F-08 contract §2.1). It is there when there is more than one page, and also on a page after
// the last one, so that a person can come back.

export interface Paging {
  // The rows of this page, and the number of requests on all pages.
  count: number;
  total: number;
  page: number;
  pageSize: number;
  onGo: (page: number) => void;
}

export function Pager({ count, total, page, pageSize, onGo }: Paging) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1 && page === 1) return null;

  return (
    <>
      {count === 0 && total > 0 && <p>There are no requests on this page.</p>}
      <div className="pager" role="group" aria-label="Pages">
        <button type="button" disabled={page <= 1} onClick={() => onGo(Math.min(page - 1, pages))}>
          Previous
        </button>
        <span>
          Page {page} of {pages}
        </span>
        <button type="button" disabled={page >= pages} onClick={() => onGo(page + 1)}>
          Next
        </button>
      </div>
    </>
  );
}
