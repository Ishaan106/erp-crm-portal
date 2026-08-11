import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { Product } from '../types';
import { listProductsApi, createProductApi, updateProductApi } from '../api/endpoints';
import { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Pagination } from './Customers';

const emptyForm = { name: '', sku: '', category: '', unitPrice: '', currentStock: '0', minStockAlert: '0', location: '' };

export default function Products() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'WAREHOUSE';

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function fetchProducts() {
    setLoading(true);
    setError('');
    try {
      const res = await listProductsApi({ search, page, limit: 15, lowStock: lowStockOnly ? 'true' : undefined });
      setProducts(res.data.data);
      setTotalPages(res.data.pagination.totalPages);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, lowStockOnly]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    fetchProducts();
  }

  function openAddModal() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(p: Product) {
    setEditingId(p.id);
    setForm({
      name: p.name,
      sku: p.sku,
      category: p.category || '',
      unitPrice: String(p.unitPrice),
      currentStock: String(p.currentStock),
      minStockAlert: String(p.minStockAlert),
      location: p.location || '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        ...form,
        unitPrice: Number(form.unitPrice),
        currentStock: Number(form.currentStock),
        minStockAlert: Number(form.minStockAlert),
      };
      if (editingId) {
        // currentStock is not editable directly on update (backend ignores it) -
        // stock changes go through the Stock Movement action on the detail page.
        await updateProductApi(editingId, payload);
      } else {
        await createProductApi(payload);
      }
      setModalOpen(false);
      fetchProducts();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout>
      <div className="page-header">
        <h1>Products &amp; Stock</h1>
        {canEdit && (
          <button className="btn btn-primary" onClick={openAddModal}>+ Add Product</button>
        )}
      </div>

      <form className="toolbar" onSubmit={handleSearchSubmit}>
        <input style={{ maxWidth: 260 }} placeholder="Search name or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="flex items-center gap-2" style={{ fontSize: 13 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={lowStockOnly} onChange={(e) => { setLowStockOnly(e.target.checked); setPage(1); }} />
          Low stock only
        </label>
        <button className="btn btn-secondary" type="submit">Search</button>
      </form>

      {error && <div className="error-banner">{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th><th>SKU</th><th>Category</th><th>Unit Price</th><th>Stock</th><th>Location</th><th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="empty-state">Loading...</td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={7} className="empty-state">No products found</td></tr>
            ) : (
              products.map((p) => {
                const low = p.currentStock <= p.minStockAlert;
                return (
                  <tr key={p.id}>
                    <td><Link to={`/products/${p.id}`}>{p.name}</Link></td>
                    <td>{p.sku}</td>
                    <td>{p.category || '-'}</td>
                    <td>₹{Number(p.unitPrice).toFixed(2)}</td>
                    <td>
                      {p.currentStock}
                      {low && <span className="badge badge-red" style={{ marginLeft: 6 }}>LOW</span>}
                    </td>
                    <td>{p.location || '-'}</td>
                    <td>{canEdit && <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(p)}>Edit</button>}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{editingId ? 'Edit Product' : 'Add Product'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setModalOpen(false)}>Close</button>
            </div>
            {formError && <div className="error-banner">{formError}</div>}
            <form onSubmit={handleSave}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Product Name *</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>SKU / Code *</label>
                  <input required disabled={!!editingId} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Category</label>
                  <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Unit Price *</label>
                  <input required type="number" step="0.01" min="0" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Opening Stock {editingId && '(view only, use Stock Movement to change)'}</label>
                  <input type="number" min="0" disabled={!!editingId} value={form.currentStock} onChange={(e) => setForm({ ...form, currentStock: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Min Stock Alert</label>
                  <input type="number" min="0" value={form.minStockAlert} onChange={(e) => setForm({ ...form, minStockAlert: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Location / Warehouse</label>
                  <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                </div>
              </div>
              <button className="btn btn-primary mt-2" type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
