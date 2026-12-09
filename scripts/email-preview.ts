/**
 * Renders every email (user confirmation in English and Amharic, plus the staff alert)
 * into .email-outbox/ so you can open them in a browser. Sends nothing.
 *
 *   npm run email:preview
 */
import Module from "node:module";
import { rm } from "node:fs/promises";
import path from "node:path";

// "server-only" throws outside Next.js; this script is server code, so treat it as empty.
const load = (Module as unknown as { _load: (req: string, ...rest: unknown[]) => unknown });
const original = load._load;
load._load = (req, ...rest) => (req === "server-only" ? {} : original(req, ...rest));

// Never send from this script, even when a key is set in .env.
delete process.env.RESEND_API_KEY;
process.env.ADMIN_ALERT_EMAILS ||= "staff@brokersodo.com";

type Sample = Parameters<typeof import("../src/lib/email/notify").deliverNotice>[0];

const person = { name: "Abebe Kebede", phone: "+251911223344", email: "abebe@example.com" };
const samples: Sample[] = [
  { event: "account", person },
  { event: "inquiry", person, ref: "BS-0101", details: { ref: "BS-0101", title: "Toyota Vitz 2012", message: "Is it still available? Can I see it on Saturday?", contactBy: "CALL" }, userPath: "/listings/toyota-vitz-2012-bs-v-0101" },
  { event: "contact", person, details: { message: "I want to sell my house near Arada.", contactBy: "TELEGRAM" } },
  { event: "wanted", person, details: { category: "Houses for sale", deal: "Buy", budget: "2,000,000 ETB – 3,500,000 ETB", area: "Arada", message: "3 bedroom house with a compound, near the main road." } },
  { event: "wantedResponse", person, details: { message: "I have a 3 bedroom house in Arada for 3.2M." } },
  { event: "submission", person, ref: "Toyota Vitz 2012", details: { title: "Toyota Vitz 2012", category: "Cars & Vehicles", deal: "Sale", price: "1,450,000 ETB (negotiable)", area: "Mehal Ketema" } },
  { event: "jobPost", person, ref: "J-0042", details: { ref: "J-0042", job: "Accountant", employer: "Sodo Trading PLC", category: "Finance" } },
  { event: "jobApplication", person, ref: "J-0042", details: { job: "Accountant", ref: "J-0042" } },
  { event: "seeker", person, details: { role: "Electrician", category: "Construction" } },
  { event: "tutor", person, details: { subject: "Mathematics, Physics", level: "Grade 9 12" } },
  { event: "tutorRequest", person, details: { subject: "English", level: "Grade 8", message: "Two evenings a week at home." } },
  { event: "tutorReview", person, details: { tutor: "Meron", rating: "5 / 5", message: "Very patient and clear." } },
  { event: "talentRequest", person, details: { employer: "Sodo Hotel", role: "Dawit · Chef", message: "We need a chef from next month." } },
  { event: "store", person, ref: "Abebe Electronics", details: { store: "Abebe Electronics", ref: "S-0007", category: "Electronics" } },
  { event: "storeItem", person, details: { store: "Abebe Electronics", item: "Samsung A15", price: "18,500 ETB" } },
  { event: "officeReport", person: { name: "", phone: null, email: "visitor@example.com" }, ref: "Wolaita Sodo City Revenue Office", details: { office: "Wolaita Sodo City Revenue Office", message: "The office now opens at 8:00, not 8:30." } },
  { event: "passwordChanged", person },
];

async function main() {
  const { deliverNotice } = await import("../src/lib/email/notify");
  await rm(path.join(process.cwd(), ".email-outbox"), { recursive: true, force: true });
  for (const s of samples) {
    await deliverNotice({ ...s, lang: "en" });
    await deliverNotice({ ...s, lang: "am", alertStaff: false });
  }
  console.log(`\nDone: open the files in .email-outbox/ in your browser.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
