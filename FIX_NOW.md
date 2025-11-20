# 🚨 FIX THE ERROR NOW - 3 Steps

## Your Error:
```
MongoDB insert failed: {"error":"cannot find app using Client App ID 'data-xyz'"}
```

## Why?
The environment variable `MONGODB_APP_ID` is not set in Supabase. It's using the default fake value `'data-xyz'`.

---

## ⚡ SOLUTION - 3 Simple Steps

### STEP 1: Get Your MongoDB App ID (2 minutes)

1. Open: https://cloud.mongodb.com
2. Login
3. Click **"App Services"** in left sidebar
4. Click **"Create a New App"** (if you don't have one)
   - Name: `rag-system`
   - Link to: Cluster0
   - Click "Create"
5. Look at the **TOP** of the page
6. You'll see: **"App ID: application-0-xxxxx"**
7. **COPY THIS ENTIRE ID**

**Your App ID looks like:**
- `application-0-abcde` ✅
- `data-abcde` ✅
- NOT `data-xyz` ❌

---

### STEP 2: Get Your MongoDB API Key (2 minutes)

While still in MongoDB App Services:

1. Click **"Authentication"** (left sidebar)
2. Click **"API Keys"** tab
3. Click **"Create API Key"**
4. Name: `rag-key`
5. Click **"Generate Key"**
6. **COPY THE KEY** (shown only once!)

---

### STEP 3: Set Secrets in Supabase (1 minute)

**Option A: Using Supabase Dashboard (Easiest)**

1. Go to: https://supabase.com/dashboard
2. Select your project
3. Click **"Project Settings"** (gear icon, bottom left)
4. Click **"Edge Functions"** section
5. Scroll to **"Secrets"** or **"Environment Variables"**
6. Add these secrets:

```
Name: MONGODB_APP_ID
Value: application-0-xxxxx (paste your App ID)

Name: MONGODB_API_KEY
Value: your_api_key (paste your API key)

Name: GEMINI_API_KEY
Value: AIzaSy... (get from https://aistudio.google.com/app/apikey)
```

7. Click **"Save"** or **"Add"** for each
8. Wait 30 seconds for edge functions to restart

---

**Option B: Using Terminal (Alternative)**

```bash
# Install Supabase CLI
npm install -g supabase

# Login
supabase login

# Link your project
supabase link --project-ref your-project-ref

# Set secrets
supabase secrets set MONGODB_APP_ID=application-0-xxxxx
supabase secrets set MONGODB_API_KEY=your_api_key
supabase secrets set GEMINI_API_KEY=AIzaSy...

# Verify
supabase secrets list
```

---

## ✅ TEST IT NOW

1. Open your app
2. Sidebar → RAG System → Text tab
3. Paste: "Apple makes iPhone for $999"
4. Click **"Upload & Embed"**
5. Should see: **"✓ 1 chunks created!"** ✅

No more "data-xyz" error!

---

## 🎯 What You Just Did

Before:
```
MONGODB_APP_ID = 'data-xyz' (fake default) ❌
```

After:
```
MONGODB_APP_ID = 'application-0-xxxxx' (your real App ID) ✅
MONGODB_API_KEY = 'your_real_key' ✅
GEMINI_API_KEY = 'AIzaSy...' ✅
```

---

## 🐛 Still Not Working?

### Check 1: Secrets Actually Set?
```bash
supabase secrets list

# Should show your secrets (values hidden for security)
```

### Check 2: App ID Correct?
Go back to MongoDB Atlas → App Services → Your App
- Verify the App ID at the top matches what you set

### Check 3: API Key Valid?
In MongoDB Atlas → App Services → Authentication → API Keys
- Your key should be listed
- If not, generate a new one

### Check 4: Data API Enabled?
In MongoDB Atlas → App Services → Data API
- Toggle should be ON
- If OFF, turn it ON and save

### Check 5: Permissions Set?
In MongoDB Atlas → App Services → Rules
- Database: `rag_db`
- Collection: `knowledge`
- All permissions should be enabled (read, write, insert, delete)

---

## 📞 Quick Links

- **MongoDB Atlas:** https://cloud.mongodb.com
- **Supabase Dashboard:** https://supabase.com/dashboard
- **Get Gemini Key:** https://aistudio.google.com/app/apikey
- **Get Claude Key (optional):** https://console.anthropic.com/

---

## 🎉 Once It Works

You can then:
- ✅ Upload text, CSV, or DOCX files
- ✅ Ask questions in the chat
- ✅ Get AI-powered answers from your data
- ✅ Build your knowledge base

---

## 💡 Remember

The error happens because:
1. You're using Supabase Edge Functions (Deno runtime)
2. Edge functions need secrets set explicitly in Supabase
3. They don't automatically read from `.env` files
4. You MUST set them via Supabase Dashboard or CLI

**Set the secrets, and you're done!** 🚀
