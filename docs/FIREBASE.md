# Firebase deployment status and free alternatives

Updated 28 November 2026, Asia/Kolkata.

The user authorized a separate Firebase project. Project `lifeos-abhishek-20261127` (display name LIFEOS, project number 606167429659) was created successfully and is recorded in `.firebaserc`. The existing SinglePageNotepad and testfire projects were not changed.

Project console: https://console.firebase.google.com/project/lifeos-abhishek-20261127/overview

Billing is disabled and the user explicitly requested a free solution. No Cloud Run service, Cloud SQL instance or paid infrastructure was provisioned. No Hosting version containing the application was deployed. The original local Docker/native environments remain available, and the selected Free Render + Free Neon alternative is live at https://lifeos-kya9.onrender.com. Creating the Firebase project does not mean the full application is online.

## Why the existing application cannot run wholly on free Firebase

Firebase Hosting can serve Angular assets. The existing Java backend needs a container runtime, and PostgreSQL needs a database service. Firebase's documented Cloud Run integration requires a linked Cloud Billing account (Blaze). A frontend-only upload would leave login, timers, transactions and reports without their backend, so it has not been presented as a working deployment.

Firebase Hosting forwards only the specially named `__session` cookie to dynamic backends. LIFEOS currently uses `LIFEOS_SESSION` and `XSRF-TOKEN`; a Cloud Run rewrite deployment therefore also needs an implemented and tested session/CSRF adaptation. No authentication change has been made merely to bypass the billing blocker.

References: [Cloud Run integration](https://firebase.google.com/docs/hosting/cloud-run), [cookie forwarding](https://firebase.google.com/docs/hosting/manage-cache), [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans).

## Free options

| Option | What it provides | Requirements and limits |
|---|---|---|
| Render Free + Neon Free | A hosted version preserving Angular, Java and PostgreSQL | Free accounts/connections for both providers; package frontend and API behind one origin, fit the app into Render's 512 MB limit, configure TLS database access and secrets, then run acceptance tests. Render sleeps after 15 idle minutes and can restart services. Neon applies storage/compute/network quotas. This is a hobby/demo option, not an always-on production guarantee. |
| Existing Docker + temporary Cloudflare Quick Tunnel | A public HTTPS preview served from this computer | Install/run cloudflared, use the tunnel hostname as the allowed frontend origin, enable Secure cookies, and test through that URL. The computer, Docker and tunnel must remain running. The hostname changes between runs and there is no uptime guarantee. No tunnel has been started. |
| Firebase-only free redesign | A different implementation using Firebase-native services | Substantial redesign around Firebase Authentication/Firestore and client security rules. It would replace the existing Java/PostgreSQL deployment and require a new correctness/security review. |

For Render + Neon, serving UI and API together avoids the current Firebase cookie-forwarding restriction and cross-site cookie problems between unrelated default provider domains. Firebase Hosting could redirect to the working Render application; its default domain would not be the full app's serving origin.

At verification, Render documents 512 MB Free web instances, 750 free instance-hours per workspace per month and spin-down after 15 minutes; its free PostgreSQL expires after 30 days, so it should not be the permanent LIFEOS database. Neon currently lists 1 GB storage, 100 CU-hours and 5 GB public transfer per project on Free. These provider limits can change; recheck them before provisioning.

Follow-up: the user selected Render + Neon, connected both providers, confirmed the Render workspace, and subsequently authorized public repository visibility. The public repository https://github.com/abhideole17/lifeos is deployed at https://lifeos-kya9.onrender.com. Public smoke and all four hosted browser tests, including rendered styles, passed after correcting the stylesheet loader. See [the deployment evidence and configuration](RENDER.md). Firebase billing remains disabled.

References: [Render Free](https://render.com/docs/free), [Render Docker hosting](https://render.com/hosting/docker), [Render pricing](https://render.com/pricing), [Neon plans](https://neon.com/docs/introduction/plans), [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).
