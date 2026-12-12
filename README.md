# AutoReel

A local studio for turning short scripts into vertical videos. **Demo mode is the default.** No account, subscription, remote server or API key is required to create a clip or simulate a keyword reply.

## Quick start on Windows and macOS

1. On GitHub select **Code → Download ZIP**. Extract the ZIP and open the extracted folder.
2. Open **index.html** in a recent desktop Chrome or Edge browser. This standalone version cannot access Instagram.
3. Pick a lesson. Change the brand, script, caption and hashtags. Each line is one scene. Use 2–10 lines, up to 120 characters per line. Topic changes affect AI drafting only.
4. Optionally add a photo you own. Click **Render vertical video**. Keep this tab visible and the computer awake. Rendering takes about the duration of the clip.
5. Play the preview. Click **Save video**, **Cover PNG** and **Copy caption**. Save before editing or closing the tab. If clipboard permission is blocked, select and copy manually.
6. Scroll to **Comment to DM**. Try STARTUP, then an unrelated word. The simulation sends nothing.
7. A browser with H.264 and AAC support can create an MP4. If it selects WebM, use another supported browser or convert for manual posting. Live scheduling accepts MP4 up to 40 MiB. The cover download is for manual use.

## Optional local server

Install [Node.js 24 LTS](https://nodejs.org/). Windows users can double-click **START.bat**. On macOS open Terminal, type `cd ` with a trailing space, drag the extracted folder into Terminal, press Return and run `node server.mjs`. Open http://127.0.0.1:4783/ in Chrome or Edge. Stop with Ctrl+C. No npm install is needed.

- To draft from a topic, install [Ollama](https://ollama.com/) and run `ollama pull llama3.2:3b`. Start Ollama, enter verified notes and click **Draft with local Ollama**. Check every claim.
- Optional Windows speech requires PowerShell and a working installed System.Speech voice. If speech fails, uncheck narration. The background music is synthesized locally.
- Treat this like a personal desktop app. Keep the folder private, preferably outside shared or synced drives. Never expose the port, tunnel it or share one installation.

## Optional real Instagram test

1. Use your own professional Creator or Business test account. At [Meta for Developers](https://developers.facebook.com/apps/) create or select an app, set up **Instagram API with Instagram Login**, add the account as an authorized tester if required and accept its invitation.
2. In Instagram API setup authorize the account and generate an **Instagram user access token**. Copy the numeric Instagram user ID for the same account. Do not use the app ID, username, password or a Facebook Page token.
3. Check permissions in [Meta's current documentation](https://developers.facebook.com/docs/instagram-platform/). The relevant scopes include instagram_business_basic, instagram_business_content_publish, instagram_business_manage_comments and instagram_business_manage_messages. Insights require the applicable insights permission. Test roles, app review, access level and token expiry affect availability.
4. In the local server page expand **Connect Instagram**. Enter the ID and token only there. Decline browser password saving. Click **Verify account**. Check the returned username. This read-only check cannot prove write access.
5. Render a short MP4, check the content, then open **Approve and schedule**. Select local time or leave blank for now. Confirm only if you want a real post. Refresh history to see the result. Leave the server awake. Cancel queued jobs before they start. After a restart, paused jobs require explicit resumption. Overdue jobs can publish immediately on resume.
6. If a job says **verify**, check Instagram before archiving it. AutoReel never automatically retries an uncertain post. A successful job supplies its real media ID to the Reel selector. Use **Insights** when available.
7. To test private replies, describe the keyword and expected reply in the caption. Select the published Reel, review the keyword and private reply, then click **Enable live replies** and confirm. Only enable for a Reel you own. From a different authorized test account leave one new exact keyword comment. Allow a few minutes and check message requests. Click **Stop replies** when done. Changing fields alone does not update a live rule.
8. Stop the server to disconnect. Closing a browser tab alone does not stop it. The app stores no token in files or browser storage. Renew expired credentials through Meta. Never submit your credentials to chat, GitHub, bug reports or screenshots.

## Limits and checks

- One local account and one active reply rule. Polling checks the first 50 comments roughly every two minutes when the worker is free. Only comments since activation and under 24 hours old qualify. Up to three replies per pass. One attempt per author per Reel. Comments with missing sender IDs, older pages and failed sends can be missed. No unsolicited messaging or general inbox bot.
- The server binds to loopback, limits connections to 16, accepts up to 120 requests per minute and serializes API work. Up to 12 pending or uncertain videos. Exact files are deduplicated. Posts are spaced at least a minute apart within one session. These local controls cannot guarantee Meta quota compliance.
- Private SQLite data under data/ includes captions, account and media IDs, pending videos and hashed reply claims. It is not encrypted. Distribute a fresh GitHub ZIP, never a used installation. The app ignores old .env files. Remove old credentials from your computer separately.
- Run `node --test test.mjs` for simulated API tests and `node smoke.mjs` for HTTP checks. Run `node video-test.mjs "path-to-browser-executable"` for browser export and decoding. GitHub Actions runs these checks with synthetic inputs and no Instagram credentials.
- This is a single-user beta. Test an actual post and reply before teaching the live integration. No Instagram results or audience metrics are bundled.