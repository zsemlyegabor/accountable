import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import "./styles.css";
import { parseCents } from "./domain/money";
import { previewMove, type Board, type Deal } from "./domain/pipeline";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";

type Kind = "organizations" | "contacts" | "deals";
type RecordDraft = {
  id?: string;
  name?: string;
  organization_id?: string | null;
  organization_name?: string | null;
  main_contact_id?: string | null;
  stage?: string;
  status?: string;
  value_cents?: number;
  probability?: number;
  expected_close_date?: string;
  actual_close_date?: string | null;
  website?: string | null;
  industry?: string | null;
  notes?: string | null;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  [key: string]: unknown;
};
type TableRow = RecordDraft & { id: string; name: string };
type StageSummary = { stage: string; count: number; value_cents: number };
type MonthSummary = { month: string; revenue_cents: number; wins: number };
type Activity = {
  id: string;
  type: string;
  description: string;
  occurred_at: string;
  entry_type: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  contact_id: string | null;
  deal_id: string | null;
  captured_contact_id: string | null;
  from_stage: string;
  to_stage: string;
};
type ActivityDraft = Partial<Activity>;
type Followup = Activity & { follow_up_date: string };
type EditorValues = Record<string, string> & {
  name: string;
  value: string;
  stage: string;
  status: string;
  probability: string;
  expected_close_date: string;
  actual_close_date: string;
  organization_id: string;
  main_contact_id: string;
  notes: string;
};

const stages = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
const defaults: Record<string, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};
const labels: Record<string, string> = {
  dashboard: "Dashboard",
  organizations: "Organizations",
  contacts: "Contacts",
  deals: "Deals",
  pipeline: "Pipeline",
};
const columns: Record<Kind, [string, string][]> = {
  organizations: [
    ["name", "Name"],
    ["website", "Website"],
    ["industry", "Industry"],
    ["contact_count", "Contacts"],
    ["deal_count", "Deals"],
  ],
  contacts: [
    ["name", "Name"],
    ["email", "Email"],
    ["phone", "Phone"],
    ["job_title", "Job title"],
    ["organization_name", "Organization"],
    ["status", "Status"],
  ],
  deals: [
    ["name", "Name"],
    ["organization_name", "Organization"],
    ["main_contact_name", "Main contact"],
    ["stage", "Stage"],
    ["value_cents", "Value"],
    ["probability", "Probability"],
    ["displayed_close_date", "Close date"],
  ],
};
async function api(path: string, options?: RequestInit) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const data = await response.json();
      message =
        data.error?.details
          ?.map(
            (detail: { loc?: (string | number)[]; msg: string }) =>
              `${detail.loc?.at(-1) || "Field"}: ${detail.msg}`,
          )
          .join("; ") ||
        data.error?.message ||
        message;
    } catch {
      // Keep the generic message when the response is not JSON.
    }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}
const money = (value: number) =>
  `USD ${(value / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function navigate(path: string) {
  history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
function useLocation() {
  const [loc, setLoc] = useState(location.pathname + location.search);
  useEffect(() => {
    const update = () => setLoc(location.pathname + location.search);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return loc;
}
function localDate(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function useLocalToday(): string {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      setToday(localDate());
      clearTimeout(timer);
      const next = new Date();
      next.setHours(24, 0, 0, 50);
      timer = setTimeout(refresh, next.getTime() - Date.now());
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return today;
}
function NavIcon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    organizations: (
      <>
        <path d="M4 21h16M6 21V5l6-3 6 3v16M9 8h1m4 0h1M9 12h1m4 0h1M10 21v-5h4v5" />
      </>
    ),
    contacts: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1" />
      </>
    ),
    deals: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
      </>
    ),
    pipeline: (
      <>
        <rect x="3" y="4" width="5" height="16" rx="1" />
        <rect x="10" y="4" width="5" height="11" rx="1" />
        <rect x="17" y="4" width="4" height="8" rx="1" />
      </>
    ),
  };
  return (
    <svg
      className="nav-svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
function Shell() {
  const loc = useLocation();
  const [path] = loc.split("?");
  const [, rawSection, id] = path.split("/");
  const section = rawSection || "dashboard";
  const valid = [
    "dashboard",
    "organizations",
    "contacts",
    "deals",
    "pipeline",
  ].includes(section);
  return (
    <div className="app">
      <aside className="sidebar">
        <a
          href="/"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("/");
          }}
        >
          <span className="brandmark">a</span> accountable
        </a>
        <div className="nav-label">SALES WORKSPACE</div>
        <nav aria-label="Main navigation">
          {Object.entries(labels).map(([key, label]) => (
            <a
              key={key}
              href={key === "dashboard" ? "/" : `/${key}`}
              aria-current={section === key ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                navigate(key === "dashboard" ? "/" : `/${key}`);
              }}
            >
              <NavIcon name={key} />
              {label}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="local-workspace">
            <span className="status-dot" />
            Local workspace
          </div>
          <span>Your data, on your computer.</span>
        </div>
      </aside>
      <main className="workspace">
        {!valid ? (
          <h1>Page not found</h1>
        ) : section === "dashboard" ? (
          <Dashboard />
        ) : section === "pipeline" ? (
          <Pipeline />
        ) : (
          <Records kind={section as Kind} id={id} loc={loc} />
        )}
      </main>
    </div>
  );
}
function Records({ kind, id, loc }: { kind: Kind; id?: string; loc: string }) {
  const today = useLocalToday();
  const params = new URLSearchParams(loc.split("?")[1] || "");
  const q = params.get("q") || "";
  const sort =
    params.get("sort") || (kind === "deals" ? "displayed_close_date" : "name");
  const direction = params.get("direction") || "asc";
  const page = Number(params.get("page") || 1);
  const status = params.get("status") || "";
  const [editor, setEditor] = useState<RecordDraft | null>(null);
  const [deleting, setDeleting] = useState<RecordDraft | null>(null);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [kind, q, sort, direction, page, status],
    queryFn: () => {
      const p = new URLSearchParams({
        q,
        sort,
        direction,
        page: String(page),
        page_size: "25",
      });
      if (status) p.set("status", status);
      return api(`/${kind}?${p}`);
    },
    enabled: !id,
  });
  const counts = useQuery({
    queryKey: ["counts", kind, deleting?.id],
    queryFn: () => api(`/${kind}/${deleting!.id}/counts`),
    enabled: !!deleting,
  });
  const detail = useQuery({
    queryKey: [kind, id],
    queryFn: () => api(`/${kind}/${id}`),
    enabled: !!id,
  });

  const tableColumns = useMemo(
    () =>
      columns[kind].map(([key, label]) =>
        createColumnHelper<TableRow>().accessor(key, {
          header: label,
          cell: (info) =>
            key === "name" ? (
              <a
                href={`/${kind}/${info.row.original.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(
                    `/${kind}/${info.row.original.id}${location.search}`,
                  );
                }}
              >
                {String(info.getValue())}
              </a>
            ) : key === "value_cents" ? (
              money(Number(info.getValue()))
            ) : key === "probability" ? (
              `${info.getValue()}%`
            ) : key === "displayed_close_date" ? (
              <>
                {String(info.getValue() ?? "")}{" "}
                <span className="muted">
                  {["Won", "Lost"].includes(info.row.original.stage ?? "")
                    ? "Actual"
                    : "Expected"}
                </span>
                {!["Won", "Lost"].includes(info.row.original.stage ?? "") &&
                  String(info.getValue() ?? "") < today && (
                    <span className="late"> Late</span>
                  )}
              </>
            ) : (
              String(info.getValue() ?? "—")
            ),
        }),
      ),
    [kind, today],
  );
  const table = useReactTable({
    data: query.data?.items || [],
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
  });
  const change = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    if (key !== "page") p.delete("page");
    navigate(`/${kind}?${p}`);
  };
  async function remove() {
    if (!deleting) return;
    try {
      await api(`/${kind}/${deleting.id}`, { method: "DELETE" });
      const removedId = deleting.id;
      setDeleting(null);
      if (id) navigate(`/${kind}`);
      await queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] !== "counts" && !query.queryKey.includes(removedId),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const row = detail.data;
  return (
    <section>
      <p className="eyebrow">WORKSPACE / {labels[kind].toUpperCase()}</p>
      {id ? (
        <>
          <button
            className="text-button"
            onClick={() => navigate(`/${kind}${location.search}`)}
          >
            ← Back to {labels[kind]}
          </button>
          {detail.isLoading ? (
            <p>Loading record…</p>
          ) : detail.error ? (
            <p role="alert">Record not found.</p>
          ) : (
            row && (
              <>
                <div className="page-head">
                  <div>
                    <h1>{row.name}</h1>
                    <p className="muted">{labels[kind].slice(0, -1)} details</p>
                  </div>
                  <div className="actions">
                    <button
                      className="secondary"
                      onClick={() => setEditor(row)}
                    >
                      Edit
                    </button>
                    {kind !== "contacts" && (
                      <button
                        className="danger"
                        onClick={() => setDeleting(row)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
                <div className="panel detail-grid">
                  {Object.entries(row)
                    .filter(
                      ([key]) =>
                        ![
                          "id",
                          "created_at",
                          "updated_at",
                          "position",
                        ].includes(key),
                    )
                    .map(([key, value]) => (
                      <div key={key}>
                        <span className="field-name">
                          {key.replaceAll("_", " ")}
                        </span>
                        <p>
                          {key === "organization_id" ? (
                            <RecordLink
                              kind="organizations"
                              id={value as string | null}
                            />
                          ) : key === "main_contact_id" ? (
                            <RecordLink
                              kind="contacts"
                              id={value as string | null}
                            />
                          ) : key === "value_cents" ? (
                            money(value as number)
                          ) : (
                            String(value ?? "—")
                          )}
                        </p>
                      </div>
                    ))}
                </div>
                {kind === "organizations" && (
                  <RelatedTable
                    kind="contacts"
                    filter="organization_id"
                    filterId={row.id}
                    defaults={{ organization_id: row.id }}
                  />
                )}
                {kind === "organizations" && (
                  <RelatedTable
                    kind="deals"
                    filter="organization_id"
                    filterId={row.id}
                    defaults={{ organization_id: row.id }}
                  />
                )}
                {kind === "contacts" && (
                  <RelatedTable
                    kind="deals"
                    filter="main_contact_id"
                    filterId={row.id}
                    defaults={{
                      main_contact_id: row.id,
                      organization_id: row.organization_id,
                    }}
                  />
                )}
                {kind !== "organizations" && (
                  <ActivityTimeline kind={kind} recordId={row.id} />
                )}
              </>
            )
          )}
        </>
      ) : (
        <>
          <div className="page-head">
            <div>
              <h1>{labels[kind]}</h1>
              <p className="muted">
                Manage your {labels[kind].toLowerCase()} in one place.
              </p>
            </div>
            <button className="primary" onClick={() => setEditor({})}>
              + Add {labels[kind].slice(0, -1).toLowerCase()}
            </button>
          </div>
          <div className="panel">
            <div className="toolbar">
              <label className="search">
                <span className="sr-only">Search {labels[kind]}</span>
                <input
                  placeholder={`Search ${labels[kind].toLowerCase()}…`}
                  value={q}
                  onChange={(e) => change("q", e.target.value)}
                />
              </label>
              {kind === "contacts" && (
                <label>
                  <span className="sr-only">Contact status</span>
                  <select
                    value={status}
                    onChange={(e) => change("status", e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {["Lead", "Qualified", "Customer"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )}
              {query.data && (
                <span className="count">{query.data.total} records</span>
              )}
            </div>
            {query.isLoading ? (
              <p>Loading records…</p>
            ) : query.error ? (
              <>
                <p role="alert">Could not load records.</p>
                <button onClick={() => void query.refetch()}>Try again</button>
              </>
            ) : (
              <>
                <div className="table-scroll">
                  <table>
                    <thead>
                      {table.getHeaderGroups().map((group) => (
                        <tr key={group.id}>
                          {group.headers.map((header) => (
                            <th key={header.id}>
                              <button
                                className="sort"
                                onClick={() => {
                                  const p = new URLSearchParams(params);
                                  p.set("sort", header.id);
                                  p.set(
                                    "direction",
                                    sort === header.id && direction === "asc"
                                      ? "desc"
                                      : "asc",
                                  );
                                  p.delete("page");
                                  navigate(`/${kind}?${p}`);
                                }}
                              >
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext(),
                                )}{" "}
                                {sort === header.id
                                  ? direction === "asc"
                                    ? "↑"
                                    : "↓"
                                  : ""}
                              </button>
                            </th>
                          ))}
                          <th>
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      ))}
                    </thead>
                    <tbody>
                      {table.getRowModel().rows.map((row) => (
                        <tr key={row.id}>
                          {row.getVisibleCells().map((cell) => (
                            <td key={cell.id}>
                              {flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext(),
                              )}
                            </td>
                          ))}
                          <td className="row-actions">
                            <button
                              onClick={() => setEditor(row.original)}
                              aria-label={`Edit ${row.original.name}`}
                            >
                              Edit
                            </button>
                            {kind !== "contacts" && (
                              <button
                                onClick={() => setDeleting(row.original)}
                                aria-label={`Delete ${row.original.name}`}
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {query.data?.total === 0 && (
                  <p className="empty">No records found.</p>
                )}
                <div className="pagination">
                  <button
                    disabled={page <= 1}
                    onClick={() => change("page", String(page - 1))}
                  >
                    Previous
                  </button>
                  <span>Page {page}</span>
                  <button
                    disabled={page * 25 >= query.data.total}
                    onClick={() => change("page", String(page + 1))}
                  >
                    Next
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}
      {editor && (
        <Editor
          kind={kind}
          record={editor}
          close={() => setEditor(null)}
          saved={async () => {
            await queryClient.invalidateQueries();
            setEditor(null);
          }}
        />
      )}
      {deleting && (
        <DeleteDialog close={() => setDeleting(null)}>
          <h2 id="delete-title">Delete {deleting.name}?</h2>
          <p>
            {kind === "organizations"
              ? "Contacts and deals are kept, but their organization link is removed."
              : "This removes the deal’s activities, follow-ups and stage history everywhere. Its organization and contacts are kept."}
          </p>
          {counts.isLoading ? (
            <p>Loading linked record counts...</p>
          ) : counts.error ? (
            <p role="alert">Could not load linked record counts.</p>
          ) : (
            counts.data && (
              <p>
                {kind === "organizations"
                  ? `${counts.data.contacts} contacts and ${counts.data.deals} deals will be unlinked.`
                  : `${counts.data.activities} activities, ${counts.data.follow_ups} follow-ups and ${counts.data.events} stage events will be removed.`}
              </p>
            )
          )}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button onClick={() => setDeleting(null)}>Cancel</button>
            <button className="danger" disabled={!counts.data} onClick={remove}>
              Delete {kind.slice(0, -1)}
            </button>
          </div>
        </DeleteDialog>
      )}
    </section>
  );
}

function RelatedTable({
  kind,
  filter,
  filterId,
  defaults,
}: {
  kind: "contacts" | "deals";
  filter: string;
  filterId: string;
  defaults: RecordDraft;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(
    kind === "deals" ? "displayed_close_date" : "name",
  );
  const [direction, setDirection] = useState("asc");
  const [editor, setEditor] = useState<RecordDraft | null>(null);
  const [deleting, setDeleting] = useState<RecordDraft | null>(null);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const today = useLocalToday();
  const query = useQuery({
    queryKey: [
      "related-table",
      kind,
      filter,
      filterId,
      q,
      page,
      sort,
      direction,
    ],
    queryFn: () => {
      const params = new URLSearchParams({
        [filter]: filterId,
        q,
        page: String(page),
        page_size: "25",
        sort,
        direction,
      });
      return api(`/${kind}?${params}`);
    },
  });
  const counts = useQuery({
    queryKey: ["counts", kind, deleting?.id],
    queryFn: () => api(`/${kind}/${deleting!.id}/counts`),
    enabled: !!deleting,
  });
  async function remove() {
    try {
      const id = deleting!.id;
      await api(`/${kind}/${id}`, { method: "DELETE" });
      setDeleting(null);
      await cache.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] !== "counts" && !query.queryKey.includes(id),
      });
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <section className="panel related">
      <div className="page-head">
        <h2>{labels[kind]}</h2>
        <button className="secondary" onClick={() => setEditor(defaults)}>
          + Add {kind.slice(0, -1)}
        </button>
      </div>
      <div className="toolbar">
        <label className="search">
          <span className="sr-only">Search linked {kind}</span>
          <input
            placeholder={`Search ${kind}...`}
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
        </label>
        {query.data && (
          <span className="count">{query.data.total} records</span>
        )}
      </div>
      {query.isLoading ? (
        <p>Loading records...</p>
      ) : query.error ? (
        <>
          <p role="alert">Could not load linked records.</p>
          <button onClick={() => void query.refetch()}>Try again</button>
        </>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {columns[kind].map(([key, label]) => (
                    <th key={key}>
                      <button
                        className="sort"
                        onClick={() => {
                          setDirection(
                            sort === key && direction === "asc"
                              ? "desc"
                              : "asc",
                          );
                          setSort(key);
                          setPage(1);
                        }}
                      >
                        {label}
                        {sort === key
                          ? direction === "asc"
                            ? " (ascending)"
                            : " (descending)"
                          : ""}
                      </button>
                    </th>
                  ))}
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((row: TableRow) => (
                  <tr key={row.id}>
                    {columns[kind].map(([key]) => (
                      <td key={key}>
                        {key === "name" ? (
                          <a
                            href={`/${kind}/${row.id}`}
                            onClick={(event) => {
                              event.preventDefault();
                              navigate(`/${kind}/${row.id}`);
                            }}
                          >
                            {row.name}
                          </a>
                        ) : key === "value_cents" ? (
                          money(Number(row[key]))
                        ) : key === "probability" ? (
                          `${row[key]}%`
                        ) : key === "displayed_close_date" ? (
                          <>
                            {String(row[key] ?? "")}
                            {!["Won", "Lost"].includes(row.stage ?? "") &&
                              String(row[key] ?? "") < today && (
                                <span className="late">Late</span>
                              )}
                          </>
                        ) : (
                          String(row[key] ?? "-")
                        )}
                      </td>
                    ))}
                    <td className="row-actions">
                      <button
                        onClick={() => setEditor(row)}
                        aria-label={`Edit ${row.name}`}
                      >
                        Edit
                      </button>
                      {kind === "deals" && (
                        <button
                          onClick={() => setDeleting(row)}
                          aria-label={`Delete ${row.name}`}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {query.data?.total === 0 && (
            <p className="empty">No linked records found.</p>
          )}
          <div className="pagination">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span>Page {page}</span>
            <button
              disabled={page * 25 >= query.data.total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
      {editor && (
        <Editor
          kind={kind}
          record={editor}
          close={() => setEditor(null)}
          saved={async () => {
            setEditor(null);
            await cache.invalidateQueries();
          }}
        />
      )}
      {deleting && (
        <DeleteDialog close={() => setDeleting(null)}>
          <h2 id="delete-title">Delete {deleting.name}?</h2>
          <p>
            This removes the deal's activities, follow-ups and stage history
            everywhere. Its organization and contacts are kept.
          </p>
          {counts.isLoading ? (
            <p>Loading counts...</p>
          ) : counts.error ? (
            <p role="alert">Could not load linked record counts.</p>
          ) : (
            counts.data && (
              <p>
                {counts.data.activities} activities, {counts.data.follow_ups}{" "}
                follow-ups and {counts.data.events} stage events will be
                removed.
              </p>
            )
          )}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button onClick={() => setDeleting(null)}>Cancel</button>
            <button className="danger" disabled={!counts.data} onClick={remove}>
              Delete deal
            </button>
          </div>
        </DeleteDialog>
      )}
    </section>
  );
}
function displayAmount(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
}
function DisplayMoney({ cents }: { cents: number }) {
  return (
    <>
      <span className="currency-prefix">USD</span> {displayAmount(cents)}
    </>
  );
}
function displayDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
function shortDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: year === new Date().getFullYear() ? undefined : "numeric",
  });
}
function SectionHeader({
  title,
  subtitle,
  today,
  onAdd,
}: {
  title: string;
  subtitle: string;
  today: string;
  onAdd: () => void;
}) {
  return (
    <div className="page-head focus-head">
      <div>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
      </div>
      <div className="focus-head-actions">
        <time dateTime={today} className="focus-date">
          {displayDate(today)}
        </time>
        <button className="primary focus-add" onClick={onAdd}>
          + <span>Add deal</span>
        </button>
      </div>
    </div>
  );
}
function FollowupGroups({
  items,
  today,
  complete,
}: {
  items: Followup[];
  today: string;
  complete: (id: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return <p className="empty">No follow-ups due.</p>;
  const visible = expanded ? items : items.slice(0, 3);
  const groups = [
    {
      name: "Overdue",
      entries: visible.filter((item) => item.follow_up_date < today),
    },
    {
      name: "Today",
      entries: visible.filter((item) => item.follow_up_date === today),
    },
    {
      name: "Upcoming",
      entries: visible.filter((item) => item.follow_up_date > today),
    },
  ];
  return (
    <>
      {groups
        .filter((group) => group.entries.length)
        .map((group) => (
          <section key={group.name}>
            <h3
              className={`group-title ${group.name === "Overdue" ? "is-overdue" : ""}`}
            >
              {group.name}
            </h3>
            {group.entries.map((item) => (
              <div className="followup-row" key={item.id}>
                <button
                  className="complete"
                  aria-label={`Complete ${item.description}`}
                  title="Mark done"
                  onClick={() => void complete(item.id)}
                >
                  <span className="sr-only">Mark done</span>
                </button>
                <div className="followup-content">
                  <a
                    href="#"
                    onClick={(event) => {
                      event.preventDefault();
                      navigate(
                        item.deal_id
                          ? `/deals/${item.deal_id}`
                          : `/contacts/${item.contact_id}`,
                      );
                    }}
                  >
                    {item.description}
                  </a>
                  <p className="muted">
                    {item.deal_id ? (
                      <RecordLink kind="deals" id={item.deal_id} />
                    ) : (
                      <RecordLink kind="contacts" id={item.contact_id} />
                    )}
                  </p>
                </div>
                <time
                  dateTime={item.follow_up_date}
                  className={group.name === "Overdue" ? "late" : "muted"}
                >
                  {shortDate(item.follow_up_date)}
                </time>
              </div>
            ))}
          </section>
        ))}
      {items.length > 3 && (
        <button className="view-toggle" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show fewer follow-ups" : "View all follow-ups"}{" "}
          <span aria-hidden="true">&rarr;</span>
        </button>
      )}
    </>
  );
}
function Dashboard() {
  const cache = useQueryClient();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [recentExpanded, setRecentExpanded] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = useQuery({
    queryKey: ["dashboard", zone],
    queryFn: () => api(`/dashboard?timezone=${encodeURIComponent(zone)}`),
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      void cache.invalidateQueries({ queryKey: ["dashboard"] });
      schedule();
    };
    function schedule() {
      clearTimeout(timer);
      const next = new Date();
      next.setHours(24, 0, 0, 50);
      timer = setTimeout(refresh, next.getTime() - Date.now());
    }
    schedule();
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [cache]);
  async function complete(id: string) {
    try {
      setError("");
      await api(`/activities/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ follow_up_done: true }),
      });
      await cache.invalidateQueries();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  const data = query.data;
  const currentMonth = data
    ? new Date(
        Number(data.today.slice(0, 4)),
        Number(data.today.slice(5, 7)) - 1,
      ).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : "";
  const openCount =
    data?.stages
      .filter((stage: StageSummary) => !["Won", "Lost"].includes(stage.stage))
      .reduce((count: number, stage: StageSummary) => count + stage.count, 0) ??
    0;
  const maximumStage =
    data?.stages.reduce(
      (max: number, stage: StageSummary) => Math.max(max, stage.value_cents),
      0,
    ) ?? 0;
  return (
    <section className="focus-page dashboard-page">
      <SectionHeader
        title="Dashboard"
        subtitle="Your sales, at a glance."
        today={data?.today || localDate()}
        onAdd={() => setEditing(true)}
      />
      {query.isLoading ? (
        <p>Loading dashboard...</p>
      ) : query.error ? (
        <p role="alert">Could not load dashboard.</p>
      ) : (
        data && (
          <>
            <div className="metrics">
              <div>
                <span>Open pipeline</span>
                <strong>
                  <DisplayMoney cents={data.open_value_cents} />
                </strong>
                <small>{openCount} open deals</small>
              </div>
              <div>
                <span>Expected revenue</span>
                <strong>
                  <DisplayMoney cents={data.open_expected_cents} />
                </strong>
                <small>Value x probability of close</small>
              </div>
              <div>
                <span>Won revenue this month</span>
                <strong>
                  <DisplayMoney cents={data.won_revenue_cents} />
                </strong>
                <small>{currentMonth}</small>
              </div>
              <div>
                <span>Deals won this month</span>
                <strong>{data.won_count}</strong>
                <small>{currentMonth}</small>
              </div>
            </div>
            <div className="dashboard-grid">
              <div className="panel chart-wide">
                <div className="chart-heading">
                  <div>
                    <h2>Won revenue</h2>
                    <p className="muted">Revenue closed, month by month</p>
                  </div>
                  <span className="chart-period">Last 12 months</span>
                </div>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={data.months}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="#e7eeee"
                        vertical={false}
                        strokeDasharray="3 4"
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: "#526c74" }}
                        tickFormatter={(value) =>
                          new Date(
                            Number(value.slice(0, 4)),
                            Number(value.slice(5, 7)) - 1,
                          ).toLocaleDateString(undefined, { month: "short" })
                        }
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 9, fill: "#526c74" }}
                        width={68}
                        tickFormatter={(value) =>
                          value === 0
                            ? "USD 0"
                            : `USD ${Math.round(value / 100000)}k`
                        }
                      />
                      <Tooltip formatter={(value) => money(Number(value))} />
                      <Area
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="revenue_cents"
                        name="Revenue"
                        stroke="#00866a"
                        fill="#d9f6ec"
                        strokeWidth={2}
                        dot={{
                          r: 2.5,
                          fill: "white",
                          stroke: "#00866a",
                          strokeWidth: 1.5,
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-caption">
                  <span>
                    <i /> Revenue won
                  </span>
                  <span>
                    {currentMonth}{" "}
                    <strong>{money(data.won_revenue_cents)}</strong>
                  </span>
                </div>
                <details>
                  <summary>Revenue data</summary>
                  <table>
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Won revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.months.map((row: MonthSummary) => (
                        <tr key={row.month}>
                          <td>{row.month}</td>
                          <td>{money(row.revenue_cents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </div>
              <div className="panel wins-panel">
                <div className="chart-heading">
                  <div>
                    <h2>Deals won</h2>
                    <p className="muted">Closed opportunities</p>
                  </div>
                  <span className="chart-period">Last 12 months</span>
                </div>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.months}
                      margin={{ top: 8, right: 0, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="#e7eeee"
                        vertical={false}
                        strokeDasharray="3 4"
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 9, fill: "#526c74" }}
                        tickFormatter={(value) =>
                          new Date(
                            Number(value.slice(0, 4)),
                            Number(value.slice(5, 7)) - 1,
                          ).toLocaleDateString(undefined, { month: "short" })
                        }
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                        tick={{ fontSize: 9, fill: "#526c74" }}
                      />
                      <Tooltip />
                      <Bar
                        isAnimationActive={false}
                        dataKey="wins"
                        name="Wins"
                        radius={[4, 4, 0, 0]}
                      >
                        {data.months.map(
                          (month: MonthSummary, index: number) => (
                            <Cell
                              key={month.month}
                              fill={
                                index === data.months.length - 1
                                  ? "#073b4c"
                                  : "#06c99a"
                              }
                            />
                          ),
                        )}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-caption">
                  <span>Last 12 months</span>
                  <span>
                    {currentMonth} <strong>{data.won_count} deals</strong>
                  </span>
                </div>
                <details>
                  <summary>Deals won data</summary>
                  <table>
                    <tbody>
                      {data.months.map((row: MonthSummary) => (
                        <tr key={row.month}>
                          <td>{row.month}</td>
                          <td>{row.wins}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </div>
              <div className="panel stage-visual">
                <div className="chart-heading">
                  <div>
                    <h2>Current value by stage</h2>
                    <p className="muted">
                      Total deal value in each stage, right now
                    </p>
                  </div>
                  <span className="chart-period">
                    {data.stages.reduce(
                      (count: number, stage: StageSummary) =>
                        count + stage.count,
                      0,
                    )}{" "}
                    deals - USD
                  </span>
                </div>
                <div className="stage-bars">
                  {data.stages.map((row: StageSummary, index: number) => (
                    <div className={`stage-row stage-${index}`} key={row.stage}>
                      <span className="stage-label">
                        <i />
                        {row.stage} <small>{row.count}</small>
                      </span>
                      <div className="bar-track">
                        <span
                          style={{
                            width: `${maximumStage ? (row.value_cents / maximumStage) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <strong>{money(row.value_cents)}</strong>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bottom-grid">
                <div className="panel followups-panel">
                  <div className="chart-heading">
                    <div>
                      <h2>
                        Follow-ups{" "}
                        <span className="heading-count">
                          {data.followups.length}
                        </span>
                      </h2>
                      <p className="muted">Keep the next conversation moving</p>
                    </div>
                    <span className="chart-period">
                      {
                        data.followups.filter(
                          (item: Followup) => item.follow_up_date < data.today,
                        ).length
                      }{" "}
                      overdue
                    </span>
                  </div>
                  {error && <p role="alert">{error}</p>}
                  <FollowupGroups
                    items={data.followups}
                    today={data.today}
                    complete={complete}
                  />
                </div>
                <div className="panel activity-panel">
                  <div className="chart-heading">
                    <div>
                      <h2>Recent activity</h2>
                      <p className="muted">Conversations and deal updates</p>
                    </div>
                    {data.recent.length > 3 && (
                      <button
                        className="view-toggle compact"
                        onClick={() => setRecentExpanded(!recentExpanded)}
                      >
                        {recentExpanded ? "Show less" : "View all"}{" "}
                        <span aria-hidden="true">&rarr;</span>
                      </button>
                    )}
                  </div>
                  {data.recent.length === 0 ? (
                    <p className="empty">No activity yet.</p>
                  ) : (
                    (recentExpanded
                      ? data.recent
                      : data.recent.slice(0, 3)
                    ).map((item: Activity) => (
                      <div className="dashboard-row" key={item.id}>
                        <span
                          className={`activity-icon ${item.entry_type === "stage_event" ? "event" : item.type.toLowerCase()}`}
                          aria-hidden="true"
                        >
                          {item.entry_type === "stage_event"
                            ? "→"
                            : item.type === "Call"
                              ? "☎"
                              : item.type === "Email"
                                ? "✉"
                                : "•"}
                        </span>
                        <div>
                          <a
                            href="#"
                            onClick={(event) => {
                              event.preventDefault();
                              navigate(
                                item.deal_id
                                  ? `/deals/${item.deal_id}`
                                  : `/contacts/${item.contact_id}`,
                              );
                            }}
                          >
                            {item.entry_type === "stage_event"
                              ? `Moved from ${item.from_stage} to ${item.to_stage}`
                              : item.description}
                          </a>
                          <p className="muted">
                            {item.entry_type === "stage_event"
                              ? "Stage changed"
                              : item.type}{" "}
                            -{" "}
                            {new Date(
                              item.occurred_at.endsWith("Z")
                                ? item.occurred_at
                                : `${item.occurred_at}Z`,
                            ).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )
      )}
      {editing && (
        <Editor
          kind="deals"
          record={{}}
          close={() => setEditing(false)}
          saved={async () => {
            setEditing(false);
            await cache.invalidateQueries();
          }}
        />
      )}
    </section>
  );
}
function Pipeline() {
  const today = useLocalToday();
  const cache = useQueryClient();
  const query = useQuery<Board>({
    queryKey: ["pipeline"],
    queryFn: () => api("/pipeline"),
  });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<RecordDraft | null>(null);
  const [moving, setMoving] = useState<Deal | null>(null);
  const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
    if (!["ArrowUp", "ArrowDown"].includes(event.code))
      return sortableKeyboardCoordinates(event, args);
    const stage = args.context.over?.data.current?.stage as string | undefined;
    if (!stage) return sortableKeyboardCoordinates(event, args);
    const ContainerMap = args.context.droppableContainers
      .constructor as new () => typeof args.context.droppableContainers;
    const filtered = new ContainerMap();
    for (const container of args.context.droppableContainers.getEnabled()) {
      if (
        container.data.current?.stage === stage ||
        container.id === args.active
      )
        filtered.set(container.id, container);
    }
    return sortableKeyboardCoordinates(event, {
      ...args,
      context: { ...args.context, droppableContainers: filtered },
    });
  };
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  );
  async function move(id: string, stage: string, before: string | null) {
    if (busyRef.current || !query.data) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    const previous = query.data;
    try {
      const date = new Date();
      const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      cache.setQueryData(
        ["pipeline"],
        previewMove(previous, id, stage, before, today),
      );
      const board = await api(`/deals/${id}/position`, {
        method: "POST",
        body: JSON.stringify({
          stage,
          before_deal_id: before,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        }),
      });
      cache.setQueryData(["pipeline"], board);
      setMoving(null);
      await cache.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "pipeline",
      });
    } catch (err) {
      cache.setQueryData(["pipeline"], previous);
      setError(`Move failed: ${(err as Error).message}`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  function describePosition(event: DragEndEvent) {
    const stage = event.over?.data.current?.stage as string | undefined;
    if (!stage || !query.data) return "outside the board";
    const cards =
      query.data.columns
        .find((column) => column.stage === stage)
        ?.deals.filter((card) => card.id !== String(event.active.id)) || [];
    const before = event.over?.data.current?.before as string | undefined;
    const position = before
      ? cards.findIndex((card) => card.id === before) + 1
      : cards.length + 1;
    return `${stage}, position ${Math.max(1, position)}`;
  }
  const accessibility = {
    screenReaderInstructions: {
      draggable:
        "Press space to pick up a deal. Use arrow keys to choose a position, space to drop, or escape to cancel.",
    },
    announcements: {
      onDragStart: ({ active }: Pick<DragStartEvent, "active">) =>
        `Picked up ${active.data.current?.name || "deal"}.`,
      onDragOver: (event: DragEndEvent) =>
        `${event.active.data.current?.name || "Deal"}: ${describePosition(event)}.`,
      onDragEnd: (event: DragEndEvent) =>
        `Dropped ${event.active.data.current?.name || "deal"} at ${describePosition(event)}.`,
      onDragCancel: ({ active }: Pick<DragStartEvent, "active">) =>
        `Cancelled moving ${active.data.current?.name || "deal"}.`,
    },
  };
  function dragEnd(event: DragEndEvent) {
    const target = event.over?.data.current;
    if (target?.stage && event.active.id !== target.before)
      void move(String(event.active.id), target.stage, target.before ?? null);
  }
  const openCount =
    query.data?.columns
      .filter((column) => !["Won", "Lost"].includes(column.stage))
      .reduce((count, column) => count + column.deals.length, 0) ?? 0;
  const totalCount =
    query.data?.columns.reduce(
      (count, column) => count + column.deals.length,
      0,
    ) ?? 0;
  const lateCount =
    query.data?.columns
      .filter((column) => !["Won", "Lost"].includes(column.stage))
      .reduce(
        (count, column) =>
          count +
          column.deals.filter((deal) => deal.expected_close_date < today)
            .length,
        0,
      ) ?? 0;
  return (
    <section className="focus-page pipeline-page">
      <SectionHeader
        title="Pipeline"
        subtitle="Track stage, value and expected close date."
        today={today}
        onAdd={() => setEditing({})}
      />
      {query.isLoading ? (
        <p>Loading pipeline...</p>
      ) : query.error ? (
        <p role="alert">Could not load pipeline.</p>
      ) : (
        query.data && (
          <>
            <div className="pipeline-totals">
              <div>
                <span>Open pipeline</span>
                <strong>
                  <DisplayMoney cents={query.data.open_value_cents} />
                </strong>
              </div>
              <div>
                <span>Expected revenue</span>
                <strong>
                  <DisplayMoney cents={query.data.open_expected_cents} />
                </strong>
              </div>
              <div className="pipeline-caption">
                <b>{openCount} open opportunities</b>
                <span>Won and Lost excluded from these totals</span>
              </div>
            </div>
            <div className="board-toolbar">
              <strong>
                All deals <span>{totalCount}</span>
              </strong>
              <span>
                <i /> {lateCount} past expected close date
              </span>
            </div>
            {error && !moving && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <DndContext
              sensors={sensors}
              accessibility={accessibility}
              collisionDetection={closestCenter}
              onDragEnd={dragEnd}
            >
              <div className="board">
                {query.data.columns.map((column) => (
                  <PipelineColumn
                    key={column.stage}
                    column={column}
                    today={today}
                    busy={busy}
                    add={() => setEditing({ stage: column.stage })}
                    move={setMoving}
                  />
                ))}
              </div>
            </DndContext>
            <div className="board-footer">
              <span>
                Use a card's move control to change stage or position.
              </span>
              <span>Expected revenue = value x probability</span>
            </div>
          </>
        )
      )}
      {editing && (
        <Editor
          kind="deals"
          record={editing}
          close={() => setEditing(null)}
          saved={async () => {
            setEditing(null);
            await cache.invalidateQueries();
          }}
        />
      )}
      {moving && query.data && (
        <MoveDialog
          deal={moving}
          board={query.data}
          busy={busy}
          error={error}
          close={() => setMoving(null)}
          move={move}
        />
      )}
    </section>
  );
}
function PipelineColumn({
  column,
  today,
  busy,
  add,
  move,
}: {
  column: Board["columns"][number];
  today: string;
  busy: boolean;
  add: () => void;
  move: (deal: Deal) => void;
}) {
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `column:${column.stage}`,
    data: { stage: column.stage, before: null },
    disabled: busy,
  });
  return (
    <div className="pipeline-column">
      <div className="column-head">
        <div className="column-title">
          <i />
          <h2>{column.stage}</h2>
          <span className="stage-count">{column.deals.length}</span>
        </div>
        <div className="column-value">
          <DisplayMoney cents={column.value_cents} />
        </div>
        <p>
          {["Won", "Lost"].includes(column.stage) ? "Closed - " : ""}Expected{" "}
          {money(column.expected_cents)}
        </p>
      </div>
      <div className="card-stack">
        {column.deals.map((deal) => (
          <PipelineCard
            key={deal.id}
            deal={deal}
            today={today}
            busy={busy}
            move={() => move(deal)}
          />
        ))}
        <div
          ref={setDropRef}
          className={`drop-end ${isOver ? "drop-active" : ""}`}
          aria-label={`End of ${column.stage}`}
        >
          {column.deals.length === 0 ? "Drop a deal here" : "Drop at end"}
        </div>
      </div>
      <button
        className="column-add"
        onClick={add}
        aria-label={`Add deal to ${column.stage}`}
      >
        + Add deal
      </button>
    </div>
  );
}
function PipelineCard({
  deal,
  today,
  busy,
  move,
}: {
  deal: Deal;
  today: string;
  busy: boolean;
  move: () => void;
}) {
  const {
    setNodeRef: setDragRef,
    transform,
    listeners,
    attributes,
  } = useDraggable({
    id: deal.id,
    data: { name: deal.name },
    disabled: busy,
  });
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: deal.id,
    data: { stage: deal.stage, before: deal.id },
    disabled: busy,
  });
  const late =
    !["Won", "Lost"].includes(deal.stage) && deal.expected_close_date < today;
  const actual = ["Won", "Lost"].includes(deal.stage);
  return (
    <div
      ref={setDropRef}
      className={`card-target ${isOver ? "drop-active" : ""}`}
    >
      <article
        ref={setDragRef}
        className="pipeline-card"
        style={
          transform
            ? {
                transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
                opacity: 0.8,
                zIndex: 2,
              }
            : undefined
        }
      >
        <div className="card-top">
          <span className="company-mark" aria-hidden="true">
            {deal.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")
              .toUpperCase()}
          </span>
          <button
            className="drag-handle"
            {...listeners}
            {...attributes}
            aria-label={`Drag ${deal.name}`}
          >
            <svg
              width="14"
              height="18"
              viewBox="0 0 14 18"
              fill="currentColor"
              aria-hidden="true"
            >
              <circle cx="4" cy="4" r="1.3" />
              <circle cx="10" cy="4" r="1.3" />
              <circle cx="4" cy="9" r="1.3" />
              <circle cx="10" cy="9" r="1.3" />
              <circle cx="4" cy="14" r="1.3" />
              <circle cx="10" cy="14" r="1.3" />
            </svg>
          </button>
        </div>
        <a
          className="deal-name"
          href={`/deals/${deal.id}`}
          onClick={(event) => {
            event.preventDefault();
            navigate(`/deals/${deal.id}`);
          }}
        >
          {deal.name}
        </a>
        <p className="deal-link">
          <RecordLink kind="organizations" id={deal.organization_id} />
        </p>
        <p className="deal-link">
          <RecordLink kind="contacts" id={deal.main_contact_id} />
        </p>
        <strong className="deal-value">
          <DisplayMoney cents={deal.value_cents} />
        </strong>
        <p className="deal-prob">{deal.probability}% probability</p>
        <div className="card-bottom">
          <span className="close-date">
            {actual ? "Actual: " : "Expected: "}
            {actual && deal.actual_close_date
              ? shortDate(deal.actual_close_date)
              : shortDate(deal.expected_close_date)}
          </span>
          {late && <span className="late-badge">Late</span>}
        </div>
        <button className="text-button move-link" onClick={move}>
          Move deal
        </button>
      </article>
    </div>
  );
}
function MoveDialog({
  deal,
  board,
  busy,
  error,
  close,
  move,
}: {
  deal: Deal;
  board: Board;
  busy: boolean;
  error: string;
  close: () => void;
  move: (id: string, stage: string, before: string | null) => Promise<void>;
}) {
  const ref = useRef<HTMLFormElement>(null);
  useDialogFocus(ref, close);
  const [stage, setStage] = useState(deal.stage);
  const [before, setBefore] = useState("");
  const cards =
    board.columns
      .find((column) => column.stage === stage)
      ?.deals.filter((item) => item.id !== deal.id) || [];
  return (
    <div className="overlay">
      <form
        ref={ref}
        className="dialog form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-title"
        onSubmit={(event) => {
          event.preventDefault();
          void move(deal.id, stage, before || null);
        }}
      >
        <h2 id="move-title">Move {deal.name}</h2>
        <label>
          Stage
          <select
            value={stage}
            onChange={(event) => {
              setStage(event.target.value);
              setBefore("");
            }}
          >
            {stages.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Position
          <select
            value={before}
            onChange={(event) => setBefore(event.target.value)}
          >
            <option value="">At end</option>
            {cards.map((card) => (
              <option key={card.id} value={card.id}>
                Before {card.name}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Move deal
          </button>
        </div>
      </form>
    </div>
  );
}
function ActivityTimeline({
  kind,
  recordId,
}: {
  kind: "contacts" | "deals";
  recordId: string;
}) {
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<ActivityDraft | null>(null);
  const [deleting, setDeleting] = useState<ActivityDraft | null>(null);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const timeline = useQuery({
    queryKey: ["timeline", kind, recordId, page],
    queryFn: () =>
      api(`/${kind}/${recordId}/timeline?page=${page}&page_size=25`),
  });
  async function remove() {
    try {
      await api(`/activities/${deleting!.id}`, { method: "DELETE" });
      setDeleting(null);
      await cache.invalidateQueries();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <section className="panel related">
      <div className="page-head">
        <div>
          <h2>Activity</h2>
          <p className="muted">Notes, calls and emails</p>
        </div>
        <button className="primary" onClick={() => setEditor({})}>
          + Log activity
        </button>
      </div>
      {timeline.isLoading ? (
        <p>Loading activity...</p>
      ) : timeline.error ? (
        <p role="alert">Could not load activity.</p>
      ) : timeline.data?.items.length === 0 ? (
        <p className="muted">No activity yet.</p>
      ) : (
        <div className="timeline">
          {timeline.data?.items.map((item: Activity) => (
            <article key={item.id} className="timeline-item">
              <div className="page-head">
                <strong>
                  {item.entry_type === "stage_event"
                    ? "Stage changed"
                    : item.type}
                </strong>
                <time>
                  {new Date(
                    item.occurred_at.endsWith("Z")
                      ? item.occurred_at
                      : `${item.occurred_at}Z`,
                  ).toLocaleString()}
                </time>
              </div>
              {item.entry_type === "stage_event" ? (
                <p>
                  Moved from {item.from_stage} to {item.to_stage}
                </p>
              ) : (
                <>
                  <p>{item.description}</p>
                  {kind === "deals" && item.captured_contact_id && (
                    <p className="muted">
                      Shared with{" "}
                      <RecordLink
                        kind="contacts"
                        id={item.captured_contact_id}
                      />
                    </p>
                  )}
                  {kind === "contacts" && item.deal_id && (
                    <p className="muted">
                      Deal: <RecordLink kind="deals" id={item.deal_id} />
                    </p>
                  )}
                  {item.follow_up_date && (
                    <p>
                      Follow-up: {item.follow_up_date} -{" "}
                      {item.follow_up_done ? "Done" : "Open"}
                    </p>
                  )}
                  <div className="row-actions">
                    <button
                      onClick={() => setEditor(item)}
                      aria-label={`Edit ${item.description}`}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeleting(item)}
                      aria-label={`Delete ${item.description}`}
                    >
                      Delete
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
      {timeline.data?.total > 25 && (
        <div className="pagination">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Page {page}</span>
          <button
            disabled={page * 25 >= timeline.data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {editor && (
        <ActivityEditor
          kind={kind}
          recordId={recordId}
          activity={editor}
          close={() => setEditor(null)}
          saved={async () => {
            setEditor(null);
            await cache.invalidateQueries();
          }}
        />
      )}
      {deleting && (
        <DeleteDialog close={() => setDeleting(null)}>
          <h2 id="delete-title">Delete activity?</h2>
          <p>
            This removes the activity and its follow-up from all timelines and
            the dashboard.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button onClick={() => setDeleting(null)}>Cancel</button>
            <button className="danger" onClick={remove}>
              Delete activity
            </button>
          </div>
        </DeleteDialog>
      )}
    </section>
  );
}
function ActivityEditor({
  kind,
  recordId,
  activity,
  close,
  saved,
}: {
  kind: "contacts" | "deals";
  recordId: string;
  activity: ActivityDraft;
  close: () => void;
  saved: () => void;
}) {
  const dialog = useRef<HTMLFormElement>(null);
  useDialogFocus(dialog, close);
  const [type, setType] = useState(activity.type || "Note");
  const [description, setDescription] = useState(activity.description || "");
  const [occurred, setOccurred] = useState(() => {
    const source = activity.occurred_at
      ? new Date(
          activity.occurred_at.endsWith("Z")
            ? activity.occurred_at
            : `${activity.occurred_at}Z`,
        )
      : new Date();
    const local = new Date(
      source.getTime() - source.getTimezoneOffset() * 60000,
    );
    return local.toISOString().slice(0, 16);
  });
  const [followDate, setFollowDate] = useState(activity.follow_up_date || "");
  const [done, setDone] = useState(!!activity.follow_up_done);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body: Record<string, string | boolean | null> = {
        type,
        description,
        occurred_at: new Date(occurred).toISOString(),
        follow_up_date: followDate || null,
        follow_up_done: followDate ? done : false,
      };
      if (!activity.id)
        body[kind === "contacts" ? "contact_id" : "deal_id"] = recordId;
      await api(`/activities${activity.id ? `/${activity.id}` : ""}`, {
        method: activity.id ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      await saved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="overlay">
      <form
        ref={dialog}
        className="dialog form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="activity-title"
        onSubmit={submit}
      >
        <h2 id="activity-title">
          {activity.id ? "Edit activity" : "Log activity"}
        </h2>
        <label>
          Type
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {["Note", "Call", "Email"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Description
          <textarea
            required
            maxLength={10000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <label>
          Occurred at
          <input
            type="datetime-local"
            required
            value={occurred}
            onChange={(event) => setOccurred(event.target.value)}
          />
        </label>
        <label>
          Follow-up date
          <input
            type="date"
            value={followDate}
            onChange={(event) => {
              if (!event.target.value || !followDate) setDone(false);
              setFollowDate(event.target.value);
            }}
          />
        </label>
        {followDate && (
          <label>
            <span>
              <input
                type="checkbox"
                checked={done}
                onChange={(event) => setDone(event.target.checked)}
              />{" "}
              Follow-up done
            </span>
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
function DeleteDialog({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog, close);
  return (
    <div className="overlay">
      <div
        ref={dialog}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
      >
        {children}
      </div>
    </div>
  );
}
function useDialogFocus(
  ref: React.RefObject<HTMLElement | null>,
  close: () => void,
) {
  const onClose = useEffectEvent(close);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    const controls = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          "input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), a[href]",
        ) ?? [],
      );
    controls()[0]?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
      if (event.key !== "Tab") return;
      const items = controls();
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items.at(-1)?.focus();
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault();
        items[0].focus();
      }
    };
    dialog?.addEventListener("keydown", keydown);
    return () => {
      dialog?.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, [ref]);
}
function RecordLink({ kind, id }: { kind: Kind; id: string | null }) {
  const record = useQuery({
    queryKey: [kind, id],
    queryFn: () => api(`/${kind}/${id}`),
    enabled: !!id,
  });
  if (!id) return <>No {kind.slice(0, -1)}</>;
  if (record.isLoading) return <>Loading...</>;
  if (record.error) return <>Record unavailable</>;
  return (
    <a
      href={`/${kind}/${id}`}
      onClick={(event) => {
        event.preventDefault();
        navigate(`/${kind}/${id}`);
      }}
    >
      {record.data.name}
    </a>
  );
}
function RelationshipPicker({
  kind,
  label,
  value,
  required,
  canClear = true,
  onChange,
}: {
  kind: Kind;
  label: string;
  value: string;
  required?: boolean;
  canClear?: boolean;
  onChange: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const options = useQuery({
    queryKey: ["picker", kind, search],
    queryFn: () =>
      api(`/${kind}?page_size=100&q=${encodeURIComponent(search)}`),
  });
  const selected = useQuery({
    queryKey: [kind, value],
    queryFn: () => api(`/${kind}/${value}`),
    enabled: !!value,
  });
  const items: TableRow[] = options.data?.items ?? [];
  const selectedMissing =
    selected.data && !items.some((item) => item.id === value);
  return (
    <div className="picker">
      <label>
        Search {label.toLowerCase()}
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <label>
        {label}
        {required ? " *" : ""}
        <select
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="" disabled={!canClear}>
            {required
              ? `Choose ${label.toLowerCase()}`
              : `No ${label.toLowerCase()}`}
          </option>
          {selectedMissing && (
            <option value={value}>{selected.data.name}</option>
          )}
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
              {kind === "contacts"
                ? ` - ${item.organization_name || "No organization"}`
                : ""}
            </option>
          ))}
        </select>
      </label>
      {options.error && (
        <p role="alert">Could not load {label.toLowerCase()} choices.</p>
      )}
      {!options.isLoading && !options.error && items.length === 0 && (
        <p className="muted">
          {search
            ? "No matching records."
            : `Create ${label.toLowerCase()} records first if needed.`}
        </p>
      )}
    </div>
  );
}

export function Editor({
  kind,
  record,
  close,
  saved,
}: {
  kind: Kind;
  record: RecordDraft;
  close: () => void;
  saved: () => void;
}) {
  const editing = !!record.id;
  const [values, setValues] = useState<EditorValues>(() => ({
    name: record.name ?? "",
    website: record.website ?? "",
    industry: record.industry ?? "",
    notes: record.notes ?? "",
    email: record.email ?? "",
    phone: record.phone ?? "",
    job_title: record.job_title ?? "",
    organization_id: record.organization_id ?? "",
    main_contact_id: record.main_contact_id ?? "",
    actual_close_date: record.actual_close_date ?? "",
    value:
      record.value_cents == null
        ? "0.00"
        : (record.value_cents / 100).toFixed(2),
    stage: record.stage || "New",
    status: record.status || "Lead",
    probability: String(record.probability ?? defaults[record.stage || "New"]),
    expected_close_date: record.expected_close_date || "",
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLFormElement>(null);
  useDialogFocus(dialog, close);
  const set = (key: string, value: string) =>
    setValues((old) => ({ ...old, [key]: value }));
  const field = (
    key: string,
    label: string,
    type = "text",
    required = false,
  ) => (
    <label>
      {label}
      <input
        type={type}
        required={required}
        maxLength={type === "text" ? (key === "name" ? 200 : 2000) : undefined}
        min={key === "probability" ? 0 : undefined}
        max={key === "probability" ? 100 : undefined}
        step={key === "probability" ? 1 : undefined}
        value={values[key] ?? ""}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      let body: Record<string, string | number | null>;
      if (kind === "organizations")
        body = {
          name: values.name,
          website: values.website || null,
          industry: values.industry || null,
          notes: values.notes || null,
        };
      else if (kind === "contacts")
        body = {
          name: values.name,
          email: values.email || null,
          phone: values.phone || null,
          job_title: values.job_title || null,
          status: values.status,
          organization_id: values.organization_id || null,
        };
      else {
        const cents = parseCents(values.value);
        body = {
          name: values.name,
          main_contact_id: values.main_contact_id || null,
          stage: values.stage,
          value_cents: cents,
          probability:
            values.probability === "" ? null : Number(values.probability),
          expected_close_date: values.expected_close_date,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        };
        if (values.organization_id)
          body.organization_id = values.organization_id;
        if (["Won", "Lost"].includes(values.stage) && values.actual_close_date)
          body.actual_close_date = values.actual_close_date;
        if (editing && body.probability === null) delete body.probability;
      }
      await api(`/${kind}${editing ? `/${record.id}` : ""}`, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      await saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="overlay">
      <form
        ref={dialog}
        className="dialog form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
        onSubmit={submit}
      >
        <h2 id="form-title">
          {editing ? "Edit" : "Add"} {kind.slice(0, -1)}
        </h2>
        {field("name", "Name", "text", true)}
        {kind === "organizations" && (
          <>
            {field("website", "Website", "url")}
            {field("industry", "Industry")}
            <label>
              Notes
              <textarea
                value={values.notes ?? ""}
                onChange={(e) => set("notes", e.target.value)}
              />
            </label>
          </>
        )}
        {kind === "contacts" && (
          <>
            {field("email", "Email", "email")}
            {field("phone", "Phone", "tel")}
            {field("job_title", "Job title")}
            <label>
              Status
              <select
                value={values.status}
                onChange={(e) => set("status", e.target.value)}
              >
                {["Lead", "Qualified", "Customer"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {kind !== "organizations" && (
          <RelationshipPicker
            kind="organizations"
            label="Organization"
            value={values.organization_id ?? ""}
            required={kind === "deals" && !editing}
            canClear={kind !== "deals" || !record.organization_id}
            onChange={(value) => set("organization_id", value)}
          />
        )}
        {kind === "deals" && (
          <>
            <RelationshipPicker
              kind="contacts"
              label="Main contact"
              value={values.main_contact_id ?? ""}
              required
              onChange={(value) => set("main_contact_id", value)}
            />
            <label>
              Stage
              <select
                value={values.stage}
                onChange={(e) => {
                  const stage = e.target.value;
                  setValues((old) => ({
                    ...old,
                    stage,
                    probability:
                      editing && stage === record.stage
                        ? String(record.probability ?? defaults[stage])
                        : String(defaults[stage]),
                  }));
                }}
              >
                {stages.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {editing && values.stage !== record.stage && (
              <p className="muted">
                Changing stage resets the probability to the stage default.
              </p>
            )}
            {field("value", "Value (USD)", "text", true)}
            {field("probability", "Probability (%)", "number")}
            {field("expected_close_date", "Expected close date", "date", true)}
            {["Won", "Lost"].includes(values.stage) &&
              field("actual_close_date", "Actual close date", "date")}
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
export default function App() {
  return (
    <QueryClientProvider client={client}>
      <Shell />
    </QueryClientProvider>
  );
}
