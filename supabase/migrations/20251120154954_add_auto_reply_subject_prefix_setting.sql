/*
  # Add Auto-Reply Subject Prefix Setting

  1. Changes
    - Add `add_re_prefix` column to `auto_reply_settings` table
    - Default is `true` to maintain existing behavior
    - Allows users to control whether "Re:" is automatically added to reply subjects

  2. Notes
    - This setting gives users control over reply subject formatting
    - Set to `false` to use the original subject without modification
    - Set to `true` for standard email reply behavior (adds "Re:" prefix)
*/

-- Add column to control Re: prefix
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'auto_reply_settings' AND column_name = 'add_re_prefix'
  ) THEN
    ALTER TABLE auto_reply_settings ADD COLUMN add_re_prefix boolean DEFAULT true;
  END IF;
END $$;

-- Update existing row if any
UPDATE auto_reply_settings SET add_re_prefix = true WHERE add_re_prefix IS NULL;