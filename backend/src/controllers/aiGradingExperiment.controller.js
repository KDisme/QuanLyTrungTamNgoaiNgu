const service = require('../services/aiGradingExperiment.service');

module.exports = {
  // Bắt đầu 1 lần thử nghiệm (chạy nền) -> trả 202 ngay, frontend polling GET để xem tiến độ.
  async start(req, res, next) {
    try {
      const exp = await service.startExperiment(req.tenant.id, Number(req.params.batchId), req.user.id, req.body || {});
      res.status(202).json(exp);
    } catch (err) { next(err); }
  },

  async list(req, res, next) {
    try { res.json(await service.listExperiments(req.tenant.id, Number(req.params.batchId))); } catch (err) { next(err); }
  },

  async report(req, res, next) {
    try {
      const threshold = req.query.threshold != null ? Number(req.query.threshold) : 0.5;
      res.json(await service.buildReport(req.tenant.id, Number(req.params.batchId), threshold));
    } catch (err) { next(err); }
  },

  async getOne(req, res, next) {
    try {
      const exp = await service.getExperiment(req.tenant.id, Number(req.params.experimentId));
      if (!exp) return res.status(404).json({ message: 'Không tìm thấy lần thử nghiệm' });
      res.json(exp);
    } catch (err) { next(err); }
  },

  async stop(req, res, next) {
    try {
      const exp = await service.stopExperiment(req.tenant.id, Number(req.params.experimentId));
      if (!exp) return res.status(404).json({ message: 'Không tìm thấy lần thử nghiệm' });
      res.json({ ok: true });
    } catch (err) { next(err); }
  },

  async remove(req, res, next) {
    try {
      const ok = await service.deleteExperiment(req.tenant.id, Number(req.params.experimentId));
      if (!ok) return res.status(404).json({ message: 'Không tìm thấy lần thử nghiệm' });
      res.json({ ok: true });
    } catch (err) { next(err); }
  },
};