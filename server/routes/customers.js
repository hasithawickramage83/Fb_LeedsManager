const express = require("express");
const { pool } = require("../db");

const router = express.Router();
const LIMIT = 25;

const SORT_COLUMNS = {
  customer_name: "c.customer_name",
  category: "c.category",
  agreed_price: "c.agreed_price",
  email_address: "c.email_address",
  contact_number: "c.contact_number",
  last_message_date: "c.last_message_date",
  status: "c.status",
};

function boolFilter(value) {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

function buildWhereClause(query) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (query.search) {
    conditions.push(`(
      c.customer_name ILIKE $${idx}
      OR c.email_address ILIKE $${idx}
      OR c.contact_number ILIKE $${idx}
      OR EXISTS (
        SELECT 1 FROM messages m
        WHERE m.conversation_id = c.conversation_id
          AND m.message_content ILIKE $${idx}
      )
    )`);
    params.push(`%${query.search}%`);
    idx++;
  }

  if (query.category) {
    conditions.push(`c.category = $${idx++}`);
    params.push(query.category);
  }

  if (query.dateFrom) {
    conditions.push(`c.last_message_date >= $${idx++}`);
    params.push(query.dateFrom);
  }

  if (query.dateTo) {
    conditions.push(`c.last_message_date <= $${idx++}::date + interval '1 day'`);
    params.push(query.dateTo);
  }

  const hasEmail = boolFilter(query.hasEmail);
  if (hasEmail === true) {
    conditions.push(`c.email_address IS NOT NULL AND c.email_address <> ''`);
  } else if (hasEmail === false) {
    conditions.push(`(c.email_address IS NULL OR c.email_address = '')`);
  }

  const hasPhone = boolFilter(query.hasPhone);
  if (hasPhone === true) {
    conditions.push(`c.contact_number IS NOT NULL AND c.contact_number <> ''`);
  } else if (hasPhone === false) {
    conditions.push(`(c.contact_number IS NULL OR c.contact_number = '')`);
  }

  const hasPrice = boolFilter(query.hasPrice);
  if (hasPrice === true) {
    conditions.push(`c.agreed_price IS NOT NULL`);
  } else if (hasPrice === false) {
    conditions.push(`c.agreed_price IS NULL`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  return { where, params, nextIdx: idx };
}

function mapConversation(row) {
  return {
    conversation_id: row.conversation_id,
    customer_name: row.customer_name,
    customer_facebook_id: row.customer_facebook_id,
    category: row.category,
    agreed_price: row.agreed_price != null ? String(row.agreed_price) : null,
    email_address: row.email_address,
    contact_number: row.contact_number,
    last_message_date: row.last_message_date,
    status: row.status,
    extracted_by_ai: row.extracted_by_ai,
  };
}

router.get("/stats", async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*)::int AS total_conversations,
        COUNT(*) FILTER (WHERE category = 'Personal')::int AS personal_conversations,
        COUNT(*) FILTER (WHERE category = 'Page')::int AS page_conversations,
        COUNT(*) FILTER (WHERE email_address IS NOT NULL AND email_address <> '')::int AS with_email,
        COUNT(*) FILTER (WHERE contact_number IS NOT NULL AND contact_number <> '')::int AS with_phone,
        COUNT(*) FILTER (WHERE agreed_price IS NOT NULL)::int AS with_agreed_price
      FROM conversations
    `);
    res.json(rows[0]);
  } catch (err) {
    console.error("GET /customers/stats failed:", err);
    res.status(500).json({ error: "Failed to load stats" });
  }
});

router.get("/export", async (req, res) => {
  try {
    const { where, params } = buildWhereClause(req.query);
    const sortBy = SORT_COLUMNS[req.query.sortBy] || SORT_COLUMNS.last_message_date;
    const sortDir = req.query.sortDir === "asc" ? "ASC" : "DESC";

    const { rows } = await pool.query(
      `SELECT
        c.conversation_id,
        c.customer_name,
        c.category,
        c.email_address,
        c.contact_number,
        c.agreed_price,
        c.last_message_date,
        c.status
      FROM conversations c
      ${where}
      ORDER BY ${sortBy} ${sortDir}`,
      params
    );

    const header = [
      "Conversation ID",
      "Customer Name",
      "Category",
      "Email",
      "Phone",
      "Agreed Price",
      "Last Message Date",
      "Status",
    ];
    const lines = [header.join(",")];

    for (const row of rows) {
      const values = [
        row.conversation_id,
        row.customer_name,
        row.category,
        row.email_address,
        row.contact_number,
        row.agreed_price,
        row.last_message_date,
        row.status,
      ].map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`);
      lines.push(values.join(","));
    }

    const filename = `customer-messages-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(lines.join("\n"));
  } catch (err) {
    console.error("GET /customers/export failed:", err);
    res.status(500).json({ error: "Failed to export customers" });
  }
});

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const offset = (page - 1) * LIMIT;
    const { where, params, nextIdx } = buildWhereClause(req.query);
    const sortBy = SORT_COLUMNS[req.query.sortBy] || SORT_COLUMNS.last_message_date;
    const sortDir = req.query.sortDir === "asc" ? "ASC" : "DESC";

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM conversations c ${where}`,
      params
    );
    const total = countResult.rows[0].total;

    const listParams = [...params, LIMIT, offset];
    const { rows } = await pool.query(
      `SELECT
        c.conversation_id,
        c.customer_name,
        c.customer_facebook_id,
        c.category,
        c.agreed_price,
        c.email_address,
        c.contact_number,
        c.last_message_date,
        c.status,
        c.extracted_by_ai
      FROM conversations c
      ${where}
      ORDER BY ${sortBy} ${sortDir}
      LIMIT $${nextIdx} OFFSET $${nextIdx + 1}`,
      listParams
    );

    res.json({
      data: rows.map(mapConversation),
      pagination: {
        page,
        limit: LIMIT,
        total,
        pages: Math.max(1, Math.ceil(total / LIMIT)),
      },
    });
  } catch (err) {
    console.error("GET /customers failed:", err);
    res.status(500).json({ error: "Failed to load customers" });
  }
});

router.get("/:conversationId", async (req, res) => {
  try {
    const { conversationId } = req.params;
    const convResult = await pool.query(
      `SELECT
        conversation_id,
        customer_name,
        customer_facebook_id,
        category,
        agreed_price,
        email_address,
        contact_number,
        last_message_date,
        status,
        extracted_by_ai,
        created_at,
        updated_at
      FROM conversations
      WHERE conversation_id = $1`,
      [conversationId]
    );

    if (!convResult.rows.length) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    const msgResult = await pool.query(
      `SELECT
        id,
        message_content,
        message_date,
        sender_facebook_id,
        is_outgoing,
        email_address,
        contact_number,
        agreed_price,
        extracted_by_ai
      FROM messages
      WHERE conversation_id = $1
      ORDER BY message_date ASC`,
      [conversationId]
    );

    const conversation = mapConversation(convResult.rows[0]);
    conversation.created_at = convResult.rows[0].created_at;
    conversation.updated_at = convResult.rows[0].updated_at;

    const messages = msgResult.rows.map((row) => ({
      id: row.id,
      message_content: row.message_content,
      message_date: row.message_date,
      sender_facebook_id: row.sender_facebook_id,
      is_outgoing: row.is_outgoing,
      email_address: row.email_address,
      contact_number: row.contact_number,
      agreed_price: row.agreed_price != null ? String(row.agreed_price) : null,
      extracted_by_ai: row.extracted_by_ai,
    }));

    res.json({ conversation, messages });
  } catch (err) {
    console.error("GET /customers/:conversationId failed:", err);
    res.status(500).json({ error: "Failed to load conversation" });
  }
});

module.exports = router;
