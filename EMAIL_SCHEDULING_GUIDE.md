# Email Scheduling System

## Overview
The email scheduling feature allows users to schedule emails to be sent at a future date and time. This works for both single and bulk emails, and can be used from both the Chat interface and the Compose form.

## ✅ Features Implemented

### 1. Database
- ✅ `scheduled_emails` table created
- ✅ Stores all scheduled email data (recipients, subject, message, scheduled time, status)
- ✅ Real-time updates via Supabase subscriptions
- ✅ Status tracking: scheduled → sending → sent/failed/cancelled

### 2. Backend Functions

#### `schedule-email`
- Creates a new scheduled email entry
- Validates scheduled time is in the future
- Validates recipients, subject, and message
- Returns confirmation with scheduled timestamp

#### `email-scheduler-worker`
- Processes scheduled emails that are due
- Checks every minute for emails to send (set up cron job)
- Handles both single and bulk emails
- Updates status after sending
- Processes up to 50 emails per run

### 3. Chat Integration
- ✅ AI extracts schedule time from natural language
  - "Send this tomorrow at 8 AM"
  - "Schedule for next Monday 10 AM"
  - "Send in 2 hours"
  - "Tonight at 9 PM"
- ✅ Shows schedule time in email preview
- ✅ Confirms schedule when user says "yes"
- ✅ Works with bulk recipients from Excel

### 4. UI Components

#### Scheduled Emails Viewer (`ScheduledEmails.tsx`)
- View all scheduled emails
- Filter by status (all, scheduled, sent, failed, cancelled)
- Real-time updates
- Cancel scheduled emails before they send
- See full email details
- Shows countdown to send time

#### Email Panel Integration
- New "Scheduled" tab in Email Manager
- Access via Email Manager → Scheduled button
- Beautiful calendar-based UI

## 🚀 How to Use

### Via Chat
```
User: "Send an email to john@example.com about the meeting tomorrow at 9 AM"
AI: Shows preview with scheduled time
User: "yes"
AI: Email scheduled successfully!
```

### Via Chat with Excel Upload
```
1. Upload Excel file with recipients
2. Say: "Schedule this email for Friday 3 PM"
3. Provide subject and message
4. Confirm with "yes"
5. All recipients scheduled for Friday 3 PM
```

### Via Compose (Manual - Requires UI Enhancement)
Currently scheduling via compose requires calling the API directly. To add UI:
1. Add datetime picker to compose form
2. Call `/functions/v1/schedule-email` instead of `/functions/v1/send-email`
3. Pass `scheduled_for` timestamp

## 📋 Setup Required

### 1. Deploy Edge Functions
Deploy these 3 new functions to Supabase:
- `schedule-email`
- `email-scheduler-worker`
- Updated `chat-handler` (with schedule support)
- Updated `ai-orchestrator` (with schedule parsing)

### 2. Set Up Cron Job
The scheduler worker needs to run periodically. Set up a cron job:

**Option A: Supabase Cron (Recommended)**
```sql
-- Run every minute
select cron.schedule(
  'process-scheduled-emails',
  '* * * * *',
  $$
  select
    net.http_post(
      url:='https://YOUR_PROJECT.supabase.co/functions/v1/email-scheduler-worker',
      headers:='{"Content-Type": "application/json", "Authorization": "Bearer YOUR_ANON_KEY"}'::jsonb,
      body:='{}'::jsonb
    ) as request_id;
  $$
);
```

**Option B: External Cron (Alternative)**
Use a service like cron-job.org to hit:
```
POST https://YOUR_PROJECT.supabase.co/functions/v1/email-scheduler-worker
Headers: Authorization: Bearer YOUR_ANON_KEY
```
Every 1-5 minutes.

### 3. Environment Variables
All required env vars are already set:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY`

## 🔍 Viewing Scheduled Emails

1. Open Email Manager
2. Click "Scheduled" tab
3. See all scheduled emails with:
   - Subject
   - Recipients count
   - Scheduled time (with countdown)
   - Status
4. Click any email to see full details
5. Cancel if needed (only works before scheduled time)

## 📊 Status Flow

```
scheduled → sending → sent
              ↓
            failed
              ↓
          cancelled (manual)
```

## 🛡️ Safety Features

- ✅ Validates scheduled time is in the future
- ✅ Cannot schedule emails in the past
- ✅ Can cancel before sending
- ✅ Retry logic for failed sends
- ✅ Error messages stored for debugging
- ✅ Real-time status updates
- ✅ Works independently of existing features

## 🎯 Testing

### Test Schedule via Chat
```
1. Say: "Send email to test@example.com tomorrow at 10 AM"
2. Provide subject: "Test Scheduled Email"
3. Provide message: "This is a test"
4. Confirm with "yes"
5. Check Scheduled tab to verify
6. Wait or manually trigger worker to test sending
```

### Test Cancel
```
1. Schedule an email for tomorrow
2. Go to Scheduled tab
3. Click the email
4. Click "Cancel Scheduled Email"
5. Status changes to "cancelled"
6. Email will not be sent
```

## 🔧 Troubleshooting

### Scheduled Emails Not Sending
- Check if cron job is set up and running
- Verify `email-scheduler-worker` is deployed
- Check function logs in Supabase dashboard
- Ensure scheduled_for time has passed

### AI Not Detecting Schedule Time
- Update `ai-orchestrator` function
- Redeploy with schedule parsing prompt
- Use explicit phrases like "tomorrow at 10 AM"

### Status Not Updating
- Check real-time subscriptions
- Refresh the page
- Check browser console for errors

## 🚀 Future Enhancements

- [ ] Add datetime picker to Compose form UI
- [ ] Recurring scheduled emails
- [ ] Schedule timezone selection
- [ ] Edit scheduled emails before sending
- [ ] Schedule templates
- [ ] Email queue priority
- [ ] Scheduling analytics

## ✅ No Impact on Existing Features

- Inbox: Not affected ✅
- Compose: Works as before (immediate send) ✅
- History: Not affected ✅
- Bulk Upload: Enhanced with scheduling ✅
- Auto-Reply: Not affected ✅
- Chat: Enhanced with scheduling ✅
- RAG/Knowledge: Not affected ✅

Scheduling is purely additive - all existing functionality remains unchanged!
