'use client';
import { useEffect, useState } from 'react';
import axios from 'axios';
import confetti from 'canvas-confetti';

export default function RiderDashboard() {
  const [rider, setRider] = useState(null);
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchMonth, setSearchMonth] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState("");

  // Logout function
  const handleLogout = () => {
  localStorage.clear();
  window.location.replace('/rider');
};

    useEffect(() => {
    const checkAuth = () => {
      const riderInfo = localStorage.getItem('rider');
      if (!riderInfo) {
        window.location.replace('/rider');
      }
    };

    // Back button / browser cache se page khulne par check karega
    window.addEventListener('pageshow', checkAuth);
    window.addEventListener('popstate', checkAuth);

    const riderInfo = localStorage.getItem('rider');
    if (!riderInfo) {
      window.location.replace('/rider');
      return;
    }
    const parsedRider = JSON.parse(riderInfo);
    setRider(parsedRider);

    const fetchPayslips = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://cz-salary-portal.onrender.com';
        const res = await axios.get(`${apiUrl}/api/rider/payslips/${parsedRider.rider_id}`, { timeout: 20000 });
        
        const fetchedPayslips = res.data.payslips || [];
        setPayslips(fetchedPayslips);

        // Celebration Logic (350+ Deliveries)
        const hasHighDeliveries = fetchedPayslips.some(p => Number(p.completed_deliveries) >= 350);
        if (hasHighDeliveries) {
          const duration = 10 * 1000;
          const animationEnd = Date.now() + duration;
          const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 50 };

          const interval = setInterval(function() {
            const timeLeft = animationEnd - Date.now();
            if (timeLeft <= 0) return clearInterval(interval);
            const particleCount = 50 * (timeLeft / duration);
            confetti({ ...defaults, particleCount, origin: { x: Math.random(), y: Math.random() - 0.2 } });
          }, 250);
        }
      } catch (err) {
        console.error(err);

        // ✅ 403 Account Inactive check
        if (err.response && err.response.status === 403) {
          setPayslips([]);
          alert(err.response.data?.message || 'Aapka account active nahi hai.');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchPayslips();

    return () => {
      window.removeEventListener('pageshow', checkAuth);
      window.removeEventListener('popstate', checkAuth);
    };
  }, []);

  if (loading) return <div className="min-h-screen bg-gray-100 flex items-center justify-center text-xl font-bold">Loading Dashboard...</div>;
  if (!rider) return null;

  // ✅ Filtered Payslips (Month + Year + Search)
  const filteredPayslips = payslips.filter((p) => {
    const label = p.month_label || "";
    const [, year] = label.split("-");

    // Month Dropdown match
    if (selectedMonth && label !== selectedMonth) return false;

    // Year Dropdown match
    if (selectedYear && year !== selectedYear) return false;

    // Search Box match (month_label ya year dono se match ho)
    if (searchMonth) {
      const q = searchMonth.toLowerCase();
      if (!label.toLowerCase().includes(q)) return false;
    }

    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-green-700 text-white p-4 shadow-lg">
        <div className="flex justify-between items-center w-full relative max-w-6xl mx-auto">
          
          {/* Left Side: Rider Photo & Info */}
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-full bg-green-500 border-2 border-white flex items-center justify-center overflow-hidden shadow-md">
              {rider.photo ? (
                <img src={rider.photo} alt="Rider" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xl font-bold">{rider.name ? rider.name.charAt(0) : 'R'}</span>
              )}
            </div>
            <div className="max-w-[220px] md:max-w-[300px]">
              <h1 className="font-bold text-sm md:text-base leading-tight break-words">
                {rider.name}
              </h1>
              <p className="text-xs text-green-200 mt-0.5">Rider ID: {rider.rider_id}</p>
            </div>
          </div>

          {/* Center: Owner Name */}
          <div className="text-center hidden md:block mr-4">
            <p className="text-xs text-yellow-300 font-semibold uppercase tracking-widest">System Owner</p>
            <span className="text-lg font-extrabold text-white tracking-wide">
              M D SHAKEEL
            </span>
          </div>

          {/* Right Side: Logout Button */}
          <div>
            <button onClick={handleLogout} className="bg-red-500 hover:bg-red-600 px-5 py-2 rounded-lg text-sm font-bold shadow-md transition duration-200">
              Logout
            </button>
          </div>

        </div>
      </nav>

      <div className="p-6 max-w-4xl mx-auto">
        {/* Celebration Trophy Banner */}
        {payslips.some(p => Number(p.completed_deliveries) >= 350) && (
          <div className="bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 p-6 rounded-2xl shadow-xl mb-6 text-center transform hover:scale-105 transition duration-300">
            <div className="text-6xl mb-2">🏆</div>
            <h2 className="text-3xl font-extrabold text-white drop-shadow-md">
              Performance Excellent!
            </h2>
            <p className="text-white font-bold text-lg mt-1">
              Mubarak ho! Aapne 350+ Deliveries Complete Kar Li Hain!
            </p>
            <p className="text-yellow-100 text-sm mt-2">Keep up the great work! 🎉</p>
          </div>
        )}

        {/* Search Box + Month + Year Dropdown */}
        <div className="flex flex-wrap gap-4 mb-6">
          <input
            type="text"
            placeholder="Search by Month or Year (e.g. Aug-26 or 26)"
            value={searchMonth}
            onChange={(e) => setSearchMonth(e.target.value)}
            className="flex-1 min-w-[200px] p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500"
          />

          {/* Month Dropdown */}
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="">All Months</option>
            {[...new Set(payslips.map(p => p.month_label))].map(month => (
              <option key={month} value={month}>{month}</option>
            ))}
          </select>

          {/* Year Dropdown */}
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="">All Years</option>
            {[...new Set(payslips.map(p => p.month_label?.split("-")[1]).filter(Boolean))].map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>

        <h2 className="text-xl font-bold text-gray-900 mb-4">Your Payslips</h2>
        
        {filteredPayslips.length === 0 ? (
          <p className="text-gray-600 font-semibold">Abhi koi payslip available nahi hai.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPayslips.map((p) => (
              <div key={p.id} className="bg-white p-5 rounded-xl shadow border border-gray-200 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-lg text-gray-900">{p.month_label}</h3>
                  <p className="text-sm text-gray-700 font-semibold mt-1">Net Salary: <span className="font-bold text-green-700">AED {p.net_salary_payable}</span></p>
                </div>
                <button 
                  onClick={() => {
                    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://cz-salary-portal.onrender.com';
                    window.open(`${apiUrl}/api/rider/payslip/${p.id}/pdf`, '_blank');
                  }}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-700"
                >
                  Download PDF
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}