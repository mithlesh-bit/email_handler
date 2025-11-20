# MongoDB Atlas Configuration Guide

## 🎯 Quick Setup (5 minutes)

Your RAG system uses:
- ✅ **Gemini** for embeddings (NO OpenAI)
- ✅ **MongoDB Atlas** for vector storage
- ✅ **Claude/Gemini** for answer generation

---

## 📋 Required Environment Variables

Add these to your `.env` file or Supabase Edge Function secrets:

```bash
# Required - MongoDB Connection
MONGODB_API_KEY=your_mongodb_data_api_key_here
MONGODB_APP_ID=your_app_id_here

# OR use connection string (alternative)
MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/

# Required - AI APIs
GEMINI_API_KEY=your_gemini_api_key_here

# Optional - For better answers (falls back to Gemini)
ANTHROPIC_API_KEY=your_claude_api_key_here
```

---

## 🔧 Step 1: MongoDB Atlas Data API Setup

### Option A: Using Data API (Recommended for Deno/Edge Functions)

1. **Login to MongoDB Atlas**
   - Go to https://cloud.mongodb.com
   - Login to your account

2. **Create/Select App Services**
   - Click "App Services" in left sidebar
   - Click "Create a New App" or select existing app
   - Name it: `rag-system`

3. **Enable Data API**
   - In your app, go to "Data API" tab
   - Click "Enable the Data API"
   - Copy your **App ID** (looks like `data-abc123`)
   - Save this as `MONGODB_APP_ID`

4. **Create API Key**
   - Go to "Authentication" → "API Keys"
   - Click "Create API Key"
   - Name: `rag-system-key`
   - Click "Generate Key"
   - Copy the key immediately (won't be shown again!)
   - Save this as `MONGODB_API_KEY`

5. **Set Permissions**
   - Go to "Rules" tab
   - Database: `rag_db`
   - Collection: `knowledge`
   - Set permissions:
     ```json
     {
       \"read\": true,
       \"write\": true,
       \"insert\": true,
       \"delete\": true
     }
     ```

---

### Option B: Using Connection String (Alternative)

1. **Get Connection String**
   - Go to MongoDB Atlas Dashboard
   - Click "Connect" on your cluster
   - Choose "Drivers"
   - Copy connection string
   - Replace `<password>` with your actual password

2. **Set Environment Variable**
   ```bash
   MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/rag_db
   ```

---

## 🗄️ Step 2: Create Database & Collection

1. **Create Database**
   - In Atlas, click "Browse Collections"
   - Click "Add My Own Data"
   - Database name: `rag_db`
   - Collection name: `knowledge`
   - Click "Create"

---

## 🔍 Step 3: Create Vector Search Index (CRITICAL!)

This is **required** for vector search to work!

1. **Navigate to Search**
   - In Atlas, go to your cluster
   - Click "Search" tab
   - Click "Create Search Index"

2. **Choose JSON Editor**
   - Select "JSON Editor"
   - Click "Next"

3. **Select Database/Collection**
   - Database: `rag_db`
   - Collection: `knowledge`

4. **Paste Index Definition**
   ```json
   {
     \"mappings\": {
       \"dynamic\": true,
       \"fields\": {
         \"embedding\": {
           \"type\": \"knnVector\",
           \"dimensions\": 768,
           \"similarity\": \"cosine\"
         }
       }
     }
   }
   ```

5. **Name the Index**
   - Index Name: `vector_index`
   - Click "Create Search Index"

6. **Wait for Index to Build**
   - Status will change from "Building" → "Active"
   - Usually takes 1-2 minutes
   - Refresh page to check status

---

## 🤖 Step 4: Get Gemini API Key

1. **Go to Google AI Studio**
   - Visit: https://makersuite.google.com/app/apikey
   - Or: https://aistudio.google.com/app/apikey

2. **Create API Key**
   - Click "Create API Key"
   - Select or create a Google Cloud project
   - Copy the API key

3. **Set Environment Variable**
   ```bash
   GEMINI_API_KEY=AIzaSy...
   ```

---

## 🎭 Step 5: Get Claude API Key (Optional)

1. **Go to Anthropic Console**
   - Visit: https://console.anthropic.com/
   - Sign up or login

2. **Create API Key**
   - Go to "API Keys"
   - Click "Create Key"
   - Copy the key

3. **Set Environment Variable**
   ```bash
   ANTHROPIC_API_KEY=sk-ant-...
   ```

---

## ✅ Verification Checklist

Before using the RAG system, verify:

- [ ] MongoDB Atlas cluster created
- [ ] Database `rag_db` exists
- [ ] Collection `knowledge` exists
- [ ] Vector index `vector_index` created (768 dimensions, cosine)
- [ ] Index status is "Active"
- [ ] Data API enabled (if using API method)
- [ ] API key generated and saved
- [ ] Environment variables set:
  - [ ] `MONGODB_API_KEY` or `MONGODB_URI`
  - [ ] `MONGODB_APP_ID` (if using Data API)
  - [ ] `GEMINI_API_KEY`
  - [ ] `ANTHROPIC_API_KEY` (optional)

---

## 🧪 Test Your Configuration

### Test 1: Upload Text

In the RAG System sidebar:

1. Click "Text" tab
2. Paste: "Apple Inc manufactures the iPhone 15 Pro for $999"
3. Click "Upload & Embed"
4. Expected: "✓ X chunks created!"

### Test 2: Check MongoDB

1. Go to MongoDB Atlas
2. Browse Collections → `rag_db` → `knowledge`
3. You should see documents with:
   - `text` field
   - `embedding` field (array of 768 numbers)
   - `metadata` field

### Test 3: Query

In your chat:

1. Ask: "What is the price of iPhone 15 Pro?"
2. Expected answer: "The iPhone 15 Pro costs $999"
3. If vector search works, answer will be accurate
4. If vector search fails, will return recent documents

---

## 🔍 Troubleshooting

### Error: "MongoDB not configured"

**Solution:**
- Set either `MONGODB_API_KEY` + `MONGODB_APP_ID`
- OR set `MONGODB_URI`

### Error: "Gemini API key not configured"

**Solution:**
- Set `GEMINI_API_KEY` environment variable
- Get key from https://aistudio.google.com/app/apikey

### Error: "Failed to generate embeddings"

**Possible causes:**
1. Invalid Gemini API key
2. Gemini API quota exceeded
3. Network issues

**Solution:**
- Check API key is correct
- Check Google Cloud project has Generative AI API enabled
- Try again in a few minutes

### Error: "Vector search failed, using simple search"

**Possible causes:**
1. Vector index not created
2. Index name is wrong (must be `vector_index`)
3. Index dimensions wrong (must be 768)
4. Index not active yet

**Solution:**
1. Go to Atlas → Search tab
2. Check index exists and is "Active"
3. Verify dimensions = 768, similarity = cosine
4. Wait 1-2 minutes if just created

### Documents inserted but queries fail

**Check:**
1. Is vector index active?
2. Run in MongoDB shell:
   ```javascript
   db.knowledge.findOne()
   ```
3. Verify `embedding` field exists and has 768 numbers
4. Check index definition matches collection structure

---

## 📊 MongoDB Atlas Free Tier Limits

**M0 Free Tier:**
- Storage: 512 MB
- RAM: Shared
- vCPU: Shared
- Documents: ~10,000 with embeddings
- Perfect for development & testing

**When to Upgrade:**
- Storage > 512 MB
- Need dedicated resources
- Production workloads
- Higher throughput needed

**Next Tier (M10):**
- $57/month
- 10 GB storage
- 2 GB RAM
- Dedicated cluster

---

## 🎯 Expected API Costs

### Gemini API (Free Tier)
- 60 requests/minute
- 1500 requests/day (free)
- After free tier: Very affordable

### Claude API (Pay-as-you-go)
- ~$0.003 per 1K input tokens
- ~$0.015 per 1K output tokens
- Optional (Gemini fallback available)

### MongoDB Atlas
- Free tier: $0
- M10: $57/month
- M20: $136/month

---

## 🚀 You're Ready!

Once you've completed the setup:

1. ✅ Upload company/product data
2. ✅ Documents are chunked automatically
3. ✅ Embeddings generated with Gemini (768d)
4. ✅ Stored in MongoDB with vector index
5. ✅ Query using natural language
6. ✅ Semantic search finds relevant chunks
7. ✅ Claude/Gemini generates accurate answers

**No OpenAI required!** 🎉

---

## 📞 Support

- MongoDB Atlas: https://www.mongodb.com/docs/atlas/
- Gemini API: https://ai.google.dev/docs
- Claude API: https://docs.anthropic.com/

---

## 🔐 Security Tips

1. **Never commit API keys** to version control
2. **Use environment variables** for all secrets
3. **Rotate keys** regularly
4. **Set MongoDB IP allowlist** (or use 0.0.0.0/0 for development)
5. **Monitor usage** in respective dashboards
