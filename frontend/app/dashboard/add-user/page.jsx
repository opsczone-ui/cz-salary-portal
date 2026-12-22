'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

export default function AddUser() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    full_name: '', designation: '', email: '', mobile_no: '', role: 'hr', password: ''
  });
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://cz-salary-portal.onrender.com';

  const fetchUsers = async () => {
    try {
      const res = await axios.get(`${apiUrl}/api/admin/users`);
      setUsers(res.data.users || []);
    } catch (err) {
      console.error(err);
    }
  };

      useEffect(() => {
    const checkAuth = () => {
      const userData = localStorage.getItem('admin_user');
      const hasCookie = document.cookie.includes('admin_token=');
      if (!userData && !hasCookie) {
        window.location.replace('/');
      }
    };

    const handlePageShow = (e) => {
      if (e.persisted) window.location.reload();
      checkAuth();
    };

    checkAuth();
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('popstate', checkAuth);

    fetchUsers();

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', checkAuth);
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(''); setError('');
    try {
      await axios.post(`${apiUrl}/api/admin/add-user`, formData);
      setMessage('✅ User successfully add ho gaya!');
      setFormData({ full_name: '', designation: '', email: '', mobile_no: '', role: 'hr', password: '' });
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Error aaya');
    }
  };

  const handleDelete = async (user) => {
    const protectedEmail = 'mdscomfortzone@gmail.com';
    if (user.email?.toLowerCase() === protectedEmail.toLowerCase() || user.role === 'super_admin') {
      alert('❌ Ye Super Admin account delete nahi ho sakta!');
      return;
    }

    if (!window.confirm(`Kya aap ${user.full_name} (${user.email}) ko delete karna chahte hain?`)) return;

    try {
      await axios.delete(`${apiUrl}/api/admin/delete-user/${user.id}`);
      setMessage('🗑️ User delete ho gaya!');
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete nahi ho paya');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-lg p-8 border border-gray-200 mb-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-extrabold text-gray-900">Add New User</h1>
          <button onClick={() => router.push('/dashboard')} className="text-blue-600 font-bold hover:underline">← Back</button>
        </div>

        {message && <div className="bg-green-100 text-green-800 font-bold p-3 rounded mb-4">{message}</div>}
        {error && <div className="bg-red-100 text-red-800 font-bold p-3 rounded mb-4">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Full Name</label>
              <input 
                type="text" required 
                value={formData.full_name}
                className="w-full border border-gray-400 rounded-lg px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                onChange={(e) => setFormData({...formData, full_name: e.target.value})} 
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Designation</label>
              <input 
                type="text" required 
                value={formData.designation}
                className="w-full border border-gray-400 rounded-lg px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                onChange={(e) => setFormData({...formData, designation: e.target.value})} 
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Email</label>
              <input 
                type="email" required 
                value={formData.email}
                className="w-full border border-gray-400 rounded-lg px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                onChange={(e) => setFormData({...formData, email: e.target.value})} 
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Mobile</label>
              <input 
                type="text" required 
                value={formData.mobile_no}
                className="w-full border border-gray-400 rounded-lg px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                onChange={(e) => setFormData({...formData, mobile_no: e.target.value})} 
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Role</label>
              <select 
                value={formData.role}
                className="w-full border border-gray-400 rounded-lg px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                onChange={(e) => setFormData({...formData, role: e.target.value})}
              >
                <option value="hr">HR</option>
                <option value="accountant">Accountant</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Password</label>
              <input 
                type="text" required 
                value={formData.password}
                className="w-full border border-gray-400 rounded-lg px-3 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                onChange={(e) => setFormData({...formData, password: e.target.value})} 
              />
            </div>
          </div>
          <button type="submit" className="w-full bg-[#0B2A5B] text-white rounded-lg py-3 font-bold mt-6 hover:bg-blue-900 transition-colors">
            Add User
          </button>
        </form>
      </div>

      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-lg p-8 border border-gray-200">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Existing Users</h2>
        {users.length === 0 ? (
          <p className="text-gray-600">Koi user nahi mila.</p>
        ) : (
          <div className="space-y-3">
            {users.map((user) => {
              const isProtected = user.email?.toLowerCase() === 'mdscomfortzone@gmail.com' || user.role === 'super_admin';
              return (
                <div key={user.id} className="flex justify-between items-center border border-gray-200 p-4 rounded-lg">
                  <div>
                    <p className="font-bold text-gray-900">{user.full_name} <span className="text-xs text-blue-600">({user.role})</span></p>
                    <p className="text-sm text-gray-600">{user.email} • {user.mobile_no}</p>
                  </div>
                  {isProtected ? (
                    <span className="text-xs font-bold text-gray-400 bg-gray-100 px-3 py-1 rounded">Protected</span>
                  ) : (
                    <button
                      onClick={() => handleDelete(user)}
                      className="bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-600"
                    >
                      Delete
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}