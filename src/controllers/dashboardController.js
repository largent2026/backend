const dashboardService = require('../services/dashboardService');
const dashboardInsightsService = require('../services/dashboardInsights.service');
const asyncHandler = require('../utils/asyncHandler');

const getStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getStats(req.query);
  res.json({ success: true, ...stats });
});

const exportSales = asyncHandler(async (req, res) => {
  const csv = await dashboardService.exportSalesCsv(req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ventes-${Date.now()}.csv"`);
  res.send('\uFEFF' + csv); // BOM UTF-8
});

const getInsights = asyncHandler(async (req, res) => {
  const result = await dashboardInsightsService.getInsights(req.query);
  res.json({ success: true, report: result.report, period: result.period });
});

module.exports = {
  getStats,
  exportSales,
  getInsights,
};
