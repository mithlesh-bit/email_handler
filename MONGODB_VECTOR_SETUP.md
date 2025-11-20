# 🚀 MongoDB Atlas Vector Search Setup Guide

Your RAG system is **already configured** to use MongoDB's native vector search! This guide shows you how to set up the required vector index.

---

## ✅ What's Already Working

Your `rag-engine` edge function is already using:
- ✅ MongoDB Atlas Data API
- ✅ `$vectorSearch` aggregation pipeline
- ✅ 768-dimension embeddings (Gemini text-embedding-004)
- ✅ Vector similarity scoring

---

## 🎯 What You Need to Set Up

### **Step 1: Set Supabase Secrets**

These environment variables MUST be set in Supabase (not just `.env`):

```bash
MONGODB_APP_ID=application-0-xxxxx  # Your App Services App ID
MONGODB_API_KEY=your_api_key        # Your API Key
GEMINI_API_KEY=AIzaSy...            # Google Gemini API key
```

**How to set them:**

**Option A: Supabase Dashboard**
1. Go to https://supabase.com/dashboard
2. Select your project
3. Click **"Project Settings"** → **"Edge Functions"**
4. Add each secret above

**Option B: Supabase CLI**
```bash
supabase secrets set MONGODB_APP_ID="application-0-xxxxx"
supabase secrets set MONGODB_API_KEY="your_api_key"
supabase secrets set GEMINI_API_KEY="AIzaSy..."
```

---

### **Step 2: Create MongoDB Vector Index**

This is the **critical step** for vector search to work!

#### **2.1: Go to MongoDB Atlas**

1. Open https://cloud.mongodb.com
2. Login with your account (mithlesh)
3. Select your cluster: **Cluster0**

#### **2.2: Navigate to Atlas Search**

1. Click **"Atlas Search"** in the left sidebar
2. Click **"Create Search Index"**
3. Choose **"JSON Editor"**

#### **2.3: Configure the Index**

**Database:** `rag_db`
**Collection:** `knowledge`
**Index Name:** `vector_index`

**Index Definition (paste this JSON):**

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "metadata.type"
    },
    {
      "type": "filter",
      "path": "metadata.source"
    },
    {
      "type": "filter",
      "path": "metadata.company"
    },
    {
      "type": "filter",
      "path": "metadata.product"
    }
  ]
}
```

#### **2.4: Create the Index**

1. Click **"Next"**
2. Review the settings
3. Click **"Create Search Index"**
4. Wait 2-5 minutes for index to build (status will show "Active")

---

## 🔧 MongoDB App Services Configuration

### **Enable Data API**

1. In MongoDB Atlas, click **"App Services"** (left sidebar)
2. Click your app (or create one: `rag-system`)
3. Click **"Data API"** in left sidebar
4. Toggle **ON** the Data API
5. Click **"Save"**

### **Create API Key**

1. Click **"Authentication"** (left sidebar)
2. Click **"API Keys"** tab
3. Click **"Create API Key"**
4. Name: `rag-key`
5. Copy the key (shown only once!)

### **Set Permissions**

1. Click **"Rules"** (left sidebar)
2. Navigate to `rag_db.knowledge` collection
3. Enable all permissions:
   - ✅ Read documents
   - ✅ Write documents
   - ✅ Insert documents
   - ✅ Delete documents
4. Click **"Save"**

---

## 📊 Database Structure

Your MongoDB will store documents like this:

```javascript
{
  "_id": ObjectId("..."),
  "text": "Apple iPhone 15 costs $999 and features...",
  "embedding": [0.123, -0.456, 0.789, ...], // 768 dimensions
  "metadata": {
    "type": "product",
    "source": "manual",
    "company": "Apple",
    "product": "iPhone 15",
    "filename": null,
    "createdAt": "2025-11-19T10:30:00.000Z"
  }
}
```

---

## 🧪 How Vector Search Works

When you query the RAG system:

### **1. Query Gets Embedded**
```
User query: "How much does iPhone cost?"
↓
Gemini embedding: [0.234, -0.567, 0.891, ...] (768 dims)
```

### **2. Vector Search Pipeline**
```javascript
db.knowledge.aggregate([
  {
    $vectorSearch: {
      index: "vector_index",        // Uses your vector index
      path: "embedding",             // Searches embedding field
      queryVector: [0.234, ...],     // Your query embedding
      numCandidates: 100,            // Consider top 100 matches
      limit: 5                       // Return top 5 results
    }
  },
  {
    $project: {
      text: 1,
      metadata: 1,
      score: { $meta: "vectorSearchScore" }  // Similarity score
    }
  }
])
```

### **3. Results Retrieved**
```javascript
[
  {
    text: "Apple iPhone 15 costs $999...",
    score: 0.92,  // High similarity!
    metadata: { product: "iPhone 15" }
  },
  {
    text: "iPhone pricing starts at...",
    score: 0.87,
    metadata: { type: "pricing" }
  }
]
```

### **4. AI Generates Answer**
```
Context: [Top 5 relevant chunks]
↓
Claude/Gemini: "The iPhone 15 costs $999."
```

---

## ✅ Verification Steps

### **Test 1: Upload Text**

1. Open your app
2. Sidebar → **"RAG System"** → **"Text"** tab
3. Paste test data:
   ```
   Apple iPhone 15 Pro costs $999 and features a titanium design with A17 Pro chip.
   Samsung Galaxy S24 Ultra is priced at $1199 with a 200MP camera.
   Google Pixel 8 Pro costs $899 with AI-powered photography.
   ```
4. Click **"Upload & Embed"**
5. Should see: **"✅ 3 chunks created!"**

### **Test 2: Check MongoDB**

1. Go to MongoDB Atlas → **"Browse Collections"**
2. Database: `rag_db`
3. Collection: `knowledge`
4. You should see 3 documents with:
   - ✅ `text` field
   - ✅ `embedding` array (768 numbers)
   - ✅ `metadata` object

### **Test 3: Query the Data**

1. In your app, go to **"Chat"** tab
2. Ask: `"How much does the iPhone cost?"`
3. Click **"Send"**
4. Should get: **"The iPhone 15 Pro costs $999."**
5. Below should show:
   - **Score:** 0.92 (or similar)
   - **Source text:** The relevant chunk

### **Test 4: Verify Vector Search**

Check the edge function logs in Supabase:
- Should NOT see "Vector search failed, using simple search"
- Should see successful vector search results

---

## 🐛 Troubleshooting

### **Error: "MongoDB App ID not configured"**
✅ **Fix:** Set `MONGODB_APP_ID` in Supabase secrets (not `.env`)

### **Error: "Vector search failed"**
✅ **Fix:** Create the `vector_index` in Atlas Search (Step 2)

### **Error: "Index not found"**
✅ **Fix:**
- Verify index name is exactly `vector_index`
- Wait 2-5 minutes for index to become active
- Check index status in Atlas Search UI

### **Error: "Dimension mismatch"**
✅ **Fix:** Ensure vector index has `numDimensions: 768` (matches Gemini)

### **Poor Search Results**
✅ **Fix:**
- Use more descriptive text when uploading
- Increase `numCandidates` in vector search (currently 100)
- Try different similarity metrics (cosine, euclidean, dotProduct)

---

## 🎯 Vector Index Configuration Options

### **Similarity Functions**

| Function | Best For | Formula |
|----------|----------|---------|
| `cosine` | Text, semantic search | 1 - cos(θ) |
| `euclidean` | Spatial data | √Σ(a-b)² |
| `dotProduct` | Normalized vectors | a·b |

**Recommended:** `cosine` (default, works best for text)

### **Index Parameters**

```json
{
  "numDimensions": 768,        // Must match embedding model
  "similarity": "cosine",       // Similarity metric
  "path": "embedding"           // Field containing vectors
}
```

### **Optional Filters**

Add filters to narrow search:

```javascript
{
  $vectorSearch: {
    index: "vector_index",
    queryVector: [...],
    filter: {
      "metadata.company": "Apple",  // Only Apple products
      "metadata.type": "product"    // Only product docs
    }
  }
}
```

---

## 📈 Performance Optimization

### **1. Increase numCandidates**
```javascript
numCandidates: 200  // Check more candidates (slower, more accurate)
```

### **2. Adjust Limit**
```javascript
limit: 10  // Return more results for better context
```

### **3. Use Filters**
```javascript
filter: {
  "metadata.createdAt": { $gte: "2025-01-01" }  // Recent docs only
}
```

### **4. Batch Uploads**
Upload multiple chunks at once instead of one-by-one.

---

## 🔐 Security Best Practices

✅ **Never expose API keys** in client-side code
✅ **Use App Services Data API** (already implemented)
✅ **Set IP whitelist** in MongoDB Atlas (optional)
✅ **Rotate API keys** regularly
✅ **Use read-only keys** for query-only operations

---

## 📚 Additional Resources

- **MongoDB Vector Search Docs:** https://www.mongodb.com/docs/atlas/atlas-vector-search/
- **Atlas Search Indexes:** https://www.mongodb.com/docs/atlas/atlas-search/
- **Gemini Embeddings:** https://ai.google.dev/docs/embeddings_guide
- **Supabase Edge Functions:** https://supabase.com/docs/guides/functions

---

## 🎉 Success Checklist

- [ ] MongoDB App Services app created
- [ ] Data API enabled
- [ ] API Key generated
- [ ] Permissions set for `rag_db.knowledge`
- [ ] Vector index `vector_index` created with 768 dimensions
- [ ] Index status is "Active"
- [ ] Secrets set in Supabase:
  - [ ] `MONGODB_APP_ID`
  - [ ] `MONGODB_API_KEY`
  - [ ] `GEMINI_API_KEY`
- [ ] Test upload successful
- [ ] Documents visible in MongoDB Atlas
- [ ] Vector search returns results
- [ ] Queries return accurate AI answers

---

## 💡 Why MongoDB Vector Search?

✅ **Native integration** - No separate vector database needed
✅ **Scalable** - Handles millions of vectors
✅ **Fast** - Optimized for similarity search
✅ **Filtered search** - Combine vector + metadata filters
✅ **Familiar syntax** - Uses MongoDB aggregation pipeline
✅ **Cost-effective** - Use existing MongoDB cluster

---

## 🚀 You're All Set!

Once you complete the setup:

1. ✅ Upload text, CSV, or DOCX files
2. ✅ Data gets chunked automatically (500 words/chunk)
3. ✅ Gemini generates 768-dim embeddings
4. ✅ Stored in MongoDB Atlas with vector index
5. ✅ Query using natural language
6. ✅ Vector search finds similar chunks
7. ✅ AI generates accurate answers

**Your RAG system is production-ready!** 🎊
