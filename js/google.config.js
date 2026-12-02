// LIFE/OS — Google Calendar: this app's client IDs from Google Cloud (APIs & Services → Clients).
// Not secrets: every page and app that signs in with Google shows its own.
//
// - GOOGLE_CLIENT_ID: a "Web application" client whose JavaScript origins list where LIFE/OS runs
//   (the website, and 127.0.0.1:8765 for the Mac app). The client secret Google shows next to it
//   is never used and never goes here.
// - GOOGLE_IOS_CLIENT_ID: an "iOS" client with the iPhone app's bundle ID (com.mintiuan.lifeos).
//   It has no secret. The iPhone project reads it from here to register the address Google
//   returns to (../life-os-ios/tools/google-scheme.sh, run by `npm run sync`).
//
// Empty: Settings doesn't show Google Calendar there (the web without the first, the iPhone app
// without the second).
export const GOOGLE_CLIENT_ID = '';
export const GOOGLE_IOS_CLIENT_ID = '';
