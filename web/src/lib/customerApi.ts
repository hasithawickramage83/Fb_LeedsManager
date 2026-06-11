import type {
  CustomerDetail,
  CustomerFilters,
  CustomerListResponse,
  CustomerStats,
} from "@/types/customer";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Request failed");
  }
  return res.json();
}

function buildQuery(filters: CustomerFilters) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.category) params.set("category", filters.category);
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.hasEmail) params.set("hasEmail", filters.hasEmail);
  if (filters.hasPhone) params.set("hasPhone", filters.hasPhone);
  if (filters.hasPrice) params.set("hasPrice", filters.hasPrice);
  if (filters.sortBy) params.set("sortBy", filters.sortBy);
  if (filters.sortDir) params.set("sortDir", filters.sortDir);
  if (filters.page) params.set("page", String(filters.page));
  return params.toString();
}

export const customerApi = {
  getStats: () => request<CustomerStats>("/customers/stats"),
  getCustomers: (filters: CustomerFilters = {}) =>
    request<CustomerListResponse>(`/customers?${buildQuery(filters)}`),
  getCustomer: (conversationId: string) =>
    request<CustomerDetail>(`/customers/${conversationId}`),
  exportCustomers: async (filters: CustomerFilters = {}, search?: string) => {
    const params = buildQuery({ ...filters, search: search || undefined, page: undefined });
    const res = await fetch(`/api/customers/export?${params}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || "Export failed");
    }
    const blob = await res.blob();
    const disposition = res.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `customer-messages-${new Date().toISOString().slice(0, 10)}.csv`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  },
};
