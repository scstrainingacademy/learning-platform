import 'dotenv/config';
import { getDatabase, isCpanelFileStorageEnabled } from '../modules/auth/service.js';
import {
  buildPublicImageUrlFromBase,
  uploadPrivateFile,
} from '../utils/cpanel-ftps-storage.js';

const dryRun = process.argv.includes('--dry-run');
const publicApiUrl = String(process.env.PUBLIC_API_URL || '').trim().replace(/\/$/, '');
if (!dryRun && !publicApiUrl) {
  throw new Error('PUBLIC_API_URL is required, for example https://api.example.com.');
}

function extensionFromContentType(contentType) {
  if (contentType === 'image/png') return '.png';
  if (contentType === 'image/webp') return '.webp';
  if (contentType === 'image/jpeg') return '.jpg';
  return null;
}

function extensionFromUrl(url) {
  try {
    const pathname = new URL(url).pathname.toLower();
    if (pathname.endsWith('.png')) return '.png';
    if (pathname.endsWith('.webp')) return '.webp';
  } catch {
    return null;
  }
  return '.jpg';
}

async function migrateUrl(url, category) {
  if (!url || typeof url !== 'string') return null;
  if (url.includes('/api/images/')) return url;
  if (!/^https?:\/\//i.test(url)) return url;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not download image (${response.status}) from ${url}`);
  const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLower();
  const extension = extensionFromContentType(contentType) || extensionFromUrl(url);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > 10 * 1024 * 1024) throw new Error(`Image is larger than 10 MB: ${url}`);

  if (dryRun) return `[dry-run] ${category}: ${url}`;
  const storagePath = await uploadPrivateFile(data, category, extension);
  return buildPublicImageUrlFromBase(publicApiUrl, category, storagePath);
}

async function updateCollection(database, collectionName, category, getUrl, setUrl) {
  const collection = database.collection(collectionName);
  const cursor = collection.find({});
  let migrated = 0;
  for await (const document of cursor) {
    const url = getUrl(document);
    if (!url || url.includes('/api/images/')) continue;
    const newUrl = await migrateUrl(url, category);
    if (!newUrl || newUrl === url) continue;
    await setUrl(collection, document, newUrl);
    migrated += 1;
  }
  return migrated;
}

async function main() {
  if (!dryRun) {
    if (!isCpanelFileStorageEnabled()) throw new Error('Set UPLOAD_FILE_STORAGE=cpanel-ftps before migrating images.');
  }
  const database = await getDatabase();
  let total = 0;

  total += await updateCollection(
    database,
    'courses',
    'course-covers',
    (document) => document.image,
    async (collection, document, url) => collection.updateOne({ _id: document._id }, { $set: { image: url, updatedAt: new Date() } }),
  );
  total += await updateCollection(
    database,
    'courses',
    'instructor-profiles',
    (document) => document.instructorProfile?.imageUrl,
    async (collection, document, url) => collection.updateOne({ _id: document._id }, { $set: { 'instructorProfile.imageUrl': url, updatedAt: new Date() } }),
  );
  total += await updateCollection(
    database,
    'courses',
    'certificates',
    (document) => document.certificate?.imageUrl,
    async (collection, document, url) => collection.updateOne({ _id: document._id }, { $set: { 'certificate.imageUrl': url, updatedAt: new Date() } }),
  );
  total += await updateCollection(
    database,
    'mock_interviews',
    'mock-interviews',
    (document) => document.image,
    async (collection, document, url) => collection.updateOne({ _id: document._id }, { $set: { image: url, updatedAt: new Date() } }),
  );
  total += await updateCollection(
    database,
    'banners',
    'banners',
    (document) => document.image,
    async (collection, document, url) => collection.updateOne({ _id: document._id }, { $set: { image: url, updatedAt: new Date() } }),
  );
  total += await updateCollection(
    database,
    'promotions',
    'promotions',
    (document) => document.image,
    async (collection, document, url) => collection.updateOne({ _id: document._id }, { $set: { image: url, updatedAt: new Date() } }),
  );
  for (const [collectionName, category] of [
    ['announcements', 'content'],
    ['help_content', 'content'],
  ]) {
    total += await updateCollection(
      database,
      collectionName,
      category,
      (document) => document.image,
      async (collection, document, url) => collection.updateOne({ _id: document._id }, { $set: { image: url, updatedAt: new Date() } }),
    );
  }
  console.info(dryRun ? 'Dry-run complete.' : 'Image migration complete.', { migrated: total });
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
