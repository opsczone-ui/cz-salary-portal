const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const xlsx = require('xlsx');
const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');           // 👈 YE LINE ADD KARO
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: "https://cz-salary-portal.vercel.app",
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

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
    let checkedDuplicate = false;
    for (const row of data) {
      const cleanRow = {};
      for (let key in row) {
        cleanRow[key.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()] = row[key];
      }
            // ✅ Duplicate month check (sirf pehli row par)
      if (!checkedDuplicate) {
        const monthVal = cleanRow['month'] || '';
        const yearVal = cleanRow['year'] || '';
        const monthLabel = `${monthVal}-${yearVal}`.trim(); // jaise "Aug-26"

        if (monthLabel) {
          const existing = await pool.query(
            'SELECT 1 FROM payslips WHERE month_label = $1 LIMIT 1',
            [monthLabel]
          );
          if (existing.rows.length > 0) {
            return res.status(400).json({
              success: false,
              message: `${monthLabel} ki file pehle se hi upload hai. / ${monthLabel} file is already uploaded.`
            });
          }
        }
        checkedDuplicate = true;
      }
      // Debug ke liye: saare keys aur Wallet Paid ki value check karein
      console.log("All Keys:", Object.keys(cleanRow));
      console.log("Wallet Paid Value:", cleanRow['walletpaiddistanceinctive'] || cleanRow['walletpaiddistanceincentive']);
      
      const riderId = String(cleanRow['riderid'] || cleanRow['empid'] || '').trim();
      if (!riderId) continue; 
      
      const riderName = cleanRow['ridername'] || 'Unknown Rider';
      const city = cleanRow['city'] || 'Dubai';

          let monthLabel = 'Unknown Month';
      
      // Pehle check karein ke month aur year alag columns hain
      if (cleanRow['month'] && cleanRow['year']) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const monthIndex = Number(cleanRow['month']) - 1;
        if (monthIndex >= 0 && monthIndex < 12) {
          monthLabel = `${months[monthIndex]}-${String(cleanRow['year']).slice(-2)}`;
        }
      } 
      // Agar month/ year ek hi column mein hai (jaise Month/Year)
      else if (cleanRow['monthyear']) {
        monthLabel = cleanRow['monthyear'];
      }
      // Agar month column ka naam kuch aur hai
      else {
        const possibleMonthKeys = ['month', 'monthyear', 'month_year', 'monthname', 'salarymonth', 'monthnumber', 'monthno'];
        for (let key of possibleMonthKeys) {
          if (cleanRow[key]) {
            if (cleanRow['year']) {
              const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
              const monthIndex = Number(cleanRow[key]) - 1;
              if (monthIndex >= 0 && monthIndex < 12) {
                monthLabel = `${months[monthIndex]}-${String(cleanRow['year']).slice(-2)}`;
                break;
              }
            }
            if (isNaN(Number(cleanRow[key]))) {
              monthLabel = cleanRow[key];
              break;
            }
          }
        }
      }
      
      // FALLBACK: Agar phir bhi Unknown Month hai, toh Year se "Month-YY" bana dein
      if (monthLabel === 'Unknown Month') {
        // Debug ke liye console.log lagayein
        console.log("Row Keys:", Object.keys(cleanRow));
        console.log("Adjustment Keys:", Object.keys(cleanRow).filter(k => k.includes('adjust')));
        console.log("Month values:", cleanRow['month'], cleanRow['monthyear'], cleanRow['month_year'], cleanRow['monthnumber']);
        console.log("Adjustment/PaidBy Keys:", Object.keys(cleanRow).filter(k => k.includes('adjust') || k.includes('paid')));
        if (cleanRow['year']) {
          // Year se month nikaalne ki koshish karein (current month = August)
          monthLabel = `Aug-${String(cleanRow['year']).slice(-2)}`;
        } else {
          monthLabel = 'Aug-26'; // Default fallback
        }
      }

      const parseAmt = (val) => {
        if (val === undefined || val === null || val === '') return 0;
        if (typeof val === 'number') return val;
        const str = String(val).replace(/,/g, '').trim();
        return str.includes('#VALUE') || isNaN(parseFloat(str)) ? 0 : parseFloat(str);
      };

      // Total Deductions automatic calculate karein (Gross - Net)
      const grossSalary = parseAmt(cleanRow['netriderpayment']);
      const netSalary = parseAmt(cleanRow['finalriderpayout']);
      const totalDeductions = grossSalary - netSalary;

      ridersData.push([riderId, riderName, 'Bike Rider', city]);
      
      payslipsData.push([
  // Header (6)
  riderId,
  monthLabel,
  grossSalary,
  totalDeductions,
  netSalary,
  parseAmt(cleanRow['totalcompleteddeliveries']),

  // Income Side (18)
  parseAmt(cleanRow['pickupscount']),               // 7  - pickups_count
  parseAmt(cleanRow['dropoffscount']),              // 8  - dropoffs_count
  parseAmt(cleanRow['riderpickuppayment']),         // 9  - pickup_cost
  parseAmt(cleanRow['riderdropoffpayment']),        // 10 - dropoff_cost
  parseAmt(cleanRow['riderreturntripspayment']),    // 11 - return_order
  parseAmt(cleanRow['riderdistancepayment']),       // 12 - distance_amount
  parseAmt(cleanRow['riderincentive']),             // 13 - rider_incentive
  parseAmt(cleanRow['unpaidincentive']),            // 14 - unpaid_incentive
  parseAmt(cleanRow['riderspecialprojectpayment']), // 15 - special_projects
  parseAmt(cleanRow['riderpositiveadjustment'] || 0), // 16 - rider_positive_adjustment
  parseAmt(cleanRow['rideradjustment'] || cleanRow['adjustment'] || 0), // 17 - adjustment
  parseAmt(cleanRow['salik']),                      // 18 - salik
  parseAmt(cleanRow['inventorydeduction']),         // 19 - inventory_deduction
  parseAmt(cleanRow['inventoryclaimreturn']),       // 20 - inventory_claim_return
  parseAmt(cleanRow['coddeficit']),                 // 21 - cod_deficit
  parseAmt(cleanRow['walletpaiddistanceincentive']),// 22 - wallet_paid_distance
  parseAmt(cleanRow['clawbackdeduction']),          // 23 - clawback_deduction
  parseAmt(cleanRow['holdsalary'] || 0),            // 24 - hold_salary

  // Deductions Side (17)
  parseAmt(cleanRow['lastmonthnegativesalary'] || 0),   // 25 - last_month_negative_salary
  parseAmt(cleanRow['vehiclefine'] || 0),               // 26 - vehicle_fine
  parseAmt(cleanRow['vehiclesalik'] || 0),              // 27 - vehicle_salik
  parseAmt(cleanRow['vehiclemaintenance'] || 0),        // 28 - vehicle_maintenance
  parseAmt(cleanRow['previousmonthfinesalikmain'] || 0),// 29 - previous_month_fine
  parseAmt(cleanRow['newloanrecovery'] || 0),           // 30 - new_company_loan
  parseAmt(cleanRow['oldloanrecovery'] || 0),           // 31 - old_company_loan
  parseAmt(cleanRow['uacrtafoodpermit'] || 0),          // 32 - operating_permits
  parseAmt(cleanRow['previousadvance'] || 0),           // 33 - advances
  parseAmt(cleanRow['balance'] || 0),                   // 34 - balance
  parseAmt(cleanRow['codpenalty'] || 0),                // 35 - cod_penalty
  parseAmt(cleanRow['lessorderpenalty'] || 0),          // 36 - less_order_penalty
  parseAmt(cleanRow['lateloginnoshowpenalty'] || 0),    // 37 - late_login_penalty
  parseAmt(cleanRow['medicalinsurance'] || 0),          // 38 - medical_insurance
  parseAmt(cleanRow['simextrausage'] || 0),             // 39 - sim_extra_usage
  parseAmt(cleanRow['workmancompinsurance'] || 0),      // 40 - workman_comp_insurance
  parseAmt(cleanRow['comfortzonerewards'] || 0),        // 41 - comfort_zone_rewards
        String(cleanRow['paidbyc3cash'] || cleanRow['paidby'] || 'Cash').trim(), // 42 - paid_by
      String(cleanRow['city'] || cleanRow['workingcity'] || '').trim(), // 43 - working_city
      String(cleanRow['staffsheetstatus'] || 'Active').trim() // 44 - staff_sheet_status
    ]);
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
  INSERT INTO payslips (
    rider_id, month_label, gross_salary, total_deductions, net_salary_payable, completed_deliveries,
    pickups_count, dropoffs_count, pickup_cost, dropoff_cost, return_order, distance_amount,
    rider_incentive, unpaid_incentive, special_projects,
    rider_positive_adjustment, adjustment, salik,
    inventory_deduction, inventory_claim_return, cod_deficit, wallet_paid_distance,
    clawback_deduction, hold_salary,
    last_month_negative_salary, vehicle_fine, vehicle_salik, vehicle_maintenance,
    previous_month_fine, new_company_loan, old_company_loan, operating_permits,
    advances, balance, cod_penalty, less_order_penalty, late_login_penalty,
    medical_insurance, sim_extra_usage, workman_comp_insurance, comfort_zone_rewards,
    paid_by, working_city, staff_sheet_status
  )
  VALUES ${chunk.map((_, j) => {
    const offset = j * 44;
return `(${Array.from({length: 44}, (_, i) => `$${offset + i + 1}`).join(',')})`;
  }).join(',')}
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
// Admin: Payslip Download History
app.get('/api/admin/download-history', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT ON (d.rider_id)
        d.rider_id,
        r.rider_name,
        p.month_label,
        p.net_salary_payable,
        d.downloaded_at
      FROM payslip_downloads d
      JOIN payslips p ON p.id = d.payslip_id
      JOIN riders r ON p.rider_id = r.rider_id
      ORDER BY d.rider_id, d.downloaded_at DESC
    `);
    res.json({ success: true, history: result.rows });
  } catch (err) {
    console.error('HISTORY ERROR:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});
// 5. Get All Users (List)
app.get('/api/admin/users', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, emp_id, full_name, designation, email, mobile_no, role FROM users ORDER BY id ASC`
    );
    res.json({ success: true, users: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Users fetch nahi ho paye' });
  }
});

// 6. Delete User (Super Admin Protected)
app.delete('/api/admin/delete-user/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Pehle user check karo
    const userResult = await pool.query(`SELECT email, role FROM users WHERE id = $1`, [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User nahi mila' });
    }

    const targetUser = userResult.rows[0];
    const protectedEmail = 'mdscomfortzone@gmail.com';

    // Super Admin delete protection (Frontend + Backend dono par)
    if (
      targetUser.email?.toLowerCase() === protectedEmail.toLowerCase() ||
      targetUser.role?.toLowerCase() === 'super_admin' ||
      targetUser.role?.toLowerCase() === 'superadmin'
    ) {
      return res.status(403).json({ success: false, message: 'Super Admin account delete nahi ho sakta!' });
    }

    await pool.query(`DELETE FROM users WHERE id = $1`, [id]);
    res.json({ success: true, message: 'User successfully delete ho gaya!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Delete nahi ho paya' });
  }
});

// 5. Create First Admin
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

// 6. Rider Login (With Active Status Lock + Debug)
app.post('/api/rider/login', async (req, res) => {
  try {
    const rider_id = String(req.body.rider_id || '').trim();
    const quiz_code = String(req.body.quiz_code || '').trim();

    const result = await pool.query('SELECT * FROM riders WHERE rider_id = $1', [rider_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Rider ID nahi mili.' });
    }
    
    const expectedCode = rider_id.substring(0, 3) + rider_id.slice(-1);
    
    if (quiz_code !== expectedCode) {
      return res.status(401).json({ success: false, message: 'Galat security code.' });
    }

    // ✅ Active status check
    const statusResult = await pool.query(
      `SELECT staff_sheet_status FROM payslips 
       WHERE rider_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [rider_id]
    );

    const status = statusResult.rows[0]?.staff_sheet_status || 'Inactive';
    console.log('LOGIN STATUS CHECK:', rider_id, '-> status =', JSON.stringify(status));

        if (String(status).trim().toLowerCase() !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Aapka account active nahi hai. Salary slip dekhne ke liye admin se contact karein.'
      });
    }

    // ✅ Debug log
    console.log('ABOUT TO SEND LOGIN SUCCESS:', result.rows[0].rider_id);

    res.json({
      success: true,
      rider: { rider_id: result.rows[0].rider_id, name: result.rows[0].rider_name }
    });

  } catch (err) {
    console.error('RIDER LOGIN ERROR:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.get('/api/rider/payslips/:riderId', async (req, res) => {
  try {
    const riderId = req.params.riderId;

    const statusResult = await pool.query(
      `SELECT staff_sheet_status FROM payslips 
       WHERE rider_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [riderId]
    );

    const status = statusResult.rows[0]?.staff_sheet_status || 'Inactive';

    if (String(status).trim().toLowerCase() !== 'active') {
      return res.status(403).json({ 
        success: false, 
        message: 'Aapka account active nahi hai. Salary slip dekhne ke liye admin se contact karein.' 
      });
    }

    // 2) Active hai toh payslips bhejo
    const result = await pool.query(
      `SELECT id, rider_id, month_label, gross_salary, total_deductions, net_salary_payable, completed_deliveries, created_at 
       FROM payslips WHERE rider_id = $1 ORDER BY created_at DESC`, 
      [riderId]
    );

    res.json({ success: true, payslips: result.rows });

  } catch (err) { 
    console.error('RIDER PAYSLIPS ERROR:', err);
    res.status(500).json({ success: false, message: 'Server error' }); 
  }
});

// 8. Rider Payslip PDF Download (Final Professional Design + Active Lock)
app.get('/api/rider/payslip/:id/pdf', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(`
      SELECT p.*, r.rider_name, r.city 
      FROM payslips p 
      JOIN riders r ON p.rider_id = r.rider_id 
      WHERE p.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Payslip nahi mili' });
    }

    const p = result.rows[0];

        // ✅ Active status check (Hinglish + English)
    if (String(p.staff_sheet_status || '').trim().toLowerCase() !== 'active') {
      return res.status(403).json({ 
        success: false, 
        message: 'Aapka account active nahi hai. Salary slip download nahi kar sakte. / Your account is not active. You cannot download the salary slip.' 
      });
    }

    // ✅ Download history record karo
    await pool.query(
      `INSERT INTO payslip_downloads (rider_id, payslip_id) VALUES ($1, $2)`,
      [p.rider_id, p.id]
    );

    const doc = new PDFDocument({ margin: 30, size: 'A4' });
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Payslip-${p.rider_id}-${p.month_label}.pdf`);
    doc.pipe(res);

    // ... (baaki PDF generation code waisa hi rahega)

    const darkBlue = '#0f172a';
    const green = '#10b981';
    const red = '#ef4444';

    const formatAmt = (val) => {
      if (val === null || val === undefined || val === '' || isNaN(val)) return '0.00';
      return Number(val).toFixed(2);
    };

    // --- HEADER ---
    doc.rect(30, 30, 535, 50).fill(darkBlue);
    doc.fillColor('white').fontSize(20).font('Helvetica-Bold').text('SALARY SLIP', 30, 45, { align: 'center' });
    doc.fontSize(10).font('Helvetica').text(`-- ${p.month_label} --`, 30, 90, { align: 'center' });
    
            // --- EMPLOYEE DETAILS ---
    doc.fillColor('black').fontSize(9).font('Helvetica-Bold');
    const detailsY = 120;
    
    // LEFT SIDE — auto-fit rider name in single line
    doc.text(`RIDER ID: ${p.rider_id}`, 30, detailsY);
    
    const nameText = `RIDER NAME: ${p.rider_name}`;
    let nameFontSize = 10;
    doc.font('Helvetica-Bold').fontSize(nameFontSize);
    while (doc.widthOfString(nameText) > 330 && nameFontSize > 6) {
      nameFontSize -= 0.5;
      doc.fontSize(nameFontSize);
    }
    doc.text(nameText, 30, detailsY + 15, { lineBreak: false });
    
    doc.font('Helvetica-Bold').fontSize(9)
       .text(`DESIGNATION: Bike Rider`, 30, detailsY + 30);

        // RIGHT SIDE — left-aligned at x=380
    doc.font('Helvetica-Bold').fontSize(9)
       .text(`MONTH/YEAR: ${p.month_label}`, 380, detailsY);
    doc.text(`WORKING CITY: ${p.city || 'Dubai'}`, 380, detailsY + 15);
    doc.text(`COMPLETED DELIVERIES: ${p.completed_deliveries || '0'}`, 380, detailsY + 30);

    // Divider line
    doc.moveTo(30, detailsY + 45).lineTo(565, detailsY + 45).stroke('#e5e7eb');

        // --- TABLE HEADERS ---
const tableY = 180;

// Income Header (Green)
doc.rect(30, tableY, 260, 25).fill(green);
doc.fillColor('white').fontSize(10).font('Helvetica-Bold').text('INCOME', 30, tableY + 8, { align: 'center', width: 260 });

// Deductions Header (Red)
doc.rect(300, tableY, 265, 25).fill(red);
doc.fillColor('white').fontSize(10).font('Helvetica-Bold').text('DEDUCTIONS', 300, tableY + 8, { align: 'center', width: 265 });

let y = tableY + 35;
doc.fillColor('black').fontSize(8).font('Helvetica');

const drawRow = (leftText, leftValue, rightText, rightValue) => {
  doc.text(leftText, 30, y);

  const fmtLeft = typeof leftValue === 'string' && isNaN(Number(leftValue))
    ? leftValue
    : formatAmt(leftValue);
  doc.text(fmtLeft, 230, y, { width: 60, align: 'right' });

  if (rightText) {
    doc.text(rightText, 300, y);

    const fmtRight = typeof rightValue === 'string' && isNaN(Number(rightValue))
      ? rightValue
      : formatAmt(rightValue);
    doc.text(fmtRight, 505, y, { width: 60, align: 'right' });
  }
  y += 16;
};

      // Income Side
    drawRow('Pickups Count', p.pickups_count, 'Last Month Negative Salary', p.last_month_negative_salary);
    drawRow('Dropoffs Count', p.dropoffs_count, 'Vehicle Fine', p.vehicle_fine);
    drawRow('Rider Pickup Payment', p.pickup_cost, 'Vehicle Salik', p.vehicle_salik);
    drawRow('Rider Dropoff Payment', p.dropoff_cost, 'Vehicle Maintenance', p.vehicle_maintenance);
    drawRow('Rider Return Trips Payment', p.return_order, 'Previous Month Fine, Salik & Main', p.previous_month_fine);
    drawRow('Rider Distance Payment', p.distance_amount, 'New Loan Recovery', p.new_company_loan || p.new_loan_recovery);
    drawRow('Rider Incentive', p.rider_incentive, 'Old Loan Recovery', p.old_company_loan || p.old_loan_recovery);
    drawRow('Unpaid Incentive', p.unpaid_incentive, 'UAC/RTA/Food Permit', p.operating_permits);
    drawRow('Rider Special Project Payment', p.special_projects, 'Previous Advance', p.advances);
    drawRow('Rider Positive Adjustment', p.rider_positive_adjustment, 'COD Penalty', p.cod_penalty);
    drawRow('Salik', p.salik, 'Less Order Penalty', p.less_order_penalty);
    drawRow('Inventory Deduction', p.inventory_deduction, 'Late Login + No Show Penalty', p.late_login_penalty);
    drawRow('Inventory Claim Return', p.inventory_claim_return, 'Medical Insurance', p.medical_insurance);
    drawRow('COD Deficit', p.cod_deficit, 'Sim Extra Usage', p.sim_extra_usage);
    drawRow('Wallet Paid Distance & Incentive', p.wallet_paid_distance, 'Workman Compensation Insurance', p.workman_comp_insurance);
    drawRow('Clawback Deduction', p.clawback_deduction, 'Comfort Zone Rewards', p.comfort_zone_rewards);
    drawRow('Hold Salary', p.hold_salary, 'Paid By C3/Cash', p.paid_by);
    drawRow('Rider Adjustment', p.adjustment, '', '');

    y += 10;

    // --- TOTALS ---
    // Gross Salary (Green Box)
    doc.rect(30, y, 260, 25).fill(green);
    doc.fillColor('white').font('Helvetica-Bold').fontSize(9).text('GROSS SALARY', 30, y + 8, { width: 200 });
    doc.text(`AED ${formatAmt(p.gross_salary)}`, 230, y + 8, { width: 60, align: 'right' });

        // Total Deductions (Red Box) - Auto Calculated
    doc.rect(300, y, 265, 25).fill(red);
    doc.fillColor('white').font('Helvetica-Bold').fontSize(9).text('TOTAL DEDUCTIONS', 300, y + 8, { width: 200 });
    doc.text(`AED ${formatAmt(p.gross_salary - p.net_salary_payable)}`, 505, y + 8, { width: 60, align: 'right' });

    y += 45;
        // --- EXTRA BOXES (Staff Sheet Status + Grey Box) ---
    y += 10; // thoda gap

    // 1) Staff Sheet Status (Light Blue Box - Income side / Left)
    doc.rect(30, y, 260, 22).fill('#add8e6');
    doc.fillColor('black').fontSize(9).font('Helvetica-Bold')
       .text(`Staff Sheet Status`, 35, y + 7);
            doc.font('Helvetica-Bold').fillColor('black')
       .text(p.staff_sheet_status || 'Active', 225, y + 7, { width: 50, align: 'right' });

        const statusText = String(p.staff_sheet_status || 'Active').trim();
console.log('STATUS TEXT:', JSON.stringify(statusText));
const badgePath = path.join(__dirname, 'verified-badge.png');
console.log('BADGE PATH:', badgePath, 'EXISTS:', fs.existsSync(badgePath));
if (statusText.toLowerCase() === 'active') {
  if (fs.existsSync(badgePath)) {
    doc.image(badgePath, 282, y + 4, { width: 14, height: 14 });
  }
}

    // Reset
    doc.fillColor('black').font('Helvetica').fontSize(9);

    // 2) Pending/Balance Negative Salary (Grey Box - Deductions side / Right)
    doc.rect(300, y, 265, 22).fill('#d3d3d3');
    doc.fillColor('black').fontSize(9).font('Helvetica-Bold')
       .text(`Pending/Balance Negative Salary`, 305, y + 7);
    doc.font('Helvetica-Bold')
       .text(formatAmt(p.last_month_negative_salary), 450, y + 7, { width: 110, align: 'right' });

    y += 35; // Net Salary se pehle gap
    // --- NET SALARY ---
    doc.rect(30, y, 535, 35).fill(green);
    doc.fillColor('white').fontSize(12).text('NET SALARY PAYABLE', 40, y + 10);
    doc.text(`AED ${formatAmt(p.net_salary_payable)}`, 400, y + 10, { width: 155, align: 'right' });

    // --- FOOTER ---
    y += 60;
    doc.fillColor('black').fontSize(8).font('Helvetica-Bold');
    
    
        // --- NOTE ---
    y += 15;
    doc.fillColor('black').font('Helvetica-Bold').fontSize(8)
       .text('NOTE:', 30, y);
    y += 12;
    doc.font('Helvetica-Bold').fontSize(7.5)
       .text('If you have any concern related to payslip please feel free to Contact your city POC during office timing from 10:00 AM To 6:00 PM.', 30, y);

    // --- GREEN POC BAR ---
    y += 15;
    doc.rect(30, y, 535, 26).fill('#00FF00'); // Bright Green Excel jaisa
    doc.fillColor('black').font('Helvetica-Bold').fontSize(8);

    // POC 1 (Dubai)
    doc.text('M D SHAKEEL, MIAN SAQIB', 30, y + 5, { width: 180, align: 'center' });
    doc.text('DUBAI', 30, y + 15, { width: 180, align: 'center' });

    // POC 2 (SHJ, AJM, UAQ & RAK)
    doc.text('SHAHMEER', 210, y + 5, { width: 180, align: 'center' });
    doc.text('SHJ, AJM, UAQ & RAK', 210, y + 15, { width: 180, align: 'center' });

    // POC 3 (AUH & AAN)
    doc.text('SAQLAIN', 390, y + 5, { width: 175, align: 'center' });
    doc.text('AUH & AAN', 390, y + 15, { width: 175, align: 'center' });

    // --- SIGNATURES ---
    y += 50;
    doc.fillColor('black').font('Helvetica-Bold').fontSize(8.5);
    
    // Left: EMPLOYEE SIGNATURE
    doc.text('EMPLOYEE SIGNATURE_______________________', 30, y);
    
    // Right: ACCOUNTANT
    doc.text('ACCOUNTANT_______________________', 330, y);

    doc.end();

  } catch (err) {
    console.error("PDF ERROR:", err);
    res.status(500).json({ success: false, message: 'PDF generate nahi ho payi' });
  }
});

// 9. Rider Profile Photo Upload (YEH NAYA CODE HAI)
app.post('/api/rider/upload-photo', upload.single('photo'), async (req, res) => {
  try {
    const { rider_id } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Photo nahi mili' });
    }

    // Image ko Base64 mein convert kar rahe hain taaki Render par delete na ho
    const base64Image = req.file.buffer.toString('base64');
    const imageUrl = `data:${req.file.mimetype};base64,${base64Image}`;

    // Database mein photo save karein
    await pool.query(
      `UPDATE riders SET photo = $1 WHERE rider_id = $2`,
      [imageUrl, rider_id]
    );

    res.json({ success: true, message: 'Photo successfully upload ho gayi!', photo: imageUrl });
  } catch (err) {
    console.error("PHOTO UPLOAD ERROR:", err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 10. Admin: Get All Rider Photos (Pending & Approved)
app.get('/api/admin/all-photos', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT rider_id, rider_name, photo, is_approved FROM riders WHERE photo IS NOT NULL ORDER BY is_approved ASC`
    );
    res.json({ success: true, riders: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});
// 11. Admin: Approve Photo
app.post('/api/admin/approve-photo', async (req, res) => {
  try {
    const { rider_id } = req.body;
    await pool.query(`UPDATE riders SET is_approved = true WHERE rider_id = $1`, [rider_id]);
    res.json({ success: true, message: 'Photo approved!' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});
// 12. Admin: Add User
app.post('/api/admin/add-user', async (req, res) => {
  try {
    const { full_name, designation, email, mobile_no, role, password } = req.body;
    const hash = await bcrypt.hash(password, 10);
    const emp_id = 'CZD-' + role.toUpperCase().slice(0, 3) + '-' + Math.floor(1000 + Math.random() * 9000);
    
    await pool.query(
      `INSERT INTO users (emp_id, full_name, designation, email, mobile_no, password_hash, role) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [emp_id, full_name, designation, email, mobile_no, hash, role]
    );
    res.json({ success: true, message: 'User successfully add ho gaya!' });
  } catch (err) {
    console.error(err);
    if (err.code === '23505') {
      return res.status(400).json({ success: false, message: 'Ye email pehle se registered hai.' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));