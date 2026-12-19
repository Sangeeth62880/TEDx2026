export const TODO = "TODO:" as const;

export function tba(value: string = TODO) {
  return !value || value.startsWith(TODO) ? "TBA" : value;
}

type Pending = typeof TODO;
type Source = `https://${string}` | "docs/PLAN.md";
type Sourced = { source: Source };

export type LocalPhoto = Sourced & {
  original: `https://${string}`;
  base: `/${string}`;
  alt: string;
  width: number;
  height: number;
  blur: `data:image/webp;base64,${string}`;
  dominant: `#${string}`;
};

export type EventStatus = "soon" | "open" | "soldout";
type EventDetails = Sourced & {
  title: "ANOMALY";
  year: number | Pending;
  date: string;
  calendarDate?: string;
  time: string;
  venue: string;
  status: EventStatus | Pending;
  ticketUrl: `https://${string}` | Pending;
};

export type Edition = Sourced & {
  year: number;
  title: string;
  name: string;
  theme: string;
  description: string;
  date: string;
  time?: string;
  venue: string;
  ticketUrl?: `https://${string}`;
  ticketStatus?: string;
  photos: LocalPhoto[];
  speakers: Speaker[];
};

export type Speaker = Sourced & {
  slug?: string;
  hidden?: boolean;
  name: string;
  role: string;
  org: string;
  talk: string;
  bio: string;
  photo?: LocalPhoto;
};

export type TeamMember = Sourced & {
  name: string;
  role: string;
  photo?: LocalPhoto;
  groups: ("Core Team" | "Tech Team")[];
  batch?: string;
};

export type MerchItem = Sourced & {
  name: string;
  description: string;
  price: `₹${number}`;
  images: LocalPhoto[];
  sizes: ("XS" | "S" | "M" | "L" | "XL" | "2XL" | "3XL")[];
  availability: string;
  url?: `https://${string}` | typeof TODO;
  purchaseSteps: string[];
  checkout: "on-site";
};

type Link = Sourced & { label: string; url: `https://${string}` };
type HistoricVenue = Sourced & { name: string; address: string; mapUrl: `https://${string}`; mapEmbed: `https://${string}`; parking: string };

export type SiteContent = {
  event: EventDetails;
  about: Sourced & { statement: string };
  editions: Edition[];
  speakers: Speaker[];
  team: TeamMember[];
  merch: MerchItem[];
  merchUrl?: `https://${string}`;
  contact: Sourced & {
    email: string;
    people: (Sourced & { name: string; role: string; phone: string; href: `tel:${string}` })[];
    socials: Link[];
  };
  footer: Sourced & {
    contactHeading: string;
    contactLabel: string;
    venueHeading: string;
    venue: HistoricVenue;
    copyright: string;
    socialHeading: string;
    licence: string;
  };
  archiveNavigation: Link[];
  partners: (Sourced & { name: string; label: string; logoSource: `https://${string}` })[];
  pendingArchive: Sourced & {
    speakers: Sourced & { heading: string; label: string; entries: Speaker[] };
    gallery: LocalPhoto[];
  };
};

const photos = {
  "archive/2019/photo-1": { source: "https://tedxcusat.in/#journey", original: "https://tedxcusat.in/images/event1.webp", alt: "UN-QUINTESSENTIAL", base: "/archive/2019/photo-1", width: 1080, height: 485, blur: "data:image/webp;base64,UklGRq4AAABXRUJQVlA4IKIAAACwBACdASoYAAsAPtVapUwoJSOiMAgBABqJbACdMoMlj0ddvx9RTRr3vzVJp1fQAP70NTdOZ/5Bi/mmAIcmfsa0Xp8d2xPYFrekndr2aROZS7oHey+MdTCvief4T1LlEMi5AJReIJArsPzctp8uEk1NyTN7GPRkyvOTni/PYwmAs4Z5ARUt+RRo9cTBylOMGVEt85DqhQkMahQnfpPiw2sAAAA=", dominant: "#080808" },
  "archive/2021/photo-1": { source: "https://tedxcusat.in/#journey", original: "https://tedxcusat.in/images/event2.webp", alt: "PAUSE. RESET. RESTART.", base: "/archive/2021/photo-1", width: 1080, height: 808, blur: "data:image/webp;base64,UklGRo4AAABXRUJQVlA4IIIAAABwBACdASoYABIAPtVeqk4oJSQiKAqpABqJZQC90A684J1Qq8ljZGP29kAWgAD8cOpVvbbPuixcj5X2sOk+Aed+VcTkz1y9+GZ71s5NQOBBcWyKBwLChq+eozJcwiVud9PS9c6c+Zp+kh/2j9hAt8+/mXlluqA2Bs8Og96iLGVytDAA", dominant: "#b8a898" },
  "archive/2022/photo-1": { source: "https://tedxcusat.in/#journey", original: "https://tedxcusat.in/images/event3.webp", alt: "TRANSCENDENCE: Beyond All Bounds", base: "/archive/2022/photo-1", width: 1080, height: 808, blur: "data:image/webp;base64,UklGRtAAAABXRUJQVlA4IMQAAABwBQCdASoYABIAPtVgqE6oJaOiKAqpABqJYwBV0LwAMkWOTCtlbyvHwwb9/vDujFQR41oAAP55ATgbYOvQ6ElHbR6G6T2xsf9Pb1m6p+HGKnBVpEsmrK8B181c8K6+211d+TBlHSZAKJXZpR4zXBzSrIB98xdUSLGTCB04/oARcjPP7WNuZCsAmqOnXNrPbbD6DvEXcjs0aTFEQ6UfAxyfwTQAvcDfejh/lnTdp918KlukaioI8HmzjWBEJIOIRbHgLAAA", dominant: "#080808" },
  "archive/2023/photo-1": { source: "https://tedxcusat.in/#journey", original: "https://tedxcusat.in/images/event4.png", alt: "DIVERGENCE: Reframing Radical", base: "/archive/2023/photo-1", width: 1080, height: 720, blur: "data:image/webp;base64,UklGRs4AAABXRUJQVlA4IMIAAACQBACdASoYABAAPtVWpEwoJKOiMAgBABqJbACdMoAlvRgBDvs3d7aMAy5y18AA/vaMvSh21dWeCmm6N4QWiWChsryHnkkdK1BjLWxx6IwEwpXh4wv6o48cXQgnoz0EORkpx57kcZZho386sK3UeJcrDp7XXj+byW97n9G5gaT48ZTviA+tF/PtYLvCPMw5GaJo9cf/4JXdorLbdgH8YA3E6C1qLJBPFw1eDz3ijNovRryt0KwHCsFEb/sv6VcezuIAAA==", dominant: "#080818" },
  "archive/2024/photo-1": { source: "https://tedxcusat.in/#journey", original: "https://tedxcusat.in/images/photo6.jpeg", alt: "Kaleidoscope: Alchemy of Voices", base: "/archive/2024/photo-1", width: 4608, height: 3072, blur: "data:image/webp;base64,UklGRtgAAABXRUJQVlA4IMwAAACwBACdASoYABAAPtVWpEwoJKOiMAgBABqJYwDG9ywYYJnAW+t+Y12FHvFZHy4AAP7fJmxeEp1XthEDl2WX7Hgda8YwVgAGftL3OW76oJlVDsVs7GVBW/95q8EntccQsqFSo25eA/ysz2hcxiU3/HxR1vmoF81CXvEA1Kkvznjqu+OP/yfJMl0WTh60y5Q1Gc/qQa0owaDMIvIAFX9SBckC/d9t0AsQLKvTln4Nl+/dQln/j1P8UMx137r4Mck6dv5ZpjyG6Qt8gJJLEAA=", dominant: "#e8e8e8" },
  "archive/2024/speaker-p-r-poduval": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/prevspeakers/poduval.png", alt: "P. R. Poduval", base: "/archive/2024/speaker-p-r-poduval", width: 332, height: 413, blur: "data:image/webp;base64,UklGRlYBAABXRUJQVlA4WAoAAAAQAAAAFwAAHQAAQUxQSIgAAAABuS5E9D80cCNJchyBU8/gIdyASdCgQuP096OfGNBtwMboE2tAO7B6xARMwO7EmN3d7T7Su213m2tbGybyhv1s7oFDhVoizSQ2xVYhFsG+gwmVMP+6hFlsoCDYQiXMAROmwsiE+ScaDJyBqvpHWmuFVtJMBGvNwjc7p45ODuJCUugzpJB0NbEHVlA4IKgAAABwBQCdASoYAB4APtVapUwoJSOiMAgBABqJZwAIFXiAGOp25PZ2pdix1ej/dGGzUpSw4yl8AP7D8nFwZVHVPJx9+yTmHkO+9sx4e/9rQrFA/QD7XemSu7amtoge7Nqtn2KlmVR7JPsshTEkvQMm9I9ANBewdCq1t6M8oLfL3poWNwlHUuf0dQkt3V957Ir8piiCoNoWocy6+1xrwXRQo9rg9MBtUugAAAA=", dominant: "#b8b8b8" },
  "archive/2024/speaker-hani-musthafa": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/prevspeakers/hani.png", alt: "Hani Musthafa", base: "/archive/2024/speaker-hani-musthafa", width: 332, height: 413, blur: "data:image/webp;base64,UklGRkgBAABXRUJQVlA4WAoAAAAQAAAAFwAAHQAAQUxQSIoAAAABuS5E9D80cCNJlhUF9+kZFmIGNiEho93SI5rdNaDbgBcj78QzoB0YPWICJuB0bqZsu1xTVXZl2dw7OjCRT6yblTdONHpr0EwiO1McHUBaBPsFJlTC/OMSZnGAgmALlTAHTJgOIxPmbwwYOAPV9YeMMRqjpaUI9p6ND4sLV3cX8S9JIUkhhaQHnwFWUDggmAAAAJAFAJ0BKhgAHgA+1WKpUCglI6KoCAEAGolpAAAudi9sbmP/CeLxyJIaLe9XNo/E1YuofI2AAP7RFhN9D6KiFYZnzWhXryF8fN8b2JleG6CyuEL2qPFSDidSEPDjNbZfCpTIStfA+6/nAOx46npBKCdVc9BHiP8pK2mWMHv+v3tsKM2Cul4JHHUu4tsteCA0i+c6/nY5AAAA", dominant: "#282828" },
  "archive/2024/speaker-dr-venu-vasudevan-ias": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/prevspeakers/venu.png", alt: "Dr. Venu Vasudevan IAS", base: "/archive/2024/speaker-dr-venu-vasudevan-ias", width: 500, height: 619, blur: "data:image/webp;base64,UklGRlgBAABXRUJQVlA4WAoAAAAQAAAAFwAAHQAAQUxQSIIAAAABuS5E9D/guJEkRaqe6mX31sg1737YcHyL/4gJUNu2DSMBmXrOmKq3RBVSSpF6DyAlBpMRwRwd0E0rfSPglwSigFkWDpKYBQWYKbndEOYhoHA7SkmrhiUpYed/XlJm5pcd+M8pfZC+SQCJwIEQn5f8CbU7ODE3xjhnnHHuY4FgTDgDVlA4ILAAAACwBQCdASoYAB4APtVgpk8oJSMiKAqpABqJaQAAKsy69M4bz0QMYH4+/fjBQfIhakilUloSPyAA/uB6Z3nTI8c+9Z+56mgZL2EmWsop7WDXOxdG+IL/wSmXdcjyydp9pRAbeH4n1dGcdDo33Hze5XwN0yItutaYeNJW6tGeBLJUfbI8VN60QrLRLAOtelRu4Rg1bJ4mXWhxoKGuS4P6p33heSNFUDFqpISB2MAXZcmAAA==", dominant: "#080808" },
  "archive/2024/speaker-arvind-venugopal": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/prevspeakers/arvind.png", alt: "Arvind Venugopal", base: "/archive/2024/speaker-arvind-venugopal", width: 332, height: 413, blur: "data:image/webp;base64,UklGRngBAABXRUJQVlA4WAoAAAAQAAAAFwAAHQAAQUxQSIgAAAABuS5E9D80cCNJchyBU8/gIdyASdCgQuP096OfGNBtwMboE2tAO7B6xARMwO7EmN3d7T7Su213m2tbGybyhv1s7oFDhVoizSQ2xVYhFsG+gwmVMP+6hFlsoCDYQiXMAROmwsiE+ScaDJyBqvpHWmuFVtJMBGvNwjc7p45ODuJCUugzpJB0NbEHVlA4IMoAAACQBQCdASoYAB4APtVepE4oJSMiKA1RABqJaQAFEv3fHEGcRRLw4qwSXaTzS3qzsTXyHC0tAAD+4zB7VDtFAvg6fjprJtm9qILZKnHVy9iedYOhXhkun8Q54j7ohHua/5F9tg2MuBSdKlMZLbjSfVVwpxTgMHANOxo19Yi3e7SEKd+jwu2bFhcZjq9g6G4rAU+MvDeLQK/8mxAMvSuapfgQ1Mejg1SPeFtuFjPLEWR2TfEN8x8N6K9Ql6PtF8gYJxY8Tftdzzz5FgAA", dominant: "#080808" },
  "archive/2024/speaker-siddhi-mahajankatti": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/prevspeakers/sidhi.png", alt: "Siddhi Mahajankatti", base: "/archive/2024/speaker-siddhi-mahajankatti", width: 335, height: 417, blur: "data:image/webp;base64,UklGRmoBAABXRUJQVlA4WAoAAAAQAAAAFwAAHQAAQUxQSIYAAAABuS5E9D/AqLZtJfe++/Fk9KQBqRgycncLEDEBCty2UTqmw1/kHRFHZNd3coRJIpMSuEM9kEZoRHQAnTlCRuiWawYA8CLogZLRuwGA3G95gslPgtG7YwTm9bR80TJ5+/3//b/0ZKEeTCYTAJicY+KYERCZa38Cocqk0Ks1epPRjvYrDQaTElZQOCC+AAAAUAUAnQEqGAAeAD7VXqpOqCUkIigKqQAaiWkAA+cjNwJkMXkH10Q2qXhg6SVDKfNyumcwAP7hBYs4YkLHrw2q93m637waJpMzM2brhguRpX2sW5e3h/qn51mN6O8X+LMc1lMTuW6JJWflJbKCgtYgsaIcfBTWLMmSU86IWeTFM5i569deJg0B2fab0lC6+a93EE3wEmBGWeYI3Us4+uw/S+gx45aqOigxtFPevyO51dfTqO/SH/pv+DhYPfYAAA==", dominant: "#c8c8c8" },
  "archive/2024/speaker-anantharaman-ajay": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/prevspeakers/anantharaman.png", alt: "Anantharaman Ajay", base: "/archive/2024/speaker-anantharaman-ajay", width: 332, height: 413, blur: "data:image/webp;base64,UklGRpIBAABXRUJQVlA4WAoAAAAQAAAAFwAAHQAAQUxQSIgAAAABuS5E9D80cCNJchyBU8/gIdyASdCgQuP096OfGNBtwMboE2tAO7B6xARMwO7EmN3d7T7Su213m2tbGybyhv1s7oFDhVoizSQ2xVYhFsG+gwmVMP+6hFlsoCDYQiXMAROmwsiE+ScaDJyBqvpHWmuFVtJMBGvNwjc7p45ODuJCUugzpJB0NbEHVlA4IOQAAAAwBgCdASoYAB4APtVep00oJSOiMBgIAQAaiWkACwBHAhGggYsWnfggurQv5L3MXHMd/kO4ACAP5vIQAP7q5WVK2UAyKT0wQWPtNH+Ka1LKRvZ8LtwnNv4OVTHEK9KMKodPsGOpZXEPSTeQmb+WZ5S6aVRh8aO7cf/F6fXaVLoU33IwkciQCYwrkHsYqX4SENrS4YVgfsCezLn/0DEP5pzXtXfJPQToUbSJere/RISyePz6mNqL43a+H3/4pDXYnTKuLX9LT7z39sPwn4wpBYSlZhdpqs42BJl357O0XqJLv0UAAAA=", dominant: "#484848" },
  "archive/unassigned/speaker-sujith-vaassudev": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/speakers/Sujith.jpeg", alt: "Sujith Vaassudev", base: "/archive/unassigned/speaker-sujith-vaassudev", width: 590, height: 787, blur: "data:image/webp;base64,UklGRh4BAABXRUJQVlA4IBIBAAAQBgCdASoYACAAPtVeqk4oJSQiKAqpABqJagCdAY0gbqaaIc+Ay6nye6ARDS7WOqIDQ++22lOqTQAA/uXUeWryZDYxqFw+lHkkKqWuKY4SasBGKVmCum1YcSzVGUZtBSaCuRgDLpSSIIFmsk/82iZdJV9cUhoL+nl4MGvlSv/e+bJ29HwUwp+Z6YuMC+OtXxIzw9V6DLgEUqHMj+ldNn3OZKTMdV93f0mIm1+tDHptLKYZuPaZ9+NFf67lEwb/G3lrp7Bq9ge4+uKDie+FhHNH2AwlHORlVXwSxQ+ZM3UQ3uidUmqJ4wQeke4S1XQ3nAtKOFI1RGEFC/IkLf1uSd9bMD93uOSoPO2r3ok7FEbEAAAA", dominant: "#385898" },
  "archive/unassigned/speaker-kaif-muhammad": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/speakers/Khaif.jpeg", alt: "Kaif Muhammad", base: "/archive/unassigned/speaker-kaif-muhammad", width: 2624, height: 3499, blur: "data:image/webp;base64,UklGRqIAAABXRUJQVlA4IJYAAADwBACdASoYACAAPtVSpkwoJCOiMBgMAQAaiWMAyyxX73ezjy1vGS/uEPz3minNcAAA/vrtT7G5SuU1UvdudsAw3bhhc2p+QdJjkRRHEMYa6XlsCkY3V96YBh0bG0sVolfVrbNiUByhU0yp9BZATLolVDKXFXhTpHeoLcA1h30qxNW7oV0sydR03mp7EE4++iXoBTQAAAA=", dominant: "#080808" },
  "archive/unassigned/speaker-aparna-premraj": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/speakers/Aparna.jpeg", alt: "Aparna Premraj", base: "/archive/unassigned/speaker-aparna-premraj", width: 684, height: 913, blur: "data:image/webp;base64,UklGRl4BAABXRUJQVlA4IFIBAACQBwCdASoYACAAPs1Sn0wnpKKiMAwA8BmJbACdMoR5j3bhdF2vy+tADBR7Mr5AEapBv35vj1J4PKkS8xNCJQXzsdd5XXQA/vRNKVuSIOEpjJZsnQ3M05kDgu8J6m7i8Mkp+NfvYC1DH6CYU8E18ut7+HbrvohkIJyPB7JF39eMcBWM+yjVrN87Dd3WxZJnMZ6SOj6H5eFor9CPuUa+UVsIhPtdC2QbLHVQjgnRZgunHKHMPOYx4Gq5JJWTIhgAslH5CvZpV8W7uoyCPfb0I2OpgDzQyE1DMEdGr0q5v9zYjL6X6AAFDiem0cmC9P1X6SqfDeBYG5AzHU2RHbOwQL4pP0iY37lDRIy9ynSJav4U7+GUi2eCKKavjv++xl83ZL46r7ZXpj1sil6O88kpJqmWIkqtEYdiaZrxvt463tmNn2LVi5OCy7/S6WjR4Ev/5k/AAA==", dominant: "#080808" },
  "archive/unassigned/speaker-ahmad-al-kaashekh": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/speakers/Ahmad.jpeg", alt: "Ahmad Al Kaashekh", base: "/archive/unassigned/speaker-ahmad-al-kaashekh", width: 678, height: 904, blur: "data:image/webp;base64,UklGRjQBAABXRUJQVlA4ICgBAABwBgCdASoYACAAPtVap02oJKOiMBgIAQAaiWYAnTKEf4CAIJDW5kP38AF/JgmKHMwrByRdM6zWOi1A0MAA/IotnbTiRj52GOpvuoJ8+BhfWE1tHnlmsbzh3CcT829U0daBoeeaOq70hZKCfh2+WmznbBFXTiGTA+MqdGTaaisFKzj4akHoOLyghktHulps+g3iVvzW7vUKuNVpRWDdQOfFND1TGQ9//RUKxurouyu4kZNdyLaOsSPpHkq0SUVMPNv0kB55T3msDmt8VV24bRn1e8G81W2Xne2PSXvisxE0GZW6Dzs80jwgU6g5QfLO9HNybxhb+RLVMDxtyJIoxVIAOLJASCzdOkp4rDeU5ddD88Ytb912IxmW7TJb+74z0a/CohhWPwAAAA==", dominant: "#d8c8b8" },
  "archive/unassigned/speaker-dr-fahed-vp": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/speakers/Fahed.jpeg", alt: "Dr. Fahed VP", base: "/archive/unassigned/speaker-dr-fahed-vp", width: 880, height: 1174, blur: "data:image/webp;base64,UklGRg4BAABXRUJQVlA4IAIBAADQBQCdASoYACAAPtVYo0woJSMiMAgBABqJbAC7L1yVjQyY42UmRn/OarR51QVfyWDSU7sOwsWYAP6wBUmOY+CNDhcnZjNPjfIcYEHoyvTZricdokfI42qgsn8u985vmfjGVflj2W+Ia7NXQ3I6/xpZ+O5Z9bDaeLFmgwFGLoQHrJpPx7XRTFHUGA76DGVy5yF+eb3HVY8wfFuzCMOrhos9F6TIz3ur2YeaELiVg5mFbiKYhY5Hlrfu2yU3BqD/BrE8GgfWIB+gPZa5uiEC2RZ5sYyjbULKfX2u1TKbEtn+TtDhROnf5XYT5roJ5z2rz/m9zDl/1CcnQ0CyRHRTF3GAAAA=", dominant: "#181818" },
  "archive/unassigned/speaker-sreeraj-gopi": { source: "https://tedxcusat.in/#speakers", original: "https://tedxcusat.in/speakers/Sreeraj.jpeg", alt: "Sreeraj Gopi", base: "/archive/unassigned/speaker-sreeraj-gopi", width: 816, height: 1088, blur: "data:image/webp;base64,UklGRkYBAABXRUJQVlA4IDoBAACwBgCdASoYACAAPtVepk0oJSOiMBgIAQAaiWwAnTLs+07mGIgQCqQKzHs5yRW/MmMDusfPp/YEPek0j3Tn4AD+x1gqpvOP+hEh4F88g3VVO8phvYWqWW1Tv0aCN52/lwTPkPUYDQ3CbqSfBZ+FpNReaQ/WdyFh6PXcTn54OBy+Vj0CfQfjE+MwWUodldtso2AuJbcCaOD34yogHeQATEXXxY9IokY8TTmIKjsdIehKDOqW32lW5kk4xKd6vdyQIKH4YnEpgk1f0QYCeh9Qv4IEWR0fkqh6MzgzJ/49rr1CD/Fya/LfR5RqRiiuwC0czWe7dzoi4dFvcTFsDAaRFLWaHQD50Nxjwei6A8MdkHAL98udqy7gyih7l3a24ndalwqHIqfy4N00j/7An3ckb2C/d2gvnSvX8650AA==", dominant: "#383848" },
  "archive/unassigned/gallery-3": { source: "https://tedxcusat.in/", original: "https://tedxcusat.in/images/photo3.jpeg", alt: "gallery", base: "/archive/unassigned/gallery-3", width: 4608, height: 3072, blur: "data:image/webp;base64,UklGRsQAAABXRUJQVlA4ILgAAAAQBACdASoYABAAPtVWpEwoJKOiMAgBABqJYgCdAYxsfekVg0iRxE0UIAD+6vIVCbtaYj8dYy/++k6GyLKXkMRGL61gWXG2wlVWjRJqTBWgwkBZgBuscBrCb9nW4bHnzQ5Z+dQhDmZNsOr+bIGd/letfKmbCp3GCUl4fNLDNJ+cjs+xovx9Y6nV01TQQC9QumK3MBsJ21yD1yroQCMCUgpR20QPfBMQwuK3ZfIbcRrQlLjbPcTAAAAA", dominant: "#888878" },
  "archive/unassigned/gallery-8": { source: "https://tedxcusat.in/", original: "https://tedxcusat.in/images/photo8.jpeg", alt: "gallery", base: "/archive/unassigned/gallery-8", width: 4608, height: 3072, blur: "data:image/webp;base64,UklGRsoAAABXRUJQVlA4IL4AAAAQBACdASoYABAAPtVWpEwoJKOiMAgBABqJZQAD5YlsdGm1TRPrzTR8uAD5bV0RXV96rbI1vXtikwjhBRz1OQeVXsToKU95D9CBjLwy5kyBwEFzN9xZ6nD29f/+xvTWe+2MNMDojWKCoYJ8FKkehn2sofH+cmIG7wb6uG4KEmNojKX9igh9nVznudnhlZveszXmBgKeczky7H9es8j+qLagkMGVSxK0xPN4vS9OCCHWhfNZaJPYyGU/iCKcAAAA", dominant: "#e8f8f8" },
  "archive/unassigned/gallery-7": { source: "https://tedxcusat.in/", original: "https://tedxcusat.in/images/photo7.jpeg", alt: "gallery", base: "/archive/unassigned/gallery-7", width: 4240, height: 2832, blur: "data:image/webp;base64,UklGRpgAAABXRUJQVlA4IIwAAAAQBACdASoYABAAPtVWpEwoJKOiMAgBABqJZQAD5koNGryye/Nmwd5qcAD+ajd1X7nYnd453VXNkRqyBiYuULnaSsL+Hx0l6f/IkOsnvhy5mMKHKHRjOmKn7dm0tmdzm5bVZavIfcArXoqX0dzLw2kEZjuKh2SDsnnq2Plb5sdqZRdBSA0Qz0GR4XlwAA==", dominant: "#080818" },
  "team/deva-nandan-s": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Devan.jpeg", alt: "Deva Nandan S", base: "/team/deva-nandan-s", width: 1080, height: 1567, blur: "data:image/webp;base64,UklGRvAAAABXRUJQVlA4IOQAAABwBgCdASoYACMAPtVcp0woJSOiKqwBABqJQhgAXyIaYtHLmIpzwP6lXKpqA4QjYmOI0WFXbx5tZkgEJAAA/ss6U95zUlHLWZHPgG6qjldiuDQ5ndHThALC2sQRuVgpakRCTAdy+DHCMwiz6b5fV4figeJz5BJwUf2ZvcCFKo4GGcDeqKiXePp4KfZ/BETQCZ7Z/3DDZAczBeLuIJVMhWxHm1KAX3GMa4ONeqLW6WAgqhKNSsXjeZFaorz3hqs+BAzQJyZ/YL//sHYd9vHzwoZR8wiO4Zu5bVzGGO3nn/1s4984AAA=", dominant: "#f8f8f8" },
  "team/adithyan-pramod": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Pramod.jpeg", alt: "Adithyan Pramod", base: "/team/adithyan-pramod", width: 1837, height: 2755, blur: "data:image/webp;base64,UklGRkgBAABXRUJQVlA4IDwBAAAwBgCdASoYACQAPtVapk2oJSOiKqoBABqJQBgFgT+wFbpJdET9BDm2nZAo4CLaqPLkhXIPP0EQVFTAAP7rNsw08R0dZvVz/Jj5P9LC5/wx3pVYPKvNCEu//jszRKfh/8YZcIewSwg1JOeg5xFbqQRY//lB5POGLnFA21+388WmYAKtpI+WJTGfdKQHvGTpt8ch6AADPtMnFwBSxJSdrSFZD0nd+y6xnmdEutQwi7yARWsOqIY6J1H8UzFP9oWJfF6sJJgqjdS569Pvi7DIjvVu942V7abugLUt1n+o3TWtt94PqLrR3wVLXO41KIF4oHfmtaxbzxMPSsyx3A1GRS+KXiuTUL9SCgSawAAT/80MRHQYK2H+Bngu0ml/FRoZXg07KK27zl2KKeSPqVtq1VcDVzJnfZ920/NBC0QA", dominant: "#f8f8f8" },
  "team/sheena-k-m": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Sheena.jpeg", alt: "Sheena K M", base: "/team/sheena-k-m", width: 1248, height: 1280, blur: "data:image/webp;base64,UklGRt4AAABXRUJQVlA4INIAAABwBQCdASoYABkAPtVapk0oJSOiKA1RABqJYgC7ABE2zMNfjbEgTJVSSoSO/nj3EuuvuG0AAP7xz9LcN4zBPui3DlPYK829C8AtCDZVEh3CaFzu7p6fsThIL9bfZLZmHVz+0uvegw4/KLPNPhpQPIHLLjBPGL4Vlhjpmrv6rr//3BDFJyY4aEnwgrMzuYQ5VemW8KrpO7cjXYOJXkj3JyK2/DMWwZ0H2DNCrQ1fBZ/IsNWEMUk5PcSSQ9pvxxJdFLoemt4yHokgGwmJl4P8JizcZAA=", dominant: "#e8e8e8" },
  "team/kevin-jose-edacheril": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Kevin.jpeg", alt: "Kevin Jose Edacheril", base: "/team/kevin-jose-edacheril", width: 640, height: 641, blur: "data:image/webp;base64,UklGRkgBAABXRUJQVlA4IDwBAAAwBwCdASoYABgAPtVcpU2oJSMiKA1RABqJbACdMoMdhc1hVXoA3jNQAjmxp6RJDv5bWQrqmNncgHGfvhUP+GHhkyAA/uyU2bEm1aNsy2ujYtiIIPV5Fc4Mz4RsPE0iyIxF1kglIpCAeTeFZ+xhuzChyx1pB/Yfk925ZgHTplUNgGc60YjQFUTut1hP3PmMg+GsR8LPblJrGeaTCnBkbAbjc0+rmWSd3PDKqEUPVMOX2/c3pNy9sxOTOQ/+0hwzozcc25AFye8IgoS9uNAPcSORGpC4zsJsxXM1MLVyy4fSLdAob1PnHRl3SuyM7cY6J6bKkD0olg30aEAyuDuz91ovHnTXTrxi2kTWx9mar2laUYISFAOL4Ss/5E7KKVK9/aeMOXEaai11uwPeyOPqFuLs/fZZyYYVY54u5gAA", dominant: "#080808" },
  "team/durga-sumesh": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Durga.jpeg", alt: "Durga Sumesh", base: "/team/durga-sumesh", width: 3000, height: 3737, blur: "data:image/webp;base64,UklGRvoAAABXRUJQVlA4IO4AAABQBgCdASoYAB4APs1WoUwnpSMiMAwA8BmJYgC1GoMumFTZhgnNPLYaRULSPtwspQIktjs/bFd+DTFuwAD9Su01if9yk7SzQ3YS15a9ep7rP53lpH8movufRHxwUiZzbvYhbh1x+tc4zm2wPn8eHcxtqBpkbnlZc0g8v/5DQRT3siTw1rasCMwI/RZrZLSGbzke5RW/51N6tYWMSuHbe3aXO/z+hOmjBErnqi+JZlm9IS2ArDZ5iBIkS2y5UK72gIn51oxMr8H+jGH3X4iFgitGi1EEt9bCa1LG0BhdpE5ZJY4pP3P86cebFmRXAAAA", dominant: "#886878" },
  "team/sanjeev-shankar": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Sanjeev.jpg", alt: "Sanjeev Shankar", base: "/team/sanjeev-shankar", width: 2591, height: 3455, blur: "data:image/webp;base64,UklGRtgAAABXRUJQVlA4IMwAAAAQBgCdASoYACAAPslUpEwnpKOiMAwA8BkJYwC7M47DTp2frHxEeLbvHsrAw9PlA4nEg9lGCCtEY8AA/u/Ihj+iZrSjdSpxeJR92TySJY+BVYIGBI6oEuLmCavQTy4yTbaj0h6HMPJtp8qh0JgI4cxd3ktz/oKPDxPQOgY6wwJpvbgsq9QXgFIJzjaJFxqdAgVc7hmVh79g9v8j6z0sBqo35FObTbpfSmDbJSN4WPAbF0lR6R3XOAMx/ZVan0S+j/1lUkegfT022MAgAAA=", dominant: "#c8d8e8" },
  "team/shazia-nanakkal": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Shazia.jpeg", alt: "Shazia Nanakkal", base: "/team/shazia-nanakkal", width: 834, height: 1421, blur: "data:image/webp;base64,UklGRhIBAABXRUJQVlA4IAYBAADQBgCdASoYACkAPtVYpk6oJKMiKrgMAQAaiWgAtRuX9pArtroa8ehPVUI2G3vxEXj4IY1CuG+EjVLd7Y5mPwAA/uZbfJQAApBk00K99ZmDLzkThw3hP/lSsSWBnzqiw2Ha/FAXzUMKoZ1rJUqQguuk8iy7HTsdcIZoVQ2oEKfC/Tpq6XC+IR5ByKCoEmOwjXjksWIPaw5Hbp93VKqBojjdTVCqM4jvC8xf0cmzlO1fw+qIzACkhFqyCw2vA940L/9ffIPR3RgFZvtpN0Rz5eVDOuuVh3jRlfbzz6S3d73o6bvX+EyE3ZmoyFPoj/qpq4SmcxP6y9JvXeTCMxol0Cv6VMApMQAA", dominant: "#985808" },
  "team/anagha": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Anagha.jpeg", alt: "Anagha", base: "/team/anagha", width: 781, height: 1042, blur: "data:image/webp;base64,UklGRv4AAABXRUJQVlA4IPIAAABwBgCdASoYACAAPs1Sn0wnpKKiMAwA8BmJagCdMoPNK0FhwyOqSvNSc8HIOS+AvqffBtC8ltvwW3rMWYAA/tni30kjXHTDCjp1XP8QPNbHtG5hboxjJCjz4AN7jAcy/E33Kv+ttqMfa5TXD19lQNUUwYxXIS3l7q095qc+2wo8li1D0wLYYlr0hFWTgFLetGK01v2ZElZEbr6dU8HJApFLc1998pCpCgrzUndA4opKUK68er0XA8ogG8gO5omlI2CFBS70/jpMi4bfpkdwVLbXxUpq92Nrs3D8evpTvbFiXVD5i7Mj+mft6HJ66rkADgAAAA==", dominant: "#382818" },
  "team/dhaliya-noushad": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Dhaliya.jpeg", alt: "Dhaliya Noushad", base: "/team/dhaliya-noushad", width: 1424, height: 1899, blur: "data:image/webp;base64,UklGRo4BAABXRUJQVlA4IIIBAACQBwCdASoYACAAPtVUokwoJKMiMAgBABqJbACsMuulqCAdLNPguOAoCVWN0SAuVPY9zXXEsu0MhX4XNxfxtO2+43PukgAA+WJyPvADggrtzFRuIJ0/iYsid1vvHGH6PLGJEf+s0NoD8/Ujz3eZgwNgGiv/qdV3lDTPlUDmLvW9EPJlgPLkg16fsV2BYyQ16t/Hpvf+X2OFh3z7vOCjWYcBq3p0tQN8ybIouRrrwmftcVdQe0BFzpDQ+ecCRhfJ3KolFb4AHfqN/aumIRpC3+WDjZC5Tzb8ZgKf6ib+d9Q4B2CT9WewHlL9FX0s1ilTO96XrYAmJMRjU/PiHvd9fCuYj6yjyJlZepCkcN0KnAu6Dj6QNv9DdKL87S4BxZzL/w2c9HHnMBd9CuffSJmEcFc8McCVWflX92LF3Fkh+IOFppyeXmoE90eDcVp15HH/ZV2OzRqXLJO+b7nPCXB9uOmaJo7j9Pa9HfT9UnJcsv/r/0/44evjWiYAqiPl3vSiA1AAAA==", dominant: "#f8f808" },
  "team/riya-fathima": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Riya.jpeg", alt: "Riya Fathima", base: "/team/riya-fathima", width: 2550, height: 3368, blur: "data:image/webp;base64,UklGRiABAABXRUJQVlA4IBQBAAAQBgCdASoYACAAPtVeqU6oJSQiKAqpABqJZgDHJvJOAbTRm4UoNgebHVWfvq5ScCY1epQ3k/9yQ4AA/vkZvkoSn+zzX8YopQAt2ktB0zgPudgWhUrfJ59u5LPBMLN+kmtCI3jfTCxmLM3lhaaC3/RarcLSPbeVgmu8qv4hr+Y2u6DyYP9xRcu790FrSYooSwRzFb8ijLaVygKyVZMGj+XAMp1CmSDBpuR5jP2s9HA2Y24mAeI1Nf47elw/Xxp5px1P6Bw8pNPu34/L74+QnLuJj33C+lWA3hw/QWBB1ZF/ZgFvH5+gW2xXfUgoh/wfWHnW6ZDuglzROAzG21jPP47Wa3phRmkZle/B47B8dobEGPjoAAA=", dominant: "#080818" },
  "team/jenoo-liju": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Jenoo.jpeg", alt: "Jenoo Liju", base: "/team/jenoo-liju", width: 1888, height: 2517, blur: "data:image/webp;base64,UklGRsQAAABXRUJQVlA4ILgAAACQBQCdASoYACAAPtVao0woJSMiMBgMAQAaiUAVJOMApD+JN9cnKk3tdKwTNekuEmgcKi9ScAD+7UQhqyLDMRSeqjy9d+lIBW4LQYuh0fvQ31T78v2YUC3hrWYvdxyDxql9JvQrkJtOYEL0iWPvmSH/Cfm9V29WtrlMdWmqAI2ITLGGy8I6dfqXg4QfRPleylnAQf8bEja5OD1S/ybyT7QPLJ+V5qw6t+gHDiTNUsAYm0Qi1SW6f+AA", dominant: "#c8d8e8" },
  "team/akshay-s": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Akshay.jpeg", alt: "Akshay S", base: "/team/akshay-s", width: 2997, height: 5328, blur: "data:image/webp;base64,UklGRsYBAABXRUJQVlA4ILoBAADQCACdASoYACsAPtVeqE6oJSOiJWzJABqJbACxG8JHNDANf0Q6ggN27VkJG2pxYl43T9bEabILPc9wJT5E/5qZT6Fx4a9dfX20c7sZrQMAAP7orQGYRiFrA39QUOp4F6M13q7GjhUYRpbl8bvu9R3h7KH327W+fsHNwc1S7IhA40hf17OMM05G/UbW+8CHhhY33Klo74R6HUbdpnsPwa5T1/gq4Tl+APBkeeIxRtO0gDZyEeNoGtkfIwB73o18uVos/k5sIb1quLh05sSUDgH9mPHXjD+cWycdBI4bfxadvXNNyZUu+UER6ESY7itRTuXtlk/RAzICorNOGNFlMEi/Z+gEOrt6v2clRScZewp3dUQLFS50h04f+1AIpXvgxYYU1ZWQ3EFbthXvw5SdB2oyItYX/nfY8gUGx0WfdnCe3Cxg0qyZ7iVzhyIN0GFezg5MLkjxnePMcbVZxEGts62NY1uBC9AydZrFgx/aZ8yip8mpV2xAkQayuiK2duFhmSKEJ9oLTw9CjiO69rHqUmKvW7W+fnFrcLXiYhVuMHB3hou+hEgLqHZufBBPs5HaOorC1yUHKnIeLgAA", dominant: "#f8f8e8" },
  "team/theja-lakshmi": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Theja.jpeg", alt: "Theja Lakshmi", base: "/team/theja-lakshmi", width: 2728, height: 3637, blur: "data:image/webp;base64,UklGRu4AAABXRUJQVlA4IOIAAABQBQCdASoYACAAPtVao0woJSMiMAgBABqJYwC90Yyo3SMTCor+HC/GNbnxKh65d8DwZ8AA/sNXDEBcYkDnk7QRdXcCuovQVTuy6L57lSWehlQd3xb7ldxOUq8M/l4HafoPqmwiVgWRZ87luVrqDmWtfc24/kpbPZ6vHiQ/E8BUVMF2qKfmO6ra21Ua+qMj5Tv5x/OkczQp+y88jXDBTsTfxEkTLzZyz36gWNwgyF4M2JRlXYbjLwNZu4rKRaVvqU5PU9t7XB1wGVqtcK9F+q/digQxDLU/o8urqZq4dZxZAAAA", dominant: "#d8d8d8" },
  "team/gopikrishnan-p-r": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Gopi.png", alt: "Gopikrishnan P R", base: "/team/gopikrishnan-p-r", width: 2610, height: 2610, blur: "data:image/webp;base64,UklGRuwAAABXRUJQVlA4IOAAAAAwBQCdASoYABgAPtViqVAoJSOiqAgBABqJaQALACJ5Bz8+PT1MNxcLbnEaxHJ8/0ZZAAD+jUKdq/CedmHqr8I7dEDomsPJZsEmNM+hjpt4pLuBnG1osQVHB0FBqE+uogdxJUWc1ruQtHkzd8UEg6j2BkEJ1FoZIerbWhuWf9rTf7grO1pVaW16COcTF7qTXLmbWtCWJG4KfbxjU2yBdSwaM2RRiZJqnRVvGbY+PRNmLOC9t3OmlTeOI/savdirh6xbi0M/RUZZxMCdCJs27cr9ej81AR/WAdmRFo78wAAAAA==", dominant: "#b8b8b8" },
  "team/abdul-rayif": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Rayif.jpeg", alt: "Abdul Rayif", base: "/team/abdul-rayif", width: 1494, height: 1992, blur: "data:image/webp;base64,UklGRkgBAABXRUJQVlA4IDwBAADwBQCdASoYACAAPtVapUwoJSOiMAgBABqJQAFgBE2i+4frjdoUnB5jkmWckVvm1RkkA03PJarqgAD+7h07+gGP9Qkwf+A1FKPj371j5qHp+Ge/gcL+xrErwVEpxcpzBZUhEKRw4mWFSGzBSUlr4MkdYMSZ306ws5Cz7fy/JVSsVM1C75QtIr4Xw7WGlgN2zigEtJPFmr1hb6pLYJSDWX3+Ir20/Zt//vYyA6CCfgg5TdkfHGXn9dHTnSd3vadcwXz3rDOwzLLLC5aI7jNz2tfTeiEdfd8nFJpfilQwUZ0C0zY6/uaBdTWZuDNGv8JfSrM7Q7Q6j1Tsc9SWB9C9oGp8SH8eUmjGuXxpaoFnB4bq/Lo3yAcTo4X52aBkCdxcc995PduvO9ciGz6tqs3sWOHp0E7QcADvOMCR2AAA", dominant: "#e8e8d8" },
  "team/arjun": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Arjun.jpg", alt: "Arjun", base: "/team/arjun", width: 1201, height: 1148, blur: "data:image/webp;base64,UklGRpwAAABXRUJQVlA4IJAAAAAQBQCdASoYABcAPtVWokwoJKMiMAgBABqJQBjmBDvsZb6RdlQbHVRWoVWKPqrzuECAAP7wwRTeq8WZ/0upYlf4WyCg/gDa0vVZ4MkP1QaI7lBhF9gtFbk2gFOXIMRkCSl597ZKsjOc+EnuKnADqJaGPwQHL8MtZQ1Eqp4AZxfYXUssXi7g9kcgV+KHPfLIAAA=", dominant: "#181818" },
  "team/athira": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Athira.jpeg", alt: "Athira", base: "/team/athira", width: 1974, height: 2102, blur: "data:image/webp;base64,UklGRkIBAABXRUJQVlA4IDYBAACQBgCdASoYABoAPtVgpk8oJaMiKAqpABqJYgCxHwNwt+u6vUjWnOgmwn+ToriLcgBeOzVdD6Nncp9SxKgAAP7bhdtbMUYOKtk1EgE6CM33Hx/5K1tZ9SA6JiRHVJ+5XwwQWVMDJIt4ziyJiDg1PYkZ5nmhw177nPq1C8z+SA12jwWFD74FVbfsjhlTUqL4WjiUOA8kvfc5xYuSE/VoG5YA+Pfr24jnwE1H+BgnyU/HvWtRLx6i8f8LnM1Hw3xJ5xEda6QtmEgKcQouCWyaEiYVAwFBMGWSaYFNi4nW0r3iT3khohfGVqIcwvDZxKC2nrwsEjUxAZc3N7bNMVEKOFngcabbmKsBoUuTU57POhW1VyCv9uu/FZNkIWlacVO7h+1sQePCp5ifq0fRVEYg4CuTzEb3BgAA", dominant: "#181818" },
  "team/asiya-fyroos": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Asiya.jpeg", alt: "Asiya Fyroos", base: "/team/asiya-fyroos", width: 1593, height: 2833, blur: "data:image/webp;base64,UklGRkwBAABXRUJQVlA4IEABAAAwBwCdASoYACsAPtVipk2oJaMiKrgMAQAaiUATpCjUGcVpS943kt0mLGKEeE1+gYvuwtf3G3FXs/sJTyrfTTe0UgAA/rPKVKg1v7beP9ov8dJjSmgc5TxRZnV+LalKPf+W8ChWu72I7e1CUblpF1PjFhO3eq/cu0DpG44JZ5IVSRbzvqzEeivcRPXfO348kJnKHUKVUR1bFEVi+cc1u9VHH4N258TUQ2VGhHMHQiBxdaU3+IXaM1VH1GhSguGOHKaGOXoZSoQnK093rBwdZZ0zcwz46Toi3UkGYp4AA0NEe92h0JOUEiRmqiujjheFT5JB4Ip1qpYPHrV23RTZcGDYicAUYvmV9RMM6/gHFjjxf1igy3taAJCH4OBGV8NrgoJ8kcp2dP8fmD/IhhP1E1S3JkIUjp0tvKxxUYvSldgAAA==", dominant: "#d8c8b8" },
  "team/shanif-k-v": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Shanif.jpeg", alt: "Shanif K V", base: "/team/shanif-k-v", width: 2591, height: 3455, blur: "data:image/webp;base64,UklGRiwBAABXRUJQVlA4ICABAADwBgCdASoYACAAPtVgp08oJaMiKAqpABqJYgC7M4UCoEAj18juthZuojphekdAejwFybdlKmrDY5IDjlmCiXyOAP7ziGjVE1zNRsAZFGi3GvJYPlU7n8bx3SI9htfoRVI0OEliHZgc5DpbPtmH31WO6uIPbKk0PFHLQ7AzlBaKbBsd4iwDuWZkStNgPYv3SfOb1fxb9uGSiwJLQpwqv4PJB3vHtBCPa32yiVFmypuSZqJCIeuQJ4x3SrpF0c39nbRg5venIJKUD5ChNCOXuIhnFcnUGVLQcLVlgaIiwzCGp+KVu0zgikDiP8gTnEXsqGapQK54RB5e9Gs3wGVW5xPKCDJfr21XJnJjCZuFihNY/8do8DbZyDSQxspd5ytoAAA=", dominant: "#b8d8e8" },
  "team/arun-mathew-ajay": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/ArunM.jpeg", alt: "Arun Mathew Ajay", base: "/team/arun-mathew-ajay", width: 2257, height: 3009, blur: "data:image/webp;base64,UklGRsIAAABXRUJQVlA4ILYAAABwBQCdASoYACAAPtVapkyoJSOiKA1RABqJYwDG9EXf48e+X5U6uUSGMJL3orC/i587Q7EAAP70yufnv/C8NIDGMxYoyJ6M4LUXiP+tbsvTMiKCoG1X2GEdgjwIMklPzqHcSwU/p60kd6i2GL/MhssfHPTdHjxkYBrMm1JMPdamm/vIVfV4dEfCatKFwMeDG3qyWBvo12PU+QtrKbOFPNPRTQxWSjeibdSCRa1yU9WhwSkx6XQAAA==", dominant: "#d8d8d8" },
  "team/shreya-nithin": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Shreya.jpeg", alt: "Shreya Nithin", base: "/team/shreya-nithin", width: 1401, height: 2049, blur: "data:image/webp;base64,UklGRggBAABXRUJQVlA4IPwAAADwBgCdASoYACMAPtVgqk+oJSOiJWsxABqJZQC9c1gDywra7NKu7MbXqdIUqhSSEtH2bPAxQnXEZJyOzEVxiSTAAP6MUPeIiPhn4vzAwOyNIhkEM/vLH2qBpNROts0VQ9pOw6YVvBCazuDXEs0UEiYMnytJwPrayxvlk1AjdQ8Mi1wBIgDmdjKNqAvG7MYsmiJFXgdgQDG75noHI2bIJbNEKyk+bMVWP7Od7xoYb1L6E6QB+2HaX3ibLoMDqlLoEEU6ifKIwhNUopwBf3AWYJLinWeHUv54Wnxl2YqXRPlXEKCRg6xitbl2ipuJuYiklIe0otoAB3/8lapLwAA=", dominant: "#b8a898" },
  "team/akarsh-balachandran": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Akarsh.jpeg", alt: "Akarsh Balachandran", base: "/team/akarsh-balachandran", width: 1600, height: 1202, blur: "data:image/webp;base64,UklGRgQBAABXRUJQVlA4IPgAAACQBQCdASoYABIAPtVeqU6oJSQiKAqpABqJaACuHYwcaOxYa+0Ei672Adm+yV2Vu9CTLhUYAAD+qOm9my5I4x3BoWuCbrM36q3z6gMl12qs1ngSL5se6j51pYTc2huJ+3M3IKFpytk6Pu6nJ2WYiJsdMCfMzop8pY1ts+XzAiI4kGAx7qRXcdr596xkkiRmSbKGEnK2UGgvOWjSx4lwk7k9IyLSoidHuLZcM9ijk2Dwr8eP9Kzd8WbeAgsFcdN/zmCkuqq7b0Ku7fxZ++fxo8JT5E9VYt+UjCotKAQXWhwF6pN/m1rzMd5q2RVLpS9lRP4iuXzU89GaAA==", dominant: "#e8e8e8" },
  "team/suraj-sunil": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Suraj.png", alt: "Suraj Sunil", base: "/team/suraj-sunil", width: 965, height: 1292, blur: "data:image/webp;base64,UklGRlgBAABXRUJQVlA4IEwBAAAQBwCdASoYACAAPtVYp02oJKOiMBgIAQAaiWIAnTKDMlqwaxNoDSuM9hSpI/dAIZjqymBAqQF2Nbm8siw89aQSAAD+wQMDAGA5dRdPIJEeFYL89LQdmO8KLjA4lxt97Rx/qPRA6riUhchzlWJoczwpwheVlnp8FG/vmGhAKJeRnG90HXnunlnXE/yVMT5wP7DSw6KL+VCFa2C5ksa7aHgBEewQIO1mbrhMs2yWZCUZAxiPaALQzf60qruTRr+GYYv3SJidWSuDla3kYQErpQ4vTAgr2RWvNoiBIMnoQ5NnhA8Olv3QvIfJ7n8t/GcMpAdle0KfToK8Sx+O3fFqsS3GnAwAhPZnFd0WOpTzePhJltws97c5EgAbdOwRdU86U/txTBSCG0guzrD3HNR0CsZqLrp4WMj3dvV88eOgmDa+OmInL7PMhjhjZa4AAA==", dominant: "#382828" },
  "team/sebin-thomas": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Sebin.jpeg", alt: "Sebin Thomas", base: "/team/sebin-thomas", width: 3072, height: 4096, blur: "data:image/webp;base64,UklGRh4BAABXRUJQVlA4IBIBAAAwBgCdASoYACAAPtViqVAoJSOiqAgBABqJQBOmZDS54YfTfI6N75BNAsWpSJ0Z2yiqUl0gwzPxat6AAP7twpVnb7CdrOjArwEpN4TV8Uo7dVeEsDXEN4ZKRqdNA7M2tIFcDrn4OlReuaGbDuF+mrmwRoppnaw3xA9knluanM9Y/AivTyuGAtZ5jJ8lW50sNQN/HC3bjJOVFjX+ELE9ecD40hw5jAFiY8WjGMd4/9tsVgnbuQYJlgAlQO93ndVM4JXEoLW18ApEUxE/os1WRSGwbNA3y13rgIN/KxgUvWik7GX+Yr1+5jsQXPtTP0e+zd5Oxh7BM7DQajGW3Jt28BxrJH9+n4/uwgvawMcmjUKYUcAA", dominant: "#181828" },
  "team/shiva-sajay": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Shiva.jpeg", alt: "Shiva Sajay", base: "/team/shiva-sajay", width: 2115, height: 2665, blur: "data:image/webp;base64,UklGRkQBAABXRUJQVlA4IDgBAACwBgCdASoYAB4APtVWp04oJCOiMBgIAQAaiWYAwON63eBdASu1uNEp+/0oSaaLpW0CtxvPgpZPOzAf3Jx4gAD+2hZJTahxGHxXoT3JSCKFSVuWV8ZkAIEFg2uDGQCiKzP8hdti/sfxLEDqNAEKikk4HPogNUpU96pj91oq9EevYEVMpqXsT1oCKe31VNho6s6dOQnukaj2O3uzw8gxSSXFVHBf6Tuz6JY7hwQyPoS0kF7I+lnpppp4ZHP2AqaPt/iO9xDR0+cQUpOLB3+7outVnUSrZt4hAkdrkNNGIUgKUSKD5dq8jSgCzVzc3CnDH+GLkeN4PA1B6kAAW/AvW0I4gxS7Ow/IP/RDFv7LsP+mAiXxQyMMKJVUnqGNC/v59yFKa7CNRQlwj2BLJbu9aqC9Sh9YUSvAAAA=", dominant: "#181808" },
  "team/josh-joseph": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Josh.jpeg", alt: "Josh Joseph", base: "/team/josh-joseph", width: 1840, height: 4096, blur: "data:image/webp;base64,UklGRlwBAABXRUJQVlA4IFABAAAwCACdASoYADUAPtVkrFCoJSQipApJABqJYgC7MxyOMdHC6BuI8dXwzVoiQZ7X2IkMab004/WMLviZU9gP+m7zhhZ6u+8VmgjYAAD+5zt2DmdVwdnw2w0BS3H7GSWQrmtN7Z4QrNDnJ9Oef1qq1dcvf4n/oZez3PpLKpk8Kr23ZUSSI2fan9gPVLCTDtNFcblNa4tizxwFSTVa0NWLcSqkvMIZW03ie6lk06vYCjMD2A3Y9OdJWzsjldvehssnwf5/nuBPTuqeMaQccM6I14MMv6JK9X2vNvt+8o27xLIhZANGeh/K9YpLPq6fdPwkw5WTJWjPbUyZotmNr0XOsL0pu9JkISgqGI63sbnpoWXTT6IPQh4QdXbbD3grxqIZQAV2jcxFaUTLctUSaWxHAO9Dgmu8ezkfpDUaeb9R9edZtkPR0QQfhLUD8CUXOZwpgAA=", dominant: "#382818" },
  "team/adithya-menon": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Adithya.jpeg", alt: "Adithya Menon", base: "/team/adithya-menon", width: 4000, height: 6000, blur: "data:image/webp;base64,UklGRk4BAABXRUJQVlA4IEIBAABQBwCdASoYACQAPtVYq08oJKQiKrgKAQAaiWwAsR7FttjULL5ab0FmsYSY62O2QzSt3dtLTU9mG4+APn6PB7zmsTEAAKbVd8soAu31M6SZMGJOnhButFzN3YDFvIReUKV7X/LmqZRhWu500/DqGJxiOA8TJ5Yv3uOJ4eKGIX++XigoRwe1IVzh817kXUxFSIR6QwGdyjsFvKHyCZazIrtwbzX/Lb/ZqFQ+XbzyvlIqdM8amVcIv4PyD0bSdpAsXQHlPiKkU1C1RIoWLtHMQASdJrtj1TxRnSo47rf71PJt2fA+dNefDrJKQHkhHEj9lYWzm8cvwqnGp6Qg8dsKACtxjEBy6MA83vqtaQf+bl+vhP9ueI05nwJshxSI7Vqt1+76eYbZ0DFm4iof4O6zwPZRe2yHmhBrGP3SyK5wiw8LgAAA", dominant: "#a87848" },
  "team/akshay-sunil": { source: "https://tedxcusat.in/team", original: "https://tedxcusat.in/team/Java.jpg", alt: "Akshay Sunil", base: "/team/akshay-sunil", width: 1887, height: 2432, blur: "data:image/webp;base64,UklGRv4AAABXRUJQVlA4IPIAAABwBgCdASoYAB8APtVcpk2oJSOiMBgIAQAaiWIAnTM0NbHQlIQbPE4OplYw3LceYPmSRS7QfF0AdOsv9cAA/q8PgjqeVHIbpXZpW8XHYTpuvQ5IaBAF/jZiBcchHdeZ1Ha63qUBePvi14fbIvw7tH2gmlQu2Ifkxe/BH5WR77NkbzZdcCx5CD/tHeFWpFGuKHZ1uQumu1qkPXk32LHUWdkBT1qdvf2oqrzjL5NHJKd6dGbuqzg7RtTSdCKI2/++UjH71dRWfoZnd9WF5aVY9Gfny5zT8CuwrSfgJd1weKiXfFI5LNMdhrh2TOFMzN540mAAAA==", dominant: "#a8b8d8" },
  "merch/genesis-tee-1": { source: "https://tedxcusat.in/merch", original: "https://tedxcusat.in/merch/products/tshirt-5.png", alt: "Genesis Tee", base: "/merch/genesis-tee-1", width: 1333, height: 2000, blur: "data:image/webp;base64,UklGRmICAABXRUJQVlA4WAoAAAAQAAAAFwAAIwAAQUxQSEUBAAABkLNtm2m7G3q/mXNObDulnSpVThcnZap0Zmd2tm3bZmfXtu31zbzF2vNFETEB+H99Ud79jniHwt5bxAtcnyXLVm9c2BbwknIoX3qEkYz8ur0znCskRf3ukCHLR/7aXAeSE6xlCMqCUZXX60MAjwHMlMb4gwvhIMB5Ks3KQxA4tPzJaAt80xSuCKOo/M2Mo+Eddv2e8gIEVR4x/E7gyzpAFzKEaNJPj4cCqDvjBSONke+blQUAQc2uA98xGt5Whc95AS5SE4HPy0GQl2KcNN0tTsDhhOmmIOlx1KC8AMshZoZDkEQRDhgyboEz7DEtgzfsMM1AkWEjNfGL401rDBmHm5YalP1N81IxsC+8YWYqaCw1TeMPVc2yEKmd4BIek6gs+O3y1HKQhKDKoDVHz5/ePLFnoyL8aSkSkxQVCeCLvMMfFIEZAFZQOCD2AAAAUAYAnQEqGAAkAD7VWqlOKCSkIiVsyQAaiWcAA+PT3YJZv6LRNR4a495k2jlvulMPTvoYC8VhT7YOVMAA/uvjlG1yBo9QD0f18ZuXwAZE9l04CFmJjgKVpxnteDb9hGPXb46KhhLRaFwyxgdjygp5Z61jHcpTrXv19g6RX4ppyysjBtTcTWhVZMHWlWhl2qIeZ/mTt7uFdwdVUW3ZmCmB3lKVQqCVvZY8XR09x0HfAdAL0G+A2k9qWnpNhDNZOUPnootfKWS/bnBowIl7NUTuWR/NGRXsAiTXjBZmzFeQsLoFOp8Z9UR7siBJIlLi0I+GIDIQAAAA", dominant: "#080808" },
  "merch/genesis-tee-2": { source: "https://tedxcusat.in/merch", original: "https://tedxcusat.in/merch/products/tshirt-4.png", alt: "Genesis Tee", base: "/merch/genesis-tee-2", width: 1333, height: 2000, blur: "data:image/webp;base64,UklGRhACAABXRUJQVlA4WAoAAAAQAAAAFwAAIwAAQUxQSEIBAAABkLtt2/kv9/u8P9u/X/bW2Oa2mps8WZtrsm1u/Qe12baNyXa9uMPnfT5xj4gJwH9TrLW2wEoea5EUaxRWgG5jxk6auWlqOwCSEBT2WPWWkYx8sWtkHSTDYMDhyOgzY+TjwRAAghFk8JGZwTt+6QmBQe1DfqX6K3dAYDGIgfrId90hFtvpctBzPQRV9xmCKvrIJ+2AgXQh6ui+cDawgI43fCry8QXycm+gduK1w/0/MmZ57qxcObIEPxej4/uU4wZYGAGMFXTKUWQNfha0e63ZAotsQdMjzTaFQdVthtRWVcFZzSYVjtGn1umOa9aoCs4ypJajQFF2LfWVi1R1DzRzUJgQtDxhTM1StXtJ53zwIX7lZBQoujpGZrocHQ4c37d1942T11594UzFz2JQUFpQ1tSxYyXyFgh+pTEG5mcRo/uVVlA4IKgAAAAwBQCdASoYACQAPtVepE0oJSMiKrgN+QAaiWkNxcAA0z95IQFDAE9gswlPc2QsPHJAAAD+y13TC+8gY09L7aEG4A1O9g5/Z9aSTEzQHXxbbinFrQLE9C582FtjAG0aZ/x6rHAzCAhwrbgQ++gZqF6rGky/z48A0FnPkDAE0zc/2Klxu2MzENk6lmoDEzLAqo8aB4PX//+RiP4gsv2CnlIzITu8WGagAAA=", dominant: "#080808" },
  "merch/genesis-hoodie-1": { source: "https://tedxcusat.in/merch", original: "https://tedxcusat.in/merch/products/hoodie-5.png", alt: "Genesis Hoodie", base: "/merch/genesis-hoodie-1", width: 1333, height: 2000, blur: "data:image/webp;base64,UklGRgwCAABXRUJQVlA4WAoAAAAQAAAAFwAAIwAAQUxQSE8BAAABkGtr27E59/M+o8qeiW2nc2V3SeWUdk7Btm1UtpNyVlrb9os7+P53eAARMQGof8UYo6pqpAoG1awo6tiz2+ApU/u1ahAjiiXvGEjS8UKEGAz9zOCD9+43V0CTBLkHg/dM9LzSEJJiE21gSs9rGRAABs1/+cBIy7HQhF4MjFsLA0AxgD7K8w7+V4yuQuCPjjBAGubRRdFyCtL+20Eb57gJBgJcpqvKFQgEOffo4zzvZwAGDb4yVOVVyX9tWVXPF4WAYiZdlSoBCE5WyfE0RJD9gL5KW2AERW8ZqmC5ECooe08fFxxHQBVT6EKc4+UMiOAk/UdfhclQGOynvWxjAj80hEBwgnd7/2RI4fmkNwQAznAjKvnLOeestT+5AgpAUDKmMS7RMdlxHNKQbNB20cmbNy+dPLp79Zz+WUgWFQAwiuo0aQJAjKanaRwAERHURgBWUDgglgAAAFAFAJ0BKhgAJAA+xVCeTCekoqI1SADwGIlnANGALNp/83/K/pYBAfyFujPraA9XCbDAWAD++E6MNQpWRkyBk9nM9Asb/oDO3mJLymA5A2iXUNKtWKW+FT6LGNuNXp72mpb03oXqC39f0n5nlELTWl/ZMARrrj0cn3oXdaluHrXCE678aBQv4aPgsBFgD8W8/y2lWOCAAA==", dominant: "#080808" },
  "merch/genesis-hoodie-2": { source: "https://tedxcusat.in/merch", original: "https://tedxcusat.in/merch/products/hoodie-4.png", alt: "Genesis Hoodie", base: "/merch/genesis-hoodie-2", width: 1333, height: 2000, blur: "data:image/webp;base64,UklGRvoBAABXRUJQVlA4WAoAAAAQAAAAFwAAIwAAQUxQSDoBAAABkEPbtqk9+9zz/3+cyqycLpVts7NtG9VfxnYqp3Q627Zt4913dvHed7+wj4gJwH9fM7psBBlFgkTRY27+1I0HNs0fAA1RNDYayZj3KkED3KTnFnnvIx/xUV9ImmICvTE9NnaCJgQFLzBi5p/cDUk4lHtLCzA+KQ5JqcxgozWEplkQI05ATkp9WpDnZjgAinH0QTGvIJmDDYyCjO8qQSDQo/RhMdtB4VDzOy2IEadDoRjKmNksgYNiNaMsPNfDCQpfobdstidKvOanD7SwnXCKZuTRi4wDzHNDohc59myIec98aA7mcVPJ57Q04+eDjBvAKQa9645T/GmWdm8mbwqShYtgCT1pZvaTK/pwHwSAQNF916lnn42k5whUKY9UAYDcEhWr1KrXqGXtIgh2ikBxEgCIOOecquJfC1ZQOCCaAAAAMAUAnQEqGAAkAD69TpxMJyQiojVMAOAXiWkAA+T6tHYERsMJLFPpP3zM+6xwt22lpgAA/vQj5YHrfOpzSb6M1ScZKvJcSfiOgThSWKnpbuhG/yZqHdA3mKb+avmP1D15cqt987bSQsgFxvb+1RCoWSKC4RqncBok1IT4Ldk1FI+bp6AT06giO534tL/mDZyrk0CdJC9mcAAAAA==", dominant: "#080808" },
  "archive/2024/photo-2": { source: "https://tedxcusat.in/", original: "https://tedxcusat.in/images/photo2.jpeg", alt: "TEDxCUSAT 2024, Kaleidoscope: Alchemy of Voices, photo 2", base: "/archive/2024/photo-2", width: 7008, height: 4672, blur: "data:image/webp;base64,UklGRtAAAABXRUJQVlA4IMQAAADQBACdASoYABAAPtVWpEwoJKOiMAgBABqJYgDHBf/i111GHFcaMnybg1ewrDAyQAD89gPb47wPPdanX6+cf0CRmBWhOg55LDHJpl6F5mDhhvTm8jfHYD8PD2QsJXpUwetWxZbHe5F3vpf22IZt7Wl9U3P1NSa2yDx8wH58Wc3ow19jXGAVA7ElAO9GnXZHbb+IGcwgrgRjjMqXr5dPNO3bzEeOGL5k/B7dKaczZtAn+G7zfG8KzywrV1XRZo6wGJvcxAAA", dominant: "#d8d8d8" },
  "archive/2024/photo-3": { source: "https://tedxcusat.in/", original: "https://tedxcusat.in/images/photo4.jpeg", alt: "TEDxCUSAT 2024, Kaleidoscope: Alchemy of Voices, photo 3", base: "/archive/2024/photo-3", width: 4608, height: 3072, blur: "data:image/webp;base64,UklGRsgAAABXRUJQVlA4ILwAAADQBACdASoYABAAPtVWpEwoJKOiMAgBABqJQBdiP/xa5Dec6RwBA7038NZSLw0zAAD+5y7tEEj2Qu2RtgQMTptSKjnAaiDEEbvms/2Y68vrXkMJzp8RndY4GEpmRgLhXsBFDMMVRO6i263C+olab5Tpu55uJSMvnxRkx2/ddNjTODUyx9H4Zr0nhkG0nul+ZWv9DbTec/Z/bY1oulEu+5vANUnJLfbvm6tgTyKpYPgf2TUX6uNRNpZvywAAAA==", dominant: "#e8f8f8" },
  "archive/2024/photo-4": { source: "https://tedxcusat.in/", original: "https://tedxcusat.in/images/photo5.jpeg", alt: "TEDxCUSAT 2024, Kaleidoscope: Alchemy of Voices, photo 4", base: "/archive/2024/photo-4", width: 4608, height: 3072, blur: "data:image/webp;base64,UklGRtYAAABXRUJQVlA4IMoAAACQBACdASoYABAAPtVWpEwoJKOiMAgBABqJZADA3YvW2+SY8HtOKEx1/u7SFHAA/vN6WweBQHvta3snTc3f/3HRLVcHIE2KDcEUr4YpsJ4M8u3Ea1weH01QM24jaYm+bliGGvp2Us/iHiJq/jvPBoc+0VDsiHW/x5if5fkmzUh+XlZSYEeZyXnV6ZEBg4SIwBQJUoHOyo63pDHKI81X5oLkWf46/DtTxH98Dkg5j/4obz4XXld7+bYFRzULb9Vj06n5xSzbxS5JQxAA", dominant: "#f8f8f8" },
} satisfies Record<string, LocalPhoto>;

export const content: SiteContent = {
  event: {
    title: "ANOMALY",
    year: TODO,
    date: "January 10, 2027",
    calendarDate: "2027-01-10",
    time: TODO,
    venue: TODO,
    status: TODO,
    ticketUrl: TODO,
    source: "docs/PLAN.md"
  },
  about: {
    statement: "TEDxCUSAT is a dynamic platform where the brightest minds of Cochin University of Science And Technology come together to share ideas that have the power to inspire meaningful change.",
    source: "https://tedxcusat.in/#about"
  },
  editions: [
    {
      year: 2019,
      title: "UN-QUINTESSENTIAL",
      name: "UN-QUINTESSENTIAL",
      theme: TODO,
      description: "The inaugural TEDxCUSAT celebrated imperfection and shared humanity, featuring prominent speakers like Dr. M.R. Rajagopal and S. Somnath. Highlighted in The Times of India, the event laid a strong foundation for TEDxCUSAT's mission to push boundaries and inspire transformative ideas, fostering innovation and meaningful connections.",
      date: TODO,
      venue: TODO,
      source: "https://tedxcusat.in/#journey",
      photos: [
        photos["archive/2019/photo-1"]
      ],
      speakers: [
        {
          name: "Dr. M.R. Rajagopal",
          role: TODO,
          org: TODO,
          talk: TODO,
          bio: TODO,
          source: "https://tedxcusat.in/#journey"
        },
        {
          name: "S. Somnath",
          role: TODO,
          org: TODO,
          talk: TODO,
          bio: TODO,
          source: "https://tedxcusat.in/#journey"
        }
      ]
    },
    {
      year: 2021,
      title: "PAUSE. RESET. RESTART.",
      name: "PAUSE. RESET. RESTART.",
      theme: TODO,
      description: "In a moment of reflection and rejuvenation after the challenges of the COVID-19 pandemic, TEDxCUSAT brought together diverse voices to share visions for a better future. The event provided a platform for introspection, inspiring attendees to rebuild with renewed ambition, hope, and resilience, marking a new beginning.",
      date: TODO,
      venue: TODO,
      source: "https://tedxcusat.in/#journey",
      photos: [
        photos["archive/2021/photo-1"]
      ],
      speakers: []
    },
    {
      year: 2022,
      title: "TRANSCENDENCE: Beyond All Bounds",
      name: "TRANSCENDENCE",
      theme: "Beyond All Bounds",
      description: "\"TRANSCENDENCE: Beyond All Bounds\" explored stories of surpassing limits and venturing into uncharted territories. The event encouraged the audience to aspire for greatness and embrace extraordinary possibilities through powerful narratives, inspiring them to break barriers and reach new heights.",
      date: TODO,
      venue: TODO,
      source: "https://tedxcusat.in/#journey",
      photos: [
        photos["archive/2022/photo-1"]
      ],
      speakers: []
    },
    {
      year: 2023,
      title: "DIVERGENCE: Reframing Radical",
      name: "DIVERGENCE",
      theme: "Reframing Radical",
      description: "The event explored fresh perspectives on life, innovation, and change. Thought leaders who challenge traditional norms and inspire transformative thinking took the stage, motivating attendees to adopt new viewpoints and embrace change as a catalyst for progress. The event encouraged a shift in mindset, empowering participants to see radicalism as a force for positive transformation.",
      date: TODO,
      venue: TODO,
      source: "https://tedxcusat.in/#journey",
      photos: [
        photos["archive/2023/photo-1"]
      ],
      speakers: []
    },
    {
      year: 2024,
      title: "Kaleidoscope: Alchemy of Voices",
      name: "Kaleidoscope",
      theme: "Alchemy of Voices",
      description: "The 5th edition of TEDx CUSAT was a remarkable event built around the theme Kaleidoscope: Alchemy of Voices. It brought together diverse perspectives that blended into an inspiring experience. Every speaker delivered their ideas beautifully, keeping the audience engaged throughout, while the connection between speakers and listeners created a shared atmosphere of insight and enjoyment.",
      date: TODO,
      venue: TODO,
      source: "https://tedxcusat.in/#journey",
      photos: [
        photos["archive/2024/photo-1"],
        photos["archive/2024/photo-2"],
        photos["archive/2024/photo-3"],
        photos["archive/2024/photo-4"]
      ],
      speakers: [
        {
          name: "P. R. Poduval",
          role: "Professor, Author",
          org: TODO,
          talk: TODO,
          bio: "A seasoned academic and writer, blending psychology and lived insight to spark reflection, growth, and balanced perspectives on success.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/2024/speaker-p-r-poduval"]
        },
        {
          name: "Hani Musthafa",
          role: "Automobile Journalist",
          org: TODO,
          talk: TODO,
          bio: "A keen automotive voice reshaping car reviews into narratives, grounded in engineering sense, cultural context, and authentic curiosity always.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/2024/speaker-hani-musthafa"]
        },
        {
          name: "Dr. Venu Vasudevan IAS",
          role: "retired IAS Officer",
          org: TODO,
          talk: TODO,
          bio: "A doctor-turned administrator, former Chief Secretary of Kerala, driving progress in tourism, culture, and public policy with lasting impact.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/2024/speaker-dr-venu-vasudevan-ias"]
        },
        {
          name: "Arvind Venugopal",
          role: "Playback Singer",
          org: TODO,
          talk: TODO,
          bio: "A distinctive voice in Malayalam cinema, known for soulful songs that quietly linger, blending emotion, restraint, and narrative depth.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/2024/speaker-arvind-venugopal"]
        },
        {
          name: "Siddhi Mahajankatti",
          role: "Actress",
          org: TODO,
          talk: TODO,
          bio: "An actress, data scientist, and creator known for Aanandam, blending academics, analytics, TEDx insights, and adventure sports passions diverse.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/2024/speaker-siddhi-mahajankatti"]
        },
        {
          name: "Anantharaman Ajay",
          role: "Video Creator",
          org: TODO,
          talk: TODO,
          bio: "Challenging thought, Anantharaman Ajay, creator, storyteller, dissects cinema, science, society to expose complacency and cultural amnesia.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/2024/speaker-anantharaman-ajay"]
        }
      ]
    },
    {
      year: 2026,
      title: "Genesis: From Concept to Impact",
      name: "Genesis",
      theme: "From Concept to Impact",
      date: "Saturday, January 31, 2026",
      time: "09:00 AM - 07:00 PM",
      description: "TEDxCUSAT 2026 unfolds under the theme Genesis: From Concept to Impact, a reflection on the origin of ideas and the journeys they undertake. From a fleeting thought to a force that shapes perspectives, the event explores how ideas are born, nurtured, and transformed into influence. Through immersive talks, curated narratives, and intentional experiences, TEDxCUSAT 2026 invites audiences to witness the evolution of ideas and the impact they leave behind.",
      venue: "Athulya Hall, 2956+JM8, Athulya Rd, Infopark Campus, Infopark, Kakkanad, Kerala 682042, India",
      source: "https://makemypass.com/event/tedxcusat-2025?ticket_id=d75cf885-fda9-467c-b6d9-0266bd420430",
      ticketUrl: "https://makemypass.com/event/tedxcusat-2025?ticket_id=d75cf885-fda9-467c-b6d9-0266bd420430",
      ticketStatus: "This event is invite only. Please contact the event organizer for more details.",
      photos: [],
      speakers: []
    }
  ],
  pendingArchive: {
    source: "https://tedxcusat.in/",
    speakers: {
      source: "https://tedxcusat.in/#speakers",
      heading: "Voices of ’25",
      label: "Speakers.2025",
      entries: [
        {
          name: "Sujith Vaassudev",
          role: "Cinematographer and Film Director",
          org: TODO,
          talk: TODO,
          bio: "Sujith Vasudevan, professionally known as Sujith Vaassudev, is an acclaimed Indian cinematographer and director in modern Malayalam cinema. From camera assistant to independent cinematographer, he shaped iconic films like Drishyam and Lucifer with his visual storytelling. A Kerala State Award winner, he continues redefining cinematic language through bold visuals and direction today globally.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-sujith-vaassudev"]
        },
        {
          name: "Kaif Muhammad",
          role: "Entrepreneur and CEO",
          org: TODO,
          talk: TODO,
          bio: "Kerala-based entrepreneur and multipreneur Kaif Muhammad is shaping the fresh food and beverage space. Founder of Zee Sip, he expanded into Zee Commerce, Zee Chai, and BakeZee. Now CEO of Listo Beverages, he builds impactful brands while sharing practical insights on entrepreneurship, fundraising, branding, innovation, resilience, and startup growth through experience and execution.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-kaif-muhammad"]
        },
        {
          name: "Aparna Premraj",
          role: "Entrepreneur and Influencer",
          org: TODO,
          talk: TODO,
          bio: "Aparna Premraj is a versatile media personality working as a television anchor, model, and digital creator. Known for hosting the podcast 'Unfiltered by Aparna', she sparks honest conversations on culture, creativity, and growth. A LIVA Miss Diva 2023 participant from Kerala, Aparna inspires audiences through authentic storytelling, presence, and impactful social media content.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-aparna-premraj"]
        },
        {
          name: "Ahmad Al Kaashekh",
          role: "Digital Creator and Standup Comedian",
          org: TODO,
          talk: TODO,
          bio: "Ahmad Al Kaashekh is a multidisciplinary creator blending intellect, performance, and digital storytelling. Known for reaction videos, humor, and cultural insight, he creates with depth and authenticity. A content creator, astronomer, singer, and actor, he mastered creation early. Originally from Kerala and now based in the UAE, Ahmad focuses on connection and purpose.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-ahmad-al-kaashekh"]
        },
        {
          name: "Dr. Fahed VP",
          role: "Doctor and RFC Champion",
          org: TODO,
          talk: TODO,
          bio: "Dr. Mohammed Fahed VP is an Ayurvedic doctor and accomplished off-road racer from Kerala. RFC India 2024 Champion, he dominated 26 grueling stages with co-driver Rajeev Lal to qualify for the Global Series Finale. Balancing medicine and motorsport, he mentors enthusiasts and exemplifies discipline, resilience, and passion through competition, community, and personal growth.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-dr-fahed-vp"]
        },
        {
          name: "Sreeraj Gopi",
          role: "Innovator and Scientist",
          org: TODO,
          talk: TODO,
          bio: "From a small village in Kerala to the global stage, Dr. Sreeraj Gopi is a world-renowned scientist in natural products, nanotechnology, and drug delivery. Founder of Molecules Biolabs, he holds 75+ patents, 125+ publications, ranks in Stanford’s top 2%, and pioneers liposomal technologies impacting over 50 countries worldwide as a global advisor today.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-sreeraj-gopi"]
        }
      ]
    },
    gallery: [
      photos["archive/unassigned/gallery-3"],
      photos["archive/unassigned/gallery-8"],
      photos["archive/unassigned/gallery-7"]
    ]
  },
  speakers: [],
  team: [
    {
      name: "Deva Nandan S",
      role: "Organizer",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/deva-nandan-s"]
    },
    {
      name: "Adithyan Pramod",
      role: "Organizer",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/adithyan-pramod"]
    },
    {
      name: "Sheena K M",
      role: "Staff Coordinator",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/sheena-k-m"]
    },
    {
      name: "Kevin Jose Edacheril",
      role: "Treasurer",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/kevin-jose-edacheril"]
    },
    {
      name: "Durga Sumesh",
      role: "Sponsorship Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/durga-sumesh"]
    },
    {
      name: "Sanjeev Shankar",
      role: "Sponsorship Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/sanjeev-shankar"]
    },
    {
      name: "Shazia Nanakkal",
      role: "Curation Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/shazia-nanakkal"]
    },
    {
      name: "Anagha",
      role: "Curation Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/anagha"]
    },
    {
      name: "Dhaliya Noushad",
      role: "Outreach Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/dhaliya-noushad"]
    },
    {
      name: "Riya Fathima",
      role: "Outreach Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/riya-fathima"]
    },
    {
      name: "Jenoo Liju",
      role: "Production Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/jenoo-liju"]
    },
    {
      name: "Akshay S",
      role: "Production Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/akshay-s"]
    },
    {
      name: "Theja Lakshmi",
      role: "Media Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/theja-lakshmi"]
    },
    {
      name: "Gopikrishnan P R",
      role: "Media Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/gopikrishnan-p-r"]
    },
    {
      name: "Abdul Rayif",
      role: "Tech Lead",
      groups: [
        "Core Team",
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/abdul-rayif"]
    },
    {
      name: "Arjun",
      role: "Content Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/arjun"]
    },
    {
      name: "Athira",
      role: "Ambience Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/athira"]
    },
    {
      name: "Asiya Fyroos",
      role: "Ambience Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/asiya-fyroos"]
    },
    {
      name: "Shanif K V",
      role: "Ambience Lead",
      groups: [
        "Core Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/shanif-k-v"]
    },
    {
      name: "Arun Mathew Ajay",
      role: "Developer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/arun-mathew-ajay"]
    },
    {
      name: "Shreya Nithin",
      role: "Developer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/shreya-nithin"]
    },
    {
      name: "Akarsh Balachandran",
      role: "Designer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/akarsh-balachandran"]
    },
    {
      name: "Suraj Sunil",
      role: "Designer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/suraj-sunil"]
    },
    {
      name: "Sebin Thomas",
      role: "Developer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/sebin-thomas"]
    },
    {
      name: "Shiva Sajay",
      role: "Developer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/shiva-sajay"]
    },
    {
      name: "Josh Joseph",
      role: "Developer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/josh-joseph"]
    },
    {
      name: "Adithya Menon",
      role: "Developer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/adithya-menon"]
    },
    {
      name: "Akshay Sunil",
      role: "Developer",
      groups: [
        "Tech Team"
      ],
      source: "https://tedxcusat.in/team",
      photo: photos["team/akshay-sunil"]
    }
  ],
  merch: [
    {
      name: "Genesis Tee",
      description: "A clean streetwear-style tee with a small front logo and the large-scale, intricate 'Genesis' phoenix illustration centered across the shoulders and back.",
      price: "₹369",
      sizes: [
        "XS",
        "S",
        "M",
        "L",
        "XL",
        "2XL",
        "3XL"
      ],
      availability: TODO,
      url: "https://tedxcusat.in/merch",
      purchaseSteps: [
        "View Details",
        "Select Size",
        "Buy Now",
        "Payment Details",
        "Submit Order"
      ],
      source: "https://tedxcusat.in/merch",
      images: [
        photos["merch/genesis-tee-1"],
        photos["merch/genesis-tee-2"]
      ],
      checkout: "on-site"
    },
    {
      name: "Genesis Hoodie",
      description: "This hoodie features a minimalist TEDxCUSAT chest logo on the front and a bold, detailed white phoenix graphic on the back titled 'Genesis' with red accents and '2026' branding.",
      price: "₹749",
      sizes: [
        "XS",
        "S",
        "M",
        "L",
        "XL",
        "2XL",
        "3XL"
      ],
      availability: TODO,
      url: "https://tedxcusat.in/merch",
      purchaseSteps: [
        "View Details",
        "Select Size",
        "Buy Now",
        "Payment Details",
        "Submit Order"
      ],
      source: "https://tedxcusat.in/merch",
      images: [
        photos["merch/genesis-hoodie-1"],
        photos["merch/genesis-hoodie-2"]
      ],
      checkout: "on-site"
    }
  ],
  merchUrl: "https://tedxcusat.in/merch",
  contact: {
    email: "outreach@tedxcusat.in",
    source: "https://linktr.ee/tedxcusat",
    socials: [
      {
        label: "Facebook",
        url: "https://www.facebook.com/tedxcusat21/",
        source: "https://tedxcusat.in/#contact"
      },
      {
        label: "Instagram",
        url: "https://www.instagram.com/tedxcusat/?hl=en",
        source: "https://tedxcusat.in/#contact"
      },
      {
        label: "X (Twitter)",
        url: "https://x.com/tedx_cusat",
        source: "https://tedxcusat.in/#contact"
      },
      {
        label: "LinkedIn",
        url: "https://in.linkedin.com/company/tedxcusat2025",
        source: "https://in.linkedin.com/company/tedxcusat2025"
      }
    ],
    people: [
      {
        name: "DEVA NANDAN",
        role: "Organizer – TEDxCUSAT’25",
        phone: "+91 91882 27875",
        href: "tel:+919188227875",
        source: "https://tedxcusat.in/#contact"
      },
      {
        name: "ADITHYAN PRAMOD",
        role: "Organizer – TEDxCUSAT’25",
        phone: "+91 83049 88035",
        href: "tel:+918304988035",
        source: "https://tedxcusat.in/#contact"
      }
    ]
  },
  footer: {
    source: "https://tedxcusat.in/#contact",
    contactHeading: "Got a Question?",
    contactLabel: "Contact",
    venueHeading: "See You there!",
    venue: {
      name: "Athulya Hall",
      address: "Athulya Hall, Athulya Rd, Infopark Campus, Infopark, Kakkanad, Kerala 682042",
      mapUrl: "https://maps.google.com/maps?ll=10.009028,76.361702&z=18&t=m&hl=en&gl=US&mapclient=embed&cid=978644437776603599",
      mapEmbed: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d491.9871703379792!2d76.35881086686064!3d10.0100123609999!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3b080c9d3187a329%3A0xd94d7ee5b1619cf!2sAthulya%20Hall!5e0!3m2!1sen!2sus!4v1769549107413!5m2!1sen!2sus",
      parking: "Free Parking Space available!",
      source: "https://tedxcusat.in/#contact"
    },
    copyright: "©TEDxCUSAT’25",
    socialHeading: "FOLLOW US ON.",
    licence: TODO
  },
  archiveNavigation: [
    {
      label: "STORE",
      url: "https://tedxcusat.in/merch",
      source: "https://tedxcusat.in/"
    },
    {
      label: "ABOUT",
      url: "https://tedxcusat.in/#about",
      source: "https://tedxcusat.in/"
    },
    {
      label: "SPEAKERS",
      url: "https://tedxcusat.in/#speakers",
      source: "https://tedxcusat.in/"
    },
    {
      label: "JOURNEY",
      url: "https://tedxcusat.in/#journey",
      source: "https://tedxcusat.in/"
    },
    {
      label: "TEAM",
      url: "https://tedxcusat.in/team",
      source: "https://tedxcusat.in/"
    },
    {
      label: "BOOK NOW",
      url: "https://tedxcusat.in/tickets",
      source: "https://tedxcusat.in/"
    }
  ],
  partners: [
    {
      name: "INFOPARK",
      label: "Sponsor 1",
      logoSource: "https://tedxcusat.in/infopark-logo.svg",
      source: "https://tedxcusat.in/tickets"
    },
    {
      name: "CakePots",
      label: "Sponsor 3",
      logoSource: "https://tedxcusat.in/cakePots_logo.svg",
      source: "https://tedxcusat.in/tickets"
    },
    {
      name: "MakeMyPass",
      label: "Sponsor 2",
      logoSource: "https://tedxcusat.in/makemypass-logo.svg",
      source: "https://tedxcusat.in/tickets"
    }
  ]
};

export const artwork = {
  hero: {
    portrait: "/hero/ravi_portrait.webp",
    depth: "/hero/ravi_depth.png",
  },
  logo: {
    src: "/hero-2026/tedxcusat-lockup.png",
    alt: "TEDxCUSAT",
    width: 660,
    height: 160,
  },
  footerWordmark: "/hero-2026/tedxcusat-wordmark.svg",
  subject: {
    src: "/hero-2026/portrait.webp",
    mobile: "/hero-2026/portrait-mobile.webp",
    alt: "",
    width: 2326,
    height: 1290,
  },
};

export const siteCopy = {
  calibrating: "CALIBRATING",
  loaderBeats: ["BLACK", "AMBIENT DUST", "LOGO GATHER", "LOGO HOLD", "FIGURE FLIGHT", "FIGURE RESOLVE", "HERO HAND-OFF"],
  loaderSoftFade: "SOFT FADE",
  heroArtwork: "The Anomaly figure",
  teamDisplay: "Team photograph resolution",
  archiveTexture: "Archive frame texture",
  archiveDisplay: "Archive photograph treatment",
  portraitDisplay: "Speaker portrait treatment",
  cursorTrail: "Cursor dust trail",
  menuDust: "Menu dust",
  staticReady: "Static artwork ready",
  skip: "SKIP",
  theme: "THEME:",
  exploreSpeakers: "Explore speakers",
  navigation: {
    label: "Main navigation",
    about: "About",
    speakers: "Speakers",
    tickets: "Tickets",
    theme: "Theme",
    journey: "Journey",
    team: "Team",
    merch: "Merch",
    menu: "Menu",
    skip: "Skip to content",
  },
  baseline: "02 - BASELINE",
  baselineName: "BASELINE",
  baselineAnomaly: "Inspect the displaced cross",
  anomalyFound: "ANOMALY FOUND",
  anomalies: "ANOMALIES",
  allAnomaliesFound: "ALL ANOMALIES FOUND",
  rulerAnomaly: "Inspect the displaced archive ruler tick",
  interludeLive: "LIVE",
  interludeArchived: "ARCHIVED",
  archive: "03 — ARCHIVE",
  subjects: "04 — SUBJECTS",
  merchTitle: "MERCH",
  merchInfo: "TEDxCUSAT · Genesis",
  merchSizes: "Sizes",
  merchAvailability: "Availability",
  merchUnavailable: "Unavailable",
  merchBuy: "Buy",
  merchEnquire: "Enquire",
  merchLive: "Merch live",
  reserve: "Reserve your seat",
  openTickets: "Open tickets",
  bookingSoon: "Booking details will be announced here",
  soldOut: "Sold out",
  notify: "Notify",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  restored: "RESTORED",
  footer: {
    navigate: "Navigate",
    contact: "Contact",
    follow: "Follow",
    venue: "Venue",
    zone: "IST",
    anomaly: "Inspect the footer’s displaced cross",
    copyright: "© 2026 TEDxCUSAT",
  },
  kochi: "Kochi",
  backToTop: "Back to top",
  licence: "This independent TEDx event is operated under license from TED.",
  anomalyDetected: "ANOMALY DETECTED",
  returnHome: "Return home",
  time: "Time",
  observers: "05 / OBSERVERS",
  teamCount: "PEOPLE BEHIND ANOMALY",
  viewTeam: "VIEW THE TEAM →",
  teamHover: "HOVER TO RESOLVE",
  teamTap: "TAP TO RESOLVE",
  teamClose: "CLOSE  ESC",
  teamPrevious: "PREV",
  teamNext: "NEXT",
  teamDrag: "DRAG",
  observersName: "OBSERVERS",
  resolve: "RESOLVE",
  subjectsName: "SUBJECTS",
  subjectPrefix: "SUBJ-",
  redacted: "Redacted",
  lineupStatus: "LINEUP LOCKED. ANNOUNCING SOON.",
  nextSubject: "Next subject",
  photoPending: "PHOTO PENDING",
  viewDetails: "View Details",
  view: "VIEW",
  close: "Close",
  gap: "-",
  archiveName: "ARCHIVE",
  aboutFacts: ["INDEPENDENT TEDx EVENT", "COCHIN UNIVERSITY OF SCIENCE AND TECHNOLOGY", "KOCHI, INDIA"],
  subject: "SUBJECT 00",
  subjectFrame: "SUBJECT 00 / UNRESOLVED",
  fieldDeviation: "DEVIATION DETECTED",
  about: "About TEDxCUSAT",
  button: "Tickets",
  date: "Date",
  venue: "Venue",
};

export const navigationSections = [
  ["about", siteCopy.navigation.about],
  ["journey", siteCopy.navigation.journey],
  ["speakers", siteCopy.navigation.speakers],
  ["team", siteCopy.navigation.team],
  ["merch", siteCopy.navigation.merch],
  ["tickets", siteCopy.navigation.tickets],
] as const;

export const labCopy = {
  typeTitle: "Type lab",
  tokensTitle: "Tokens",
  display: "Display",
  body: "Body",
  mono: "Mono",
  widthTest: "Width axis",
  widthUnavailable: "No width axis",
  palette: "Colour",
  typeScale: "Type scale",
  spacing: "Spacing",
  shaderOnly: "Shader only",
  families: {
    anybody: "Anybody",
    bricolage: "Bricolage Grotesque",
    unbounded: "Unbounded",
    syne: "Syne",
    instrument: "Instrument Sans",
    geist: "Geist",
    host: "Host Grotesk",
    geistMono: "Geist Mono",
    jetbrains: "JetBrains Mono",
  },
};

export const globalCopy = {
  title: "Global lab",
  controls: "Controls",
  media: "Media target",
  resolve: "Resolve",
  frame: "Frame",
  x: "X",
  y: "Y",
  velocity: "Scroll velocity",
  pixelsPerSecond: "px/s",
  navigation: "Lab navigation",
  scrollToMotion: "Scroll to motion",
  replay: "Replay",
  decrypt: "Decrypt",
  decrypted: "REGISTER LOCKED",
  slice: "Slice reveal",
  scrub: "Word scrub",
  scrubSample: "Scroll through the specimen. Each word resolves in sequence while the line breaks stay in place.",
  drift: "Baseline drift",
  sections: {
    baseline: { index: "02", name: "Baseline" },
    motion: { index: "03", name: "Motion" },
    drift: { index: "04", name: "Register" },
  },
};
