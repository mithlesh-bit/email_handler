import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import * as XLSX from "npm:xlsx@0.18.5";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ParseRequest {
  file_data: string;
  email_column?: string;
  name_column?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { file_data, email_column, name_column }: ParseRequest = await req.json();

    if (!file_data) {
      return new Response(
        JSON.stringify({ error: "Missing file_data (base64 encoded Excel file)" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const base64Data = file_data.includes('base64,') 
      ? file_data.split('base64,')[1] 
      : file_data;
    
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const workbook = XLSX.read(bytes, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonData = XLSX.utils.sheet_to_json(firstSheet);

    if (!jsonData || jsonData.length === 0) {
      return new Response(
        JSON.stringify({ error: "No data found in Excel file" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const firstRow = jsonData[0] as Record<string, any>;
    const columns = Object.keys(firstRow);

    const emailCol = email_column || findColumn(columns, ['email', 'e-mail', 'mail', 'email address']);
    const nameCol = name_column || findColumn(columns, ['name', 'full name', 'fullname', 'recipient']);

    if (!emailCol) {
      return new Response(
        JSON.stringify({ 
          error: "Could not find email column",
          available_columns: columns,
          suggestion: "Please specify email_column parameter"
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const recipients = jsonData.map((row: any, index: number) => {
      const email = row[emailCol]?.toString().trim();
      const name = nameCol ? row[nameCol]?.toString().trim() : '';
      
      const context: Record<string, any> = {};
      for (const [key, value] of Object.entries(row)) {
        if (key !== emailCol && key !== nameCol && value) {
          context[key] = value;
        }
      }

      return {
        email: email || '',
        name: name || '',
        context: Object.keys(context).length > 0 ? context : {},
        row_number: index + 2
      };
    }).filter(r => r.email);

    return new Response(
      JSON.stringify({
        success: true,
        recipients,
        metadata: {
          total_rows: jsonData.length,
          recipients_found: recipients.length,
          columns_detected: columns,
          email_column: emailCol,
          name_column: nameCol || 'not found'
        }
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ 
        error: "Failed to parse Excel file",
        message: error.message 
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});

function findColumn(columns: string[], patterns: string[]): string | null {
  const normalizedColumns = columns.map(c => c.toLowerCase().trim());
  
  for (const pattern of patterns) {
    const index = normalizedColumns.findIndex(col => col.includes(pattern));
    if (index !== -1) {
      return columns[index];
    }
  }
  
  return null;
}