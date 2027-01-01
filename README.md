# Move All Year: setup

## One-time setup
1. Unzip, create a GitHub repository, and upload the CONTENTS of the folder (netlify.toml at the top level).
2. In Netlify: Add new project > Import from Git > pick the repo > Deploy. (Drag-and-drop won't work: the save function needs a build.)
3. In project settings > Environment variables, add FAMILY_CODE (letters and numbers, e.g. walk2027). Then trigger a redeploy.
4. Subdomain:
   - Free: change the project name to get yourname.netlify.app
   - Your own domain: add steps.yourdomain.com under Domain management, then create a CNAME record "steps" pointing to yourname.netlify.app

Data is stored as one JSON record per person in Netlify Blobs, so redeploys don't erase it.

## Buddy icons
Add an ADMIN_CODE environment variable (different from FAMILY_CODE), redeploy, then open https://YOUR-SITE/icons.html. Don’t share that code. Locally: http://localhost:8888/icons.html with code admin.

## Invite link
Text everyone https://YOUR-SITE/#YOUR-FAMILY_CODE (for example https://yourname.netlify.app/#walk2027). Tapping it enters the code for them. Anyone who gets the link can view and edit, so keep it in the group. If you change FAMILY_CODE, redeploy and send a new link.

## Optional: iPhone auto-logging (Shortcuts app)
Menu names vary a little by iOS version.
1. Find Health Samples: Type is Steps, Start Date is today. Also filter Source to your Watch (or iPhone) to avoid double counting.
2. Calculate Statistics: Sum.
3. Format Date: Current Date, custom format yyyy-MM-dd.
4. Get Contents of URL: https://YOUR-SITE/api/steps, method POST, JSON body with code, name, date (formatted date), steps (the sum).
5. Automation tab: run it daily at 11:50 PM, Run Immediately. A locked phone may block Health access, so check that it's working.

Compare the first few results with the Health app, which merges phone and watch data.

## Good to know
- Anyone with the family code can edit anyone's steps (honor system).
- Each production deploy uses credits on the free plan, so batch your code changes.

## Test on your computer
Install Node.js 18 or newer, then in this folder run `node dev.mjs` and open http://localhost:8888/#test (family code: test).
No npm install or Netlify needed. Sample runners are saved in dev-data.json, which Git ignores. `node dev.mjs --reset` starts over. Ctrl+C stops it; restart after editing netlify/lib/handle.mjs.
Fonts, charts and confetti still need an internet connection.
