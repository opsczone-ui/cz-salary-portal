'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

export default function RiderLogin() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [riderId, setRiderId] = useState('');
  const [quizCode, setQuizCode] = useState('');
  const [error, setError] = useState('');

      const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://cz-salary-portal.onrender.com';
      const res = await axios.post(`${apiUrl}/api/rider/login`, {
        rider_id: riderId,
        quiz_code: quizCode
      });

      // ✅ Normal login flow (Active rider)
      if (res.data.success) {
        localStorage.setItem('rider', JSON.stringify(res.data.rider));
        router.push('/rider/dashboard');
      } else {
        alert(res.data.message || 'Login fail ho gaya');
      }

    } catch (err) {
      console.error(err);

      // 403 = Non-active rider
if (err.response && err.response.status === 403) {
  alert(
    'Aapka account active nahi hai. Salary slip dekhne ke liye admin se contact karein.\n\n' +
    'Your account is not active. Please contact admin to view your salary slip.'
  );
  return;
}

      // 401 = Galat security code
      if (err.response && err.response.status === 401) {
        alert(err.response.data?.message || 'Galat security code.');
        return;
      }

      // 404 = Rider ID nahi mili
      if (err.response && err.response.status === 404) {
        alert(err.response.data?.message || 'Rider ID nahi mili.');
        return;
      }

      alert('Login fail ho gaya. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-600 to-teal-700 flex items-center justify-center p-4">
  <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl shadow-2xl p-8 w-full max-w-md">
    
    <div className="text-center mb-8">
      <div className="w-16 h-16 bg-white rounded-full mx-auto flex items-center justify-center mb-4 shadow-lg">
         <span className="text-2xl font-bold text-green-700">CZ</span>
      </div>
      <h1 className="text-2xl font-extrabold text-white">Rider Login</h1>
      
      {/* Subtitle - Dono Languages */}
      <p className="text-sm text-green-100 mt-1">
        Apni Salary Slip dekhein / View Your Salary Slip
      </p>
    </div>

    {step === 1 && (
      <div className="space-y-4">
        <input
          type="text" placeholder="Enter Rider ID (1234567)"
          value={riderId} onChange={(e) => setRiderId(e.target.value)}
          className="w-full bg-white/20 border border-white/30 rounded-xl px-4 py-3 text-white placeholder-gray-300 focus:outline-none" required
        />
        <button onClick={() => riderId.length > 3 && setStep(2)} className="w-full bg-green-500 text-white rounded-xl py-3 font-bold hover:bg-green-600">
          Next
        </button>
      </div>
    )}

                {step === 2 && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="bg-white/20 p-4 rounded-xl text-white text-sm">
              <p className="mb-1 font-semibold">Security Code daalein / Enter Security Code:</p>
              <p className="text-xs text-green-200 mb-1">
                Aapki ID ke <b>pehle 3 ank</b> aur <b>aakhri 1 ank</b>
              </p>
              <p className="text-xs text-green-200 mb-2">
                <b>First 3 digits</b> and <b>last 1 digit</b> of your ID
              </p>
              <p className="font-bold">
                Example: {riderId ? riderId.substring(0,3) + riderId.slice(-1) : '1968'}
              </p>
            </div>
            <input
              type="text" placeholder="Enter Code"
              value={quizCode} onChange={(e) => setQuizCode(e.target.value)}
              className="w-full bg-white/20 border border-white/30 rounded-xl px-4 py-3 text-white text-center text-xl tracking-widest font-bold focus:outline-none" required
            />
            {error && <p className="text-red-300 text-sm text-center">{error}</p>}
            <button type="submit" className="w-full bg-white text-green-800 rounded-xl py-3 font-bold hover:bg-gray-100">
              Login
            </button>
            <button type="button" onClick={() => setStep(1)} className="w-full text-green-200 text-sm underline">
              Change Rider ID
            </button>
          </form>
        )}

      </div>
    </div>
  );
}