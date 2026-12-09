const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const xlsx = require('xlsx');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: "https://cz-salary-portal.vercel.app",
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));

// Yeh 2 lines add karein:
app.use(express.json());
const upload = multer({ storage: multer.memoryStorage() });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// 1. Admin Login
app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) return res.status(401).json({ success: false, message: 'Email ya password galat hai' });
    
    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) return res.status(401).json({ success: false, message: 'Email ya password galat hai' });

    res.json({ success: true, user: { id: user.id, name: user.full_name, email: user.email, role: user.role } });
  } catch (err) { res.status(500).json({ success: false, message: 'Server error' }); }
});

// 2. Excel Upload (Ultra Fast)
app.post('/api/admin/upload-excel', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'File nahi mili' });
    
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    let targetSheetName = workbook.SheetNames.find(name => name.toLowerCase().includes('net'));
    if (!targetSheetName) targetSheetName = workbook.SheetNames[0];
    
    const data = xlsx.utils.sheet_to_json(workbook.Sheets[targetSheetName]);
    let successCount = 0;

    const ridersData = [];
    const payslipsData = [];

    for (const row of data) {
      const cleanRow = {};
      for (let key in row) {
        cleanRow[key.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()] = row[key];
      }
      
      const riderId = String(cleanRow['riderid'] || cleanRow['empid'] || '').trim();
      if (!riderId) continue; 
      
      const riderName = cleanRow['ridername'] || 'Unknown Rider';
      const city = cleanRow['city'] || 'Dubai';

      let monthLabel = 'Unknown Month';
      if (cleanRow['month'] && cleanRow['year']) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        monthLabel = `${months[Number(cleanRow['month']) - 1]}-${String(cleanRow['year']).slice(-2)}`;
      }

      const parseAmt = (val) => {
        if (!val) return 0;
        if (typeof val === 'number') return val;
        const str = String(val).replace(/,/g, '').trim();
        return str.includes('#VALUE') || str === '' ? 0 : parseFloat(str) || 0;
      };

      const netSalary = parseAmt(cleanRow['finalriderpayout'] || cleanRow['netsalarypayable']);
      const grossSalary = parseAmt(cleanRow['netriderpayment'] || cleanRow['grosssalary']);
      const totalDeductions = grossSalary > netSalary ? grossSalary - netSalary : 0;

      ridersData.push([riderId, riderName, 'Bike Rider', city]);
      payslipsData.push([riderId, monthLabel, grossSalary, totalDeductions, netSalary]);
    }

    // Bulk Insert Riders
    if (ridersData.length > 0) {
      for (let i = 0; i < ridersData.length; i += 1000) {
        const chunk = ridersData.slice(i, i + 1000);
        const riderQuery = `
          INSERT INTO riders (rider_id, rider_name, designation, city) 
          VALUES ${chunk.map((_, j) => `($${j*4+1}, $${j*4+2}, $${j*4+3}, $${j*4+4})`).join(',')}
          ON CONFLICT (rider_id) DO UPDATE SET rider_name = EXCLUDED.rider_name
        `;
        await pool.query(riderQuery, chunk.flat());
      }
    }

    // Bulk Insert Payslips
    if (payslipsData.length > 0) {
      for (let i = 0; i < payslipsData.length; i += 1000) {
        const chunk = payslipsData.slice(i, i + 1000);
        const payslipQuery = `
          INSERT INTO payslips (rider_id, month_label, gross_salary, total_deductions, net_salary_payable) 
          VALUES ${chunk.map((_, j) => `($${j*5+1}, $${j*5+2}, $${j*5+3}, $${j*5+4}, $${j*5+5})`).join(',')}
          ON CONFLICT DO NOTHING
        `;
        await pool.query(payslipQuery, chunk.flat());
      }
      successCount = payslipsData.length;
    }

    res.json({ success: true, message: `${successCount} payslips successfully upload ho gayi!` });

  } catch (err) { 
    console.error("UPLOAD ERROR:", err);
    res.status(500).json({ success: false, message: err.message }); 
  }
});

// 3. Admin Payslips History
app.get('/api/admin/payslips', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.id, p.rider_id, r.rider_name, p.month_label, p.net_salary_payable 
      FROM payslips p JOIN riders r ON p.rider_id = r.rider_id ORDER BY p.created_at DESC LIMIT 100
    `);
    res.json({ success: true, payslips: result.rows });
  } catch (err) { res.status(500).json({ success: false, message: 'Server error' }); }
});

// 4. Add User
app.post('/api/admin/add-user', async (req, res) => {
  try {
    const { full_name, designation, email, mobile_no, role, password } = req.body;
    const hash = await bcrypt.hash(password, 10);
    const emp_id = 'CZD-' + role.toUpperCase().slice(0,3) + '-' + Math.floor(1000 + Math.random() * 9000);
    await pool.query(
      `INSERT INTO users (emp_id, full_name, designation, email, mobile_no, password_hash, role) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [emp_id, full_name, designation, email, mobile_no, hash, role]
    );
    res.json({ success: true, message: 'User successfully add ho gaya!' });
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ success: false, message: 'Ye email pehle se registered hai.' });
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 5. Create First Admin (Testing ke liye)
app.get('/create-first-admin', async (req, res) => {
  try {
    const email = 'mdscomfortzone@gmail.com';
    const password = 'mdshakeel@786';
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO users (emp_id, full_name, designation, email, mobile_no, password_hash, role)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      ['CZD-ADM-0001', 'Super Admin', 'System Admin', email, '971500000000', hash, 'admin']
    );
    res.send('✅ Admin successfully ban gaya! Ab aap admin@comfortzone.ae / Admin@123 se login karein.');
  } catch (err) { res.send('Error: ' + err.message); }
});

// 6. Rider Login
app.post('/api/rider/login', async (req, res) => {
  try {
    const { rider_id, quiz_code } = req.body;
    const result = await pool.query('SELECT * FROM riders WHERE rider_id = $1', [rider_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Rider ID nahi mili.' });
    }
    
    const expectedCode = rider_id.substring(0, 3) + rider_id.slice(-1);
    
    if (quiz_code !== expectedCode) {
      return res.status(401).json({ success: false, message: 'Galat security code.' });
    }
    
    res.json({ 
      success: true, 
      rider: { rider_id: result.rows[0].rider_id, name: result.rows[0].rider_name } 
    });
  } catch (err) { 
    res.status(500).json({ success: false, message: 'Server error' }); 
  }
});

// 7. Rider Payslips Fetch
app.get('/api/rider/payslips/:riderId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM payslips WHERE rider_id = $1 ORDER BY created_at DESC`, 
      [req.params.riderId]
    );
    res.json({ success: true, payslips: result.rows });
  } catch (err) { 
    res.status(500).json({ success: false, message: 'Server error' }); 
  }
});
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));