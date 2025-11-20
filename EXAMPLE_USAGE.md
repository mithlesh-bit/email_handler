# RAG System - Example Usage & Testing

## 🚀 Quick Start

### 1. Upload Sample Company Data

**Text Upload Example:**
```
Company: TechCorp Industries
Description: TechCorp is a leading provider of enterprise software solutions specializing in cloud infrastructure and DevOps automation.
Products: CloudMaster Pro, DevOps Suite, Security Guardian
Pricing: CloudMaster Pro starts at $499/month, DevOps Suite at $299/month, Security Guardian at $199/month
Features: CloudMaster Pro offers automatic scaling, 99.99% uptime SLA, and global CDN. DevOps Suite includes CI/CD pipelines, container orchestration, and monitoring. Security Guardian provides real-time threat detection and compliance automation.
```

**Expected Result:** 2-3 chunks created, stored with embeddings

---

### 2. Upload Sample CSV

```csv
company,product,description,price,features
Apple Inc,iPhone 15 Pro,Latest flagship smartphone,999,A17 Pro chip|Dynamic Island|Titanium design
Apple Inc,MacBook Pro M3,Professional laptop,1999,M3 chip|18 hour battery|Liquid Retina XDR
Tesla,Model 3,Electric sedan,40000,310 mile range|Autopilot|0-60 in 3.1s
Tesla,Model Y,Electric SUV,47000,330 mile range|Third row seating|Autopilot
Microsoft,Azure Cloud,Enterprise cloud platform,500/month,Global infrastructure|AI services|99.9% SLA
Google,Workspace,Productivity suite,12/user/month,Gmail|Drive|Meet|Docs
Amazon,AWS EC2,Compute cloud service,variable,Scalable compute|100+ instance types
Samsung,Galaxy S24 Ultra,Premium smartphone,1199,200MP camera|S Pen|AI features
```

**Expected Result:** 8 products uploaded, each chunked appropriately

---

## 💬 Example Queries & Expected Answers

### Query 1: Simple Product Question
**Q:** "What is the price of iPhone 15 Pro?"

**Expected Answer:**
```
The iPhone 15 Pro costs $999.
```

**Retrieved Chunks:**
```
1. [Score: 0.89] "Product: iPhone 15 Pro. Price: 999."
2. [Score: 0.72] "Apple Inc. iPhone 15 Pro. Latest flagship smartphone."
```

---

### Query 2: Feature Comparison
**Q:** "Compare the features of Tesla Model 3 and Model Y"

**Expected Answer:**
```
Tesla Model 3 is an electric sedan with 310 mile range, Autopilot, and 0-60 in 3.1s, priced at $40,000.

Tesla Model Y is an electric SUV with 330 mile range, third row seating option, and Autopilot, priced at $47,000.

The main differences are that Model Y has longer range (20 miles more), offers optional third row seating for families, and costs $7,000 more. Model 3 is sportier with faster acceleration.
```

---

### Query 3: Company Information
**Q:** "Tell me about TechCorp Industries"

**Expected Answer:**
```
TechCorp Industries is a leading provider of enterprise software solutions specializing in cloud infrastructure and DevOps automation. They offer three main products: CloudMaster Pro, DevOps Suite, and Security Guardian.
```

---

### Query 4: Pricing Question
**Q:** "What cloud services are available under $500/month?"

**Expected Answer:**
```
Based on the stored information:

1. TechCorp CloudMaster Pro - $499/month
2. Microsoft Azure Cloud - $500/month
3. TechCorp DevOps Suite - $299/month
4. TechCorp Security Guardian - $199/month

The most affordable options are Security Guardian at $199/month and DevOps Suite at $299/month.
```

---

### Query 5: Feature Search
**Q:** "Which products have AI features?"

**Expected Answer:**
```
Products with AI features:
1. Samsung Galaxy S24 Ultra - Has AI features
2. Microsoft Azure Cloud - Offers AI services
3. TechCorp CloudMaster Pro - May include AI-powered features
```

---

### Query 6: No Context Scenario
**Q:** "What is the capital of France?"

**Expected Answer:**
```
No relevant information found in stored knowledge.
```

**Explanation:** RAG system correctly refuses to answer questions outside its knowledge base.

---

## 🧪 Testing Scenarios

### Test 1: Upload → Query Flow
```
1. Upload: "Acme Corp sells SuperWidget for $149.99 with turbo boost feature"
2. Wait 2 seconds for embedding
3. Query: "How much does SuperWidget cost?"
4. Verify: Answer should be "$149.99"
5. Check chunks: Should show the uploaded text with high score (>0.8)
```

---

### Test 2: CSV Bulk Upload
```
1. Prepare CSV with 10 products
2. Upload via CSV tab
3. Verify: Success message shows "10 documents, X chunks"
4. Go to Database tab
5. Verify: All 10 products visible with metadata
6. Query: "List all products from [company name]"
7. Verify: RAG retrieves relevant products
```

---

### Test 3: Multi-Product Comparison
```
1. Upload 3 similar products (e.g., 3 smartphones)
2. Query: "Compare these smartphones"
3. Verify: Answer includes all 3 products
4. Verify: Chunks show all 3 products retrieved
5. Check scores: Should all be >0.7
```

---

### Test 4: Metadata Filtering (Manual)
```
1. Upload product with company="Apple"
2. Upload product with company="Samsung"
3. Query: "Tell me about Apple products"
4. Verify: Retrieved chunks have Apple metadata
5. Verify: Samsung products have lower scores or not retrieved
```

---

### Test 5: Chunking Verification
```
1. Upload long text (>2000 words)
2. Go to Database tab
3. Verify: Multiple chunks created (not just 1)
4. Query about specific detail in text
5. Verify: RAG finds correct chunk, not entire text
```

---

## 📊 Performance Testing

### Latency Test
```javascript
const start = Date.now();

await fetch('/functions/v1/rag-engine', {
  method: 'POST',
  body: JSON.stringify({
    action: 'query',
    query: 'What products cost less than $100?'
  })
});

const elapsed = Date.now() - start;
console.log(`Query took ${elapsed}ms`);

// Expected: 2000-3000ms
// Breakdown:
// - Embedding: 500ms
// - Vector search: 100ms
// - LLM generation: 1500ms
```

---

### Accuracy Test
```javascript
const testCases = [
  {
    upload: "Product X costs $99",
    query: "Price of Product X?",
    expected: "99"
  },
  {
    upload: "Company Y founded in 2020",
    query: "When was Company Y founded?",
    expected: "2020"
  }
];

for (const test of testCases) {
  // Upload
  await uploadText(test.upload);

  // Query
  const result = await query(test.query);

  // Verify
  assert(result.answer.includes(test.expected));
}
```

---

## 🎯 Real-World Use Cases

### Use Case 1: Product Catalog Q&A
**Scenario:** E-commerce company with 1000+ products

**Setup:**
1. Export product catalog to CSV (name, description, price, specs)
2. Upload CSV to RAG system
3. Deploy customer-facing chatbot

**Queries:**
- "Show me laptops under $1000"
- "Which phones have 5G?"
- "Compare iPhone vs Samsung"

**Benefits:**
- Instant answers from product database
- No manual FAQ maintenance
- Always up-to-date with latest products

---

### Use Case 2: Internal Knowledge Base
**Scenario:** Company documentation and policies

**Setup:**
1. Upload company policies, procedures, handbooks
2. Add product documentation
3. Include training materials

**Queries:**
- "What is the vacation policy?"
- "How do I submit expenses?"
- "Who should I contact for IT support?"

**Benefits:**
- 24/7 self-service for employees
- Reduces HR/IT support tickets
- Consistent answers across organization

---

### Use Case 3: Technical Support
**Scenario:** SaaS company with complex product

**Setup:**
1. Upload troubleshooting guides
2. Add API documentation
3. Include known issues database

**Queries:**
- "How to fix error code 500?"
- "API rate limits?"
- "Integration with Slack?"

**Benefits:**
- Faster customer support responses
- Reduced support ticket volume
- Better customer satisfaction

---

## 🔍 Debugging Tips

### Issue: Wrong answers
**Check:**
1. View retrieved chunks - are they relevant?
2. Check chunk scores - should be >0.7
3. Verify embeddings were generated correctly
4. Try rephrasing query

### Issue: "No relevant information"
**Check:**
1. Is data actually uploaded? (Database tab)
2. Is vector index active in MongoDB Atlas?
3. Try simpler, more specific query
4. Check if query matches uploaded content

### Issue: Slow responses
**Check:**
1. MongoDB Atlas region (closer = faster)
2. Vector index size (more docs = slower)
3. LLM rate limits (Claude/Gemini)
4. Network latency

---

## 📈 Optimization Tips

### 1. Better Embeddings
```javascript
// Instead of:
"Product costs $99"

// Use:
"Product: SuperWidget. Company: Acme Corp. Price: $99. Features: Fast, reliable. Category: Electronics. Rating: 4.5 stars."
```

More context = better retrieval!

### 2. Metadata Strategy
```javascript
{
  company: "Acme",
  product: "Widget",
  category: "Electronics",
  price_range: "50-100",
  tags: ["fast", "reliable", "popular"]
}
```

Enables filtered queries!

### 3. Query Expansion
```javascript
// User asks: "cheap phones"
// Expand to: "affordable smartphones under $500 budget-friendly mobile phones"

const expandedQuery = await expandQuery(userQuery);
const results = await ragQuery(expandedQuery);
```

Better recall!

---

## 📝 Sample Test Suite

```javascript
describe('RAG System Tests', () => {

  test('Upload text creates chunks', async () => {
    const result = await ragEngine.upload({
      text: "Test product costs $50",
      metadata: { company: "Test Corp" }
    });

    expect(result.chunksCreated).toBeGreaterThan(0);
  });

  test('Query returns accurate answer', async () => {
    await ragEngine.upload({
      text: "Widget Pro costs $99.99"
    });

    const result = await ragEngine.query("What is the price of Widget Pro?");

    expect(result.answer).toContain("99.99");
    expect(result.chunks.length).toBeGreaterThan(0);
  });

  test('No hallucination when no context', async () => {
    const result = await ragEngine.query("What is quantum physics?");

    expect(result.answer).toContain("No relevant information");
  });

  test('CSV upload handles missing fields', async () => {
    const csv = "company,product\nAcme,Widget\nTest,"; // Missing product

    const result = await csvParser.parse(csv);

    expect(result.missingFields).toBeDefined();
    expect(result.documents.length).toBe(1);
  });
});
```

---

## 🎓 Next Steps

1. **Upload Your Data:**
   - Start with 10-20 sample records
   - Test different query types
   - Refine based on results

2. **Tune Parameters:**
   - Adjust chunk size (300-800 tokens)
   - Change numCandidates (50-150)
   - Experiment with limit (3-10 results)

3. **Monitor Performance:**
   - Track query latency
   - Measure answer accuracy
   - Monitor MongoDB costs

4. **Scale Up:**
   - Add more documents (100s, 1000s)
   - Implement caching
   - Consider MongoDB M10+ tier

---

**Your RAG system is production-ready! 🚀**
