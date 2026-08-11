import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { Customer } from '../types';
import { getCustomerApi, addFollowUpApi } from '../api/endpoints';
import { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from './Customers';

export default function CustomerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'SALES';

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [note, setNote] = useState('');
  const [followUpAt, setFollowUpAt] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await getCustomerApi(Number(id));
      setCustomer(res.data.data);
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

  async function handleAddFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    try {
      await addFollowUpApi(Number(id), { note, followUpAt: followUpAt || undefined });
      setNote('');
      setFollowUpAt('');
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Layout><div className="empty-state">Loading...</div></Layout>;
  if (error && !customer) return <Layout><div className="error-banner">{error}</div></Layout>;
  if (!customer) return null;

  return (
    <Layout>
      <div className="page-header">
        <h1>{customer.name}</h1>
        <Link to="/customers" className="btn btn-secondary btn-sm">Back to Customers</Link>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px,1fr))' }}>
        <div className="card">
          <div className="text-muted" style={{ fontSize: 12 }}>MOBILE</div>
          <div>{customer.mobile}</div>
        </div>
        <div className="card">
          <div className="text-muted" style={{ fontSize: 12 }}>EMAIL</div>
          <div>{customer.email || '-'}</div>
        </div>
        <div className="card">
          <div className="text-muted" style={{ fontSize: 12 }}>BUSINESS</div>
          <div>{customer.businessName || '-'}</div>
        </div>
        <div className="card">
          <div className="text-muted" style={{ fontSize: 12 }}>GST NUMBER</div>
          <div>{customer.gstNumber || '-'}</div>
        </div>
        <div className="card">
          <div className="text-muted" style={{ fontSize: 12 }}>TYPE</div>
          <div>{customer.customerType}</div>
        </div>
        <div className="card">
          <div className="text-muted" style={{ fontSize: 12 }}>STATUS</div>
          <div><StatusBadge status={customer.status} /></div>
        </div>
      </div>

      {customer.address && (
        <div className="card mt-2">
          <b>Address</b>
          <p style={{ margin: '6px 0 0' }}>{customer.address}</p>
        </div>
      )}

      {customer.notes && (
        <div className="card mt-2">
          <b>Notes</b>
          <p style={{ margin: '6px 0 0' }}>{customer.notes}</p>
        </div>
      )}

      {customer.challans && customer.challans.length > 0 && (
        <div className="card mt-2">
          <b>Sales Challans</b>
          <div className="table-wrap mt-1" style={{ boxShadow: 'none', border: '1px solid var(--color-border)' }}>
            <table>
              <thead><tr><th>Challan #</th><th>Status</th><th>Qty</th><th>Date</th></tr></thead>
              <tbody>
                {customer.challans.map((ch) => (
                  <tr key={ch.id}>
                    <td><Link to={`/challans/${ch.id}`}>{ch.challanNumber}</Link></td>
                    <td><StatusBadge status={ch.status} /></td>
                    <td>{ch.totalQuantity}</td>
                    <td>{new Date(ch.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card mt-2">
        <b>Follow-up Notes</b>

        {canEdit && (
          <form onSubmit={handleAddFollowUp} className="mt-1">
            <div className="form-grid">
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label>Note</label>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was discussed?" />
              </div>
              <div className="form-group">
                <label>Next follow-up date (optional)</label>
                <input type="date" value={followUpAt} onChange={(e) => setFollowUpAt(e.target.value)} />
              </div>
            </div>
            <button className="btn btn-primary btn-sm mt-1" type="submit" disabled={saving || !note.trim()}>
              {saving ? 'Adding...' : 'Add Follow-up'}
            </button>
          </form>
        )}

        <div className="mt-2">
          {(!customer.followUps || customer.followUps.length === 0) && (
            <div className="text-muted" style={{ fontSize: 13 }}>No follow-up notes yet.</div>
          )}
          {customer.followUps?.map((f) => (
            <div key={f.id} style={{ borderLeft: '3px solid var(--color-primary)', paddingLeft: 12, marginBottom: 14 }}>
              <div style={{ fontSize: 13 }}>{f.note}</div>
              <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>
                {f.createdBy?.name || 'User'} • {new Date(f.createdAt).toLocaleString()}
                {f.followUpAt && ` • Next follow-up: ${new Date(f.followUpAt).toLocaleDateString()}`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
