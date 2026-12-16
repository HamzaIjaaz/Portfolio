# Portfolio

A one-page full stack developer portfolio with a contact form backend. It has no dependencies and no build step.

## Run it

```bash
npm start          # or: node server.js
# → http://localhost:3000
```

You can also open `index.html` directly. Everything works except the contact form backend: without the server, the form opens the visitor's email app instead.

## Files

| File | What it does |
| --- | --- |
| `index.html` | All content: hero, info, stack, projects, case studies, contact |
| `styles.css` | Design system. The accent colour is `--accent` and `--accent-rgb` at the top |
| `assets/desk-on.jpg`, `assets/desk-off.jpg` | Hero background with the lamp on and off. Replacements must be 1672×941 so the click areas and code panel stay aligned |
| `script.js` | Scroll reveals, counters, hero lamp switch and typed code, parallax, marquee, cursor, filters, form |
| `server.js` | Serves the site and accepts `POST /api/contact` (validation, honeypot, rate limit) |
| `data/messages.json` | Created on first submission and holds every contact message |

## Make it yours

- **Content:** every project, client, number and job on the page is sample content. Replace it with your own.
- **Name and email:** search `index.html` for `Alex Rivera`, `Alex` and `alexrivera.dev`. The code typed on the monitor is the `CODE` list in `script.js`.
- **Résumé:** put your PDF in this folder as `resume.pdf`. Both résumé buttons link to it.
- **Local time:** change `TZ` in `script.js` (it is currently `Europe/Lisbon`) and the city in the hero badge.
- **Email notifications:** `server.js` has a hook point in `handleContact` where you can forward messages with Resend, Nodemailer or a Slack webhook.
