import "server-only";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { createElement } from "react";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/utils";
import { sendEmail } from "./send";
import { AdminAlertEmail, UserConfirmationEmail, type Contact, type DetailRow } from "./templates";

type Lang = "en" | "am";
type Copy = {
  subject: string;
  heading: string;
  intro: string;
  next: string[];
  cta?: { label: string; path: string };
};
type EventDef = {
  /** Confirmation to the person, in their language. Missing = no email to the person. */
  user?: Record<Lang, Copy>;
  admin?: { badge: string; heading: string; path: string; button: string };
};

/*
 * Every user action that sends email. {name} and {ref} are filled in.
 * Admin alerts are in English; confirmations follow the language the visitor used.
 */
export const EVENTS = {
  account: {
    user: {
      en: {
        subject: "Welcome to BrokerSodo, {name}",
        heading: "Your account is ready",
        intro: "Thanks for joining BrokerSodo. With one account you can save deals, post jobs, apply for work, find a tutor and open your own store.",
        next: [
          "Sign in any time with your phone number and password.",
          "Complete your profile so employers and students can find you.",
          "Browse the newest deals in Wolaita Sodo.",
        ],
        cta: { label: "Go to my account", path: "/account" },
      },
      am: {
        subject: "እንኳን ወደ ብሮከርሶዶ በደህና መጡ፣ {name}",
        heading: "መለያዎ ዝግጁ ነው",
        intro: "ብሮከርሶዶን ስለተቀላቀሉ እናመሰግናለን። በአንድ መለያ ቅናሾችን ማስቀመጥ፣ ሥራ መለጠፍ፣ ለሥራ ማመልከት፣ አስጠኚ ማግኘት እና የራስዎን ሱቅ መክፈት ይችላሉ።",
        next: [
          "በስልክ ቁጥርዎ እና በይለፍ ቃልዎ በማንኛውም ጊዜ ይግቡ።",
          "አሠሪዎችና ተማሪዎች እንዲያገኙዎት መገለጫዎን ያሟሉ።",
          "በወላይታ ሶዶ ያሉ አዳዲስ ቅናሾችን ይመልከቱ።",
        ],
        cta: { label: "ወደ መለያዬ", path: "/account" },
      },
    },
    admin: { badge: "New account", heading: "{name} created an account", path: "/admin/members", button: "Open members" },
  },
  passwordChanged: {
    user: {
      en: {
        subject: "Your BrokerSodo password was changed",
        heading: "Your password was changed",
        intro: "The password for your BrokerSodo account was just changed, and your other devices were signed out. If this was you, there is nothing else to do.",
        next: [],
      },
      am: {
        subject: "የብሮከርሶዶ የይለፍ ቃልዎ ተቀይሯል",
        heading: "የይለፍ ቃልዎ ተቀይሯል",
        intro: "የብሮከርሶዶ መለያዎ የይለፍ ቃል አሁን ተቀይሯል፤ ሌሎች መሣሪያዎችም ወጥተዋል። ይህን ያደረጉት እርስዎ ከሆኑ ሌላ ምንም ማድረግ አያስፈልግም።",
        next: [],
      },
    },
  },
  inquiry: {
    user: {
      en: {
        subject: "We received your inquiry {ref}",
        heading: "Thanks, a broker will call you soon",
        intro: "We received your inquiry. One of our brokers will call you, usually within a few working hours.",
        next: [
          "A broker checks that the property is still available.",
          "We call you to answer your questions or arrange a viewing.",
          "Viewings are always done together with a BrokerSodo broker.",
        ],
        cta: { label: "Browse more deals", path: "/listings" },
      },
      am: {
        subject: "ጥያቄዎ ደርሶናል {ref}",
        heading: "እናመሰግናለን፤ ደላላችን በቅርቡ ይደውልልዎታል",
        intro: "ጥያቄዎ ደርሶናል። ከደላሎቻችን አንዱ ብዙውን ጊዜ በጥቂት የሥራ ሰዓታት ውስጥ ይደውልልዎታል።",
        next: [
          "ደላላው ንብረቱ አሁንም መኖሩን ያረጋግጣል።",
          "ጥያቄዎን ለመመለስ ወይም ለጉብኝት ቀጠሮ ለመያዝ እንደውልልዎታለን።",
          "ጉብኝት ሁልጊዜ ከብሮከርሶዶ ደላላ ጋር ይደረጋል።",
        ],
        cta: { label: "ሌሎች ቅናሾችን ይመልከቱ", path: "/listings" },
      },
    },
    admin: { badge: "New inquiry", heading: "{name} asked about {ref}", path: "/admin/inquiries", button: "Open inquiries" },
  },
  contact: {
    user: {
      en: {
        subject: "We received your message",
        heading: "Thanks for contacting BrokerSodo",
        intro: "Your message reached our team. We reply to every message, usually within one working day.",
        next: ["Our team reads your message.", "We call or message you in the way you chose."],
        cta: { label: "Visit BrokerSodo", path: "/" },
      },
      am: {
        subject: "መልዕክትዎ ደርሶናል",
        heading: "ብሮከርሶዶን ስላነጋገሩ እናመሰግናለን",
        intro: "መልዕክትዎ ለቡድናችን ደርሷል። ለእያንዳንዱ መልዕክት ብዙውን ጊዜ በአንድ የሥራ ቀን ውስጥ እንመልሳለን።",
        next: ["ቡድናችን መልዕክትዎን ያነባል።", "በመረጡት መንገድ እንደውላለን ወይም መልዕክት እንልካለን።"],
        cta: { label: "ብሮከርሶዶን ይጎብኙ", path: "/" },
      },
    },
    admin: { badge: "Contact form", heading: "New message from {name}", path: "/admin/inquiries", button: "Open inquiries" },
  },
  wanted: {
    user: {
      en: {
        subject: "We're looking for what you want",
        heading: "Your request is with our brokers",
        intro: "Thanks for telling us what you are looking for. Our brokers will search our listings and contacts for a match.",
        next: [
          "Our brokers check your request and look for matches.",
          "We may show it on the Wanted board (without your name or phone) so owners can respond.",
          "We call you as soon as we find something that fits.",
        ],
        cta: { label: "See the Wanted board", path: "/wanted" },
      },
      am: {
        subject: "የሚፈልጉትን እየፈለግንልዎ ነው",
        heading: "ጥያቄዎ ለደላሎቻችን ደርሷል",
        intro: "የሚፈልጉትን ስለነገሩን እናመሰግናለን። ደላሎቻችን በማስታወቂያዎቻችንና በግንኙነቶቻችን ውስጥ ተስማሚውን ይፈልጋሉ።",
        next: [
          "ደላሎቻችን ጥያቄዎን አይተው ተስማሚ ነገር ይፈልጋሉ።",
          "ባለቤቶች እንዲመልሱ ጥያቄዎን (ያለ ስምና ስልክዎ) በ«ይፈለጋል» ገጽ ላይ ልናወጣው እንችላለን።",
          "የሚስማማ ነገር እንዳገኘን እንደውልልዎታለን።",
        ],
        cta: { label: "የ«ይፈለጋል» ገጹን ይመልከቱ", path: "/wanted" },
      },
    },
    admin: { badge: "Wanted request", heading: "{name} is looking for something", path: "/admin/wanted", button: "Open wanted requests" },
  },
  wantedResponse: {
    user: {
      en: {
        subject: "Thanks, we received your offer",
        heading: "We'll check your offer",
        intro: "Thanks for answering a Wanted request. A broker will check your offer and call you if it is a match.",
        next: ["A broker compares your offer with the request.", "If it fits, we call you to arrange the next step."],
        cta: { label: "See more Wanted requests", path: "/wanted" },
      },
      am: {
        subject: "እናመሰግናለን፤ ያቀረቡት ደርሶናል",
        heading: "ያቀረቡትን እናያለን",
        intro: "ለ«ይፈለጋል» ጥያቄ ምላሽ ስለሰጡ እናመሰግናለን። ደላላ ያቀረቡትን አይቶ ተስማሚ ከሆነ ይደውልልዎታል።",
        next: ["ደላላው ያቀረቡትን ከጥያቄው ጋር ያነጻጽራል።", "ተስማሚ ከሆነ ለቀጣዩ እርምጃ እንደውልልዎታለን።"],
        cta: { label: "ሌሎች ጥያቄዎችን ይመልከቱ", path: "/wanted" },
      },
    },
    admin: { badge: "Wanted response", heading: "{name} may have a match", path: "/admin/wanted", button: "Open wanted requests" },
  },
  submission: {
    user: {
      en: {
        subject: "We received your property: {ref}",
        heading: "Thank you, we received your property",
        intro: "Thanks for choosing BrokerSodo. Our team will review your property and contact you before it goes live.",
        next: [
          "A staff member reviews your details and photos, usually within one working day.",
          "We call you to confirm the details, price and viewing times.",
          "Once approved, your property is published on BrokerSodo.",
        ],
        cta: { label: "See how it works", path: "/how-it-works" },
      },
      am: {
        subject: "ንብረትዎ ደርሶናል፦ {ref}",
        heading: "እናመሰግናለን፤ ንብረትዎ ደርሶናል",
        intro: "ብሮከርሶዶን ስለመረጡ እናመሰግናለን። ቡድናችን ንብረትዎን ገምግሞ ከመታተሙ በፊት ያነጋግርዎታል።",
        next: [
          "ሠራተኛችን ዝርዝሩንና ፎቶዎቹን ብዙውን ጊዜ በአንድ የሥራ ቀን ውስጥ ይገመግማል።",
          "ዝርዝሩን፣ ዋጋውንና የጉብኝት ሰዓቱን ለማረጋገጥ እንደውልልዎታለን።",
          "ከጸደቀ በኋላ ንብረትዎ በብሮከርሶዶ ላይ ይታተማል።",
        ],
        cta: { label: "እንዴት እንደሚሠራ ይመልከቱ", path: "/how-it-works" },
      },
    },
    admin: { badge: "Property submission", heading: "{name} submitted a property", path: "/admin/submissions", button: "Review submission" },
  },
  jobPost: {
    user: {
      en: {
        subject: "Your job post was received: {ref}",
        heading: "We received your job post",
        intro: "Thanks for hiring through BrokerSodo. We check every job before it is published, to keep job seekers safe.",
        next: [
          "Our team reviews your job, usually within one working day.",
          "We may call you to confirm the details.",
          "Once approved, it appears on the Jobs page and people can apply.",
        ],
        cta: { label: "See the Jobs page", path: "/jobs" },
      },
      am: {
        subject: "የሥራ ማስታወቂያዎ ደርሶናል፦ {ref}",
        heading: "የሥራ ማስታወቂያዎ ደርሶናል",
        intro: "በብሮከርሶዶ በኩል ስለሚቀጥሩ እናመሰግናለን። ሥራ ፈላጊዎችን ለመጠበቅ እያንዳንዱን ማስታወቂያ ከመታተሙ በፊት እንመለከታለን።",
        next: [
          "ቡድናችን ማስታወቂያዎን ብዙውን ጊዜ በአንድ የሥራ ቀን ውስጥ ይገመግማል።",
          "ዝርዝሩን ለማረጋገጥ ልንደውልልዎ እንችላለን።",
          "ከጸደቀ በኋላ በሥራዎች ገጽ ላይ ይወጣል፤ ሰዎችም ማመልከት ይችላሉ።",
        ],
        cta: { label: "የሥራዎች ገጽ", path: "/jobs" },
      },
    },
    admin: { badge: "Job post", heading: "{name} posted a job", path: "/admin/jobs", button: "Review job" },
  },
  jobApplication: {
    user: {
      en: {
        subject: "Your application was sent",
        heading: "Good luck, your application was sent",
        intro: "We received your application. The employer and our team will review it.",
        next: [
          "Applications are reviewed after the job closes or as they arrive.",
          "Shortlisted people are contacted by phone.",
          "If you have an account, you can follow your applications there.",
        ],
        cta: { label: "Find more jobs", path: "/jobs" },
      },
      am: {
        subject: "ማመልከቻዎ ተልኳል",
        heading: "መልካም ዕድል፤ ማመልከቻዎ ተልኳል",
        intro: "ማመልከቻዎ ደርሶናል። አሠሪውና ቡድናችን ይገመግሙታል።",
        next: [
          "ማመልከቻዎች ሲደርሱ ወይም ማስታወቂያው ሲዘጋ ይገመገማሉ።",
          "ለቀጣይ ደረጃ የተመረጡ በስልክ ይጠራሉ።",
          "መለያ ካለዎት ማመልከቻዎን እዚያ መከታተል ይችላሉ።",
        ],
        cta: { label: "ሌሎች ሥራዎችን ይፈልጉ", path: "/jobs" },
      },
    },
    admin: { badge: "Job application", heading: "{name} applied for a job", path: "/admin/jobs", button: "Open jobs" },
  },
  seeker: {
    user: {
      en: {
        subject: "Your talent profile was received",
        heading: "Your profile is with our team",
        intro: "Thanks for adding your profile. Employers in Wolaita Sodo use BrokerSodo to find people like you.",
        next: [
          "Our team checks your profile.",
          "If you chose a public profile, it is listed on Find Talent (first name only).",
          "We call you when an employer is interested.",
        ],
        cta: { label: "Browse jobs", path: "/jobs" },
      },
      am: {
        subject: "የችሎታ መገለጫዎ ደርሶናል",
        heading: "መገለጫዎ ለቡድናችን ደርሷል",
        intro: "መገለጫዎን ስላስገቡ እናመሰግናለን። በወላይታ ሶዶ ያሉ አሠሪዎች እንደ እርስዎ ያሉ ሰዎችን በብሮከርሶዶ ያገኛሉ።",
        next: [
          "ቡድናችን መገለጫዎን ይመለከታል።",
          "ይፋዊ መገለጫ ከመረጡ በ«ችሎታ ፈልግ» ገጽ ላይ (የመጀመሪያ ስም ብቻ) ይወጣል።",
          "አሠሪ ሲፈልግዎ እንደውልልዎታለን።",
        ],
        cta: { label: "ሥራዎችን ይመልከቱ", path: "/jobs" },
      },
    },
    admin: { badge: "Talent profile", heading: "{name} added a talent profile", path: "/admin/job-seekers", button: "Open job seekers" },
  },
  tutor: {
    user: {
      en: {
        subject: "Your tutor profile was received",
        heading: "Thanks for joining as a tutor",
        intro: "We received your tutor profile. Our team checks every tutor before they appear on BrokerSodo.",
        next: [
          "We review your subjects, experience and documents.",
          "We may call you for a short interview.",
          "Once approved, parents and students can find you on the Tutors page.",
        ],
        cta: { label: "See the Tutors page", path: "/tutors" },
      },
      am: {
        subject: "የአስጠኚ መገለጫዎ ደርሶናል",
        heading: "እንደ አስጠኚ ስለተቀላቀሉ እናመሰግናለን",
        intro: "የአስጠኚ መገለጫዎ ደርሶናል። እያንዳንዱ አስጠኚ በብሮከርሶዶ ከመውጣቱ በፊት ቡድናችን ይመለከታል።",
        next: [
          "የትምህርት ዓይነቶችዎን፣ ልምድዎንና ሰነዶችዎን እንገመግማለን።",
          "ለአጭር ቃለ መጠይቅ ልንደውልልዎ እንችላለን።",
          "ከጸደቀ በኋላ ወላጆችና ተማሪዎች በአስጠኚዎች ገጽ ላይ ያገኙዎታል።",
        ],
        cta: { label: "የአስጠኚዎች ገጽ", path: "/tutors" },
      },
    },
    admin: { badge: "Tutor profile", heading: "{name} wants to tutor", path: "/admin/tutors", button: "Review tutor" },
  },
  tutorRequest: {
    user: {
      en: {
        subject: "We're finding you a tutor",
        heading: "Your tutor request was received",
        intro: "Thanks for your request. We match students with checked tutors in Wolaita Sodo.",
        next: ["Our team looks for a tutor who fits the subject, level and area.", "We call you to introduce the tutor and agree on times."],
        cta: { label: "Browse tutors", path: "/tutors" },
      },
      am: {
        subject: "አስጠኚ እየፈለግንልዎ ነው",
        heading: "የአስጠኚ ጥያቄዎ ደርሶናል",
        intro: "ስለጠየቁ እናመሰግናለን። ተማሪዎችን በወላይታ ሶዶ ካሉ የተረጋገጡ አስጠኚዎች ጋር እናገናኛለን።",
        next: ["ቡድናችን ለትምህርቱ፣ ለክፍሉና ለአካባቢው የሚስማማ አስጠኚ ይፈልጋል።", "አስጠኚውን ለማስተዋወቅና ሰዓት ለመወሰን እንደውልልዎታለን።"],
        cta: { label: "አስጠኚዎችን ይመልከቱ", path: "/tutors" },
      },
    },
    admin: { badge: "Tutor request", heading: "{name} needs a tutor", path: "/admin/tutor-requests", button: "Open tutor requests" },
  },
  tutorReview: {
    user: {
      en: {
        subject: "Thanks for your review",
        heading: "Thanks for reviewing your tutor",
        intro: "Your review helps other families choose the right tutor. It appears after a quick check by our team.",
        next: [],
        cta: { label: "Browse tutors", path: "/tutors" },
      },
      am: {
        subject: "ስለ አስተያየትዎ እናመሰግናለን",
        heading: "አስጠኚዎን ስለገመገሙ እናመሰግናለን",
        intro: "አስተያየትዎ ሌሎች ቤተሰቦች ትክክለኛውን አስጠኚ እንዲመርጡ ይረዳል። ቡድናችን ካየው በኋላ ይታተማል።",
        next: [],
        cta: { label: "አስጠኚዎችን ይመልከቱ", path: "/tutors" },
      },
    },
    admin: { badge: "Tutor review", heading: "{name} reviewed a tutor", path: "/admin/reviews", button: "Review it" },
  },
  talentRequest: {
    user: {
      en: {
        subject: "We received your request",
        heading: "We'll connect you with this person",
        intro: "Thanks for your interest in someone on Find Talent. For everyone's safety, our team makes the introduction.",
        next: ["We contact the person and check they are available.", "We call you to arrange the next step."],
        cta: { label: "Find more talent", path: "/talent" },
      },
      am: {
        subject: "ጥያቄዎ ደርሶናል",
        heading: "ከዚህ ሰው ጋር እናገናኝዎታለን",
        intro: "በ«ችሎታ ፈልግ» ላይ ያለን ሰው ስለፈለጉ እናመሰግናለን። ለሁሉም ደህንነት ቡድናችን ያስተዋውቃል።",
        next: ["ሰውየውን አግኝተን መኖሩን እናረጋግጣለን።", "ለቀጣዩ እርምጃ እንደውልልዎታለን።"],
        cta: { label: "ሌሎች ችሎታዎችን ይፈልጉ", path: "/talent" },
      },
    },
    admin: { badge: "Talent request", heading: "{name} wants to hire from Find Talent", path: "/admin/talent-requests", button: "Open talent requests" },
  },
  store: {
    user: {
      en: {
        subject: "Your store was received: {ref}",
        heading: "Your store is almost live",
        intro: "Thanks for opening a store on BrokerSodo. Our team checks every new store before it goes public.",
        next: [
          "We review your store details, usually within one working day.",
          "Meanwhile you can add products from your account.",
          "Once approved, your store appears on the Stores page.",
        ],
        cta: { label: "Manage my store", path: "/account" },
      },
      am: {
        subject: "ሱቅዎ ደርሶናል፦ {ref}",
        heading: "ሱቅዎ ሊከፈት ጥቂት ቀርቶታል",
        intro: "በብሮከርሶዶ ሱቅ ስለከፈቱ እናመሰግናለን። እያንዳንዱ አዲስ ሱቅ ይፋ ከመሆኑ በፊት ቡድናችን ያየዋል።",
        next: [
          "የሱቅዎን ዝርዝር ብዙውን ጊዜ በአንድ የሥራ ቀን ውስጥ እንገመግማለን።",
          "እስከዚያው ከመለያዎ ዕቃዎችን መጨመር ይችላሉ።",
          "ከጸደቀ በኋላ ሱቅዎ በሱቆች ገጽ ላይ ይወጣል።",
        ],
        cta: { label: "ሱቄን ያስተዳድሩ", path: "/account" },
      },
    },
    admin: { badge: "New store", heading: "{name} opened a store", path: "/admin/stores", button: "Review store" },
  },
  storeItem: {
    admin: { badge: "Store item", heading: "{name} added a product", path: "/admin/stores", button: "Open stores" },
  },
  officeReport: {
    user: {
      en: {
        subject: "Thanks for the correction",
        heading: "Thanks for helping keep the directory right",
        intro: "We received your correction for a government office. Our team will check it and update the page.",
        next: [],
        cta: { label: "Government offices", path: "/offices" },
      },
      am: {
        subject: "ስለ እርማቱ እናመሰግናለን",
        heading: "ማውጫውን ትክክል ለማድረግ ስለረዱ እናመሰግናለን",
        intro: "ስለ መንግሥት ቢሮ ያቀረቡት እርማት ደርሶናል። ቡድናችን አረጋግጦ ገጹን ያስተካክላል።",
        next: [],
        cta: { label: "የመንግሥት ቢሮዎች", path: "/offices" },
      },
    },
    admin: { badge: "Office correction", heading: "Correction for {ref}", path: "/admin/offices", button: "Open offices" },
  },
} satisfies Record<string, EventDef>;

export type EmailEvent = keyof typeof EVENTS;

/** Labels for the details table. Values are shown as given. */
const LABELS: Record<string, Record<Lang, string>> = {
  ref: { en: "Reference", am: "መለያ ቁጥር" },
  title: { en: "Title", am: "ርዕስ" },
  category: { en: "Category", am: "ምድብ" },
  deal: { en: "For", am: "ለ" },
  price: { en: "Price", am: "ዋጋ" },
  budget: { en: "Budget", am: "በጀት" },
  area: { en: "Area", am: "አካባቢ" },
  job: { en: "Job", am: "ሥራ" },
  employer: { en: "Employer", am: "አሠሪ" },
  subject: { en: "Subject", am: "ትምህርት" },
  level: { en: "Level", am: "ደረጃ" },
  tutor: { en: "Tutor", am: "አስጠኚ" },
  rating: { en: "Rating", am: "ደረጃ" },
  store: { en: "Store", am: "ሱቅ" },
  item: { en: "Product", am: "ዕቃ" },
  office: { en: "Office", am: "ቢሮ" },
  role: { en: "Role", am: "ሙያ" },
  message: { en: "Message", am: "መልዕክት" },
  contactBy: { en: "Contact by", am: "የመገናኛ መንገድ" },
};

const SHARED: Record<Lang, { greeting: string; detailsTitle: string; nextTitle: string; help: string; footer: string }> = {
  en: {
    greeting: "Hello {name},",
    detailsTitle: "What you sent",
    nextTitle: "What happens next",
    help: "Questions? Call us on {phone} or reply to this email. Never send money to anyone before seeing a property with a BrokerSodo broker.",
    footer: "You get this email because you used brokersodo.com with this address. If it wasn't you, you can ignore it.",
  },
  am: {
    greeting: "ጤና ይስጥልኝ {name}፣",
    detailsTitle: "የላኩት",
    nextTitle: "ቀጥሎ ምን ይሆናል",
    help: "ጥያቄ ካለዎት በ{phone} ይደውሉልን ወይም ለዚህ ኢሜይል ይመልሱ። ንብረቱን ከብሮከርሶዶ ደላላ ጋር ሳያዩ ለማንም ገንዘብ አይላኩ።",
    footer: "ይህ ኢሜይል የደረሰዎት brokersodo.comን በዚህ አድራሻ ስለተጠቀሙ ነው። እርስዎ ካልሆኑ ችላ ሊሉት ይችላሉ።",
  },
};

export type Notice = {
  event: EmailEvent;
  person: { name: string; phone?: string | null; email?: string | null };
  /** Key → value; keys from LABELS get translated labels. Empty values are skipped. */
  details?: Record<string, string | number | null | undefined>;
  /** Reference code shown in subjects and headings (listing ref, job ref, office name...). */
  ref?: string | null;
  /** Page for the person's button, overriding the default. */
  userPath?: string;
  /** Admin page for the staff button, overriding the default. */
  adminPath?: string;
  /** Send the staff alert (default true). */
  alertStaff?: boolean;
  /** Language of the confirmation; defaults to the language the visitor is using. */
  lang?: Lang;
};

/**
 * Sends the confirmation (when the person gave an email) and the staff alert,
 * after the response has gone back to the visitor. Never throws.
 */
export function sendNotice(n: Notice): void {
  const job = () => deliverNotice(n).catch((e) => console.error("[email] notify failed:", e));
  try {
    after(job);
  } catch {
    // Outside a request (scripts, tests): send now.
    void job();
  }
}

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const tidy = (s: string) => s.replace(/\s+([:፦])\s*$/, "").replace(/\s{2,}/g, " ").trim();

async function currentLang(): Promise<Lang> {
  try {
    return (await getLocale()) === "am" ? "am" : "en";
  } catch {
    return "en";
  }
}

/** Builds and sends both emails now. Use sendNotice() from actions; this is for scripts. */
export async function deliverNotice(n: Notice): Promise<void> {
  const def: EventDef = EVENTS[n.event];
  const [lang, settings] = await Promise.all([
    n.lang ?? currentLang(),
    db.siteSettings.findUnique({
      where: { id: "site" },
      select: { phonePrimary: true, telegramUsername: true, email: true, addressEn: true, addressAm: true, alertEmails: true },
    }),
  ]);
  const base = siteUrl();
  const contact: Contact = {
    phone: settings?.phonePrimary ?? "",
    telegram: settings?.telegramUsername ?? null,
    email: settings?.email ?? null,
    address: (lang === "am" ? settings?.addressAm : settings?.addressEn) ?? null,
  };
  const fullName = n.person.name.trim();
  const vars = { name: fullName.split(/\s+/)[0] ?? "", ref: n.ref ?? "", phone: contact.phone };
  const rows = (l: Lang): DetailRow[] =>
    Object.entries(n.details ?? {})
      .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
      .map(([k, v]) => ({ label: LABELS[k]?.[l] ?? k, value: String(v).slice(0, 400) }));
  const jobs: Promise<void>[] = [];

  if (def.user && n.person.email) {
    const c = def.user[lang];
    const shared = SHARED[lang];
    const prefix = lang === "am" ? "/am" : "";
    const ctaPath = n.userPath ?? c.cta?.path;
    jobs.push(
      sendEmail({
        tag: `user-${n.event}`,
        to: [n.person.email],
        subject: tidy(fill(c.subject, vars)),
        replyTo: settings?.email,
        react: createElement(UserConfirmationEmail, {
          lang,
          siteUrl: base,
          contact,
          preview: fill(c.intro, vars).slice(0, 110),
          greeting: vars.name ? fill(shared.greeting, vars) : shared.greeting.replace(/\s*\{name\}/, ""),
          heading: tidy(fill(c.heading, vars)),
          intro: fill(c.intro, vars),
          detailsTitle: shared.detailsTitle,
          details: rows(lang),
          nextTitle: shared.nextTitle,
          next: c.next.map((s) => fill(s, vars)),
          cta: c.cta && ctaPath ? { label: c.cta.label, href: `${base}${prefix}${ctaPath === "/" ? "" : ctaPath}` } : undefined,
          help: fill(shared.help, vars),
          footerNote: shared.footer,
        }),
      }),
    );
  }

  if (def.admin && n.alertStaff !== false) {
    const to = staffRecipients(settings?.alertEmails ?? [], settings?.email);
    if (to.length) {
      const a = def.admin;
      const who = fullName || "A visitor";
      const adminVars = { ...vars, name: who, ref: n.ref ?? "" };
      const heading = tidy(fill(a.heading, adminVars)).replace(/\s+(about|for)\s*$/, "");
      const person: DetailRow[] = [
        { label: "Name", value: fullName || "(not given)" },
        ...(n.person.phone ? [{ label: "Phone", value: n.person.phone }] : []),
        ...(n.person.email ? [{ label: "Email", value: n.person.email }] : []),
      ];
      jobs.push(
        sendEmail({
          tag: `admin-${n.event}`,
          to,
          subject: `[BrokerSodo] ${a.badge}: ${heading}`,
          replyTo: n.person.email,
          react: createElement(AdminAlertEmail, {
            siteUrl: base,
            contact,
            preview: `${a.badge}: ${heading}`,
            badge: a.badge,
            heading,
            summary: `${who} used the site just now. Follow up from the admin panel.`,
            person,
            details: rows("en"),
            cta: { label: a.button, href: `${base}${n.adminPath ?? a.path}` },
            when: new Date().toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", dateStyle: "medium", timeStyle: "short" }) + " (Addis Ababa time)",
          }),
        }),
      );
    }
  }
  await Promise.all(jobs);
}

/** Alert emails from Admin → Settings, then the site email, then ADMIN_ALERT_EMAILS. */
function staffRecipients(list: string[], siteEmail?: string | null): string[] {
  if (list.length) return list;
  if (siteEmail) return [siteEmail];
  return (process.env.ADMIN_ALERT_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** "PRIMARY_SCHOOL" → "Primary school" for catalog keys shown in emails. */
export function pretty(v: string | string[] | null | undefined): string | null {
  if (v == null) return null;
  const list = Array.isArray(v) ? v : [v];
  const out = list.filter(Boolean).map((s) => s.replace(/[_-]+/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()));
  return out.length ? out.join(", ") : null;
}
