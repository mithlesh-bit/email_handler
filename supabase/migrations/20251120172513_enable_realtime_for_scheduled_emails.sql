/*
  # Enable Realtime for Scheduled Emails

  1. Setup
    - Enables realtime updates for scheduled_emails table
    - Allows UI to update automatically when emails are sent

  2. Purpose
    - No refresh needed to see email status changes
    - Real-time updates when cron sends emails
*/

-- Enable realtime for scheduled_emails table
ALTER PUBLICATION supabase_realtime ADD TABLE scheduled_emails;