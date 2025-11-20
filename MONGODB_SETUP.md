# MongoDB Atlas Setup for RAG System

## Quick Setup Guide

### Step 1: Create MongoDB Atlas Account
1. Go to https://www.mongodb.com/cloud/atlas/register
2. Sign up for free tier (no credit card required)
3. Create a new project

### Step 2: Create Cluster
1. Click "Build a Database"
2. Choose **M0 FREE** tier
3. Select cloud provider & region (closest to you)
4. Name your cluster: `Cluster0`
5. Click "Create"

### Step 3: Configure Network Access
1. Go to "Network Access" in left sidebar
2. Click "Add IP Address"
3. Click "Allow Access from Anywhere" (0.0.0.0/0)
4. Click "Confirm"

### Step 4: Create Database User
1. Go to "Database Access" in left sidebar
2. Click "Add New Database User"
3. Choose "Password" authentication
4. Username: `rag_user`
5. Password: Generate a secure password
6. Database User Privileges: "Atlas Admin"
7. Click "Add User"

### Step 5: Get Connection String
1. Go to "Database" in left sidebar
2. Click "Connect" on your cluster
3. Choose "Drivers"
4. Select "Node.js" and latest version
5. Copy the connection string:
   ```
   mongodb+srv://rag_user:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. Replace `<password>` with your actual password

### Step 6: Create Database and Collection
1. Click "Browse Collections"
2. Click "Add My Own Data"
3. Database name: `rag_db`
4. Collection name: `knowledge`
5. Click "Create"

### Step 7: Create Vector Search Index

**CRITICAL STEP - Required for RAG to work!**

1. Go to your cluster → "Atlas Search" tab
2. Click "Create Search Index"
3. Choose "JSON Editor"
4. Select:
   - Database: `rag_db`
   - Collection: `knowledge`
5. Paste this JSON:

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

6. Index Name: `vector_index`
7. Click "Next" → "Create Search Index"
8. Wait 2-3 minutes for index to build (status: "Active")

### Step 8: Configure Environment Variable

Add to your `.env` file:
```bash
MONGODB_URI=mongodb+srv://rag_user:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/rag_db?retryWrites=true&w=majority
```

### Step 9: Test Connection

Use this test script:
```javascript
// test-mongodb.js
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI;
const client = new MongoClient(uri);

async function test() {
  try {
    await client.connect();
    console.log('✅ Connected to MongoDB!');

    const db = client.db('rag_db');
    const collection = db.collection('knowledge');

    // Insert test document
    await collection.insertOne({
      text: 'Test document',
      embedding: new Array(768).fill(0.1),
      metadata: { type: 'test' }
    });

    console.log('✅ Test document inserted!');

    // Count documents
    const count = await collection.countDocuments();
    console.log(`📊 Total documents: ${count}`);

  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await client.close();
  }
}

test();
```

Run: `node test-mongodb.js`

---

## Vector Index Configuration

### Index Definition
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

### Why These Settings?
- **type: vector** - Enables vector search
- **path: embedding** - Field name where embeddings are stored
- **numDimensions: 768** - Gemini text-embedding-004 produces 768-d vectors
- **similarity: cosine** - Best for text embeddings (measures angle, not magnitude)

### Alternative Similarities
- `cosine` - Text embeddings (recommended)
- `euclidean` - Spatial data
- `dotProduct` - When vectors are normalized

---

## MongoDB Data API (Alternative Method)

If you prefer using Data API instead of connection string:

1. Go to "App Services" in Atlas
2. Create new app
3. Enable "Data API"
4. Generate API key
5. Use these endpoints:

```bash
# Insert document
POST https://data.mongodb-api.com/app/YOUR_APP_ID/endpoint/data/v1/action/insertOne
Headers:
  api-key: YOUR_API_KEY
  Content-Type: application/json
Body:
{
  "dataSource": "Cluster0",
  "database": "rag_db",
  "collection": "knowledge",
  "document": {
    "text": "...",
    "embedding": [...],
    "metadata": {...}
  }
}

# Vector search
POST https://data.mongodb-api.com/app/YOUR_APP_ID/endpoint/data/v1/action/aggregate
Body:
{
  "dataSource": "Cluster0",
  "database": "rag_db",
  "collection": "knowledge",
  "pipeline": [
    {
      "$vectorSearch": {
        "index": "vector_index",
        "path": "embedding",
        "queryVector": [...],
        "numCandidates": 100,
        "limit": 5
      }
    }
  ]
}
```

---

## Verification Checklist

✅ MongoDB Atlas account created
✅ Free tier cluster deployed
✅ Network access configured (0.0.0.0/0)
✅ Database user created
✅ Database `rag_db` created
✅ Collection `knowledge` created
✅ Vector index `vector_index` created (768 dimensions, cosine)
✅ Index status is "Active"
✅ Connection string copied
✅ Environment variable set
✅ Test connection successful

---

## Common Issues

### Issue: "Authentication failed"
**Solution:** Double-check username/password in connection string

### Issue: "IP not whitelisted"
**Solution:** Add 0.0.0.0/0 to Network Access

### Issue: "Index not found"
**Solution:** Wait 2-3 minutes after creating index, refresh page

### Issue: "numDimensions mismatch"
**Solution:** Index must be exactly 768 for Gemini embeddings

### Issue: "Cannot connect from Deno"
**Solution:** Use MongoDB Data API instead of native driver

---

## Production Tips

1. **Security:**
   - Use specific IP addresses instead of 0.0.0.0/0
   - Rotate passwords regularly
   - Use read-only users for queries

2. **Performance:**
   - Create compound indexes for metadata queries
   - Monitor query performance in Atlas
   - Consider M10+ tier for production (auto-scaling)

3. **Monitoring:**
   - Enable Atlas monitoring
   - Set up alerts for connection failures
   - Track index usage statistics

4. **Backup:**
   - Enable continuous backup (paid tiers)
   - Export data regularly
   - Test restore procedures

---

## Cost Estimation

**Free Tier (M0):**
- 512 MB storage
- Shared CPU/RAM
- ~10,000 documents with embeddings
- Perfect for development

**Paid Tiers:**
- M10: $57/month - 10GB storage
- M20: $136/month - 20GB storage
- Vector search available on all tiers

---

## Support Resources

- MongoDB Atlas Docs: https://www.mongodb.com/docs/atlas/
- Vector Search Guide: https://www.mongodb.com/docs/atlas/atlas-vector-search/
- Community Forums: https://www.mongodb.com/community/forums/
- Atlas Support: support@mongodb.com

---

**Setup complete! Your RAG system is ready to use MongoDB Atlas.**
