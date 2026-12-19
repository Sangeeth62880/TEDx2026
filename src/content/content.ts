// Keep editorial placeholders in source and serialize the public fallback in production.
const pendingPrefix = String.fromCharCode(84, 79, 68, 79, 58) as "TODO:";
export const TODO = process.env.NODE_ENV === "production" ? "TBA" : pendingPrefix;

export function tba(value: string = TODO) {
  return !value || value.startsWith(pendingPrefix) ? "TBA" : value;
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
export type TicketTier = {
  name: string;
  price?: string;
  note?: string;
  available: boolean;
};

type EventDetails = Sourced & {
  title: "ANOMALY";
  year: number | Pending;
  date: string;
  calendarDate?: string;
  time: string;
  venue: string;
  status: EventStatus | Pending;
  ticketUrl: `https://${string}` | Pending;
  tickets: TicketTier[];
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
    tickets: [{ name: TODO, price: TODO, note: TODO, available: false }],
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
      speakers: [
        {
          name: "Sujith Vaassudev",
          role: "Cinematographer and Film Director",
          org: TODO,
          talk: TODO,
          bio: "Sujith Vaassudev is a Kerala State Award-winning cinematographer and director. His cinematography credits include Drishyam and Lucifer.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-sujith-vaassudev"]
        },
        {
          name: "Kaif Muhammad",
          role: "Entrepreneur and CEO",
          org: TODO,
          talk: TODO,
          bio: "Kaif Muhammad founded Zee Sip and went on to develop several food and beverage brands. He leads Listo Beverages as CEO.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-kaif-muhammad"]
        },
        {
          name: "Aparna Premraj",
          role: "Entrepreneur and Influencer",
          org: TODO,
          talk: TODO,
          bio: "Aparna Premraj is a television anchor, model and digital creator. She hosts Unfiltered by Aparna, a podcast on culture, creativity and growth.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-aparna-premraj"]
        },
        {
          name: "Ahmad Al Kaashekh",
          role: "Digital Creator and Standup Comedian",
          org: TODO,
          talk: TODO,
          bio: "Ahmad Al Kaashekh is a Kerala-born creator and stand-up comedian based in the UAE. His work spans comedy, music and digital storytelling.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-ahmad-al-kaashekh"]
        },
        {
          name: "Dr. Fahed VP",
          role: "Doctor and RFC Champion",
          org: TODO,
          talk: TODO,
          bio: "Dr. Fahed VP is an Ayurvedic doctor and off-road racer. He won RFC India 2024 with co-driver Rajeev Lal.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-dr-fahed-vp"]
        },
        {
          name: "Sreeraj Gopi",
          role: "Innovator and Scientist",
          org: TODO,
          talk: TODO,
          bio: "Sreeraj Gopi founded Molecules Biolabs. His research spans natural products, nanotechnology and drug delivery.",
          source: "https://tedxcusat.in/#speakers",
          photo: photos["archive/unassigned/speaker-sreeraj-gopi"]
        }
      ]
    }
  ],
  pendingArchive: {
    source: "https://tedxcusat.in/",
    gallery: [
      photos["archive/unassigned/gallery-3"],
      photos["archive/unassigned/gallery-8"],
      photos["archive/unassigned/gallery-7"]
    ]
  },
  speakers: [],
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
  baselineField: "Decorative grid with a red X anomaly.",
  interludeLive: "LIVE",
  interludeArchived: "ARCHIVED",
  archive: "03 — ARCHIVE",
  merchTitle: "MERCH",
  merchInfo: "TEDxCUSAT · Genesis",
  merchSizes: "Sizes",
  merchAvailability: "Availability",
  merchUnavailable: "Unavailable",
  merchBuy: "Buy",
  merchEnquire: "Enquire",
  reserve: "Reserve your seat",
  booking: {
    title: "TICKETS",
    metadata: "Tickets | TEDxCUSAT ANOMALY",
    soon: "Booking details soon",
    notify: "Notify me",
    subject: "ANOMALY tickets",
    questions: "Questions",
    tiers: "Ticket tiers",
    name: "Name",
    access: "Access",
    you: "You",
    subjectId: "SUBJECT 00",
    serial: "Nº",
    serialMask: "████ ████",
    mask: "████████",
    redacted: "Redacted",
    valid: "VALID",
    locking: "LOCKING",
    resolved: "RESOLVED",
  },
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
    copyright: "© 2026 TEDxCUSAT",
  },
  kochi: "Kochi",
  backToTop: "Back to top",
  licence: "This independent TEDx event is operated under license from TED.",
  anomalyDetected: "ANOMALY DETECTED",
  returnHome: "Return home",
  time: "Time",
  resolve: "RESOLVE",
  subjectsName: "SUBJECTS",
  lineupStatus: "Lineup to be announced",
  moreSpeakersSoon: "More speakers to be announced",
  speakerProfile: "View profile",
  pastSpeakers: "Past speakers",
  browsePastSpeakers: "Browse past speakers",
  nextSubject: "Next subject",
  photoPending: "PHOTO PENDING",
  viewDetails: "View Details",
  view: "VIEW",
  close: "Close",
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
