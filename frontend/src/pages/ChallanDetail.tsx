import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { SalesChallan } from '../types';
import { getChallanApi, confirmChallanApi, cancelChallanApi } from '../api/endpoints';
import { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from './Customers';

export default function ChallanDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN' || user?.role === 'SALES';
  const canCancel = canManage || user?.role === 'WAREHOUSE';

  const [challan, setChallan] = useState<SalesChallan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await getChallanApi(Number(id));
      setChallan(res.data.data);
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

  async function handleConfirm() {
    setActionLoading(true);
    setError('');
    try {
      await confirmChallanApi(Number(id));
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancel() {
    if (!window.confirm('Are you sure you want to cancel this challan?')) return;
    setActionLoading(true);
    setError('');
    try {
      await cancelChallanApi(Number(id));
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) return <Layout><div className="empty-state">Loading...</div></Layout>;
  if (!challan) return <Layout><div className="error-banner">{error || 'Challan not found'}</div></Layout>;

  const totalValue = challan.items.reduce((sum, i) => sum + Number(i.unitPriceSnap) * i.quantity, 0);

  return (
    <Layout>
      <div className="page-header">
        <h1>{challan.challanNumber}</h1>
        <Link to="/challans" className="btn btn-secondary btn-sm">Back to Challans</Link>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Status</div>
          <div className="stat-value" style={{ fontSize: 18 }}><StatusBadge status={challan.status} /></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Customer</div>
          <div className="stat-value" style={{ fontSize: 18 }}>{challan.customer?.name}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Quantity</div>
          <div className="stat-value">{challan.totalQuantity}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Value</div>
          <div className="stat-value" style={{ fontSize: 18 }}>₹{totalValue.toFixed(2)}</div>
        </div>
      </div>

      {challan.status === 'DRAFT' && (canManage || canCancel) && (
        <div className="flex gap-2 mt-1 mb-2">
          {canManage && (
            <button className="btn btn-success" onClick={handleConfirm} disabled={actionLoading}>
              {actionLoading ? 'Processing...' : 'Confirm Challan (reduces stock)'}
            </button>
          )}
          <button className="btn btn-danger" onClick={handleCancel} disabled={actionLoading}>
            Cancel Challan
          </button>
        </div>
      )}
      {challan.status === 'CONFIRMED' && canCancel && (
        <div className="flex gap-2 mt-1 mb-2">
          <button className="btn btn-danger" onClick={handleCancel} disabled={actionLoading}>
            Cancel Challan (restocks items)
          </button>
        </div>
      )}

      <div className="card">
        <b>Line Items</b>
        <div className="table-wrap mt-1" style={{ boxShadow: 'none', border: '1px solid var(--color-border)' }}>
          <table>
            <thead><tr><th>Product</th><th>SKU</th><th>Unit Price</th><th>Qty</th><th>Line Total</th></tr></thead>
            <tbody>
              {challan.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.productNameSnap}</td>
                  <td>{item.productSkuSnap}</td>
                  <td>₹{Number(item.unitPriceSnap).toFixed(2)}</td>
                  <td>{item.quantity}</td>
                  <td>₹{(Number(item.unitPriceSnap) * item.quantity).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted mt-1" style={{ fontSize: 12 }}>
          Product name, SKU, and price are snapshotted at the time the challan is created, so this record stays
          accurate even if the product is later renamed or repriced.
        </p>
      </div>
    </Layout>
  );
}
