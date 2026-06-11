export type MessageCategory = "Page" | "Personal";

export interface CustomerStats {
  total_conversations: number;
  personal_conversations: number;
  page_conversations: number;
  with_email: number;
  with_phone: number;
  with_agreed_price: number;
}

export interface CustomerConversation {
  conversation_id: string;
  customer_name: string;
  customer_facebook_id: string | null;
  category: MessageCategory;
  agreed_price: string | null;
  email_address: string | null;
  contact_number: string | null;
  last_message_date: string | null;
  status: string;
  extracted_by_ai: boolean;
}

export interface CustomerMessage {
  id: number;
  message_content: string;
  message_date: string;
  sender_facebook_id: string;
  is_outgoing: boolean;
  email_address: string | null;
  contact_number: string | null;
  agreed_price: string | null;
  extracted_by_ai: boolean;
}

export interface CustomerDetail {
  conversation: CustomerConversation & {
    created_at: string;
    updated_at: string;
  };
  messages: CustomerMessage[];
}

export interface CustomerListResponse {
  data: CustomerConversation[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface CustomerFilters {
  search?: string;
  category?: MessageCategory | "";
  dateFrom?: string;
  dateTo?: string;
  hasEmail?: "" | "true" | "false";
  hasPhone?: "" | "true" | "false";
  hasPrice?: "" | "true" | "false";
  sortBy?: string;
  sortDir?: "asc" | "desc";
  page?: number;
}
