import { uploadImage, validateImageFile } from '../../utils/cloudinary.js';

export async function uploadCourseImage(request, response, next) {
  try {
    validateImageFile(request.file, 5 * 1024 * 1024, 'Course cover');
    const { url } = await uploadImage(request.file, 'skillpath/course-covers');
    return response.json({ url });
  } catch (error) {
    return next(error);
  }
}

export async function uploadInstructorImage(request, response, next) {
  try {
    validateImageFile(request.file, 5 * 1024 * 1024, 'Instructor photo');
    const { url } = await uploadImage(request.file, 'skillpath/instructors');
    return response.json({ url });
  } catch (error) {
    return next(error);
  }
}
