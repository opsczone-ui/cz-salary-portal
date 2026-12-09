// 8. Rider Payslip PDF Download (Professional Design)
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
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Payslip-${p.rider_id}-${p.month_label}.pdf`);
    doc.pipe(res);

    const darkBlue = '#0f172a';
    const green = '#10b981';
    const red = '#ef4444';
    const lightGray = '#f3f4f6';

    // --- HEADER ---
    doc.rect(40, 40, 515, 50).fill(darkBlue);
    doc.fillColor('white').fontSize(20).font('Helvetica-Bold').text('SALARY SLIP', 40, 55, { align: 'center' });
    doc.fontSize(10).font('Helvetica').text(`-- ${p.month_label} --`, 40, 100, { align: 'center' });
    
    // --- EMPLOYEE DETAILS ---
    doc.fillColor('black').fontSize(10).font('Helvetica-Bold');
    const detailsY = 130;
    
    // Left Column
    doc.text(`RIDER ID: ${p.rider_id}`, 40, detailsY);
    doc.text(`RIDER NAME: ${p.rider_name}`, 40, detailsY + 15);
    doc.text(`DESIGNATION: Bike Rider`, 40, detailsY + 30);

    // Right Column
    doc.text(`MONTH/YEAR: ${p.month_label}`, 300, detailsY);
    doc.text(`PAY PERIOD: (${p.month_label})`, 300, detailsY + 15);
    doc.text(`WORKING CITY: ${p.city || 'Dubai'}`, 300, detailsY + 30);

    doc.moveTo(40, detailsY + 45).lineTo(555, detailsY + 45).stroke('#e5e7eb');

    // --- TABLE HEADERS ---
    const tableY = 200;
    
    // Earnings Header (Green)
    doc.rect(40, tableY, 250, 25).fill(green);
    doc.fillColor('white').fontSize(10).font('Helvetica-Bold').text('EARNINGS', 40, tableY + 8, { align: 'center', width: 250 });
    
    // Deductions Header (Red)
    doc.rect(305, tableY, 250, 25).fill(red);
    doc.text('DEDUCTIONS', 305, tableY + 8, { align: 'center', width: 250 });

    // --- TABLE ROWS ---
    doc.fillColor('black').fontSize(9).font('Helvetica');
    let y = tableY + 35;

    const drawRow = (leftText, leftValue, rightText, rightValue) => {
      // Left Side
      doc.text(leftText, 40, y);
      doc.text(leftValue ? leftValue.toString() : '0.00', 230, y, { width: 60, align: 'right' });
      
      // Right Side
      doc.text(rightText, 305, y);
      doc.text(rightValue ? rightValue.toString() : '0.00', 495, y, { width: 60, align: 'right' });
      
      y += 18;
    };

    // Rows (Mapping database columns to PDF)
    drawRow('Pickup Counts', p.pickups_count, 'Vehicle Salik', p.vehicle_salik);
    drawRow('Dropoff Counts', p.dropoffs_count, 'Less Order Penalty', p.less_order_penalty);
    drawRow('Pickup Payment', p.pickup_cost, 'Late Login Penalty', p.late_login_penalty);
    drawRow('Dropoff Payment', p.dropoff_cost, 'Company Loan', p.company_loan);
    drawRow('Distance Amount', p.distance_amount, 'Operating Permits', p.operating_permits);
    drawRow('Rider Incentive', p.rider_incentive, 'COD Penalty', p.cod_penalty);
    drawRow('Return Trips', p.return_order, 'Sim Extra Usage', p.sim_extra_usage);
    drawRow('Special Projects', p.special_projects, 'Negative Salary', p.negative_salary);
    drawRow('Unpaid Incentive', p.unpaid_incentive, '', '');
    drawRow('Adjustments', p.adjustment_payment, '', '');
    drawRow('Salik', p.salik, '', '');

    y += 10;

    // --- TOTALS (Bottom of Table) ---
    doc.rect(40, y, 250, 25).fill(green);
    doc.fillColor('white').font('Helvetica-Bold').text('TOTAL EARNINGS', 40, y + 8, { width: 190 });
    doc.text(`AED ${p.gross_salary || '0.00'}`, 230, y + 8, { width: 60, align: 'right' });

    doc.rect(305, y, 250, 25).fill(red);
    doc.text('TOTAL DEDUCTIONS', 305, y + 8, { width: 190 });
    doc.text(`AED ${p.total_deductions || '0.00'}`, 495, y + 8, { width: 60, align: 'right' });

    y += 45;

    // --- NET SALARY (Highlighted) ---
    doc.rect(40, y, 515, 35).fill(green);
    doc.fillColor('white').fontSize(12).text('NET SALARY PAYABLE', 50, y + 10);
    doc.text(`AED ${p.net_salary_payable || '0.00'}`, 400, y + 10, { width: 145, align: 'right' });

    // --- FOOTER ---
    y += 60;
    doc.fillColor('black').fontSize(8).font('Helvetica-Bold');
    doc.text('NOTE: If you have any concern related to payslip please contact your city POC.', 40, y);
    
    y += 20;
    doc.text('M D SHAKEEL', 40, y);
    doc.font('Helvetica').text('DUBAI & SUH', 40, y + 12);
    
    doc.font('Helvetica-Bold').text('AUTHORIZED BY_______', 400, y + 12, { width: 155, align: 'right' });

    // Signature Boxes
    y += 40;
    doc.rect(40, y, 200, 20).fill(darkBlue);
    doc.fillColor('white').font('Helvetica-Bold').text('EMPLOYEE SIGNATURE', 40, y + 6, { align: 'center', width: 200 });

    doc.rect(355, y, 200, 20).fill(darkBlue);
    doc.text('AUTHORIZED SIGNATURE', 355, y + 6, { align: 'center', width: 200 });

    doc.end();

  } catch (err) {
    console.error("PDF ERROR:", err);
    res.status(500).json({ success: false, message: 'PDF generate nahi ho payi' });
  }
});