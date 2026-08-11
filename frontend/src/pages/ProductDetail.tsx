import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { Product } from '../types';
import { getProductApi, addStockMovementApi } from '../api/endpoints';
import { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'WAREHOUSE';

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quantity, setQuantity] = useState('');
  const [movementType, setMovementType] = useState<'IN' | 'OUT'>('IN');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await getProductApi(Number(id));
      setProduct(res.data.data);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleAddMovement(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await addStockMovementApi(Number(id), { quantity: Number(quantity), movementType, reason });
      setQuantity('');
      setReason('');
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Layout><div className="empty-state">Loading...</div></Layout>;
  if (error && !product) return <Layout><div className="error-banner">{error}</div></Layout>;
  if (!product) return null;

  const low = product.currentStock <= product.minStockAlert;

  return (
    <Layout>
      <div className="page-header">
        <h1>{product.name}</h1>
        <Link to="/products" className="btn btn-secondary btn-sm">Back to Products</Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">SKU</div>
          <div className="stat-value" style={{ fontSize: 18 }}>{product.sku}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Current Stock</div>
          <div className="stat-value" style={low ? { color: 'var(--color-danger)' } : undefined}>
            {product.currentStock} {low && <span className="badge badge-red" style={{ verticalAlign: 'middle' }}>LOW</span>}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Unit Price</div>
          <div className="stat-value" style={{ fontSize: 18 }}>₹{Number(product.unitPrice).toFixed(2)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Min Stock Alert</div>
          <div className="stat-value" style={{ fontSize: 18 }}>{product.minStockAlert}</div>
        </div>
      </div>

      {canEdit && (
        <div className="card mt-2">
          <b>Record Stock Movement</b>
          {formError && <div className="error-banner mt-1">{formError}</div>}
          <form onSubmit={handleAddMovement} className="mt-1">
            <div className="form-grid">
              <div className="form-group">
                <label>Movement Type</label>
                <select value={movementType} onChange={(e) => setMovementType(e.target.value as 'IN' | 'OUT')}>
                  <option value="IN">Stock IN</option>
                  <option value="OUT">Stock OUT</option>
                </select>
              </div>
              <div className="form-group">
                <label>Quantity</label>
                <input type="number" min="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Reason</label>
                <input required placeholder="e.g. Purchase order, damage, correction" value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
            </div>
            <button className="btn btn-primary btn-sm mt-1" type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Record Movement'}
            </button>
          </form>
        </div>
      )}

      <div className="card mt-2">
        <b>Stock Movement Log</b>
        <div className="table-wrap mt-1" style={{ boxShadow: 'none', border: '1px solid var(--color-border)' }}>
          <table>
            <thead><tr><th>Type</th><th>Qty</th><th>Reason</th><th>By</th><th>Date</th></tr></thead>
            <tbody>
              {(!product.stockMovements || product.stockMovements.length === 0) && (
                <tr><td colSpan={5} className="empty-state">No movements recorded yet</td></tr>
              )}
              {product.stockMovements?.map((m) => (
                <tr key={m.id}>
                  <td><span className={`badge ${m.movementType === 'IN' ? 'badge-green' : 'badge-red'}`}>{m.movementType}</span></td>
                  <td>{m.quantity}</td>
                  <td>{m.reason}</td>
                  <td>{m.createdBy?.name || '-'}</td>
                  <td>{new Date(m.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
