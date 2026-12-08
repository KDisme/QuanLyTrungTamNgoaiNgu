const service = require('../services/aiGradingTrial.service');

module.exports = {
  async import(req, res, next) {
    try {
      if (!req.file) throw Object.assign(new Error('Chưa chọn file Excel'), { status: 400 });
      const batch = await service.importFromBuffer(req.tenant.id, req.user.id, req.file.buffer, req.file.originalname);
      res.status(201).json(batch);
    } catch (err) { next(err); }
  },

  async list(req, res, next) {
    try { res.json(await service.listBatches(req.tenant.id)); } catch (err) { next(err); }
  },

  async getOne(req, res, next) {
    try {
      const batch = await service.getBatch(req.tenant.id, req.params.batchId);
      if (!batch) return res.status(404).json({ message: 'Không tìm thấy batch' });
      res.json(batch);
    } catch (err) { next(err); }
  },

  // Chấm đồng bộ (chờ xong mới trả về) vì số lượng bài trong 1 lần thử nghiệm thường không quá lớn.
  async run(req, res, next) {
    try {
      const batch = await service.runBatch(req.tenant.id, req.params.batchId);
      res.json(batch);
    } catch (err) { next(err); }
  },

  async setTeacherScore(req, res, next) {
    try {
      const row = await service.setTeacherScore(req.tenant.id, req.params.rowId, req.body.teacherScore);
      if (!row) return res.status(404).json({ message: 'Không tìm thấy dòng' });
      res.json(row);
    } catch (err) { next(err); }
  },

  async compare(req, res, next) {
    try {
      const threshold = req.query.threshold != null ? Number(req.query.threshold) : 0.5;
      res.json(await service.compareBatch(req.tenant.id, req.params.batchId, threshold));
    } catch (err) { next(err); }
  },
};