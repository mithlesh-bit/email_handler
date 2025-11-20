import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface TemplateData {
  companyName?: string;
  companyLogo?: string;
  headline?: string;
  subheadline?: string;
  mainContent?: string;
  ctaText?: string;
  ctaUrl?: string;
  featureImage?: string;
  features?: Array<{ title: string; description: string; icon?: string }>;
  testimonial?: { quote: string; author: string; role: string; image?: string };
  footerText?: string;
  socialLinks?: { facebook?: string; twitter?: string; instagram?: string; linkedin?: string };
  unsubscribeUrl?: string;
}

const marketingTemplates = {
  modern: (data: TemplateData) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.companyName || data.subject || 'Email'}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">

          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 20px; text-align: center; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
              ${data.companyLogo ? `<img src="${data.companyLogo}" alt="${data.companyName}" style="max-width: 180px; height: auto; margin-bottom: 20px;">` : ''}
              <h1 style="margin: 0; color: #ffffff; font-size: 32px; font-weight: 700; line-height: 1.2;">${data.headline || ''}</h1>
              ${data.subheadline ? `<p style="margin: 15px 0 0; color: rgba(255, 255, 255, 0.9); font-size: 16px; line-height: 1.5;">${data.subheadline}</p>` : ''}
            </td>
          </tr>

          <!-- Feature Image -->
          ${data.featureImage ? `
          <tr>
            <td style="padding: 0;">
              <img src="${data.featureImage}" alt="Feature" style="width: 100%; height: auto; display: block;">
            </td>
          </tr>
          ` : ''}

          <!-- Main Content -->
          <tr>
            <td style="padding: 40px;">
              <div style="color: #333333; font-size: 16px; line-height: 1.8;">
                ${data.mainContent || '<p>Your content here...</p>'}
              </div>
            </td>
          </tr>

          <!-- Features Section -->
          ${data.features && data.features.length > 0 ? `
          <tr>
            <td style="padding: 0 40px 40px;">
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                ${data.features.map(feature => `
                <tr>
                  <td style="padding: 20px; background-color: #f8f9fa; border-radius: 8px; margin-bottom: 15px;">
                    <h3 style="margin: 0 0 10px; color: #667eea; font-size: 18px; font-weight: 600;">${feature.title}</h3>
                    <p style="margin: 0; color: #666666; font-size: 14px; line-height: 1.6;">${feature.description}</p>
                  </td>
                </tr>
                <tr><td style="height: 15px;"></td></tr>
                `).join('')}
              </table>
            </td>
          </tr>
          ` : ''}

          <!-- CTA Button -->
          ${data.ctaText && data.ctaUrl ? `
          <tr>
            <td style="padding: 0 40px 40px; text-align: center;">
              <a href="${data.ctaUrl}" style="display: inline-block; padding: 16px 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; border-radius: 50px; font-size: 16px; font-weight: 600; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);">${data.ctaText}</a>
            </td>
          </tr>
          ` : ''}

          <!-- Testimonial -->
          ${data.testimonial ? `
          <tr>
            <td style="padding: 40px; background-color: #f8f9fa; border-top: 1px solid #e0e0e0;">
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="text-align: center;">
                    ${data.testimonial.image ? `<img src="${data.testimonial.image}" alt="${data.testimonial.author}" style="width: 60px; height: 60px; border-radius: 50%; margin-bottom: 15px;">` : ''}
                    <p style="margin: 0 0 15px; color: #333333; font-size: 16px; font-style: italic; line-height: 1.6;">"${data.testimonial.quote}"</p>
                    <p style="margin: 0; color: #667eea; font-size: 14px; font-weight: 600;">${data.testimonial.author}</p>
                    <p style="margin: 5px 0 0; color: #999999; font-size: 13px;">${data.testimonial.role}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ` : ''}

          <!-- Footer -->
          <tr>
            <td style="padding: 30px 40px; text-align: center; background-color: #2d3748; color: #ffffff;">
              ${data.socialLinks ? `
              <div style="margin-bottom: 20px;">
                ${data.socialLinks.facebook ? `<a href="${data.socialLinks.facebook}" style="display: inline-block; margin: 0 10px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733547.png" alt="Facebook" style="width: 24px; height: 24px;"></a>` : ''}
                ${data.socialLinks.twitter ? `<a href="${data.socialLinks.twitter}" style="display: inline-block; margin: 0 10px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733579.png" alt="Twitter" style="width: 24px; height: 24px;"></a>` : ''}
                ${data.socialLinks.instagram ? `<a href="${data.socialLinks.instagram}" style="display: inline-block; margin: 0 10px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733558.png" alt="Instagram" style="width: 24px; height: 24px;"></a>` : ''}
                ${data.socialLinks.linkedin ? `<a href="${data.socialLinks.linkedin}" style="display: inline-block; margin: 0 10px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733561.png" alt="LinkedIn" style="width: 24px; height: 24px;"></a>` : ''}
              </div>
              ` : ''}
              <p style="margin: 0 0 10px; color: rgba(255, 255, 255, 0.8); font-size: 14px;">${data.footerText || `© ${new Date().getFullYear()} ${data.companyName || 'Company'}. All rights reserved.`}</p>
              ${data.unsubscribeUrl ? `<a href="${data.unsubscribeUrl}" style="color: rgba(255, 255, 255, 0.6); font-size: 12px; text-decoration: underline;">Unsubscribe</a>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `,

  minimal: (data: TemplateData) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.companyName || data.subject || 'Email'}</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Georgia', serif; background-color: #ffffff;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 60px 20px;">
        <table role="presentation" style="width: 560px; max-width: 100%; border-collapse: collapse;">

          <!-- Logo -->
          ${data.companyLogo ? `
          <tr>
            <td style="padding-bottom: 40px; text-align: center;">
              <img src="${data.companyLogo}" alt="${data.companyName}" style="max-width: 120px; height: auto;">
            </td>
          </tr>
          ` : ''}

          <!-- Headline -->
          <tr>
            <td style="padding-bottom: 30px; text-align: center;">
              <h1 style="margin: 0; color: #1a1a1a; font-size: 36px; font-weight: 300; letter-spacing: -0.5px; line-height: 1.2;">${data.headline || ''}</h1>
              ${data.subheadline ? `<p style="margin: 20px 0 0; color: #666666; font-size: 18px; line-height: 1.5;">${data.subheadline}</p>` : ''}
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding-bottom: 30px;">
              <div style="height: 1px; background-color: #e0e0e0;"></div>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding-bottom: 40px;">
              <div style="color: #333333; font-size: 16px; line-height: 1.8;">
                ${data.mainContent || '<p>Your message here...</p>'}
              </div>
            </td>
          </tr>

          <!-- CTA -->
          ${data.ctaText && data.ctaUrl ? `
          <tr>
            <td style="padding-bottom: 40px; text-align: center;">
              <a href="${data.ctaUrl}" style="display: inline-block; padding: 14px 35px; background-color: #1a1a1a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 500; letter-spacing: 0.5px; text-transform: uppercase; border-radius: 2px;">${data.ctaText}</a>
            </td>
          </tr>
          ` : ''}

          <!-- Divider -->
          <tr>
            <td style="padding-bottom: 30px;">
              <div style="height: 1px; background-color: #e0e0e0;"></div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="text-align: center;">
              <p style="margin: 0 0 10px; color: #999999; font-size: 13px; line-height: 1.6;">${data.footerText || `© ${new Date().getFullYear()} ${data.companyName || 'Company'}`}</p>
              ${data.unsubscribeUrl ? `<a href="${data.unsubscribeUrl}" style="color: #999999; font-size: 12px; text-decoration: none;">Unsubscribe</a>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `,

  ecommerce: (data: TemplateData) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.companyName || data.subject || 'Email'}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 30px 0;">
        <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff;">

          <!-- Header -->
          <tr>
            <td style="padding: 30px; background-color: #000000; text-align: center;">
              ${data.companyLogo ? `<img src="${data.companyLogo}" alt="${data.companyName}" style="max-width: 160px; height: auto;">` : `<h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: 2px;">${data.companyName || ''}</h1>`}
            </td>
          </tr>

          <!-- Hero Banner -->
          ${data.featureImage ? `
          <tr>
            <td style="padding: 0;">
              <img src="${data.featureImage}" alt="Feature" style="width: 100%; height: auto; display: block;">
            </td>
          </tr>
          ` : ''}

          <!-- Headline -->
          <tr>
            <td style="padding: 40px 30px 20px; text-align: center;">
              <h2 style="margin: 0; color: #000000; font-size: 28px; font-weight: 700; line-height: 1.2;">${data.headline || ''}</h2>
              ${data.subheadline ? `<p style="margin: 15px 0 0; color: #666666; font-size: 16px;">${data.subheadline}</p>` : ''}
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 20px 30px;">
              <div style="color: #333333; font-size: 15px; line-height: 1.7;">
                ${data.mainContent || ''}
              </div>
            </td>
          </tr>

          <!-- Products Table -->
          ${data.features && data.features.length > 0 ? `
          <tr>
            <td style="padding: 20px 30px;">
              <table role="presentation" style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
                <!-- Table Header -->
                <thead>
                  <tr style="background-color: #f9fafb;">
                    <th style="padding: 15px; text-align: left; color: #374151; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #e5e7eb; width: 80px;">Image</th>
                    <th style="padding: 15px; text-align: left; color: #374151; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #e5e7eb;">Product</th>
                    <th style="padding: 15px; text-align: right; color: #374151; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #e5e7eb;">Price</th>
                  </tr>
                </thead>
                <!-- Table Body -->
                <tbody>
                  ${data.features.map((product, idx) => `
                    <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f9fafb'}; border-bottom: 1px solid #e5e7eb;">
                      <td style="padding: 15px;">
                        ${product.icon ? `<img src="${product.icon}" alt="${product.title}" style="width: 70px; height: 70px; border-radius: 8px; object-fit: cover; border: 1px solid #e5e7eb;">` : '<div style="width: 70px; height: 70px; background-color: #e5e7eb; border-radius: 8px;"></div>'}
                      </td>
                      <td style="padding: 15px;">
                        <div>
                          <h3 style="margin: 0 0 5px; color: #111827; font-size: 16px; font-weight: 600;">${product.title}</h3>
                          ${product.subtitle ? `<p style="margin: 0; color: #6b7280; font-size: 13px;">${product.subtitle}</p>` : ''}
                        </div>
                      </td>
                      <td style="padding: 15px; text-align: right;">
                        <span style="color: #059669; font-size: 18px; font-weight: 700;">${product.description}</span>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </td>
          </tr>
          ` : ''}

          <!-- CTA -->
          ${data.ctaText && data.ctaUrl ? `
          <tr>
            <td style="padding: 30px; text-align: center;">
              <a href="${data.ctaUrl}" style="display: inline-block; padding: 16px 50px; background-color: #000000; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; border-radius: 4px;">${data.ctaText}</a>
            </td>
          </tr>
          ` : ''}

          <!-- Footer -->
          <tr>
            <td style="padding: 30px; background-color: #f9fafb; text-align: center; border-top: 1px solid #e5e7eb;">
              ${data.socialLinks ? `
              <div style="margin-bottom: 15px;">
                ${data.socialLinks.facebook ? `<a href="${data.socialLinks.facebook}" style="display: inline-block; margin: 0 8px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733547.png" alt="Facebook" style="width: 20px; height: 20px;"></a>` : ''}
                ${data.socialLinks.instagram ? `<a href="${data.socialLinks.instagram}" style="display: inline-block; margin: 0 8px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733558.png" alt="Instagram" style="width: 20px; height: 20px;"></a>` : ''}
                ${data.socialLinks.twitter ? `<a href="${data.socialLinks.twitter}" style="display: inline-block; margin: 0 8px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733579.png" alt="Twitter" style="width: 20px; height: 20px;"></a>` : ''}
              </div>
              ` : ''}
              <p style="margin: 0 0 5px; color: #666666; font-size: 12px;">${data.footerText || `© ${new Date().getFullYear()} ${data.companyName || 'Company'}. All rights reserved.`}</p>
              ${data.unsubscribeUrl ? `<a href="${data.unsubscribeUrl}" style="color: #999999; font-size: 11px; text-decoration: none;">Unsubscribe</a>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { template, data } = await req.json();

    if (!template || !marketingTemplates[template as keyof typeof marketingTemplates]) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid template",
          availableTemplates: Object.keys(marketingTemplates)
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

    const templateFunction = marketingTemplates[template as keyof typeof marketingTemplates];
    const html = templateFunction(data || {});

    return new Response(
      JSON.stringify({
        success: true,
        html: html,
        template: template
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
    console.error('Template generation error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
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
