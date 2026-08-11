import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { listCustomersApi, listProductsApi, listChallansApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalCustomers: 0,
    leadCustomers: 0,
    totalProducts: 0,
    lowStockProducts: 0,
    draftChallans: 0,
    confirmedChallans: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const [customersRes, leadsRes, productsRes, lowStockRes, draftRes, confirmedRes] = await Promise.all([
          listCustomersApi({ limit: 1 }),
          listCustomersApi({ limit: 1, status: 'LEAD' }),
          listProductsApi({ limit: 1 }),
          listProductsApi({ limit: 100, lowStock: 'true' }),
          listChallansApi({ limit: 1, status: 'DRAFT' }),
          listChallansApi({ limit: 1, status: 'CONFIRMED' }),
        ]);
        setStats({
          totalCustomers: customersRes.data.pagination.total,
          leadCustomers: leadsRes.data.pagination.total,
          totalProducts: productsRes.data.pagination.total,
          lowStockProducts: lowStockRes.data.data.length,
          draftChallans: draftRes.data.pagination.total,
          confirmedChallans: confirmedRes.data.pagination.total,
        });
      } catch (err) {
        // Non-critical; dashboard just shows zeros on failure
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  return (
    <Layout>
      <div className="page-header">
        <h1>Welcome, {user?.name}</h1>
      </div>

      {loading ? (
        <div className="empty-state">Loading dashboard...</div>
      ) : (
        <div className="stat-grid">
          <StatCard label="Total Customers" value={stats.totalCustomers} />
          <StatCard label="Leads" value={stats.leadCustomers} />
          <StatCard label="Total Products" value={stats.totalProducts} />
          <StatCard label="Low Stock Alerts" value={stats.lowStockProducts} highlight={stats.lowStockProducts > 0} />
          <StatCard label="Draft Challans" value={stats.draftChallans} />
          <StatCard label="Confirmed Challans" value={stats.confirmedChallans} />
        </div>
      )}

      <div className="card mt-2">
        <h3 style={{ marginTop: 0 }}>Quick Guide</h3>
        <ul>
          <li>Use <b>Customers</b> to manage leads and clients, and log follow-up notes.</li>
          <li>Use <b>Products &amp; Stock</b> to manage inventory and record stock movements.</li>
          <li>Use <b>Sales Challans</b> to create orders. Confirming a challan reduces stock automatically.</li>
        </ul>
      </div>
    </Layout>
  );
}

function StatCard({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={highlight ? { color: 'var(--color-danger)' } : undefined}>
        {value}
      </div>
    </div>
  );
}
