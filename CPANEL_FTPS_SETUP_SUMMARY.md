# cPanel FTPS File Storage Setup Summary

## Goal and scope

The learner-facing app stores newly uploaded profile photos and resumes, and the admin app stores newly uploaded admin profile photos, on the CloudPoco cPanel account using Explicit FTPS. MongoDB remains the application's database for user/profile data and file metadata.

This does not move existing files automatically. Existing Cloudinary photos and MongoDB-stored resumes remain readable. Course covers and other uploads are outside this change.

## Code changes

- `backend/src/utils/cpanel-ftps-storage.js`
  - Uses `basic-ftp` with Explicit FTPS.
  - Keeps TLS certificate verification enabled.
  - Connects to an IP address while using a separate DNS TLS server name when configured.
  - Stores learner avatar files under `profile_photos/`, admin profile photos under `admin_profile/`, and resumes under `resumes/`.
  - Generates opaque filenames and restricts file paths to the configured private directory.
  - Emits secret-free `[storage]` diagnostics for resume requests, selected storage mode, and successful file uploads.
- `backend/src/modules/auth/service.js`
  - Uses FTPS for new learner uploads when `UPLOAD_FILE_STORAGE=cpanel-ftps`.
  - Keeps MongoDB file metadata and private storage paths.
  - Retains legacy read support for existing Cloudinary photos and MongoDB resumes.
- `backend/src/modules/admin-auth/service.js` and `controller.js`
  - Store new admin profile photos through FTPS when the cPanel storage mode is enabled.
  - Serve admin photos from an authenticated endpoint and retain legacy Cloudinary photo reads.
- `admin/src/services/api.js` and `admin/src/pages/AdminDashboardPage.jsx`
  - Fetch admin profile photos with the authenticated API token and display them as private object URLs.
  - Keep the dashboard usable if loading the profile image fails; report the image-loading error.
- `backend/src/modules/auth/controller.js`
  - Logs when the authenticated resume-upload endpoint is reached; no file content or credentials are logged.
- `backend/package.json` and root `package-lock.json`
  - Add the `basic-ftp` dependency.
- `backend/src/scripts/migrate-cpanel-images.js`
  - Provides a rerunnable migration utility for existing public course, mock-interview, banner, promotion, content, instructor, and certificate images.
  - `npm run migrate:cpanel-images --workspace @skillpath/backend -- --dry-run` previews migration.
  - Run without `--dry-run` only after FTPS environment variables are configured and `PUBLIC_API_URL` is set.
- `backend/test/cpanel-ftps-storage.test.js`
  - Tests FTPS configuration, private paths, and TLS hostname handling.

No frontend changes are required; existing authenticated upload/download endpoints are used.

## cPanel setup

1. Created `private_storage` outside `public_html`.
2. Created the subfolders:
   - `private_storage/profile_photos`
   - `private_storage/resumes`
   - `private_storage/admin_profile` (created automatically on the first admin photo upload if it does not exist)
3. Created FTP account `learnerfiles@scstrainingacademy.com`.
4. Restricted its directory to `/home/scstrain/private_storage`.
5. Kept the FTP account quota Unlimited, as chosen.
6. cPanel's Configure FTP Client showed Explicit FTPS on port `21`.

The FTP account is restricted to the private folder, so the application's FTPS-visible root is configured as `/`.

## Render environment

These are the settings configured for the backend Render service. Never put the password in this file, source code, or chat.

```text
UPLOAD_FILE_STORAGE=cpanel-ftps
CPANEL_FTPS_HOST=176.9.80.28
CPANEL_FTPS_TLS_SERVERNAME=server959.iseencloud.net
CPANEL_FTPS_PORT=21
CPANEL_FTPS_USERNAME=learnerfiles@scstrainingacademy.com
CPANEL_FTPS_PASSWORD=<stored privately in Render>
CPANEL_FTPS_REMOTE_DIR=/
```

`CPANEL_FTPS_HOST` is the FTPS connection address. `CPANEL_FTPS_TLS_SERVERNAME` is the DNS hostname from the server certificate. The certificate observed in Render logs listed `server959.iseencloud.net`; verification must remain enabled.

## DNS and TLS troubleshooting history

- `ftp.scstrainingacademy.com` returned NXDOMAIN in public DNS checks, so Render could not resolve it.
- The connection was changed to the hosting server IP `176.9.80.28`.
- Connecting to the IP as the TLS server name caused a Node.js error because TLS server names must be DNS hostnames.
- Using `ftp.scstrainingacademy.com` as the TLS name then failed certificate validation: the certificate SAN was `server959.iseencloud.net`.
- The Render setting `CPANEL_FTPS_TLS_SERVERNAME` was therefore changed to `server959.iseencloud.net`. TLS validation was not disabled.

## Verification

The backend FTPS configuration tests passed locally (4 tests), and the admin frontend production build passed. A successful new learner upload should produce Render log entries such as:

```text
[storage] resume upload endpoint reached
[storage] resume upload provider selected cpanel-ftps
[storage] FTPS upload complete
```

The FTPS settings and TLS hostname correction have been applied in Render, as reported during setup. The final successful end-to-end upload and cPanel file listing have not yet been confirmed. After the latest Render deployment is Live, upload a fresh test photo or resume and confirm it appears in the corresponding cPanel folder. Stored filenames are randomly generated, so the original filename may not appear in File Manager. Confirm the file can also be retrieved through the authenticated profile endpoint.

The latest checked code is pushed to the `main` branch at commit `1bb566f`; confirm Render is running this commit or a later one before testing.

The log message `No profile photo has been uploaded` with HTTP 404 only means that account has no existing photo; it is separate from the FTPS connection.

## Important handling notes

- Keep `CPANEL_FTPS_PASSWORD` only in Render's secret/environment settings and in any necessary local secret store; never commit it.
- Do not disable TLS certificate verification.
- Uploading a replacement resume or photo can replace the prior profile metadata/file; use a test account or retain a backup when testing.
- If an upload still fails, inspect the backend Render logs for the `[storage]` messages and the FTPS/TLS error. Do not share secrets when sharing logs.
