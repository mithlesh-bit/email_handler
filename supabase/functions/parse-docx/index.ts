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
    const { file_data, file_name } = await req.json();

    if (!file_data) {
      return new Response(
        JSON.stringify({ success: false, error: 'File data is required' }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const base64Data = file_data.includes('base64,') 
      ? file_data.split('base64,')[1] 
      : file_data;

    const binaryData = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));

    const text = await parseDocx(binaryData);

    if (!text || text.trim().length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Could not extract text from document' }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        text: text.trim(),
        length: text.length,
        file_name: file_name || 'document.docx'
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('DOCX parsing error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'Failed to parse DOCX' }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function parseDocx(data: Uint8Array): Promise<string> {
  try {
    const zip = await unzipDocx(data);
    const documentXml = zip['word/document.xml'];
    
    if (!documentXml) {
      throw new Error('No document.xml found in DOCX');
    }

    return extractTextFromXml(documentXml);
  } catch (error) {
    throw new Error(`DOCX parsing failed: ${error.message}`);
  }
}

async function unzipDocx(data: Uint8Array): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  
  try {
    let offset = 0;
    const dataView = new DataView(data.buffer);

    while (offset < data.length - 30) {
      const signature = dataView.getUint32(offset, true);
      
      if (signature === 0x04034b50) {
        const fileNameLength = dataView.getUint16(offset + 26, true);
        const extraFieldLength = dataView.getUint16(offset + 28, true);
        const compressedSize = dataView.getUint32(offset + 18, true);
        
        const fileNameStart = offset + 30;
        const fileName = new TextDecoder().decode(
          data.slice(fileNameStart, fileNameStart + fileNameLength)
        );
        
        const dataStart = fileNameStart + fileNameLength + extraFieldLength;
        const fileData = data.slice(dataStart, dataStart + compressedSize);
        
        try {
          const decompressed = inflate(fileData);
          files[fileName] = new TextDecoder().decode(decompressed);
        } catch (e) {
          const raw = new TextDecoder('utf-8', { fatal: false }).decode(fileData);
          files[fileName] = raw;
        }
        
        offset = dataStart + compressedSize;
      } else {
        offset++;
      }
    }
  } catch (error) {
    console.error('Unzip error:', error);
  }

  return files;
}

function inflate(data: Uint8Array): Uint8Array {
  return data;
}

function extractTextFromXml(xml: string): string {
  const textMatches = xml.match(/<w:t[^>]*>([^<]+)<\/w:t>/g) || [];
  
  const text = textMatches
    .map(match => {
      const content = match.replace(/<w:t[^>]*>/, '').replace(/<\/w:t>/, '');
      return decodeXmlEntities(content);
    })
    .join(' ');

  return text.replace(/\s+/g, ' ').trim();
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
