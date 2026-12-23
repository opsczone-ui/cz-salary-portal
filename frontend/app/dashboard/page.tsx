'use client';
import { useEffect, useState } from 'react';
import axios from 'axios';

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [uploading, setUploading] = useState(false);

    useEffect(() => {
    const checkAuth = () => {
      const userData = localStorage.getItem('admin_user');
      const hasCookie = document.cookie.includes('admin_token=');
      
      if (!userData && !hasCookie) {
        window.location.replace('/');
      }
    };

    const handlePageShow = (e: any) => {
      if (e.persisted) window.location.reload();
      checkAuth();
    };

    checkAuth();
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('popstate', checkAuth);

    const userData = localStorage.getItem('admin_user');
    if (!userData) {
      window.location.replace('/');
    } else {
      setUser(JSON.parse(userData));
    }

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', checkAuth);
    };
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    document.cookie = "admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    window.location.replace('/'); 
  };

    const handleFileUpload = async (e: any) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setUploading(true);
    try {
      const res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/upload-excel`, formData);
      const msg = res.data.message || '';
      alert(`${msg} / Upload successful!`);
      setShowModal(false);
    } catch (err) {
      alert('Upload fail ho gaya. Backend check karein.');
    } finally {
      setUploading(false);
    }
  };

  if (!user) return <div className="p-10 text-center text-gray-500">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-[#0B2A5B] text-white p-4 flex justify-between items-center shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white text-[#0B2A5B] rounded-full flex items-center justify-center font-bold text-xl">CZ</div>
          <span className="font-bold text-xl">CZ Salary Portal</span>
        </div>
        <button onClick={handleLogout} className="bg-red-500 px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-600">Logout</button>
      </nav>

      <div className="p-8 max-w-6xl mx-auto">
                <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-6 text-white shadow-xl mb-8">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-3xl font-extrabold mb-1">
                Welcome, CZ Salary Portal
              </h1>
              <p className="text-blue-100">
                {user.name} ({user.email})
              </p>
            </div>
            <div className="text-right hidden md:block">
              <p className="text-xs text-yellow-300 font-semibold uppercase tracking-widest">System Owner</p>
              <span className="text-lg font-extrabold text-white tracking-wide">
                M D SHAKEEL
              </span>
            </div>
          </div>
          <p className="text-blue-100">Manage your salary portal here.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-md border border-gray-200">
            <div className="text-4xl mb-4">📊</div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">Excel Upload</h3>
            <p className="text-sm text-gray-500 mb-4">Rider salary sheets upload karein.</p>
            <button onClick={() => setShowModal(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Upload File</button>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-md border border-gray-200">
            <div className="text-4xl mb-4">📄</div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">Payslip History</h3>
            <p className="text-sm text-gray-500 mb-4">Saari salary slips manage karein.</p>
            <a href="/dashboard/payslips" className="inline-block bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700">View History</a>
          </div>

                    {/* Card 3: Add Admin/HR (Purana Card) */}
          <div className="bg-white p-6 rounded-2xl shadow-md border border-gray-200">
            <div className="text-4xl mb-4">👥</div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">Add Admin/HR</h3>
            <p className="text-sm text-gray-500 mb-4">Naye users add karein.</p>
            <a href="/dashboard/add-user" className="inline-block bg-orange-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-orange-600">Add User</a>
          </div>

          {/* Card 4: Approve Photos (NAYA CARD) */}
          <div className="bg-white p-6 rounded-2xl shadow-md border border-gray-200">
            <div className="text-4xl mb-4">📸</div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">Approve Photos</h3>
            <p className="text-sm text-gray-500 mb-4">Rider photos verify karein.</p>
            <a href="/dashboard/approve-photos" className="inline-block bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700">
              View Photos
            </a>
          </div>

        </div> {/* Grid ends here */}
      </div> {/* Main Container ends here */}

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4 text-gray-900">Upload Salary Excel</h2>
            <input type="file" accept=".xlsx, .xls" onChange={handleFileUpload} disabled={uploading} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
            <div className="mt-6 flex justify-end">
              <button onClick={() => setShowModal(false)} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-300" disabled={uploading}>
                {uploading ? 'Uploading...' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}