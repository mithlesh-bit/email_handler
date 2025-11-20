# ⚡ Quick MongoDB Vector Setup (5 Minutes)

Your system is **already configured** for MongoDB Atlas Vector Search. Just follow these 5 steps:

---

## 🎯 Step 1: Get MongoDB App ID (1 min)

1. Go to https://cloud.mongodb.com
2. Login (user: mithlesh)
3. Click **"App Services"** (left sidebar)
4. Click **"Create a New App"** if you don't have one:
   - Name: `rag-system`
   - Link to: **Cluster0** (your existing cluster!)
5. Copy the **App ID** from the top of the page
   - Looks like: `application-0-xxxxx` or `data-xxxxx`

---

## 🔑 Step 2: Get API Key (1 min)

In the same app:

1. Click **"Authentication"** → **"API Keys"**
2. Click **"Create API Key"**
3. Name: `rag-key`
4. **Copy the key** (shown only once!)

---

## 🔧 Step 3: Enable Data API (30 sec)

1. Click **"Data API"** (left sidebar)
2. Toggle **ON**
3. Click **"Save"**

---

## 🔐 Step 4: Set Permissions (30 sec)

1. Click **"Rules"** (left sidebar)
2. Find or create: `rag_db.knowledge`
3. Enable all permissions:
   - ✅ Read
   - ✅ Write
   - ✅ Insert
   - ✅ Delete
4. Click **"Save"**

---

## 🎯 Step 5: Create Vector Index (2 min)

### **5.1: Go to Atlas Search**

1. Back in MongoDB Atlas main page
2. Click **"Atlas Search"** (left sidebar)
3. Click **"Create Search Index"**

### **5.2: Choose JSON Editor**

1. Select **"JSON Editor"**
2. Click **"Next"**

### **5.3: Configure Index**

**Select database/collection:**
- Database: `rag_db`
- Collection: `knowledge`

**Index Name:** `vector_index`

**Paste this JSON:**

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    }
  ]
}
```

### **5.4: Create**

1. Click **"Next"**
2. Click **"Create Search Index"**
3. Wait 2-3 minutes for status: **"Active"** ✅

---

## 🔐 Step 6: Set Supabase Secrets

### **Get Gemini API Key First:**

1. Go to: https://aistudio.google.com/app/apikey
2. Click **"Create API Key"**
3. Copy the key (starts with `AIzaSy...`)

### **Set All 3 Secrets in Supabase:**

**Option A: Dashboard (Easiest)**

1. https://supabase.com/dashboard
2. Select your project
3. **Settings** → **Edge Functions** → **Secrets**
4. Add these secrets:

```
MONGODB_APP_ID = application-0-xxxxx
MONGODB_API_KEY = your_mongodb_api_key
GEMINI_API_KEY = AIzaSy...
```

**Option B: CLI**

```bash
supabase secrets set MONGODB_APP_ID="application-0-xxxxx"
supabase secrets set MONGODB_API_KEY="your_api_key"
supabase secrets set GEMINI_API_KEY="AIzaSy..."
```

---

## ✅ Step 7: Test It!

### **7.1: Upload Test Data**

1. Open your app
2. Sidebar → **"RAG System"** → **"Text"** tab
3. Paste:
   ```
   Apple iPhone 15 Pro costs $999 with titanium design and A17 Pro chip.
   Samsung Galaxy S24 Ultra is $1199 with 200MP camera and S Pen.
   Google Pixel 8 Pro costs $899 with AI photography features.
   ```
4. Click **"Upload & Embed"**
5. Should see: ✅ **"3 chunks created!"**

### **7.2: Verify in MongoDB**

1. MongoDB Atlas → **"Browse Collections"**
2. Database: `rag_db`
3. Collection: `knowledge`
4. Should see 3 documents with:
   - `text` field
   - `embedding` array (768 numbers)
   - `metadata` object

### **7.3: Query the Data**

1. App → **"Chat"** tab
2. Ask: `"How much does the iPhone cost?"`
3. Should get: **"The iPhone 15 Pro costs $999."**

---

## ✅ Success Checklist

- [ ] MongoDB App created & linked to Cluster0
- [ ] App ID copied: `application-0-xxxxx`
- [ ] API Key generated & copied
- [ ] Data API enabled
- [ ] Permissions set for `rag_db.knowledge`
- [ ] Vector index `vector_index` created (768 dims, cosine)
- [ ] Index status: **Active**
- [ ] Gemini API key obtained
- [ ] All 3 secrets set in Supabase
- [ ] Test upload worked
- [ ] Documents visible in MongoDB
- [ ] Query returns AI answer

---

## 🐛 Common Issues

### "MongoDB App ID not configured"
→ Set `MONGODB_APP_ID` in **Supabase** (not `.env`)

### "Vector search failed"
→ Wait for vector index to become **Active** (2-3 mins)

### "Index not found"
→ Verify index name is exactly `vector_index`

### "Dimension mismatch"
→ Ensure `numDimensions: 768` in vector index

---

## 🎉 You're Done!

Your MongoDB Vector Search is ready:

✅ **768-dimensional embeddings** (Gemini)
✅ **Cosine similarity search**
✅ **Automatic chunking** (500 words)
✅ **AI-powered answers** (Claude/Gemini)
✅ **Production-ready** infrastructure

Upload documents and start querying! 🚀

---

## 📚 What You Built

```
User Query
    ↓
Gemini Embedding (768 dims)
    ↓
MongoDB Vector Search ($vectorSearch)
    ↓
Top 5 Similar Chunks (cosine similarity)
    ↓
Claude/Gemini Answer Generation
    ↓
Accurate AI Response
```

**All running on MongoDB Atlas + Supabase Edge Functions!** ⚡
