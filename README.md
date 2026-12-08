# Royals Society

The site includes Home, Society, About and News. The original Figma images are stored in `public/photos`. After signing in, open **Profile** to edit your information. Administrators can open **Admin Control** to manage accounts, publish or remove news, and edit the homepage.

## Run locally

1. Install Node.js 24 or newer.
2. Copy `.env.example` to `.env`. Set `ROYALS_ADMIN_EMAIL` and `ROYALS_ADMIN_PASSWORD`. New admin and member passwords must contain 8 to 64 characters.
3. Run `npm start` and open `http://127.0.0.1:3000`. In Windows PowerShell, `npm.cmd start` also works.
4. Use those credentials on **Log in** to initialize the first administrator. In **Admin Control**, open **Member Access** and choose the member's role under **Create an account**. Share their sign-in credentials privately. The public roster displays the member's IGN. Profile pictures are available in the member's signed-in account.

The server checks the admin role on every account-creation request. The first admin is created only once per database. The bootstrap environment values can be removed after that account is initialized. Existing admins can choose **Admin** in the **Create an account** role dropdown to add independent admin logins with the same admin permissions.

**Manage news** controls the public News page. **Homepage news** controls the three links featured on the homepage. Drop a JPEG, PNG, or WebP up to 1 MB into a picture box, or click the box to browse.

## Firebase Realtime Database

1. Open the Firebase console for your project. Under **Build → Realtime Database**, copy the database's HTTPS URL. Use the URL shown there, including its region if present.
2. Create a dedicated service account in the same Google Cloud project and grant it the **Firebase Realtime Database Admin** role. Download a JSON key for the service account and keep it outside the repository. [Firebase REST authentication](https://firebase.google.com/docs/database/rest/auth) · [Firebase IAM roles](https://firebase.google.com/docs/projects/iam/roles-predefined-product)
3. In the database's **Rules** tab, merge the following property into your existing `rules` object. Keep access to this branch private. A permissive rule at the database root takes precedence over these child restrictions. [How security rules cascade](https://firebase.google.com/docs/database/security/core-syntax#read_and_write_rules_cascade)

   ```json
   {
     "royalsAuth": {
       ".read": false,
       ".write": false,
       "sessions": { ".indexOn": "expiresAt" },
       "loginAttempts": { ".indexOn": "expiresAt" }
     }
   }
   ```

4. In the site's local `.env`, set the database URL and the path to your key file. Restart the server.

   ```dotenv
   FIREBASE_DATABASE_URL=https://royals-site-default-rtdb.asia-southeast1.firebasedatabase.app
   FIREBASE_SERVICE_ACCOUNT_FILE="C:/path/to/firebase-service-account.json"
   ```

5. Use **Log in** with `ROYALS_ADMIN_EMAIL` and `ROYALS_ADMIN_PASSWORD` to create the first admin in this database. Create member and additional admin accounts through **Admin Control**. The first admin is stored under `royalsAuth/firstAdmin`. Members and additional admins are stored under `royalsAuth/accounts`. Editorial changes are stored under `royalsAuth/siteContent`.

With both Firebase settings absent, local development uses SQLite at `.data/royals.sqlite` and the Sites deployment uses its D1 binding. Switching to Realtime Database starts with the accounts in that database. Existing SQLite or D1 accounts would need a separate migration.

## Sites build

`npm run build` creates the Worker and static assets under `dist`. To use Realtime Database on Sites, configure `FIREBASE_DATABASE_URL` and `FIREBASE_SERVICE_ACCOUNT_JSON` as runtime environment values. Use the contents of the key file as a secret value. Set `ROYALS_ADMIN_EMAIL` and `ROYALS_ADMIN_PASSWORD` as private runtime values before the first sign-in. A private Sites deployment also requires permission to open the Site itself.
