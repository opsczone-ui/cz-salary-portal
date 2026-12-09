'use client';
import { useEffect, useState } from 'react';
import axios from 'axios';

export default function Payslips() {
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPayslips = async () => {
      try {
        const res = await axios.get('http://process.env.NEXT_PUBLIC_API_URL/api/admin/payslips');
        setPayslips(res.data.payslips || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPayslips();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">All Payslips</h1>
          <div className="flex gap-2">
            {/* Force reload back to dashboard using <a> tag */}
            <a 
              href="/dashboard" 
              className="bg-gray-200 px-4 py-2 rounded-lg font-bold text-gray-800 hover:bg-gray-300"
            >
              ← Back to Dashboard
            </a>
            {/* Force reload and logout using <a> tag */}
            <a 
              href="/" 
              onClick={(e) => {
                e.preventDefault();
                localStorage.clear();
                document.cookie = "admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
                window.location.href = '/';
              }} 
              className="bg-red-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-red-700"
            >
              Logout
            </a>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-10 text-xl font-bold text-gray-600">Loading...</div>
        ) : payslips.length === 0 ? (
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
                {payslips.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50 text-black font-bold border-b border-gray-200">
                    <td className="p-4">{p.rider_id}</td>
                    <td className="p-4">{p.rider_name}</td>
                    <td className="p-4">{p.month_label}</td>
                    <td className="p-4 text-green-700">AED {p.net_salary_payable}</td>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => window.open(`http://process.env.NEXT_PUBLIC_API_URL/api/rider/payslip/${p.id}/pdf`, '_blank')}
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