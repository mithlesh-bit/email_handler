# Bulk Email via Chat - User Guide

## How It Works

You can now send bulk emails directly through the chat interface! The system works just like sending regular emails, but automatically detects when you're sending to multiple recipients.

## Step-by-Step Usage

### 1. Upload Your Excel File

In the chat interface, click the **Upload** button (📎 icon) and select your Excel or CSV file.

**File Requirements:**
- Must have an "Email" column
- Optional: "Name" column for personalization
- Optional: Any other columns (Company, Product, etc.) for custom placeholders

**Example Excel Format:**
```
Email                    | Name          | Company
john@example.com        | John Smith    | Acme Corp
jane@example.com        | Jane Doe      | Tech Inc
```

### 2. Chat Responds

The assistant will say something like:
> "Great! I found 25 recipients in your Excel file. What subject and message would you like me to send them?"

### 3. Provide Subject and Message

Type your email content naturally, for example:
> "Send them an email with subject 'Special Offer' and message 'Hi {{name}}, we have a special offer for {{company}}!'"

**Personalization Placeholders:**
- `{{name}}` - Full name
- `{{firstName}}` - First name only
- `{{email}}` - Email address
- `{{anyColumnName}}` - Any column from your Excel file

### 4. Preview & Confirm

The chat will show you a preview:
```
📧 Email Preview:

To: john@example.com, jane@example.com, ... (25 recipients)
Subject: Special Offer
Message:
Hi {{name}}, we have a special offer for {{company}}!

---

Should I send this email? (yes/no)
```

### 5. Send

Type **"yes"** to confirm.

The assistant responds:
> "🚀 Starting bulk email send to 25 recipients...
>
> I'll send them in the background and notify you when complete. You can continue using the chat!"

### 6. Background Sending

- Emails are sent in the background
- You can continue chatting and using the app
- Sends 10 emails at a time with 2-second delays (rate limiting)
- Each email is personalized with the recipient's data

### 7. Completion Notification

When all emails are sent, a **popup notification** appears in the top-right corner:

```
✅ Bulk Emails Complete!
Your campaign finished

Total: 25
Sent: 24
Failed: 1
```

You can close the notification by clicking the X button.

## Features

✨ **Natural Conversation Flow**
- Works exactly like sending regular emails
- No special commands needed
- Just upload and chat!

🎯 **Automatic Detection**
- System automatically detects bulk sends (2+ recipients)
- Switches to background processing
- Shows progress notifications

📧 **Professional Templates**
- Uses the same beautiful HTML templates as regular emails
- Supports Modern, Minimal, and E-commerce styles
- Fully responsive designs

🔄 **Personalization**
- Replace `{{name}}` with recipient's name
- Use `{{firstName}}` for first name only
- Use any column from your Excel: `{{company}}`, `{{product}}`, etc.

⚡ **Background Processing**
- Doesn't block the chat
- Continue working while emails send
- Real-time completion notifications

🛡️ **Rate Limiting**
- Sends 10 emails per batch
- 2-second delays between batches
- Prevents API rate limit issues

## Example Conversations

### Example 1: Simple Bulk Email
```
You: [Upload Excel with 50 emails]
Bot: Great! I found 50 recipients. What should I send them?
You: Send subject "Newsletter" and message "Hi {{name}}, check out our latest news!"
Bot: [Shows preview]
You: yes
Bot: 🚀 Starting bulk email send... I'll notify you when complete!
[Continue chatting...]
[Notification pops up: ✅ 50 emails sent!]
```

### Example 2: With Multiple Columns
```
You: [Upload Excel with Email, Name, Company, Product columns]
Bot: Great! I found 30 recipients. What should I send them?
You: Subject "Product Update" message "Hi {{firstName}}, we've updated {{product}} for {{company}}!"
Bot: [Shows preview with personalization]
You: yes
Bot: 🚀 Sending to 30 recipients in background...
```

## Chat vs Email Panel

You can send bulk emails from both:

**Chat Interface:**
- Natural conversation
- Upload file and chat
- Background processing
- Continue using app while sending

**Email Panel (Bulk Upload button):**
- Direct UI for bulk upload
- See all recipients before sending
- Real-time progress bar
- More visual feedback

Both methods send the exact same emails!

## Tips

1. **Test First**: Send to 1-2 emails first to test your message
2. **Use Placeholders**: Make emails personal with {{name}} and other fields
3. **Check Preview**: Always review the preview before confirming
4. **Template Selection**: The system uses "Modern" template by default for chat
5. **Continue Working**: Don't wait - keep using the app while emails send

## Troubleshooting

**"No recipients found"**
- Check your Excel has an "Email" column (case-insensitive)
- Make sure emails are in the correct format

**"Failed to send some emails"**
- Check the notification for failed count
- Invalid email addresses will fail
- Network issues can cause failures

**Notification doesn't appear**
- Check if emails finished (might be very fast for small lists)
- Refresh the page if needed
- Check browser console for errors

## Technical Details

- Sends 10 emails simultaneously per batch
- 2-second delay between batches
- Uses Resend API for delivery
- Polls for completion every 3 seconds
- Stores session state in Supabase
