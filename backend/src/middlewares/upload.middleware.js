const multer = require('multer');
const path = require('path');

const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
    const allowedExtensions = ['.png', '.jpg', '.jpeg'];

    const extension = path.extname(file.originalname).toLowerCase();

    if (!allowedExtensions.includes(extension)) {
        const error = new Error('Format non autorisé. Utilisez PNG, JPG ou JPEG.');
        error.status = 400;

        return callback(error);
    }

    callback(null, true);
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});

module.exports = upload;