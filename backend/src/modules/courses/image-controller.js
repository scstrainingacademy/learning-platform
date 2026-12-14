import { uploadImage, validateImageFile } from '../../utils/cloudinary.js';
import { isCpanelFileStorageEnabled } from '../auth/service.js';
import { buildPublicImageUrl, uploadPrivateFile } from '../../utils/cpanel-ftps-storage.js';

export async function uploadCourseImage(request, response, next) {
  try {
    validateImageFile(request.file, 5 * 1024 * 1024, 'Course cover');
    const category = String(request.body?.category || 'course-covers');
    if (!['course-covers', 'mock-interviews', 'instructor-profiles', 'certificates'].includes(category)) {
      return response.status(400).json({ error: 'Unsupported course image category.' });
    }
    if (isCpanelFileStorageEnabled()) {
      const extension = request.file.mimetype === 'image/png'
        ? '.png'
        : request.file.mimetype === 'image/webp'
          ? '.webp'
          : '.jpg';
      const storagePath = await uploadPrivateFile(request.file.buffer, category, extension);
      return response.json({ url: buildPublicImageUrl(request, category, storagePath) });
    }
    const { url } = await uploadImage(request.file, category === 'mock-interviews'
      ? 'skillpath/mock-interview-covers'
      : category === 'instructor-profiles'
        ? 'skillpath/instructor-profiles'
        : category === 'certificates'
          ? 'skillpath/certificates'
          : 'skillpath/course-covers');
    return response.json({ url });
  } catch (error) {
    return next(error);
  }
}
