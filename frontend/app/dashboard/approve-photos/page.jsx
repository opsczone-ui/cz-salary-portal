'use client';
import { useEffect, useState } from 'react';
import axios from 'axios';

export default function ApprovePhotos() {
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchPending = async () => {
    try {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/pending-photos`);
      setRiders(res.data.riders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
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

    fetchPending();

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', checkAuth);
    };
  }, []);

  const handleApprove = async (riderId) => {
    try {
      await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/approve-photo`, { rider_id: riderId });
      alert('Photo Approved!');
      fetchPending(); // Refresh list
    } catch (err) {
      alert('Error approving photo');
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Approve Rider Photos</h1>
      
      {riders.length === 0 ? (
        <p className="text-gray-500">Koi pending photo nahi hai.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {riders.map((rider) => (
            <div key={rider.rider_id} className="bg-white p-4 rounded-xl shadow border border-gray-200">
              <img 
                src={rider.photo} 
                alt={rider.rider_name} 
                className="w-full h-48 object-cover rounded-lg mb-4" 
              />
              <h2 className="font-bold text-lg">{rider.rider_name}</h2>
              <p className="text-sm text-gray-500 mb-3">ID: {rider.rider_id}</p>
              <button 
                onClick={() => handleApprove(rider.rider_id)}
                className="w-full bg-green-600 text-white py-2 rounded-lg font-bold hover:bg-green-700"
              >
                Approve Photo
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}