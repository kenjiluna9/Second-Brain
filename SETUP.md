# Setup (browser only, no Node or Git)

1. console.firebase.google.com: create a project (Spark plan).
2. Authentication > Sign-in method: enable Google.
3. Firestore Database: create it in production mode. In Rules, paste `firestore.rules`, put your Gmail in place of `YOUR_EMAIL@gmail.com`, publish.
4. Project settings > Your apps > Web: register an app and copy its values into `config.js` (Notepad works).
5. dash.cloudflare.com > Workers & Pages > create a Pages project by uploading files (direct upload). Upload this folder.
6. Firebase Authentication > Settings > Authorized domains: add your `something.pages.dev` domain.
7. Open the site, sign in, tick a habit, reload: it should still be ticked.
8. Open `/habits.test.html` on the site: it should say PASS.
9. Samsung phone: Chrome > menu > Add to Home screen. Chromebook/Windows: install icon in the address bar.
