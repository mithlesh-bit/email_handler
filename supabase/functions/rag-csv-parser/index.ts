import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { csv_data, metadata } = await req.json();

    if (!csv_data) {
      return new Response(
        JSON.stringify({ success: false, error: 'CSV data is required' }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const lines = csv_data.split('\n').filter((line: string) => line.trim());
    
    if (lines.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'CSV is empty' }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const headers = lines[0].split(',').map((h: string) => h.trim().toLowerCase());
    const documents: any[] = [];
    const missingFields: any[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      const row: any = {};
      
      headers.forEach((h: string, idx: number) => {
        row[h] = values[idx] || '';
      });

      const company = row.company || row.company_name || row.companyname || '';
      const product = row.product || row.product_name || row.productname || '';
      const description = row.description || row.desc || '';
      const price = row.price || row.pricing || '';
      const features = row.features || row.feature || '';

      if (!company && !product) {
        missingFields.push({
          row: i + 1,
          data: row,
          missing: ['company or product name']
        });
        continue;
      }

      let text = '';
      if (company) {
        text += `Company: ${company}. `;
      }
      if (product) {
        text += `Product: ${product}. `;
      }
      if (description) {
        text += `Description: ${description}. `;
      }
      if (price) {
        text += `Price: ${price}. `;
      }
      if (features) {
        text += `Features: ${features}. `;
      }

      documents.push({
        text: text.trim(),
        type: product ? 'product' : 'company',
        metadata: {
          company,
          product,
          price,
          source: metadata?.source || 'csv',
          ...row
        }
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        documents,
        total: documents.length,
        missingFields: missingFields.length > 0 ? missingFields : undefined
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('CSV parser error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  values.push(current.trim());
  return values;
}
