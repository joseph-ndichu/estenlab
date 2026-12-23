// ---------------------------------------------------------------------------
// games/ScamDrop.tsx - a card floating at the top of the Games page, asking
// visitors to send us scam messages they have received (email, SMS or
// WhatsApp). We are turning the scam game into a checker that tells a scam
// from a genuine message, and real examples are needed to train it.
//
//   * it floats at the top, over everything (it never pushes the page down)
//   * it stays until the visitor closes it with the X (no timer); once
//     closed it stays closed in this browser (localStorage, nothing sent)
//   * the email and WhatsApp details come from the server (/api/contact, set
//     in server/.env); if neither is set, the notice is not shown at all
//
// Security: plain links only. Email opens the visitor's own mail app with a
// subject filled in; WhatsApp opens wa.me (https) in a new tab with
// noopener/noreferrer. There is no form: this site collects and stores
// nothing.
// ---------------------------------------------------------------------------

import { useState } from "react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { Pixel } from "./PixelArt";

const KEY = "estenlab.scamDrop.closed";
const SUBJECT = "Scam message for the EstenLab scam checker";

function wasClosed(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false; // no storage: show it; closing still works for this visit
  }
}

export function ScamDrop() {
  const [closed, setClosed] = useState(wasClosed);
  const contact = useApi((signal) => api.contact(signal), []);
  const email = contact.data?.email ?? null;
  const whatsapp = contact.data?.whatsapp?.replace(/\D/g, "") || null; // wa.me wants digits only

  if (closed || (!email && !whatsapp)) return null;

  function close() {
    setClosed(true);
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* Optional storage. */
    }
  }

  return (
    <aside aria-labelledby="scam-drop-title" className="scam-drop">
      <div className="scam-drop__art">
        <Pixel name="envelope" size={56} />
      </div>
      <div className="scam-drop__body">
        <p className="scam-drop__tag">Help wanted</p>
        <h2 className="scam-drop__title" id="scam-drop-title">
          Help us build a scam checker
        </h2>
        <p className="scam-drop__text">
          We are turning this scam game into a real tool. You should be able to paste in a message you have received, and it will tell you whether it is a
          scam or genuine. To train it, we need real-world examples. Send us the scam emails, SMS and WhatsApp messages you have
          received.
        </p>
        <div className="scam-drop__actions">
          {email && (
            <a className="block-btn block-btn--go" href={`mailto:${email}?subject=${encodeURIComponent(SUBJECT)}`}>
              Email it to us
            </a>
          )}
          {whatsapp && (
            <a
              className="block-btn"
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("Hi EstenLab, here is a scam message I received, for your scam checker:")}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              WhatsApp a screenshot
            </a>
          )}
        </div>
      </div>
      <button aria-label="Close this notice" className="scam-drop__close" type="button" onClick={close}>
        ×
      </button>
    </aside>
  );
}
