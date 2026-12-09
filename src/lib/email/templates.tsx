/** @jsxRuntime automatic */
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";

/* Brand colours. Buttons are red or yellow, never dark blue. */
const RED = "#e30613";
const YELLOW = "#ffc20e";
const INK = "#1f2433";
const MUTED = "#5c6273";
const LINE = "#e5e6ea";
const SOFT = "#f6f7f9";

const font =
  "'Noto Sans Ethiopic','Nyala','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type Contact = { phone: string; telegram?: string | null; email?: string | null; address?: string | null };
export type DetailRow = { label: string; value: string };

type LayoutProps = {
  lang: "en" | "am";
  preview: string;
  siteUrl: string;
  contact: Contact;
  footerNote: string;
  children: ReactNode;
};

function Layout({ lang, preview, siteUrl, contact, footerNote, children }: LayoutProps) {
  return (
    <Html lang={lang}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: SOFT, margin: 0, padding: "24px 0", fontFamily: font, color: INK }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", backgroundColor: "#ffffff", borderRadius: 12, overflow: "hidden", border: `1px solid ${LINE}` }}>
          {/* Yellow and red brand stripe */}
          <Section>
            <Row>
              <Column style={{ height: 6, backgroundColor: RED, width: "70%" }} />
              <Column style={{ height: 6, backgroundColor: YELLOW, width: "30%" }} />
            </Row>
          </Section>
          <Section style={{ padding: "22px 28px 6px" }}>
            <Link href={siteUrl}>
              <Img src={`${siteUrl}/brand/logo-horizontal.png`} alt="BrokerSodo" width={168} height={41} style={{ display: "block" }} />
            </Link>
          </Section>
          <Section style={{ padding: "8px 28px 24px" }}>{children}</Section>
          <Section style={{ backgroundColor: SOFT, padding: "18px 28px", borderTop: `1px solid ${LINE}` }}>
            <Text style={{ margin: 0, fontSize: 13, lineHeight: "20px", color: MUTED }}>
              <strong style={{ color: INK }}>BrokerSodo</strong> · Wolaita Sodo
              {contact.address ? ` · ${contact.address}` : ""}
            </Text>
            <Text style={{ margin: "4px 0 0", fontSize: 13, lineHeight: "20px", color: MUTED }}>
              <Link href={`tel:${contact.phone}`} style={{ color: RED, textDecoration: "none" }}>
                {contact.phone}
              </Link>
              {contact.telegram ? (
                <>
                  {" · "}
                  <Link href={`https://t.me/${contact.telegram}`} style={{ color: RED, textDecoration: "none" }}>
                    Telegram @{contact.telegram}
                  </Link>
                </>
              ) : null}
              {" · "}
              <Link href={siteUrl} style={{ color: RED, textDecoration: "none" }}>
                {siteUrl.replace(/^https?:\/\//, "")}
              </Link>
            </Text>
            <Text style={{ margin: "10px 0 0", fontSize: 12, lineHeight: "18px", color: MUTED }}>{footerNote}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

function Details({ rows }: { rows: DetailRow[] }) {
  if (!rows.length) return null;
  return (
    <Section style={{ backgroundColor: SOFT, borderRadius: 10, padding: "6px 16px", margin: "18px 0 6px" }}>
      {rows.map((r, i) => (
        <Row key={i} style={{ borderBottom: i < rows.length - 1 ? `1px solid ${LINE}` : undefined }}>
          <Column style={{ width: "38%", padding: "9px 8px 9px 0", fontSize: 13, color: MUTED, verticalAlign: "top" }}>{r.label}</Column>
          <Column style={{ padding: "9px 0", fontSize: 14, color: INK, fontWeight: 600, verticalAlign: "top", wordBreak: "break-word" }}>{r.value}</Column>
        </Row>
      ))}
    </Section>
  );
}

function CtaButton({ href, label, tone = "red" }: { href: string; label: string; tone?: "red" | "yellow" }) {
  return (
    <Button
      href={href}
      style={{
        backgroundColor: tone === "red" ? RED : YELLOW,
        color: tone === "red" ? "#ffffff" : INK,
        fontSize: 15,
        fontWeight: 700,
        borderRadius: 8,
        padding: "12px 22px",
        textDecoration: "none",
        display: "inline-block",
      }}
    >
      {label}
    </Button>
  );
}

export type UserEmailProps = {
  lang: "en" | "am";
  siteUrl: string;
  contact: Contact;
  preview: string;
  greeting: string;
  heading: string;
  intro: string;
  detailsTitle?: string;
  details: DetailRow[];
  nextTitle: string;
  next: string[];
  cta?: { label: string; href: string };
  help: string;
  footerNote: string;
};

/** Confirmation to the person who did something on the site. */
export function UserConfirmationEmail(p: UserEmailProps) {
  return (
    <Layout lang={p.lang} preview={p.preview} siteUrl={p.siteUrl} contact={p.contact} footerNote={p.footerNote}>
      <Text style={{ margin: "8px 0 0", fontSize: 15, color: MUTED }}>{p.greeting}</Text>
      <Heading as="h1" style={{ margin: "6px 0 10px", fontSize: 23, lineHeight: "30px", color: INK }}>
        {p.heading}
      </Heading>
      <Text style={{ margin: 0, fontSize: 15, lineHeight: "24px", color: INK }}>{p.intro}</Text>
      {p.detailsTitle && p.details.length ? (
        <Text style={{ margin: "20px 0 0", fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: MUTED }}>
          {p.detailsTitle}
        </Text>
      ) : null}
      <Details rows={p.details} />
      {p.next.length ? (
        <>
          <Text style={{ margin: "20px 0 8px", fontSize: 16, fontWeight: 700, color: INK }}>{p.nextTitle}</Text>
          {p.next.map((step, i) => (
            <Row key={i} style={{ marginBottom: 8 }}>
              <Column style={{ width: 30, verticalAlign: "top" }}>
                <Text
                  style={{
                    margin: 0,
                    width: 22,
                    height: 22,
                    lineHeight: "22px",
                    borderRadius: 11,
                    backgroundColor: YELLOW,
                    color: INK,
                    fontSize: 12,
                    fontWeight: 700,
                    textAlign: "center",
                  }}
                >
                  {i + 1}
                </Text>
              </Column>
              <Column style={{ verticalAlign: "top" }}>
                <Text style={{ margin: 0, fontSize: 14, lineHeight: "22px", color: INK }}>{step}</Text>
              </Column>
            </Row>
          ))}
        </>
      ) : null}
      {p.cta ? (
        <Section style={{ margin: "22px 0 4px" }}>
          <CtaButton href={p.cta.href} label={p.cta.label} />
        </Section>
      ) : null}
      <Hr style={{ borderColor: LINE, margin: "24px 0 14px" }} />
      <Text style={{ margin: 0, fontSize: 14, lineHeight: "22px", color: MUTED }}>{p.help}</Text>
    </Layout>
  );
}

export type AdminEmailProps = {
  siteUrl: string;
  contact: Contact;
  preview: string;
  badge: string;
  heading: string;
  summary: string;
  person: DetailRow[];
  details: DetailRow[];
  cta: { label: string; href: string };
  when: string;
};

/** Alert to staff: who did what, how to reach them, and a button to the right admin page. */
export function AdminAlertEmail(p: AdminEmailProps) {
  return (
    <Layout
      lang="en"
      preview={p.preview}
      siteUrl={p.siteUrl}
      contact={p.contact}
      footerNote="Staff alert from brokersodo.com. Change who receives these in Admin → Settings → Alert emails."
    >
      <Text
        style={{
          display: "inline-block",
          margin: "8px 0 0",
          padding: "3px 10px",
          borderRadius: 999,
          backgroundColor: YELLOW,
          color: INK,
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
        }}
      >
        {p.badge}
      </Text>
      <Heading as="h1" style={{ margin: "10px 0 6px", fontSize: 21, lineHeight: "28px", color: INK }}>
        {p.heading}
      </Heading>
      <Text style={{ margin: 0, fontSize: 14, lineHeight: "22px", color: MUTED }}>{p.summary}</Text>
      <Text style={{ margin: "18px 0 0", fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: MUTED }}>
        Contact
      </Text>
      <Details rows={p.person} />
      {p.details.length ? (
        <>
          <Text style={{ margin: "14px 0 0", fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: MUTED }}>
            Details
          </Text>
          <Details rows={p.details} />
        </>
      ) : null}
      <Section style={{ margin: "22px 0 4px" }}>
        <CtaButton href={p.cta.href} label={p.cta.label} />
      </Section>
      <Text style={{ margin: "16px 0 0", fontSize: 12, color: MUTED }}>{p.when}</Text>
    </Layout>
  );
}
