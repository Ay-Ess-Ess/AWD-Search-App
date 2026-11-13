/** Text about the browser extension's state, shown on Search and the admin pages. */
export const extension = {
  states: {
    ready: "Extension ready",
    signed_out: "Extension not signed in",
    outdated: "Extension out of date",
    not_installed: "Extension not installed",
  },
  version: "version {version}",
  signedOutBody:
    "The extension is installed but it is not signed in. Open the extension from the browser toolbar and choose Sign in.",
  outdatedBody:
    "This browser has version {version}. Version {minimum} or newer is required. Download the new version and reload it.",
  notInstalledTitle: "Install the browser extension",
  notInstalledBody:
    "The extension shows our cash price beside every miles price on the airline's page. Without it, the airline page opens as usual, without cash prices.",
  stepsTitle: "Install steps",
  steps: [
    "Download the extension package and unzip it.",
    "In Chrome or Edge open the Extensions page and switch on Developer mode.",
    "Choose Load unpacked and select the unzipped folder.",
    "Open the extension from the toolbar and sign in.",
  ],
  download: "Download the extension",
  noDownloadYet:
    "The download link has not been set yet. An admin can add it on the Extension page.",
};
