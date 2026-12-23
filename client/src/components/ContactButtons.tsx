// ---------------------------------------------------------------------------
// components/ContactButtons.tsx - the round email / WhatsApp / GitHub /
// Fiverr buttons (Contact page and footer). On the Contact page (`hire`), a
// "Hire us on Fiverr" button follows them.
//
// Details come from the server (/api/contact, set in server/.env), so none
// are kept in the code; an unset one is left out.
//
// Security: these are plain links. Email opens the visitor's own mail app and
// WhatsApp opens wa.me (https); there is no form, so this site collects,
// stores and sends nothing. Outside links open in a new tab with
// noopener/noreferrer (the new page cannot control this one or see where the
// visitor came from).
// ---------------------------------------------------------------------------

import { api } from "../lib/api";
import type { Contact } from "../lib/types";
import { useApi } from "../lib/useApi";
import { ContactIcon } from "./Icons";

type Channel = { key: string; label: string; href: string; external: boolean; Icon: () => React.JSX.Element };

function channels(contact: Contact): Channel[] {
  const list: Channel[] = [];
  if (contact.email) {
    list.push({ key: "email", label: `Email ${contact.email}`, href: `mailto:${contact.email}`, external: false, Icon: ContactIcon.email });
  }
  if (contact.whatsapp) {
    const digits = contact.whatsapp.replace(/\D/g, ""); // wa.me wants digits only
    list.push({ key: "whatsapp", label: `WhatsApp ${contact.whatsapp}`, href: `https://wa.me/${digits}`, external: true, Icon: ContactIcon.whatsapp });
  }
  // Only a plain https address is ever linked.
  if (contact.github && /^https:\/\/[^\s"'<>]+$/.test(contact.github)) {
    list.push({ key: "github", label: "GitHub", href: contact.github, external: true, Icon: ContactIcon.github });
  }
  // Only our own Fiverr profile address is ever linked.
  if (contact.fiverr && /^https:\/\/www\.fiverr\.com\/[A-Za-z0-9_]{1,40}$/.test(contact.fiverr)) {
    list.push({ key: "fiverr", label: "Hire us on Fiverr", href: contact.fiverr, external: true, Icon: ContactIcon.fiverr });
  }
  return list;
}

export function ContactButtons({ className = "", hire = false }: { className?: string; hire?: boolean }) {
  const contact = useApi((signal) => api.contact(signal), []);
  const list = contact.data ? channels(contact.data) : [];
  if (!list.length) return null;
  const fiverr = list.find((channel) => channel.key === "fiverr");
  return (
    <>
      <ul className={`contact-buttons ${className}`.trim()} aria-label="Contact channels">
        {list.map(({ key, label, href, external, Icon }) => (
          <li key={key}>
            <a
              aria-label={label}
              className="contact-button"
              data-contact={key}
              href={href}
              title={label}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              <Icon />
            </a>
          </li>
        ))}
      </ul>
      {hire && fiverr && (
        <a className="btn btn--solid hire-button" href={fiverr.href} rel="noopener noreferrer" target="_blank">
          Hire us on Fiverr <span aria-hidden="true">↗</span>
        </a>
      )}
    </>
  );
}
