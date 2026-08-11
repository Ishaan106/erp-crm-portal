import React, { useState } from 'react';
import Layout from '../components/Layout';
import { registerUserApi } from '../api/endpoints';
import { apiErrorMessage } from '../api/client';

const emptyForm = { name: '', email: '', password: '', role: 'SALES' };

export default function Users() {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await registerUserApi(form);
      setSuccess(`User '${form.name}' (${form.role}) created successfully.`);
      setForm(emptyForm);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout>
      <div className="page-header">
        <h1>User Management</h1>
      </div>

      <div className="card" style={{ maxWidth: 480 }}>
        <b>Create New Employee Account</b>
        {error && <div className="error-banner mt-1">{error}</div>}
        {success && <div className="success-banner mt-1">{success}</div>}

        <form onSubmit={handleSubmit} className="mt-1">
          <div className="form-group mb-1">
            <label>Full Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="form-group mb-1">
            <label>Email</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="form-group mb-1">
            <label>Temporary Password</label>
            <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="form-group mb-1">
            <label>Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="ADMIN">Admin</option>
              <option value="SALES">Sales</option>
              <option value="WAREHOUSE">Warehouse</option>
              <option value="ACCOUNTS">Accounts</option>
            </select>
          </div>
          <button className="btn btn-primary mt-1" type="submit" disabled={saving}>
            {saving ? 'Creating...' : 'Create User'}
          </button>
        </form>
      </div>
    </Layout>
  );
}
