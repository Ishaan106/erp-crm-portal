import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { Customer, Product, SalesChallan } from '../types';
import { listChallansApi, createChallanApi, listCustomersApi, listProductsApi } from '../api/endpoints';
import { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, Pagination } from './Customers';

interface LineItem {
  productId: number | '';
  quantity: string;
}

export default function Challans() {
  const { user } = useAuth();
  const canCreate = user?.role === 'ADMIN' || user?.role === 'SALES';

  const [challans, setChallans] = useState<SalesChallan[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [items, setItems] = useState<LineItem[]>([{ productId: '', quantity: '' }]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function fetchChallans() {
    setLoading(true);
    setError('');
    try {
      const res = await listChallansApi({ status: statusFilter || undefined, page, limit: 15 });
      setChallans(res.data.data);
      setTotalPages(res.data.pagination.totalPages);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchChallans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter]);

  async function openCreateModal() {
    setFormError('');
    setCustomerId('');
    setItems([{ productId: '', quantity: '' }]);
    setModalOpen(true);
    try {
      const [custRes, prodRes] = await Promise.all([
        listCustomersApi({ limit: 100 }),
        listProductsApi({ limit: 200 }),
      ]);
      setCustomers(custRes.data.data);
      setProducts(prodRes.data.data);
    } catch (err) {
      setFormError(apiErrorMessage(err));
    }
  }

  function updateItem(index: number, field: keyof LineItem, value: string) {
    const next = [...items];
    next[index] = { ...next[index], [field]: field === 'productId' ? Number(value) : value };
    setItems(next);
  }

  function addLine() {
    setItems([...items, { productId: '', quantity: '' }]);
  }

  function removeLine(index: number) {
    setItems(items.filter((_, i) => i !== index));
  }

  async function handleSave(e: React.FormEvent, status: 'DRAFT' | 'CONFIRMED') {
    e.preventDefault();
    setFormError('');

    if (!customerId) {
      setFormError('Please select a customer');
      return;
    }
    const validItems = items.filter((i) => i.productId && Number(i.quantity) > 0);
    if (validItems.length === 0) {
      setFormError('Add at least one product with a quantity greater than 0');
      return;
    }

    setSaving(true);
    try {
      await createChallanApi({
        customerId: Number(customerId),
        items: validItems.map((i) => ({ productId: Number(i.productId), quantity: Number(i.quantity) })),
        status,
      });
      setModalOpen(false);
      fetchChallans();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout>
      <div className="page-header">
        <h1>Sales Challans</h1>
        {canCreate && <button className="btn btn-primary" onClick={openCreateModal}>+ New Challan</button>}
      </div>

      <div className="toolbar">
        <select style={{ maxWidth: 200 }} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Challan #</th><th>Customer</th><th>Total Qty</th><th>Status</th><th>Date</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="empty-state">Loading...</td></tr>
            ) : challans.length === 0 ? (
              <tr><td colSpan={5} className="empty-state">No challans found</td></tr>
            ) : (
              challans.map((ch) => (
                <tr key={ch.id}>
                  <td><Link to={`/challans/${ch.id}`}>{ch.challanNumber}</Link></td>
                  <td>{ch.customer?.name || '-'}</td>
                  <td>{ch.totalQuantity}</td>
                  <td><StatusBadge status={ch.status} /></td>
                  <td>{new Date(ch.createdAt).toLocaleDateString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 700 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>New Sales Challan</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setModalOpen(false)}>Close</button>
            </div>
            {formError && <div className="error-banner">{formError}</div>}
            <form>
              <div className="form-group">
                <label>Customer *</label>
                <select value={customerId} onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : '')}>
                  <option value="">Select customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.mobile})</option>
                  ))}
                </select>
              </div>

              <div className="mt-2">
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-muted)' }}>Products</label>
                {items.map((item, idx) => {
                  const selectedProduct = products.find((p) => p.id === item.productId);
                  return (
                    <div key={idx} className="flex gap-2 items-center mt-1">
                      <select
                        style={{ flex: 2 }}
                        value={item.productId}
                        onChange={(e) => updateItem(idx, 'productId', e.target.value)}
                      >
                        <option value="">Select product</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} (SKU: {p.sku}) — stock: {p.currentStock}</option>
                        ))}
                      </select>
                      <input
                        style={{ flex: 1 }}
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      />
                      {selectedProduct && Number(item.quantity) > selectedProduct.currentStock && (
                        <span className="badge badge-red">Exceeds stock</span>
                      )}
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => removeLine(idx)} disabled={items.length === 1}>
                        Remove
                      </button>
                    </div>
                  );
                })}
                <button type="button" className="btn btn-secondary btn-sm mt-1" onClick={addLine}>+ Add Product Line</button>
              </div>

              <div className="flex gap-2 mt-2">
                <button className="btn btn-secondary" onClick={(e) => handleSave(e, 'DRAFT')} disabled={saving}>
                  {saving ? 'Saving...' : 'Save as Draft'}
                </button>
                <button className="btn btn-primary" onClick={(e) => handleSave(e, 'CONFIRMED')} disabled={saving}>
                  {saving ? 'Saving...' : 'Save & Confirm (reduces stock)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
