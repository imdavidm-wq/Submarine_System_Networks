# Release checklist

Before anything goes live or is shared beyond you.

## Always

- [ ] Definition of done is met for everything in this release
- [ ] `npm run check` green on a clean clone (`git clone` to a temp folder, `npm ci`, `npm run check`)
- [ ] No secrets in the repo: search for `key`, `token`, `secret`, `password`, `PIN`; `.env` files ignored
- [ ] Public repo? Nothing licensed, classified, personal or client-confidential in it (PDFs, data, names)
- [ ] `/review` run since the last big change; R-items fixed
- [ ] `STATUS.md` says what is live and which version

## Websites

- [ ] Real domain set; canonical links, sitemap, robots.txt
- [ ] Tested on a phone (375 px) and a desktop browser; keyboard-only navigation works
- [ ] Security headers; CSP enforced (not report-only) once the console is clean
- [ ] 2FA on GitHub, the host and the domain registrar

## Engineering tools

- [ ] Every result shown carries its method, assumptions and validity range
- [ ] A calculation that fails an internal check shows as INVALID, never as a pass
- [ ] Verification benchmarks pass; validation evidence (if any) reported separately with its range
- [ ] Saved project files: schema version, validation on load, migration tested

## Apps Script

- [ ] Web-app access level is deliberate (Only me / Domain / Anyone) and recorded
- [ ] No default PINs or passwords; settings in the Settings tab or PropertiesService
- [ ] New deployment *version* created (same URL); version number in `STATUS.md`
- [ ] Sheet backed up (File → Make a copy) before a schema change
