# AutoReel · NexFounders

A local, single-user Instagram workshop kit. Start with a short script, create a vertical video and review it before scheduling. **Beta** — use a test account for live integration checks.

[Download ZIP](https://github.com/Nandhakishore7-A/AutoReel/archive/refs/heads/main.zip) · [Instagram developer documentation](https://developers.facebook.com/docs/instagram-platform/)

## Make a video without any credentials

1. Download the ZIP. Right-click it and choose **Extract All**. Open the extracted folder.
2. Open **index.html** in desktop Edge or Chrome. Choose one of ten founder lessons. Change the brand and colours.
3. Edit the script. Each line is one scene. Use 2–10 lines, up to 120 characters each. The topic field is for AI drafts only. Edit the caption separately when changing the script.
4. Optionally add a JPG or PNG you have permission to use. Leave narration off for the first run.
5. Click **Render vertical video**. Keep the tab visible until it finishes. Rendering takes about the length of the video. Play the result and check text, facts and audio.
6. Save the video and cover. Copy your caption. If clipboard permission is blocked, select the text and copy manually. Save your work before closing or changing the script.
7. Upload manually in Instagram or continue below. The browser chooses MP4 with H.264/AAC where available. WebM fallback requires external conversion before Instagram upload. The downloaded cover is for manual use.

## Start local automation

Install [Node.js 24 LTS](https://nodejs.org/) once. Double-click **START.bat** on Windows or run `node server.mjs` from the extracted folder. Open http://127.0.0.1:4783/ and keep the terminal running. There are no npm dependencies. Close with Ctrl+C.

- **Drafting** — install [Ollama](https://ollama.com/), run `ollama pull llama3.2:3b` and start Ollama. Enter notes and click **Draft with local Ollama**. Check accuracy before using. Change OLLAMA_MODEL to another installed model if needed.
- **Narration** — enable Windows narration under sound. Requires Windows PowerShell, System.Speech and a working installed voice. If unavailable, turn it off. Each line is spoken separately. The backing loop is synthesized in your browser.
- **Privacy** — use a private folder outside shared or synced drives. The server reads credentials from .env and keeps jobs in data/studio.sqlite. Both are plaintext. Never upload your working folder, database or token. Distribute the original GitHub ZIP instead.

## Connect one Instagram professional account

1. Use a professional test account you control. In [Meta for Developers](https://developers.facebook.com/apps/), create an app with the Instagram API and **Instagram Login**. Add the test account to the appropriate app role and accept its invitation.
2. Authorize the account. Request instagram_business_basic and instagram_business_content_publish. For additional features request instagram_business_manage_comments, instagram_business_manage_messages and instagram_business_manage_insights as appropriate. Check current requirements in Meta's dashboard. External accounts may require App Review and advanced access.
3. Obtain the Instagram user ID and Instagram user access token for that same account from your app setup. Never use your password. Do not paste credentials in issues or screenshots.
4. In File Explorer enable file extensions. Copy **.env.example** to **.env** in this folder. Edit the copy in a text editor. Set IG_ID and IG_TOKEN. Set LIVE=true only when ready. Leave DM_LIVE=false. Restart the studio. Verify the numeric account shown.
5. Render a short MP4 under 40 MiB. Review it, then open **Approve and schedule**. Pick a future local time or leave blank to publish now. Check the account and confirm. A live confirmation can create a public post.
6. Refresh history. Cancel only while queued. Keep the laptop awake and online. Overdue jobs run when the server restarts with the same account enabled. A failed or interrupted job goes to **verify**. Check Instagram before archiving it or making another attempt. An expired token needs replacement and a restart.
7. After a successful post, use **Insights** for the available metrics. Record the actual Instagram permalink and results separately. The ten examples are scripts, not published posts.

## Optional private comment replies

Set DM_MEDIA to one owned Reel's numeric media ID, DM_KEYWORD to a word such as STARTUP, and DM_TEXT to the promised resource. Announce the keyword and expected reply in your caption. Only then set DM_LIVE=true and restart. This also requires LIVE=true. Existing qualifying comments from the previous 24 hours can trigger immediately.

The worker checks the first 50 comments about every two minutes. It sends up to three replies per pass, one per author per configured media ID, for exact case-insensitive matches only. Missing sender IDs are skipped. Claims are recorded before sending to reduce duplicates, so a failed delivery can be missed. Stop the server and disable DM_LIVE to stop polling. This is a limited private reply workflow, with no unsolicited outreach, ongoing chatbot or inbox monitoring.

## Tests and operating limits

Run from this folder with Node 24.

- `node --test test.mjs` exercises simulated Meta responses, upload origin restrictions, error handling and reply selection.
- `node smoke.mjs` starts a separate test server with an empty database and checks origin restrictions, disabled publishing and traffic throttling.
- For a manual acceptance test, render two short scenes. Confirm both play back, verify the downloaded file and then try one supervised test post and one keyword reply.

The loopback server accepts 16 simultaneous connections, limits HTTP requests to 120 per minute and serializes API work. Up to 12 pending or uncertain videos fit in the queue. Posts are spaced at least a minute apart within a running session. Exact video bytes are deduplicated. These local limits do not guarantee Meta quota compliance. Review failures manually.

Use one installation per person. Never expose port 4783, tunnel the server or run it as shared hosting. Anyone with access to your machine could read its files or control it. Protect your device, revoke leaked tokens and delete private data when finished. Deleting the database also clears queued work and reply deduplication history. Disable live automation before resetting.

This version uses a browser renderer and a Node worker. It has no automatic web research, stock footage search, n8n requirement, managed OAuth flow or cloud service. Live API compatibility and account permissions must be validated before a workshop.
