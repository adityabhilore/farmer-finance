# Hishob (हिशोब)

Hishob lets a farmer keep their own record of what they bought from each agri shop, what they paid, and what is left. Shops do not need an account.

Many farmers buy seeds, fertilizer and medicine on credit and pay later in parts. The only record is often the shop's book. With Hishob the farmer has a record too, on their own phone, in Marathi, Hindi or English, also without internet.

- [What the farmer can do](#what-the-farmer-can-do)
- [What an admin can do](#what-an-admin-can-do)
- [What it is built with](#what-it-is-built-with)
- [Run it on this computer](#run-it-on-this-computer)
- [Settings files](#settings-files)
- [How it works](#how-it-works)
- [API](#api)
- [Tests](#tests)
- [Package updates](#package-updates)
- [Before real farmers use it](#before-real-farmers-use-it)

## What the farmer can do

**Bills**

- Add a bill in small steps with big pictures: shop, products, payment, check.
- Put several products on one bill: fertilizer, medicine, seeds, tools and more, with quantity, unit and price. The total is worked out by the app.
- Attach the shop's bill as a photo from the camera or gallery, or as a PDF (up to 8 MB), and change it later.
- Search bills by product or bill number.
- Correct or cancel a bill with a reason. The bill shows what changed and when.

**Payments**

- Record a full or part payment by cash, UPI, bank or another way.
- See what is left for every bill, every shop and all shops together.
- Get a warning when leaving a payment that is not saved, and a small celebration when a shop is fully paid.

**Shops**

- Keep shops with their phone number and call them from the app. Hide a shop that is not used now.
- Compare the balance with the shop's own book. If they differ, the app points to the bill or payment that may explain it.

**Farms**

- Add farms with their crop and size, and see them as fields on a map.
- Say which farm each product was for. On the products page every product shows its farm, and one tap changes it.
- Divide one product between farms by quantity, or mark it for all farms.
- Say which farm a payment is for. The farm tapped first is paid first, and extra money goes to the next one.
- See for each farm what was spent, paid and left, and the cost per acre.

**Reports**

- See a month or a year by shop, product, type and farm. What was bought and what was paid are shown apart.

**Account and help**

- Use the app in Marathi, Hindi or English, with a look for grapes, onion, pomegranate or sugarcane.
- Work without internet. Settings shows if all entries are backed up.
- Ask Hishob support a question and read the answer in the app, or call.
- Let support see the records for 24 hours, and stop it at any time.
- Change the password, read the privacy policy, and delete the account with all records.

## What an admin can do

| Page | What it is for |
|---|---|
| Dashboard | Numbers of today, what needs an admin, charts, newest farmers |
| Farmers | Search, add, correct details, switch an account off or on, reset a password, delete on request (only the main admin) |
| Records of a farmer | Look at shops, bills and payments, only while that farmer allows it |
| Help requests | Read and answer questions from farmers |
| Messages | Write to all farmers, or to chosen districts, crops and languages |
| Products and crops | The names the app offers when a bill or farm is added |
| Reports | Counts per month and day, and lists for Excel |
| App settings | Support phone number and the details of the privacy policy |
| Admin team | Add admins and choose what each may do. Only for the main admin |
| Activity | What every admin did. Only for the main admin |

No admin can change a farmer's bill or payment.

## What it is built with

| Folder | What it is |
|---|---|
| `farmer-app` | Phone app: React Native, Expo, SQLite for the records on the phone |
| `admin` | Admin website: React, Vite, Tailwind CSS. Also the public pages for privacy and deleting an account |
| `backend` | REST API: Node.js, Express, Prisma, PostgreSQL. JWT and bcrypt for signing in, Helmet, CORS and request limits, Cloudinary for bill files |
| `shared` | Balance and report calculations and input rules (Zod), used by the app, the admin site and the API |
| `scripts` | Starts the private database for development |

Everything is JavaScript, in one npm workspace.

## Run it on this computer

You need Node 22.13 or newer and PostgreSQL installed. For the phone, install Expo Go.

First time only:

```
npm install
npm run db:start
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:demo
```

`db:start` creates a separate database in `.pgdata` on port 5544 and writes `backend/.env` with new passwords. It does not touch any other PostgreSQL on the computer. To use your own server, copy `backend/.env.example` to `backend/.env`, fill it in, and skip `db:start`.

`db:seed` makes the main admin. `db:demo` adds made-up farmers and bills.

Every time, in separate terminals:

```
npm run db:start
npm run api          http://localhost:4000/api
npm run app          scan the QR code with Expo Go, or press w for the browser
npm run admin        http://localhost:5173
```

After pulling new code:

```
npm install
npm run db:generate
npm run db:migrate
```

| Sign in | Mobile | Password |
|---|---|---|
| Demo farmer | 9876543210 | demo1234 |
| Admin | `ADMIN_MOBILE` in `backend/.env` | `ADMIN_PASSWORD` in `backend/.env` |

To open the app on a phone, connect it to the same Wi-Fi and allow Node.js through Windows Firewall for ports 8081 and 4000.

`npm run db:stop` stops the database. The records stay in `.pgdata`.

## Settings files

Each folder has an `.env.example`. The real `.env` files hold passwords and are not in git.

| File | Name | What it is |
|---|---|---|
| `backend/.env` | `DATABASE_URL` | The database |
| | `TEST_DATABASE_URL` | A second database for tests. It is emptied by every test run |
| | `JWT_SECRET` | Signs the logins, at least 32 random characters |
| | `PORT` | Port of the API, 4000 |
| | `CORS_ORIGINS` | Websites that may use the API |
| | `ADMIN_MOBILE`, `ADMIN_PASSWORD` | The main admin that `db:seed` makes |
| | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Where bill files are kept. Empty: in `backend/uploads` |
| `farmer-app/.env` | `EXPO_PUBLIC_API_URL` | Address of the API. Not needed in development |
| `admin/.env` | `VITE_API_URL` | Address of the API. Not needed in development |

## How it works

- **Money** is stored as whole paise, so rounding never changes a balance.
- **Bought and paid stay separate.** Reports show both and never add them together.
- **Cost per farm.** A farmer can add farms (grapes, onion, any crop) and say which farm each product was for, divide it between farms by quantity, or mark it for all farms. A payment can say which farms of the bill it was for, so the bill and the farm page show what is paid and left for each farm. The first farm chosen is paid first, and what is extra goes to the next. If the farmer does not say, the app shows that and does not guess. What is still owed to a shop is always counted per shop, from the bills and payments alone.
- **Nothing is changed in secret.** Corrections and cancellations need a reason and stay in the bill's history. The first bill total is always kept.
- **A farmer can delete the whole account,** in the app or on the website. With their password, this deletes every record and bill photo for good.
- **Offline first.** Entries are saved on the phone, then sent in order when there is internet. Every entry has its own id, so sending it twice saves it once, even when both copies arrive together. When internet comes back and the first try fails, the app tries again after 3 and 10 seconds, and then every minute while it is open.
- **Privacy.** The API only returns a farmer's records to that farmer. Admins see account details and counts. They see shops, bills and amounts only while the farmer allows it.
- **The admin panel runs the app.** Its dashboard shows the numbers of today, what needs an admin, charts and the newest farmers, and updates itself every minute. App settings hold the support phone number and the details of the privacy policy. Messages go to all farmers or to chosen districts, crops and languages, and show on the app's home screen. Phones get both the next time the app opens with internet, without a new build and without a push notification. Activity lists what every admin did. It keeps no farmer's name or number, so nothing is left there after an account is deleted.
- **Support works through the admin panel.** Admins can add a farmer (who then chooses their own password), correct details, and delete an account when the farmer asks. The farmer sees every such change in the app, under Settings. Farmers send questions from the app, also without internet, and read the answer on the home screen.
- **The farmer decides if support may look.** In the app, under Settings or Ask Hishob support, a farmer can let support see their records for 24 hours, and stop it at any time. The server checks this on every request. Admins who answer help requests can then look, but no admin route changes a bill or payment. The farmer sees in the app that support looked, and Activity shows who.
- **Each admin has their own login.** The main admin adds others and chooses what each may do: farmers, help requests, messages, app settings with products and crops, or reports. Only the main admin changes the team, sees Activity and deletes accounts. The server checks this on every request; the website only hides what is not allowed. The admin that `npm run db:seed` makes is a main admin.
- **Product names and farm crops come from the server.** An admin adds, renames or hides them without a new build. Crops with their own picture (grapes, onion, pomegranate, sugarcane) are part of the app; an added crop shows a plant. A hidden crop stays on the farms that use it.
- **Reports count, they do not name.** New farmers and bills per month, and how many farmers used the app each day (one count per farmer per day in India, without saying who). The lists for Excel do hold names and numbers, so each download is written down.
- **Many farmers at once.** Passwords are checked beside the main thread, requests wait for a free database connection (up to 20 per server), and a lost connection fails one request, not the server. Reading all of a farmer's records is done for 8 farmers at a time and uploads go to the disk, so memory stays near 300 MB at the busiest moment. Tested on one computer with 1000 farmers, 100,000 bills and 5 admins at work: in normal use, and with all 1000 opening the app in the same second.

## API

All addresses start with `/api`. A signed-in farmer or admin sends `Authorization: Bearer <token>`. Money is in paise.

| Address | What it does |
|---|---|
| `/health`, `/app-info` | Is the API running; support phone and policy details |
| `/auth` | Register, sign in, own details, password, delete account |
| `/snapshot` | Everything of one farmer, for the copy on the phone |
| `/shops`, `/farms` | Add, change, hide and show again; what a farm cost |
| `/purchases` | Bills: add, correct, cancel, choose farms, photo or PDF |
| `/payments` | Add, choose the farms, cancel |
| `/help`, `/support-access` | Ask support, let support look at the records for 24 hours or stop it |
| `/dashboard`, `/reports/monthly`, `/reports/yearly` | Balances and reports |
| `/admin/...` | Everything behind the admin website |

Every request, with an example, is in `backend/Hishob.postman_collection.json`. Import it into Postman and run Sign in first.

## Tests

```
npm test
```

This runs the tests for the calculations in `shared` and for the API in `backend`. It uses the separate database in `TEST_DATABASE_URL` and empties it first.

## Package updates

Run `npm audit` before each release, and never `npm audit fix --force`: it installs old versions that break the app. `overrides` in `package.json` moves three packages inside Prisma and Expo to versions without known problems. Remove a line once Prisma or Expo uses that version itself. The warnings about `css-what`, `css-select` and `domutils` come with `react-native-svg`. That code only reads SVG files with style sheets, and the app draws its own pictures, so it never runs.

## Before real farmers use it

1. Host PostgreSQL (it must allow at least 25 connections) and the API over HTTPS with `NODE_ENV=production`, a new `JWT_SECRET`, and `CORS_ORIGINS` set to the admin site's address. With `NODE_ENV=production` the API expects exactly one proxy in front of it.
2. Fill in the three `CLOUDINARY_` values. Without them, bill photos and PDFs are saved in `backend/uploads`. Then add a PDF to a bill and open it: some Cloudinary accounts block PDFs until PDF delivery is allowed in the Security settings.
3. Set `EXPO_PUBLIC_API_URL` for the app and `VITE_API_URL` for the admin site before building them.
4. Set up daily database backups, and delete old ones after a fixed time, because a deleted account is still in them.
5. Fill in the App settings page of the admin panel (support phone, owner, contact, policy date, backup days) and have the privacy policy read by someone who knows the law. Until then the pages say they are a draft.
6. Give Google Play the two public pages of the admin site: `/privacy` and `/delete-account`. Add `?lang=en` for English. The site's host must send every address to `index.html`.
