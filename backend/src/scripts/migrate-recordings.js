/**
 * Script di chuyển các file ghi âm cũ từ uploads/exams sang uploads/recordings
 * và cập nhật recording_url trong bảng student_exam_answers
 */
const fs = require('fs');
const path = require('path');
const pool = require('../config/database');

async function migrateRecordings() {
  console.log('--- Bắt đầu di chuyển bản ghi âm cũ ---');

  const baseUploads = path.join(__dirname, '..', '..', 'uploads');
  const examsDir = path.join(baseUploads, 'exams');
  const recordingsDir = path.join(baseUploads, 'recordings');

  if (!fs.existsSync(recordingsDir)) {
    fs.mkdirSync(recordingsDir, { recursive: true });
    console.log(`Đã tạo thư mục: ${recordingsDir}`);
  }

  let dbUpdated = 0;
  let filesMoved = 0;

  try {
    // 1. Quét DB lấy các recording_url đang trỏ về /uploads/exams/
    const res = await pool.query(
      `SELECT id, recording_url FROM student_exam_answers WHERE recording_url LIKE '/uploads/exams/%'`
    );

    console.log(`Tìm thấy ${res.rows.length} bản ghi có recording_url ở uploads/exams`);

    for (const row of res.rows) {
      const filename = path.basename(row.recording_url);
      const oldPath = path.join(examsDir, filename);
      const newPath = path.join(recordingsDir, filename);

      if (fs.existsSync(oldPath)) {
        fs.renameSync(oldPath, newPath);
        filesMoved++;
        console.log(`Đã chuyển file: ${filename} -> uploads/recordings/`);
      }

      const newUrl = `/uploads/recordings/${filename}`;
      await pool.query(
        `UPDATE student_exam_answers SET recording_url = $1 WHERE id = $2`,
        [newUrl, row.id]
      );
      dbUpdated++;
    }

    // 2. Quét thêm thư mục uploads/exams tìm các file có prefix rec- (file ghi âm lưu lúc trước)
    if (fs.existsSync(examsDir)) {
      const examFiles = fs.readdirSync(examsDir);
      for (const f of examFiles) {
        if (f.startsWith('rec-')) {
          const oldFile = path.join(examsDir, f);
          const newFile = path.join(recordingsDir, f);
          if (fs.existsSync(oldFile) && !fs.existsSync(newFile)) {
            fs.renameSync(oldFile, newFile);
            filesMoved++;
            console.log(`Đã chuyển file mồ côi: ${f} -> uploads/recordings/`);
          }
        }
      }
    }

    console.log(`--- Hoàn thành: Đã cập nhật ${dbUpdated} hàng trong DB, chuyển ${filesMoved} file ---`);
  } catch (err) {
    console.error('Lỗi khi migrate recordings:', err);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  migrateRecordings();
}

module.exports = migrateRecordings;
