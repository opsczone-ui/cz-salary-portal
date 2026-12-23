'use client';
import { useEffect, useState } from 'react';
import axios from 'axios';

export default function Payslips() {
  const [payslips, setPayslips] = useState([]);
  const [filteredPayslips, setFilteredPayslips] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const handleLogout = () => {
    localStorage.clear();
    document.cookie = "admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    window.location.replace('/');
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

    const fetchPayslips = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        const res = await axios.get(`${apiUrl}/api/admin/download-history`);
        setPayslips(res.data.history || []);
        setFilteredPayslips(res.data.history || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPayslips();

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', checkAuth);
    };
  }, []);

  // Search Bar Logic
  const handleSearch = (e) => {
    const value = e.target.value.toLowerCase();
    setSearch(value);
    const filtered = payslips.filter((p) => 
      p.rider_name.toLowerCase().includes(value) || 
      p.rider_id.toLowerCase().includes(value)
    );
    setFilteredPayslips(filtered);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">All Payslips</h1>
          <div className="flex gap-2">
            <a href="/dashboard" className="bg-gray-200 px-4 py-2 rounded-lg font-bold text-gray-800 hover:bg-gray-300">← Back to Dashboard</a>
            <button onClick={handleLogout} className="bg-red-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-red-700">Logout</button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-4">
          <input 
            type="text" 
            placeholder="Search by Rider ID or Name..." 
            value={search}
            onChange={handleSearch}
            className="w-full md:w-1/3 border border-gray-400 rounded-lg px-4 py-2 text-black font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {loading ? (
          <div className="text-center py-10 text-xl font-bold text-gray-600">Loading...</div>
        ) : filteredPayslips.length === 0 ? (
          <div className="text-center py-10 text-lg font-semibold text-gray-700">Abhi koi data nahi hai. Pehle Excel upload karein.</div>
        ) : (
          <div className="bg-white shadow-lg rounded-xl overflow-hidden border border-gray-300">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-200 text-gray-900 font-bold border-b-2 border-gray-300">
                  <th className="p-4">Rider ID</th>
                  <th className="p-4">Rider Name</th>
                  <th className="p-4">Month</th>
                  <th className="p-4">Net Salary</th>
                  <th className="p-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayslips.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50 text-black font-bold border-b border-gray-200">
                    <td className="p-4">{p.rider_id}</td>
                    <td className="p-4">{p.rider_name}</td>
                    <td className="p-4">{p.month_label}</td>
                    <td className="p-4 text-green-700">AED {p.net_salary_payable}</td>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => {
                          const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
                          window.open(`${apiUrl}/api/rider/payslip/${p.id}/pdf`, '_blank');
                        }}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-700"
                      >
                        Download PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}