# 🔐 How to Set Supabase Edge Function Secrets

## The Issue

You're getting this error:
```
MongoDB insert failed: {"error":"cannot find app using Client App ID 'data-xyz'"}
```

This means the environment variables are NOT set in Supabase Edge Functions yet.

---

## 🎯 Solution: Set Secrets in Supabase

### Method 1: Using Supabase CLI (Recommended)

**Step 1: Install Supabase CLI (if not installed)**
```bash
npm install -g supabase
```

**Step 2: Login to Supabase**
```bash
supabase login
```

**Step 3: Link Your Project**
```bash
supabase link --project-ref your-project-ref
```

**Step 4: Set Secrets**
```bash
# MongoDB App ID (get from MongoDB Atlas)
supabase secrets set MONGODB_APP_ID=application-0-xxxxx

# MongoDB API Key (get from MongoDB Atlas)
supabase secrets set MONGODB_API_KEY=your_mongodb_api_key_here

# Gemini API Key (get from Google AI Studio)
supabase secrets set GEMINI_API_KEY=AIzaSy...

# Optional: Claude API Key
supabase secrets set ANTHROPIC_API_KEY=sk-ant...
```

**Step 5: Verify Secrets**
```bash
supabase secrets list
```

---

### Method 2: Using Supabase Dashboard (Easiest)

**Step 1: Go to Supabase Dashboard**
1. Open https://supabase.com/dashboard
2. Select your project

**Step 2: Navigate to Edge Functions Secrets**
1. Click **"Edge Functions"** in the left sidebar
2. Click on any function (e.g., `rag-engine`)
3. Look for **"Secrets"** or **"Environment Variables"** section
4. OR go to: **Settings** → **Edge Functions** → **Secrets**

**Step 3: Add Each Secret**

Click **"Add Secret"** or **"New Secret"** for each:

| Secret Name | Value | Where to Get It |
|-------------|-------|-----------------|
| `MONGODB_APP_ID` | `application-0-xxxxx` | MongoDB Atlas → App Services → Your App → Top of page |
| `MONGODB_API_KEY` | `your_key_here` | MongoDB Atlas → App Services → Authentication → API Keys |
| `GEMINI_API_KEY` | `AIzaSy...` | https://aistudio.google.com/app/apikey |
| `ANTHROPIC_API_KEY` | `sk-ant...` | https://console.anthropic.com/ (optional) |

**Step 4: Save and Deploy**
- Click **"Save"** or **"Deploy"**
- Edge functions will automatically restart with new secrets

---

## 📋 Getting the Values

### 1. MongoDB App ID

```
Steps:
1. Go to https://cloud.mongodb.com
2. Click "App Services" (left sidebar)
3. Create app OR click existing app
4. Look at TOP of page
5. Copy: "App ID: application-0-xxxxx"
```

**Example App IDs:**
- ✅ `application-0-abcde`
- ✅ `data-abcde`
- ✅ `application-0-fghij`
- ❌ `data-xyz` (this is the default, not real!)

### 2. MongoDB API Key

```
Steps:
1. In your MongoDB app
2. Click "Authentication" (left sidebar)
3. Click "API Keys" tab
4. Click "Create API Key"
5. Name: rag-system-key
6. Copy the key (shown only once!)
```

### 3. Gemini API Key

```
Steps:
1. Go to https://aistudio.google.com/app/apikey
2. Click "Create API Key"
3. Select or create Google Cloud project
4. Copy the key (starts with AIzaSy...)
```

### 4. Claude API Key (Optional)

```
Steps:
1. Go to https://console.anthropic.com/
2. Sign up or login
3. Go to "API Keys"
4. Create key
5. Copy key (starts with sk-ant...)
```

---

## ✅ Verification

After setting secrets, try uploading again:

**Test 1: Check if secrets are set**
```bash
# Using CLI
supabase secrets list

# Should show:
# - MONGODB_APP_ID
# - MONGODB_API_KEY
# - GEMINI_API_KEY
# - ANTHROPIC_API_KEY (if set)
```

**Test 2: Try upload**
1. Go to your app
2. Sidebar → RAG System → Text tab
3. Paste: "Test upload to MongoDB"
4. Click "Upload & Embed"
5. Should see: "✓ X chunks created!" (no more errors!)

**Test 3: Check MongoDB**
1. MongoDB Atlas → Browse Collections
2. Database: `rag_db`
3. Collection: `knowledge`
4. Should see documents with embeddings

---

## 🐛 Troubleshooting

### Error Still Shows "data-xyz"
**Cause:** Secrets not set or edge function not restarted
**Fix:**
1. Double-check secrets are saved in Supabase dashboard
2. Redeploy the edge function
3. Wait 30 seconds for restart
4. Try again

### Error: "unauthorized" or "invalid api key"
**Cause:** Wrong API key or permissions not set
**Fix:**
1. Verify API key is correct (regenerate if needed)
2. In MongoDB Atlas → App Services → Rules
3. Set permissions for `rag_db.knowledge` to allow all operations

### Error: "Failed to generate embeddings"
**Cause:** Wrong Gemini API key
**Fix:**
1. Go to https://aistudio.google.com/app/apikey
2. Verify your key or create new one
3. Make sure Google AI API is enabled in your project

---

## 📍 Where Are Secrets Stored?

Supabase Edge Functions secrets are stored **securely** and:
- ✅ Encrypted at rest
- ✅ Only accessible to your edge functions
- ✅ Not visible in logs
- ✅ Can be updated anytime
- ✅ Apply to all edge functions in your project

---

## 🔄 Updating Secrets

If you need to change a secret later:

**Using CLI:**
```bash
supabase secrets set MONGODB_APP_ID=new-app-id
```

**Using Dashboard:**
1. Go to Edge Functions → Secrets
2. Find the secret
3. Click "Edit" or delete and recreate
4. Save

---

## 📊 Complete Setup Checklist

- [ ] MongoDB Atlas account created
- [ ] App created in App Services
- [ ] Data API enabled
- [ ] API Key generated
- [ ] App ID copied
- [ ] Gemini API key obtained
- [ ] All secrets set in Supabase:
  - [ ] `MONGODB_APP_ID`
  - [ ] `MONGODB_API_KEY`
  - [ ] `GEMINI_API_KEY`
  - [ ] `ANTHROPIC_API_KEY` (optional)
- [ ] Database `rag_db` created
- [ ] Collection `knowledge` created
- [ ] Vector index `vector_index` created
- [ ] Tested upload successfully

---

## 🎯 Quick Command Reference

```bash
# Login to Supabase
supabase login

# Link project
supabase link

# Set secrets
supabase secrets set MONGODB_APP_ID=application-0-xxxxx
supabase secrets set MONGODB_API_KEY=your_key
supabase secrets set GEMINI_API_KEY=AIzaSy...

# List secrets
supabase secrets list

# Delete secret (if needed)
supabase secrets unset SECRET_NAME
```

---

## 💡 Important Notes

1. **Secrets are project-wide** - Apply to all edge functions
2. **Changes take effect immediately** - May need 30s for restart
3. **Never commit secrets** to git or share publicly
4. **Rotate keys regularly** for security
5. **Use `.env.local`** for local development only

---

## 🚀 After Setting Secrets

Once all secrets are set correctly:

1. ✅ Upload text, CSV, or DOCX files
2. ✅ Data gets chunked automatically
3. ✅ Embeddings generated with Gemini
4. ✅ Stored in MongoDB Atlas
5. ✅ Query using natural language
6. ✅ Get accurate AI answers

**No more "data-xyz" errors!** 🎉
