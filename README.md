# CyberSecDef

Browser-based security tools. React, TypeScript and Vite; builds to static files.

    npm install
    npm run dev           # local server
    npm test
    npm run build         # dist/, for any static host
    npm run build:single  # dist-single/, one self-contained file per page

## Structure

- `index.html`, `src/app/`: the home page, collapsible sidebar and base styles
- `src/tools/<tool>/`: one folder per tool, served at `/<tool>/`
  - `index.html`: the page
  - `tool.ts`: name, description, icon, menu order and allowed hosts
  - `main.tsx`, the component, its styles, logic and tests
- `src/shared/`: create it when a second tool needs the same code. Tools never
  import from each other.

Each tool is its own HTML page so it can have its own Content Security Policy.
The password strength page is built with `connect-src 'none'`, so the browser
blocks any network request its code tries to make.

The breach check page may contact only the two services below, listed in its `tool.ts`.

To add a tool, copy an existing tool's folder and change its files, including the
script path in `index.html`. The menu, home page, build and security policy pick it
up from `tool.ts`. Restart `npm run dev` afterwards.

## Breach checks

The browser calls both services directly. Neither needs a key.

- Passwords: [Pwned Passwords](https://haveibeenpwned.com/API/v3#PwnedPasswords) from
  Have I Been Pwned. The page sends the first 5 characters of the password's SHA-1
  hash and looks for the rest in the reply. No rate limit.
- Emails: [XposedOrNot](https://xposedornot.com/api_doc). The full address is sent,
  because the service has no partial lookup. Limited to 25 checks an hour and 100 a
  day for each visitor's IP address.

Password hashing needs a secure context, so host the site on HTTPS.

## Scoring

[zxcvbn-ts](https://github.com/zxcvbn-ts/zxcvbn) estimates the number of guesses.
The five levels use stricter cut-offs than its own score; see `engine.ts`.
