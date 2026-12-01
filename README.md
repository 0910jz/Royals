# Royals Society

The site includes Home, Society, About and News. The original Figma images are stored in `public/photos`. The login link opens the member access area.

## Run locally

1. Install Node.js 24 or newer.
2. Copy `.env.example` to `.env`. Set `ROYALS_ADMIN_EMAIL` and `ROYALS_ADMIN_PASSWORD`. The password must contain 14 to 128 characters.
3. Run `npm start` and open `http://127.0.0.1:3000`. In Windows PowerShell, `npm.cmd start` also works.
4. Use those credentials on **Log in** to initialize the first administrator. Once signed in, use **Create a member account** and share the new credentials privately with the member.

SQLite stores accounts and sessions in `.data/royals.sqlite`. The server checks the admin role on every account-creation request. The first admin is created only once per database. The bootstrap environment values can be removed after that account is initialized.

## Sites build

`npm run build` creates the Worker and static assets under `dist`. The Sites project uses a D1 database. Set the initial admin values as private runtime secrets before first sign-in. A private Sites deployment also requires permission to open the Site itself.
