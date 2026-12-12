import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatReadableDate } from './dateFormat';

export function exportAnalyticsPdf({ user, report, plants }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(27, 67, 50);
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('VerdantPulse — Plant Care & Watering Report', 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(216, 243, 220);
  doc.text(
    `Prepared for ${user?.name || 'Gardener'} (${user?.email || ''})  •  Generated ${formatReadableDate(
      report?.today
    )}`,
    40,
    64
  );

  // KPI summary boxes
  const summary = report?.summary || {};
  const kpis = [
    ['Total Plants', String(summary.totalPlants ?? plants?.length ?? 0)],
    ['Completion Rate', `${summary.completionPercentage ?? 100}%`],
    ['On-Time Rate', `${summary.onTimePercentage ?? 100}%`],
    ['Waterings Logged', String(summary.totalCompletedWaterings ?? 0)],
    ['Currently Overdue', String(summary.currentlyOverdue ?? 0)],
  ];

  autoTable(doc, {
    startY: 108,
    head: [kpis.map((k) => k[0])],
    body: [kpis.map((k) => k[1])],
    theme: 'grid',
    headStyles: { fillColor: [45, 106, 79], textColor: 255, fontSize: 9, halign: 'center' },
    bodyStyles: { fontSize: 12, fontStyle: 'bold', halign: 'center', textColor: [21, 36, 28] },
    margin: { left: 40, right: 40 },
  });

  // Plant Inventory & Schedule Table
  const afterKpiY = doc.lastAutoTable.finalY + 24;
  doc.setTextColor(21, 36, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Botanical Collection & Watering Schedule', 40, afterKpiY);

  const plantRows = (plants || []).map((p) => [
    p.name,
    p.category,
    `Every ${p.wateringFrequencyDays}d`,
    formatReadableDate(p.lastWateredDateStr || p.lastWateredDate),
    formatReadableDate(p.nextWateringDateStr || p.nextWateringDate),
    p.sunlightRequirement,
    p.healthStatus,
  ]);

  autoTable(doc, {
    startY: afterKpiY + 10,
    head: [['Plant', 'Category', 'Freq.', 'Last Watered', 'Next Due', 'Sunlight', 'Health']],
    body: plantRows.length ? plantRows : [['No plants recorded', '', '', '', '', '', '']],
    theme: 'striped',
    headStyles: { fillColor: [27, 67, 50], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [21, 36, 28] },
    alternateRowStyles: { fillColor: [244, 249, 245] },
    margin: { left: 40, right: 40 },
  });

  // Missed / Overdue Waterings
  const missed = report?.missedHistory || [];
  if (missed.length > 0) {
    const afterPlantsY = doc.lastAutoTable.finalY + 24;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Missed & Overdue Watering Log', 40, afterPlantsY);

    autoTable(doc, {
      startY: afterPlantsY + 10,
      head: [['Plant', 'Category', 'Scheduled Date', 'Days Late', 'Status']],
      body: missed.map((m) => [
        m.plantName,
        m.category,
        formatReadableDate(m.scheduledDate),
        `${m.daysOverdue}d`,
        m.status,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [180, 83, 9], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
      margin: { left: 40, right: 40 },
    });
  }

  doc.save(`verdantpulse-report-${report?.today || 'export'}.pdf`);
}
