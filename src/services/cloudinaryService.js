const cloudinary = require('../config/cloudinary');
const ApiError = require('../utils/ApiError');

const FOLDER_PRODUCTS = 'dyson-ecom/products';
const FOLDER_CATEGORIES = 'dyson-ecom/categories';

/**
 * Upload image depuis buffer (multer memory)
 */
const uploadFromBuffer = async (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder || FOLDER_PRODUCTS,
        resource_type: 'image',
        transformation: options.transformation,
        ...options,
      },
      (err, result) => {
        if (err) return reject(new ApiError(400, err.message || 'Upload failed'));
        resolve(result);
      }
    );
    uploadStream.end(buffer);
  });
};

/**
 * Upload depuis base64 (ex: formulaire JSON)
 */
const uploadFromBase64 = async (base64Data, options = {}) => {
  const result = await cloudinary.uploader.upload(base64Data, {
    folder: options.folder || FOLDER_PRODUCTS,
    resource_type: 'image',
    ...options,
  });
  return result;
};

/**
 * Supprimer une image par public_id
 */
const deleteImage = async (publicId) => {
  const result = await cloudinary.uploader.destroy(publicId);
  return result;
};

/**
 * Supprimer plusieurs images
 */
const deleteImages = async (publicIds) => {
  if (!publicIds?.length) return;
  const result = await cloudinary.api.delete_resources(publicIds);
  return result;
};

module.exports = {
  uploadFromBuffer,
  uploadFromBase64,
  deleteImage,
  deleteImages,
  FOLDER_PRODUCTS,
  FOLDER_CATEGORIES,
};
