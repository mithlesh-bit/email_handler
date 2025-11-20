import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SearchRequest {
  query: string;
  type?: 'sent' | 'received' | 'auto_reply' | 'all';
  limit?: number;
}

interface SearchFilters {
  emailAddress?: string;
  dateRange?: { start: string; end: string };
  status?: string;
  type?: 'sent' | 'received' | 'auto_reply' | 'all';
  subject?: string;
  limit?: number;
}

function stripHtml(html: string): string {
  if (!html) return '';

  let text = html.replace(/<[^>]*>/g, ' ');

  text = text.replace(/&nbsp;/g, ' ')
             .replace(/&amp;/g, '&')
             .replace(/&lt;/g, '<')
             .replace(/&gt;/g, '>')
             .replace(/&quot;/g, '"')
             .replace(/&#39;/g, "'");

  text = text.replace(/\s+/g, ' ').trim();

  return text;
}

function parseNaturalLanguageQuery(query: string): SearchFilters {
  const filters: SearchFilters = {
    limit: 10,
    type: 'all'
  };

  const lowerQuery = query.toLowerCase();

  const emailMatch = query.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    filters.emailAddress = emailMatch[0];
  }

  if (lowerQuery.includes('sent') || lowerQuery.includes('i sent') || lowerQuery.includes('i send')) {
    filters.type = 'sent';
  } else if (lowerQuery.includes('received') || lowerQuery.includes('got') || lowerQuery.includes('from')) {
    filters.type = 'received';
  } else if (lowerQuery.includes('auto') || lowerQuery.includes('automatic')) {
    filters.type = 'auto_reply';
  }

  if (lowerQuery.includes('failed') || lowerQuery.includes('error')) {
    filters.status = 'failed';
  } else if (lowerQuery.includes('delivered') || lowerQuery.includes('success')) {
    filters.status = 'sent';
  } else if (lowerQuery.includes('pending')) {
    filters.status = 'pending';
  }

  const now = new Date();
  if (lowerQuery.includes('today')) {
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    filters.dateRange = {
      start: startOfDay.toISOString(),
      end: now.toISOString()
    };
  } else if (lowerQuery.includes('yesterday')) {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    const endYesterday = new Date(yesterday);
    endYesterday.setHours(23, 59, 59, 999);
    filters.dateRange = {
      start: yesterday.toISOString(),
      end: endYesterday.toISOString()
    };
  } else if (lowerQuery.includes('this week') || lowerQuery.includes('week')) {
    const startOfWeek = new Date(now);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    filters.dateRange = {
      start: startOfWeek.toISOString(),
      end: now.toISOString()
    };
  } else if (lowerQuery.includes('last 24') || lowerQuery.includes('24 hour')) {
    const yesterday = new Date(now);
    yesterday.setHours(yesterday.getHours() - 24);
    filters.dateRange = {
      start: yesterday.toISOString(),
      end: now.toISOString()
    };
  } else if (lowerQuery.includes('last 7 days') || lowerQuery.includes('past week')) {
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);
    filters.dateRange = {
      start: weekAgo.toISOString(),
      end: now.toISOString()
    };
  }

  const limitMatch = query.match(/(?:last|past|recent|top|latest)\s+(\d+)/);
  if (limitMatch) {
    filters.limit = parseInt(limitMatch[1]);
  } else if (lowerQuery.includes('last') || lowerQuery.includes('latest')) {
    filters.limit = 1;
  }

  return filters;
}

function formatEmailResult(email: any, type: 'sent' | 'received' | 'auto_reply'): string {
  const date = new Date(email.sent_at || email.received_at || email.created_at);
  const dateStr = date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  if (type === 'sent') {
    const recipients = email.recipients?.map((r: any) => r.email).join(', ') || 'Unknown';

    return `📧 To: ${recipients}
   Subject: ${email.subject || 'No subject'}
   Date: ${dateStr}
   Status: ${email.status.toUpperCase()}`;
  } else if (type === 'received') {
    return `📨 From: ${email.from_email}${email.from_name ? ` (${email.from_name})` : ''}
   Subject: ${email.subject || 'No subject'}
   Date: ${dateStr}`;
  } else {
    return `🤖 To: ${email.sender_email}
   Subject: ${email.subject || 'No subject'}
   Date: ${dateStr}
   Status: ${email.success ? '✅ Delivered' : '❌ Failed'}`;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const requestData: SearchRequest = await req.json();

    if (!requestData.query) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Query is required"
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const filters = parseNaturalLanguageQuery(requestData.query);
    if (requestData.type) filters.type = requestData.type;
    if (requestData.limit) filters.limit = requestData.limit;

    const results: any = {
      sent: [],
      received: [],
      auto_replies: []
    };

    if (filters.type === 'all' || filters.type === 'sent') {
      let sentQuery = supabase
        .from('email_history')
        .select('*')
        .not('sent_at', 'is', null)
        .order('sent_at', { ascending: false });

      if (filters.emailAddress) {
        sentQuery = sentQuery.contains('recipients', [{ email: filters.emailAddress }]);
      }
      if (filters.dateRange) {
        sentQuery = sentQuery
          .gte('sent_at', filters.dateRange.start)
          .lte('sent_at', filters.dateRange.end);
      }
      if (filters.status) {
        sentQuery = sentQuery.eq('status', filters.status);
      }

      sentQuery = sentQuery.limit(filters.limit || 10);
      const { data: sentEmails } = await sentQuery;
      results.sent = sentEmails || [];
    }

    if (filters.type === 'all' || filters.type === 'received') {
      let receivedQuery = supabase
        .from('received_emails')
        .select('*')
        .order('received_at', { ascending: false });

      if (filters.emailAddress) {
        receivedQuery = receivedQuery.eq('from_email', filters.emailAddress);
      }
      if (filters.dateRange) {
        receivedQuery = receivedQuery
          .gte('received_at', filters.dateRange.start)
          .lte('received_at', filters.dateRange.end);
      }
      if (filters.status) {
        receivedQuery = receivedQuery.eq('status', filters.status);
      }

      receivedQuery = receivedQuery.limit(filters.limit || 10);
      const { data: receivedEmails } = await receivedQuery;
      results.received = receivedEmails || [];
    }

    if (filters.type === 'all' || filters.type === 'auto_reply') {
      let autoReplyQuery = supabase
        .from('auto_reply_history')
        .select('*')
        .order('sent_at', { ascending: false });

      if (filters.emailAddress) {
        autoReplyQuery = autoReplyQuery.eq('sender_email', filters.emailAddress);
      }
      if (filters.dateRange) {
        autoReplyQuery = autoReplyQuery
          .gte('sent_at', filters.dateRange.start)
          .lte('sent_at', filters.dateRange.end);
      }

      autoReplyQuery = autoReplyQuery.limit(filters.limit || 10);
      const { data: autoReplies } = await autoReplyQuery;
      results.auto_replies = autoReplies || [];
    }

    let responseText = '';
    const totalResults = results.sent.length + results.received.length + results.auto_replies.length;

    if (totalResults === 0) {
      responseText = '🔍 NO EMAILS FOUND\n\nNo emails match your search criteria.\n\nTry:\n• Different email address\n• Date ranges like "today" or "this week"\n• Status filters like "failed" or "delivered"';
    } else {
      responseText = `📬 FOUND ${totalResults} EMAIL${totalResults > 1 ? 'S' : ''}\n\n`;

      if (results.sent.length > 0) {
        responseText += `📤 SENT EMAILS (${results.sent.length})\n`;
        results.sent.forEach((email: any, index: number) => {
          responseText += `\n${index + 1}. ` + formatEmailResult(email, 'sent') + '\n';
        });
      }

      if (results.received.length > 0) {
        if (results.sent.length > 0) responseText += '\n';
        responseText += `📥 RECEIVED EMAILS (${results.received.length})\n`;
        results.received.forEach((email: any, index: number) => {
          responseText += `\n${index + 1}. ` + formatEmailResult(email, 'received') + '\n';
        });
      }

      if (results.auto_replies.length > 0) {
        if (results.sent.length > 0 || results.received.length > 0) responseText += '\n';
        responseText += `🤖 AUTO-REPLIES (${results.auto_replies.length})\n`;
        results.auto_replies.forEach((email: any, index: number) => {
          responseText += `\n${index + 1}. ` + formatEmailResult(email, 'auto_reply') + '\n';
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        results: responseText,
        filters: filters,
        counts: {
          sent: results.sent.length,
          received: results.received.length,
          auto_replies: results.auto_replies.length,
          total: totalResults
        },
        data: results
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error('Email history search error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
        message: error.message || "An unexpected error occurred"
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
