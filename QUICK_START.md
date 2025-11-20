# 🚀 Quick Start Guide - RAG System

## ✅ What You Have

A complete AI-powered system with:
- **NO OpenAI** - Uses Gemini & Claude only
- **MongoDB Atlas** - Vector database for semantic search
- **Smart UI** - Chat on left, tools on right sidebar
- **DOCX Support** - Upload Word documents directly
- **Email Management** - Send and track emails

---

## 📋 5-Minute Setup

### 1. Set Environment Variables

You need to configure these in your Supabase Edge Functions or `.env`:

```bash
# MongoDB (choose ONE option)
MONGODB_API_KEY=your_mongodb_api_key
MONGODB_APP_ID=your_app_id

# OR
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/

# AI APIs
GEMINI_API_KEY=your_gemini_key        # REQUIRED
ANTHROPIC_API_KEY=your_claude_key     # Optional (fallback to Gemini)
```

### 2. Create MongoDB Vector Index

In MongoDB Atlas:
1. Go to Search tab
2. Create new index on `rag_db.knowledge`
3. Name: `vector_index`
4. Paste this JSON:

```json
{
  "mappings": {
    "dynamic": true,
    "fields": {
      "embedding": {
        "type": "knnVector",
        "dimensions": 768,
        "similarity": "cosine"
      }
    }
  }
}
```

5. Wait for status: "Active"

### 3. Test Upload

1. Open your app
2. Right sidebar → RAG System
3. Click "Text" tab
4. Paste: "Apple makes iPhone for $999"
5. Click "Upload & Embed"
6. Should see: "✓ X chunks created!"

---

## 🎯 How to Use

### Upload Data (3 Ways)

**1. Text Upload**
```
Sidebar → RAG System → Text tab
- Add optional company/product name
- Paste text
- Click "Upload & Embed"
```

**2. CSV Upload**
```
Sidebar → RAG System → CSV tab
- Format: company,product,description,price
- Paste CSV data
- Click "Upload CSV"
```

**3. DOCX Upload**
```
Sidebar → RAG System → DOCX tab
- Click "Choose DOCX File"
- Select .docx file
- Auto-extracts and uploads
```

### Ask Questions

Just type in the main chat:
- "What products do we have?"
- "What's the price of iPhone?"
- "Tell me about Apple"

The AI will search MongoDB and answer using stored data.

---

## 🔧 How It Works

```
Your Upload
    ↓
Chunk Text (300-800 tokens)
    ↓
Gemini Embeddings (768 dimensions)
    ↓
Store in MongoDB Atlas
    ↓
Your Question
    ↓
Gemini Embeds Query
    ↓
MongoDB Vector Search
    ↓
Retrieve Top 5 Chunks
    ↓
Claude/Gemini Generates Answer
    ↓
Response with Context
```

---

## 📍 Where to Get API Keys

### Gemini API Key (Required)
1. Go to: https://aistudio.google.com/app/apikey
2. Click "Create API Key"
3. Copy key (starts with `AIzaSy...`)

### Claude API Key (Optional)
1. Go to: https://console.anthropic.com/
2. Sign up / Login
3. Create API Key
4. Copy key (starts with `sk-ant-...`)

### MongoDB API Key
1. MongoDB Atlas → App Services
2. Create app → Enable Data API
3. Generate API Key
4. Copy App ID and API Key

---

## ✅ Verification

### Check MongoDB
```
1. Atlas Dashboard
2. Browse Collections
3. Database: rag_db
4. Collection: knowledge
5. Should see documents with:
   - text
   - embedding (768 numbers)
   - metadata
```

### Check Vector Index
```
1. Atlas Dashboard
2. Search tab
3. Index name: vector_index
4. Status: Active ✅
5. Dimensions: 768
6. Similarity: cosine
```

---

## 🐛 Common Issues

### "MongoDB not configured"
- Set `MONGODB_API_KEY` + `MONGODB_APP_ID`
- OR set `MONGODB_URI`

### "Gemini API key not configured"
- Set `GEMINI_API_KEY`
- Get from https://aistudio.google.com/app/apikey

### "No relevant information found"
- Upload data first!
- Check MongoDB has documents
- Verify vector index is active

### "Vector search failed"
- Check index name is exactly: `vector_index`
- Verify dimensions = 768
- Wait 1-2 minutes if just created
- Check index status is "Active"

---

## 📊 Test Examples

### Test 1: Simple Upload & Query
```
Upload: "Tesla Model 3 costs $40,000 and has 310 mile range"
Query: "What's the price of Model 3?"
Expected: "$40,000"
```

### Test 2: CSV Bulk Upload
```
CSV:
company,product,price
Apple,iPhone 15,999
Samsung,Galaxy S24,899

Query: "Compare iPhone and Galaxy prices"
Expected: Lists both with prices
```

### Test 3: DOCX Upload
```
Upload: company-info.docx
Query: "Summarize our company"
Expected: Answer based on document content
```

---

## 🎨 UI Layout

```
┌─────────────────────────────────┐
│ AI Assistant (Header)      [≡] │
├─────────────────┬───────────────┤
│                 │   Tools       │
│  Main Chat      │ ┌───────────┐ │
│                 │ │📧 Email   │ │
│  Ask questions  │ │   Mgmt    │ │
│  Get answers    │ └───────────┘ │
│                 │ ┌───────────┐ │
│                 │ │🧠 RAG     │ │
│                 │ │   System  │ │
│                 │ │           │ │
│                 │ │ Upload:   │ │
│                 │ │ •Text     │ │
│                 │ │ •CSV      │ │
│                 │ │ •DOCX     │ │
│                 │ └───────────┘ │
└─────────────────┴───────────────┘
```

**Desktop:** Side-by-side
**Mobile:** Toggle sidebar with hamburger menu

---

## 🎯 Next Steps

1. ✅ Upload your company data
2. ✅ Test queries
3. ✅ Check MongoDB for stored embeddings
4. ✅ Verify vector search works
5. ✅ Use email features (optional)

---

## 💡 Pro Tips

1. **Better Results:** Add company/product names when uploading
2. **Bulk Upload:** Use CSV for multiple items at once
3. **Documents:** Upload .docx files directly (no copy-paste!)
4. **Queries:** Be specific - "price of iPhone" vs "tell me about products"
5. **Context:** More data = better answers

---

## 📚 Full Documentation

- `MONGODB_CONFIG.md` - Detailed MongoDB setup
- `RAG_SYSTEM_GUIDE.md` - Complete RAG documentation
- `MONGODB_SETUP.md` - Step-by-step MongoDB guide
- `EXAMPLE_USAGE.md` - Usage examples & testing

---

## ✅ You're Ready!

Your system is configured with:
- ✅ NO OpenAI (pure Gemini/Claude)
- ✅ MongoDB Atlas vector search
- ✅ Clean, responsive UI
- ✅ DOCX document support
- ✅ Email management
- ✅ Production-ready RAG pipeline

**Start uploading data and asking questions!** 🚀
