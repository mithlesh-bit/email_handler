import { useState, useEffect } from 'react';
import { Plus, Trash2, Building2, Package, Upload, Loader2, Search } from 'lucide-react';

interface Company {
  id: string;
  name: string;
  description: string;
  industry?: string;
  website?: string;
  created_at: string;
}

interface Product {
  id: string;
  company_id?: string;
  name: string;
  description: string;
  price?: number;
  created_at: string;
  companies?: { name: string };
}

interface KnowledgeManagerProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function KnowledgeManager({ supabaseUrl, supabaseAnonKey }: KnowledgeManagerProps) {
  const [view, setView] = useState<'companies' | 'products'>('companies');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    industry: '',
    website: '',
    company_id: '',
    price: ''
  });

  useEffect(() => {
    if (view === 'companies') {
      fetchCompanies();
    } else {
      fetchProducts();
    }
  }, [view]);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/knowledge-manager`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'list_companies' }),
      });
      const data = await response.json();
      if (data.success) {
        setCompanies(data.companies || []);
      }
    } catch (error) {
      console.error('Failed to fetch companies:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/knowledge-manager`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'list_products' }),
      });
      const data = await response.json();
      if (data.success) {
        setProducts(data.products || []);
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    setLoading(true);
    try {
      const action = view === 'companies' ? 'add_company' : 'add_product';
      const response = await fetch(`${supabaseUrl}/functions/v1/knowledge-manager`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action, data: formData }),
      });
      const data = await response.json();
      if (data.success) {
        setShowAddForm(false);
        setFormData({ name: '', description: '', industry: '', website: '', company_id: '', price: '' });
        if (view === 'companies') {
          fetchCompanies();
        } else {
          fetchProducts();
        }
      }
    } catch (error) {
      console.error('Failed to add:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this item? This will also delete all related embeddings.')) {
      return;
    }

    setLoading(true);
    try {
      const action = view === 'companies' ? 'delete_company' : 'delete_product';
      await fetch(`${supabaseUrl}/functions/v1/knowledge-manager`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action, data: { id } }),
      });
      if (view === 'companies') {
        fetchCompanies();
      } else {
        fetchProducts();
      }
    } catch (error) {
      console.error('Failed to delete:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/knowledge-manager`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'search', query: searchQuery }),
      });
      const data = await response.json();
      if (data.success) {
        setSearchResults(data.results || []);
      }
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-900">
      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <h2 className="text-xl font-bold text-white mb-4">Knowledge Management</h2>

        <div className="flex items-center gap-2 mb-4">
          <div className="flex-1 flex items-center gap-2 bg-gray-700 rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search knowledge base..."
              className="flex-1 bg-transparent text-white text-sm outline-none"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            Search
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('companies')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
              view === 'companies'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            <Building2 className="w-4 h-4 inline mr-2" />
            Companies ({companies.length})
          </button>
          <button
            onClick={() => setView('products')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
              view === 'products'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            <Package className="w-4 h-4 inline mr-2" />
            Products ({products.length})
          </button>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            <Plus className="w-4 h-4 inline mr-1" />
            Add
          </button>
        </div>
      </div>

      {searchResults.length > 0 && (
        <div className="bg-blue-900/30 border-b border-blue-700 p-4">
          <h3 className="text-sm font-semibold text-blue-300 mb-2">Search Results ({searchResults.length})</h3>
          <div className="space-y-2">
            {searchResults.map((result, idx) => (
              <div key={idx} className="bg-gray-800 rounded-lg p-3 text-sm">
                <p className="text-gray-300">{result.content}</p>
                <span className="text-xs text-gray-500 mt-1 inline-block">
                  {result.entity_type} • {result.metadata?.name || 'Unknown'}
                </span>
              </div>
            ))}
          </div>
          <button
            onClick={() => setSearchResults([])}
            className="mt-2 text-xs text-blue-400 hover:text-blue-300"
          >
            Clear results
          </button>
        </div>
      )}

      {showAddForm && (
        <div className="bg-gray-800 border-b border-gray-700 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">
            Add New {view === 'companies' ? 'Company' : 'Product'}
          </h3>
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Name *"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
            <textarea
              placeholder="Description *"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
            {view === 'companies' ? (
              <>
                <input
                  type="text"
                  placeholder="Industry (optional)"
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  placeholder="Website (optional)"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </>
            ) : (
              <>
                <select
                  value={formData.company_id}
                  onChange={(e) => setFormData({ ...formData, company_id: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Company (optional)</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Price (optional)"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </>
            )}
            <div className="flex gap-2">
              <button
                onClick={handleAdd}
                disabled={loading || !formData.name || !formData.description}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded-lg text-sm font-medium transition-colors"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Add'}
              </button>
              <button
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4">
        {loading && !showAddForm ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          </div>
        ) : view === 'companies' ? (
          <div className="space-y-3">
            {companies.map((company) => (
              <div key={company.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-white text-lg">{company.name}</h3>
                    {company.industry && (
                      <span className="inline-block px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded mt-1">
                        {company.industry}
                      </span>
                    )}
                    <p className="text-gray-300 text-sm mt-2">{company.description}</p>
                    {company.website && (
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 text-sm mt-2 inline-block"
                      >
                        {company.website}
                      </a>
                    )}
                  </div>
                  <button
                    onClick={() => handleDelete(company.id)}
                    className="p-2 text-red-400 hover:bg-red-900/30 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {companies.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No companies yet. Click "Add" to create one.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {products.map((product) => (
              <div key={product.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-white text-lg">{product.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      {product.companies && (
                        <span className="inline-block px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">
                          {product.companies.name}
                        </span>
                      )}
                      {product.price && (
                        <span className="inline-block px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">
                          ${product.price}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-300 text-sm mt-2">{product.description}</p>
                  </div>
                  <button
                    onClick={() => handleDelete(product.id)}
                    className="p-2 text-red-400 hover:bg-red-900/30 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {products.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No products yet. Click "Add" to create one.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
