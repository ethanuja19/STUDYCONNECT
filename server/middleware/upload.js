const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const thumbnailDir = path.resolve(__dirname, '../uploads/thumbnails');
const lessonFileDir = path.resolve(__dirname, '../uploads/lessons');

fs.mkdirSync(thumbnailDir, { recursive: true });
fs.mkdirSync(lessonFileDir, { recursive: true });

function makeStorage(destinationDir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destinationDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const unique = crypto.randomBytes(12).toString('hex');
      cb(null, `${Date.now()}-${unique}${ext}`);
    },
  });
}

const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const allowedLessonExt = new Set([
  '.pdf', '.txt', '.md', '.zip', '.csv', '.json', '.doc', '.docx', '.ppt', '.pptx', '.png', '.jpg', '.jpeg',
]);

const uploadThumbnail = multer({
  storage: makeStorage(thumbnailDir),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WebP, or GIF images are allowed for thumbnails.'));
    }
    return cb(null, true);
  },
});

const uploadLessonFile = multer({
  storage: makeStorage(lessonFileDir),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedLessonExt.has(ext)) {
      return cb(new Error('Unsupported file type for lesson attachment.'));
    }
    return cb(null, true);
  },
});

module.exports = {
  thumbnailDir,
  lessonFileDir,
  uploadThumbnail,
  uploadLessonFile,
};
