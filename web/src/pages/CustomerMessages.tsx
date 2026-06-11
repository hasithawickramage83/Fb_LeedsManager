import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Mail,
  Phone,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { customerApi } from "@/lib/customerApi";
import { cn } from "@/lib/utils";
import type {
  CustomerConversation,
  CustomerDetail,
  CustomerFilters,
  CustomerStats,
} from "@/types/customer";

const SORT_KEYS = [
  "customer_name",
  "category",
  "agreed_price",
  "email_address",
  "contact_number",
  "last_message_date",
  "status",
] as const;

function formatPrice(value: string | null) {
  if (!value) return "—";
  const n = parseFloat(value);
  return Number.isFinite(n) ? `$${n.toLocaleString()}` : "—";
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy, h:mm a");
}

function formatTelHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : undefined;
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[#e4e6eb] bg-white p-4 shadow-sm">
      <p className="text-sm text-[#65676b]">{label}</p>
      <p className="mt-1 text-2xl font-bold text-[#050505]">{value.toLocaleString()}</p>
    </div>
  );
}

function ConversationPanel({
  detail,
  onClose,
}: {
  detail: CustomerDetail;
  onClose: () => void;
}) {
  const { conversation, messages } = detail;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-[#e4e6eb] px-4 py-3">
          <div>
            <h2 className="font-semibold text-[#050505]">{conversation.customer_name}</h2>
            <p className="text-sm text-[#65676b]">{conversation.category} · {conversation.status}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-[#f0f2f5]">
            <X className="h-5 w-5 text-[#65676b]" />
          </button>
        </header>

        <div className="border-b border-[#e4e6eb] bg-[#f7f8fa] px-4 py-3 text-sm">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <span className="text-[#65676b]">Email</span>
              <p className="font-medium text-[#050505]">{conversation.email_address || "—"}</p>
            </div>
            <div>
              <span className="text-[#65676b]">Phone</span>
              {conversation.contact_number ? (
                <a
                  href={formatTelHref(conversation.contact_number)}
                  className="block font-medium text-[#0084ff] hover:underline"
                >
                  {conversation.contact_number}
                </a>
              ) : (
                <p className="font-medium text-[#050505]">—</p>
              )}
            </div>
            <div>
              <span className="text-[#65676b]">Agreed Price</span>
              <p className="font-medium text-[#050505]">{formatPrice(conversation.agreed_price)}</p>
            </div>
          </div>
          {conversation.extracted_by_ai && (
            <p className="mt-2 text-xs text-[#0084ff]">Extracted by AI</p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto bg-[#fafbfc] px-4 py-4">
          <div className="space-y-4">
            {messages.map((msg) => {
              const isFromMe =
                msg.is_outgoing ||
                (!!msg.sender_facebook_id &&
                  !!conversation.customer_facebook_id &&
                  msg.sender_facebook_id !== conversation.customer_facebook_id);
              const senderLabel = isFromMe ? "Me" : conversation.customer_name || "User";

              return (
                <div
                  key={msg.id}
                  className={cn("flex flex-col", isFromMe ? "items-end" : "items-start")}
                >
                  <span
                    className={cn(
                      "mb-1 text-[11px] font-semibold uppercase tracking-wide",
                      isFromMe ? "text-[#0084ff]" : "text-[#65676b]"
                    )}
                  >
                    {senderLabel}
                  </span>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-[18px] px-3 py-2 text-[15px]",
                      isFromMe
                        ? "bg-[#e7f3ff] text-[#050505]"
                        : "bg-[#f0f2f5] text-[#050505]"
                    )}
                  >
                    {msg.message_content || "[Attachment]"}
                  </div>
                  <span className="mt-1 text-[11px] text-[#65676b]">
                    {formatDate(msg.message_date)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CustomerMessages() {
  const [stats, setStats] = useState<CustomerStats | null>(null);
  const [customers, setCustomers] = useState<CustomerConversation[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<CustomerFilters>({
    sortBy: "last_message_date",
    sortDir: "desc",
    page: 1,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, listRes] = await Promise.all([
        customerApi.getStats(),
        customerApi.getCustomers({ ...filters, search: searchInput || undefined }),
      ]);
      setStats(statsRes);
      setCustomers(listRes.data);
      setPagination({
        page: listRes.pagination.page,
        pages: listRes.pagination.pages,
        total: listRes.pagination.total,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters, searchInput]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSort = (key: string) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: key,
      sortDir: prev.sortBy === key && prev.sortDir === "desc" ? "asc" : "desc",
      page: 1,
    }));
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, page: 1 }));
    loadData();
  };

  const openConversation = async (row: CustomerConversation) => {
    try {
      const data = await customerApi.getCustomer(row.conversation_id);
      setDetail(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownload = async () => {
    setExporting(true);
    try {
      await customerApi.exportCustomers(filters, searchInput || undefined);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Failed to export customer list");
    } finally {
      setExporting(false);
    }
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (filters.sortBy !== column) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return filters.sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5" />
    );
  };

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#050505]">Customer Messages</h1>
          <p className="text-sm text-[#65676b]">
            View synced leads from the database — no Facebook access required
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-[#e4e6eb] bg-white px-4 py-2 text-sm font-semibold text-[#050505] hover:bg-[#f0f2f5] disabled:opacity-50"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </button>
          <button
            onClick={handleDownload}
            disabled={exporting || loading}
            className="flex items-center gap-2 rounded-lg border border-[#e4e6eb] bg-white px-4 py-2 text-sm font-semibold text-[#050505] hover:bg-[#f0f2f5] disabled:opacity-50"
          >
            <Download className={cn("h-4 w-4", exporting && "animate-pulse")} />
            {exporting ? "Preparing download..." : "Download CSV"}
          </button>
        </div>
      </div>

      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <StatCard label="Total Conversations" value={stats.total_conversations} />
          <StatCard label="Personal" value={stats.personal_conversations} />
          <StatCard label="Page" value={stats.page_conversations} />
          <StatCard label="With Email" value={stats.with_email} />
          <StatCard label="With Phone" value={stats.with_phone} />
          <StatCard label="With Agreed Price" value={stats.with_agreed_price} />
        </div>
      )}

      <div className="mb-4 rounded-xl border border-[#e4e6eb] bg-white p-4 shadow-sm">
        <form onSubmit={handleSearch} className="mb-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676b]" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, phone, or message content..."
              className="w-full rounded-lg border border-[#e4e6eb] py-2 pl-10 pr-4 text-sm outline-none focus:border-[#0084ff]"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#0084ff] px-4 py-2 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-3">
          <select
            value={filters.category || ""}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                category: e.target.value as CustomerFilters["category"],
                page: 1,
              }))
            }
            className="rounded-lg border border-[#e4e6eb] px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            <option value="Page">Page</option>
            <option value="Personal">Personal</option>
          </select>

          <input
            type="date"
            value={filters.dateFrom || ""}
            onChange={(e) => setFilters((p) => ({ ...p, dateFrom: e.target.value, page: 1 }))}
            className="rounded-lg border border-[#e4e6eb] px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={filters.dateTo || ""}
            onChange={(e) => setFilters((p) => ({ ...p, dateTo: e.target.value, page: 1 }))}
            className="rounded-lg border border-[#e4e6eb] px-3 py-2 text-sm"
          />

          <select
            value={filters.hasEmail || ""}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                hasEmail: e.target.value as CustomerFilters["hasEmail"],
                page: 1,
              }))
            }
            className="rounded-lg border border-[#e4e6eb] px-3 py-2 text-sm"
          >
            <option value="">Email: Any</option>
            <option value="true">Has Email</option>
            <option value="false">No Email</option>
          </select>

          <select
            value={filters.hasPhone || ""}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                hasPhone: e.target.value as CustomerFilters["hasPhone"],
                page: 1,
              }))
            }
            className="rounded-lg border border-[#e4e6eb] px-3 py-2 text-sm"
          >
            <option value="">Phone: Any</option>
            <option value="true">Has Phone</option>
            <option value="false">No Phone</option>
          </select>

          <select
            value={filters.hasPrice || ""}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                hasPrice: e.target.value as CustomerFilters["hasPrice"],
                page: 1,
              }))
            }
            className="rounded-lg border border-[#e4e6eb] px-3 py-2 text-sm"
          >
            <option value="">Price: Any</option>
            <option value="true">Has Agreed Price</option>
            <option value="false">No Agreed Price</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e4e6eb] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[#e4e6eb] bg-[#f7f8fa]">
              <tr>
                {SORT_KEYS.map((key) => (
                  <th key={key} className="px-4 py-3 font-semibold text-[#65676b]">
                    <button
                      onClick={() => handleSort(key)}
                      className="flex items-center gap-1 capitalize hover:text-[#050505]"
                    >
                      {key.replace(/_/g, " ")}
                      <SortIcon column={key} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#65676b]">
                    Loading...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#65676b]">
                    No customers found. Conversations appear here after they are synced from Messenger.
                  </td>
                </tr>
              ) : (
                customers.map((row) => (
                  <tr
                    key={row.conversation_id}
                    onClick={() => openConversation(row)}
                    className="cursor-pointer border-b border-[#e4e6eb] hover:bg-[#f0f2f5]"
                  >
                    <td className="px-4 py-3 font-medium text-[#050505]">{row.customer_name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          row.category === "Page"
                            ? "bg-[#e7f3ff] text-[#0084ff]"
                            : "bg-[#f0f2f5] text-[#65676b]"
                        )}
                      >
                        {row.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">{formatPrice(row.agreed_price)}</td>
                    <td className="px-4 py-3">
                      {row.email_address ? (
                        <span className="flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 text-[#65676b]" />
                          {row.email_address}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.contact_number ? (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-[#65676b]" />
                          {row.contact_number}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#65676b]">{formatDate(row.last_message_date)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          row.status === "Deal Agreed"
                            ? "bg-green-100 text-green-700"
                            : row.status === "Active"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-gray-100 text-gray-600"
                        )}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-[#e4e6eb] px-4 py-3">
            <span className="text-sm text-[#65676b]">
              {pagination.total} conversations · Page {pagination.page} of {pagination.pages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: (p.page || 1) - 1 }))}
                className="rounded-lg border border-[#e4e6eb] px-3 py-1 text-sm disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => setFilters((p) => ({ ...p, page: (p.page || 1) + 1 }))}
                className="rounded-lg border border-[#e4e6eb] px-3 py-1 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {detail && <ConversationPanel detail={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
