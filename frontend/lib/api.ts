// Same-origin by default: in Kubernetes the ingress routes /api/v1 to the
// backend service, and in local dev next.config.ts proxies it to the backend.
// Set NEXT_PUBLIC_API_URL only when the backend lives at a different origin.
const API = (process.env.NEXT_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.message || 'Request failed'), { status: res.status, body });
  }
  return res.json() as Promise<T>;
}

// ── Types ──────────────────────────────────────────────────────────────────

export interface Filters {
  listing_type: 'rent' | 'sale';
  area: string | null;
  bedrooms: number | null;
  budget_max: number | null;
  pet_friendly: boolean | null;
  other_requirements: string | null;
  is_refinement: boolean;
}

export interface Listing {
  id: string;
  title: string;
  price: number;
  area: string;
  bedrooms: number | null;
  size_sqft: number | null;
  pet_friendly: boolean | null;
  listing_type: 'rent' | 'sale';
  source_url: string;
  source_site: string;
  lister_contact?: string | null;
  is_own_listing?: boolean;
}

export interface ChatResponse {
  reply: string;
  filters: Filters;
  listings: Listing[];
}

export interface InquiryResult {
  listing_id: string;
  status: 'sent' | 'failed';
  inquiry_id?: string;
}

export interface Message {
  id: string;
  inquiry_id: string;
  sender: 'customer' | 'lister' | 'system';
  content: string;
  relay_status: 'pending' | 'relayed' | 'failed';
  created_at: string;
}

export interface Inquiry {
  id: string;
  listing: Listing;
  status: 'sent' | 'replied' | 'failed';
  sent_at: string;
  latest_message: Message | null;
  message_count: number;
}

export interface ConversationDetail {
  inquiry: { id: string; status: string; sent_at: string };
  listing: Listing;
  messages: Message[];
}

export interface DashboardData {
  summary: { active_listings: number; inquiries_7d: number; avg_response_min: number };
  market_fit: Array<{
    listing_id: string; title: string; my_price: number;
    market_median: number | null; positioning: 'below_market' | 'at_market' | 'above_market' | 'unknown'; area: string;
  }>;
  competitor_watch: Array<{
    listing_id: string; title: string; price: number; source: string; area: string; event: string;
  }>;
  inquiry_performance: Array<{
    listing_id: string; title: string; total_inquiries: number;
    replied: number; sent: number; reply_rate: number;
  }>;
}

export interface CompetitorListing {
  id: string;
  title: string;
  price: number;
  bedrooms: number | null;
  source_site: string;
}

export interface AgentLogEntry {
  id: string;
  agent: string;
  status: 'success' | 'fallback' | 'error' | 'pending';
  input_summary: string;
  output_summary: string;
  latency_ms: number;
  timestamp: string;
  detail?: string;
}

export interface ListingDetail {
  listing: Listing;
  inquiries: Array<{ id: string; customer_session_id: string; status: string; sent_at: string; messages: Message[] }>;
  market_intel: {
    area: string;
    median_price: number;
    price_range: { min: number; max: number };
    summary_text: string;
    competitor_listings?: CompetitorListing[];
  };
  price_history: Array<{ date: string; price: number }>;
}

// ── API calls ──────────────────────────────────────────────────────────────

export const api = {
  chat: {
    send: (session_id: string, message: string) =>
      request<ChatResponse>('/api/v1/chat/message', {
        method: 'POST', body: JSON.stringify({ session_id, message }),
      }),
  },

  inquiries: {
    send: (session_id: string, listing_ids: string[], listings: Listing[]) =>
      request<{ results: InquiryResult[] }>('/api/v1/inquiries/send', {
        method: 'POST', body: JSON.stringify({ session_id, listing_ids, listings }),
      }),
    list: (session_id: string) =>
      request<Inquiry[]>(`/api/v1/inquiries/${session_id}`),
  },

  conversation: {
    get: (inquiry_id: string) =>
      request<ConversationDetail>(`/api/v1/conversation/${inquiry_id}`),
    reply: (inquiry_id: string, message: string) =>
      request<{ status: string }>(`/api/v1/conversation/${inquiry_id}/reply`, {
        method: 'POST', body: JSON.stringify({ message }),
      }),
  },

  admin: {
    dashboard: (lister_id: string) =>
      request<DashboardData>(`/api/v1/admin/dashboard/${lister_id}`),
    listing: (listing_id: string) =>
      request<ListingDetail>(`/api/v1/admin/listing/${listing_id}`),
    reply: (inquiry_id: string, message: string) =>
      request<{ status: string }>(`/api/v1/admin/inquiries/${inquiry_id}/reply`, {
        method: 'POST', body: JSON.stringify({ message }),
      }),
    demoReset: () =>
      request<{ success: boolean; message: string }>('/api/v1/admin/demo/reset', {
        method: 'POST',
      }),
    agentLogs: () =>
      request<AgentLogEntry[]>('/api/v1/admin/agents/logs'),
    triggerAgent: (agent: string, payload?: Record<string, unknown>) =>
      request<{ success: boolean; result: string }>('/api/v1/admin/agents/trigger', {
        method: 'POST', body: JSON.stringify({ agent, payload }),
      }),
  },
};
