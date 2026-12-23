'use client';
import { useState } from 'react';
import axios from 'axios';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      console.log("Sending login request...");
      const response = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/login`, {
        email: email.trim(),
        password: password.trim()
      });

      if (response.data.success) {
        localStorage.setItem('admin_token', 'dummy_token_123');
        localStorage.setItem('admin_user', JSON.stringify(response.data.user));
        document.cookie = "admin_token=dummy_token_123; path=/; max-age=86400";
        window.location.href = '/dashboard'; 
      } else {
        setError('Email ya password galat hai');
      }
    } catch (err: any) {
      console.error("Login Error:", err);
      setError(err.response?.data?.message || 'Server se connect nahi ho paa raha.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B2A5B] via-[#1a1a5e] to-[#6a11cb] flex items-center justify-center p-4">
      <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl shadow-2xl p-8 w-full max-w-md">
        
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-white rounded-full mx-auto flex items-center justify-center mb-4 shadow-lg">
             <span className="text-2xl font-bold text-[#0B2A5B]">CZ</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-wide">CZ Salary Portal</h1>
          <p className="text-sm text-gray-200 mt-2">Admin / HR Login</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-200 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-white/20 border border-white/30 rounded-xl px-4 py-3 text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="Enter your email id"
              required
            />
          </div>

          <div>
  <label className="block text-sm font-medium text-gray-200 mb-1">Password</label>
  <div className="relative">
    <input
      type={showPassword ? 'text' : 'password'}
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      className="w-full bg-white/20 border border-white/30 rounded-xl px-4 py-3 pr-12 text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-400"
      placeholder="Enter your password"
      required
    />
    <button
      type="button"
      onClick={() => setShowPassword(!showPassword)}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-200 hover:text-white"
      aria-label={showPassword ? 'Hide password' : 'Show password'}
    >
      {showPassword ? '🙈' : '👁️'}
    </button>
  </div>
</div>

          {error && <p className="text-red-300 text-sm text-center bg-red-900/50 p-2 rounded-lg">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl py-3 font-bold text-lg shadow-lg hover:from-blue-600 hover:to-purple-700 disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Login to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}