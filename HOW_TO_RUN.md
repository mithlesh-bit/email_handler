# 🚀 How to Run This Project

This is a **React + TypeScript + Vite** email handler application with Supabase backend.

## 📋 Prerequisites

- ✅ Node.js (v22.17.1 or later) - **You have this installed!**
- ✅ npm (v10.9.2 or later) - **You have this installed!**
- Supabase account and project
- MongoDB Atlas account (for RAG features)

---

## 🛠️ Step-by-Step Setup

### Step 1: Install Dependencies

```bash
npm install
```

This will install all required packages from `package.json`.

---

### Step 2: Set Up Environment Variables

Create a `.env` file in the root directory with your Supabase credentials:

```bash
# .env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Where to get these values:**
1. Go to https://supabase.com/dashboard
2. Select your project
3. Go to **Settings** → **API**
4. Copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon/public key** → `VITE_SUPABASE_ANON_KEY`

---

### Step 3: Run the Development Server

```bash
npm run dev
```

This will start the Vite development server, usually at:
- **Local:** http://localhost:5173
- **Network:** Your local IP address

The app will automatically open in your browser!

---

## 📝 Available Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linter
npm run lint

# Type check (no emit)
npm run typecheck
```

---

## 🔧 Additional Setup (Optional)

### MongoDB Setup (for RAG features)

If you want to use the RAG (Retrieval Augmented Generation) features:

1. Follow `MONGODB_SETUP.md` or `QUICK_MONGODB_SETUP.md`
2. Set up MongoDB Atlas vector database
3. Configure Supabase Edge Function secrets (see `SET_SUPABASE_SECRETS.md`)

### Supabase Edge Functions Setup

The project uses Supabase Edge Functions. You'll need to:

1. Deploy the functions from `supabase/functions/` directory
2. Set up secrets in Supabase (see `SET_SUPABASE_SECRETS.md`)

**Required secrets:**
- `MONGODB_APP_ID`
- `MONGODB_API_KEY`
- `GEMINI_API_KEY`
- `ANTHROPIC_API_KEY` (optional)

---

## 🎯 Quick Start (Minimal)

If you just want to run the frontend locally:

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env` file:**
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

3. **Run the app:**
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   Navigate to http://localhost:5173

---

## 🐛 Troubleshooting

### "Module not found" errors
- Run `npm install` again
- Delete `node_modules` and `package-lock.json`, then run `npm install`

### "VITE_SUPABASE_URL is not defined"
- Make sure you created a `.env` file in the root directory
- Check that variable names start with `VITE_`
- Restart the dev server after creating `.env`

### Port already in use
- Vite will try to use port 5173
- If busy, it will automatically try the next available port
- Check terminal output for the actual URL

### Build errors
- Run `npm run typecheck` to check for TypeScript errors
- Run `npm run lint` to check for code issues

---

## 📚 More Documentation

- `QUICK_START.md` - Quick start guide for RAG system
- `SET_SUPABASE_SECRETS.md` - How to configure Supabase secrets
- `MONGODB_SETUP.md` - MongoDB Atlas setup
- `EMAIL_SCHEDULING_GUIDE.md` - Email scheduling features
- `RAG_SYSTEM_GUIDE.md` - RAG system documentation

---

## ✅ You're Ready!

Once you've:
1. ✅ Installed dependencies (`npm install`)
2. ✅ Created `.env` file with Supabase credentials
3. ✅ Run `npm run dev`

Your app should be running at http://localhost:5173 🎉

