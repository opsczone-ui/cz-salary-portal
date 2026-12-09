'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

export default function AddUser() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    full_name: '', designation: '', email: '', mobile_no: '', role: 'hr', password: ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Yahan se ': any' hata diya gaya hai
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(''); setError('');
    try {
      await axios.post('http://process.env.NEXT_PUBLIC_API_URL/api/admin/add-user', formData);
      setMessage('✅ User successfully add ho gaya!');
      setFormData({ full_name: '', designation: '', email: '', mobile_no: '', role: 'hr', password: '' });
    } catch (err) {
      // Yahan se bhi ': any' hata diya gaya hai
      setError(err.response?.data?.message || 'Error aaya');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-lg p-8 border border-gray-200">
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
    </div>
  );
}