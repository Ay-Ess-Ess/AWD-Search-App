/** Text for Admin → Extension. */
export const adminExtension = {
  title: "Extension",
  description: "How the team gets the browser extension, and what it shows on airline pages.",

  status: {
    heading: "In this browser",
  },

  distribution: {
    heading: "Download and version",
    downloadUrl: "Download link",
    downloadUrlHint:
      "Where the packaged extension can be downloaded. Shown to people who have not installed it. Must start with https://.",
    minVersion: "Minimum version",
    minVersionHint: "People with an older extension are asked to update before it saves anything.",
  },

  overlay: {
    heading: "Overlay message",
    message: "Message",
    messageHint:
      "A short line shown in the bar the extension adds to airline pages. Leave empty for none.",
    characters: "{count} of {max} characters",
  },

  install: {
    heading: "Install steps",
    description: "These steps are shown to people who do not have the extension yet.",
  },

  saved: "Extension settings saved.",
};
