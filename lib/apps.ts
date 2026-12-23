export const apps = {
  countMyShift: {
    name: "Count My Shift",
    subtitle: "Tip Tracker",
    path: "/count-my-shift",
    storeUrl: "https://apps.apple.com/app/id6814605499",
  },
  steadyRounds: {
    name: "Steady Rounds",
    subtitle: "Boxing Timer",
    path: "/steady-rounds",
    storeUrl: "https://apps.apple.com/app/id6814609737",
  },
  jobAlbum: {
    name: "JobAlbum",
    subtitle: "Timestamp Camera",
    path: "/jobalbum",
    storeUrl: "https://apps.apple.com/app/id6814814479",
  },
  nightShow: {
    name: "Night Show",
    subtitle: "Party Games",
    path: "/night-show",
    storeUrl: null,
  },
  armrest: {
    name: "Armrest",
    subtitle: "TV Remote",
    path: "/armrest",
    storeUrl: "https://apps.apple.com/app/id6827177752",
    playUrl: "https://play.google.com/store/apps/details?id=com.aldoleka.armrest",
  },
  quill: {
    name: "Quill",
    subtitle: "Calorie & Macro Diary",
    path: "/quill",
    storeUrl: "https://apps.apple.com/app/id6848796186",
    playUrl: "https://play.google.com/store/apps/details?id=com.aldoleka.quill",
  },
  edgarReader: {
    name: "Edgar Reader",
    subtitle: "SEC 10-K Filings",
    path: "/edgar-reader",
    storeUrl: "https://apps.apple.com/app/id6843453347",
    chromeUrl:
      "https://chromewebstore.google.com/detail/obbkeiaeaboofjobngdeahebgiacpfgo",
    playUrl:
      "https://play.google.com/store/apps/details?id=com.aldoleka.edgarreader",
  },
  dineMio: { name: "DineMio", websiteUrl: "https://dinemio.com" },
  ringBrio: { name: "RingBrio", websiteUrl: "https://ringbrio.com" },
  lekasoft: { name: "Lekasoft", websiteUrl: "https://lekasoft.nl" },
  rogersDeepValue: {
    name: "Rogers Deep Value",
    websiteUrl: "https://rogersdeepvalue.substack.com",
  },
};
// Set storeUrl to the PUBLIC apps.apple.com listing when each app is available.
// A TestFlight invitation or a private App Store Connect record is not a store URL.
// playUrl (Armrest, Quill and Edgar Reader) is the PUBLIC Google Play listing of the Android app.
export const contactEmail = "hello@aldoleka.com";
export const supportEmail = "help@aldoleka.com";
